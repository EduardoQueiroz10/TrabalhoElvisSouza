import { useEffect, useState } from 'react';
import { Pagina } from '../../components/Topo.jsx';
import { api } from '../../lib/api.js';
import { csvUso, duracaoUso } from '../../lib/uso.js';
import { dataLocal } from '../../lib/format.js';
import { useAcao } from '../../lib/hooks.js';
import { toast } from '../../lib/bus.js';

function RegistroIos({ criancas, atualizado }) {
  const [id, setId] = useState('');
  const [dia, setDia] = useState(dataLocal());
  const [minutos, setMinutos] = useState('');
  const [ocupado, rodar] = useAcao();
  return <details>
    <summary>Registrar tempo do iPhone manualmente</summary>
    <p className="suave">Consulte Tempo de Uso no iPhone e informe o total do dia em minutos.</p>
    <form className="formulario" onSubmit={(e) => {
      e.preventDefault();
      rodar(async () => {
        await api.tempoUso.registrarIos({ criancaId: Number(id), dia, minutos: Number(minutos) });
        setMinutos('');
        toast('Registro do iPhone salvo.');
        atualizado();
      });
    }}>
      <label>Criança<select required value={id} onChange={(e) => setId(e.target.value)}>
        <option value="">Escolha...</option>
        {criancas.map(([n, nome]) => <option key={n} value={n}>{nome}</option>)}
      </select></label>
      <label>Data<input type="date" required max={dataLocal()} value={dia} onChange={(e) => setDia(e.target.value)} /></label>
      <label>Minutos<input type="number" required min="0" max="1440" value={minutos} onChange={(e) => setMinutos(e.target.value)} /></label>
      <button className="primario" disabled={ocupado}>Salvar</button>
    </form>
  </details>;
}

export default function TempoUso() {
  const [dias, setDias] = useState(7);
  const [crianca, setCrianca] = useState('');
  const [dados, setDados] = useState(null);
  const [erro, setErro] = useState('');
  const [atualizacao, setAtualizacao] = useState(0);

  useEffect(() => {
    let ativo = true;
    setDados(null);
    setErro('');
    api.tempoUso.relatorio(dias).then((r) => { if (ativo) setDados(r); })
      .catch((e) => { if (ativo) setErro(e.message); });
    return () => { ativo = false; };
  }, [dias, atualizacao]);

  const linhas = dados?.linhas ?? [];
  const criancas = [...new Map(linhas.map((l) => [l.criancaId, l.nome])).entries()];
  const filtradas = linhas.filter((l) => !crianca || String(l.criancaId) === crianca);
  function exportar() {
    const url = URL.createObjectURL(new Blob(['\uFEFF' + csvUso(filtradas)], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'tempo-taskids.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return <Pagina ativo="tempo-uso" titulo="Tempo de uso" subtitulo="Uso diário do aparelho sincronizado e do TasKids.">
    <section>
      <p className="suave">O total do aparelho aparece após sincronizar pelo aplicativo Android. O tempo do TasKids no navegador é mostrado separadamente e pode estar incluído no total. No iPhone, consulte Tempo de Uso no próprio aparelho.</p>
      <div className="formulario">
        <label>Período
          <select value={dias} onChange={(e) => setDias(Number(e.target.value))}>
            <option value={7}>Últimos 7 dias</option><option value={30}>Últimos 30 dias</option>
          </select>
        </label>
        <label>Criança
          <select value={crianca} onChange={(e) => setCrianca(e.target.value)}>
            <option value="">Todas</option>
            {criancas.map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}
          </select>
        </label>
        <div className="acoes">
          <button type="button" onClick={() => setAtualizacao((n) => n + 1)}>Atualizar</button>
          <button type="button" className="primario" disabled={!filtradas.length} onClick={exportar}>Baixar planilha CSV</button>
        </div>
      </div>
      {erro && <p role="alert">{erro}</p>}
      {criancas.length > 0 && <RegistroIos criancas={criancas} atualizado={() => setAtualizacao((n) => n + 1)} />}
      {!dados && !erro && <p>Carregando...</p>}
      {dados && !linhas.length && <p>Nenhuma criança cadastrada.</p>}
      {filtradas.length > 0 && <div style={{ overflowX: 'auto' }}>
        <table className="tabela-uso">
          <caption>Uso diário do TasKids</caption>
          <thead><tr><th scope="col">Data</th><th scope="col">Criança</th><th scope="col">Android</th><th scope="col">iPhone manual</th><th scope="col">TasKids no navegador</th></tr></thead>
          <tbody>{filtradas.map((l) => <tr key={l.criancaId + ':' + l.dia}>
            <td>{l.dia.split('-').reverse().join('/')}</td><td>{l.nome}</td><td>{l.aparelhoSegundos == null ? 'Sem sincronização' : duracaoUso(l.aparelhoSegundos)}</td><td>{l.iosSegundos == null ? 'Sem registro' : duracaoUso(l.iosSegundos)}</td><td>{duracaoUso(l.segundos)}</td>
          </tr>)}</tbody>
        </table>
      </div>}
    </section>
  </Pagina>;
}
