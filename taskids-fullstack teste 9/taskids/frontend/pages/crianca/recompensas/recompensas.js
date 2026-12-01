import { iniciarPagina, atualizarTopo } from '../../../assets/js/layout.js';
import { api } from '../../../assets/js/api.js';
import { h, $, acao, toast, quando, preencher, chipStatus, info, vale, mascote, comemorar, confirmar } from '../../../assets/js/ui.js';
import { botaoOuvir } from '../../../assets/js/voz.js';

await iniciarPagina({ papel: 'crianca', ativo: 'recompensas', titulo: 'Loja de prêmios 🛍️' });

async function resgatar(botao, r) {
  if (!await confirmar(`${r.emoji ?? '🎁'} ${r.titulo}`, `Trocar ${r.custo} moedas por esse prêmio?`)) return;
  acao(botao, async () => {
    await api.recompensas.resgatar(r.id);
    comemorar(['🎁', '🪙', '⭐']);
    toast('Pedido feito! Avise o responsável. 🎁');
    await carregar();
  });
}

const escolherMeta = (botao, r, ehMeta) => acao(botao, async () => {
  await api.meta(ehMeta ? null : r.id);
  toast(ehMeta ? 'Meta tirada.' : `Sua meta agora é ${r.emoji ?? '🎁'} ${r.titulo}!`);
  await carregar();
});

// Cada vale mostra quanto da meta a criança já juntou: ver o prêmio chegando perto é o que motiva.
function cartao(r, saldo, meta) {
  const ehMeta = meta?.id === r.id;
  const el = vale(r,
    h('div', { class: 'barra-xp mini', role: 'progressbar', 'aria-label': 'Moedas guardadas para este prêmio', 'aria-valuemin': 0, 'aria-valuemax': r.custo, 'aria-valuenow': Math.min(saldo, r.custo) },
      h('span', { style: `width:${Math.min(100, (saldo / r.custo) * 100)}%` })),
    h('button', { class: 'primario pequeno', disabled: r.custo > saldo, onclick: (e) => resgatar(e.currentTarget, r) },
      r.custo > saldo ? `Faltam ${r.custo - saldo} 🪙` : 'Quero!'),
    h('button', { class: `pequeno${ehMeta ? ' marcada' : ''}`, 'aria-pressed': ehMeta, onclick: (e) => escolherMeta(e.currentTarget, r, ehMeta) }, ehMeta ? '⭐ Minha meta' : '☆ Fazer minha meta'),
    botaoOuvir(`${r.titulo}. Custa ${r.custo} moedas.`));
  el.classList.toggle('meta', ehMeta);
  return el;
}

function fala(recompensas, saldo, meta) {
  if (!recompensas.length) return 'Não tem prêmios na loja agora. Peça ao responsável para colocar mais!';
  if (meta) {
    const falta = meta.custo - saldo;
    return falta <= 0 ? `Sua meta ${meta.emoji ?? '🎁'} ${meta.titulo} já pode ser sua! Aperte "Quero!".`
      : `Sua meta é ${meta.emoji ?? '🎁'} ${meta.titulo}: faltam ${falta} 🪙. Você consegue!`;
  }
  const proxima = recompensas.find((r) => r.custo > saldo); // a lista já vem do mais barato ao mais caro
  if (!proxima) return `Você tem ${saldo} 🪙 e dá para trocar por qualquer prêmio. Qual você quer?`;
  return `Você tem ${saldo} 🪙. Só mais ${proxima.custo - saldo} para ${proxima.emoji ?? '🎁'} ${proxima.titulo}! Que tal fazer dele a sua meta?`;
}

async function carregar() {
  const [{ recompensas }, { resgates }, { saldo, meta }] = await Promise.all([api.recompensas.listar(), api.resgates.listar(), api.resumo()]);
  $('#fala').replaceChildren(mascote(fala(recompensas, saldo, meta)));
  preencher($('#loja'), recompensas.map((r) => cartao(r, saldo, meta)), 'A loja está vazia por enquanto.');
  preencher($('#resgates'), resgates.map((r) => h('div', { class: 'linha' },
    info(r.titulo, quando(r.criadoEm)), h('span', {}, `-${r.custo} 🪙`), chipStatus(r.status))), 'Você ainda não pediu nenhum prêmio.');
  atualizarTopo();
}
document.addEventListener('taskids:atualizar', () => carregar().catch(() => {}));
carregar().catch((erro) => toast(erro.message, 'erro'));
