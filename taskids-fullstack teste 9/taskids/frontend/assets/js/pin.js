/** Janela do PIN da área dos pais. Uma só por vez, mesmo que várias chamadas peçam ao mesmo tempo. */
import { h, raposa } from './ui.js';

let aberta = null;

/** validar(pin) precisa lançar um erro com a mensagem se o PIN estiver errado. */
export function pedirPin(validar, sair) {
  aberta ??= new Promise((resolve) => {
    const erro = h('p', { class: 'erro', role: 'alert' });
    const campo = h('input', { type: 'password', inputmode: 'numeric', pattern: '[0-9]*', minlength: 4, maxlength: 6, autocomplete: 'off', 'aria-label': 'PIN', required: true });
    const form = h('form', {}, raposa(), h('h2', {}, '🔒 Área dos pais'), h('p', {}, 'Digite o PIN para continuar.'), campo, erro,
      h('div', { class: 'acoes' }, h('button', { type: 'button', onclick: sair }, 'Sair da conta'), h('button', { class: 'primario' }, 'Entrar')));
    const janela = h('dialog', { class: 'pin' }, form);
    janela.addEventListener('cancel', (e) => e.preventDefault()); // Esc não fecha: sem PIN, sem área dos pais
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await validar(campo.value);
        janela.close();
        janela.remove();
        resolve();
      } catch (falha) {
        erro.textContent = falha.message;
        campo.value = '';
        campo.focus();
      }
    });
    document.body.append(janela);
    janela.showModal();
    campo.focus();
  }).finally(() => { aberta = null; });
  return aberta;
}
