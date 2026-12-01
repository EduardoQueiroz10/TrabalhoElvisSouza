import { api } from '../../assets/js/api.js';
import { sessao, ir, inicio, linkDeAcesso, lembrarSenha } from '../../assets/js/base.js';
import { h, $, enviar, copiar } from '../../assets/js/ui.js';
import { caixaCodigo } from '../../assets/js/codigo.js';

const lista = $('#membros');
const novaLinha = () => {
  const linha = h('div', { class: 'membro' },
    h('input', { type: 'text', 'aria-label': 'Nome do membro', placeholder: 'Nome', maxlength: 60, required: true }),
    h('input', { type: 'number', 'aria-label': 'Idade', placeholder: 'Idade', min: 0, max: 120, required: true }),
    h('label', { class: 'check' }, h('input', { type: 'checkbox' }), 'Responsável'),
    h('button', { type: 'button', class: 'pequeno', onclick: () => linha.remove() }, 'Remover'));
  return linha;
};
lista.append(novaLinha());
$('#adicionar').addEventListener('click', () => lista.append(novaLinha()));

const caixaLink = (membro, link) => h('div', { class: 'caixa-link' },
  h('strong', {}, `${membro.nome} (${membro.papel === 'responsavel' ? 'responsável' : 'criança'})`),
  h('code', {}, link),
  h('button', { class: 'pequeno', onclick: () => copiar(link) }, 'Copiar link'));

function mostrarLinks({ membros, codigoRecuperacao, usuario }) {
  const telas = [ // replaceChildren não entende listas nem false: por isso o flat() e o filter()
    h('h1', { class: 'marca' }, 'TasKids'),
    h('h2', {}, 'Família criada'),
    caixaCodigo(codigoRecuperacao, usuario.email),
    h('p', { class: 'suave' }, 'Cada pessoa entra pelo próprio link. Copie e envie só para ela: os links aparecem apenas agora, mas dá para gerar novos em Família.'),
    membros.map(({ membro, link }) => caixaLink(membro, linkDeAcesso(link))),
    !membros.length && h('p', { class: 'suave' }, 'Você não adicionou ninguém ainda. Dá para fazer isso depois, em Família.'),
    h('div', { class: 'acoes' },
      h('a', { class: 'btn primario', href: ir('responsavel/tarefas') }, 'Criar as primeiras tarefas'),
      h('a', { class: 'btn', href: inicio('responsavel') }, 'Ir para o painel')),
  ];
  $('main').replaceChildren(...telas.flat(Infinity).filter(Boolean));
}

const form = $('form');
enviar(form, async () => {
  const membros = [...lista.children].map((linha) => ({
    nome: $('[type=text]', linha).value,
    idade: Number($('[type=number]', linha).value),
    adm: $('[type=checkbox]', linha).checked,
  }));
  const resposta = await api.auth.cadastro({ responsavel: { nome: form.nome.value, email: form.email.value, senha: form.senha.value }, membros });
  sessao.salvar(resposta);
  await lembrarSenha(form.email.value, form.senha.value);
  mostrarLinks(resposta);
});
