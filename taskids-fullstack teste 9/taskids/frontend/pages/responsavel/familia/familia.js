import { iniciarPagina } from '../../../assets/js/layout.js';
import { linkDeAcesso } from '../../../assets/js/base.js';
import { api } from '../../../assets/js/api.js';
import { h, $, acao, enviar, toast, avatar, info, copiar, plural } from '../../../assets/js/ui.js';

const { usuario } = await iniciarPagina({ papel: 'responsavel', ativo: 'familia', titulo: 'Família', subtitulo: 'Cada pessoa entra pelo próprio link de acesso.' });

const PAPEL = { responsavel: 'Responsável', crianca: 'Criança' };

function mostrarLink(nome, linkDaApi) {
  const link = linkDeAcesso(linkDaApi);
  const caixa = $('#link');
  caixa.replaceChildren(
    h('h2', {}, `Link de acesso de ${nome}`),
    h('p', { class: 'suave' }, 'Envie só para essa pessoa. O link aparece apenas agora; se perder, gere outro.'),
    h('div', { class: 'caixa-link' }, h('code', {}, link), h('button', { class: 'primario pequeno', onclick: () => copiar(link) }, 'Copiar')));
  caixa.hidden = false;
  caixa.scrollIntoView({ block: 'center' });
}

/** Janela para dar ou tirar moedas: quanto e por quê. Responde { pontos, motivo } ou null. */
const pedirAjuste = (nome) => new Promise((resolve) => {
  const campos = {
    tipo: h('select', { name: 'tipo' }, h('option', { value: 'dar' }, 'Dar moedas'), h('option', { value: 'tirar' }, '👎 Tirar moedas (punição)')),
    quanto: h('input', { name: 'quanto', type: 'number', min: 1, max: 1000, value: 10, required: true }),
    motivo: h('input', { name: 'motivo', required: true, minlength: 2, maxlength: 80, placeholder: 'Ajudou a vizinha' }),
  };
  const janela = h('dialog', {}, h('form', { method: 'dialog' }, h('h2', {}, `Moedas de ${nome}`),
    h('label', {}, 'O que fazer', campos.tipo), h('label', {}, 'Quantas', campos.quanto), h('label', {}, 'Motivo (fica no extrato e a criança vê)', campos.motivo),
    h('div', { class: 'acoes' }, h('button', { value: 'cancelar', formnovalidate: true }, 'Cancelar'), h('button', { class: 'primario', value: 'ok' }, 'Confirmar'))));
  janela.addEventListener('close', () => {
    resolve(janela.returnValue === 'ok' ? { pontos: Number(campos.quanto.value) * (campos.tipo.value === 'tirar' ? -1 : 1), motivo: campos.motivo.value.trim() } : null);
    janela.remove();
  });
  document.body.append(janela);
  janela.showModal();
});

function linha(m) {
  const voce = m.id === usuario.id;
  const novoLink = (botao) => {
    if (!voce && !confirm(`O link atual de ${m.nome} vai deixar de funcionar. Gerar um novo?`)) return;
    acao(botao, async () => mostrarLink(m.nome, (await api.familia.novoLink(m.id)).link));
  };
  const remover = (botao) => {
    if (!confirm(`Remover ${m.nome} da família? As tarefas e as moedas dessa pessoa também serão apagados.`)) return;
    acao(botao, async () => {
      await api.familia.removerMembro(m.id);
      toast(`${m.nome} foi removido.`);
      await carregar();
    });
  };
  const ajustar = async (botao) => {
    const ajuste = await pedirAjuste(m.nome);
    if (!ajuste) return;
    acao(botao, async () => {
      const { saldo } = await api.familia.ajustar(m.id, ajuste.pontos, ajuste.motivo);
      toast(`${ajuste.pontos < 0 ? '👎 ' : ''}${m.nome} agora tem ${plural(saldo, 'moeda', 'moedas')}.`);
      await carregar();
    });
  };
  return h('div', { class: 'linha' }, avatar(m),
    info(voce ? `${m.nome} (você)` : m.nome, PAPEL[m.papel], m.idade != null && `${m.idade} anos`, m.papel === 'crianca' && `${m.saldo} 🪙`),
    h('div', { class: 'acoes' },
      m.papel === 'crianca' && h('button', { class: 'pequeno', onclick: (e) => ajustar(e.currentTarget) }, 'Moedas'),
      m.papel === 'crianca' && h('a', { class: 'btn pequeno', href: `../extrato/?crianca=${m.id}` }, 'Extrato'),
      h('button', { class: 'pequeno', onclick: (e) => novoLink(e.currentTarget) }, 'Novo link'),
      !voce && h('button', { class: 'pequeno perigo', onclick: (e) => remover(e.currentTarget) }, 'Remover')));
}

async function carregar() {
  const { membros } = await api.familia.obter();
  $('#membros').replaceChildren(...membros.map(linha));
}
carregar().catch((erro) => toast(erro.message, 'erro'));

const form = $('form');
enviar(form, async () => {
  const r = await api.familia.adicionarMembro({ nome: form.nome.value, idade: Number(form.idade.value), adm: form.adm.checked });
  form.reset();
  mostrarLink(r.membro.nome, r.link);
  await carregar();
});
