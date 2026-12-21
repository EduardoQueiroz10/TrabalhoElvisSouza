import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

/** Cor e legenda de cada estado. O texto também aparece na lista abaixo do mapa: o mapa não é a única forma de saber. */
const COR = { 'ao-vivo': '#1d7a4b', desatualizado: '#b26a00', aguardando: '#5a6689' };

const iniciais = (nome) => (String(nome).trim()[0] ?? '?').toUpperCase();

/** O nome entra como texto (nunca como HTML): ele foi digitado por alguém da família. */
function pino({ nome, papel, estado }) {
  const caixa = document.createElement('div');
  caixa.className = `pino pino-${papel} pino-${estado}`;
  caixa.textContent = iniciais(nome);
  return L.divIcon({ html: caixa, className: 'pino-caixa', iconSize: [38, 38], iconAnchor: [19, 19], tooltipAnchor: [0, -22] });
}
function rotulo(nome, eu) {
  const e = document.createElement('span');
  e.textContent = eu ? `${nome} (você)` : nome;
  return e;
}

/**
 * Mapa do OpenStreetMap com um marcador por pessoa que está compartilhando. Os marcadores se movem quando chega uma posição nova.
 * O mapa "segue": se alguém sai da área visível, ele se reenquadra para ninguém ficar fora da tela. Assim que a pessoa arrasta ou dá zoom no mapa,
 * ele para de seguir e não tira mais o mapa da mão de quem está olhando; o botão Centralizar volta a seguir.
 * As imagens do mapa vêm de tile.openstreetmap.org: o OpenStreetMap vê o IP de quem abre o mapa e a região que está sendo vista (nunca nomes nem o ponto exato).
 */
export default function MapaAoVivo({ pessoas, altura = 380 }) {
  const el = useRef(null);
  const mapa = useRef(null);
  const marcas = useRef(new Map()); // id -> { marcador, circulo, estado }
  const vistos = useRef(new Set());
  const seguir = useRef(true);

  useEffect(() => {
    const m = L.map(el.current, { center: [-14.2, -51.9], zoom: 4, worldCopyJump: true });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      referrerPolicy: 'origin', // o OpenStreetMap exige saber de qual site vem o pedido; só o endereço do site, nunca o caminho nem o token do link de acesso
      attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>',
    }).addTo(m);
    mapa.current = m;
    // Qualquer toque, arraste, roda do mouse ou botão de zoom feito pela pessoa no mapa desliga o "seguir". (Os movimentos do próprio mapa não passam por aqui.)
    const parouDeSeguir = () => { seguir.current = false; };
    const caixa = m.getContainer();
    for (const ev of ['pointerdown', 'wheel', 'keydown']) caixa.addEventListener(ev, parouDeSeguir, { passive: true });
    const guardadas = marcas.current;
    const jaVistos = vistos.current;
    return () => { m.remove(); mapa.current = null; guardadas.clear(); jaVistos.clear(); };
  }, []);

  const enquadrar = () => {
    seguir.current = true;
    const pontos = [...marcas.current.values()].map((c) => c.marcador.getLatLng());
    if (!mapa.current || !pontos.length) return;
    if (pontos.length === 1) mapa.current.setView(pontos[0], Math.max(mapa.current.getZoom(), 16), { animate: true });
    else mapa.current.fitBounds(L.latLngBounds(pontos), { padding: [48, 48], maxZoom: 17, animate: true });
  };

  useEffect(() => {
    const m = mapa.current;
    if (!m) return;
    const comPosicao = (pessoas ?? []).filter((p) => p.latitude != null && p.longitude != null);
    const ids = new Set(comPosicao.map((p) => p.id));
    for (const [id, c] of marcas.current) {
      if (!ids.has(id)) { c.marcador.remove(); c.circulo.remove(); marcas.current.delete(id); vistos.current.delete(id); }
    }
    let apareceuAlguem = false;
    for (const p of comPosicao) {
      const ponto = [p.latitude, p.longitude];
      const cor = COR[p.estado] ?? COR.aguardando;
      let c = marcas.current.get(p.id);
      if (!c) {
        const marcador = L.marker(ponto, { icon: pino(p), keyboard: false, title: p.nome }).addTo(m);
        marcador.bindTooltip(rotulo(p.nome, p.eu), { permanent: true, direction: 'top', className: 'pino-rotulo' });
        const circulo = L.circle(ponto, { radius: p.precisao, color: cor, weight: 1, fillColor: cor, fillOpacity: 0.12, interactive: false }).addTo(m);
        c = { marcador, circulo, estado: p.estado };
        marcas.current.set(p.id, c);
        if (!vistos.current.has(p.id)) { vistos.current.add(p.id); apareceuAlguem = true; }
      } else {
        c.marcador.setLatLng(ponto);
        c.circulo.setLatLng(ponto);
        c.circulo.setRadius(p.precisao);
        if (c.estado !== p.estado) {
          c.marcador.setIcon(pino(p));
          c.circulo.setStyle({ color: cor, fillColor: cor });
          c.estado = p.estado;
        }
      }
    }
    if (apareceuAlguem) enquadrar();
    else if (seguir.current && comPosicao.length) {
      // Seguindo: só mexe no mapa quando alguém chegou perto da borda ou saiu da tela (assim o mapa não treme a cada posição nova).
      const area = m.getBounds().pad(-0.15);
      if (comPosicao.some((p) => !area.contains([p.latitude, p.longitude]))) enquadrar();
    }
  }, [pessoas]);

  const quantos = (pessoas ?? []).filter((p) => p.latitude != null).length;
  return (
    <div className="mapa-quadro">
      <div ref={el} className="mapa" style={{ height: altura }} role="region" aria-label="Mapa com a localização ao vivo" />
      {!quantos && <p className="mapa-vazio">Ninguém está compartilhando a localização agora.</p>}
      {quantos > 0 && <button type="button" className="mapa-centralizar" onClick={enquadrar}>Centralizar</button>}
    </div>
  );
}
