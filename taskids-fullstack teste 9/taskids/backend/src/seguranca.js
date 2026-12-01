import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { HttpError } from './http.js';
import { agora } from './db.js';

const scrypt = promisify(crypto.scrypt);
const SAL_FALSO = Buffer.alloc(16);

/** Senha: scrypt com sal aleatório, guardada como "sal:hash" em hex. */
export async function hashSenha(senha) {
  const sal = crypto.randomBytes(16);
  return `${sal.toString('hex')}:${(await scrypt(senha, sal, 64)).toString('hex')}`;
}

export async function conferirSenha(senha, armazenado) {
  if (!armazenado) {
    await scrypt(senha, SAL_FALSO, 64); // gasta o mesmo tempo quando o usuário não existe
    return false;
  }
  const [sal, hash] = armazenado.split(':');
  return crypto.timingSafeEqual(await scrypt(senha, Buffer.from(sal, 'hex'), 64), Buffer.from(hash, 'hex'));
}

// Tokens de sessão e de link de acesso são aleatórios; o banco guarda só o hash.
// Código de recuperação: 16 letras e números sem os que se confundem (0/O, 1/I), em grupos de 4. Mostrado uma vez só.
const LETRAS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const novoCodigoRecuperacao = () =>
  Array.from({ length: 4 }, () => Array.from({ length: 4 }, () => LETRAS[crypto.randomInt(LETRAS.length)]).join('')).join('-');
/** Aceita minúsculas, espaços e sem hífen: o que a pessoa digitou. */
export const normalizarCodigo = (texto) => String(texto ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
export const hashCodigo = (texto) => hashToken(normalizarCodigo(texto));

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
