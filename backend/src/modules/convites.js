import { HttpError, criado, semConteudo } from '../http.js';
import { texto, email, idDe } from '../validar.js';
import { autenticar, exigirPapel, novoToken, hashToken, hashSenha, novoCodigoRecuperacao, hashCodigo } from '../seguranca.js';
import { agora, transacao } from '../db.js';
import { buscarFamilia, criarUsuario } from './familia.js';
import { abrirSessao, validarSenha } from './auth.js';
import { lerAceite } from './consentimentos.js';

// Convite para outro responsável (o outro pai ou mãe) entrar na MESMA família, com e-mail e senha próprios.
// Assim os dois enxergam as mesmas tarefas, moedas e recompensas dos filhos.
const VALIDADE_DIAS = 7;
const MAX_PENDENTES = 10;
const MAX_POR_HORA = 10;
const porFamilia = new Map(); // familiaId -> { n, ate }

const montarLink = (config, token) => `${config.frontendUrl}/pages/convite/?token=${token}`;

function buscarConvite(db, token) {
  const convite = db.prepare(`
    SELECT c.id, c.familia_id AS familiaId, c.email, f.nome AS familia, COALESCE(u.nome, 'Um responsável') AS convidadoPor
    FROM convites c JOIN familias f ON f.id = c.familia_id LEFT JOIN usuarios u ON u.id = c.convidado_por
    WHERE c.token_hash = ? AND c.expira_em > ?`).get(hashToken(texto(token, 'Convite', { max: 200 })), agora());
  if (!convite) throw new HttpError(404, 'Este convite não existe, venceu ou foi cancelado. Peça um novo a quem convidou.');
  return convite;
}

async function convidar({ db, config, usuario, body }) {
  const emailValido = email(body.email);
  if (db.prepare('SELECT 1 FROM usuarios WHERE email = ?').get(emailValido)) {
    throw new HttpError(409, 'Este e-mail já tem conta no TasKids. Convide por outro e-mail.');
  }
  db.prepare('DELETE FROM convites WHERE expira_em <= ?').run(agora());
  if (db.prepare('SELECT COUNT(*) AS n FROM convites WHERE familia_id = ?').get(usuario.familiaId).n >= MAX_PENDENTES) {
    throw new HttpError(409, `Já existem ${MAX_PENDENTES} convites pendentes. Cancele algum antes de enviar outro.`);
  }
  const limite = porFamilia.get(usuario.familiaId) ?? porFamilia.set(usuario.familiaId, { n: 0, ate: 0 }).get(usuario.familiaId);
  if (limite.ate <= Date.now()) Object.assign(limite, { n: 0, ate: Date.now() + 3_600_000 });
  if (++limite.n > MAX_POR_HORA) throw new HttpError(429, 'Muitos convites em pouco tempo. Tente de novo daqui a pouco.');

  const token = novoToken();
  const quem = db.prepare('SELECT nome FROM usuarios WHERE id = ?').get(usuario.id).nome;
  const familia = buscarFamilia(db, usuario.familiaId);
  const link = montarLink(config, token);
  db.prepare('DELETE FROM convites WHERE familia_id = ? AND email = ?').run(usuario.familiaId, emailValido); // um convite por e-mail: o novo substitui o antigo
  const id = Number(db.prepare('INSERT INTO convites (familia_id, email, token_hash, convidado_por, criado_em, expira_em) VALUES (?, ?, ?, ?, ?, ?)')
    .run(usuario.familiaId, emailValido, hashToken(token), usuario.id, agora(), new Date(Date.now() + VALIDADE_DIAS * 86_400_000).toISOString()).lastInsertRowid);

  let emailEnviado = true;
  try {
    await config.enviarEmail({
      para: emailValido,
      assunto: `${quem} convidou você para o TasKids`,
      texto: `${quem} convidou você para acompanhar a família "${familia.nome}" no TasKids, como responsável.\n\nAbra o link para criar a sua senha e entrar:\n\n${link}\n\nO convite vale por ${VALIDADE_DIAS} dias. Se você não conhece essa pessoa, ignore este e-mail.\n\nEquipe TasKids`,
    });
  } catch (erro) {
    emailEnviado = false; // o link continua valendo: quem convidou pode mandá-lo por mensagem
    console.error('Convite criado, mas o e-mail não saiu:', erro.message);
  }
  return criado({ convite: { id, email: emailValido }, link, emailEnviado, validadeDias: VALIDADE_DIAS });
}

/** Quem recebeu o convite cria nome e senha e entra na família já como responsável. */
async function aceitar({ db, config, body }) {
  const convite = buscarConvite(db, body.token);
  const nome = texto(body.nome, 'Nome', { min: 2, max: 80 });
  const senha = validarSenha(body.senha);
  const { aceiteEm, aceiteVersao } = lerAceite(body);
  if (db.prepare('SELECT 1 FROM usuarios WHERE email = ?').get(convite.email)) {
    db.prepare('DELETE FROM convites WHERE id = ?').run(convite.id);
    throw new HttpError(409, 'Este e-mail já tem conta no TasKids. Entre com ele pela tela de login.');
  }
  const senhaHash = await hashSenha(senha);
  return criado(transacao(db, () => {
    const id = criarUsuario(db, { familiaId: convite.familiaId, nome, papel: 'responsavel', email: convite.email, senhaHash });
    const codigoRecuperacao = novoCodigoRecuperacao();
    db.prepare('UPDATE usuarios SET recuperacao_hash = ?, aceite_privacidade_em = ?, aceite_privacidade_versao = ? WHERE id = ?').run(hashCodigo(codigoRecuperacao), aceiteEm, aceiteVersao, id);
    db.prepare('DELETE FROM convites WHERE id = ?').run(convite.id); // cada convite vale uma vez
    return { ...abrirSessao(db, config, { id, familiaId: convite.familiaId, nome, papel: 'responsavel', email: convite.email }), codigoRecuperacao };
  }));
}

export function rotasConvites(r) {
  const resp = [autenticar, exigirPapel('responsavel')];
  r.post('/api/familia/convites', ...resp, convidar);
  r.get('/api/familia/convites', ...resp, ({ db, usuario }) => ({
    convites: db.prepare('SELECT id, email, criado_em AS criadoEm, expira_em AS expiraEm FROM convites WHERE familia_id = ? AND expira_em > ? ORDER BY id DESC').all(usuario.familiaId, agora()),
  }));
  r.delete('/api/familia/convites/:id', ...resp, ({ db, usuario, params }) => {
    if (!db.prepare('DELETE FROM convites WHERE id = ? AND familia_id = ?').run(idDe(params.id), usuario.familiaId).changes) throw new HttpError(404, 'Convite não encontrado.');
    return semConteudo();
  });
  r.post('/api/auth/convite/ver', ({ db, body }) => {
    const { familia, email: para, convidadoPor } = buscarConvite(db, body.token);
    return { familia, email: para, convidadoPor };
  });
  r.post('/api/auth/convite/aceitar', aceitar);
}
