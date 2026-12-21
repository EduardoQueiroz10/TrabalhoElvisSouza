/** Emoji de cada tarefa: o responsável escolhe e, sem escolha, sugerimos pelo título (🎯 quando nada combina). */
const PALAVRAS = [
  [/cama|len[çc]ol/, '🛏️'], [/dent|escov/, '🦷'], [/lixo/, '🗑️'], [/lou[çc]a|prato|cozinha|mesa/, '🍽️'],
  [/mochila/, '🎒'], [/brinquedo/, '🧸'], [/dever|li[çc][ãa]o|estud|matem|portugu|escola|caderno|prova/, '📚'],
  [/\bler\b|leitura|livro/, '📖'], [/cachorro|c[ãa]o\b|gato|\bpet\b|ra[çc][ãa]o/, '🐶'], [/planta|jardim|regar/, '🪴'],
  [/banho|chuveiro|cabelo/, '🛁'], [/roupa|cesto|lavanderia/, '👕'], [/quarto|limp|varr|arrum|organiz/, '🧹'],
  [/almo[çc]o|jantar|fruta|legume|lanche|comer/, '🥗'], [/m[úu]sica|viol[ãa]o|piano|instrumento/, '🎵'],
  [/desenh|pint/, '🎨'], [/exerc|esporte|futebol|correr|treino|bicicleta|bike/, '⚽'], [/rem[ée]dio|vitamina/, '💊'],
  [/[áa]gua|beber/, '💧'], [/dormir|soneca/, '😴'], [/ajud|av[óo]|vov[óo]|irm[ãa]o/, '🤝'],
];
export const sugerirEmoji = (titulo = '') => PALAVRAS.find(([re]) => re.test(titulo.toLowerCase()))?.[1] ?? '🎯';
export const emojiDaTarefa = (t) => t.emoji ?? sugerirEmoji(t.titulo);

/** Para escolher rápido no formulário de tarefa. */
export const EMOJIS_RAPIDOS = ['🛏️', '🦷', '🗑️', '🍽️', '📚', '📖', '🐶', '🎒', '🧹', '🪴', '🛁', '👕', '🧸', '⚽', '🎨', '🎵'];

/** Bichinhos para o avatar. Mantenha igual à lista AVATARES de backend/src/validar.js. */
export const AVATARES = ['🦊', '🐱', '🐶', '🐼', '🦁', '🐸', '🐵', '🐰', '🦄', '🐯', '🐨', '🐙', '🐧', '🦉', '🐢', '🐬'];

export const DIAS_SEMANA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
/** "Todo dia", "Seg a Sex", "Seg, Qua"... */
export function resumoDosDias(dias) {
  if (dias.length === 7) return 'Todo dia';
  if (dias.join() === '1,2,3,4,5') return 'Segunda a sexta';
  if (dias.join() === '0,6') return 'Fim de semana';
  return dias.map((d) => DIAS_SEMANA[d]).join(', ');
}

const PRONTOS = { todos: [0, 1, 2, 3, 4, 5, 6], uteis: [1, 2, 3, 4, 5], fim: [0, 6] };
/** Lista de dias (0 = domingo) para a opção de repetição escolhida; em "escolher", os dias marcados. */
export const diasDaRepeticao = (repetir, marcados) => PRONTOS[repetir] ?? marcados;
