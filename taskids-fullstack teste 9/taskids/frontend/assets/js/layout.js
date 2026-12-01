/** Monta a barra do topo conforme o perfil (responsável ou criança) e protege a página. */
import { h, $, primeiroNome, avatar, raposa, comemorar, toast } from './ui.js';
import { sessao, contas, ir, inicio } from './base.js';
import { api, destravar } from './api.js';
import { somLigado, alternarSom, tocar } from './som.js';

// [id, rótulo, caminho]: sem caminho, a página fica em pages/<papel>/<id>. A conversa é uma página só, para todos.
const MENUS = {
  responsavel: [['painel', 'Painel'], ['tarefas', 'Tarefas'], ['aprovacao', 'Aprovações'], ['recompensas', 'Recompensas'], ['familia', 'Família'], ['conversa', '💬 Conversa', 'conversa']],
  crianca: [['tarefas', '🎯 Missões'], ['recompensas', '🛍️ Loja'], ['progresso', '🏆 Conquistas'], ['conversa', '💬 Conversa', 'conversa']],
};

export const chip = (u) => [avatar(u), primeiroNome(u.nome)];

async function sair() {
  await api.auth.logout().catch(() => {});
  sessao.limpar();
  location.href = sessao.destinoDepoisDeSair(); // criança com duas casas continua na outra
}

const bloquear = async () => {
  await api.auth.pin.bloquear().catch(() => {});
  location.reload(); // a primeira chamada da página pede o PIN
};

const botaoSom = () => h('button', {
  class: 'texto som', id: 'som', title: 'Ligar ou desligar os sons', 'aria-label': 'Ligar ou desligar os sons',
  onclick: (e) => { e.currentTarget.textContent = alternarSom() ? '🔊' : '🔇'; },
}, somLigado() ? '🔊' : '🔇');

/** Criança com mais de uma casa (pais separados): troca de família sem digitar nada. */
function seletorDeCasa() {
  const casas = contas.casas();
  if (casas.length < 2) return null;
  return h('select', {
    class: 'casa', 'aria-label': 'Trocar de casa',
    onchange: (e) => { sessao.trocarPara(Number(e.target.value)); location.href = inicio('crianca'); },
  }, casas.map((c) => h('option', { value: c.usuario.id, selected: c.usuario.id === sessao.usuario.id }, `🏠 ${contas.rotulo(c)}`)));
}

const topo = (u, ativo) => h('header', { class: 'topo' },
  h('a', { class: 'marca', href: inicio(u.papel) }, raposa('logo', 'logo.png'), 'TasKids'),
  h('nav', {}, MENUS[u.papel].map(([id, rotulo, caminho]) =>
    h('a', { id: `nav-${id}`, href: ir(caminho ?? `${u.papel}/${id}`), 'aria-current': id === ativo && 'page' }, rotulo))),
  h('div', { class: 'conta' },
    u.papel === 'crianca' && seletorDeCasa(),
    u.papel === 'crianca' && h('span', { class: 'pts', id: 'saldo' }),
    u.papel === 'crianca' && botaoSom(),
    h('a', { class: 'perfil', href: ir('perfil'), 'aria-current': ativo === 'perfil' && 'page' }, chip(u)),
    u.temPin && h('button', { class: 'texto', title: 'Trancar a área dos pais agora', onclick: bloquear }, '🔒'),
    h('button', { class: 'texto', onclick: sair }, 'Sair')));

// --- Avisos ao vivo: o site confere de tempos em tempos e avisa quando algo novo chega, sem precisar recarregar.
let anterior = null; // o que a última conferência viu
let paginaAtiva = '';
const FILA = 'taskids:atualizar'; // as telas escutam este evento para recarregar sua lista

function avisar(texto, som = 'aviso') {
  toast(texto);
  tocar(som);
  if (document.hidden && window.Notification?.permission === 'granted') new Notification('TasKids', { body: texto, icon: new URL('../img/icone-apple.png', import.meta.url).href });
}

/** Número do nível (1 a 6) vira um atributo do body: o CSS dá acessórios à raposa. */
const aplicarNivel = (n) => { document.body.dataset.nivel = Math.min(n, 6); };

/** Atualiza o saldo (criança) ou o selo de pendências (responsável) e avisa de novidades. Chame depois de ações que mudam isso. */
export async function atualizarTopo() {
  const r = await api.resumo().catch(() => null);
  if (!r) return;
  if (r.travado) await destravar(); // PIN vencido ou área bloqueada: pede na hora, em qualquer página dos pais
  const crianca = sessao.usuario.papel === 'crianca';
  const agora = crianca
    ? { abertas: r.missoesAbertas, saldo: r.saldo, avisos: r.avisosNovos, chat: r.chatNovas }
    : { tarefas: r.tarefasAguardando, resgates: r.resgatesSolicitados, chat: r.chatNovas };

  // Selo de mensagens novas na Conversa (na própria página da conversa ela já está aberta).
  $('#nav-conversa .selo')?.remove();
  if (r.chatNovas && paginaAtiva !== 'conversa') $('#nav-conversa')?.append(h('span', { class: 'selo', title: `${r.chatNovas} mensagens novas` }, r.chatNovas));
  if (anterior && r.chatNovas > anterior.chat && paginaAtiva !== 'conversa') avisar('Mensagem nova na conversa da família 💬');

  if (crianca) {
    $('#saldo').textContent = `🪙 ${r.saldo}`;
    localStorage.setItem(`taskids.nivel.${sessao.usuario.id}`, r.nivel);
    aplicarNivel(r.nivel);
    // As moedas chegam quando o responsável aprova, em outro aparelho: comemora quando o saldo sobe.
    const chave = `taskids.saldo.${sessao.usuario.id}`;
    const antes = Number(localStorage.getItem(chave) ?? r.saldo);
    localStorage.setItem(chave, r.saldo);
    if (r.saldo > antes) { comemorar(); toast(`Chegaram ${r.saldo - antes} moedas! 🎉`); }
    else if (anterior && r.avisosNovos > anterior.avisos) avisar('Tem um recado novo para você! 📢');
    else if (anterior && r.missoesAbertas > anterior.abertas) avisar('Tem missão nova para você! 🎯');
  } else {
    const total = r.tarefasAguardando + r.resgatesSolicitados;
    $('#nav-aprovacao .selo')?.remove();
    if (total) $('#nav-aprovacao').append(h('span', { class: 'selo', title: `${total} pendências` }, total));
    if (anterior && r.tarefasAguardando > anterior.tarefas) avisar('Tem tarefa nova para aprovar ✅');
    else if (anterior && r.resgatesSolicitados > anterior.resgates) avisar('Pediram um prêmio da loja 🎁');
  }

  const mudou = anterior && JSON.stringify(anterior) !== JSON.stringify(agora);
  anterior = agora;
  if (mudou) document.dispatchEvent(new CustomEvent(FILA));
}

/**
 * Chame no início de cada página interna. Sem sessão, vai para o login; com perfil diferente
 * do esperado (papel), vai para a página certa. Sem papel, qualquer pessoa logada entra.
 */
export async function iniciarPagina({ papel, ativo, titulo, subtitulo }) {
  const dados = sessao.dados;
  const destino = !dados?.token ? ir('login') : papel && dados.usuario.papel !== papel ? inicio(dados.usuario.papel) : null;
  if (destino) {
    location.replace(destino);
    return new Promise(() => {}); // a tela segue escondida e o script não continua enquanto redireciona
  }
  const { usuario, familia } = dados;
  paginaAtiva = ativo;
  document.body.classList.add(usuario.papel);
  if (usuario.papel === 'crianca') aplicarNivel(Number(localStorage.getItem(`taskids.nivel.${usuario.id}`) ?? 1)); // já na primeira imagem, sem esperar a rede
  document.body.prepend(topo(usuario, ativo));
  $('#pagina').hidden = false; // até aqui nada da tela aparece para quem não tem permissão
  $('#pagina').prepend(h('header', { class: 'cabecalho' },
    h('h1', {}, typeof titulo === 'function' ? titulo(usuario) : titulo), subtitulo && h('p', { class: 'suave' }, subtitulo)));
  atualizarTopo();
  setInterval(atualizarTopo, 20_000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) atualizarTopo(); });
  return { usuario, familia };
}

/** Pede permissão para avisos do navegador (funcionam com o site aberto, mesmo em outra aba). */
export const pedirAvisos = () => window.Notification?.requestPermission();
