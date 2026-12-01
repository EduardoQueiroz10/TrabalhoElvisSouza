import { HttpError } from '../http.js';
import { autenticar, exigirPapel } from '../seguranca.js';
import { saldoDe, xpDe, agora } from '../db.js';
import { idDe } from '../validar.js';
import { listar, gerarRepeticoes } from './tarefas.js';
import { buscarFamilia, buscarMembro } from './familia.js';
import { metaDe } from './recompensas.js';
import { chatNaoLidas, avisosNaoLidos } from './mensagens.js';
import { DIA, dia, sequencia } from '../calendario.js';

const XP_POR_NIVEL = 200;
const TITULOS = ['Novato', 'Aprendiz', 'Explorador de Bronze', 'Explorador de Prata', 'Explorador de Ouro', 'Mestre Explorador'];
const ROTULOS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const CONQUISTAS = [
  { id: 'primeira', emoji: '🌟', nome: 'Primeira missão', descricao: 'Complete a sua primeira tarefa', ok: (e) => e.tarefas >= 1 },
  { id: 'fogo', emoji: '🔥', nome: 'Pegando fogo', descricao: 'Faça tarefas por 3 dias seguidos', ok: (e) => e.sequencia >= 3 },
  { id: 'pontual', emoji: '⏰', nome: 'Pontual', descricao: 'Faça tarefas por 7 dias seguidos', ok: (e) => e.sequencia >= 7 },
  { id: 'organizado', emoji: '📚', nome: 'Super Organizado', descricao: 'Complete 10 tarefas', ok: (e) => e.tarefas >= 10 },
  { id: 'premio', emoji: '🎁', nome: 'Primeiro prêmio', descricao: 'Troque suas moedas por um prêmio', ok: (e) => e.resgates >= 1 },
  { id: 'mestre', emoji: '👑', nome: 'Mestre', descricao: 'Complete 50 tarefas', ok: (e) => e.tarefas >= 50 },
];

function nivel(xp) {
  const n = Math.floor(xp / XP_POR_NIVEL) + 1;
  const xpNoNivel = xp % XP_POR_NIVEL;
  return { nivel: n, titulo: TITULOS[Math.min(n, TITULOS.length) - 1], xpNoNivel, xpPorNivel: XP_POR_NIVEL, faltam: XP_POR_NIVEL - xpNoNivel };
}

// criancaId nulo = família inteira
const contar = (db, tabela, familiaId, criancaId, extra = '') =>
  db.prepare(`SELECT COUNT(*) AS n FROM ${tabela} WHERE familia_id = ? AND (? IS NULL OR crianca_id = ?) ${extra}`).get(familiaId, criancaId, criancaId).n;

const aprovadas = (db, familiaId, criancaId, dias) => db.prepare(`
  SELECT decidida_em AS decididaEm, pontos FROM tarefas
  WHERE familia_id = ? AND (? IS NULL OR crianca_id = ?) AND status = 'aprovada' AND decidida_em >= ?`)
  .all(familiaId, criancaId, criancaId, new Date(Date.now() - dias * DIA).toISOString());

function semana(lista, fuso) {
  const dias = Array.from({ length: 7 }, (_, i) => dia(Date.now() - (6 - i) * DIA, fuso))
    .map((d) => ({ dia: d, rotulo: ROTULOS[new Date(d).getUTCDay()], tarefas: 0, pontos: 0 }));
  for (const a of lista) {
    const item = dias.find((d) => d.dia === dia(Date.parse(a.decididaEm), fuso));
    if (item) { item.tarefas++; item.pontos += a.pontos; }
  }
  return dias;
}

function progressoDe(db, config, familiaId, criancaId) {
  const crianca = buscarMembro(db, criancaId, familiaId);
  if (crianca?.papel !== 'crianca') throw new HttpError(404, 'Criança não encontrada.');
  const lista = aprovadas(db, familiaId, criancaId, 400);
  const tarefas = contar(db, 'tarefas', familiaId, criancaId, "AND status = 'aprovada'");
  const seq = sequencia(lista, config.fusoMinutos);
  const resgates = contar(db, 'resgates', familiaId, criancaId);
  const xp = xpDe(db, criancaId);
  return {
    crianca: { id: crianca.id, nome: crianca.nome },
    saldo: saldoDe(db, criancaId),
    xp,
    ...nivel(xp),
    tarefasConcluidas: tarefas,
    premiosResgatados: resgates,
    sequencia: seq,
    semana: semana(lista, config.fusoMinutos),
    conquistas: CONQUISTAS.map(({ ok, ...c }) => ({ ...c, desbloqueada: ok({ tarefas, sequencia: seq, resgates }) })),
  };
}

function painel(db, config, usuario) {
  const f = usuario.familiaId;
  gerarRepeticoes(db, config, f);
  const hoje = dia(Date.now(), config.fusoMinutos);
  return {
    familia: buscarFamilia(db, f),
    totais: {
      membros: db.prepare('SELECT COUNT(*) AS n FROM usuarios WHERE familia_id = ? AND ativo = 1').get(f).n,
      saldoTotal: db.prepare('SELECT COALESCE(SUM(pontos), 0) AS v FROM lancamentos WHERE familia_id = ?').get(f).v,
      resgates: contar(db, 'resgates', f, null),
      tarefasConcluidas: contar(db, 'tarefas', f, null, "AND status = 'aprovada'"),
    },
    semana: semana(aprovadas(db, f, null, 8), config.fusoMinutos),
    // Uma linha por criança, para comparar a semana de cada uma.
    criancas: db.prepare("SELECT id, nome, foto, avatar FROM usuarios WHERE familia_id = ? AND papel = 'crianca' AND ativo = 1 ORDER BY id").all(f)
      .map((c) => ({
        ...c, saldo: saldoDe(db, c.id), semana: semana(aprovadas(db, f, c.id, 8), config.fusoMinutos),
        ganhas: db.prepare('SELECT COALESCE(SUM(pontos), 0) AS n FROM lancamentos WHERE usuario_id = ? AND pontos > 0 AND criado_em >= ?').get(c.id, new Date(Date.now() - 7 * DIA).toISOString()).n,
      })),
    atividades: db.prepare(`
      SELECT l.id, u.nome, u.foto, u.avatar, l.pontos, l.tipo, l.descricao, l.criado_em AS criadoEm
      FROM lancamentos l JOIN usuarios u ON u.id = l.usuario_id
      WHERE l.familia_id = ? ORDER BY l.criado_em DESC, l.id DESC LIMIT 8`).all(f),
    emAndamento: listar(db, { familiaId: f, status: ['aguardando', 'pendente', 'negada'], ordem: 'recentes', limite: 5 }),
    proximas: listar(db, { familiaId: f, status: ['pendente', 'negada'], prazoMin: hoje, limite: 5 }),
  };
}

export function rotasProgresso(r) {
  // Números do topo das telas: pendências (responsável) ou saldo e nível (criança).
  r.get('/api/resumo', autenticar, ({ db, usuario }) => {
    if (usuario.papel === 'crianca') {
      const abertas = db.prepare("SELECT COUNT(*) AS n FROM tarefas WHERE crianca_id = ? AND status IN ('pendente', 'negada')").get(usuario.id).n;
      const saldo = saldoDe(db, usuario.id);
      return { saldo, ...nivel(xpDe(db, usuario.id)), meta: metaDe(db, usuario), missoesAbertas: abertas, avisosNovos: avisosNaoLidos(db, usuario.id), chatNovas: chatNaoLidas(db, usuario) };
    }
    return {
      tarefasAguardando: contar(db, 'tarefas', usuario.familiaId, null, "AND status = 'aguardando'"),
      resgatesSolicitados: contar(db, 'resgates', usuario.familiaId, null, "AND status = 'solicitado'"),
      chatNovas: chatNaoLidas(db, usuario),
      travado: usuario.temPin && !(usuario.pinAte > agora()), // a tela pede o PIN assim que vê isso
    };
  });

  r.get('/api/progresso', autenticar, ({ db, config, usuario, query }) => {
    if (usuario.papel === 'crianca') return progressoDe(db, config, usuario.familiaId, usuario.id);
    if (!query.criancaId) throw new HttpError(400, 'Informe criancaId.');
    return progressoDe(db, config, usuario.familiaId, idDe(query.criancaId));
  });

  // Extrato de moedas: a criança vê o dela; o responsável escolhe a criança.
  r.get('/api/extrato', autenticar, (ctx) => {
    const { db, usuario, query } = ctx;
    let criancaId = usuario.id;
    if (usuario.papel === 'responsavel') {
      exigirPapel('responsavel')(ctx);
      if (!query.criancaId) throw new HttpError(400, 'Informe criancaId.');
      criancaId = idDe(query.criancaId);
    }
    const crianca = buscarMembro(db, criancaId, usuario.familiaId);
    if (crianca?.papel !== 'crianca') throw new HttpError(404, 'Criança não encontrada.');
    return {
      crianca: { id: crianca.id, nome: crianca.nome },
      saldo: saldoDe(db, criancaId),
      lancamentos: db.prepare('SELECT id, pontos, tipo, descricao, criado_em AS criadoEm FROM lancamentos WHERE usuario_id = ? ORDER BY criado_em DESC, id DESC LIMIT 100').all(criancaId),
    };
  });

  r.get('/api/painel', autenticar, exigirPapel('responsavel'), ({ db, config, usuario }) => painel(db, config, usuario));
}
