import { api, saude } from '../../assets/js/api.js';
import { sessao, inicio, lembrarSenha, linkDeAcesso } from '../../assets/js/base.js';
import { h, $, enviar, acao, toast } from '../../assets/js/ui.js';

const form = $('form');
enviar(form, async () => {
  const resposta = await api.auth.login(form.email.value, form.senha.value);
  sessao.salvar(resposta);
  await lembrarSenha(form.email.value, form.senha.value);
  location.href = inicio(resposta.usuario.papel);
});

// Modo demonstração (back-end ligado com DEMO=1): entra na família de exemplo e abre cada criança em outra aba.
if ((await saude)?.demo) {
  const CHAVE = 'taskids.demo';
  $('#demo').hidden = false;
  const mostrarLinks = (membros) => $('#demo-links').replaceChildren(...membros.map(({ membro, link }) =>
    h('a', { class: 'btn pequeno', href: linkDeAcesso(link), target: '_blank', rel: 'noopener' }, `Abrir ${membro.nome} em outra aba`)));
  mostrarLinks(JSON.parse(localStorage.getItem(CHAVE) ?? '[]'));

  $('#demo-entrar').addEventListener('click', (e) => acao(e.currentTarget, async () => {
    const resposta = await api.auth.login('maria@exemplo.com', 'senha12345');
    sessao.salvar(resposta);
    location.href = inicio(resposta.usuario.papel);
  }));
  $('#demo-reiniciar').addEventListener('click', (e) => acao(e.currentTarget, async () => {
    if (!confirm('Apagar tudo e recriar os dados de exemplo?')) return;
    const { membros } = await api.demo.reiniciar();
    localStorage.setItem(CHAVE, JSON.stringify(membros));
    sessao.limpar();
    mostrarLinks(membros);
    toast('Dados de exemplo recriados.');
  }));
}
