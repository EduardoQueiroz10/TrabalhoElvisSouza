/** Ponte entre o código que não é componente (api.js, funções de ajuda) e as janelas e avisos da tela (componente Sobreposicoes). */
const ouvintes = new Set();
const emitir = (tipo, dados) => ouvintes.forEach((o) => o(tipo, dados));
export const ouvir = (fn) => { ouvintes.add(fn); return () => ouvintes.delete(fn); };

export const toast = (mensagem, tipo = 'ok') => emitir('toast', { mensagem, tipo });
/** Aviso fixo no topo da página (diferente do toast, não some sozinho). */
export const faixa = (mensagem) => emitir('faixa', { mensagem });
/** "Tem certeza?" numa janela amigável. Responde true ou false. */
export const confirmar = (titulo, texto) => new Promise((resolve) => emitir('confirmar', { titulo, texto, resolve }));

let pinAberto = null;
/** Janela do PIN da área dos pais. Uma só por vez, mesmo que várias chamadas peçam ao mesmo tempo. validar(pin) lança erro se o PIN estiver errado. */
export const pedirPin = (validar, sair) => {
  pinAberto ??= new Promise((resolve) => emitir('pin', { validar, sair, resolve })).finally(() => { pinAberto = null; });
  return pinAberto;
};
