import { iniciarPagina, atualizarTopo } from '../../../assets/js/layout.js';
import { api } from '../../../assets/js/api.js';
import { h, $, acao, toast, primeiroNome, prazo, grupos, chipStatus, info, mascote, comemorar, dataLocal, plural, quando } from '../../../assets/js/ui.js';
import { emojiDaTarefa } from '../../../assets/js/emoji.js';
import { botaoOuvir } from '../../../assets/js/voz.js';
import { reduzirImagem } from '../../../assets/js/foto.js';

await iniciarPagina({ papel: 'crianca', ativo: 'tarefas', titulo: (u) => `Oi, ${primeiroNome(u.nome)}! 👋` });

const aFazer = (t) => t.status === 'pendente' || t.status === 'negada';
const GRUPOS = [
  ['🎯 Missões para fazer', aFazer],
  ['⏳ O responsável vai conferir', (t) => t.status === 'aguardando'],
  ['🏆 Já conquistadas', (t) => t.status === 'aprovada', 8],
];

const recado = (t) => t.status === 'negada' && h('span', { class: 'recado' }, t.nota ? `Recado do responsável: ${t.nota}` : 'O responsável pediu para refazer.');

function linha(t, noGrupo = false) {
  const terminei = h('button', { class: 'ok', onclick: (e) => concluir(e.currentTarget, t) }, 'Terminei! ✅');
  // Foto é opcional: a criança tira uma foto da missão feita e o responsável vê antes de aprovar.
  const foto = h('label', { class: 'btn foto-botao', title: 'Terminei com foto', 'aria-label': 'Terminei com foto' }, '📷',
    h('input', { type: 'file', accept: 'image/*', capture: 'environment', hidden: true, onchange: (e) => comFoto(terminei, t, e.target) }));
  return h('div', { class: 'linha missao' },
    h('span', { class: 'emoji grande', 'aria-hidden': 'true' }, emojiDaTarefa(t)),
    info(t.titulo, prazo(t.prazo), t.repete && '🔁 repete', t.descricao, recado(t)),
    botaoOuvir(noGrupo ? `${t.titulo}. ${t.descricao ?? ''}` : `${t.titulo}. ${t.descricao ?? ''} Vale ${t.pontos} moedas.`),
    !noGrupo && h('span', { class: 'pts' }, `+${t.pontos} 🪙`),
    aFazer(t) ? h('div', { class: 'acoes' }, terminei, foto) : chipStatus(t.status));
}

const concluir = (botao, tarefa, prova) => acao(botao, async () => {
  await api.tarefas.concluir(tarefa.id, prova);
  comemorar(['⭐', '🎉', '✨'], 'ok');
  toast('Muito bem! Quando o responsável aprovar, as moedas chegam.');
  await carregar();
});

async function comFoto(botao, tarefa, entrada) {
  const arquivo = entrada.files[0];
  entrada.value = '';
  if (!arquivo) return;
  try {
    await concluir(botao, tarefa, await reduzirImagem(arquivo, { lado: 640, quadrado: false, qualidade: 0.6 }));
  } catch (erro) {
    toast(erro.message, 'erro');
  }
}

/** Quantas missões abertas, das de mais moedas para as de menos, somam o que falta para a meta. */
function missoesParaMeta(abertas, falta) {
  let soma = 0;
  const ordenadas = abertas.map((t) => t.pontos).sort((a, b) => b - a);
  for (let i = 0; i < ordenadas.length; i++) if ((soma += ordenadas[i]) >= falta) return i + 1;
  return null;
}

/** Os grupos da criança: [[tarefas do grupo A], [tarefas do grupo B]]. */
function porGrupo(tarefas) {
  const mapa = new Map();
  for (const t of tarefas.filter((x) => x.grupo)) mapa.set(t.grupo.id, [...(mapa.get(t.grupo.id) ?? []), t]);
  return [...mapa.values()].map((g) => g.sort((a, b) => a.id - b.id)); // na ordem em que o responsável montou o grupo
}
const total = (tarefas) => tarefas.reduce((soma, t) => soma + t.pontos, 0);

/** Recado do responsável ou punição (👎): fica na frente até a criança tocar em "Entendi". */
function cartaoAviso(a) {
  const punicao = a.tipo === 'punicao';
  const texto = punicao ? `Você perdeu ${plural(a.pontos, 'moeda', 'moedas')}. Motivo: ${a.texto}` : a.texto;
  const entendi = h('button', { class: 'ok', onclick: () => acao(entendi, async () => { await api.avisos.lido(a.id); await carregar(); }) }, '✅ Entendi');
  return h('div', { class: `aviso-crianca${punicao ? ' punicao' : ''}`, role: 'alert' },
    h('span', { class: 'emoji grande', 'aria-hidden': 'true' }, punicao ? '👎' : '📢'),
    h('div', {}, h('strong', {}, punicao ? `${a.autor} tirou moedas` : `Recado de ${a.autor}`), h('p', {}, texto), h('small', { class: 'suave' }, quando(a.criadaEm))),
    botaoOuvir(`${punicao ? `${a.autor} tirou moedas.` : `Recado de ${a.autor}.`} ${texto}`),
    entendi);
}

function mostrarAvisos(avisos) {
  const novos = avisos.filter((a) => !a.lidaEm);
  const antigos = avisos.filter((a) => a.lidaEm).slice(0, 5);
  $('#recados').replaceChildren(...[
    ...novos.map(cartaoAviso),
    antigos.length && h('details', { class: 'avisos-antigos' }, h('summary', {}, 'Recados anteriores'),
      h('div', { class: 'lista' }, antigos.map((a) => h('div', { class: 'linha' },
        h('span', { class: 'emoji', 'aria-hidden': 'true' }, a.tipo === 'punicao' ? '👎' : '📢'),
        info(a.tipo === 'punicao' ? `Perdeu ${plural(a.pontos, 'moeda', 'moedas')}: ${a.texto}` : a.texto, `${a.autor}, ${quando(a.criadaEm)}`))))),
  ].filter(Boolean));
}

function fala(tarefas, { saldo, meta, avisosNovos }) {
  const fazer = tarefas.filter(aFazer);
  if (avisosNovos) return 'Tem um recado para você lá em cima. Toque em "Entendi" quando ler!';
  if (!tarefas.length) return 'Ainda não tem missões. Peça ao responsável para criar algumas!';
  if (fazer.some((t) => t.status === 'negada')) return 'Algumas missões pedem um capricho extra. Leia o recado do responsável!';
  const quaseLa = porGrupo(tarefas).find((g) => !g[0].grupo.pago && g.filter(aFazer).length === 1);
  if (quaseLa) return `Falta só 1 missão do grupo ${quaseLa[0].grupo.emoji ?? '🧩'} ${quaseLa[0].grupo.titulo} para ganhar ${total(quaseLa)} 🪙!`;
  if (meta) {
    const falta = meta.custo - saldo;
    if (falta <= 0) return `Você já pode resgatar ${meta.emoji ?? '🎁'} ${meta.titulo}! Vai na loja!`;
    const n = missoesParaMeta(fazer.filter((t) => !t.grupo), falta);
    return n
      ? `Faltam só ${plural(n, 'missão', 'missões')} para ganhar ${meta.emoji ?? '🎁'} ${meta.titulo}. Bora?`
      : `Faltam ${falta} 🪙 para ${meta.emoji ?? '🎁'} ${meta.titulo}. Cada missão ajuda!`;
  }
  if (fazer.length) return `Você tem ${plural(fazer.length, 'missão', 'missões')} esperando. Bora ganhar moedas?`;
  if (tarefas.some((t) => t.status === 'aguardando')) return 'Tudo enviado! Agora é só esperar o responsável conferir.';
  return 'Missões em dia! Que tal dar uma olhada na loja?';
}

const barra = (rotulo, valor, total) => h('div', { class: 'barra-xp', role: 'progressbar', 'aria-label': rotulo, 'aria-valuemin': 0, 'aria-valuemax': total, 'aria-valuenow': valor },
  h('span', { style: `width:${Math.min(100, (valor / total) * 100)}%` }));

/** Raposa + barra "X de Y missões" + a meta de moedas, se a criança escolheu uma. */
function resumoDoDia(tarefas, resumo) {
  const hoje = (t) => t.decididaEm && new Date(t.decididaEm).toLocaleDateString('sv-SE') === dataLocal();
  const feitas = tarefas.filter((t) => t.status === 'aguardando' || (t.status === 'aprovada' && hoje(t))).length;
  const total = feitas + tarefas.filter(aFazer).length;
  const { meta, saldo } = resumo;
  return [
    mascote(fala(tarefas, resumo)),
    total > 0 && h('div', { class: 'hoje' }, h('strong', {}, `${feitas} de ${total} missões`), barra('Missões feitas', feitas, total)),
    meta && h('div', { class: 'hoje' }, h('strong', {}, `⭐ Minha meta: ${meta.emoji ?? '🎁'} ${meta.titulo}`), barra('Moedas para a meta', saldo, meta.custo),
      h('small', { class: 'suave' }, saldo >= meta.custo ? 'Dá para resgatar agora!' : `${saldo} de ${meta.custo} 🪙`)),
  ];
}

/** Um grupo é uma lista para ir marcando: só no fim, com tudo aprovado, as moedas chegam juntas. */
function cartaoGrupo(doGrupo) {
  const { grupo } = doGrupo[0];
  const moedas = total(doGrupo);
  const prontas = doGrupo.filter((t) => t.status === 'aguardando' || t.status === 'aprovada').length;
  const frase = grupo.pago ? `Moedas recebidas: +${moedas} 🪙` : prontas === doGrupo.length ? 'Tudo feito! Falta o responsável conferir.' : `Termine tudo para ganhar ${moedas} 🪙`;
  return h('div', { class: `grupo-crianca${grupo.pago ? ' pago' : ''}` },
    h('div', { class: 'grupo-topo' },
      h('span', { class: 'emoji grande', 'aria-hidden': 'true' }, grupo.emoji ?? '🧩'),
      h('div', {}, h('strong', {}, grupo.titulo), h('small', { class: 'suave' }, `${prontas} de ${doGrupo.length} feitas`)),
      botaoOuvir(`Grupo ${grupo.titulo}. ${frase}.`),
      h('span', { class: 'pts' }, `🎁 ${moedas} 🪙`)),
    barra(`Tarefas do grupo ${grupo.titulo}`, prontas, doGrupo.length),
    h('small', { class: 'suave' }, frase),
    ...doGrupo.map((t) => linha(t, true)));
}

function mostrarGrupos(tarefas) {
  const todos = porGrupo(tarefas);
  const ativos = todos.filter((g) => !g[0].grupo.pago);
  const pagos = todos.filter((g) => g[0].grupo.pago).slice(-3);
  $('#grupos').replaceChildren(...[
    ativos.length && h('h3', { class: 'secao' }, '🧩 Meus grupos'),
    ...ativos.map(cartaoGrupo),
    pagos.length && h('h3', { class: 'secao' }, '🏅 Grupos concluídos'),
    ...pagos.map(cartaoGrupo),
  ].filter(Boolean));
}

async function carregar() {
  const [{ tarefas }, resumo, { avisos }] = await Promise.all([api.tarefas.listar(), api.resumo(), api.avisos.listar()]);
  mostrarAvisos(avisos);
  $('#hoje').replaceChildren(...resumoDoDia(tarefas, resumo).filter(Boolean)); // replaceChildren escreveria "null" e "false" na tela
  mostrarGrupos(tarefas);
  grupos($('#lista'), tarefas.filter((t) => !t.grupo), GRUPOS, (t) => linha(t), tarefas.some((t) => t.grupo) ? 'Nenhuma missão solta por enquanto.' : 'Nenhuma missão por enquanto.');
  atualizarTopo();
}
document.addEventListener('taskids:atualizar', () => carregar().catch(() => {}));
carregar().catch((erro) => toast(erro.message, 'erro'));
