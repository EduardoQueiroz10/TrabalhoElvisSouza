/** Leitura em voz alta, para quem ainda não lê bem. Usa a voz do próprio aparelho (nada é enviado para fora). */
export const vozDisponivel = typeof window !== 'undefined' && 'speechSynthesis' in window;
const CHAVE = 'taskids.voz';

// Vozes femininas em português do Brasil que costumam existir: Edge/Windows (Francisca e Thalita, as "Natural" são as mais humanas),
// Windows (Maria), Chrome (Google português do Brasil), iPhone e Mac (Luciana). As masculinas perdem pontos.
const FEMININAS = /francisca|thalita|vit[óo]ria|maria|luciana|fernanda|camila|google portugu[êe]s do brasil/i;
const MASCULINAS = /antonio|ant[ôo]nio|daniel|felipe|jorge|ricardo|donato|fabio|f[áa]bio|valerio/i;

const pontos = (v) => (/natural/i.test(v.name) ? 4 : 0) + (/online/i.test(v.name) ? 2 : 0)
  + (FEMININAS.test(v.name) ? 3 : 0) + (/^pt[-_]BR/i.test(v.lang) ? 2 : 0) - (MASCULINAS.test(v.name) ? 10 : 0);

/** Lista de vozes em português. Alguns navegadores só preenchem depois de um instante. */
export function vozesEmPortugues() {
  if (!vozDisponivel) return Promise.resolve([]);
  const doPortugues = () => speechSynthesis.getVoices().filter((v) => v.lang?.toLowerCase().startsWith('pt'));
  return new Promise((resolve) => {
    if (doPortugues().length) return resolve(doPortugues());
    speechSynthesis.addEventListener('voiceschanged', () => resolve(doPortugues()), { once: true });
    setTimeout(() => resolve(doPortugues()), 1000);
  });
}

/** A voz salva pela pessoa; senão, a mais acolhedora (feminina, de preferência "Natural") que o aparelho tiver. */
async function escolherVoz() {
  const vozes = await vozesEmPortugues();
  const salva = localStorage.getItem(CHAVE);
  return vozes.find((v) => v.name === salva) ?? [...vozes].sort((a, b) => pontos(b) - pontos(a))[0] ?? null;
}

export const vozEscolhida = () => localStorage.getItem(CHAVE);
export const definirVoz = (nome) => (nome ? localStorage.setItem(CHAVE, nome) : localStorage.removeItem(CHAVE));

/** A raposa da página escuta este aviso para piscar e mexer a boca enquanto a leitura acontece (ver raposa-fala.js). */
const anunciar = (falando) => document.dispatchEvent(new CustomEvent('taskids:fala', { detail: { falando } }));
let leitura = 0; // cada leitura tem um número, para o fim de uma antiga não apagar a animação da nova

export async function falar(texto) {
  if (!vozDisponivel) return;
  const minha = ++leitura;
  speechSynthesis.cancel();
  const fala = new SpeechSynthesisUtterance(texto);
  const voz = await escolherVoz();
  if (minha !== leitura) return; // a pessoa apertou outro botão enquanto a voz carregava
  if (voz) fala.voice = voz;
  fala.lang = voz?.lang ?? 'pt-BR';
  fala.rate = 0.92; // um pouco mais devagar e calma
  fala.pitch = 1.08; // e um tom um pouco mais suave
  const terminou = () => { if (minha === leitura) anunciar(false); };
  fala.onstart = () => { if (minha === leitura) anunciar(true); };
  fala.onend = terminou;
  fala.onerror = terminou;
  speechSynthesis.speak(fala);
  setTimeout(terminou, 1500 + texto.length * 110); // se o navegador esquecer de avisar o fim, a animação para sozinha
}
