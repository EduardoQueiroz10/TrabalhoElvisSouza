import { iniciarPagina, atualizarTopo } from '../../assets/js/layout.js';
import { api } from '../../assets/js/api.js';
import { h, $, toast, avatar, quando, acao } from '../../assets/js/ui.js';
import { botaoOuvir } from '../../assets/js/voz.js';

const { usuario } = await iniciarPagina({ ativo: 'conversa', titulo: 'Conversa da família 💬' });
const responsavel = usuario.papel === 'responsavel';

const caixa = $('#chat');
const form = $('#f-chat');
const autores = new Map(); // id -> { nome, papel, foto, avatar }
let ultimoId = 0;

const bolha = (m) => {
  const dele = m.autorId === usuario.id;
  const autor = autores.get(m.autorId) ?? { nome: 'Alguém da família' };
  const apagar = (dele || responsavel) && h('button', { class: 'texto apagar', title: 'Apagar esta mensagem', 'aria-label': 'Apagar esta mensagem', onclick: (e) => acao(e.currentTarget, async () => {
    await api.chat.apagar(m.id);
    document.getElementById(`msg-${m.id}`)?.remove();
  }) }, '🗑');
  return h('div', { class: `bolha${dele ? ' minha' : ''}`, id: `msg-${m.id}` },
    !dele && avatar({ nome: autor.nome, foto: autor.foto, avatar: autor.avatar }),
    h('div', { class: 'balao' },
      h('small', { class: 'quem' }, dele ? 'Você' : `${autor.nome}${autor.papel === 'responsavel' ? ' (responsável)' : ''}`),
      h('p', {}, m.texto),
      h('small', { class: 'hora' }, quando(m.criadaEm), ' ', botaoOuvir(m.texto), apagar)));
};

/** Mostra as mensagens novas; só rola para o fim se a pessoa já estava no fim (para não atrapalhar quem relê). */
function mostrar({ mensagens, autores: novos, config }) {
  novos.forEach((a) => autores.set(a.id, a));
  const noFim = caixa.scrollHeight - caixa.scrollTop - caixa.clientHeight < 80;
  if (mensagens.length) caixa.querySelector('.vazio')?.remove();
  caixa.append(...mensagens.map(bolha));
  if (mensagens.length) ultimoId = mensagens.at(-1).id;
  if (!caixa.children.length) caixa.append(h('p', { class: 'vazio suave' }, 'Ainda não tem mensagens. Que tal dizer um oi? 👋'));
  if (noFim || mensagens.some((m) => m.autorId === usuario.id)) caixa.scrollTop = caixa.scrollHeight;
  // Responsável escolhe se as crianças escrevem; criança vê o aviso quando está só lendo.
  const pausado = !config.criancasEscrevem;
  $('#criancas-escrevem').checked = config.criancasEscrevem;
  $('#aviso-leitura').hidden = !(pausado && !responsavel);
  form.querySelectorAll('textarea, button').forEach((el) => { el.disabled = pausado && !responsavel; });
}

async function atualizar() {
  const dados = await api.chat.listar(ultimoId || undefined);
  if (dados.mensagens.length || !ultimoId) mostrar(dados);
  if (dados.mensagens.length && !document.hidden) { await api.chat.lido(); atualizarTopo(); }
}

if (responsavel) {
  $('#controle-pais').hidden = false;
  $('#criancas-escrevem').addEventListener('change', async (e) => {
    try { await api.chat.config(e.target.checked); toast(e.target.checked ? 'As crianças podem escrever.' : 'As crianças agora só leem.'); } catch (erro) { toast(erro.message, 'erro'); e.target.checked = !e.target.checked; }
  });
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const texto = form.texto.value.trim();
  if (!texto) return;
  try {
    await api.chat.enviar(texto);
    form.texto.value = '';
    await atualizar();
  } catch (erro) {
    toast(erro.message, 'erro');
  }
});
form.texto.addEventListener('keydown', (e) => { // Enter envia; Shift+Enter quebra a linha
  if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); }
});

try {
  await atualizar();
  await api.chat.lido();
  atualizarTopo();
  caixa.scrollTop = caixa.scrollHeight;
} catch (erro) {
  toast(erro.message, 'erro');
}
// Conversa precisa ser rápida: confere a cada poucos segundos enquanto a página está aberta.
setInterval(() => { if (!document.hidden) atualizar().catch(() => {}); }, 4000);
