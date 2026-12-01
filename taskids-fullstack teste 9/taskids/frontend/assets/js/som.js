/** Sons curtos feitos na hora (sem arquivos). A criança pode desligar no topo da tela. */
const CHAVE = 'taskids.som';
export const somLigado = () => localStorage.getItem(CHAVE) !== 'off';
export function alternarSom() {
  const ligar = !somLigado();
  localStorage.setItem(CHAVE, ligar ? 'on' : 'off');
  if (ligar) tocar('ok');
  return ligar;
}

let audio;
const nota = (freq, quando, duracao, tipo = 'sine', volume = 0.12) => {
  const osc = audio.createOscillator();
  const ganho = audio.createGain();
  osc.type = tipo;
  osc.frequency.value = freq;
  ganho.gain.setValueAtTime(volume, quando);
  ganho.gain.exponentialRampToValueAtTime(0.0001, quando + duracao);
  osc.connect(ganho).connect(audio.destination);
  osc.start(quando);
  osc.stop(quando + duracao);
};

const SONS = {
  ok: (t) => { nota(660, t, 0.08); nota(880, t + 0.08, 0.14); },
  moeda: (t) => { nota(988, t, 0.09, 'square', 0.07); nota(1319, t + 0.09, 0.3, 'square', 0.07); },
  conquista: (t) => [523, 659, 784, 1047].forEach((f, i) => nota(f, t + i * 0.12, 0.25, 'triangle', 0.14)),
  aviso: (t) => { nota(880, t, 0.1); nota(1175, t + 0.12, 0.16); },
};

export function tocar(nome) {
  if (!somLigado() || !SONS[nome]) return;
  try {
    audio ??= new AudioContext();
    audio.resume?.();
    SONS[nome](audio.currentTime);
  } catch { /* sem áudio neste navegador: segue sem som */ }
}
