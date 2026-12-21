import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { HttpError } from './http.js';
import { agora } from './db.js';

const scrypt = promisify(crypto.scrypt);
const SAL_FALSO = Buffer.alloc(16);
const TAMANHO = 64;

/**
 * Custo do scrypt para senhas e PINs novos: N=2^15, r=8, p=3 (uns 32 MB por conta), uma das combinações que a OWASP considera equivalentes
 * ao N=2^17 e que cabe em hospedagem pequena. O custo vai escrito dentro do hash, então dá para aumentá-lo no futuro sem quebrar contas antigas.
 * TASKIDS_SENHA_CUSTO=baixo deixa os testes rápidos; é ignorado em produção (NODE_ENV=production ou RENDER).
 */
const custoBaixo = process.env.TASKIDS_SENHA_CUSTO === 'baixo' && !process.env.RENDER && process.env.NODE_ENV !== 'production';
export const CUSTO_SENHA = custoBaixo ? { N: 2 ** 12, r: 8, p: 1 } : { N: 2 ** 15, r: 8, p: 3 };
const CUSTO_LEGADO = { N: 2 ** 14, r: 8, p: 1 }; // o padrão do Node, usado nos hashes "sal:hash" criados antes

const derivar = (senha, sal, { N, r, p }) => scrypt(senha, sal, TAMANHO, { N, r, p, maxmem: 256 * N * r });

/** Lê "scrypt$N$r$p$sal$hash" (atual) ou "sal:hash" (antigo). Devolve null se o texto não faz sentido. */
function lerHash(armazenado) {
  const texto = String(armazenado ?? '');
  let custo = CUSTO_LEGADO;
  let sal;
  let hash;
  let legado = true;
  if (texto.startsWith('scrypt$')) {
    const [, N, r, p, s, h, resto] = texto.split('$');
    if (resto !== undefined || h === undefined) return null;
    custo = { N: Number(N), r: Number(r), p: Number(p) };
    [sal, hash, legado] = [s, h, false];
  } else {
    [sal, hash] = texto.split(':');
  }
  const { N, r, p } = custo;
  const sensato = Number.isInteger(Math.log2(N)) && N >= 2 ** 10 && N <= 2 ** 20 && r >= 1 && r <= 32 && p >= 1 && p <= 16; // um valor absurdo não pode travar o servidor
  if (!sensato || !sal || !hash || !/^[0-9a-f]+$/i.test(sal + hash)) return null;
  return { custo, sal: Buffer.from(sal, 'hex'), hash: Buffer.from(hash, 'hex'), legado };
}

/** Senha: scrypt com sal aleatório, guardada como "scrypt$N$r$p$sal$hash" (sal e hash em hex). */
export async function hashSenha(senha) {
  const sal = crypto.randomBytes(16);
  const { N, r, p } = CUSTO_SENHA;
  return `scrypt$${N}$${r}$${p}$${sal.toString('hex')}$${(await derivar(senha, sal, CUSTO_SENHA)).toString('hex')}`;
}

export async function conferirSenha(senha, armazenado) {
  const lido = armazenado ? lerHash(armazenado) : null;
  if (!lido) {
    await derivar(senha, SAL_FALSO, CUSTO_SENHA); // gasta o mesmo tempo quando o usuário não existe
    return false;
  }
  const calculado = await derivar(senha, lido.sal, lido.custo);
  return calculado.length === lido.hash.length && crypto.timingSafeEqual(calculado, lido.hash);
}

/** true se o hash guardado é do formato antigo ou de um custo menor que o atual: quem tem a senha em mãos (login) deve gravar um novo. */
export function senhaPrecisaAtualizar(armazenado) {
  const lido = armazenado ? lerHash(armazenado) : null;
  if (!lido) return false;
  const { N, r, p } = lido.custo;
  return lido.legado || N < CUSTO_SENHA.N || r < CUSTO_SENHA.r || p < CUSTO_SENHA.p;
}

// Tokens de sessão e de link de acesso são aleatórios; o banco guarda só o hash.
// Código de recuperação: 16 letras e números sem os que se confundem (0/O, 1/I), em grupos de 4. Mostrado uma vez só.
const LETRAS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const novoCodigoRecuperacao = () =>
  Array.from({ length: 4 }, () => Array.from({ length: 4 }, () => LETRAS[crypto.randomInt(LETRAS.length)]).join('')).join('-');
/** Aceita minúsculas, espaços e sem hífen: o que a pessoa digitou. */
export const normalizarCodigo = (texto) => String(texto ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
export const hashCodigo = (texto) => hashToken(normalizarCodigo(texto));

/** Código de 6 números que vai por e-mail (confirmar o cadastro, recuperar a senha). */
export const novoCodigoEmail = () => String(crypto.randomInt(1_000_000)).padStart(6, '0');

/** Compara dois textos (hashes, códigos) em tempo constante, para o tempo de resposta não revelar quantos caracteres batem. */
export const iguais = (a, b) => {
  const h = (t) => crypto.createHash('sha256').update(String(t ?? '')).digest();
  return crypto.timingSafeEqual(h(a), h(b));
};

/** Até quando um link de acesso vale, contando a partir de agora (renovado a cada uso). */
export const validadeDoAcesso = (config) => new Date(Date.now() + (config.acessoDias ?? 90) * 86_400_000).toISOString();

export const novoToken = () => crypto.randomBytes(32).toString('base64url');
export const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

/** Exige "Authorization: Bearer <token>" válido e preenche ctx.usuario. */
export function autenticar(ctx) {
  const [tipo, token] = (ctx.req.headers.authorization ?? '').split(' ');
  if (tipo !== 'Bearer' || !token) throw new HttpError(401, 'Faça login para continuar.');
  const linha = ctx.db.prepare(`
    SELECT u.id, u.familia_id AS familiaId, u.nome, u.papel, u.email, s.token_hash AS sessaoHash,
           u.pin_hash IS NOT NULL AS temPin, s.pin_ate AS pinAte
    FROM sessoes s JOIN usuarios u ON u.id = s.usuario_id
    WHERE s.token_hash = ? AND s.expira_em > ? AND u.ativo = 1`).get(hashToken(token), agora());
  if (!linha) throw new HttpError(401, 'Sua sessão expirou. Entre novamente.');
  const { sessaoHash, ...usuario } = linha;
  usuario.temPin = Boolean(usuario.temPin);
  ctx.usuario = usuario;
  ctx.sessaoHash = sessaoHash;
}

/** Tira do mapa o que já venceu. Roda de tempos em tempos (veja limparVencidos) para tentativas e limites guardados em memória não crescerem para sempre. */
export function varrer(mapa, venceu) {
  for (const [chave, valor] of mapa) if (venceu(valor)) mapa.delete(chave);
}
export const limparVencidos = (mapa, venceu) => setInterval(() => varrer(mapa, venceu), 10 * 60_000).unref();

export const PIN_MINUTOS = 15;
export const pinAte = () => new Date(Date.now() + PIN_MINUTOS * 60_000).toISOString();

/**
 * Quem tem PIN só mexe na área dos pais enquanto ele estiver "destravado" (abre com a senha ou com o PIN
 * e vale por PIN_MINUTOS de uso). Passou o tempo ou apertou "Bloquear": 423 até digitar o PIN de novo.
 */
export const exigirPapel = (papel) => (ctx) => {
  if (ctx.usuario.papel !== papel) throw new HttpError(403, 'Você não tem permissão para fazer isso.');
  if (papel === 'responsavel' && ctx.usuario.temPin) {
    if (!(ctx.usuario.pinAte > agora())) throw new HttpError(423, 'Digite o PIN para continuar.');
    ctx.db.prepare('UPDATE sessoes SET pin_ate = ? WHERE token_hash = ?').run(pinAte(), ctx.sessaoHash);
  }
};
