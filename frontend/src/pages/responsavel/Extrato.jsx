import { useSearchParams, Link } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { plural } from '../../lib/format.js';
import { useDados } from '../../lib/hooks.js';
import { Pagina } from '../../components/Topo.jsx';
import { LinhasDoExtrato, ListaOuVazio } from '../../components/ui.jsx';

export default function Extrato() {
  const [params] = useSearchParams();
  const id = params.get('crianca');
  const [e] = useDados(() => api.extrato(id), { aoAtualizar: false });
  return (
    <Pagina ativo="familia" titulo={e ? `Extrato de ${e.crianca.nome}` : 'Extrato de moedas'}>
      <p><Link to="/pages/responsavel/familia">← Voltar para Família</Link></p>
      <p className="suave" id="saldo-extrato">{e && `Saldo agora: ${plural(e.saldo, 'moeda', 'moedas')}. Aparecem os últimos 100 movimentos.`}</p>
      <div className="lista" id="extrato">
        {e && <ListaOuVazio vazio="Ainda não há movimentos." itens={[<LinhasDoExtrato key="x" lancamentos={e.lancamentos} />]} />}
      </div>
    </Pagina>
  );
}
