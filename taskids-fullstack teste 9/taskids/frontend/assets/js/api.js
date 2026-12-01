/** Único ponto de contato com o back-end. */
import { API_URL, API_VERSAO, sessao, ir, raiz } from './base.js';
import { faixa } from './ui.js';
import { pedirPin } from './pin.js';

const PUBLICAS = ['/auth/login', '/auth/cadastro', '/auth/acesso', '/auth/recuperar', '/demo/reiniciar'];

async function requisitar(metodo, caminho, corpo, jaPediuPin = false) {
  const token = PUBLICAS.includes(caminho) ? null : sessao.token;
  let resposta;
  try {
    resposta = await fetch(API_URL + caminho, {
      method: metodo,
      headers: { ...(corpo && { 'Content-Type': 'application/json' }), ...(token && { Authorization: `Bearer ${token}` }) },
      body: corpo && JSON.stringify(corpo),
    });
  } catch {
    throw new Error('Não consegui falar com o servidor. Confira se o back-end está ligado.');
  }
  const dados = await resposta.json().catch(() => null);
  if (resposta.status === 401 && token) { // sessão vencida
    sessao.limpar();
    location.href = sessao.destinoDepoisDeSair();
  }
  if (resposta.status === 423 && !jaPediuPin) { // área dos pais travada: pede o PIN e tenta de novo
    await destravar();
    return requisitar(metodo, caminho, corpo, true);
  }
  if (!resposta.ok) throw new Error(dados?.erro ?? 'Algo deu errado. Tente de novo.');
  return dados;
}

/** Abre a janela do PIN (uma só, mesmo que vários pedidos travem juntos). */
export const destravar = () => pedirPin((pin) => requisitar('POST', '/auth/pin/validar', { pin }, true), () => { sessao.limpar(); location.href = sessao.destinoDepoisDeSair(); });

const get = (c) => requisitar('GET', c);
const post = (c, d) => requisitar('POST', c, d);
const patch = (c, d) => requisitar('PATCH', c, d);
const apagar = (c, d) => requisitar('DELETE', c, d);
const qs = (filtros = {}) => {
  const texto = new URLSearchParams(Object.entries(filtros).filter(([, v]) => v != null && v !== '')).toString();
  return texto && `?${texto}`;
};

export const api = {
  auth: {
    cadastro: (dados) => post('/auth/cadastro', dados),
    login: (email, senha) => post('/auth/login', { email, senha }),
    acesso: (token) => post('/auth/acesso', { token }),
    logout: () => post('/auth/logout'),
    perfil: (dados) => patch('/auth/me', dados),
    senha: (atual, nova) => post('/auth/senha', { atual, nova }),
    recuperar: (email, codigo, nova) => post('/auth/recuperar', { email, codigo, nova }),
    novoCodigo: (senha) => post('/auth/recuperacao/novo', { senha }),
    pin: {
      definir: (pin, atual) => post('/auth/pin', { pin, atual }),
      remover: (pin) => post('/auth/pin/remover', { pin }),
      bloquear: () => post('/auth/pin/bloquear'),
    },
  },
  chat: {
    listar: (depois) => get(`/chat${qs({ depois })}`),
    enviar: (texto) => post('/chat', { texto }),
    lido: () => post('/chat/lido'),
    apagar: (id) => apagar(`/chat/${id}`),
    config: (criancasEscrevem) => patch('/chat/config', { criancasEscrevem }),
  },
  avisos: {
    listar: () => get('/avisos'),
    enviar: (texto, criancaId) => post('/avisos', { texto, criancaId: criancaId ?? null }),
    lido: (id) => post(`/avisos/${id}/lido`),
  },
  extrato: (criancaId) => get(`/extrato${qs({ criancaId })}`),
  meta: (recompensaId) => patch('/meta', { recompensaId }),
  demo: { reiniciar: () => post('/demo/reiniciar') },
  resumo: () => get('/resumo'),
  painel: () => get('/painel'),
  progresso: () => get('/progresso'),
  familia: {
    obter: () => get('/familia'),
    renomear: (nome) => patch('/familia', { nome }),
    adicionarMembro: (dados) => post('/familia/membros', dados),
    removerMembro: (id) => apagar(`/familia/membros/${id}`),
    novoLink: (id) => post(`/familia/membros/${id}/link`),
    ajustar: (id, pontos, motivo) => post(`/familia/membros/${id}/ajuste`, { pontos, motivo }),
    apagar: (senha) => apagar('/familia', { senha }),
  },
  tarefas: {
    listar: (filtros) => get(`/tarefas${qs(filtros)}`),
    criar: (dados) => post('/tarefas', dados),
    excluir: (id) => apagar(`/tarefas/${id}`),
    concluir: (id, prova) => post(`/tarefas/${id}/concluir`, prova ? { prova } : undefined),
    prova: (id) => get(`/tarefas/${id}/prova`),
    aprovar: (id) => post(`/tarefas/${id}/aprovar`),
    negar: (id, nota) => post(`/tarefas/${id}/negar`, { nota }),
  },
  grupos: {
    criar: (dados) => post('/grupos', dados),
    modelos: () => get('/grupos/modelos'),
    excluir: (id) => apagar(`/grupos/${id}`),
    aprovar: (id) => post(`/grupos/${id}/aprovar`),
  },
  repeticoes: {
    listar: () => get('/repeticoes'),
    criar: (dados) => post('/repeticoes', dados),
    excluir: (id) => apagar(`/repeticoes/${id}`),
  },
  recompensas: {
    listar: () => get('/recompensas'),
    criar: (dados) => post('/recompensas', dados),
    atualizar: (id, dados) => patch(`/recompensas/${id}`, dados),
    remover: (id) => apagar(`/recompensas/${id}`),
    resgatar: (id) => post(`/recompensas/${id}/resgatar`),
  },
  resgates: {
    listar: (filtros) => get(`/resgates${qs(filtros)}`),
    entregar: (id) => post(`/resgates/${id}/entregar`),
  },
};

// Toda tela importa este arquivo, então a checagem roda em todas: back-end desligado ou de uma versão antiga.
export const saude = fetch(`${API_URL}/saude`).then((r) => r.json()).catch(() => null);
saude.then((saude) => {
  if (!saude) faixa('O back-end não respondeu. Confira se ele está rodando (npm run dev) e se há alguma mensagem de erro no terminal.');
  else if (saude.versao !== API_VERSAO) faixa('Está rodando um back-end de versão antiga. Feche o terminal antigo e rode npm run dev de novo.');
});

// Deixa o site instalável no celular e abrindo mais rápido. A API nunca passa pelo cache (ver sw.js).
if ('serviceWorker' in navigator) navigator.serviceWorker.register(new URL('sw.js', raiz)).catch(() => {});
