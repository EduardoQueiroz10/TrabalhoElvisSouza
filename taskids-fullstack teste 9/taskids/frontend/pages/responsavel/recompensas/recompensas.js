import { iniciarPagina } from '../../../assets/js/layout.js';
import { api } from '../../../assets/js/api.js';
import { h, $, acao, enviar, toast, preencher, vale } from '../../../assets/js/ui.js';

await iniciarPagina({ papel: 'responsavel', ativo: 'recompensas', titulo: 'Recompensas' });

const form = $('form');
const PASSO = 10;

const ajustar = (botao, r, delta) => acao(botao, async () => {
  await api.recompensas.atualizar(r.id, { custo: r.custo + delta });
  await carregar();
});

function remover(botao, r) {
  if (!confirm(`Remover "${r.titulo}" da loja?`)) return;
  acao(botao, async () => {
    await api.recompensas.remover(r.id);
    toast('Recompensa removida.');
    await carregar();
  });
}

// "Para: Lucas, Júlia" mostra quem ainda pode resgatar; quem já resgatou sai da lista.
const cartao = (r) => vale({ ...r, categoria: [r.categoria, `Para ${r.disponivelPara.join(', ')}`].filter(Boolean).join(' · ') },
  h('div', { class: 'acoes' },
    h('button', { class: 'pequeno', 'aria-label': `Diminuir o custo de ${r.titulo}`, disabled: r.custo <= PASSO, onclick: (e) => ajustar(e.currentTarget, r, -PASSO) }, `-${PASSO}`),
    h('button', { class: 'pequeno', 'aria-label': `Aumentar o custo de ${r.titulo}`, onclick: (e) => ajustar(e.currentTarget, r, PASSO) }, `+${PASSO}`)),
  h('button', { class: 'texto', onclick: (e) => remover(e.currentTarget, r) }, 'Remover'));

async function carregar() {
  const { recompensas } = await api.recompensas.listar();
  preencher($('#loja'), recompensas.map(cartao), 'A loja está vazia. Adicione uma recompensa acima.');
}

try {
  const { membros } = await api.familia.obter();
  const criancas = membros.filter((m) => m.papel === 'crianca');
  // Com mais de uma criança, ninguém vem escolhido: o responsável decide para quem é cada prêmio.
  form.crianca.replaceChildren(
    ...(criancas.length > 1 ? [h('option', { value: '', disabled: true, selected: true }, 'Escolha...'), h('option', { value: 'todas' }, 'Todas as crianças')] : []),
    ...criancas.map((c) => h('option', { value: c.id }, c.nome)));
  if (!criancas.length) {
    form.querySelectorAll('input, select, button').forEach((el) => { el.disabled = true; });
    toast('Cadastre uma criança em Família para criar recompensas.', 'erro');
  }
  await carregar();
} catch (erro) {
  toast(erro.message, 'erro');
}

enviar(form, async () => {
  await api.recompensas.criar({
    titulo: form.titulo.value, categoria: form.categoria.value || null, emoji: form.emoji.value || null, custo: Number(form.custo.value),
    criancaId: form.crianca.value === 'todas' ? null : Number(form.crianca.value),
  });
  form.reset();
  toast('Recompensa adicionada.');
  await carregar();
});
