import { iniciarPagina } from '../../../assets/js/layout.js';
import { api } from '../../../assets/js/api.js';
import { $, toast, preencher, plural } from '../../../assets/js/ui.js';
import { linhasDoExtrato } from '../../../assets/js/extrato.js';

const id = new URLSearchParams(location.search).get('crianca');
await iniciarPagina({ papel: 'responsavel', ativo: 'familia', titulo: 'Extrato de moedas' });

try {
  const e = await api.extrato(id);
  $('h1').textContent = `Extrato de ${e.crianca.nome}`;
  $('#saldo-extrato').textContent = `Saldo agora: ${plural(e.saldo, 'moeda', 'moedas')}. Aparecem os últimos 100 movimentos.`;
  preencher($('#extrato'), linhasDoExtrato(e.lancamentos), 'Ainda não há movimentos.');
} catch (erro) {
  toast(erro.message, 'erro');
}
