import { iniciarPagina } from '../../../assets/js/layout.js';
import { api } from '../../../assets/js/api.js';
import { h, $, primeiroNome, plural, quando, prazo, pontos, preencher, avatar, chipStatus, info, grafico, toast, enviar } from '../../../assets/js/ui.js';

await iniciarPagina({ papel: 'responsavel', ativo: 'painel', titulo: (u) => `Olá, ${primeiroNome(u.nome)}` });

const linha = (t, lado) => h('div', { class: 'linha' }, info(t.titulo, t.crianca.nome, t.grupo ? `grupo ${t.grupo.titulo}` : `${t.pontos} 🪙`), lado);

// --- Avisos para as crianças (sem moedas)
const RAPIDOS = ['Estou chegando em 10 minutos 🚗', 'O almoço está na geladeira, é só esquentar 🍲', 'Está na hora de dormir 🌙', 'Já fez a lição? 📚', 'Estou no trabalho, qualquer coisa me chame 💬'];
const formAviso = $('#f-aviso');
let selecaoPronta = false;
$('#avisos-rapidos').replaceChildren(...RAPIDOS.map((t) => h('button', { type: 'button', class: 'pequeno chip-aviso', onclick: () => { formAviso.texto.value = t; formAviso.texto.focus(); } }, t)));

function prepararAviso(criancas) {
  if (selecaoPronta) return;
  selecaoPronta = true;
  formAviso.crianca.replaceChildren(
    ...(criancas.length > 1 ? [h('option', { value: '', disabled: true, selected: true }, 'Escolha...'), h('option', { value: 'todas' }, 'Todas as crianças')] : []),
    ...criancas.map((c) => h('option', { value: c.id }, c.nome)));
  if (!criancas.length) formAviso.querySelectorAll('input, select, button').forEach((el) => { el.disabled = true; });
}

const visto = (a) => (a.lidaEm ? `Visto ${quando(a.lidaEm).toLowerCase()} ✅` : 'Ainda não visto');
const linhaAviso = (a) => h('div', { class: 'linha' },
  h('span', { class: 'emoji', 'aria-hidden': 'true' }, a.tipo === 'punicao' ? '👎' : '📢'),
  info(a.tipo === 'punicao' ? `${a.para} perdeu ${plural(a.pontos, 'moeda', 'moedas')}: ${a.texto}` : `Para ${a.para}: ${a.texto}`, quando(a.criadaEm), visto(a)));

async function carregarAvisos() {
  const { avisos } = await api.avisos.listar();
  preencher($('#avisos-enviados'), avisos.slice(0, 5).map(linhaAviso), '');
}

enviar(formAviso, async () => {
  const alvo = formAviso.crianca.value;
  const { enviados } = await api.avisos.enviar(formAviso.texto.value, alvo === 'todas' ? null : Number(alvo));
  toast(enviados === 1 ? 'Aviso enviado.' : `Aviso enviado para ${enviados} crianças.`);
  formAviso.texto.value = '';
  await carregarAvisos();
});

async function carregar() {
  const p = await api.painel();
  prepararAviso(p.criancas);
  carregarAvisos().catch(() => {});
  const t = p.totais;
  $('#resumo').textContent = `${p.familia.nome} tem ${plural(t.membros, 'membro', 'membros')}, ${plural(t.tarefasConcluidas, 'tarefa concluída', 'tarefas concluídas')} `
    + `e ${plural(t.resgates, 'prêmio resgatado', 'prêmios resgatados')}. As crianças somam ${t.saldoTotal} 🪙.`;
  grafico($('#grafico'), p.semana);
  preencher($('#andamento'), p.emAndamento.map((x) => linha(x, chipStatus(x.status))), 'Nenhuma tarefa em andamento.');
  preencher($('#proximas'), p.proximas.map((x) => linha(x, h('span', { class: 'chip' }, prazo(x.prazo)))), 'Nenhuma tarefa com prazo marcado.');
  preencher($('#atividades'), p.atividades.map((a) => h('div', { class: 'linha' }, avatar(a),
    info(`${a.nome} ${a.descricao}`, quando(a.criadoEm)), h('span', { class: a.pontos > 0 ? 'pts' : '' }, pontos(a.pontos)))), 'Ainda não há atividades.');

  // Com mais de uma criança, um gráfico para cada uma deixa a comparação à vista.
  $('#criancas').hidden = p.criancas.length < 2;
  $('#por-crianca').replaceChildren(...p.criancas.map((c) => {
    const grafico7 = h('div', {});
    grafico(grafico7, c.semana);
    const feitas = c.semana.reduce((soma, d) => soma + d.tarefas, 0);
    const ganhas = c.ganhas; // vem do extrato: inclui grupos, bônus e ajustes
    return h('div', { class: 'crianca-semana' },
      h('div', { class: 'linha' }, avatar(c), info(c.nome, plural(feitas, 'missão', 'missões') + ' nos últimos 7 dias', `${ganhas} 🪙 ganhas`, `${c.saldo} 🪙 guardadas`)), grafico7);
  }));
}

document.addEventListener('taskids:atualizar', () => carregar().catch(() => {}));
carregar().catch((erro) => toast(erro.message, 'erro'));
