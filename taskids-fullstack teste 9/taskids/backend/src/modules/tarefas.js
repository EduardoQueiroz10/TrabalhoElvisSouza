import { HttpError, criado, semConteudo } from '../http.js';
import { autenticar, exigirPapel } from '../seguranca.js';
import { agora, novoId, transacao, lancar } from '../db.js';
import { texto, inteiro, data, idDe, imagem, diasDaSemana } from '../validar.js';
import { buscarMembro } from './familia.js';
import { DIA, dia, sequencia } from '../calendario.js';
import { gerarGrupos, fecharGrupo } from './grupos.js';

// Moedas extras ao completar tantos dias seguidos com tarefa aprovada.
const BONUS_SEQUENCIA = { 3: 10, 7: 30 };

const STATUS = ['pendente', 'aguardando', 'aprovada', 'negada'];
const BASE = `
  SELECT t.id, t.titulo, t.descricao, t.emoji, t.pontos, t.prazo, t.status, t.nota,
         t.modelo_id IS NOT NULL AS repete, t.prova IS NOT NULL AS temProva, t.criada_em AS criadaEm, t.enviada_em AS enviadaEm, t.decidida_em AS decididaEm,
         t.crianca_id AS criancaId, c.nome AS criancaNome,
         t.grupo_id AS grupoId, g.titulo AS grupoTitulo, g.emoji AS grupoEmoji, g.pago_em IS NOT NULL AS grupoPago, g.modelo_id IS NOT NULL AS grupoRepete
  FROM tarefas t JOIN usuarios c ON c.id = t.crianca_id LEFT JOIN grupos g ON g.id = t.grupo_id`;

const serializar = ({ criancaId, criancaNome, repete, temProva, grupoId, grupoTitulo, grupoEmoji, grupoPago, grupoRepete, ...t }) => ({
  ...t, repete: Boolean(repete), temProva: Boolean(temProva), crianca: { id: criancaId, nome: criancaNome },
  grupo: grupoId ? { id: grupoId, titulo: grupoTitulo, emoji: grupoEmoji, pago: Boolean(grupoPago), repete: Boolean(grupoRepete) } : null,
});
const buscar = (db, id, familiaId) => db.prepare(`${BASE} WHERE t.id = ? AND t.familia_id = ?`).get(id, familiaId);
const devolver = (db, usuario, id) => ({ tarefa: serializar(buscar(db, id, usuario.familiaId)) });

export function listar(db, { familiaId, criancaId, status, prazoMin, ordem, limite = 200 }) {
  const onde = ['t.familia_id = ?'];
  const params = [familiaId];
  if (criancaId) { onde.push('t.crianca_id = ?'); params.push(criancaId); }
  if (status) { onde.push(`t.status IN (${status.map(() => '?').join()})`); params.push(...status); }
  if (prazoMin) { onde.push('t.prazo >= ?'); params.push(prazoMin); }
  const ordenar = ordem === 'recentes'
    ? 't.id DESC'
    : "CASE t.status WHEN 'aprovada' THEN 2 WHEN 'aguardando' THEN 1 ELSE 0 END, (t.prazo IS NULL), t.prazo, t.decidida_em DESC, t.id DESC";
  return db.prepare(`${BASE} WHERE ${onde.join(' AND ')} ORDER BY ${ordenar} LIMIT ?`).all(...params, limite).map(serializar);
}

export const criarTarefa = (db, t) => novoId(db.prepare(`
  INSERT INTO tarefas (familia_id, crianca_id, titulo, descricao, emoji, pontos, prazo, status, criada_por, criada_em, enviada_em, decidida_em, modelo_id)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
  t.familiaId, t.criancaId, t.titulo, t.descricao ?? null, t.emoji ?? null, t.pontos, t.prazo ?? null, t.status ?? 'pendente',
  t.criadaPor ?? null, t.criadaEm ?? agora(), t.enviadaEm ?? null, t.decididaEm ?? null, t.modeloId ?? null));

const campos = (corpo) => ({
  titulo: texto(corpo.titulo, 'Título', { min: 2, max: 100 }),
  descricao: texto(corpo.descricao, 'Descrição', { max: 500, opcional: true }),
  emoji: texto(corpo.emoji, 'Emoji', { max: 8, opcional: true }),
  pontos: inteiro(corpo.pontos, 'Moedas', { min: 1, max: 1000 }),
  prazo: data(corpo.prazo, 'Prazo'),
});

// Para uma criança, a tarefa de outra criança "não existe".
function exigir(db, usuario, id) {
  const tarefa = buscar(db, id, usuario.familiaId);
  if (!tarefa || (usuario.papel === 'crianca' && tarefa.criancaId !== usuario.id)) throw new HttpError(404, 'Tarefa não encontrada.');
  return tarefa;
}

const mudar = (db, t, status, { nota = null, enviadaEm = t.enviadaEm, decididaEm = null } = {}) =>
  db.prepare('UPDATE tarefas SET status = ?, nota = ?, enviada_em = ?, decidida_em = ? WHERE id = ?').run(status, nota, enviadaEm, decididaEm, t.id);

function exigirAguardando(tarefa) {
  if (tarefa.status !== 'aguardando') throw new HttpError(409, 'Esta tarefa não está aguardando aprovação.');
}

/**
 * Aprova uma tarefa. Tarefa solta paga na hora; tarefa de grupo não paga nada sozinha:
 * o grupo paga a soma de tudo quando a última tarefa dele for aprovada.
 */
function aprovarUma(db, config, usuario, tarefa, quando) {
  mudar(db, tarefa, 'aprovada', { decididaEm: quando });
  db.prepare('UPDATE tarefas SET prova = NULL WHERE id = ?').run(tarefa.id); // a foto só serve para decidir
  let grupo = null;
  if (tarefa.grupoId) grupo = fecharGrupo(db, tarefa.grupoId, quando);
  else lancar(db, { familiaId: usuario.familiaId, usuarioId: tarefa.criancaId, pontos: tarefa.pontos, tipo: 'tarefa', descricao: `concluiu "${tarefa.titulo}"`, quando });
  return { bonus: darBonus(db, config, usuario.familiaId, tarefa.criancaId, quando), grupo };
}

/** Se a sequência de dias acabou de chegar a um marco (3, 7...) e o bônus ainda não foi dado nesta sequência, credita. */
function darBonus(db, config, familiaId, criancaId, quando) {
  const lista = db.prepare("SELECT decidida_em AS decididaEm FROM tarefas WHERE crianca_id = ? AND status = 'aprovada' AND decidida_em >= ?")
    .all(criancaId, new Date(Date.now() - 20 * DIA).toISOString());
  const dias = sequencia(lista, config.fusoMinutos);
  const moedas = BONUS_SEQUENCIA[dias];
  if (!moedas) return null;
  const descricao = `Bônus: ${dias} dias seguidos`;
  const inicio = new Date(Date.parse(`${dia(Date.now() - (dias - 1) * DIA, config.fusoMinutos)}T00:00:00Z`) - config.fusoMinutos * 60_000).toISOString();
  if (db.prepare("SELECT 1 FROM lancamentos WHERE usuario_id = ? AND tipo = 'ajuste' AND descricao = ? AND criado_em >= ?").get(criancaId, descricao, inicio)) return null;
  lancar(db, { familiaId, usuarioId: criancaId, pontos: moedas, tipo: 'ajuste', descricao, quando });
  return { dias, moedas };
}

/**
 * Cria as tarefas de hoje das repetições ativas. Roda quando alguém abre a lista: não precisa de agendador.
 * Uma repetição gera no máximo uma tarefa por dia; as de dias anteriores que ninguém tocou saem da fila.
 */
export function gerarRepeticoes(db, config, familiaId) {
  const hoje = dia(Date.now(), config.fusoMinutos);
  const diaDaSemana = new Date(`${hoje}T00:00:00Z`).getUTCDay();
  const repeticoes = db.prepare(`
    SELECT r.* FROM repeticoes r JOIN usuarios c ON c.id = r.crianca_id
    WHERE r.familia_id = ? AND r.ativa = 1 AND c.ativo = 1`).all(familiaId);
  for (const r of repeticoes) {
    db.prepare("DELETE FROM tarefas WHERE modelo_id = ? AND status = 'pendente' AND prazo < ?").run(r.id, hoje);
    if (!r.dias.split(',').includes(String(diaDaSemana))) continue;
    db.prepare(`
      INSERT OR IGNORE INTO tarefas (familia_id, crianca_id, titulo, descricao, emoji, pontos, prazo, status, criada_por, criada_em, modelo_id)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'pendente', ?, ?, ?)`).run(r.familia_id, r.crianca_id, r.titulo, r.descricao, r.emoji, r.pontos, hoje, r.criada_por, agora(), r.id);
  }
  gerarGrupos(db, config, familiaId);
}

const REPETICOES = 'SELECT r.id, r.titulo, r.descricao, r.emoji, r.pontos, r.dias, r.crianca_id AS criancaId, c.nome AS criancaNome FROM repeticoes r JOIN usuarios c ON c.id = r.crianca_id';
const serializarRepeticao = ({ dias, criancaId, criancaNome, ...r }) => ({ ...r, dias: dias.split(',').map(Number), crianca: { id: criancaId, nome: criancaNome } });

export function rotasTarefas(r) {
  const resp = [autenticar, exigirPapel('responsavel')];

  r.get('/api/tarefas', autenticar, ({ db, config, usuario, query }) => {
    gerarRepeticoes(db, config, usuario.familiaId);
    const filtros = { familiaId: usuario.familiaId };
    if (usuario.papel === 'crianca') filtros.criancaId = usuario.id;
    else if (query.criancaId) filtros.criancaId = idDe(query.criancaId);
    if (query.status) {
      filtros.status = query.status.split(',');
      if (!filtros.status.every((s) => STATUS.includes(s))) throw new HttpError(400, 'Status inválido.');
    }
    return { tarefas: listar(db, filtros) };
  });

  r.post('/api/tarefas', ...resp, ({ db, usuario, body }) => {
    const dados = campos(body);
    const criancaId = inteiro(body.criancaId, 'Criança', { min: 1 });
    if (buscarMembro(db, criancaId, usuario.familiaId)?.papel !== 'crianca') throw new HttpError(400, 'Escolha uma criança da sua família.');
    return criado(devolver(db, usuario, criarTarefa(db, { ...dados, familiaId: usuario.familiaId, criancaId, criadaPor: usuario.id })));
  });

  // Repetições: "toda segunda e quarta", "todo dia"... Cada uma vira uma tarefa nova por dia marcado.
  r.get('/api/repeticoes', ...resp, ({ db, usuario }) => ({
    repeticoes: db.prepare(`${REPETICOES} WHERE r.familia_id = ? AND r.ativa = 1 AND c.ativo = 1 ORDER BY r.id DESC`).all(usuario.familiaId).map(serializarRepeticao),
  }));

  r.post('/api/repeticoes', ...resp, ({ db, config, usuario, body }) => {
    const dados = campos({ ...body, prazo: null });
    const dias = diasDaSemana(body.dias);
    const criancaId = inteiro(body.criancaId, 'Criança', { min: 1 });
    if (buscarMembro(db, criancaId, usuario.familiaId)?.papel !== 'crianca') throw new HttpError(400, 'Escolha uma criança da sua família.');
    const id = novoId(db.prepare(`
      INSERT INTO repeticoes (familia_id, crianca_id, titulo, descricao, emoji, pontos, dias, criada_por, criada_em)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(usuario.familiaId, criancaId, dados.titulo, dados.descricao, dados.emoji, dados.pontos, dias.join(','), usuario.id, agora()));
    gerarRepeticoes(db, config, usuario.familiaId); // se hoje é um dos dias, a tarefa já aparece
    return criado({ repeticao: serializarRepeticao(db.prepare(`${REPETICOES} WHERE r.id = ?`).get(id)) });
  });

  r.delete('/api/repeticoes/:id', ...resp, ({ db, usuario, params }) => {
    const id = idDe(params.id);
    const achou = db.prepare('UPDATE repeticoes SET ativa = 0 WHERE id = ? AND familia_id = ? AND ativa = 1').run(id, usuario.familiaId);
    if (!achou.changes) throw new HttpError(404, 'Repetição não encontrada.');
    db.prepare("DELETE FROM tarefas WHERE modelo_id = ? AND status = 'pendente'").run(id); // a de hoje, se ninguém começou, também sai
    return semConteudo();
  });

  // A foto-prova só existe enquanto a tarefa aguarda decisão.
  r.get('/api/tarefas/:id/prova', ...resp, ({ db, usuario, params }) => {
    const tarefa = exigir(db, usuario, idDe(params.id));
    const linha = db.prepare('SELECT prova FROM tarefas WHERE id = ?').get(tarefa.id);
    if (!linha?.prova) throw new HttpError(404, 'Esta tarefa não tem foto.');
    return { prova: linha.prova };
  });

  r.patch('/api/tarefas/:id', ...resp, ({ db, usuario, body, params }) => {
    const tarefa = exigir(db, usuario, idDe(params.id));
    if (tarefa.status === 'aprovada' || tarefa.status === 'aguardando') throw new HttpError(409, 'Só é possível editar tarefas que ainda não foram enviadas.');
    const c = campos({ ...tarefa, ...body });
    db.prepare('UPDATE tarefas SET titulo = ?, descricao = ?, emoji = ?, pontos = ?, prazo = ? WHERE id = ?').run(c.titulo, c.descricao, c.emoji, c.pontos, c.prazo, tarefa.id);
    return devolver(db, usuario, tarefa.id);
  });

  r.delete('/api/tarefas/:id', ...resp, ({ db, usuario, params }) => {
    const tarefa = exigir(db, usuario, idDe(params.id));
    if (tarefa.status === 'aprovada') throw new HttpError(409, 'Tarefas aprovadas fazem parte do histórico e não podem ser excluídas.');
    if (tarefa.grupoId) throw new HttpError(409, 'Esta tarefa faz parte de um grupo. Exclua o grupo inteiro.');
    db.prepare('DELETE FROM tarefas WHERE id = ?').run(tarefa.id);
    return semConteudo();
  });

  // A criança marca como feita e a tarefa fica aguardando o responsável.
  r.post('/api/tarefas/:id/concluir', autenticar, exigirPapel('crianca'), ({ db, usuario, body, params }) => {
    const tarefa = exigir(db, usuario, idDe(params.id));
    if (tarefa.status !== 'pendente' && tarefa.status !== 'negada') throw new HttpError(409, 'Esta tarefa já foi enviada.');
    const prova = body.prova == null ? null : imagem(body.prova, 110_000);
    mudar(db, tarefa, 'aguardando', { enviadaEm: agora() });
    db.prepare('UPDATE tarefas SET prova = ? WHERE id = ?').run(prova, tarefa.id);
    return devolver(db, usuario, tarefa.id);
  });

  // Aprovar credita as moedas no livro-caixa, uma única vez.
  r.post('/api/tarefas/:id/aprovar', ...resp, ({ db, config, usuario, params }) => {
    const tarefa = exigir(db, usuario, idDe(params.id));
    exigirAguardando(tarefa);
    const { bonus, grupo } = transacao(db, () => aprovarUma(db, config, usuario, tarefa, agora()));
    return { ...devolver(db, usuario, tarefa.id), bonus, grupo };
  });

  // Aprova de uma vez as tarefas do grupo que estão esperando. As moedas só saem quando o grupo todo estiver aprovado.
  r.post('/api/grupos/:id/aprovar', ...resp, ({ db, config, usuario, params }) => {
    const grupo = db.prepare('SELECT id FROM grupos WHERE id = ? AND familia_id = ? AND dias IS NULL').get(idDe(params.id), usuario.familiaId);
    if (!grupo) throw new HttpError(404, 'Grupo não encontrado.');
    const esperando = db.prepare("SELECT id FROM tarefas WHERE grupo_id = ? AND status = 'aguardando'").all(grupo.id);
    if (!esperando.length) throw new HttpError(409, 'Não há tarefas deste grupo esperando aprovação.');
    const quando = agora();
    return transacao(db, () => {
      let bonus = null;
      let pago = null;
      for (const { id } of esperando) {
        const feito = aprovarUma(db, config, usuario, buscar(db, id, usuario.familiaId), quando);
        bonus ??= feito.bonus;
        pago ??= feito.grupo;
      }
      return { aprovadas: esperando.length, bonus, grupo: pago };
    });
  });

  r.post('/api/tarefas/:id/negar', ...resp, ({ db, usuario, body, params }) => {
    const tarefa = exigir(db, usuario, idDe(params.id));
    exigirAguardando(tarefa);
    mudar(db, tarefa, 'negada', { nota: texto(body.nota, 'Recado', { max: 200, opcional: true }), decididaEm: agora() });
    db.prepare('UPDATE tarefas SET prova = NULL WHERE id = ?').run(tarefa.id);
    return devolver(db, usuario, tarefa.id);
  });
}
