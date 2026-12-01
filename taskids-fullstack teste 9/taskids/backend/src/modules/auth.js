import { HttpError, criado, semConteudo } from '../http.js';
import { texto, email, imagem, avatar } from '../validar.js';
import { hashSenha, conferirSenha, novoToken, hashToken, autenticar, exigirPapel, pinAte, novoCodigoRecuperacao, hashCodigo } from '../seguranca.js';
import { agora, transacao } from '../db.js';
import { buscarFamilia, criarFamilia, criarUsuario, criarMembroComLink, validarMembro } from './familia.js';

const publico = (u) => ({ id: u.id, nome: u.nome, papel: u.papel, email: u.email ?? null, foto: u.foto ?? null, avatar: u.avatar ?? null, temPin: Boolean(u.temPin) });
const buscarPor = (db, coluna, valor) => db.prepare(`
  SELECT id, familia_id AS familiaId, nome, papel, email, foto, avatar, senha_hash AS senhaHash, pin_hash IS NOT NULL AS temPin
  FROM usuarios WHERE ${coluna} = ? AND ativo = 1`).get(valor);

// Tentativas de login erradas, por IP + e-mail. Fica em memória: vale para um único processo.
const falhas = new Map();
const JANELA_MS = 15 * 60_000;

function validarSenha(senha) {
  if (typeof senha !== 'string' || senha.length < 8 || senha.length > 100) throw new HttpError(400, 'A senha deve ter entre 8 e 100 caracteres.');
  return senha;
}

function abrirSessao(db, config, usuario) {
  const token = novoToken();
  const quando = agora();
  db.prepare('DELETE FROM sessoes WHERE expira_em <= ?').run(quando);
  db.prepare('INSERT INTO sessoes (token_hash, usuario_id, criada_em, expira_em, pin_ate) VALUES (?, ?, ?, ?, ?)')
    .run(hashToken(token), usuario.id, quando, new Date(Date.now() + config.sessaoDias * 86_400_000).toISOString(), pinAte()); // entrou agora: o PIN só pede depois de um tempo parado
  return { token, usuario: publico(usuario), familia: buscarFamilia(db, usuario.familiaId) };
}

export async function cadastrar({ db, config, body }) {
  const r = body.responsavel ?? {};
  const nome = texto(r.nome, 'Nome', { min: 2, max: 80 });
  const emailValido = email(r.email);
  const senha = validarSenha(r.senha);
  const brutos = Array.isArray(body.membros) ? body.membros : [];
  if (brutos.length > 20) throw new HttpError(400, 'No máximo 20 membros por família.');
  const membros = brutos.map((m, i) => validarMembro(m ?? {}, `membro ${i + 1}`));
  const nomeFamilia = texto(body.familia, 'Nome da família', { min: 2, max: 60, opcional: true }) ?? `Família ${nome.split(/\s+/).at(-1)}`;

  if (db.prepare('SELECT 1 FROM usuarios WHERE email = ?').get(emailValido)) throw new HttpError(409, 'Este e-mail já está cadastrado.');
  const senhaHash = await hashSenha(senha); // antes da transação, que é síncrona
  try {
    return criado(transacao(db, () => {
      const familiaId = criarFamilia(db, nomeFamilia);
      const id = criarUsuario(db, { familiaId, nome, papel: 'responsavel', email: emailValido, senhaHash });
      const codigoRecuperacao = novoCodigoRecuperacao(); // aparece só agora; no banco fica o hash
      db.prepare('UPDATE usuarios SET recuperacao_hash = ? WHERE id = ?').run(hashCodigo(codigoRecuperacao), id);
      const sessao = abrirSessao(db, config, { id, familiaId, nome, papel: 'responsavel', email: emailValido });
      return { ...sessao, codigoRecuperacao, membros: membros.map((m) => criarMembroComLink(db, config, familiaId, m)) };
    }));
  } catch (erro) {
    if (String(erro.message).includes('UNIQUE')) throw new HttpError(409, 'Este e-mail já está cadastrado.');
    throw erro;
  }
}

async function entrar({ db, config, req, body }) {
  const emailValido = email(body.email);
  const chave = `${req.socket.remoteAddress}|${emailValido}`;
  const f = falhas.get(chave);
  if (f && f.ate > Date.now() && f.n >= config.loginMaxFalhas) throw new HttpError(429, 'Muitas tentativas. Aguarde alguns minutos e tente de novo.');

  const usuario = buscarPor(db, 'email', emailValido);
  if (!usuario || !(await conferirSenha(typeof body.senha === 'string' ? body.senha : '', usuario.senhaHash))) {
    if (!f || f.ate <= Date.now()) falhas.set(chave, { n: 1, ate: Date.now() + JANELA_MS });
    else f.n++;
    throw new HttpError(401, 'E-mail ou senha incorretos.');
  }
  falhas.delete(chave);
  return abrirSessao(db, config, usuario);
}

function acessarPorLink({ db, config, body }) {
  const usuario = buscarPor(db, 'acesso_token_hash', hashToken(texto(body.token, 'Token', { max: 200 })));
  if (!usuario) throw new HttpError(401, 'Este link de acesso não é válido ou foi substituído por um novo.');
  return abrirSessao(db, config, usuario);
}

const eu = (db, usuario) => ({
  usuario: publico({ ...usuario, ...db.prepare('SELECT nome, foto, avatar, pin_hash IS NOT NULL AS temPin FROM usuarios WHERE id = ?').get(usuario.id) }),
  familia: buscarFamilia(db, usuario.familiaId),
});

function atualizarPerfil({ db, usuario, body }) {
  const campos = {};
  if (body.nome !== undefined) campos.nome = texto(body.nome, 'Nome', { min: 2, max: 80 });
  if (body.foto !== undefined) campos.foto = imagem(body.foto);
  if (body.avatar !== undefined) campos.avatar = avatar(body.avatar);
  for (const [coluna, valor] of Object.entries(campos)) db.prepare(`UPDATE usuarios SET ${coluna} = ? WHERE id = ?`).run(valor, usuario.id);
  return eu(db, usuario);
}

async function alterarSenha({ db, usuario, sessaoHash, body }) {
  const { senhaHash } = db.prepare('SELECT senha_hash AS senhaHash FROM usuarios WHERE id = ?').get(usuario.id);
  if (!senhaHash) throw new HttpError(400, 'Este perfil entra por link de acesso e não tem senha.');
  if (!(await conferirSenha(String(body.atual ?? ''), senhaHash))) throw new HttpError(400, 'A senha atual está incorreta.');
  const nova = await hashSenha(validarSenha(body.nova));
  db.prepare('UPDATE usuarios SET senha_hash = ? WHERE id = ?').run(nova, usuario.id);
  db.prepare('DELETE FROM sessoes WHERE usuario_id = ? AND token_hash <> ?').run(usuario.id, sessaoHash); // encerra as outras sessões
  return { ok: true };
}

// --- PIN do responsável (4 a 6 números): protege a área dos pais num aparelho que a criança também usa.
const falhasPin = new Map(); // por usuário, em memória
const PIN_MAX_FALHAS = 5;

function validarPin(pin) {
  if (typeof pin !== 'string' || !/^\d{4,6}$/.test(pin)) throw new HttpError(400, 'O PIN deve ter de 4 a 6 números.');
  return pin;
}

/** Confere o PIN. Com permitirSenha, quem esqueceu o PIN pode provar com a senha da conta (que tem 8+ caracteres, então nunca se confunde com um PIN). */
async function conferirPin(db, usuario, valor, permitirSenha = false) {
  const f = falhasPin.get(usuario.id);
  if (f && f.ate > Date.now() && f.n >= PIN_MAX_FALHAS) throw new HttpError(429, 'Muitas tentativas de PIN. Aguarde alguns minutos.');
  const { pinHash, senhaHash } = db.prepare('SELECT pin_hash AS pinHash, senha_hash AS senhaHash FROM usuarios WHERE id = ?').get(usuario.id);
  const digitado = String(valor ?? '');
  const alvo = /^\d{4,6}$/.test(digitado) ? pinHash : permitirSenha ? senhaHash : null;
  if (!alvo || !(await conferirSenha(digitado, alvo))) {
    if (!f || f.ate <= Date.now()) falhasPin.set(usuario.id, { n: 1, ate: Date.now() + JANELA_MS });
    else f.n++;
    throw new HttpError(403, 'PIN incorreto.'); // 403 e não 401: a sessão está certa, só o PIN não
  }
  falhasPin.delete(usuario.id);
}

async function definirPin({ db, usuario, sessaoHash, body }) {
  const novo = validarPin(body.pin);
  if (usuario.temPin) await conferirPin(db, usuario, body.atual, true);
  db.prepare('UPDATE usuarios SET pin_hash = ? WHERE id = ?').run(await hashSenha(novo), usuario.id);
  db.prepare('UPDATE sessoes SET pin_ate = ? WHERE token_hash = ?').run(pinAte(), sessaoHash);
  return { ok: true };
}

// --- Recuperar a senha com o código mostrado no cadastro (sem e-mail: o sistema não envia mensagens).
async function recuperar({ db, config, req, body }) {
  const emailValido = email(body.email);
  const nova = validarSenha(body.nova);
  const chave = `recuperar|${req.socket.remoteAddress}|${emailValido}`;
  const f = falhas.get(chave);
  if (f && f.ate > Date.now() && f.n >= config.loginMaxFalhas) throw new HttpError(429, 'Muitas tentativas. Aguarde alguns minutos e tente de novo.');

  const usuario = buscarPor(db, 'email', emailValido);
  const guardado = usuario && db.prepare('SELECT recuperacao_hash AS hash FROM usuarios WHERE id = ?').get(usuario.id).hash;
  if (!guardado || guardado !== hashCodigo(body.codigo)) {
    if (!f || f.ate <= Date.now()) falhas.set(chave, { n: 1, ate: Date.now() + JANELA_MS });
    else f.n++;
    throw new HttpError(400, 'E-mail ou código de recuperação incorretos.');
  }
  falhas.delete(chave);
  const senhaHash = await hashSenha(nova);
  const codigoRecuperacao = novoCodigoRecuperacao(); // cada código vale uma vez; o próximo já vem pronto
  transacao(db, () => {
    db.prepare('UPDATE usuarios SET senha_hash = ?, recuperacao_hash = ? WHERE id = ?').run(senhaHash, hashCodigo(codigoRecuperacao), usuario.id);
    db.prepare('DELETE FROM sessoes WHERE usuario_id = ?').run(usuario.id); // quem estava logado com a senha antiga sai
  });
  return { ok: true, codigoRecuperacao };
}

async function novoCodigo({ db, usuario, body }) {
  const { senhaHash } = db.prepare('SELECT senha_hash AS senhaHash FROM usuarios WHERE id = ?').get(usuario.id);
  if (!senhaHash) throw new HttpError(400, 'Só quem entra com e-mail e senha tem código de recuperação.');
  if (!(await conferirSenha(String(body.senha ?? ''), senhaHash))) throw new HttpError(403, 'Senha incorreta.');
  const codigoRecuperacao = novoCodigoRecuperacao();
  db.prepare('UPDATE usuarios SET recuperacao_hash = ? WHERE id = ?').run(hashCodigo(codigoRecuperacao), usuario.id);
  return { codigoRecuperacao };
}

export function rotasAuth(r) {
  r.post('/api/auth/cadastro', cadastrar);
  r.post('/api/auth/login', entrar);
  r.post('/api/auth/acesso', acessarPorLink);
  r.post('/api/auth/logout', autenticar, ({ db, sessaoHash }) => {
    db.prepare('DELETE FROM sessoes WHERE token_hash = ?').run(sessaoHash);
    return semConteudo();
  });
  r.get('/api/auth/me', autenticar, ({ db, usuario }) => eu(db, usuario));
  r.patch('/api/auth/me', autenticar, atualizarPerfil);
  r.post('/api/auth/senha', autenticar, alterarSenha);
  r.post('/api/auth/recuperar', recuperar);
  r.post('/api/auth/recuperacao/novo', autenticar, exigirPapel('responsavel'), novoCodigo);

  // Definir ou trocar o PIN exige o PIN atual; remover também. Só o responsável tem PIN.
  r.post('/api/auth/pin', autenticar, exigirPapel('responsavel'), definirPin);
  r.post('/api/auth/pin/remover', autenticar, exigirPapel('responsavel'), async ({ db, usuario, body }) => {
    if (!usuario.temPin) throw new HttpError(400, 'Você não tem PIN.');
    await conferirPin(db, usuario, body.pin, true);
    db.prepare('UPDATE usuarios SET pin_hash = NULL WHERE id = ?').run(usuario.id);
    return semConteudo();
  });
  r.post('/api/auth/pin/validar', autenticar, async ({ db, usuario, sessaoHash, body }) => {
    if (usuario.papel !== 'responsavel' || !usuario.temPin) throw new HttpError(400, 'Você não tem PIN.');
    await conferirPin(db, usuario, body.pin);
    db.prepare('UPDATE sessoes SET pin_ate = ? WHERE token_hash = ?').run(pinAte(), sessaoHash);
    return { ok: true };
  });
  r.post('/api/auth/pin/bloquear', autenticar, ({ db, sessaoHash }) => {
    db.prepare('UPDATE sessoes SET pin_ate = NULL WHERE token_hash = ?').run(sessaoHash);
    return semConteudo();
  });
}
