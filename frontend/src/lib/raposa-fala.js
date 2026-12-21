/**
 * A raposa "fala" enquanto a leitura em voz alta acontece, e pisca de vez em quando.
 *
 * Sem desenhos extras, ela balança no ritmo da fala (animação em CSS, classe "falando").
 * Com desenhos extras ao lado da imagem da raposa, ela mexe a boca e pisca de verdade:
 *   raposa.png          ->  raposa-boca.png (boca aberta)  e  raposa-piscando.png (olhos fechados)
 *   raposas/nivel-3.png ->  raposas/nivel-3-boca.png       e  raposas/nivel-3-piscando.png
 * (veja assets/img/raposas/LEIAME.txt). Cada desenho precisa ter o mesmo tamanho e a mesma posição da imagem normal.
 */
const existe = new Map(); // endereço -> promessa de "o arquivo existe?"
const tem = (url) => {
  if (!existe.has(url)) existe.set(url, new Promise((ok) => { const i = new Image(); i.onload = () => ok(true); i.onerror = () => ok(false); i.src = url; }));
  return existe.get(url);
};
const variante = (src, sufixo) => src.replace(/\.png(\?.*)?$/, `-${sufixo}.png`);
const raposas = () => [...document.querySelectorAll('.quadro > img.raposa')];

let falando = false;
let boca = null; // temporizador do abre e fecha da boca

async function mexerABoca() {
  const imagens = raposas();
  for (const img of imagens) img.dataset.repouso ??= img.src;
  const comArte = await Promise.all(imagens.map((img) => tem(variante(img.dataset.repouso, 'boca'))));
  imagens.forEach((img, i) => img.parentElement.classList.add(comArte[i] ? 'falando-quadros' : 'falando'));
  let aberta = false;
  const virar = () => {
    if (!falando) return;
    aberta = !aberta;
    imagens.forEach((img, i) => { if (comArte[i]) img.src = aberta ? variante(img.dataset.repouso, 'boca') : img.dataset.repouso; });
    boca = setTimeout(virar, 130 + Math.random() * 110); // ritmo irregular, como uma fala de verdade
  };
  virar();
}

function parar() {
  clearTimeout(boca);
  for (const q of document.querySelectorAll('.quadro')) q.classList.remove('falando', 'falando-quadros');
  for (const img of raposas()) if (img.dataset.repouso) img.src = img.dataset.repouso;
}

document.addEventListener('taskids:fala', ({ detail }) => {
  falando = detail.falando;
  if (falando) mexerABoca(); else parar();
});

// Pisca a cada poucos segundos (só se existir o desenho com os olhos fechados) e nunca no meio da fala.
async function piscar() {
  if (!falando) {
    for (const img of raposas()) {
      img.dataset.repouso ??= img.src;
      const fechado = variante(img.dataset.repouso, 'piscando');
      if (await tem(fechado)) {
        img.src = fechado;
        setTimeout(() => { if (!falando) img.src = img.dataset.repouso; }, 140);
      }
    }
  }
  setTimeout(piscar, 2500 + Math.random() * 3500);
}
setTimeout(piscar, 2500);
