import { HttpError, criado } from '../http.js';
import { autenticar, exigirPapel } from '../seguranca.js';
import { agora, novoId } from '../db.js';
import { texto, inteiro, idDe } from '../validar.js';
import { buscarMembro } from './familia.js';

const CHAT_MAX_MENSAGENS = 500; // por família: as mais antigas saem sozinhas
const CHAT_POR_MINUTO = 20;
// O chat é só da família: nada de links, para ninguém levar a criança para fora dele.
const TEM_LINK = /(https?:\/\/|www\.|\b[a-z0-9-]{2,}\.(com|net|org|br|io|me|gg|tv|app|xyz)\b)/i;

/** Aviso (recado do responsável) ou punição (moedas tiradas) para uma criança. A criança toca em "Entendi" e some da frente. */
export function criarAviso(db, { familiaId, autorId, paraId, texto: conteudo, tipo = 'aviso', pontos = null }) {
  return novoId(db.prepare(`
    INSERT INTO mensagens (familia_id, autor_id, tipo, para_id, texto, pontos, criada_em)
    VALUES (?, ?, ?, ?, ?, ?, ?)`).run(familiaId, autorId, tipo, paraId, conteudo, pontos, agora()));
}

export const chatNaoLidas = (db, { id, familiaId }) => db.prepare(`
  SELECT COUNT(*) AS n FROM mensagens
  WHERE familia_id = ? AND tipo = 'chat' AND autor_id <> ? AND id > COALESCE((SELECT ate_id FROM leituras WHERE usuario_id = ?), 0)`).get(familiaId, id, id).n;

export const avisosNaoLidos = (db, criancaId) =>
  db.prepare("SELECT COUNT(*) AS n FROM mensagens WHERE para_id = ? AND tipo IN ('aviso', 'punicao') AND lida_em IS NULL").get(criancaId).n;

const criancasPodemEscrever = (db, familiaId) => Boolean(db.prepare('SELECT chat_criancas AS v FROM familias WHERE id = ?').get(familiaId).v);

export function rotasMensagens(r) {
  const resp = [autenticar, exigirPapel('responsavel')];

  // --- Chat da família
  r.get('/api/chat', autenticar, ({ db, usuario, query }) => {
    const depois = query.depois ? idDe(query.depois) : 0;
    const linhas = db.prepare(`
      SELECT id, texto, criada_em AS criadaEm, autor_id AS autorId FROM mensagens
      WHERE familia_id = ? AND tipo = 'chat' AND id > ? ORDER BY id DESC LIMIT 100`).all(usuario.familiaId, depois).reverse();
    const ids = [...new Set(linhas.map((m) => m.autorId))];
    const autores = ids.length
      ? db.prepare(`SELECT id, nome, papel, foto, avatar FROM usuarios WHERE id IN (${ids.map(() => '?').join(',')})`).all(...ids)
      : [];
    return { mensagens: linhas, autores, config: { criancasEscrevem: criancasPodemEscrever(db, usuario.familiaId) } };
  });

  r.post('/api/chat', autenticar, ({ db, usuario, body }) => {
    if (usuario.papel === 'crianca' && !criancasPodemEscrever(db, usuario.familiaId)) throw new HttpError(403, 'O chat está só para leitura. Peça a um responsável para liberar.');
    const conteudo = texto(body.texto, 'Mensagem', { min: 1, max: 500 });
    if (TEM_LINK.test(conteudo)) throw new HttpError(400, 'Links não são permitidos: o chat é só da família.');
    const recentes = db.prepare("SELECT COUNT(*) AS n FROM mensagens WHERE autor_id = ? AND tipo = 'chat' AND criada_em > ?").get(usuario.id, new Date(Date.now() - 60_000).toISOString()).n;
    if (recentes >= CHAT_POR_MINUTO) throw new HttpError(429, 'Muitas mensagens seguidas. Espere um pouquinho.');
    const id = novoId(db.prepare("INSERT INTO mensagens (familia_id, autor_id, tipo, texto, criada_em) VALUES (?, ?, 'chat', ?, ?)").run(usuario.familiaId, usuario.id, conteudo, agora()));
    // só as últimas mensagens ficam guardadas
    db.prepare(`DELETE FROM mensagens WHERE familia_id = ? AND tipo = 'chat'
      AND id NOT IN (SELECT id FROM mensagens WHERE familia_id = ? AND tipo = 'chat' ORDER BY id DESC LIMIT ?)`).run(usuario.familiaId, usuario.familiaId, CHAT_MAX_MENSAGENS);
    return criado({ mensagem: { id, texto: conteudo, autorId: usuario.id, criadaEm: agora() } });
  });

  r.post('/api/chat/lido', autenticar, ({ db, usuario }) => {
    const { ultimo } = db.prepare("SELECT COALESCE(MAX(id), 0) AS ultimo FROM mensagens WHERE familia_id = ? AND tipo = 'chat'").get(usuario.familiaId);
    db.prepare('INSERT INTO leituras (usuario_id, ate_id) VALUES (?, ?) ON CONFLICT(usuario_id) DO UPDATE SET ate_id = MAX(ate_id, excluded.ate_id)').run(usuario.id, ultimo);
    return { ok: true };
  });

  // Cada um apaga as próprias mensagens; o responsável apaga qualquer uma.
  r.delete('/api/chat/:id', autenticar, (ctx) => {
    const { db, usuario, params } = ctx;
    const m = db.prepare("SELECT id, autor_id AS autorId FROM mensagens WHERE id = ? AND familia_id = ? AND tipo = 'chat'").get(idDe(params.id), usuario.familiaId);
    if (!m) throw new HttpError(404, 'Mensagem não encontrada.');
    if (m.autorId !== usuario.id) exigirPapel('responsavel')(ctx);
    db.prepare('DELETE FROM mensagens WHERE id = ?').run(m.id);
    return { ok: true };
  });

  r.patch('/api/chat/config', ...resp, ({ db, usuario, body }) => {
    if (typeof body.criancasEscrevem !== 'boolean') throw new HttpError(400, 'Informe criancasEscrevem (true ou false).');
    db.prepare('UPDATE familias SET chat_criancas = ? WHERE id = ?').run(body.criancasEscrevem ? 1 : 0, usuario.familiaId);
    return { config: { criancasEscrevem: body.criancasEscrevem } };
  });

  // --- Avisos: recados do responsável para a criança, sem moedas no meio
  r.post('/api/avisos', ...resp, ({ db, usuario, body }) => {
    const conteudo = texto(body.texto, 'Aviso', { min: 1, max: 300 });
    let alvos;
    if (body.criancaId == null) { // todas as crianças: cada uma recebe o seu e confirma o seu
      alvos = db.prepare("SELECT id FROM usuarios WHERE familia_id = ? AND papel = 'crianca' AND ativo = 1").all(usuario.familiaId).map((c) => c.id);
      if (!alvos.length) throw new HttpError(400, 'Cadastre uma criança em Família para enviar avisos.');
    } else {
      const id = inteiro(body.criancaId, 'Criança', { min: 1 });
      if (buscarMembro(db, id, usuario.familiaId)?.papel !== 'crianca') throw new HttpError(400, 'Escolha uma criança da sua família.');
      alvos = [id];
    }
    for (const paraId of alvos) criarAviso(db, { familiaId: usuario.familiaId, autorId: usuario.id, paraId, texto: conteudo });
    return criado({ enviados: alvos.length });
  });

  r.get('/api/avisos', autenticar, ({ db, usuario }) => {
    if (usuario.papel === 'crianca') {
      return {
        avisos: db.prepare(`
          SELECT m.id, m.tipo, m.texto, m.pontos, m.criada_em AS criadaEm, m.lida_em AS lidaEm, u.nome AS autor
          FROM mensagens m JOIN usuarios u ON u.id = m.autor_id
          WHERE m.para_id = ? AND m.tipo IN ('aviso', 'punicao') ORDER BY m.id DESC LIMIT 30`).all(usuario.id),
      };
    }
    return {
      avisos: db.prepare(`
        SELECT m.id, m.tipo, m.texto, m.pontos, m.criada_em AS criadaEm, m.lida_em AS lidaEm, c.nome AS para
        FROM mensagens m JOIN usuarios c ON c.id = m.para_id
        WHERE m.familia_id = ? AND m.tipo IN ('aviso', 'punicao') ORDER BY m.id DESC LIMIT 30`).all(usuario.familiaId),
    };
  });

  r.post('/api/avisos/:id/lido', autenticar, exigirPapel('crianca'), ({ db, usuario, params }) => {
    const id = idDe(params.id);
    const aviso = db.prepare("SELECT id FROM mensagens WHERE id = ? AND para_id = ? AND tipo IN ('aviso', 'punicao')").get(id, usuario.id);
    if (!aviso) throw new HttpError(404, 'Aviso não encontrado.');
    db.prepare('UPDATE mensagens SET lida_em = ? WHERE id = ? AND lida_em IS NULL').run(agora(), id);
    return { ok: true };
  });
}
