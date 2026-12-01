/** Escolha de "repetir" (todo dia, segunda a sexta, dias à escolha) usada nos formulários de tarefa e de grupo. */
import { h } from './ui.js';
import { DIAS_SEMANA } from './emoji.js';

const PRONTOS = { todos: [0, 1, 2, 3, 4, 5, 6], uteis: [1, 2, 3, 4, 5], fim: [0, 6] };

export function ligarRepeticao({ select, caixa, prazo }) {
  caixa.replaceChildren(...DIAS_SEMANA.map((nome, i) => h('label', { class: 'check dia-opcao' }, h('input', { type: 'checkbox', name: 'dia', value: i }), nome)));
  select.addEventListener('change', () => {
    const repete = Boolean(select.value);
    caixa.hidden = select.value !== 'escolher';
    prazo.disabled = repete; // o que se repete vale para o dia em que aparece
    if (repete) prazo.value = '';
  });
  return {
    /** Lista de dias (0 = domingo) ou [] se não repete e nenhum dia foi marcado. */
    dias: () => PRONTOS[select.value] ?? [...caixa.querySelectorAll('[name=dia]:checked')].map((c) => Number(c.value)),
    repete: () => Boolean(select.value),
    reiniciar: () => { caixa.hidden = true; prazo.disabled = false; },
  };
}
