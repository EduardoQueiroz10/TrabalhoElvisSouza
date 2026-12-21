import { useEffect, useState } from 'react';
import { Pagina } from '../../components/Topo.jsx';
import CompartilharLocalizacao from '../../components/CompartilharLocalizacao.jsx';
import ListaDePosicoes from '../../components/ListaDePosicoes.jsx';
import MapaAoVivo from '../../components/MapaAoVivo.jsx';
import { api } from '../../lib/api.js';
import { usePosicoes } from '../../lib/localizacao.js';

export default function Localizacao() {
  const { pessoas, erro, aoVivo } = usePosicoes();
  const [autorizado, setAutorizado] = useState(null); // null = ainda perguntando
  useEffect(() => { api.consentimentos.ver().then((c) => setAutorizado(c.localizacao.ativo)).catch(() => setAutorizado(false)); }, []);
  return <Pagina ativo="localizacao" titulo="📍 Onde estou" subtitulo="Mostre onde você está para os seus responsáveis e veja quem está compartilhando com você.">
    <CompartilharLocalizacao bloqueio={autorizado === false ? 'Seus responsáveis ainda não liberaram este recurso. Peça para eles ativarem em Meu perfil.' : ''} />
    <section>
      <h2>Mapa</h2>
      {erro && <p role="alert">{erro}</p>}
      <p className="suave" role="status">{aoVivo ? <><span className="ponto-vivo" aria-hidden="true">●</span> Atualizando ao vivo</> : 'Reconectando…'}</p>
      <MapaAoVivo pessoas={pessoas} />
    </section>
    {pessoas && <ListaDePosicoes pessoas={pessoas} />}
  </Pagina>;
}
