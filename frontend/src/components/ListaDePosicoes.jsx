import { useEffect, useState } from 'react';

const ESTADOS = { inativo: 'Sem compartilhamento', aguardando: 'Aguardando o GPS', 'ao-vivo': 'Ao vivo', desatualizado: 'Sinal desatualizado' };

/** "agora", "há 40 s", "há 3 min". */
function haQuanto(ms, agora) {
  const s = Math.max(0, Math.round((agora - ms) / 1000));
  if (s < 10) return 'agora';
  if (s < 60) return `há ${s} s`;
  if (s < 3600) return `há ${Math.floor(s / 60)} min`;
  return new Date(ms).toLocaleString('pt-BR');
}

/** O mesmo conteúdo do mapa em texto: estado, precisão e há quanto tempo a posição chegou. `acao(pessoa)` pode devolver um botão. */
export default function ListaDePosicoes({ pessoas, acao }) {
  const [agora, setAgora] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setAgora(Date.now()), 5_000); return () => clearInterval(t); }, []);
  return (
    <div className="lista">
      {pessoas.map((p) => (
        <section key={p.id}>
          <h2>{p.nome}{p.eu ? ' (você)' : ''} <small className="suave">{p.papel === 'crianca' ? 'criança' : 'responsável'}</small></h2>
          <p className={`estado estado-${p.estado}`}>{ESTADOS[p.estado]}</p>
          {p.latitude != null && <>
            <p className="suave">Precisão aproximada de {Math.round(p.precisao)} m · Atualizado {haQuanto(p.atualizado, agora)}</p>
            <a target="_blank" rel="noreferrer" href={`https://www.openstreetmap.org/?mlat=${p.latitude}&mlon=${p.longitude}#map=17/${p.latitude}/${p.longitude}`}>Abrir ponto no OpenStreetMap</a>
          </>}
          {acao?.(p)}
        </section>
      ))}
    </div>
  );
}
