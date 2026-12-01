/** Grupos de tarefas na tela do responsável: formulário de criação e cartão de cada grupo. */
import { api } from '../../../assets/js/api.js';
import { h, $, enviar, toast, acao, info, chipStatus, plural } from '../../../assets/js/ui.js';
import { sugerirEmoji, emojiDaTarefa, resumoDosDias } from '../../../assets/js/emoji.js';
import { ligarRepeticao } from '../../../assets/js/dias.js';

const MIN_ITENS = 2;
const MAX_ITENS = 15;

/** Liga o formulário de criação. `aoCriar` recarrega a tela. */
export function montarFormularioGrupo(form, criancas, aoCriar) {
  const caixa = $('#g-itens');
  const repeticao = ligarRepeticao({ select: form.repetir, caixa: $('#g-dias'), prazo: form.prazo });

  const atualizarTotal = () => {
    const linhas = [...caixa.querySelectorAll('.item-grupo')].filter((l) => l.querySelector('.item-titulo').value.trim());
    const total = linhas.reduce((soma, l) => soma + (Number(l.querySelector('.item-pontos').value) || 0), 0);
    $('#g-total').textContent = linhas.length
      ? `O grupo vale ${plural(total, 'moeda', 'moedas')}, pagas de uma vez quando as ${linhas.length} tarefas estiverem concluídas e aprovadas.`
      : '';
  };

  function novaLinha() {
    const emoji = h('input', { class: 'item-emoji', maxlength: 8, placeholder: '🎯', 'aria-label': 'Emoji da tarefa' });
    const titulo = h('input', { class: 'item-titulo', maxlength: 100, placeholder: 'Tomar banho', 'aria-label': 'Título da tarefa' });
    const pontos = h('input', { class: 'item-pontos', type: 'number', min: 1, max: 1000, value: 5, 'aria-label': 'Moedas da tarefa' });
    const remover = h('button', { type: 'button', class: 'pequeno perigo', 'aria-label': 'Remover esta tarefa' }, '✕');
    let escolheuEmoji = false;
    emoji.addEventListener('input', () => { escolheuEmoji = true; });
    titulo.addEventListener('input', () => {
      if (!escolheuEmoji) emoji.value = titulo.value.trim().length >= 2 ? sugerirEmoji(titulo.value) : '';
      atualizarTotal();
    });
    pontos.addEventListener('input', atualizarTotal);
    const linha = h('div', { class: 'item-grupo' }, emoji, titulo, pontos, remover);
    remover.addEventListener('click', () => {
      if (caixa.children.length <= MIN_ITENS) return toast(`Um grupo precisa de pelo menos ${MIN_ITENS} tarefas.`, 'erro');
      linha.remove();
      atualizarTotal();
    });
    return linha;
  }

  const comecar = () => { caixa.replaceChildren(novaLinha(), novaLinha()); atualizarTotal(); };
  comecar();
  $('#g-mais').addEventListener('click', () => {
    if (caixa.children.length >= MAX_ITENS) return toast(`No máximo ${MAX_ITENS} tarefas por grupo.`, 'erro');
    const linha = novaLinha();
    caixa.append(linha);
    linha.querySelector('.item-titulo').focus();
  });

  enviar(form, async () => {
    const nome = form.crianca.selectedOptions[0].text;
    const itens = [...caixa.querySelectorAll('.item-grupo')]
      .map((l) => ({ titulo: l.querySelector('.item-titulo').value.trim(), emoji: l.querySelector('.item-emoji').value.trim() || null, pontos: Number(l.querySelector('.item-pontos').value) }))
      .filter((i) => i.titulo);
    if (itens.length < MIN_ITENS) throw new Error(`Preencha pelo menos ${MIN_ITENS} tarefas do grupo.`);
    const dias = repeticao.repete() ? repeticao.dias() : null;
    if (repeticao.repete() && !dias.length) throw new Error('Escolha pelo menos um dia da semana.');
    const { grupo } = await api.grupos.criar({
      titulo: form.titulo.value, emoji: form.emoji.value.trim() || null, criancaId: Number(form.crianca.value), itens, dias,
      prazo: dias ? null : form.prazo.value || null,
    });
    toast(`Grupo "${grupo.titulo}" criado para ${nome}: ${plural(grupo.total, 'moeda', 'moedas')} ao terminar tudo.`);
    form.reset();
    repeticao.reiniciar();
    comecar();
    await aoCriar();
  });
}

/** Cartão de um grupo criado (tarefas = as tarefas dele, todas da mesma criança). */
export function cartaoGrupo(tarefas, aoMudar) {
  const { grupo } = tarefas[0];
  const total = tarefas.reduce((soma, t) => soma + t.pontos, 0);
  const aprovadas = tarefas.filter((t) => t.status === 'aprovada').length;
  const excluir = h('button', { class: 'pequeno perigo', 'aria-label': `Excluir o grupo ${grupo.titulo}`, onclick: () => {
    if (!confirm(`Excluir o grupo "${grupo.titulo}" e as ${tarefas.length} tarefas dele?`)) return;
    acao(excluir, async () => { await api.grupos.excluir(grupo.id); toast('Grupo excluído.'); await aoMudar(); });
  } }, 'Excluir grupo');
  return h('div', { class: 'grupo-cartao' },
    h('div', { class: 'linha' },
      h('span', { class: 'emoji grande', 'aria-hidden': 'true' }, grupo.emoji ?? '🧩'),
      info(grupo.titulo, tarefas[0].crianca.nome, grupo.repete && '🔁 grupo do dia', `${aprovadas} de ${tarefas.length} aprovadas`),
      h('span', { class: 'pts' }, `${total} 🪙`),
      grupo.pago ? h('span', { class: 'chip chip-aprovada' }, 'Moedas pagas ✅') : excluir),
    h('ul', { class: 'itens-lista' }, tarefas.map((t) => h('li', {}, `${emojiDaTarefa(t)} ${t.titulo}`, ' ', chipStatus(t.status)))));
}

/** Linha de um grupo que se repete (modelo). */
export const linhaModelo = (m, aoMudar) => {
  const parar = h('button', { class: 'pequeno perigo', onclick: () => {
    if (!confirm(`Parar de repetir o grupo "${m.titulo}"? O grupo de hoje, se ainda não foi começado, também sai.`)) return;
    acao(parar, async () => { await api.grupos.excluir(m.id); toast('Esse grupo não vai mais se repetir.'); await aoMudar(); });
  } }, 'Parar de repetir');
  return h('div', { class: 'linha' },
    info(`${m.emoji ?? '🧩'} ${m.titulo} (grupo)`, m.crianca.nome, resumoDosDias(m.dias), plural(m.itens.length, 'tarefa', 'tarefas')),
    h('span', { class: 'pts' }, `${m.total} 🪙`), parar);
};
