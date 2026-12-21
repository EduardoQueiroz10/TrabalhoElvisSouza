import { HttpError, criado, semConteudo } from '../http.js';
import { autenticar, exigirPapel } from '../seguranca.js';
import { agora, novoId, transacao, lancar } from '../db.js';
import { texto, inteiro, data, idDe, diasDaSemana } from '../validar.js';
import { buscarMembro } from './familia.js';
import { dia } from '../calendario.js';

const MAX_ITENS = 15;

function inserirTarefas(db, { familiaId, criancaId, criadaPor }, grupoId, itens, prazo) {
  for (const i of itens) {
    db.prepare(`
      INSERT INTO tarefas (familia_id, crianca_id, titulo, emoji, pontos, prazo, status, criada_por, criada_em, grupo_id)
      VALUES (?, ?, ?, ?, ?, ?, 'pendente', ?, ?, ?)`).run(familiaId, criancaId, i.titulo, i.emoji ?? null, i.pontos, prazo, criadaPor ?? null, agora(), grupoId);
  }
}

/**
 * Grupo de uma vez só: já nasce com as tarefas. Com `dias`, vira um modelo que se repete:
 * guarda as tarefas em JSON e cria o grupo do dia quando alguém abre a lista (ver gerarGrupos).
 */
export function criarGrupo(db, g) {
  const modelo = Boolean(g.dias);
  const id = novoId(db.prepare(`
    INSERT INTO grupos (familia_id, crianca_id, titulo, emoji, itens, dias, prazo, criada_por, criada_em)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(g.familiaId, g.criancaId, g.titulo, g.emoji ?? null,
    modelo ? JSON.stringify(g.itens) : null, modelo ? g.dias.join(',') : null, modelo ? null : g.prazo ?? null, g.criadaPor ?? null, g.criadaEm ?? agora()));
  if (!modelo) inserirTarefas(db, g, id, g.itens, g.prazo ?? null);
  return id;
}

/** Cria o grupo de hoje de cada modelo ativo e tira os de dias anteriores que ninguém tocou. */
export function gerarGrupos(db, config, familiaId) {
  const hoje = dia(Date.now(), config.fusoMinutos);
  const diaDaSemana = new Date(`${hoje}T00:00:00Z`).getUTCDay();
  const modelos = db.prepare(`
    SELECT g.* FROM grupos g JOIN usuarios c ON c.id = g.crianca_id
    WHERE g.familia_id = ? AND g.dias IS NOT NULL AND g.ativa = 1 AND c.ativo = 1`).all(familiaId);
  for (const m of modelos) {
    db.prepare(`
      DELETE FROM grupos WHERE modelo_id = ? AND prazo < ? AND pago_em IS NULL
        AND NOT EXISTS (SELECT 1 FROM tarefas t WHERE t.grupo_id = grupos.id AND t.status <> 'pendente')`).run(m.id, hoje);
    if (!m.dias.split(',').includes(String(diaDaSemana))) continue;
    const novo = db.prepare(`
      INSERT OR IGNORE INTO grupos (familia_id, crianca_id, titulo, emoji, modelo_id, prazo, criada_por, criada_em)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).run(m.familia_id, m.crianca_id, m.titulo, m.emoji, m.id, hoje, m.criada_por, agora());
    if (novo.changes) inserirTarefas(db, { familiaId: m.familia_id, criancaId: m.crianca_id, criadaPor: m.criada_por }, novoId(novo), JSON.parse(m.itens), hoje);
  }
}

/**
 * Se todas as tarefas do grupo estão aprovadas e as moedas ainda não foram dadas, credita a soma de uma vez.
 * Devolve { titulo, moedas } quando acabou de pagar, ou null.
 */
export function fecharGrupo(db, grupoId, quando) {
  const g = db.prepare('SELECT id, familia_id AS familiaId, crianca_id AS criancaId, titulo, pago_em AS pagoEm FROM grupos WHERE id = ?').get(grupoId);
  if (!g || g.pagoEm) return null;
  const t = db.prepare("SELECT COUNT(*) AS n, SUM(status = 'aprovada') AS prontas, SUM(pontos) AS moedas FROM tarefas WHERE grupo_id = ?").get(grupoId);
  if (!t.n || t.prontas !== t.n) return null;
  lancar(db, { familiaId: g.familiaId, usuarioId: g.criancaId, pontos: t.moedas, tipo: 'tarefa', descricao: `concluiu o grupo "${g.titulo}"`, quando });
  db.prepare('UPDATE grupos SET pago_em = ? WHERE id = ?').run(quando, grupoId);
  return { titulo: g.titulo, moedas: t.moedas };
}

function validarItens(brutos) {
  if (!Array.isArray(brutos) || brutos.length < 2 || brutos.length > MAX_ITENS) throw new HttpError(400, `Um grupo precisa de 2 a ${MAX_ITENS} tarefas.`);
  return brutos.map((i, n) => ({
    titulo: texto(i?.titulo, `Tarefa ${n + 1}`, { min: 2, max: 100 }),
    emoji: texto(i?.emoji, 'Emoji', { max: 8, opcional: true }),
    pontos: inteiro(i?.pontos, `Moedas da tarefa ${n + 1}`, { min: 1, max: 1000 }),
  }));
}

const descreverModelo = ({ criancaId, criancaNome, dias, itens, ...m }) => {
  const lista = JSON.parse(itens);
  return { ...m, dias: dias.split(',').map(Number), itens: lista, total: lista.reduce((soma, i) => soma + i.pontos, 0), crianca: { id: criancaId, nome: criancaNome } };
};

export function rotasGrupos(r) {
  const resp = [autenticar, exigirPapel('responsavel')];

  r.post('/api/grupos', ...resp, ({ db, config, usuario, body }) => {
    const titulo = texto(body.titulo, 'Nome do grupo', { min: 2, max: 60 });
    const emoji = texto(body.emoji, 'Emoji', { max: 8, opcional: true });
    const criancaId = inteiro(body.criancaId, 'Criança', { min: 1 });
    if (buscarMembro(db, criancaId, usuario.familiaId)?.papel !== 'crianca') throw new HttpError(400, 'Escolha uma criança da sua família.');
    const itens = validarItens(body.itens);
    const dias = body.dias == null ? null : diasDaSemana(body.dias);
    const prazo = dias ? null : data(body.prazo, 'Prazo');
    const id = transacao(db, () => criarGrupo(db, { familiaId: usuario.familiaId, criancaId, titulo, emoji, itens, dias, prazo, criadaPor: usuario.id }));
    if (dias) gerarGrupos(db, config, usuario.familiaId); // se hoje é um dos dias, o grupo já aparece
    return criado({ grupo: { id, titulo, emoji, repete: Boolean(dias), total: itens.reduce((soma, i) => soma + i.pontos, 0) } });
  });

  // Os grupos que se repetem (os do dia aparecem junto das tarefas).
  r.get('/api/grupos/modelos', ...resp, ({ db, usuario }) => ({
    modelos: db.prepare(`
      SELECT g.id, g.titulo, g.emoji, g.dias, g.itens, g.crianca_id AS criancaId, c.nome AS criancaNome
      FROM grupos g JOIN usuarios c ON c.id = g.crianca_id
      WHERE g.familia_id = ? AND g.dias IS NOT NULL AND g.ativa = 1 AND c.ativo = 1 ORDER BY g.id DESC`).all(usuario.familiaId).map(descreverModelo),
  }));

  r.delete('/api/grupos/:id', ...resp, ({ db, usuario, params }) => {
    const g = db.prepare('SELECT id, dias, pago_em AS pagoEm FROM grupos WHERE id = ? AND familia_id = ? AND ativa = 1').get(idDe(params.id), usuario.familiaId);
    if (!g) throw new HttpError(404, 'Grupo não encontrado.');
    if (g.pagoEm) throw new HttpError(409, 'Este grupo já foi concluído e faz parte do histórico.');
    transacao(db, () => {
      if (g.dias) { // modelo: para de repetir e tira o grupo de hoje, se ninguém começou
        db.prepare('UPDATE grupos SET ativa = 0 WHERE id = ?').run(g.id);
        db.prepare(`DELETE FROM grupos WHERE modelo_id = ? AND pago_em IS NULL
          AND NOT EXISTS (SELECT 1 FROM tarefas t WHERE t.grupo_id = grupos.id AND t.status <> 'pendente')`).run(g.id);
      } else {
        db.prepare('DELETE FROM grupos WHERE id = ?').run(g.id); // as tarefas vão junto
      }
    });
    return semConteudo();
  });
}
