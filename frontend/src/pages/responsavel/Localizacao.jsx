import { Pagina } from '../../components/Topo.jsx';
import CompartilharLocalizacao from '../../components/CompartilharLocalizacao.jsx';
import ListaDePosicoes from '../../components/ListaDePosicoes.jsx';
import MapaAoVivo from '../../components/MapaAoVivo.jsx';
import { api } from '../../lib/api.js';
import { useAcao } from '../../lib/hooks.js';
import { usePosicoes } from '../../lib/localizacao.js';

export default function Localizacao() {
  const { pessoas, erro, aoVivo } = usePosicoes();
  const [ocupado, rodar] = useAcao();
  return <Pagina ativo="localizacao" titulo="Localização ao vivo" subtitulo="Onde a família está agora, no mapa, em tempo real.">
    <CompartilharLocalizacao quem="os outros responsáveis da família" />
    <section>
      <h2>Mapa da família</h2>
      {erro && <p role="alert">{erro}</p>}
      <p className="suave" role="status">{aoVivo ? <><span className="ponto-vivo" aria-hidden="true">●</span> Atualizando ao vivo</> : 'Reconectando… (a lista atualiza a cada 10 segundos enquanto isso)'}</p>
      <MapaAoVivo pessoas={pessoas} />
    </section>
    {pessoas && !pessoas.length && !erro && <p>Sem membros para mostrar.</p>}
    {pessoas && <ListaDePosicoes pessoas={pessoas} acao={(p) => p.papel === 'crianca' && p.estado !== 'inativo' && (
      <button type="button" disabled={ocupado} onClick={() => rodar(() => api.localizacao.encerrar(p.id))}>Encerrar compartilhamento</button>
    )} />}
    <p className="suave">As crianças só compartilham depois que um responsável autoriza em Meu perfil. Cada compartilhamento dura até 1 hora. As imagens do mapa vêm do OpenStreetMap, que vê o endereço de internet de quem abre o mapa e a região mostrada, mas não os nomes nem o ponto exato.</p>
  </Pagina>;
}
