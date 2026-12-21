import { useEffect, useState } from 'react';
import { iniciarCompartilhamento, pararCompartilhamento, useCompartilhamento } from '../lib/localizacao.js';

const minutosRestantes = (expira) => Math.max(0, Math.ceil((expira - Date.now()) / 60_000));

/**
 * Botão "Compartilhar minha localização" (e "Parar"), igual para criança e responsável.
 * `bloqueio`: texto que explica por que ainda não dá para compartilhar (ex.: os responsáveis não autorizaram) e desliga o botão.
 */
export default function CompartilharLocalizacao({ bloqueio = '', quem = 'os responsáveis da sua família' }) {
  const c = useCompartilhamento();
  const [, relogio] = useState(0);
  const ligado = c.fase === 'ativo' || c.fase === 'aguardando';
  useEffect(() => {
    if (!ligado) return undefined;
    const t = setInterval(() => relogio((n) => n + 1), 30_000);
    return () => clearInterval(t);
  }, [ligado]);

  return (
    <section className="compartilhar" aria-labelledby="titulo-compartilhar">
      <div className="compartilhar-linha">
        <div>
          <h2 id="titulo-compartilhar">📍 Minha localização</h2>
          {ligado
            ? <p role="status"><strong>{c.fase === 'ativo' ? 'Compartilhando agora' : 'Procurando o GPS…'}</strong> com {quem}. Termina em cerca de {minutosRestantes(c.expira)} min.</p>
            : <p className="suave">{bloqueio || `Mostra onde você está no mapa para ${quem}, por até 1 hora.`}</p>}
        </div>
        {ligado
          ? <button type="button" className="perigo" onClick={() => pararCompartilhamento()}>Parar de compartilhar</button>
          : <button type="button" className="primario" disabled={Boolean(bloqueio) || c.fase === 'iniciando'} onClick={() => iniciarCompartilhamento()}>
            {c.fase === 'iniciando' ? 'Abrindo…' : 'Compartilhar minha localização'}
          </button>}
      </div>
      {c.erro && <p role="alert" className="erro-linha">{c.erro}</p>}
      {c.aviso && <p role="status" className="suave">{c.aviso}</p>}
      <p className="suave pequeno">No navegador, a posição só é enviada com esta página aberta e a tela ligada. Para continuar com a tela apagada, use o aplicativo TasKids Tempo.</p>
    </section>
  );
}
