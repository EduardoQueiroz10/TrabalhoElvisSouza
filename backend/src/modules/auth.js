import { HttpError, criado, semConteudo, ipDe } from '../http.js';
import { texto, email, imagem, avatar } from '../validar.js';
import { hashSenha, conferirSenha, senhaPrecisaAtualizar, novoToken, hashToken, iguais, validadeDoAcesso, autenticar, exigirPapel, pinAte, limparVencidos, novoCodigoRecuperacao, hashCodigo, novoCodigoEmail } from '../seguranca.js';
import { agora, transacao } from '../db.js';
import { buscarFamilia, criarFamilia, criarUsuario, criarMembroComLink, validarMembro } from './familia.js';
import { lerAceite } from './consentimentos.js';

const publico = (u) => ({ id: u.id, nome: u.nome, papel: u.papel, email: u.email ?? null, foto: u.foto ?? null, avatar: u.avatar ?? null, temPin: Boolean(u.temPin) });
const buscarPor = (db, coluna, valor) => db.prepare(`
  SELECT id, familia_id AS familiaId, nome, papel, email, foto, avatar, senha_hash AS senhaHash, pin_hash IS NOT NULL AS temPin
  FROM usuarios WHERE ${coluna} = ? AND ativo = 1`).get(valor);

// Tentativas de login erradas, por IP + e-mail. Fica em memória: vale para um único processo.
const falhas = new Map();
// Tentativas erradas só por e-mail, de qualquer IP: quem troca de IP a cada tentativa não escapa do limite por IP.
// O teto é mais folgado (3x) para que um desconhecido não consiga trancar o dono da conta com facilidade.
const falhasPorEmail = new Map();
const FATOR_EMAIL = 3;
const JANELA_MS = 15 * 60_000;

export function validarSenha(senha) {
  if (typeof senha !== 'string' || senha.length < 8 || senha.length > 100) throw new HttpError(400, 'A senha deve ter entre 8 e 100 caracteres.');
  return senha;
}

export function abrirSessao(db, config, usuario) {
  const token = novoToken();
  const quando = agora();
  db.prepare('DELETE FROM sessoes WHERE expira_em <= ?').run(quando);
  db.prepare('INSERT INTO sessoes (token_hash, usuario_id, criada_em, expira_em, pin_ate) VALUES (?, ?, ?, ?, ?)')
    .run(hashToken(token), usuario.id, quando, new Date(Date.now() + config.sessaoDias * 86_400_000).toISOString(), pinAte()); // entrou agora: o PIN só pede depois de um tempo parado
  return { token, usuario: publico(usuario), familia: buscarFamilia(db, usuario.familiaId) };
}

/** Valida o que a pessoa preencheu no cadastro. */
function lerCadastro(body) {
  const r = body.responsavel ?? {};
  const nome = texto(r.nome, 'Nome', { min: 2, max: 80 });
  const brutos = Array.isArray(body.membros) ? body.membros : [];
  if (brutos.length > 20) throw new HttpError(400, 'No máximo 20 membros por família.');
  return {
    nome,
    email: email(r.email),
    senha: validarSenha(r.senha),
    membros: brutos.map((m, i) => validarMembro(m ?? {}, `membro ${i + 1}`)),
    nomeFamilia: texto(body.familia, 'Nome da família', { min: 2, max: 60, opcional: true }) ?? `Família ${nome.split(/\s+/).at(-1)}`,
  };
}

const emailExiste = (db, valor) => Boolean(db.prepare('SELECT 1 FROM usuarios WHERE email = ?').get(valor));

/** Cria a família, o responsável e os membros. Roda depois que o e-mail foi confirmado (e direto no modo demonstração). */
function criarConta({ db, config, dados: { nome, email: emailValido, senhaHash, membros, nomeFamilia, aceiteEm = null, aceiteVersao = null } }) {
  try {
    return criado(transacao(db, () => {
      const familiaId = criarFamilia(db, nomeFamilia);
      const id = criarUsuario(db, { familiaId, nome, papel: 'responsavel', email: emailValido, senhaHash });
      const codigoRecuperacao = novoCodigoRecuperacao(); // aparece só agora; no banco fica o hash
      db.prepare('UPDATE usuarios SET recuperacao_hash = ?, aceite_privacidade_em = ?, aceite_privacidade_versao = ? WHERE id = ?').run(hashCodigo(codigoRecuperacao), aceiteEm, aceiteVersao, id);
      const sessao = abrirSessao(db, config, { id, familiaId, nome, papel: 'responsavel', email: emailValido });
      return { ...sessao, codigoRecuperacao, membros: membros.map((m) => criarMembroComLink(db, config, familiaId, m)) };
    }));
  } catch (erro) {
    if (String(erro.message).includes('UNIQUE')) throw new HttpError(409, 'Este e-mail já está cadastrado.');
    throw erro;
  }
}

/** Cria a conta sem confirmar o e-mail: só o modo demonstração e o seed usam. */
export async function cadastrar({ db, config, body }) {
  const { senha, ...dados } = lerCadastro(body);
  if (emailExiste(db, dados.email)) throw new HttpError(409, 'Este e-mail já está cadastrado.');
  return criarConta({ db, config, dados: { ...dados, senhaHash: await hashSenha(senha) } });
}

// --- Código de 6 números por e-mail. O cadastro só vira conta depois de digitar o código; a recuperação de senha também aceita.
const CODIGO_MINUTOS = 10;
const CODIGO_TENTATIVAS = 5;
const REENVIO_SEGUNDOS = 60;
const EMAILS_POR_HORA_E_ENDERECO = 5;
const hashCodigoEmail = (emailValido, codigo) => hashToken(`${emailValido}|${String(codigo ?? '').replace(/\D/g, '')}`);
const enviosPorEndereco = new Map(); // "finalidade|e-mail" -> { n, ate }
const enviosPorIp = new Map(); // IP -> { n, ate }
const enviosGeral = { n: 0, ate: 0 }; // protege a cota diária do provedor de e-mail

function contar(registro, limite) {
  if (registro.ate <= Date.now()) Object.assign(registro, { n: 0, ate: Date.now() + 3_600_000 });
  return ++registro.n > limite;
}

/** Conta todo pedido de código vindo de um IP, exista o e-mail ou não (assim o limite não revela quais e-mails têm conta). */
function limitarPedidosPorIp({ req, config }) {
  const ip = ipDe(req, config.confiarProxy);
  const registro = enviosPorIp.get(ip) ?? enviosPorIp.set(ip, { n: 0, ate: 0 }).get(ip);
  if (contar(registro, config.emailMaxHoraIp)) throw new HttpError(429, 'Muitos pedidos de código deste aparelho. Tente de novo daqui a pouco.');
}

/** Avisa por e-mail que a senha mudou, para o dono da conta perceber se não foi ele. A troca já valeu: se o e-mail falhar, só registra. */
const avisarTrocaDeSenha = (config, para, nome) => para && Promise.resolve().then(() => config.enviarEmail({
  para,
  assunto: 'Sua senha do TasKids foi alterada',
  texto: `Olá, ${nome.split(/\s+/)[0]}!\n\nA senha da sua conta no TasKids acabou de ser alterada. Os aparelhos que estavam conectados com a senha antiga foram desconectados.\n\nSe foi você, está tudo certo. Se não foi, use "Esqueci a senha" na tela de entrada para criar uma nova e confira quem tem acesso ao seu e-mail.\n\nEquipe TasKids`,
})).catch((erro) => console.error(`Não consegui avisar a troca de senha: ${erro.message}`));

/** Gera um código, guarda só o hash e manda o e-mail. Com silencioso, um pedido cedo demais é ignorado em vez de dar erro. */
async function emitirCodigo({ db, config }, { email: para, finalidade, dados = null, assunto, mensagem, silencioso = false }) {
  const anterior = db.prepare('SELECT criado_em AS criadoEm FROM codigos_email WHERE email = ? AND finalidade = ?').get(para, finalidade);
  const cedoDemais = anterior && Date.now() - Date.parse(anterior.criadoEm) < REENVIO_SEGUNDOS * 1000;
  const chave = `${finalidade}|${para}`;
  const porEndereco = enviosPorEndereco.get(chave) ?? enviosPorEndereco.set(chave, { n: 0, ate: 0 }).get(chave);
  if (cedoDemais || contar(porEndereco, EMAILS_POR_HORA_E_ENDERECO)) {
    if (silencioso) return;
    throw new HttpError(429, cedoDemais ? 'Aguarde um minuto para pedir outro código.' : 'Muitos códigos pedidos para este e-mail. Tente de novo daqui a pouco.');
  }
  if (contar(enviosGeral, config.emailMaxHora)) throw new HttpError(429, 'Muitos pedidos de código agora. Tente de novo em alguns minutos.');

  const codigo = novoCodigoEmail();
  const quando = agora();
  db.prepare('INSERT OR REPLACE INTO codigos_email (email, finalidade, codigo_hash, dados, tentativas, criado_em, expira_em) VALUES (?, ?, ?, ?, 0, ?, ?)')
    .run(para, finalidade, hashCodigoEmail(para, codigo), dados, quando, new Date(Date.now() + CODIGO_MINUTOS * 60_000).toISOString());
  try {
    await config.enviarEmail({ para, assunto: `${codigo} é o seu código do TasKids`, texto: `${mensagem}\n\n    ${codigo}\n\nEle vale por ${CODIGO_MINUTOS} minutos. Se não foi você que pediu, pode ignorar este e-mail.\n\nEquipe TasKids` });
  } catch (erro) {
    db.prepare('DELETE FROM codigos_email WHERE email = ? AND finalidade = ?').run(para, finalidade); // sem e-mail enviado não há código pendente
    throw erro;
  }
}

/** Confere o código digitado. Erra demais e o código é apagado: é preciso pedir outro. */
function conferirCodigoEmail(db, emailValido, finalidade, digitado) {
  const linha = db.prepare('SELECT codigo_hash AS hash, dados, tentativas, expira_em AS expiraEm FROM codigos_email WHERE email = ? AND finalidade = ?').get(emailValido, finalidade);
  const apagar = () => db.prepare('DELETE FROM codigos_email WHERE email = ? AND finalidade = ?').run(emailValido, finalidade);
  if (!linha || linha.expiraEm <= agora()) {
    if (linha) apagar();
    throw new HttpError(400, 'Este código venceu ou não existe. Peça um novo.');
  }
  if (!iguais(linha.hash, hashCodigoEmail(emailValido, digitado))) {
    if (linha.tentativas + 1 >= CODIGO_TENTATIVAS) {
      apagar();
      throw new HttpError(400, 'Muitos erros. Peça um código novo.');
    }
    db.prepare('UPDATE codigos_email SET tentativas = tentativas + 1 WHERE email = ? AND finalidade = ?').run(emailValido, finalidade);
    throw new HttpError(400, 'Código incorreto.');
  }
  return { dados: linha.dados, apagar };
}

/** Passo 1 do cadastro: valida, guarda o que foi preenchido e manda o código. A conta ainda não existe. */
async function pedirCadastro(ctx) {
  limitarPedidosPorIp(ctx);
  const { senha, ...dados } = lerCadastro(ctx.body);
  Object.assign(dados, lerAceite(ctx.body)); // o aceite viaja junto com os dados e só vira registro quando a conta é criada
  if (emailExiste(ctx.db, dados.email)) throw new HttpError(409, 'Este e-mail já está cadastrado.');
  await emitirCodigo(ctx, {
    email: dados.email,
    finalidade: 'cadastro',
    dados: JSON.stringify({ ...dados, senhaHash: await hashSenha(senha) }),
    mensagem: `Olá, ${dados.nome.split(/\s+/)[0]}! Use este código para confirmar o seu e-mail e criar a conta no TasKids:`,
  });
  return { verificacao: true, email: dados.email, validadeMinutos: CODIGO_MINUTOS };
}

/** Passo 2 do cadastro: com o código certo, cria a conta e entra. */
async function confirmarCadastro(ctx) {
  const emailValido = email(ctx.body.email);
  const { dados, apagar } = conferirCodigoEmail(ctx.db, emailValido, 'cadastro', ctx.body.codigo);
  if (emailExiste(ctx.db, emailValido)) {
    apagar();
    throw new HttpError(409, 'Este e-mail já está cadastrado.');
  }
  const resposta = criarConta({ db: ctx.db, config: ctx.config, dados: JSON.parse(dados) });
  apagar();
  return resposta;
}

/** Pede o código de recuperação por e-mail. A resposta é sempre a mesma, para não revelar quais e-mails têm conta. */
async function pedirRecuperacao(ctx) {
  limitarPedidosPorIp(ctx);
  const emailValido = email(ctx.body.email);
  const usuario = buscarPor(ctx.db, 'email', emailValido);
  if (usuario?.senhaHash) {
    await emitirCodigo(ctx, { email: emailValido, finalidade: 'recuperar', silencioso: true, mensagem: `Olá, ${usuario.nome.split(/\s+/)[0]}! Use este código para criar uma senha nova no TasKids:` });
  }
  return { ok: true, validadeMinutos: CODIGO_MINUTOS };
}

async function entrar({ db, config, req, body }) {
  const emailValido = email(body.email);
  const chave = `${ipDe(req, config.confiarProxy)}|${emailValido}`;
  const f = falhas.get(chave);
  if (f && f.ate > Date.now() && f.n >= config.loginMaxFalhas) throw new HttpError(429, 'Muitas tentativas. Aguarde alguns minutos e tente de novo.');

  const fe = falhasPorEmail.get(emailValido);
  if (fe && fe.ate > Date.now() && fe.n >= config.loginMaxFalhas * FATOR_EMAIL) throw new HttpError(429, 'Muitas tentativas. Aguarde alguns minutos e tente de novo.');

  const usuario = buscarPor(db, 'email', emailValido);
  if (!usuario || !(await conferirSenha(typeof body.senha === 'string' ? body.senha : '', usuario.senhaHash))) {
    if (!f || f.ate <= Date.now()) falhas.set(chave, { n: 1, ate: Date.now() + JANELA_MS });
    else f.n++;
    if (!fe || fe.ate <= Date.now()) falhasPorEmail.set(emailValido, { n: 1, ate: Date.now() + JANELA_MS });
    else fe.n++;
    throw new HttpError(401, 'E-mail ou senha incorretos.');
  }
  falhas.delete(chave);
  falhasPorEmail.delete(emailValido);
  // Hash do formato antigo ou de um custo menor: grava um novo agora que a senha está em mãos. Falhar aqui nunca impede o login.
  // O "AND senha_hash = ?" evita sobrescrever uma senha que mudou entre a conferência e esta linha.
  if (senhaPrecisaAtualizar(usuario.senhaHash)) {
    try {
      db.prepare('UPDATE usuarios SET senha_hash = ? WHERE id = ? AND senha_hash = ?').run(await hashSenha(body.senha), usuario.id, usuario.senhaHash);
    } catch (erro) {
      console.error(`Não consegui atualizar o hash da senha: ${erro.message}`);
    }
  }
  return abrirSessao(db, config, usuario);
}

function acessarPorLink({ db, config, req, body }) {
  // Quem fica chutando links tem o mesmo limite de quem chuta senhas (por IP; só os erros contam).
  const chave = `acesso|${ipDe(req, config.confiarProxy)}`;
  const f = falhas.get(chave);
  if (f && f.ate > Date.now() && f.n >= config.loginMaxFalhas * 3) throw new HttpError(429, 'Muitas tentativas. Aguarde alguns minutos e tente de novo.');
  const falhou = (mensagem) => {
    if (!f || f.ate <= Date.now()) falhas.set(chave, { n: 1, ate: Date.now() + JANELA_MS });
    else f.n++;
    return new HttpError(401, mensagem);
  };

  const usuario = buscarPor(db, 'acesso_token_hash', hashToken(texto(body.token, 'Token', { max: 200 })));
  if (!usuario) throw falhou('Este link de acesso não é válido ou foi substituído por um novo.');
  const { validoAte } = db.prepare('SELECT acesso_valido_ate AS validoAte FROM usuarios WHERE id = ?').get(usuario.id);
  if (!validoAte || validoAte <= agora()) throw falhou('Este link de acesso venceu por falta de uso. Peça um link novo ao responsável.');
  // Cada uso renova o prazo: a criança que usa o app não precisa de link novo; um link esquecido ou vazado e parado acaba vencendo.
  db.prepare('UPDATE usuarios SET acesso_valido_ate = ?, acesso_usado_em = ? WHERE id = ?').run(validadeDoAcesso(config), agora(), usuario.id);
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

async function alterarSenha({ db, config, usuario, sessaoHash, body }) {
  const { senhaHash } = db.prepare('SELECT senha_hash AS senhaHash FROM usuarios WHERE id = ?').get(usuario.id);
  if (!senhaHash) throw new HttpError(400, 'Este perfil entra por link de acesso e não tem senha.');
  if (!(await conferirSenha(String(body.atual ?? ''), senhaHash))) throw new HttpError(400, 'A senha atual está incorreta.');
  const nova = await hashSenha(validarSenha(body.nova));
  db.prepare('UPDATE usuarios SET senha_hash = ? WHERE id = ?').run(nova, usuario.id);
  db.prepare('DELETE FROM sessoes WHERE usuario_id = ? AND token_hash <> ?').run(usuario.id, sessaoHash); // encerra as outras sessões
  avisarTrocaDeSenha(config, usuario.email, usuario.nome);
  return { ok: true };
}

// --- PIN do responsável (4 a 6 números): protege a área dos pais num aparelho que a criança também usa.
[falhas, falhasPorEmail, enviosPorEndereco, enviosPorIp].forEach((mapa) => limparVencidos(mapa, (v) => v.ate <= Date.now()));
// Backoff do PIN: a cada 5 erros seguidos a conta fica sem aceitar PIN, e a espera cresce (15 min, 1 h, 24 h, 24 h...).
// O contador vive no banco (reiniciar o servidor não zera) e só volta a zero com um acerto, com a recuperação de senha por e-mail ou depois de 7 dias sem erro.
const PIN_LOTE = 5;
const PIN_ESPERAS_MIN = [15, 60, 24 * 60];
const PIN_ESQUECE_MS = 7 * 86_400_000;
const esperaTexto = (ms) => {
  const min = Math.ceil(ms / 60_000);
  return min < 60 ? `${min} minuto${min === 1 ? '' : 's'}` : `${Math.ceil(min / 60)} hora${Math.ceil(min / 60) === 1 ? '' : 's'}`;
};

function validarPin(pin) {
  if (typeof pin !== 'string' || !/^\d{4,6}$/.test(pin)) throw new HttpError(400, 'O PIN deve ter de 4 a 6 números.');
  return pin;
}

/** Confere o PIN. Com permitirSenha, quem esqueceu o PIN pode provar com a senha da conta (que tem 8+ caracteres, então nunca se confunde com um PIN). */
async function conferirPin(db, usuario, valor, permitirSenha = false) {
  const agoraMs = Date.now();
  const u = db.prepare('SELECT pin_hash AS pinHash, senha_hash AS senhaHash, pin_falhas AS falhas, pin_falha_em AS falhouEm, pin_bloqueado_ate AS bloqueadoAte FROM usuarios WHERE id = ?').get(usuario.id);
  if (u.bloqueadoAte > agoraMs) throw new HttpError(429, `Muitas tentativas de PIN. Tente de novo em ${esperaTexto(u.bloqueadoAte - agoraMs)}.`);
  const { pinHash, senhaHash } = u;
  const anteriores = u.falhouEm && agoraMs - u.falhouEm > PIN_ESQUECE_MS ? 0 : u.falhas;
  const digitado = String(valor ?? '');
  const alvo = /^\d{4,6}$/.test(digitado) ? pinHash : permitirSenha ? senhaHash : null;
  if (!alvo || !(await conferirSenha(digitado, alvo))) {
    const n = anteriores + 1;
    const espera = n % PIN_LOTE === 0 ? PIN_ESPERAS_MIN[Math.min(n / PIN_LOTE - 1, PIN_ESPERAS_MIN.length - 1)] * 60_000 : 0;
    db.prepare('UPDATE usuarios SET pin_falhas = ?, pin_falha_em = ?, pin_bloqueado_ate = ? WHERE id = ?').run(n, Date.now(), espera ? Date.now() + espera : null, usuario.id);
    throw new HttpError(403, 'PIN incorreto.'); // 403 e não 401: a sessão está certa, só o PIN não
  }
  if (u.falhas) db.prepare('UPDATE usuarios SET pin_falhas = 0, pin_falha_em = NULL, pin_bloqueado_ate = NULL WHERE id = ?').run(usuario.id);
  if (alvo === pinHash && senhaPrecisaAtualizar(pinHash)) db.prepare('UPDATE usuarios SET pin_hash = ? WHERE id = ? AND pin_hash = ?').run(await hashSenha(digitado), usuario.id, pinHash); // PIN antigo ganha o custo atual
}

async function definirPin({ db, usuario, sessaoHash, body }) {
  const novo = validarPin(body.pin);
  if (usuario.temPin) await conferirPin(db, usuario, body.atual, true);
  db.prepare('UPDATE usuarios SET pin_hash = ? WHERE id = ?').run(await hashSenha(novo), usuario.id);
  db.prepare('UPDATE sessoes SET pin_ate = ? WHERE token_hash = ?').run(pinAte(), sessaoHash);
  return { ok: true };
}

// --- Recuperar a senha: com o código de 6 números que chega por e-mail ou com o código de recuperação guardado (16 letras e números).
async function recuperar({ db, config, req, body }) {
  const emailValido = email(body.email);
  const nova = validarSenha(body.nova);
  const chave = `recuperar|${ipDe(req, config.confiarProxy)}|${emailValido}`;
  const f = falhas.get(chave);
  if (f && f.ate > Date.now() && f.n >= config.loginMaxFalhas) throw new HttpError(429, 'Muitas tentativas. Aguarde alguns minutos e tente de novo.');

  const usuario = buscarPor(db, 'email', emailValido);
  const porEmail = /^\s*\d{6}\s*$/.test(String(body.codigo ?? ''));
  let apagarCodigo;
  let certo = false;
  if (usuario && porEmail) {
    try {
      ({ apagar: apagarCodigo } = conferirCodigoEmail(db, emailValido, 'recuperar', body.codigo));
      certo = true;
    } catch (erro) {
      if (!(erro instanceof HttpError)) throw erro;
    }
  } else if (usuario) {
    const guardado = db.prepare('SELECT recuperacao_hash AS hash FROM usuarios WHERE id = ?').get(usuario.id).hash;
    certo = Boolean(guardado) && iguais(guardado, hashCodigo(body.codigo));
  }
  if (!certo) {
    if (!f || f.ate <= Date.now()) falhas.set(chave, { n: 1, ate: Date.now() + JANELA_MS });
    else f.n++;
    throw new HttpError(400, porEmail ? 'E-mail ou código incorretos, ou o código venceu.' : 'E-mail ou código de recuperação incorretos.');
  }
  falhas.delete(chave);
  const senhaHash = await hashSenha(nova);
  const codigoRecuperacao = novoCodigoRecuperacao(); // cada código vale uma vez; o próximo já vem pronto
  transacao(db, () => {
    db.prepare('UPDATE usuarios SET senha_hash = ?, recuperacao_hash = ?, pin_falhas = 0, pin_falha_em = NULL, pin_bloqueado_ate = NULL WHERE id = ?').run(senhaHash, hashCodigo(codigoRecuperacao), usuario.id); // quem provou o e-mail também sai do bloqueio do PIN
    db.prepare('DELETE FROM sessoes WHERE usuario_id = ?').run(usuario.id); // quem estava logado com a senha antiga sai
  });
  apagarCodigo?.();
  avisarTrocaDeSenha(config, usuario.email, usuario.nome);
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
  r.post('/api/auth/cadastro', pedirCadastro);
  r.post('/api/auth/cadastro/confirmar', confirmarCadastro);
  r.post('/api/auth/login', entrar);
  r.post('/api/auth/acesso', acessarPorLink);
  r.post('/api/auth/logout', autenticar, ({ db, sessaoHash }) => {
    db.prepare('DELETE FROM sessoes WHERE token_hash = ?').run(sessaoHash);
    return semConteudo();
  });
  r.get('/api/auth/me', autenticar, ({ db, usuario }) => eu(db, usuario));
  r.patch('/api/auth/me', autenticar, atualizarPerfil);
  r.post('/api/auth/senha', autenticar, alterarSenha);
  r.post('/api/auth/recuperar/pedir', pedirRecuperacao);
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
