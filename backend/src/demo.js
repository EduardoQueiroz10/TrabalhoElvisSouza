/** Família de demonstração (Silva): usada pelo `npm run seed` e pelo modo demonstração (DEMO=1). */
import { lancar } from './db.js';
import { cadastrar } from './modules/auth.js';
import { criarTarefa } from './modules/tarefas.js';
import { criarGrupo } from './modules/grupos.js';
import { criarRecompensa, criarResgate } from './modules/recompensas.js';

export const DEMO_EMAIL = 'maria@exemplo.com';
export const DEMO_SENHA = 'senha12345';

/** Apaga tudo (famílias levam junto membros, tarefas e moedas). Só o modo demonstração usa. */
export function limparTudo(db) {
  db.exec('DELETE FROM recompensas; DELETE FROM familias');
}

export async function semear(db, config) {
  const { corpo } = await cadastrar({
    db,
    config,
    body: {
      responsavel: { nome: 'Maria Silva', email: DEMO_EMAIL, senha: DEMO_SENHA },
      membros: [{ nome: 'Lucas', idade: 10 }, { nome: 'Júlia', idade: 8 }, { nome: 'João', idade: 41, adm: true }],
    },
  });
  const familiaId = corpo.familia.id;
  const criadaPor = corpo.usuario.id;
  const [lucas, julia] = corpo.membros.map((m) => m.membro.id);
  const atras = (dias) => new Date(Date.now() - dias * 86_400_000 - 3_600_000).toISOString();
  const prazo = (dias) => new Date(Date.now() + config.fusoMinutos * 60_000 + dias * 86_400_000).toISOString().slice(0, 10);

  // Tarefas já aprovadas nos últimos 7 dias
  const historico = [
    [6, lucas, 'Arrumar a cama', 10], [5, lucas, 'Lavar a louça', 20], [5, julia, 'Guardar os brinquedos', 15],
    [4, lucas, 'Fazer o dever de casa', 30], [3, lucas, 'Regar as plantas', 10], [3, julia, 'Arrumar a cama', 10],
    [2, lucas, 'Ler por 20 minutos', 25], [2, julia, 'Fazer o dever de casa', 30], [1, lucas, 'Arrumar a cama', 10],
    [1, julia, 'Ler por 20 minutos', 25], [0, lucas, 'Lavar a louça', 20], [0, julia, 'Regar as plantas', 10],
  ];
  for (const [dias, criancaId, titulo, pontos] of historico) {
    const quando = atras(dias);
    criarTarefa(db, { familiaId, criancaId, titulo, pontos, status: 'aprovada', criadaPor, criadaEm: quando, enviadaEm: quando, decididaEm: quando });
    lancar(db, { familiaId, usuarioId: criancaId, pontos, tipo: 'tarefa', descricao: `concluiu "${titulo}"`, quando });
  }

  // Em aberto
  for (const [criancaId, titulo, pontos, dias] of [[lucas, 'Tirar o lixo', 15, 1], [lucas, 'Organizar a mochila', 10, 2], [julia, 'Alimentar o cachorro', 15, 1], [julia, 'Escovar os dentes', 5, null]]) {
    criarTarefa(db, { familiaId, criancaId, titulo, pontos, prazo: dias && prazo(dias), criadaPor, criadaEm: atras(0) });
  }
  criarTarefa(db, { familiaId, criancaId: julia, titulo: 'Arrumar o quarto', pontos: 30, status: 'aguardando', criadaPor, criadaEm: atras(1), enviadaEm: atras(0) });

  // Uma tarefa que se repete todo dia
  db.prepare('INSERT INTO repeticoes (familia_id, crianca_id, titulo, emoji, pontos, dias, criada_por, criada_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .run(familiaId, lucas, 'Escovar os dentes', '🦷', 5, '0,1,2,3,4,5,6', criadaPor, atras(7));

  // Um grupo: as moedas só chegam quando as três tarefas estiverem prontas (uma já foi enviada)
  const grupo = criarGrupo(db, {
    familiaId, criancaId: lucas, criadaPor, titulo: 'Rotina da noite', emoji: '🌙',
    itens: [{ titulo: 'Guardar os brinquedos', emoji: '🧸', pontos: 5 }, { titulo: 'Tomar banho', emoji: '🛁', pontos: 5 }, { titulo: 'Preparar a roupa de amanhã', emoji: '👕', pontos: 5 }],
  });
  db.prepare("UPDATE tarefas SET status = 'aguardando', enviada_em = ? WHERE grupo_id = ? AND titulo = 'Guardar os brinquedos'").run(atras(0), grupo);

  // Recompensas e resgates
  const premios = [['1 hora de videogame', 'Lazer', '🎮', 50], ['Sorvete', 'Comida', '🍦', 30], ['Escolher o jantar', 'Comida', '🍕', 40], ['Dormir mais tarde', 'Privilégio', '🌙', 60], ['Cinema em família', 'Passeio', '🎬', 120]];
  const ids = premios.map(([titulo, categoria, emoji, custo]) => criarRecompensa(db, { familiaId, titulo, categoria, emoji, custo, criadaEm: atras(7) }));
  for (const [criancaId, i, status, dias] of [[lucas, 1, 'entregue', 2], [julia, 2, 'solicitado', 0]]) {
    const [titulo, , , custo] = premios[i];
    const quando = atras(dias);
    criarResgate(db, { familiaId, recompensaId: ids[i], criancaId, titulo, custo, status, criadoEm: quando, entregueEm: status === 'entregue' ? quando : null });
    lancar(db, { familiaId, usuarioId: criancaId, pontos: -custo, tipo: 'resgate', descricao: `resgatou "${titulo}"`, quando });
  }
  return { email: DEMO_EMAIL, senha: DEMO_SENHA, membros: corpo.membros };
}
