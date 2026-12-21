import { HttpError, criado, semConteudo } from '../http.js';
import { autenticar, exigirPapel } from '../seguranca.js';
import { agora, novoId, transacao, lancar, saldoDe } from '../db.js';
import { texto, inteiro, idDe } from '../validar.js';
import { buscarMembro } from './familia.js';

const COLUNAS = 'r.id, r.titulo, r.categoria, r.emoji, r.custo, r.crianca_id AS criancaId';

const buscar = (db, id, familiaId) =>
  db.prepare(`SELECT ${COLUNAS} FROM recompensas r WHERE r.id = ? AND r.familia_id = ? AND r.ativa = 1`).get(id, familiaId);

/** Cada recompensa é resgatada uma vez por criança: quem resgatou deixa de ver o prêmio na loja. */
const jaResgatou = (db, recompensaId, criancaId) =>
  Boolean(db.prepare('SELECT 1 FROM resgates WHERE recompensa_id = ? AND crianca_id = ?').get(recompensaId, criancaId));

export const lojaDaCrianca = (db, { familiaId, id }) => db.prepare(`
  SELECT ${COLUNAS} FROM recompensas r
  WHERE r.familia_id = ? AND r.ativa = 1 AND (r.crianca_id IS NULL OR r.crianca_id = ?)
    AND NOT EXISTS (SELECT 1 FROM resgates g WHERE g.recompensa_id = r.id AND g.crianca_id = ?)
  ORDER BY r.custo, r.id`).all(familiaId, id, id);

/** Para o responsável: o que ainda está na loja e quais crianças ainda podem resgatar cada prêmio. */
export function lojaDaFamilia(db, familiaId) {
  const criancas = db.prepare("SELECT id, nome FROM usuarios WHERE familia_id = ? AND papel = 'crianca' AND ativo = 1 ORDER BY id").all(familiaId);
  const usos = db.prepare('SELECT recompensa_id AS recompensaId, crianca_id AS criancaId FROM resgates WHERE familia_id = ?').all(familiaId);
  const recompensas = db.prepare(`SELECT ${COLUNAS} FROM recompensas r WHERE r.familia_id = ? AND r.ativa = 1 ORDER BY r.custo, r.id`).all(familiaId);
  return recompensas
    .map((r) => ({
      ...r,
      disponivelPara: criancas
        .filter((c) => (!r.criancaId || r.criancaId === c.id) && !usos.some((u) => u.recompensaId === r.id && u.criancaId === c.id))
        .map((c) => c.nome),
    }))
    .filter((r) => r.disponivelPara.length);
}

const BASE_RESGATE = `
  SELECT r.id, r.titulo, r.custo, r.status, r.criado_em AS criadoEm, r.entregue_em AS entregueEm,
         r.crianca_id AS criancaId, c.nome AS criancaNome
  FROM resgates r JOIN usuarios c ON c.id = r.crianca_id`;
const buscarResgate = (db, id, familiaId) => db.prepare(`${BASE_RESGATE} WHERE r.id = ? AND r.familia_id = ?`).get(id, familiaId);
const serializar = ({ criancaId, criancaNome, ...r }) => ({ ...r, crianca: { id: criancaId, nome: criancaNome } });

export const criarRecompensa = (db, r) => novoId(db.prepare(
  'INSERT INTO recompensas (familia_id, titulo, categoria, emoji, custo, crianca_id, criada_em) VALUES (?, ?, ?, ?, ?, ?, ?)',
).run(r.familiaId, r.titulo, r.categoria ?? null, r.emoji ?? null, r.custo, r.criancaId ?? null, r.criadaEm ?? agora()));

export const criarResgate = (db, r) => novoId(db.prepare(`
  INSERT INTO resgates (familia_id, recompensa_id, crianca_id, titulo, custo, status, criado_em, entregue_em)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).run(r.familiaId, r.recompensaId, r.criancaId, r.titulo, r.custo, r.status ?? 'solicitado', r.criadoEm ?? agora(), r.entregueEm ?? null));

const campos = (corpo) => ({
  titulo: texto(corpo.titulo, 'Nome da recompensa', { min: 2, max: 80 }),
  categoria: texto(corpo.categoria, 'Categoria', { max: 30, opcional: true }),
  emoji: texto(corpo.emoji, 'Emoji', { max: 8, opcional: true }),
  custo: inteiro(corpo.custo, 'Custo em moedas', { min: 1, max: 100000 }),
});

// Para uma criança, a recompensa feita para outra criança "não existe".
function exigir(db, usuario, id) {
  const recompensa = buscar(db, id, usuario.familiaId);
  if (!recompensa || (usuario.papel === 'crianca' && recompensa.criancaId && recompensa.criancaId !== usuario.id)) throw new HttpError(404, 'Recompensa não encontrada.');
  return recompensa;
}

/** A recompensa que a criança escolheu como objetivo, se ela ainda está na loja dela. */
export function metaDe(db, usuario) {
  const { id } = db.prepare('SELECT meta_recompensa_id AS id FROM usuarios WHERE id = ?').get(usuario.id);
  const r = id && lojaDaCrianca(db, usuario).find((x) => x.id === id);
  return r ? { id: r.id, titulo: r.titulo, emoji: r.emoji, custo: r.custo } : null;
}

export function rotasRecompensas(r) {
  const resp = [autenticar, exigirPapel('responsavel')];

  r.get('/api/recompensas', autenticar, ({ db, usuario }) => ({
    recompensas: usuario.papel === 'crianca' ? lojaDaCrianca(db, usuario) : lojaDaFamilia(db, usuario.familiaId),
  }));

  // criancaId é opcional: sem ele, a recompensa é para todas as crianças.
  r.post('/api/recompensas', ...resp, ({ db, usuario, body }) => {
    let criancaId = null;
    if (body.criancaId != null) {
      criancaId = inteiro(body.criancaId, 'Criança', { min: 1 });
      if (buscarMembro(db, criancaId, usuario.familiaId)?.papel !== 'crianca') throw new HttpError(400, 'Escolha uma criança da sua família.');
    }
    return criado({ recompensa: buscar(db, criarRecompensa(db, { ...campos(body), familiaId: usuario.familiaId, criancaId }), usuario.familiaId) });
  });

  r.patch('/api/recompensas/:id', ...resp, ({ db, usuario, body, params }) => {
    const atual = exigir(db, usuario, idDe(params.id));
    const c = campos({ ...atual, ...body });
    db.prepare('UPDATE recompensas SET titulo = ?, categoria = ?, emoji = ?, custo = ? WHERE id = ?').run(c.titulo, c.categoria, c.emoji, c.custo, atual.id);
    return { recompensa: buscar(db, atual.id, usuario.familiaId) };
  });

  // Remover só desativa: os resgates antigos continuam apontando para ela.
  r.delete('/api/recompensas/:id', ...resp, ({ db, usuario, params }) => {
    const recompensa = exigir(db, usuario, idDe(params.id));
    db.prepare('UPDATE recompensas SET ativa = 0 WHERE id = ?').run(recompensa.id);
    return semConteudo();
  });

  // A criança troca moedas por um prêmio: o débito é na hora e o responsável confirma a entrega depois.
  r.post('/api/recompensas/:id/resgatar', autenticar, exigirPapel('crianca'), ({ db, usuario, params }) => {
    const recompensa = exigir(db, usuario, idDe(params.id));
    return criado(transacao(db, () => {
      if (jaResgatou(db, recompensa.id, usuario.id)) throw new HttpError(409, 'Você já resgatou este prêmio.');
      const saldo = saldoDe(db, usuario.id);
      if (saldo < recompensa.custo) throw new HttpError(409, `Faltam ${recompensa.custo - saldo} moedas para esta recompensa.`);
      const resgateId = criarResgate(db, { familiaId: usuario.familiaId, recompensaId: recompensa.id, criancaId: usuario.id, titulo: recompensa.titulo, custo: recompensa.custo });
      lancar(db, { familiaId: usuario.familiaId, usuarioId: usuario.id, pontos: -recompensa.custo, tipo: 'resgate', descricao: `resgatou "${recompensa.titulo}"` });
      return { resgate: serializar(buscarResgate(db, resgateId, usuario.familiaId)), saldo: saldo - recompensa.custo };
    }));
  });

  // A criança escolhe um prêmio como meta (ou tira a meta com recompensaId: null).
  r.patch('/api/meta', autenticar, exigirPapel('crianca'), ({ db, usuario, body }) => {
    const id = body.recompensaId == null ? null : exigir(db, usuario, inteiro(body.recompensaId, 'Recompensa', { min: 1 })).id;
    if (id && jaResgatou(db, id, usuario.id)) throw new HttpError(409, 'Você já resgatou este prêmio.');
    db.prepare('UPDATE usuarios SET meta_recompensa_id = ? WHERE id = ?').run(id, usuario.id);
    return { meta: metaDe(db, usuario) };
  });

  r.get('/api/resgates', autenticar, ({ db, usuario, query }) => {
    const onde = ['r.familia_id = ?'];
    const params = [usuario.familiaId];
    if (usuario.papel === 'crianca') { onde.push('r.crianca_id = ?'); params.push(usuario.id); }
    if (query.status) {
      if (!['solicitado', 'entregue'].includes(query.status)) throw new HttpError(400, 'Status inválido.');
      onde.push('r.status = ?');
      params.push(query.status);
    }
    return { resgates: db.prepare(`${BASE_RESGATE} WHERE ${onde.join(' AND ')} ORDER BY r.id DESC LIMIT 100`).all(...params).map(serializar) };
  });

  r.post('/api/resgates/:id/entregar', ...resp, ({ db, usuario, params }) => {
    const id = idDe(params.id);
    const resgate = buscarResgate(db, id, usuario.familiaId);
    if (!resgate) throw new HttpError(404, 'Resgate não encontrado.');
    if (resgate.status === 'entregue') throw new HttpError(409, 'Este resgate já foi entregue.');
    db.prepare("UPDATE resgates SET status = 'entregue', entregue_em = ? WHERE id = ?").run(agora(), id);
    return { resgate: serializar(buscarResgate(db, id, usuario.familiaId)) };
  });
}
