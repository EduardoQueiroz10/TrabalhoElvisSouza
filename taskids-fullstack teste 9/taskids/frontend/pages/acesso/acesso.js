import { api } from '../../assets/js/api.js';
import { sessao, inicio } from '../../assets/js/base.js';
import { $ } from '../../assets/js/ui.js';

const token = new URLSearchParams(location.search).get('token');
history.replaceState(null, '', location.pathname); // tira o token do endereço

try {
  if (!token) throw new Error('O link está incompleto. Peça ao responsável para enviar de novo.');
  const resposta = await api.auth.acesso(token);
  sessao.salvar(resposta);
  location.replace(inicio(resposta.usuario.papel));
} catch (erro) {
  $('#mensagem').textContent = erro.message;
  $('#voltar').hidden = false;
}
