/** Endereço da API, endereços das páginas e sessão guardada no navegador. */
// Em produção o site é entregue pela própria API (mesma origem); em desenvolvimento o Vite repassa /api para a porta 3000.
export const API_URL = window.TASKIDS_API_URL ?? `${location.origin}/api`;
export const API_VERSAO = 9; // precisa bater com VERSAO_API em backend/src/app.js

export const ir = (caminho) => `/pages/${caminho}`;
export const inicio = (papel) => ir(papel === 'responsavel' ? 'responsavel/painel' : 'crianca/tarefas');

/**
 * O back-end monta o link com o endereço público configurado (FRONTEND_URL). Aqui ele é refeito com o endereço
 * de onde o site está aberto de verdade, então funciona em qualquer endereço.
 */
export const linkDeAcesso = (link) => `${location.origin}${ir('acesso')}?token=${new URL(link).searchParams.get('token')}`;
export const linkDeConvite = (link) => `${location.origin}${ir('convite')}?token=${new URL(link).searchParams.get('token')}`;

/** Pede ao navegador (Chrome, Edge) para oferecer salvar a senha: o login não recarrega a página, então ele não percebe sozinho. */
export const lembrarSenha = (email, senha) => window.PasswordCredential
  ? navigator.credentials.store(new PasswordCredential({ id: email, password: senha, name: email })).catch(() => {})
  : Promise.resolve();

const CHAVE = 'taskids.sessao';
const CHAVE_CONTAS = 'taskids.contas';

/**
 * Contas de criança guardadas neste aparelho. Uma criança com pais separados tem uma conta em cada família
 * (cada "casa" com as próprias tarefas e moedas) e troca de casa pelo botão do topo sem digitar nada.
 */
export const contas = {
  listar() {
    try { return JSON.parse(localStorage.getItem(CHAVE_CONTAS) ?? '[]'); } catch { return []; }
  },
  guardar(lista) { localStorage.setItem(CHAVE_CONTAS, JSON.stringify(lista)); },
  adicionar(conta) { this.guardar([...this.listar().filter((c) => c.usuario.id !== conta.usuario.id), conta]); },
  remover(usuarioId) { this.guardar(this.listar().filter((c) => c.usuario.id !== usuarioId)); },
  casas() { return this.listar().filter((c) => c.usuario.papel === 'crianca'); },
  /** Nome da casa para mostrar. Se duas famílias têm o mesmo nome, ganham (1) e (2) para a criança não confundir. */
  rotulo(conta) {
    const iguais = this.casas().filter((c) => c.familia.nome === conta.familia.nome);
    return iguais.length > 1 ? `${conta.familia.nome} (${iguais.findIndex((c) => c.usuario.id === conta.usuario.id) + 1})` : conta.familia.nome;
  },
};

// Cada aba guarda a própria sessão (sessionStorage): entrar como criança numa aba não muda o perfil de outra aba.
// O localStorage só lembra o último login, para abas novas e para quando o navegador é reaberto.
let cacheTexto;
let cacheDados = null;
const assinantes = new Set();
const avisarMudanca = () => assinantes.forEach((fn) => fn());

export const sessao = {
  get dados() {
    try {
      const texto = sessionStorage.getItem(CHAVE) ?? localStorage.getItem(CHAVE);
      if (texto) sessionStorage.setItem(CHAVE, texto);
      if (texto !== cacheTexto) { cacheTexto = texto; cacheDados = texto ? JSON.parse(texto) : null; }
      return cacheDados;
    } catch { return null; }
  },
  get token() { return this.dados?.token ?? null; },
  get usuario() { return this.dados?.usuario ?? null; },
  salvar({ token, usuario, familia }) {
    const texto = JSON.stringify({ token, usuario, familia });
    sessionStorage.setItem(CHAVE, texto);
    localStorage.setItem(CHAVE, texto);
    if (usuario.papel === 'crianca') contas.adicionar({ token, usuario, familia });
    avisarMudanca();
  },
  /** Passa para outra casa guardada. */
  trocarPara(usuarioId) {
    const conta = contas.listar().find((c) => c.usuario.id === usuarioId);
    if (conta) this.salvar(conta);
    return Boolean(conta);
  },
  limpar() {
    const atual = this.usuario;
    sessionStorage.removeItem(CHAVE);
    localStorage.removeItem(CHAVE);
    if (atual) contas.remover(atual.id);
    avisarMudanca();
  },
  /** Depois de sair de uma conta: vai para a outra casa da criança, se existir, senão para o login. */
  destinoDepoisDeSair() {
    const resto = contas.casas()[0];
    return resto && this.trocarPara(resto.usuario.id) ? inicio('crianca') : ir('login');
  },
  assinar(fn) { assinantes.add(fn); return () => assinantes.delete(fn); },
};
