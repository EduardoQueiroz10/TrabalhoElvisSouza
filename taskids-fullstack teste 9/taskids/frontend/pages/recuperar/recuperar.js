import { api } from '../../assets/js/api.js';
import { ir } from '../../assets/js/base.js';
import { h, $, enviar } from '../../assets/js/ui.js';
import { caixaCodigo } from '../../assets/js/codigo.js';

const form = $('form');
enviar(form, async () => {
  if (form.nova.value !== form.confirma.value) throw new Error('As duas senhas novas não são iguais.');
  const { codigoRecuperacao } = await api.auth.recuperar(form.email.value, form.codigo.value, form.nova.value);
  $('main').replaceChildren(
    h('h1', { class: 'marca' }, 'TasKids'),
    h('h2', {}, 'Senha trocada'),
    h('p', {}, 'Pronto. As outras sessões foram encerradas e você já pode entrar com a senha nova.'),
    h('p', { class: 'suave' }, 'O código que você usou não vale mais. Este é o novo:'),
    caixaCodigo(codigoRecuperacao, form.email.value),
    h('p', {}, h('a', { class: 'btn primario', href: ir('login') }, 'Ir para o login')));
});
