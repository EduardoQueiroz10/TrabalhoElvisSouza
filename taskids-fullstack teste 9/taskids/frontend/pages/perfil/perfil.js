import { iniciarPagina, chip, pedirAvisos } from '../../assets/js/layout.js';
import { api } from '../../assets/js/api.js';
import { sessao, contas, ir, inicio } from '../../assets/js/base.js';
import { h, $, acao, enviar, toast, avatar } from '../../assets/js/ui.js';
import { reduzirImagem } from '../../assets/js/foto.js';
import { AVATARES } from '../../assets/js/emoji.js';
import { caixaCodigo } from '../../assets/js/codigo.js';
import { falar, vozDisponivel, vozesEmPortugues, vozEscolhida, definirVoz } from '../../assets/js/voz.js';

let { usuario, familia } = await iniciarPagina({ ativo: 'perfil', titulo: 'Meu perfil' });
const responsavel = usuario.papel === 'responsavel';

// --- Foto, bichinho e nome
const formPerfil = $('#f-perfil');
let { foto, avatar: bicho } = usuario;
formPerfil.nome.value = usuario.nome;

const mostrar = () => {
  $('#previa').replaceChildren(avatar({ nome: formPerfil.nome.value.trim() || usuario.nome, foto, avatar: bicho }));
  $('#remover').hidden = !foto && !bicho;
  $('#avatares').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.textContent === bicho && !foto));
};
formPerfil.nome.addEventListener('input', mostrar);
$('#escolher').addEventListener('click', () => $('#arquivo').click());

/** Grava no servidor e na sessão do navegador, e atualiza o avatar do topo. */
async function guardar(mudancas) {
  ({ usuario } = await api.auth.perfil(mudancas));
  ({ foto, avatar: bicho } = usuario);
  sessao.salvar({ ...sessao.dados, usuario });
  $('.perfil').replaceChildren(...chip(usuario));
  mostrar();
}

$('#avatares').replaceChildren(...AVATARES.map((e) => h('button', {
  type: 'button', class: 'bicho-opcao', 'aria-label': `Usar o bichinho ${e}`,
  onclick: (ev) => acao(ev.currentTarget, async () => { await guardar({ avatar: e, foto: null }); toast('Bichinho salvo.'); }),
}, e)));
$('#remover').addEventListener('click', (e) => acao(e.currentTarget, async () => {
  await guardar({ foto: null, avatar: null });
  toast('Pronto, agora aparece só a inicial.');
}));
// A foto é salva na hora em que é escolhida, sem precisar apertar "Salvar".
$('#arquivo').addEventListener('change', async (e) => {
  const arquivo = e.target.files[0];
  e.target.value = '';
  if (!arquivo) return;
  await acao($('#escolher'), async () => {
    await guardar({ foto: await reduzirImagem(arquivo), avatar: null });
    toast('Foto salva.');
  });
});
enviar(formPerfil, async () => {
  if (formPerfil.nome.value.trim() === usuario.nome) return toast('Nada mudou.');
  await guardar({ nome: formPerfil.nome.value });
  toast('Nome salvo.');
});
mostrar();

// --- Voz de leitura (todos)
if (vozDisponivel) {
  const vozes = await vozesEmPortugues();
  $('#voz').hidden = false;
  $('#voz-select').replaceChildren(h('option', { value: '' }, vozes.length ? 'Automática (recomendada)' : 'Nenhuma voz em português neste aparelho'),
    ...vozes.map((v) => h('option', { value: v.name, selected: v.name === vozEscolhida() }, `${v.name} (${v.lang})`)));
  $('#voz-select').addEventListener('change', (e) => { definirVoz(e.target.value || null); falar('Olá! Eu vou ler as suas missões.'); });
  $('#voz-ouvir').addEventListener('click', () => falar('Olá! Eu vou ler as suas missões e os recados da família.'));
}

// --- Criança: as casas guardadas neste aparelho (pais separados)
if (usuario.papel === 'crianca') {
  $('#casas').hidden = false;
  const desenhar = () => $('#lista-casas').replaceChildren(...contas.casas().map((c) => {
    const atual = c.usuario.id === usuario.id;
    return h('div', { class: 'linha' }, h('span', { class: 'emoji', 'aria-hidden': 'true' }, '🏠'),
      h('div', { class: 'info' }, h('strong', {}, contas.rotulo(c)), h('small', { class: 'meta' }, h('span', {}, atual ? 'Você está aqui' : 'Casa guardada neste aparelho'))),
      !atual && h('button', { class: 'pequeno', onclick: () => { sessao.trocarPara(c.usuario.id); location.href = inicio('crianca'); } }, 'Ir para esta casa'),
      !atual && h('button', { class: 'pequeno', onclick: () => { contas.remover(c.usuario.id); desenhar(); toast('Casa esquecida neste aparelho.'); } }, 'Esquecer'));
  }));
  desenhar();
}

// --- Só o responsável: nome da família, PIN, avisos do navegador e apagar tudo
if (responsavel) {
  const form = $('#f-familia');
  $('#familia').hidden = false;
  form.nome.value = familia.nome;
  enviar(form, async () => {
    ({ familia } = await api.familia.renomear(form.nome.value));
    sessao.salvar({ ...sessao.dados, familia });
    toast('Nome da família salvo.');
  });

  const formPin = $('#f-pin');
  $('#pin').hidden = false;
  $('#rotulo-pin-atual').hidden = !usuario.temPin;
  formPin.atual.required = usuario.temPin;
  $('#remover-pin').hidden = !usuario.temPin;
  const lembrarPin = (temPin) => sessao.salvar({ ...sessao.dados, usuario: { ...usuario, temPin } });
  enviar(formPin, async () => {
    await api.auth.pin.definir(formPin.pin.value, formPin.atual.value || undefined);
    lembrarPin(true);
    toast('PIN salvo. Na próxima vez, ele tranca a área dos pais depois de 15 minutos parado.');
    setTimeout(() => location.reload(), 1200); // o botão 🔒 aparece no topo
  });
  $('#remover-pin').addEventListener('click', (e) => acao(e.currentTarget, async () => {
    if (!formPin.atual.value) throw new Error('Digite o PIN atual para remover.');
    await api.auth.pin.remover(formPin.atual.value);
    lembrarPin(false);
    toast('PIN removido.');
    setTimeout(() => location.reload(), 1000);
  }));

  if (window.Notification) {
    $('#aviso-navegador').hidden = false;
    const estado = () => { $('#estado-avisos').textContent = { granted: 'Ativados neste aparelho.', denied: 'Bloqueados no navegador.', default: 'Desativados.' }[Notification.permission]; };
    estado();
    $('#ativar-avisos').addEventListener('click', async () => { await pedirAvisos(); estado(); });
  }

  if (usuario.email) {
    $('#recuperacao').hidden = false;
    const formCodigo = $('#f-codigo');
    enviar(formCodigo, async () => {
      const { codigoRecuperacao } = await api.auth.novoCodigo(formCodigo.senha.value);
      formCodigo.reset();
      $('#codigo-novo').replaceChildren(caixaCodigo(codigoRecuperacao, usuario.email));
      toast('Código novo gerado. O anterior não vale mais.');
    });

    $('#risco').hidden = false;
    const formApagar = $('#f-apagar');
    enviar(formApagar, async () => {
      if (!confirm('Apagar a família e TODOS os dados? Isso não tem volta.')) return;
      await api.familia.apagar(formApagar.senha.value);
      sessao.limpar();
      location.href = ir('login');
    });
  }
}

// --- Senha (quem entra por link não tem)
const formSenha = $('#f-senha');
formSenha.hidden = !usuario.email;
$('#sem-senha').hidden = Boolean(usuario.email);
enviar(formSenha, async () => {
  if (formSenha.nova.value !== formSenha.confirma.value) throw new Error('As duas senhas novas não são iguais.');
  await api.auth.senha(formSenha.atual.value, formSenha.nova.value);
  formSenha.reset();
  toast('Senha alterada. As outras sessões foram encerradas.');
});
