/** Linhas do extrato de moedas (usadas pelo responsável e pela criança). */
import { h, info, quando, pontos } from './ui.js';

const ICONE = { tarefa: '✅', resgate: '🎁', ajuste: '✨' };

export const linhasDoExtrato = (lancamentos) => lancamentos.map((l) => h('div', { class: 'linha' },
  h('span', { class: 'emoji', 'aria-hidden': 'true' }, l.descricao.startsWith('Punição') ? '👎' : l.descricao.startsWith('Bônus') ? '🔥' : ICONE[l.tipo]),
  info(l.descricao.charAt(0).toUpperCase() + l.descricao.slice(1), quando(l.criadoEm)),
  h('span', { class: l.pontos > 0 ? 'pts' : 'gasto' }, `${pontos(l.pontos)} 🪙`)));
