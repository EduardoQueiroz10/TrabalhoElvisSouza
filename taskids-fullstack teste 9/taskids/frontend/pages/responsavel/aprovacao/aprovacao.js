import { iniciarPagina, atualizarTopo } from '../../../assets/js/layout.js';
import { api } from '../../../assets/js/api.js';
import { h, $, acao, toast, quando, preencher, info, plural, comemorar, chipStatus } from '../../../assets/js/ui.js';
import { emojiDaTarefa } from '../../../assets/js/emoji.js';

await iniciarPagina({ papel: 'responsavel', ativo: 'aprovacao', titulo: 'Aprovações' });

/** A sequência de dias seguidos chegou a um marco: comemora e avisa. */
function avisarBonus(nome, bonus) {
  if (!bonus) return;
  comemorar(['🔥', '🪙', '⭐']);
  toast(`🔥 ${nome} fez ${bonus.dias} dias seguidos e ganhou +${bonus.moedas} moedas de bônus!`);
}

const aprovar = (botao, t) => acao(botao, async () => {
  const { bonus } = await api.tarefas.aprovar(t.id);
  toast(`${t.crianca.nome} ganhou ${plural(t.pontos, 'moeda', 'moedas')}.`);
  avisarBonus(t.crianca.nome, bonus);
  await carregar();
});

function negar(botao, t) {
  const nota = prompt(`Recado para ${t.crianca.nome} (opcional):`);
  if (nota === null) return;
  acao(botao, async () => {
    await api.tarefas.negar(t.id, nota.trim() || null);
    toast('Tarefa devolvida para refazer.');
    await carregar();
  });
}

const entregar = (botao, r) => acao(botao, async () => {
  await api.resgates.entregar(r.id);
  toast('Entrega registrada.');
  await carregar();
});

/** A foto-prova só é pedida ao servidor quando o responsável quer ver, e some depois da decisão. */
const verFoto = (botao, t) => acao(botao, async () => {
  const { prova } = await api.tarefas.prova(t.id);
  const janela = h('dialog', { class: 'foto-prova' },
    h('form', { method: 'dialog' }, h('h2', {}, `${t.crianca.nome}: ${t.titulo}`),
      h('img', { src: prova, alt: `Foto enviada por ${t.crianca.nome}` }),
      h('div', { class: 'acoes' }, h('button', { class: 'primario' }, 'Fechar'))));
  janela.addEventListener('close', () => janela.remove());
  document.body.append(janela);
  janela.showModal();
});

const linhaTarefa = (t) => h('div', { class: 'linha' },
  info(`${emojiDaTarefa(t)} ${t.titulo}`, t.crianca.nome, `Enviada ${quando(t.enviadaEm).toLowerCase()}`, t.temProva && '📷 com foto'),
  h('div', { class: 'acoes' },
    t.temProva && h('button', { class: 'pequeno', onclick: (e) => verFoto(e.currentTarget, t) }, 'Ver foto'),
    h('button', { class: 'ok pequeno', onclick: (e) => aprovar(e.currentTarget, t) }, `Aprovar +${t.pontos}`),
    h('button', { class: 'perigo pequeno', onclick: (e) => negar(e.currentTarget, t) }, 'Negar')));

// --- Grupos: uma aprovação só para o grupo, e as moedas saem quando todas as tarefas dele estiverem aprovadas.
const aprovarGrupo = (botao, doGrupo) => acao(botao, async () => {
  const { grupo, crianca } = doGrupo[0];
  const r = await api.grupos.aprovar(grupo.id);
  if (r.grupo) {
    comemorar(['🎉', '🪙', '⭐']);
    toast(`🎉 ${crianca.nome} terminou o grupo "${r.grupo.titulo}" e ganhou ${plural(r.grupo.moedas, 'moeda', 'moedas')}!`);
  } else {
    toast(`${plural(r.aprovadas, 'tarefa aprovada', 'tarefas aprovadas')}. As moedas saem quando o grupo todo estiver aprovado.`);
  }
  avisarBonus(crianca.nome, r.bonus);
  await carregar();
});

function cartaoGrupo(doGrupo) {
  const { grupo, crianca } = doGrupo[0];
  const esperando = doGrupo.filter((t) => t.status === 'aguardando');
  const semFazer = doGrupo.filter((t) => t.status === 'pendente' || t.status === 'negada').length;
  const total = doGrupo.reduce((soma, t) => soma + t.pontos, 0);
  const botao = h('button', { class: 'ok pequeno', onclick: () => aprovarGrupo(botao, doGrupo) }, `Aprovar ${plural(esperando.length, 'tarefa', 'tarefas')}`);
  return h('div', { class: 'grupo-cartao' },
    h('div', { class: 'linha' },
      h('span', { class: 'emoji grande', 'aria-hidden': 'true' }, grupo.emoji ?? '🧩'),
      info(`${grupo.titulo} (grupo)`, crianca.nome,
        semFazer ? `${total} 🪙 saem quando todas forem aprovadas. Faltam ${plural(semFazer, 'tarefa', 'tarefas')} ainda sem fazer.` : `Ao aprovar, ${crianca.nome} ganha ${total} 🪙.`),
      botao),
    h('ul', { class: 'itens-lista' }, doGrupo.map((t) => h('li', {},
      `${emojiDaTarefa(t)} ${t.titulo} `, chipStatus(t.status), t.temProva && ' 📷',
      t.status === 'aguardando' && h('span', { class: 'acoes' },
        t.temProva && h('button', { class: 'pequeno', onclick: (e) => verFoto(e.currentTarget, t) }, 'Ver foto'),
        h('button', { class: 'perigo pequeno', onclick: (e) => negar(e.currentTarget, t) }, 'Negar'))))));
}

const linhaResgate = (r) => h('div', { class: 'linha' },
  info(`${r.crianca.nome} resgatou "${r.titulo}"`, quando(r.criadoEm), plural(r.custo, 'moeda', 'moedas')),
  h('button', { class: 'primario pequeno', onclick: (e) => entregar(e.currentTarget, r) }, 'Marcar como entregue'));

async function carregar() {
  const [{ tarefas }, { resgates }] = await Promise.all([api.tarefas.listar(), api.resgates.listar({ status: 'solicitado' })]);
  const esperando = tarefas.filter((t) => t.status === 'aguardando');
  const idsDosGrupos = [...new Set(esperando.filter((t) => t.grupo).map((t) => t.grupo.id))];
  preencher($('#tarefas'), [
    ...idsDosGrupos.map((id) => cartaoGrupo(tarefas.filter((t) => t.grupo?.id === id).sort((a, b) => a.id - b.id))),
    ...esperando.filter((t) => !t.grupo).map(linhaTarefa),
  ], 'Nada para aprovar.');
  preencher($('#resgates'), resgates.map(linhaResgate), 'Nenhuma recompensa esperando entrega.');
  atualizarTopo();
}
document.addEventListener('taskids:atualizar', () => carregar().catch(() => {}));
carregar().catch((erro) => toast(erro.message, 'erro'));
