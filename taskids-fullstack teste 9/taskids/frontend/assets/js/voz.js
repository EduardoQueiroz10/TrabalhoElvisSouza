/** Leitura em voz alta, para quem ainda não lê bem. Usa a voz do próprio aparelho (nada é enviado para fora). */
import { h } from './ui.js';

export const vozDisponivel = 'speechSynthesis' in window;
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

export async function falar(texto) {
  if (!vozDisponivel) return;
  speechSynthesis.cancel();
  const fala = new SpeechSynthesisUtterance(texto);
  const voz = await escolherVoz();
  if (voz) fala.voice = voz;
  fala.lang = voz?.lang ?? 'pt-BR';
  fala.rate = 0.92; // um pouco mais devagar e calma
  fala.pitch = 1.08; // e um tom um pouco mais suave
  speechSynthesis.speak(fala);
}

export const botaoOuvir = (texto) => vozDisponivel && h('button', {
  type: 'button', class: 'ouvir', title: 'Ouvir', 'aria-label': 'Ouvir', onclick: () => falar(texto),
}, '🔊');
