import { iniciarPagina } from '../../../assets/js/layout.js';
import { api } from '../../../assets/js/api.js';
import { sessao } from '../../../assets/js/base.js';
import { h, $, toast, preencher, grafico, comemorar } from '../../../assets/js/ui.js';
import { NIVEIS_RAPOSA, infoDoNivel, raposaDoNivel } from '../../../assets/js/raposa-niveis.js';
import { linhasDoExtrato } from '../../../assets/js/extrato.js';

await iniciarPagina({ papel: 'crianca', ativo: 'progresso', titulo: 'Minhas conquistas 🏆' });

/** A raposa deste nível (a imagem é sua, em assets/img/raposas/) e o que vem no próximo. */
function raposaAgora(nivel) {
  const proxima = nivel < NIVEIS_RAPOSA.length ? infoDoNivel(nivel + 1) : null;
  return h('div', { class: 'raposa-nivel' }, h('span', { class: 'quadro grande' }, raposaDoNivel(nivel)),
    h('p', {}, `Agora: ${infoDoNivel(nivel).descricao}.`,
      proxima && h('small', { class: 'suave' }, ` No nível ${nivel + 1}: ${proxima.descricao}!`)));
}

try {
  const [p, extrato] = await Promise.all([api.progresso(), api.extrato()]);
  $('#nivel').replaceChildren(
    h('h2', {}, `Nível ${p.nivel}: ${p.titulo}`),
    raposaAgora(p.nivel),
    h('div', { class: 'barra-xp', role: 'progressbar', 'aria-label': 'Estrelas neste nível', 'aria-valuemin': 0, 'aria-valuemax': p.xpPorNivel, 'aria-valuenow': p.xpNoNivel },
      h('span', { style: `width:${(p.xpNoNivel / p.xpPorNivel) * 100}%` })),
    h('p', { class: 'suave' }, `${p.xpNoNivel} de ${p.xpPorNivel} ⭐. Faltam ${p.faltam} para o nível ${p.nivel + 1}!`));
  $('#numeros').replaceChildren(...[
    ['🪙 Moedas para gastar', p.saldo], ['✅ Missões feitas', p.tarefasConcluidas],
    ['🎁 Prêmios resgatados', p.premiosResgatados], ['🔥 Dias seguidos', p.sequencia],
  ].map(([rotulo, valor]) => h('div', {}, h('dt', {}, rotulo), h('dd', {}, valor))));
  $('#galeria').replaceChildren(...NIVEIS_RAPOSA.map(({ nivel }) =>
    h('figure', { class: nivel > p.nivel ? 'bloqueada' : '' }, raposaDoNivel(nivel), h('figcaption', {}, `Nível ${nivel}${nivel > p.nivel ? ' 🔒' : ''}`))));
  grafico($('#grafico'), p.semana);
  preencher($('#conquistas'), p.conquistas.map((c) => h('div', { class: `conquista${c.desbloqueada ? '' : ' bloqueada'}` },
    h('span', { class: 'emoji', 'aria-hidden': 'true' }, c.desbloqueada ? c.emoji : '🔒'),
    h('strong', {}, c.nome), h('small', {}, c.descricao), h('small', {}, c.desbloqueada ? 'Conquistada!' : 'Ainda não'))), '');
  preencher($('#extrato'), linhasDoExtrato(extrato.lancamentos.slice(0, 15)), 'Ainda não há movimentos.');

  // Comemora as conquistas que ainda não tinham aparecido para esta criança neste aparelho.
  const chave = `taskids.conquistas.${sessao.usuario.id}`;
  const vistas = JSON.parse(localStorage.getItem(chave) ?? '[]');
  const ganhas = p.conquistas.filter((c) => c.desbloqueada);
  localStorage.setItem(chave, JSON.stringify(ganhas.map((c) => c.id)));
  const novas = ganhas.filter((c) => !vistas.includes(c.id));
  if (novas.length) {
    comemorar(novas.map((c) => c.emoji), 'conquista');
    toast(`Nova conquista: ${novas.map((c) => c.nome).join(', ')}! 🎉`);
  }
} catch (erro) {
  toast(erro.message, 'erro');
}
