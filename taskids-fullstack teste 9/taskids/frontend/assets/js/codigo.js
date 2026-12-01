/** Caixa que mostra o código de recuperação da senha (cadastro, recuperação e perfil). */
import { h, copiar } from './ui.js';

export const caixaCodigo = (codigo, email) => h('div', { class: 'codigo-recuperacao' },
  h('strong', {}, 'Seu código de recuperação do TasKids'),
  email && h('small', { class: 'suave' }, `Conta: ${email}`),
  h('code', { class: 'codigo' }, codigo),
  h('p', { class: 'suave' }, 'Guarde em lugar seguro (anote ou imprima). Ele aparece só agora e vale uma vez: se você esquecer a senha, é ele que deixa criar uma nova.'),
  h('div', { class: 'acoes' },
    h('button', { type: 'button', class: 'pequeno', onclick: () => copiar(codigo) }, 'Copiar'),
    h('button', { type: 'button', class: 'pequeno', onclick: () => window.print() }, 'Imprimir')));
