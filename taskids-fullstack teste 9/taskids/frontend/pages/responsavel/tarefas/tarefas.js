import { iniciarPagina, atualizarTopo } from '../../../assets/js/layout.js';
import { api } from '../../../assets/js/api.js';
import { h, $, acao, enviar, toast, prazo, grupos, chipStatus, info, preencher } from '../../../assets/js/ui.js';
import { emojiDaTarefa, sugerirEmoji, EMOJIS_RAPIDOS, resumoDosDias } from '../../../assets/js/emoji.js';
import { ligarRepeticao } from '../../../assets/js/dias.js';
import { montarFormularioGrupo, cartaoGrupo, linhaModelo } from './grupos.js';

await iniciarPagina({ papel: 'responsavel', ativo: 'tarefas', titulo: 'Tarefas' });

const form = $('#f-tarefa');
const GRUPOS = [
  ['A fazer', (t) => t.status === 'pendente' || t.status === 'negada'],
  ['Aguardando aprovação', (t) => t.status === 'aguardando'],
  ['Concluídas recentemente', (t) => t.status === 'aprovada', 10],
];

const linha = (t) => h('div', { class: 'linha' },
  info(`${emojiDaTarefa(t)} ${t.titulo}`, t.crianca.nome, prazo(t.prazo), t.repete && '🔁 repete', t.descricao, t.nota && h('span', { class: 'recado' }, `Recado: ${t.nota}`)),
  h('span', { class: 'pts' }, `+${t.pontos} 🪙`),
  chipStatus(t.status),
  t.status !== 'aprovada' && h('button', { class: 'pequeno perigo', 'aria-label': `Excluir ${t.titulo}`, onclick: (e) => excluir(e.currentTarget, t) }, 'Excluir'));

function excluir(botao, tarefa) {
  if (!confirm(`Excluir a tarefa "${tarefa.titulo}"?`)) return;
  acao(botao, async () => {
    await api.tarefas.excluir(tarefa.id);
    toast('Tarefa excluída.');
    await carregar();
    atualizarTopo();
  });
}

const linhaRepeticao = (r) => h('div', { class: 'linha' },
  info(`${r.emoji ?? sugerirEmoji(r.titulo)} ${r.titulo}`, r.crianca.nome, resumoDosDias(r.dias)),
  h('span', { class: 'pts' }, `+${r.pontos} 🪙`),
  h('button', { class: 'pequeno perigo', onclick: (e) => parar(e.currentTarget, r) }, 'Parar de repetir'));

function parar(botao, r) {
  if (!confirm(`Parar de repetir "${r.titulo}"? A tarefa de hoje, se ainda não foi começada, também sai.`)) return;
  acao(botao, async () => {
    await api.repeticoes.excluir(r.id);
    toast('Essa tarefa não vai mais se repetir.');
    await carregar();
  });
}

/** Agrupa as tarefas que pertencem a grupos: [[tarefas do grupo A], [tarefas do grupo B]]. */
function porGrupo(tarefas) {
  const mapa = new Map();
  for (const t of tarefas.filter((x) => x.grupo)) mapa.set(t.grupo.id, [...(mapa.get(t.grupo.id) ?? []), t]);
  return [...mapa.values()].map((g) => g.sort((a, b) => a.id - b.id)); // na ordem em que o grupo foi montado
}

async function carregar() {
  const [{ tarefas }, { repeticoes }, { modelos }] = await Promise.all([api.tarefas.listar(), api.repeticoes.listar(), api.grupos.modelos()]);
  const doGrupo = porGrupo(tarefas);
  grupos($('#lista'), tarefas.filter((t) => !t.grupo), GRUPOS, linha, 'Nenhuma tarefa solta. Crie uma acima ou monte um grupo.');
  $('#sec-grupos').hidden = !doGrupo.length;
  $('#lista-grupos').replaceChildren(...doGrupo.map((g) => cartaoGrupo(g, carregar)));
  $('#repeticoes').hidden = !repeticoes.length && !modelos.length;
  preencher($('#lista-repeticoes'), [...modelos.map((m) => linhaModelo(m, carregar)), ...repeticoes.map(linhaRepeticao)], '');
  if (!tarefas.length && !repeticoes.length && !modelos.length) $('#det-grupos').open = true; // começando do zero: o grupo já aparece aberto
}
document.addEventListener('taskids:atualizar', () => carregar().catch(() => {}));

// --- Formulário de tarefa: emoji sugerido pelo título, escolha rápida e repetição
let emojiEscolhido = false; // se a pessoa mexeu, a sugestão deixa de sobrescrever
form.titulo.addEventListener('input', () => {
  if (!emojiEscolhido) form.emoji.value = form.titulo.value.trim().length >= 2 ? sugerirEmoji(form.titulo.value) : '';
});
form.emoji.addEventListener('input', () => { emojiEscolhido = true; });
$('#emojis').replaceChildren(...EMOJIS_RAPIDOS.map((e) => h('button', {
  type: 'button', class: 'emoji-opcao', 'aria-label': `Usar ${e}`, onclick: () => { form.emoji.value = e; emojiEscolhido = true; },
}, e)));
const repeticao = ligarRepeticao({ select: form.repetir, caixa: $('#dias'), prazo: form.prazo });

const formGrupo = $('#f-grupo');
try {
  const { membros } = await api.familia.obter();
  const criancas = membros.filter((m) => m.papel === 'crianca');
  // Com mais de uma criança, ninguém vem escolhido: assim nada vai para o filho errado por esquecimento.
  for (const f of [form, formGrupo]) {
    f.crianca.replaceChildren(
      ...(criancas.length > 1 ? [h('option', { value: '', disabled: true, selected: true }, 'Escolha...')] : []),
      ...criancas.map((c) => h('option', { value: c.id }, c.nome)));
    if (!criancas.length) f.querySelectorAll('input, select, button').forEach((el) => { el.disabled = true; });
  }
  if (!criancas.length) toast('Cadastre uma criança em Família para criar tarefas.', 'erro');
  montarFormularioGrupo(formGrupo, criancas, carregar);
  await carregar();
} catch (erro) {
  toast(erro.message, 'erro');
}

enviar(form, async () => {
  const nome = form.crianca.selectedOptions[0].text;
  const dados = {
    titulo: form.titulo.value, criancaId: Number(form.crianca.value), pontos: Number(form.pontos.value),
    descricao: form.descricao.value || null, emoji: form.emoji.value.trim() || null,
  };
  if (repeticao.repete()) {
    const dias = repeticao.dias();
    if (!dias.length) throw new Error('Escolha pelo menos um dia da semana.');
    await api.repeticoes.criar({ ...dados, dias });
    toast(`${resumoDosDias(dias)}: tarefa repetida para ${nome}.`);
  } else {
    await api.tarefas.criar({ ...dados, prazo: form.prazo.value || null });
    toast(`Tarefa criada para ${nome}.`);
  }
  form.reset();
  emojiEscolhido = false;
  repeticao.reiniciar();
  await carregar();
});
