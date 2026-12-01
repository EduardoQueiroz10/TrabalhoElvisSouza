/** Utilitários de tela. h() monta elementos sem innerHTML, então um nome digitado nunca vira HTML. */
import { tocar } from './som.js';
import { botaoOuvir } from './voz.js';
import { raposaDoNivel } from './raposa-niveis.js';

export function h(tag, atributos, ...filhos) {
  const el = document.createElement(tag);
  for (const [chave, valor] of Object.entries(atributos ?? {})) {
    if (valor === false || valor == null) continue;
    if (typeof valor === 'function') el.addEventListener(chave.slice(2), valor);
    else el.setAttribute(chave, valor === true ? '' : valor);
  }
  for (const filho of filhos.flat(Infinity)) if (filho != null && filho !== false) el.append(filho);
  return el;
}
export const $ = (seletor, raiz = document) => raiz.querySelector(seletor);
export const primeiroNome = (nome) => nome.trim().split(/\s+/)[0];
export const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

export function toast(mensagem, tipo = 'ok') {
  const area = $('#avisos') ?? document.body.appendChild(h('div', { id: 'avisos', 'aria-live': 'polite' }));
  const aviso = area.appendChild(h('p', { class: `aviso ${tipo}`, role: tipo === 'erro' ? 'alert' : 'status' }, mensagem));
  setTimeout(() => aviso.remove(), 4500);
}

/** Roda a ação de um botão: bloqueia clique duplo e mostra o erro da API num aviso. */
/** Aviso fixo no topo da página (diferente do toast, não some sozinho). */
export const faixa = (mensagem) => document.body.prepend(h('p', { class: 'faixa', role: 'alert' }, mensagem));

export async function acao(botao, fn) {
  botao.disabled = true;
  try {
    return await fn();
  } catch (erro) {
    toast(erro.message, 'erro');
  } finally {
    botao.disabled = false;
  }
}

export const enviar = (form, fn) => form.addEventListener('submit', (e) => {
  e.preventDefault();
  acao($('button:not([type=button])', form), fn);
});

export function dataLocal(dias = 0) {
  const d = new Date();
  d.setDate(d.getDate() + dias);
  return d.toLocaleDateString('sv-SE'); // AAAA-MM-DD no fuso do navegador
}

export function quando(iso) {
  const d = new Date(iso);
  const atras = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / 86_400_000);
  const dia = ['Hoje', 'Ontem'][atras] ?? d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  return `${dia}, ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
}

export function prazo(p) {
  if (!p) return 'Sem prazo';
  const curto = `${p.slice(8)}/${p.slice(5, 7)}`;
  if (p === dataLocal()) return 'Para hoje';
  if (p === dataLocal(1)) return 'Para amanhã';
  return p < dataLocal() ? `Atrasada desde ${curto}` : `Até ${curto}`;
}

export const pontos = (n) => (n > 0 ? `+${n}` : String(n));

export function preencher(el, itens, textoVazio) {
  el.replaceChildren(...(itens.length ? itens : [h('p', { class: 'vazio' }, textoVazio)]));
}

/** Lista dividida em blocos. definicoes: [título, filtro, limite?]. */
export function grupos(el, itens, definicoes, linha, textoVazio) {
  preencher(el, definicoes.flatMap(([titulo, filtro, limite]) => {
    const lista = itens.filter(filtro).slice(0, limite);
    return lista.length ? [h('h3', {}, titulo), h('div', { class: 'lista' }, lista.map(linha))] : [];
  }), textoVazio);
}

export const info = (titulo, ...metas) =>
  h('div', { class: 'info' }, h('strong', {}, titulo), h('small', { class: 'meta' }, metas.filter(Boolean).map((m) => h('span', {}, m))));

const STATUS = { pendente: 'A fazer', aguardando: 'Aguardando aprovação', aprovada: 'Concluída', negada: 'Refazer', solicitado: 'Aguardando entrega', entregue: 'Entregue' };
export const chipStatus = (status) => h('span', { class: `chip chip-${status}` }, STATUS[status]);

/** Foto, se tiver; senão o bichinho escolhido; senão a inicial do nome. */
export const avatar = ({ nome, foto, avatar: bicho }) => foto
  ? h('img', { class: 'avatar', src: foto, alt: '' })
  : h('span', { class: `avatar${bicho ? ' bicho' : ''}`, 'aria-hidden': 'true' }, bicho ?? nome.trim()[0].toUpperCase());

/** Recompensa em forma de vale: o prêmio de um lado, o preço e as ações do outro. */
export const vale = (r, ...acoes) => h('div', { class: 'vale' },
  h('div', {}, r.emoji && h('span', { class: 'emoji', 'aria-hidden': 'true' }, r.emoji), h('strong', {}, r.titulo), r.categoria && h('small', {}, r.categoria)),
  h('div', {}, h('span', { class: 'pts' }, `${r.custo} 🪙`), acoes));

export async function copiar(texto) {
  try {
    await navigator.clipboard.writeText(texto);
    toast('Link copiado.');
  } catch {
    prompt('Copie o link:', texto);
  }
}

/** Barras de tarefas concluídas nos últimos 7 dias (HTML e CSS, sem biblioteca). */
export function grafico(el, semana) {
  const max = Math.max(1, ...semana.map((d) => d.tarefas));
  el.replaceChildren(h('div', { class: 'grafico', role: 'img', 'aria-label': 'Tarefas concluídas por dia nos últimos 7 dias' },
    semana.map((d) => h('div', { class: 'dia' },
      h('b', {}, d.tarefas),
      h('span', { class: 'trilho' }, h('span', { class: 'barra', style: `height:${(d.tarefas / max) * 100}%` })),
      h('small', {}, d.rotulo)))));
}

/** Imagem da marca (logo.png no topo, raposa.png no mascote). Se o arquivo não existir, entra o emoji. */
export const raposa = (classe = 'raposa', arquivo = 'raposa.png') => h('img', {
  class: classe, src: new URL(`../img/${arquivo}`, import.meta.url).href, alt: '',
  onerror: (e) => e.target.replaceWith(h('span', { class: classe, 'aria-hidden': 'true' }, '🦊')),
});
/** A raposa falando: dá dicas e comemora com a criança. A imagem muda com o nível (ver raposa-niveis.js). */
export const mascote = (fala) => h('div', { class: 'mascote' }, h('span', { class: 'quadro' }, raposaDoNivel()),
  h('p', { class: 'fala', 'aria-live': 'polite' }, fala, ' ', botaoOuvir(fala)));

/** Chuva de emojis (some sozinha). Quem pede menos movimento no sistema não vê. */
export function comemorar(emojis = ['⭐', '🪙', '🎉', '✨'], som = 'moeda') {
  tocar(som);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const festa = Array.from({ length: 24 }, (_, i) => h('span', {
    class: 'confete', 'aria-hidden': 'true', style: `left:${Math.random() * 100}%;animation-delay:${Math.random() * 0.5}s`,
  }, emojis[i % emojis.length]));
  document.body.append(...festa);
  setTimeout(() => festa.forEach((f) => f.remove()), 2500);
}

/** "Tem certeza?" numa janela amigável, no lugar do confirm() do navegador. Responde true ou false. */
export const confirmar = (titulo, texto) => new Promise((resolve) => {
  const janela = h('dialog', {}, h('form', { method: 'dialog' }, raposa(), h('h2', {}, titulo), h('p', {}, texto),
    h('div', { class: 'acoes' }, h('button', { value: 'nao' }, 'Agora não'), h('button', { class: 'primario', value: 'sim' }, 'Quero!'))));
  janela.addEventListener('close', () => { resolve(janela.returnValue === 'sim'); janela.remove(); });
  document.body.append(janela);
  janela.showModal();
});
