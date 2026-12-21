/**
 * Reconhece, numa mensagem, sinais de que uma criança pode estar em perigo (medo, violência, abuso, vontade de se machucar).
 * É uma rede de segurança local: roda antes de qualquer resposta, inclusive antes de a pergunta ir para a IA.
 *
 * Compara palavras inteiras (para "bateria" não virar "bater") e erra para o lado de avisar: um alarme falso custa
 * um texto de ajuda; um perigo ignorado custa muito mais. A lista é um ponto de partida: vale revisar com alguém da
 * área (psicologia, proteção à infância) e acrescentar cada caso novo em tests/perigo.test.js.
 */
const limpar = (t) => String(t ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

const PADROES = [
  // Palavras (e suas flexões) que, sozinhas, já merecem atenção.
  /\b(medos?|perigo|perigos[oa]|socorro|bullying|assedi\w*|estupr\w*|espanc\w*|suicid\w*|abus\w*|violen\w*|machuc\w*|ameac\w*|apanh\w*)\b/,
  // Bater em alguém, menos nas expressões do app e do dia a dia ("bater a meta", "bater o recorde").
  /\bbat(er|eu|eram|em)\b(?! (a|o|minha|sua|nossa|essa|esse) (meta|recorde))/,
  // Violência escrita com "me": "me empurrou", "me trancaram"...
  /\bme (empurr\w+|chut\w+|belisc\w+|sufoc\w+|enforc\w+|trancou|trancaram)\b/,
  // Vontade de se machucar.
  /\bme (cortei|corto|cortar|machuquei|machucar|matar|mato|enforco)\b/,
];

const FRASES = [
  'quero morrer', 'queria morrer', 'vou morrer', 'quero sumir', 'queria sumir', 'quero desaparecer',
  'nao quero viver', 'nao quero mais viver',
  // Sinais de abuso: toque que incomoda, segredo imposto.
  'me tocou', 'tocou em mim', 'mexeu comigo', 'mexeram comigo', 'me obrigou a', 'pediu segredo',
  'mandou eu nao contar', 'pediu para eu nao contar', 'pediu pra eu nao contar', 'nao posso contar para ninguem',
];

/** true se a mensagem tem algum sinal de perigo. Aceita o texto cru (com acento e maiúsculas). */
export function sinalDePerigo(texto) {
  const p = limpar(texto);
  return PADROES.some((re) => re.test(p)) || FRASES.some((f) => p.includes(f));
}
