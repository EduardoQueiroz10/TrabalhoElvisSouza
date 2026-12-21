/** Único ponto de contato com o back-end. */
import { API_URL, API_VERSAO, sessao } from './base.js';
import { faixa, pedirPin } from './bus.js';

const PUBLICAS = ['/auth/convite/ver', '/auth/convite/aceitar', '/auth/login', '/auth/cadastro', '/auth/cadastro/confirmar', '/auth/acesso', '/auth/recuperar', '/auth/recuperar/pedir', '/demo/reiniciar'];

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

/**
 * Abre um fluxo de eventos do servidor (SSE) e chama `aoReceber(dados)` a cada evento. Só termina quando o servidor fecha ou o `sinal` aborta.
 * O EventSource do navegador não envia o cabeçalho Authorization, por isso o fluxo é lido com fetch.
 */
async function abrirFluxo(caminho, aoReceber, sinal, jaPediuPin = false) {
  let resposta;
  try {
    resposta = await fetch(API_URL + caminho, { headers: { Authorization: `Bearer ${sessao.token}`, Accept: 'text/event-stream' }, signal: sinal });
  } catch (e) {
    if (e.name === 'AbortError') return;
    throw new Error('Não consegui falar com o servidor. Confira se o back-end está ligado.');
  }
  if (resposta.status === 401) { sessao.limpar(); location.href = sessao.destinoDepoisDeSair(); return; }
  if (resposta.status === 423 && !jaPediuPin) { await destravar(); return abrirFluxo(caminho, aoReceber, sinal, true); }
  if (!resposta.ok || !resposta.body) throw new Error((await resposta.json().catch(() => null))?.erro ?? 'Não consegui abrir a atualização ao vivo.');
  const leitor = resposta.body.getReader();
  const decodificador = new TextDecoder();
  let resto = '';
  try {
    for (;;) {
      const { value, done } = await leitor.read();
      if (done) return;
      resto += decodificador.decode(value, { stream: true });
      for (let i = resto.indexOf('\n\n'); i >= 0; i = resto.indexOf('\n\n')) {
        const bloco = resto.slice(0, i);
        resto = resto.slice(i + 2);
        const dados = bloco.split('\n').filter((l) => l.startsWith('data: ')).map((l) => l.slice(6)).join('\n');
        if (dados) aoReceber(JSON.parse(dados));
      }
    }
  } catch (e) {
    if (e.name !== 'AbortError') throw e;
  }
}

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
    cadastro: (dados) => post('/auth/cadastro', dados), // manda o código por e-mail
    confirmarCadastro: (email, codigo) => post('/auth/cadastro/confirmar', { email, codigo }),
    login: (email, senha) => post('/auth/login', { email, senha }),
    acesso: (token) => post('/auth/acesso', { token }),
    logout: () => post('/auth/logout'),
    perfil: (dados) => patch('/auth/me', dados),
    senha: (atual, nova) => post('/auth/senha', { atual, nova }),
    pedirRecuperacao: (email) => post('/auth/recuperar/pedir', { email }),
    verConvite: (token) => post('/auth/convite/ver', { token }),
    aceitarConvite: (token, nome, senha) => post('/auth/convite/aceitar', { token, nome, senha, aceitePrivacidade: true }), // a tela só deixa chamar com o aceite marcado
    recuperar: (email, codigo, nova) => post('/auth/recuperar', { email, codigo, nova }),
    novoCodigo: (senha) => post('/auth/recuperacao/novo', { senha }),
    pin: {
      definir: (pin, atual) => post('/auth/pin', { pin, atual }),
      remover: (pin) => post('/auth/pin/remover', { pin }),
      bloquear: () => post('/auth/pin/bloquear'),
    },
  },
  consentimentos: {
    ver: () => get('/consentimentos'),
    definir: (finalidade, concedido) => post(`/consentimentos/${finalidade}`, { concedido, ciente: concedido }),
  },
  ia: { conversar: (mensagem, historico = []) => post('/ia/chat', { mensagem, historico }) },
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
  tempoUso: {
    registrar: (inicio, fim) => post('/tempo-uso/registrar', { inicio, fim }),
    relatorio: (dias = 7) => get(`/tempo-uso${qs({ dias })}`),
    registrarIos: (dados) => post('/tempo-uso/ios-manual', dados),
  },
  localizacao: {
    listar: () => get('/localizacao'),
    iniciar: () => post('/localizacao/iniciar'),
    ponto: (dados) => post('/localizacao/ponto', dados),
    parar: (sessaoId) => post('/localizacao/parar', { sessao: sessaoId }),
    encerrar: (id) => post(`/localizacao/encerrar/${id}`),
    aoVivo: (aoReceber, sinal) => abrirFluxo('/localizacao/ao-vivo', aoReceber, sinal),
  },
  familia: {
    obter: () => get('/familia'),
    renomear: (nome) => patch('/familia', { nome }),
    adicionarMembro: (dados) => post('/familia/membros', dados),
    removerMembro: (id) => apagar(`/familia/membros/${id}`),
    novoLink: (id) => post(`/familia/membros/${id}/link`),
    convidar: (email) => post('/familia/convites', { email }),
    convites: () => get('/familia/convites'),
    cancelarConvite: (id) => apagar(`/familia/convites/${id}`),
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

/** Confere se o back-end está de pé e na versão certa (chamada uma vez, ao abrir o site). Devolve a resposta de /saude. */
export async function verificarBackend() {
  const saude = await fetch(`${API_URL}/saude`).then((r) => r.json()).catch(() => null);
  if (!saude) faixa('O back-end não respondeu. Confira se ele está rodando (npm run dev) e se há alguma mensagem de erro no terminal.');
  else if (saude.versao !== API_VERSAO) faixa('Está rodando um back-end de versão antiga. Feche o terminal antigo e rode npm run dev de novo.');
  return saude;
}

/** Só pergunta ao back-end se ele está no modo demonstração (sem avisos de erro). */
export const saudeSemAviso = () => fetch(`${API_URL}/saude`).then((r) => r.json()).catch(() => null);
