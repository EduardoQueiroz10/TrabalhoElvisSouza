import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { config as base } from '../src/config.js';
import { abrirBanco } from '../src/db.js';
import { criarApp } from '../src/app.js';
import { criarTarefa } from '../src/modules/tarefas.js';
import { dia, DIA } from '../src/calendario.js';

const config = { ...base, loginMaxFalhas: 3 };
let servidor;
let url;
let db;

before(async () => {
  db = abrirBanco(':memory:');
  servidor = http.createServer(criarApp({ db, config }));
  await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
  url = `http://127.0.0.1:${servidor.address().port}/api`;
});
after(() => {
  servidor.closeAllConnections();
  return new Promise((ok) => servidor.close(ok));
});

async function chamar(metodo, caminho, corpo, token) {
  const r = await fetch(url + caminho, {
    method: metodo,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  const texto = await r.text();
  return { status: r.status, corpo: texto ? JSON.parse(texto) : null };
}
const status = async (...args) => (await chamar(...args)).status;
const tokenDoLink = (link) => new URL(link).searchParams.get('token');

/** Cria uma família (Maria responsável, Lucas criança, João responsável) e devolve os tokens de sessão. */
async function novaFamilia(sufixo = '') {
  const r = await chamar('POST', '/auth/cadastro', {
    responsavel: { nome: 'Maria Silva', email: `maria${sufixo}@teste.com`, senha: 'senha12345' },
    membros: [{ nome: 'Lucas', idade: 10 }, { nome: 'João', idade: 40, adm: true }],
  });
  assert.equal(r.status, 201);
  const lucas = r.corpo.membros.find((m) => m.membro.nome === 'Lucas');
  const acesso = await chamar('POST', '/auth/acesso', { token: tokenDoLink(lucas.link) });
  assert.equal(acesso.status, 200);
  return { pai: r.corpo.token, lucas: acesso.corpo.token, lucasId: lucas.membro.id, cadastro: r.corpo };
}

test('cadastro cria família, responsável e membros com link', async () => {
  const f = await novaFamilia('a');
  assert.equal(f.cadastro.familia.nome, 'Família Silva');
  assert.equal(f.cadastro.usuario.papel, 'responsavel');
  assert.deepEqual(f.cadastro.membros.map((m) => m.membro.papel), ['crianca', 'responsavel']);
  assert.match(f.cadastro.membros[0].link, /\/pages\/acesso\/\?token=/);
  assert.equal((await chamar('GET', '/auth/me', null, f.lucas)).corpo.usuario.papel, 'crianca');
});

test('validações do cadastro e login', async () => {
  const dados = (senha, email) => ({ responsavel: { nome: 'Ana Souza', email, senha } });
  assert.equal(await status('POST', '/auth/cadastro', dados('curta', 'ana@teste.com')), 400);
  assert.equal(await status('POST', '/auth/cadastro', dados('senha12345', 'sem-arroba')), 400);
  assert.equal(await status('POST', '/auth/cadastro', dados('senha12345', 'maria@teste.com')), 201);
  assert.equal(await status('POST', '/auth/cadastro', dados('senha12345', 'MARIA@teste.com')), 409); // maiúsculas não contam
  const ok = await chamar('POST', '/auth/login', { email: 'maria@teste.com', senha: 'senha12345' });
  assert.equal(ok.status, 200);
  assert.ok(ok.corpo.token);
});

test('login errado devolve 401 genérico e bloqueia após muitas tentativas', async () => {
  for (let i = 0; i < 3; i++) {
    const r = await chamar('POST', '/auth/login', { email: 'maria@teste.com', senha: 'errada123' });
    assert.equal(r.status, 401);
    assert.equal(r.corpo.erro, 'E-mail ou senha incorretos.');
  }
  assert.equal(await status('POST', '/auth/login', { email: 'maria@teste.com', senha: 'errada123' }), 429);
});

test('sem token é 401; criança não acessa rotas de responsável', async () => {
  const f = await novaFamilia('b');
  assert.deepEqual((await chamar('GET', '/saude')).corpo, { ok: true, versao: 3 });
  assert.equal(await status('GET', '/tarefas'), 401);
  assert.equal(await status('POST', '/tarefas', { titulo: 'x' }, f.lucas), 403);
  assert.equal(await status('GET', '/painel', null, f.lucas), 403);
  assert.equal(await status('GET', '/familia', null, f.lucas), 403);
  assert.equal(await status('GET', '/nao-existe'), 404);
});

test('fluxo completo: criar, concluir, aprovar, pontos, resgatar, entregar', async () => {
  const f = await novaFamilia('c');
  const criar = (titulo, pontos) => chamar('POST', '/tarefas', { titulo, pontos, criancaId: f.lucasId, prazo: '2099-01-01' }, f.pai);

  const t1 = (await criar('Arrumar a cama', 20)).corpo.tarefa;
  assert.equal(t1.status, 'pendente');
  assert.equal(await status('POST', `/tarefas/${t1.id}/aprovar`, null, f.pai), 409); // ainda não foi enviada

  assert.equal((await chamar('POST', `/tarefas/${t1.id}/concluir`, null, f.lucas)).corpo.tarefa.status, 'aguardando');
  assert.equal(await status('POST', `/tarefas/${t1.id}/concluir`, null, f.lucas), 409); // não envia duas vezes
  assert.equal((await chamar('GET', '/resumo', null, f.pai)).corpo.tarefasAguardando, 1);

  assert.equal((await chamar('POST', `/tarefas/${t1.id}/aprovar`, null, f.pai)).corpo.tarefa.status, 'aprovada');
  assert.equal(await status('POST', `/tarefas/${t1.id}/aprovar`, null, f.pai), 409); // não paga duas vezes

  let p = (await chamar('GET', '/progresso', null, f.lucas)).corpo;
  assert.deepEqual([p.saldo, p.xp, p.nivel, p.tarefasConcluidas, p.sequencia, p.semana.length], [20, 20, 1, 1, 1, 7]);
  assert.equal(p.semana.at(-1).tarefas, 1);
  assert.equal(p.conquistas.find((c) => c.id === 'primeira').desbloqueada, true);

  const recompensa = (await chamar('POST', '/recompensas', { titulo: 'Sorvete', categoria: 'Comida', emoji: '🍦', custo: 50 }, f.pai)).corpo.recompensa;
  const tentativa = await chamar('POST', `/recompensas/${recompensa.id}/resgatar`, null, f.lucas);
  assert.equal(tentativa.status, 409);
  assert.match(tentativa.corpo.erro, /Faltam 30 moedas/);

  const t2 = (await criar('Lavar a louça', 40)).corpo.tarefa;
  await chamar('POST', `/tarefas/${t2.id}/concluir`, null, f.lucas);
  await chamar('POST', `/tarefas/${t2.id}/aprovar`, null, f.pai);

  const resgate = await chamar('POST', `/recompensas/${recompensa.id}/resgatar`, null, f.lucas);
  assert.equal(resgate.status, 201);
  assert.equal(resgate.corpo.saldo, 10);
  p = (await chamar('GET', '/progresso', null, f.lucas)).corpo;
  assert.deepEqual([p.saldo, p.xp, p.premiosResgatados], [10, 60, 1]); // o XP não diminui ao gastar pontos

  const id = resgate.corpo.resgate.id;
  assert.equal(await status('POST', `/resgates/${id}/entregar`, null, f.lucas), 403);
  assert.equal((await chamar('POST', `/resgates/${id}/entregar`, null, f.pai)).corpo.resgate.status, 'entregue');
  assert.equal(await status('POST', `/resgates/${id}/entregar`, null, f.pai), 409);

  const painel = (await chamar('GET', '/painel', null, f.pai)).corpo;
  assert.equal(painel.totais.tarefasConcluidas, 2);
  assert.equal(painel.totais.saldoTotal, 10);
  assert.equal(painel.atividades.length, 3);
  assert.match(painel.atividades[0].descricao, /resgatou "Sorvete"/);
});

test('tarefa negada volta para a criança refazer', async () => {
  const f = await novaFamilia('d');
  const t = (await chamar('POST', '/tarefas', { titulo: 'Guardar brinquedos', pontos: 10, criancaId: f.lucasId }, f.pai)).corpo.tarefa;
  await chamar('POST', `/tarefas/${t.id}/concluir`, null, f.lucas);
  const negada = await chamar('POST', `/tarefas/${t.id}/negar`, { nota: 'Ainda tem brinquedo no chão' }, f.pai);
  assert.deepEqual([negada.corpo.tarefa.status, negada.corpo.tarefa.nota], ['negada', 'Ainda tem brinquedo no chão']);
  assert.equal((await chamar('POST', `/tarefas/${t.id}/concluir`, null, f.lucas)).corpo.tarefa.status, 'aguardando');
  assert.equal((await chamar('GET', '/progresso', null, f.lucas)).corpo.saldo, 0);
});

test('uma família nunca enxerga nem altera dados de outra', async () => {
  const a = await novaFamilia('e1');
  const b = await novaFamilia('e2');
  const tarefa = (await chamar('POST', '/tarefas', { titulo: 'Tarefa da família A', pontos: 5, criancaId: a.lucasId }, a.pai)).corpo.tarefa;
  assert.equal((await chamar('GET', '/tarefas', null, b.pai)).corpo.tarefas.length, 0);
  assert.equal(await status('POST', `/tarefas/${tarefa.id}/aprovar`, null, b.pai), 404);
  assert.equal(await status('DELETE', `/tarefas/${tarefa.id}`, null, b.pai), 404);
  assert.equal(await status('POST', '/tarefas', { titulo: 'Intrusa', pontos: 5, criancaId: a.lucasId }, b.pai), 400);
  assert.equal(await status('DELETE', `/familia/membros/${a.lucasId}`, null, b.pai), 404);
  assert.equal(await status('POST', `/tarefas/${tarefa.id}/concluir`, null, b.lucas), 404); // criança de outra família
});

test('gestão da família: link novo invalida o antigo; não remove a si mesmo', async () => {
  const f = await novaFamilia('f');
  const linkAntigo = f.cadastro.membros[0].link;
  const novo = await chamar('POST', `/familia/membros/${f.lucasId}/link`, null, f.pai);
  assert.notEqual(novo.corpo.link, linkAntigo);
  assert.equal(await status('POST', '/auth/acesso', { token: tokenDoLink(linkAntigo) }), 401);
  assert.equal(await status('POST', '/auth/acesso', { token: tokenDoLink(novo.corpo.link) }), 200);
  assert.equal(await status('GET', '/auth/me', null, f.lucas), 401); // a sessão do link antigo foi encerrada

  assert.equal(await status('DELETE', `/familia/membros/${f.cadastro.usuario.id}`, null, f.pai), 409);
  const adicionado = await chamar('POST', '/familia/membros', { nome: 'Júlia', idade: 8 }, f.pai);
  assert.equal(adicionado.status, 201);
  assert.equal(await status('DELETE', `/familia/membros/${adicionado.corpo.membro.id}`, null, f.pai), 204);
  assert.equal((await chamar('GET', '/familia', null, f.pai)).corpo.membros.length, 3);
});

test('alterar senha exige a atual e encerra as outras sessões', async () => {
  const f = await novaFamilia('g');
  const outraSessao = (await chamar('POST', '/auth/login', { email: 'mariag@teste.com', senha: 'senha12345' })).corpo.token;
  assert.equal(await status('POST', '/auth/senha', { atual: 'errada', nova: 'novasenha123' }, f.pai), 400);
  assert.equal(await status('POST', '/auth/senha', { atual: 'senha12345', nova: 'novasenha123' }, f.pai), 200);
  assert.equal(await status('GET', '/auth/me', null, outraSessao), 401);
  assert.equal(await status('GET', '/auth/me', null, f.pai), 200);
  assert.equal(await status('POST', '/auth/login', { email: 'mariag@teste.com', senha: 'novasenha123' }), 200);
  assert.equal(await status('POST', '/auth/senha', { atual: 'x', nova: 'novasenha123' }, f.lucas), 400); // criança não tem senha
});

test('perfil: troca nome e foto, valida e remove a foto', async () => {
  const f = await novaFamilia('i');
  const jpeg = `data:image/jpeg;base64,${Buffer.from('imagem de teste').toString('base64')}`;

  const r = await chamar('PATCH', '/auth/me', { nome: 'Lucas Souza', foto: jpeg }, f.lucas);
  assert.equal(r.status, 200);
  assert.deepEqual([r.corpo.usuario.nome, r.corpo.usuario.foto], ['Lucas Souza', jpeg]);
  assert.equal((await chamar('GET', '/auth/me', null, f.lucas)).corpo.usuario.foto, jpeg);
  assert.equal((await chamar('GET', '/familia', null, f.pai)).corpo.membros.find((m) => m.id === f.lucasId).foto, jpeg);

  assert.equal(await status('PATCH', '/auth/me', { nome: 'x' }, f.lucas), 400);
  assert.equal(await status('PATCH', '/auth/me', { foto: 'data:text/html;base64,PHNjcmlwdD4=' }, f.lucas), 400);
  assert.equal(await status('PATCH', '/auth/me', { foto: `data:image/jpeg;base64,${'A'.repeat(70_000)}` }, f.lucas), 400);
  assert.equal(await status('PATCH', '/auth/me', { nome: 'Outro Nome', foto: 'invalida' }, f.lucas), 400);
  assert.equal((await chamar('GET', '/auth/me', null, f.lucas)).corpo.usuario.nome, 'Lucas Souza'); // nada foi salvo pela metade

  const semFoto = await chamar('PATCH', '/auth/me', { foto: null }, f.lucas);
  assert.deepEqual([semFoto.corpo.usuario.nome, semFoto.corpo.usuario.foto], ['Lucas Souza', null]);
  assert.equal((await chamar('PATCH', '/auth/me', { nome: 'Maria Souza' }, f.pai)).corpo.usuario.nome, 'Maria Souza');
  assert.equal(await status('PATCH', '/auth/me', { nome: 'Alguém' }), 401);
});

test('criança só enxerga e faz o que o responsável distribuiu para ela', async () => {
  const f = await novaFamilia('j');
  const julia = (await chamar('POST', '/familia/membros', { nome: 'Júlia', idade: 8 }, f.pai)).corpo;
  const juliaToken = (await chamar('POST', '/auth/acesso', { token: tokenDoLink(julia.link) })).corpo.token;
  const criar = async (titulo, criancaId) => (await chamar('POST', '/tarefas', { titulo, pontos: 10, criancaId }, f.pai)).corpo.tarefa;
  const deLucas = await criar('Tarefa do Lucas', f.lucasId);
  const deJulia = await criar('Tarefa da Júlia', julia.membro.id);
  const recompensa = (await chamar('POST', '/recompensas', { titulo: 'Sorvete', custo: 5 }, f.pai)).corpo.recompensa;

  // só as próprias tarefas, mesmo pedindo as da irmã
  for (const filtro of ['', `?criancaId=${julia.membro.id}`]) {
    const ids = (await chamar('GET', `/tarefas${filtro}`, null, f.lucas)).corpo.tarefas.map((t) => t.id);
    assert.deepEqual(ids, [deLucas.id]);
  }
  assert.equal(await status('POST', `/tarefas/${deJulia.id}/concluir`, null, f.lucas), 404);
  assert.equal((await chamar('GET', `/progresso?criancaId=${julia.membro.id}`, null, f.lucas)).corpo.crianca.id, f.lucasId); // pedido ignorado

  // nenhuma rota de responsável funciona com a sessão da criança (o id nem chega a ser olhado)
  const proibidas = [
    ['GET', '/painel'], ['GET', '/familia'], ['PATCH', '/familia'], ['POST', '/familia/membros'],
    ['PATCH', '/familia/membros/1'], ['DELETE', '/familia/membros/1'], ['POST', '/familia/membros/1/link'],
    ['POST', '/tarefas'], ['PATCH', `/tarefas/${deLucas.id}`], ['DELETE', `/tarefas/${deLucas.id}`],
    ['POST', `/tarefas/${deLucas.id}/aprovar`], ['POST', `/tarefas/${deLucas.id}/negar`],
    ['POST', '/recompensas'], ['PATCH', `/recompensas/${recompensa.id}`], ['DELETE', `/recompensas/${recompensa.id}`],
    ['POST', '/resgates/1/entregar'],
  ];
  for (const [metodo, caminho] of proibidas) assert.equal(await status(metodo, caminho, metodo === 'GET' ? null : {}, f.lucas), 403, `${metodo} ${caminho}`);
  assert.equal((await chamar('GET', `/tarefas`, null, f.pai)).corpo.tarefas.length, 2); // nada foi alterado

  // resgates são só de quem pediu
  await chamar('POST', `/tarefas/${deJulia.id}/concluir`, null, juliaToken);
  await chamar('POST', `/tarefas/${deJulia.id}/aprovar`, null, f.pai);
  assert.equal(await status('POST', `/recompensas/${recompensa.id}/resgatar`, null, juliaToken), 201);
  assert.equal((await chamar('GET', '/resgates', null, f.lucas)).corpo.resgates.length, 0);
  assert.equal((await chamar('GET', '/resgates', null, juliaToken)).corpo.resgates.length, 1);
});

test('logout encerra a sessão', async () => {
  const f = await novaFamilia('h');
  assert.equal(await status('POST', '/auth/logout', null, f.pai), 204);
  assert.equal(await status('GET', '/auth/me', null, f.pai), 401);
});

test('recompensa resgatada some da loja: cada criança resgata uma vez e pode haver prêmio só para uma', async () => {
  const f = await novaFamilia('k');
  const julia = (await chamar('POST', '/familia/membros', { nome: 'Júlia', idade: 8 }, f.pai)).corpo;
  const juliaToken = (await chamar('POST', '/auth/acesso', { token: tokenDoLink(julia.link) })).corpo.token;
  const dar = async (token, criancaId, pontos) => {
    const t = (await chamar('POST', '/tarefas', { titulo: 'Ganhar moedas', pontos, criancaId }, f.pai)).corpo.tarefa;
    await chamar('POST', `/tarefas/${t.id}/concluir`, null, token);
    await chamar('POST', `/tarefas/${t.id}/aprovar`, null, f.pai);
  };
  await dar(f.lucas, f.lucasId, 100);
  await dar(juliaToken, julia.membro.id, 100);

  const sorvete = (await chamar('POST', '/recompensas', { titulo: 'Sorvete', custo: 5 }, f.pai)).corpo.recompensa; // para todas
  const livro = (await chamar('POST', '/recompensas', { titulo: 'Livro novo', custo: 5, criancaId: f.lucasId }, f.pai)).corpo.recompensa;
  const loja = async (token) => (await chamar('GET', '/recompensas', null, token)).corpo.recompensas.map((r) => r.titulo);
  const naLojaDoPai = async () => Object.fromEntries((await chamar('GET', '/recompensas', null, f.pai)).corpo.recompensas.map((r) => [r.titulo, r.disponivelPara]));

  assert.deepEqual(await loja(f.lucas), ['Sorvete', 'Livro novo']);
  assert.deepEqual(await loja(juliaToken), ['Sorvete']); // o livro é só do Lucas
  assert.equal(await status('POST', `/recompensas/${livro.id}/resgatar`, null, juliaToken), 404);
  assert.deepEqual(await naLojaDoPai(), { Sorvete: ['Lucas', 'Júlia'], 'Livro novo': ['Lucas'] });

  assert.equal(await status('POST', `/recompensas/${sorvete.id}/resgatar`, null, f.lucas), 201);
  assert.deepEqual(await loja(f.lucas), ['Livro novo']); // resgatou, sumiu da loja dele
  assert.deepEqual(await loja(juliaToken), ['Sorvete']); // a da Júlia continua
  const repetido = await chamar('POST', `/recompensas/${sorvete.id}/resgatar`, null, f.lucas);
  assert.equal(repetido.status, 409);
  assert.match(repetido.corpo.erro, /já resgatou/);
  assert.equal((await chamar('GET', '/resgates', null, f.lucas)).corpo.resgates.length, 1); // nada foi cobrado de novo
  assert.deepEqual(await naLojaDoPai(), { Sorvete: ['Júlia'], 'Livro novo': ['Lucas'] });

  assert.equal(await status('POST', `/recompensas/${sorvete.id}/resgatar`, null, juliaToken), 201);
  assert.equal(await status('POST', `/recompensas/${livro.id}/resgatar`, null, f.lucas), 201);
  assert.deepEqual(await naLojaDoPai(), {}); // todo mundo resgatou: a loja da família fica vazia

  assert.equal(await status('POST', '/recompensas', { titulo: 'Inválida', custo: 5, criancaId: 999999 }, f.pai), 400);
});

test('remover uma criança leva junto as recompensas feitas só para ela', async () => {
  const f = await novaFamilia('rm');
  const r = (await chamar('POST', '/recompensas', { titulo: 'Só do Lucas', custo: 5, criancaId: f.lucasId }, f.pai)).corpo.recompensa;
  assert.equal(await status('DELETE', `/familia/membros/${f.lucasId}`, null, f.pai), 204);
  assert.equal((await chamar('GET', '/recompensas', null, f.pai)).corpo.recompensas.some((x) => x.id === r.id), false);
});

// ---------- novidades: repetição, bônus, ajuste, meta, foto-prova, avatar, PIN, apagar, demo ----------
const JPEG = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP';
const hoje = () => dia(Date.now(), config.fusoMinutos);
const familiaDe = async (token) => (await chamar('GET', '/familia', null, token)).corpo;

test('repetição cria a tarefa de hoje uma única vez e limpa as esquecidas de ontem', async () => {
  const f = await novaFamilia('rep');
  const diaDeHoje = new Date(`${hoje()}T00:00:00Z`).getUTCDay();
  const todos = [0, 1, 2, 3, 4, 5, 6];
  assert.equal(await status('POST', '/repeticoes', { titulo: 'Sem dias', pontos: 5, criancaId: f.lucasId, dias: [] }, f.pai), 400);
  assert.equal(await status('POST', '/repeticoes', { titulo: 'Criança errada', pontos: 5, criancaId: 999999, dias: todos }, f.pai), 400);

  const nova = await chamar('POST', '/repeticoes', { titulo: 'Escovar os dentes', emoji: '🦷', pontos: 5, criancaId: f.lucasId, dias: todos }, f.pai);
  assert.equal(nova.status, 201);
  const deHoje = async () => (await chamar('GET', '/tarefas', null, f.lucas)).corpo.tarefas.filter((t) => t.titulo === 'Escovar os dentes');
  let tarefas = await deHoje();
  assert.equal(tarefas.length, 1); // já apareceu ao criar
  assert.deepEqual([tarefas[0].repete, tarefas[0].emoji, tarefas[0].prazo], [true, '🦷', hoje()]);
  assert.equal((await deHoje()).length, 1); // abrir de novo não duplica

  // sobrou uma de ontem que ninguém fez: some quando a de hoje existe
  const familiaId = (await familiaDe(f.pai)).familia.id;
  criarTarefa(db, { familiaId, criancaId: f.lucasId, titulo: 'Escovar os dentes', pontos: 5, prazo: dia(Date.now() - DIA, config.fusoMinutos), modeloId: nova.corpo.repeticao.id });
  assert.equal((await deHoje()).length, 1);

  assert.equal((await chamar('GET', '/repeticoes', null, f.pai)).corpo.repeticoes.length, 1);
  assert.equal(await status('GET', '/repeticoes', null, f.lucas), 403);
  assert.equal(await status('DELETE', `/repeticoes/${nova.corpo.repeticao.id}`, null, f.pai), 204);
  assert.equal((await deHoje()).length, 0); // parou de repetir e a de hoje, que ninguém começou, saiu
  assert.equal(await status('DELETE', `/repeticoes/${nova.corpo.repeticao.id}`, null, f.pai), 404);

  // dias que não incluem hoje não geram nada
  const semHoje = todos.filter((d) => d !== diaDeHoje);
  await chamar('POST', '/repeticoes', { titulo: 'Outro dia', pontos: 5, criancaId: f.lucasId, dias: semHoje }, f.pai);
  assert.equal((await chamar('GET', '/tarefas', null, f.lucas)).corpo.tarefas.some((t) => t.titulo === 'Outro dia'), false);
});

test('bônus de 3 dias seguidos é dado uma vez por sequência', async () => {
  const f = await novaFamilia('bon');
  const familiaId = (await familiaDe(f.pai)).familia.id;
  for (const dias of [1, 2]) {
    const quando = new Date(Date.now() - dias * DIA).toISOString();
    criarTarefa(db, { familiaId, criancaId: f.lucasId, titulo: `Dia -${dias}`, pontos: 10, status: 'aprovada', decididaEm: quando, enviadaEm: quando });
  }
  const fazer = async (titulo) => {
    const t = (await chamar('POST', '/tarefas', { titulo, pontos: 10, criancaId: f.lucasId }, f.pai)).corpo.tarefa;
    await chamar('POST', `/tarefas/${t.id}/concluir`, null, f.lucas);
    return (await chamar('POST', `/tarefas/${t.id}/aprovar`, null, f.pai)).corpo;
  };
  assert.deepEqual((await fazer('Hoje 1')).bonus, { dias: 3, moedas: 10 });
  assert.equal((await fazer('Hoje 2')).bonus, null); // a mesma sequência não paga duas vezes
  const extrato = (await chamar('GET', '/extrato', null, f.lucas)).corpo;
  assert.equal(extrato.saldo, 30); // 10 + 10 das tarefas de hoje + 10 de bônus
  assert.equal(extrato.lancamentos.filter((l) => l.descricao === 'Bônus: 3 dias seguidos').length, 1);
});

test('ajuste manual de moedas e extrato', async () => {
  const f = await novaFamilia('aj');
  const ajustar = (pontos, motivo, token = f.pai) => chamar('POST', `/familia/membros/${f.lucasId}/ajuste`, { pontos, motivo }, token);
  assert.equal((await ajustar(20, 'ajudou a vizinha')).corpo.saldo, 20);
  const negativo = await ajustar(-50, 'esqueceu a tarefa');
  assert.equal(negativo.status, 409);
  assert.match(negativo.corpo.erro, /só tem 20/);
  assert.equal((await ajustar(-5, 'esqueceu a tarefa')).corpo.saldo, 15);
  assert.equal((await ajustar(0, 'nada')).status, 400);
  assert.equal((await ajustar(5, 'x')).status, 400); // motivo curto demais
  assert.equal((await ajustar(5, 'tentando', f.lucas)).status, 403);

  const doPai = (await chamar('GET', `/extrato?criancaId=${f.lucasId}`, null, f.pai)).corpo;
  assert.deepEqual(doPai.lancamentos.map((l) => [l.pontos, l.descricao]), [[-5, 'Punição: esqueceu a tarefa'], [20, 'Ajuste: ajudou a vizinha']]);
  assert.equal((await chamar('GET', '/extrato', null, f.lucas)).corpo.saldo, 15);
  assert.equal(await status('GET', '/extrato', null, f.pai), 400); // o responsável precisa dizer de quem
});

test('meta: a criança escolhe um prêmio, e some da meta quando resgata', async () => {
  const f = await novaFamilia('meta');
  const outro = (await chamar('POST', '/familia/membros', { nome: 'Júlia', idade: 8 }, f.pai)).corpo.membro;
  const cinema = (await chamar('POST', '/recompensas', { titulo: 'Cinema', custo: 5, criancaId: f.lucasId }, f.pai)).corpo.recompensa;
  const deJulia = (await chamar('POST', '/recompensas', { titulo: 'Só da Júlia', custo: 5, criancaId: outro.id }, f.pai)).corpo.recompensa;
  assert.equal((await chamar('GET', '/resumo', null, f.lucas)).corpo.meta, null);
  assert.equal(await status('PATCH', '/meta', { recompensaId: deJulia.id }, f.lucas), 404);
  assert.equal(await status('PATCH', '/meta', { recompensaId: cinema.id }, f.pai), 403);
  assert.deepEqual((await chamar('PATCH', '/meta', { recompensaId: cinema.id }, f.lucas)).corpo.meta, { id: cinema.id, titulo: 'Cinema', emoji: null, custo: 5 });
  assert.equal((await chamar('GET', '/resumo', null, f.lucas)).corpo.meta.titulo, 'Cinema');
  await chamar('POST', `/familia/membros/${f.lucasId}/ajuste`, { pontos: 10, motivo: 'para testar' }, f.pai);
  await chamar('POST', `/recompensas/${cinema.id}/resgatar`, null, f.lucas);
  assert.equal((await chamar('GET', '/resumo', null, f.lucas)).corpo.meta, null);
  assert.equal(await status('PATCH', '/meta', { recompensaId: cinema.id }, f.lucas), 409); // já resgatou: não dá para escolher de novo
  assert.equal((await chamar('PATCH', '/meta', { recompensaId: null }, f.lucas)).status, 200);
});

test('foto-prova: só o responsável vê, e some quando ele decide', async () => {
  const f = await novaFamilia('prova');
  const t = (await chamar('POST', '/tarefas', { titulo: 'Cama arrumada', pontos: 10, criancaId: f.lucasId }, f.pai)).corpo.tarefa;
  assert.equal(await status('POST', `/tarefas/${t.id}/concluir`, { prova: 'data:image/png;base64,AAAA' }, f.lucas), 400);
  const enviada = (await chamar('POST', `/tarefas/${t.id}/concluir`, { prova: JPEG }, f.lucas)).corpo.tarefa;
  assert.equal(enviada.temProva, true);
  assert.equal('prova' in enviada, false); // a foto não vai na lista
  assert.equal((await chamar('GET', `/tarefas/${t.id}/prova`, null, f.pai)).corpo.prova, JPEG);
  assert.equal(await status('GET', `/tarefas/${t.id}/prova`, null, f.lucas), 403);
  const aprovada = (await chamar('POST', `/tarefas/${t.id}/aprovar`, null, f.pai)).corpo.tarefa;
  assert.equal(aprovada.temProva, false);
  assert.equal(await status('GET', `/tarefas/${t.id}/prova`, null, f.pai), 404); // apagada depois da decisão
  const sem = (await chamar('POST', '/tarefas', { titulo: 'Sem foto', pontos: 5, criancaId: f.lucasId }, f.pai)).corpo.tarefa;
  assert.equal((await chamar('POST', `/tarefas/${sem.id}/concluir`, null, f.lucas)).corpo.tarefa.temProva, false);
});

test('emoji da tarefa e avatar de bichinho', async () => {
  const f = await novaFamilia('emo');
  const t = (await chamar('POST', '/tarefas', { titulo: 'Arrumar a cama', pontos: 10, emoji: '🛏️', criancaId: f.lucasId }, f.pai)).corpo.tarefa;
  assert.equal(t.emoji, '🛏️');
  assert.equal((await chamar('PATCH', `/tarefas/${t.id}`, { emoji: '🧹' }, f.pai)).corpo.tarefa.emoji, '🧹');
  assert.equal(await status('POST', '/tarefas', { titulo: 'Emoji enorme', pontos: 1, emoji: 'x'.repeat(20), criancaId: f.lucasId }, f.pai), 400);

  assert.equal((await chamar('PATCH', '/auth/me', { avatar: '🦊' }, f.lucas)).corpo.usuario.avatar, '🦊');
  assert.equal(await status('PATCH', '/auth/me', { avatar: '💩' }, f.lucas), 400); // só bichinhos da lista
  assert.equal((await familiaDe(f.pai)).membros.find((m) => m.id === f.lucasId).avatar, '🦊');
  assert.equal((await chamar('PATCH', '/auth/me', { avatar: null }, f.lucas)).corpo.usuario.avatar, null);
});

test('PIN trava a área dos pais depois de um tempo parado ou ao bloquear', async () => {
  const f = await novaFamilia('pin');
  assert.equal(await status('POST', '/auth/pin', { pin: 'abc' }, f.pai), 400);
  assert.equal(await status('POST', '/auth/pin', { pin: '1234' }, f.lucas), 403); // criança não tem PIN
  assert.equal(await status('POST', '/auth/pin', { pin: '1234' }, f.pai), 200);
  assert.equal((await chamar('GET', '/auth/me', null, f.pai)).corpo.usuario.temPin, true);
  assert.equal(await status('GET', '/familia', null, f.pai), 200); // acabou de definir: destravado

  await chamar('POST', '/auth/pin/bloquear', null, f.pai);
  const travado = await chamar('GET', '/familia', null, f.pai);
  assert.equal(travado.status, 423);
  assert.equal(await status('GET', '/familia', null, f.lucas), 403); // criança continua sendo criança
  assert.equal(await status('GET', '/auth/me', null, f.pai), 200); // o que não é da área dos pais segue funcionando
  assert.equal((await chamar('GET', '/resumo', null, f.pai)).corpo.travado, true); // é por aqui que a tela descobre que precisa pedir o PIN

  assert.equal(await status('POST', '/auth/pin/validar', { pin: '9999' }, f.pai), 403);
  assert.equal(await status('POST', '/auth/pin/validar', { pin: '1234' }, f.pai), 200);
  assert.equal(await status('GET', '/familia', null, f.pai), 200);
  assert.equal((await chamar('GET', '/resumo', null, f.pai)).corpo.travado, false);

  // trocar e remover pedem o PIN atual
  assert.equal(await status('POST', '/auth/pin', { pin: '5678' }, f.pai), 403);
  assert.equal(await status('POST', '/auth/pin', { pin: '5678', atual: '1234' }, f.pai), 200);
  assert.equal(await status('POST', '/auth/pin/remover', { pin: '1234' }, f.pai), 403);
  assert.equal(await status('POST', '/auth/pin/remover', { pin: '5678' }, f.pai), 204);
  await chamar('POST', '/auth/pin/bloquear', null, f.pai);
  assert.equal(await status('GET', '/familia', null, f.pai), 200); // sem PIN, nada trava

  // tentativas erradas em excesso
  await chamar('POST', '/auth/pin', { pin: '1111' }, f.pai);
  for (let i = 0; i < 5; i++) assert.equal(await status('POST', '/auth/pin/validar', { pin: '0000' }, f.pai), 403);
  assert.equal(await status('POST', '/auth/pin/validar', { pin: '1111' }, f.pai), 429);
});

test('apagar a família remove tudo e exige a senha', async () => {
  const f = await novaFamilia('del');
  await chamar('POST', '/recompensas', { titulo: 'Só do Lucas', custo: 5, criancaId: f.lucasId }, f.pai);
  assert.equal(await status('DELETE', '/familia', { senha: 'errada123' }, f.pai), 400);
  assert.equal(await status('DELETE', '/familia', { senha: 'senha12345' }, f.lucas), 403);
  const joao = (await familiaDe(f.pai)).membros.find((m) => m.nome === 'João');
  const link = (await chamar('POST', `/familia/membros/${joao.id}/link`, null, f.pai)).corpo.link;
  const tokenJoao = (await chamar('POST', '/auth/acesso', { token: tokenDoLink(link) })).corpo.token;
  assert.equal(await status('DELETE', '/familia', { senha: 'senha12345' }, tokenJoao), 400); // quem entra por link não tem senha

  assert.equal(await status('DELETE', '/familia', { senha: 'senha12345' }, f.pai), 204);
  assert.equal(await status('POST', '/auth/login', { email: 'mariadel@teste.com', senha: 'senha12345' }), 401);
  assert.equal(await status('GET', '/tarefas', null, f.lucas), 401);
});

test('painel traz uma linha por criança, com a semana de cada uma', async () => {
  const f = await novaFamilia('pnl');
  const painel = (await chamar('GET', '/painel', null, f.pai)).corpo;
  assert.equal(painel.criancas.length, 1);
  assert.deepEqual([painel.criancas[0].nome, painel.criancas[0].semana.length], ['Lucas', 7]);
});

test('modo demonstração só existe quando ligado, e o site é entregue sem vazar arquivos do servidor', async () => {
  assert.equal((await chamar('GET', '/saude')).corpo.demo, undefined);
  assert.equal(await status('POST', '/demo/reiniciar', {}), 404);

  const demo = http.createServer(criarApp({ db: abrirBanco(':memory:'), config: { ...config, demo: true } }));
  await new Promise((ok) => demo.listen(0, '127.0.0.1', ok));
  const raiz = `http://127.0.0.1:${demo.address().port}`;
  try {
    assert.equal((await (await fetch(`${raiz}/api/saude`)).json()).demo, true);
    for (let i = 0; i < 2; i++) { // reiniciar duas vezes: recomeça do zero, sem erro
      const r = await fetch(`${raiz}/api/demo/reiniciar`, { method: 'POST' });
      assert.equal(r.status, 201);
      const corpo = await r.json();
      assert.equal(corpo.email, 'maria@exemplo.com');
      assert.deepEqual(corpo.membros.map((m) => m.membro.nome), ['Lucas', 'Júlia', 'João']);
    }
    const login = await fetch(`${raiz}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'maria@exemplo.com', senha: 'senha12345' }) });
    assert.equal(login.status, 200);
  } finally {
    demo.closeAllConnections();
    await new Promise((ok) => demo.close(ok));
  }

  const site = url.replace('/api', '');
  assert.equal((await fetch(`${site}/pages/login/`)).status, 200);
  assert.match((await fetch(`${site}/assets/estilo.css`)).headers.get('content-type'), /text\/css/);
  for (const caminho of ['/server.js', '/package.json', '/pages/../server.js', '/assets/../server.js', '/%2e%2e/backend/src/config.js', '/pages/nao-existe/']) {
    assert.equal((await fetch(`${site}${caminho}`)).status, 404, caminho);
  }
});

test('código de recuperação: troca a senha uma vez, derruba as sessões e entrega um código novo', async () => {
  const cad = await chamar('POST', '/auth/cadastro', { responsavel: { nome: 'Rita Souza', email: 'rita@teste.com', senha: 'senhaAntiga1' }, membros: [] });
  assert.equal(cad.status, 201);
  const codigo = cad.corpo.codigoRecuperacao;
  assert.match(codigo, /^[A-HJKMNP-Z2-9]{4}(-[A-HJKMNP-Z2-9]{4}){3}$/); // sem 0, O, 1, I, L
  const sessaoVelha = cad.corpo.token;

  const tentar = (corpo) => chamar('POST', '/auth/recuperar', { email: 'rita@teste.com', nova: 'senhaNova123', ...corpo });
  assert.equal((await tentar({ codigo: 'AAAA-BBBB-CCCC-DDDD' })).status, 400);
  assert.equal((await tentar({ codigo, nova: 'curta' })).status, 400); // a senha nova segue as regras
  assert.equal((await chamar('POST', '/auth/recuperar', { email: 'outra@teste.com', codigo, nova: 'senhaNova123' })).status, 400); // código de outra conta não serve
  assert.equal((await tentar({ codigo })).corpo.erro, undefined);

  const usado = await tentar({ codigo });
  assert.equal(usado.status, 400); // cada código vale uma vez
  assert.equal(await status('GET', '/familia', null, sessaoVelha), 401); // sessão antiga encerrada
  assert.equal(await status('POST', '/auth/login', { email: 'rita@teste.com', senha: 'senhaAntiga1' }), 401);
  assert.equal(await status('POST', '/auth/login', { email: 'rita@teste.com', senha: 'senhaNova123' }), 200);
});

test('código de recuperação novo exige a senha, e o antigo deixa de valer', async () => {
  const cad = await chamar('POST', '/auth/cadastro', { responsavel: { nome: 'Rui Alves', email: 'rui@teste.com', senha: 'senha12345' }, membros: [{ nome: 'Bia', idade: 7 }] });
  const { token, codigoRecuperacao: antigo } = cad.corpo;
  assert.equal(await status('POST', '/auth/recuperacao/novo', { senha: 'errada12345' }, token), 403);
  const novo = (await chamar('POST', '/auth/recuperacao/novo', { senha: 'senha12345' }, token)).corpo.codigoRecuperacao;
  assert.notEqual(novo, antigo);
  const digitado = novo.toLowerCase().replaceAll('-', ' ');
  assert.equal(await status('POST', '/auth/recuperar', { email: 'rui@teste.com', codigo: antigo, nova: 'senhaNova123' }), 400);
  assert.equal(await status('POST', '/auth/recuperar', { email: 'rui@teste.com', codigo: digitado, nova: 'senhaNova123' }), 200);
  assert.equal(await status('GET', '/familia', null, token), 401); // a recuperação encerrou a sessão que estava aberta
  const criancaToken = (await chamar('POST', '/auth/acesso', { token: tokenDoLink(cad.corpo.membros[0].link) })).corpo.token;
  assert.equal(await status('POST', '/auth/recuperacao/novo', { senha: 'senhaNova123' }, criancaToken), 403); // criança não tem código
});

test('limite de tentativas na recuperação', async () => {
  const cad = await chamar('POST', '/auth/cadastro', { responsavel: { nome: 'Lia Costa', email: 'lia@teste.com', senha: 'senha12345' }, membros: [] });
  for (let i = 0; i < config.loginMaxFalhas; i++) {
    assert.equal(await status('POST', '/auth/recuperar', { email: 'lia@teste.com', codigo: 'ZZZZ-ZZZZ-ZZZZ-ZZZZ', nova: 'senhaNova123' }), 400);
  }
  assert.equal(await status('POST', '/auth/recuperar', { email: 'lia@teste.com', codigo: cad.corpo.codigoRecuperacao, nova: 'senhaNova123' }), 429); // nem o código certo passa
});

test('quem esqueceu o PIN prova com a senha da conta, mas o desbloqueio só aceita o PIN', async () => {
  const f = await novaFamilia('pinsenha');
  await chamar('POST', '/auth/pin', { pin: '1357' }, f.pai);
  await chamar('POST', '/auth/pin/bloquear', null, f.pai);
  assert.equal(await status('POST', '/auth/pin/validar', { pin: 'senha12345' }, f.pai), 403); // a senha não destrava a área
  await chamar('POST', '/auth/pin/validar', { pin: '1357' }, f.pai);
  assert.equal(await status('POST', '/auth/pin', { pin: '2468', atual: 'senha-errada-123' }, f.pai), 403);
  assert.equal(await status('POST', '/auth/pin', { pin: '2468', atual: 'senha12345' }, f.pai), 200); // trocou sem lembrar o PIN
  assert.equal(await status('POST', '/auth/pin/remover', { pin: 'senha12345' }, f.pai), 204);
  assert.equal((await chamar('GET', '/auth/me', null, f.pai)).corpo.usuario.temPin, false);
});
test('grupo de tarefas: valida o que é enviado', async () => {
  const f = await novaFamilia('grv');
  const itens = [{ titulo: 'Guardar os brinquedos', pontos: 5 }, { titulo: 'Tomar banho', pontos: 5 }];
  const criar = (corpo, token = f.pai) => chamar('POST', '/grupos', { titulo: 'Rotina da noite', criancaId: f.lucasId, itens, ...corpo }, token);
  assert.equal((await criar({ itens: [itens[0]] })).status, 400); // grupo precisa de pelo menos 2 tarefas
  assert.equal((await criar({ itens: Array.from({ length: 16 }, (_, n) => ({ titulo: `Tarefa ${n}`, pontos: 1 })) })).status, 400);
  assert.equal((await criar({ itens: [itens[0], { titulo: 'Sem moedas', pontos: 0 }] })).status, 400);
  assert.equal((await criar({ itens: [itens[0], { titulo: 'x', pontos: 5 }] })).status, 400); // título curto
  assert.equal((await criar({ titulo: 'x' })).status, 400);
  assert.equal((await criar({ criancaId: 999999 })).status, 400);
  assert.equal((await criar({ dias: [] })).status, 400);
  assert.equal((await criar({}, f.lucas)).status, 403);
  const ok = await criar({ emoji: '🌙' });
  assert.equal(ok.status, 201);
  assert.deepEqual([ok.corpo.grupo.total, ok.corpo.grupo.repete], [10, false]);
});

test('grupo de tarefas: as moedas só chegam quando TODAS as tarefas estão aprovadas', async () => {
  const f = await novaFamilia('grp');
  const grupo = (await chamar('POST', '/grupos', {
    titulo: 'Rotina da noite', emoji: '🌙', criancaId: f.lucasId,
    itens: [{ titulo: 'Guardar os brinquedos', emoji: '🧸', pontos: 5 }, { titulo: 'Tomar banho', pontos: 8 }, { titulo: 'Escovar os dentes', pontos: 7 }],
  }, f.pai)).corpo.grupo;
  const saldo = async () => (await chamar('GET', '/resumo', null, f.lucas)).corpo.saldo;
  const tarefas = async () => (await chamar('GET', '/tarefas', null, f.lucas)).corpo.tarefas.filter((t) => t.grupo?.id === grupo.id);

  let lista = await tarefas();
  assert.equal(lista.length, 3);
  assert.ok(lista.every((t) => t.status === 'pendente' && t.grupo.titulo === 'Rotina da noite' && t.grupo.emoji === '🌙' && t.grupo.pago === false));
  assert.equal(await status('DELETE', `/tarefas/${lista[0].id}`, null, f.pai), 409); // não dá para tirar uma tarefa só do grupo

  const concluir = (t) => chamar('POST', `/tarefas/${t.id}/concluir`, null, f.lucas);
  const aprovar = (t) => chamar('POST', `/tarefas/${t.id}/aprovar`, null, f.pai);
  for (const t of lista) await concluir(t);

  const primeira = await aprovar(lista[0]);
  assert.equal(primeira.corpo.grupo, null); // ainda falta gente
  assert.equal(await saldo(), 0);
  assert.equal((await aprovar(lista[1])).corpo.grupo, null);
  assert.equal(await saldo(), 0); // duas de três: nada de moedas ainda

  const ultima = await aprovar(lista[2]);
  assert.deepEqual(ultima.corpo.grupo, { titulo: 'Rotina da noite', moedas: 20 });
  assert.equal(await saldo(), 20); // 5 + 8 + 7 de uma vez
  assert.ok((await tarefas()).every((t) => t.status === 'aprovada' && t.grupo.pago === true));
  const extrato = (await chamar('GET', '/extrato', null, f.lucas)).corpo.lancamentos;
  assert.deepEqual(extrato.map((l) => [l.pontos, l.descricao]), [[20, 'concluiu o grupo "Rotina da noite"']]); // um lançamento só
  assert.equal(await status('POST', `/tarefas/${lista[2].id}/aprovar`, null, f.pai), 409); // não paga duas vezes
  assert.equal(await status('DELETE', `/grupos/${grupo.id}`, null, f.pai), 409); // concluído vira histórico
});

test('grupo de tarefas: aprovar o grupo todo de uma vez, e negar uma tarefa segura as moedas', async () => {
  const f = await novaFamilia('gra');
  const grupo = (await chamar('POST', '/grupos', {
    titulo: 'Arrumar o quarto', criancaId: f.lucasId, itens: [{ titulo: 'Cama arrumada', pontos: 10 }, { titulo: 'Roupa no cesto', pontos: 10 }, { titulo: 'Chão limpo', pontos: 10 }],
  }, f.pai)).corpo.grupo;
  const tarefas = async () => (await chamar('GET', '/tarefas', null, f.lucas)).corpo.tarefas.filter((t) => t.grupo?.id === grupo.id);
  const saldo = async () => (await chamar('GET', '/resumo', null, f.lucas)).corpo.saldo;
  assert.equal(await status('POST', `/grupos/${grupo.id}/aprovar`, null, f.pai), 409); // ninguém terminou nada
  assert.equal(await status('POST', `/grupos/${grupo.id}/aprovar`, null, f.lucas), 403);
  assert.equal(await status('POST', '/grupos/999999/aprovar', null, f.pai), 404);

  let lista = await tarefas();
  for (const t of lista.slice(0, 2)) await chamar('POST', `/tarefas/${t.id}/concluir`, null, f.lucas);
  const parcial = await chamar('POST', `/grupos/${grupo.id}/aprovar`, null, f.pai);
  assert.deepEqual([parcial.corpo.aprovadas, parcial.corpo.grupo], [2, null]); // duas aprovadas, falta uma
  assert.equal(await saldo(), 0);

  const restante = (await tarefas()).find((t) => t.status === 'pendente');
  await chamar('POST', `/tarefas/${restante.id}/concluir`, null, f.lucas);
  await chamar('POST', `/tarefas/${restante.id}/negar`, { nota: 'tem roupa no chão' }, f.pai);
  assert.equal(await saldo(), 0); // negada: o grupo não fecha
  await chamar('POST', `/tarefas/${restante.id}/concluir`, null, f.lucas); // refaz e envia de novo
  const fim = await chamar('POST', `/grupos/${grupo.id}/aprovar`, null, f.pai);
  assert.deepEqual([fim.corpo.aprovadas, fim.corpo.grupo], [1, { titulo: 'Arrumar o quarto', moedas: 30 }]);
  assert.equal(await saldo(), 30);
});

test('excluir um grupo leva as tarefas junto', async () => {
  const f = await novaFamilia('grd');
  const grupo = (await chamar('POST', '/grupos', { titulo: 'Grupo errado', criancaId: f.lucasId, itens: [{ titulo: 'Uma tarefa', pontos: 5 }, { titulo: 'Outra tarefa', pontos: 5 }] }, f.pai)).corpo.grupo;
  assert.equal(await status('DELETE', `/grupos/${grupo.id}`, null, f.lucas), 403);
  assert.equal(await status('DELETE', `/grupos/${grupo.id}`, null, f.pai), 204);
  assert.equal((await chamar('GET', '/tarefas', null, f.pai)).corpo.tarefas.some((t) => t.grupo?.id === grupo.id), false);
  assert.equal(await status('DELETE', `/grupos/${grupo.id}`, null, f.pai), 404);
});

test('grupo que se repete: cria o do dia uma vez, tira o de ontem que ninguém tocou, e para ao excluir', async () => {
  const f = await novaFamilia('grr');
  const todos = [0, 1, 2, 3, 4, 5, 6];
  const criado = await chamar('POST', '/grupos', { titulo: 'Rotina da manhã', criancaId: f.lucasId, dias: todos, itens: [{ titulo: 'Arrumar a cama', pontos: 5 }, { titulo: 'Escovar os dentes', pontos: 5 }] }, f.pai);
  assert.equal(criado.status, 201);
  assert.equal(criado.corpo.grupo.repete, true);
  const deHoje = async () => (await chamar('GET', '/tarefas', null, f.lucas)).corpo.tarefas.filter((t) => t.grupo?.titulo === 'Rotina da manhã');
  let hoje2 = await deHoje();
  assert.equal(hoje2.length, 2);
  assert.ok(hoje2.every((t) => t.prazo === hoje() && t.grupo.repete === true));
  assert.equal((await deHoje()).length, 2); // abrir de novo não duplica
  assert.equal((await chamar('GET', '/grupos/modelos', null, f.pai)).corpo.modelos[0].total, 10);

  // sobrou um grupo de ontem sem nenhuma tarefa tocada: some quando a lista é aberta de novo
  const ontem = dia(Date.now() - DIA, config.fusoMinutos);
  const modelo = criado.corpo.grupo.id;
  const familiaId = (await familiaDe(f.pai)).familia.id;
  const velho = db.prepare('INSERT INTO grupos (familia_id, crianca_id, titulo, modelo_id, prazo, criada_em) VALUES (?, ?, ?, ?, ?, ?)').run(familiaId, f.lucasId, 'Rotina da manhã', modelo, ontem, new Date().toISOString()).lastInsertRowid;
  criarTarefa(db, { familiaId, criancaId: f.lucasId, titulo: 'Arrumar a cama', pontos: 5, prazo: ontem });
  db.prepare('UPDATE tarefas SET grupo_id = ? WHERE prazo = ? AND titulo = ?').run(velho, ontem, 'Arrumar a cama');
  assert.equal((await deHoje()).length, 2); // o de ontem já saiu (só ficam as 2 de hoje)

  assert.equal(await status('DELETE', `/grupos/${modelo}`, null, f.pai), 204);
  assert.equal((await deHoje()).length, 0); // parou de repetir e o de hoje, que ninguém começou, saiu
  assert.equal((await chamar('GET', '/grupos/modelos', null, f.pai)).corpo.modelos.length, 0);
});

test('o painel mostra as moedas ganhas na semana de cada criança, inclusive as de grupos', async () => {
  const f = await novaFamilia('gpn');
  const grupo = (await chamar('POST', '/grupos', { titulo: 'Grupo', criancaId: f.lucasId, itens: [{ titulo: 'Tarefa um', pontos: 4 }, { titulo: 'Tarefa dois', pontos: 6 }] }, f.pai)).corpo.grupo;
  const lista = (await chamar('GET', '/tarefas', null, f.lucas)).corpo.tarefas.filter((t) => t.grupo?.id === grupo.id);
  for (const t of lista) { await chamar('POST', `/tarefas/${t.id}/concluir`, null, f.lucas); await chamar('POST', `/tarefas/${t.id}/aprovar`, null, f.pai); }
  assert.equal((await chamar('GET', '/painel', null, f.pai)).corpo.criancas[0].ganhas, 10);
});

test('chat da família: só quem é da família lê, sem links, com pausa para as crianças', async () => {
  const f = await novaFamilia('chat');
  const outra = await novaFamilia('chatb');
  const enviar = (texto, token) => chamar('POST', '/chat', { texto }, token);
  const ler = async (token, depois = '') => (await chamar('GET', `/chat${depois}`, null, token)).corpo;

  assert.equal((await enviar('Oi, filho! O almoço está pronto.', f.pai)).status, 201);
  assert.equal((await enviar('Oi, mãe!', f.lucas)).status, 201);
  const conversa = await ler(f.lucas);
  assert.deepEqual(conversa.mensagens.map((m) => m.texto), ['Oi, filho! O almoço está pronto.', 'Oi, mãe!']); // mais antigas primeiro
  assert.deepEqual(conversa.autores.map((a) => a.nome).sort(), ['Lucas', 'Maria Silva']);
  assert.deepEqual((await ler(outra.pai)).mensagens, []); // a outra família não vê nada
  assert.equal((await ler(f.pai, `?depois=${conversa.mensagens[0].id}`)).mensagens.length, 1); // só as novas

  for (const ruim of ['', '   ', 'x'.repeat(501), 'entra em https://site.com', 'veja www.algo.com.br', 'meu insta: fulano.com']) {
    assert.equal((await enviar(ruim, f.lucas)).status, 400, ruim);
  }
  assert.equal((await enviar('Hora do jantar às 19:30', f.lucas)).status, 201); // hora e pontuação normais passam

  // não lidas: cada um vê só as dos outros
  assert.equal((await chamar('GET', '/resumo', null, f.pai)).corpo.chatNovas, 2); // as duas do Lucas (a do próprio pai não conta)
  await chamar('POST', '/chat/lido', null, f.pai);
  assert.equal((await chamar('GET', '/resumo', null, f.pai)).corpo.chatNovas, 0);
  assert.equal((await chamar('GET', '/resumo', null, f.lucas)).corpo.chatNovas, 1); // a mensagem do pai, que ele ainda não leu

  // apagar: cada um as suas; o responsável qualquer uma
  const minha = (await ler(f.lucas)).mensagens.find((m) => m.texto === 'Oi, mãe!');
  const doPai = (await ler(f.lucas)).mensagens.find((m) => m.texto.startsWith('Oi, filho'));
  assert.equal(await status('DELETE', `/chat/${doPai.id}`, null, f.lucas), 403);
  assert.equal(await status('DELETE', `/chat/${minha.id}`, null, f.lucas), 200);
  assert.equal(await status('DELETE', `/chat/${doPai.id}`, null, outra.pai), 404);
  assert.equal(await status('DELETE', `/chat/${minha.id}`, null, f.pai), 404); // já foi

  // pausa para as crianças: elas leem, mas não escrevem
  assert.equal(await status('PATCH', '/chat/config', { criancasEscrevem: false }, f.lucas), 403);
  assert.equal(await status('PATCH', '/chat/config', { criancasEscrevem: 'nao' }, f.pai), 400);
  assert.equal((await chamar('PATCH', '/chat/config', { criancasEscrevem: false }, f.pai)).status, 200);
  assert.equal((await enviar('posso falar?', f.lucas)).status, 403);
  assert.equal((await ler(f.lucas)).config.criancasEscrevem, false);
  assert.equal((await enviar('Claro que pode, depois eu libero.', f.pai)).status, 201);
  assert.equal((await ler(f.lucas)).mensagens.length >= 2, true);
  await chamar('PATCH', '/chat/config', { criancasEscrevem: true }, f.pai);
  assert.equal((await enviar('Voltei!', f.lucas)).status, 201);
});

test('chat guarda só as últimas 500 mensagens e limita o excesso por minuto', async () => {
  const f = await novaFamilia('chatlim');
  const familiaId = (await familiaDe(f.pai)).familia.id;
  const inserir = db.prepare("INSERT INTO mensagens (familia_id, autor_id, tipo, texto, criada_em) VALUES (?, ?, 'chat', ?, ?)");
  for (let i = 0; i < 510; i++) inserir.run(familiaId, f.lucasId, `antiga ${i}`, new Date(Date.now() - 3_600_000).toISOString());
  assert.equal((await chamar('POST', '/chat', { texto: 'nova' }, f.pai)).status, 201);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM mensagens WHERE familia_id = ? AND tipo = 'chat'").get(familiaId).n, 500);
  assert.ok(db.prepare("SELECT 1 FROM mensagens WHERE familia_id = ? AND texto = 'nova'").get(familiaId)); // as antigas é que saem
  for (let i = 0; i < 19; i++) await chamar('POST', '/chat', { texto: `rápida ${i}` }, f.pai); // com a "nova" são 20 no minuto
  assert.equal((await chamar('POST', '/chat', { texto: 'a 21ª' }, f.pai)).status, 429);
});

test('avisos: o responsável manda um recado, a criança confirma, e ninguém mais mexe', async () => {
  const f = await novaFamilia('avi');
  const novaCrianca = (await chamar('POST', '/familia/membros', { nome: 'Júlia', idade: 8 }, f.pai)).corpo;
  const tokenJulia = (await chamar('POST', '/auth/acesso', { token: tokenDoLink(novaCrianca.link) })).corpo.token;
  const aviso = (corpo, token = f.pai) => chamar('POST', '/avisos', { texto: 'Fui na casa da vovó, volto em 2 horas. O almoço está na geladeira.', ...corpo }, token);

  assert.equal((await aviso({ texto: '' })).status, 400);
  assert.equal((await aviso({ texto: 'x'.repeat(301) })).status, 400);
  assert.equal((await aviso({ criancaId: 999999 })).status, 400);
  assert.equal((await aviso({}, f.lucas)).status, 403); // criança não manda aviso

  assert.equal((await aviso({ criancaId: f.lucasId })).corpo.enviados, 1);
  assert.equal((await chamar('GET', '/resumo', null, f.lucas)).corpo.avisosNovos, 1);
  assert.equal((await chamar('GET', '/resumo', null, tokenJulia)).corpo.avisosNovos, 0); // a irmã não recebeu

  const lista = (await chamar('GET', '/avisos', null, f.lucas)).corpo.avisos;
  assert.deepEqual([lista.length, lista[0].tipo, lista[0].autor, lista[0].lidaEm], [1, 'aviso', 'Maria Silva', null]);
  assert.equal(await status('POST', `/avisos/${lista[0].id}/lido`, null, tokenJulia), 404); // só a criança do aviso confirma
  assert.equal(await status('POST', `/avisos/${lista[0].id}/lido`, null, f.pai), 403);
  assert.equal(await status('POST', `/avisos/${lista[0].id}/lido`, null, f.lucas), 200);
  assert.equal((await chamar('GET', '/resumo', null, f.lucas)).corpo.avisosNovos, 0);
  assert.ok((await chamar('GET', '/avisos', null, f.pai)).corpo.avisos[0].lidaEm); // o responsável vê que foi visto
  assert.equal((await chamar('GET', '/avisos', null, f.pai)).corpo.avisos[0].para, 'Lucas');

  assert.equal((await aviso({})).corpo.enviados, 2); // sem criancaId: todas recebem, cada uma o seu
  assert.equal((await chamar('GET', '/resumo', null, tokenJulia)).corpo.avisosNovos, 1);
  const semFilhos = (await chamar('POST', '/auth/cadastro', { responsavel: { nome: 'Sem Filhos', email: 'semfilhos@teste.com', senha: 'senha12345' }, membros: [] })).corpo.token;
  assert.equal(await status('POST', '/avisos', { texto: 'sem crianças' }, semFilhos), 400);
});

test('tirar moedas é uma punição: vira aviso 👎 para a criança, com o motivo e as moedas', async () => {
  const f = await novaFamilia('pun');
  await chamar('POST', `/familia/membros/${f.lucasId}/ajuste`, { pontos: 30, motivo: 'ajudou em casa' }, f.pai);
  assert.equal((await chamar('GET', '/resumo', null, f.lucas)).corpo.avisosNovos, 0); // dar moedas não gera aviso
  assert.equal((await chamar('POST', `/familia/membros/${f.lucasId}/ajuste`, { pontos: -12, motivo: 'brigou com a irmã' }, f.pai)).corpo.saldo, 18);
  const [punicao] = (await chamar('GET', '/avisos', null, f.lucas)).corpo.avisos;
  assert.deepEqual([punicao.tipo, punicao.texto, punicao.pontos, punicao.lidaEm], ['punicao', 'brigou com a irmã', 12, null]);
  assert.equal((await chamar('GET', '/resumo', null, f.lucas)).corpo.avisosNovos, 1);
  const extrato = (await chamar('GET', '/extrato', null, f.lucas)).corpo.lancamentos;
  assert.equal(extrato[0].descricao, 'Punição: brigou com a irmã');
  await chamar('POST', `/avisos/${punicao.id}/lido`, null, f.lucas);
  assert.equal((await chamar('GET', '/resumo', null, f.lucas)).corpo.avisosNovos, 0);
  // um aviso rejeitado (saldo insuficiente) não deixa rastro
  assert.equal(await status('POST', `/familia/membros/${f.lucasId}/ajuste`, { pontos: -500, motivo: 'exagero' }, f.pai), 409);
  assert.equal((await chamar('GET', '/avisos', null, f.lucas)).corpo.avisos.length, 1);
});

test('remover uma criança leva junto os avisos e as mensagens dela', async () => {
  const f = await novaFamilia('rmav');
  await chamar('POST', '/avisos', { texto: 'Aviso para o Lucas', criancaId: f.lucasId }, f.pai);
  await chamar('POST', '/chat', { texto: 'Oi pai!' }, f.lucas);
  assert.equal(await status('DELETE', `/familia/membros/${f.lucasId}`, null, f.pai), 204);
  assert.equal((await chamar('GET', '/avisos', null, f.pai)).corpo.avisos.length, 0);
  assert.equal((await chamar('GET', '/chat', null, f.pai)).corpo.mensagens.length, 0);
});
