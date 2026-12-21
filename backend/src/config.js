import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { criarEnviador } from './email.js';
import { criarConsultaIA } from './ia.js';

const env = process.env;
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Valor inválido numa variável de ambiente derruba a subida com uma mensagem clara (veja server.js).
// Antes, um "abc" virava NaN em silêncio: LOGIN_MAX_FALHAS=abc desligava o bloqueio de login sem aviso.
const invalida = (nome, bruto, esperado) => Object.assign(
  new Error(`Configuração inválida: ${nome}="${bruto}". ${esperado}\nCorrija em backend/.env (ou nas variáveis do servidor) e rode de novo.`),
  { configInvalida: true },
);
const vazia = (bruto) => bruto === undefined || bruto.trim() === '';

/** Número inteiro entre min e max. Variável ausente ou em branco usa o padrão. */
function inteiro(nome, padrao, min, max = Number.MAX_SAFE_INTEGER) {
  const bruto = env[nome];
  if (vazia(bruto)) return padrao;
  const n = Number(bruto);
  if (!Number.isInteger(n) || n < min || n > max) throw invalida(nome, bruto, max === Number.MAX_SAFE_INTEGER ? `Use um número inteiro maior ou igual a ${min}.` : `Use um número inteiro entre ${min} e ${max}.`);
  return n;
}

/** Endereço http(s) completo, sem a barra final. */
function endereco(nome, padrao) {
  const bruto = vazia(env[nome]) ? padrao : env[nome].trim();
  try {
    if (!/^https?:$/.test(new URL(bruto).protocol)) throw new Error();
  } catch {
    throw invalida(nome, bruto, 'Use um endereço completo, como https://meusite.com.br.');
  }
  return bruto.replace(/\/$/, '');
}

const emailConfig = {
  emailChave: env.BREVO_API_KEY,
  emailRemetente: env.EMAIL_REMETENTE,
  emailNome: env.EMAIL_NOME ?? 'TasKids',
};

// Cópia de segurança do banco no GitHub, só para hospedagem sem disco persistente (veja backup.js). Em branco = desligado.
const backupConfig = {
  token: env.BACKUP_GITHUB_TOKEN,
  repo: env.BACKUP_GITHUB_REPO,
  senha: env.BACKUP_SENHA,
  intervaloMin: inteiro('BACKUP_INTERVALO_MIN', 5, 1, 1440),
  api: env.BACKUP_GITHUB_API ?? 'https://api.github.com',
};

export const config = {
  backup: backupConfig,
  porta: inteiro('PORT', 3000, 0, 65535),
  openaiApiKey: env.OPENAI_API_KEY ?? '',
  openaiModelo: env.OPENAI_MODEL ?? 'gpt-4.1-mini',
  // Função que consulta a IA (OpenAI). Os testes trocam por uma de mentira. Sem chave, o assistente responde no modo simples.
  consultarIA: criarConsultaIA({ chave: env.OPENAI_API_KEY ?? '', modelo: env.OPENAI_MODEL ?? 'gpt-4.1-mini' }),
  bancoCaminho: env.DB_PATH ?? path.join(raiz, 'data', 'taskids.db'),
  frontendUrl: endereco('FRONTEND_URL', 'http://localhost:5500'),
  corsOrigens: (env.CORS_ORIGINS ?? 'http://localhost:5500,http://127.0.0.1:5500').split(',').map((s) => s.trim()),
  // Quantos proxies seus ficam na frente do servidor (Render define RENDER: 1). O IP do visitante é o N-ésimo de trás para frente em X-Forwarded-For
  // (o começo da lista o cliente pode forjar). TRUST_PROXY=0 ignora o cabeçalho; 2 se houver dois proxies em cadeia.
  confiarProxy: inteiro('TRUST_PROXY', env.RENDER ? 1 : 0, 0, 10),
  // Uma linha JSON por requisição da API (rota, status, tempo, quem). LOG_REQUISICOES=0 desliga. Nunca registra corpo, e-mail, token nem query string.
  logRequisicoes: env.LOG_REQUISICOES !== '0',
  sessaoDias: inteiro('SESSAO_DIAS', 30, 1, 3650),
  // O link de acesso das crianças vence depois de tantos dias SEM uso; cada uso renova. Quem perdeu o link pede outro ao responsável.
  acessoDias: inteiro('ACESSO_DIAS', 90, 1, 3650),
  // Teto diário de chamadas à OpenAI (por família e do servidor inteiro). Passou do teto, o assistente responde no modo simples até o dia seguinte. 0 = sem teto.
  iaMaxDiaFamilia: inteiro('IA_MAX_DIA_FAMILIA', 150, 0, 1_000_000),
  iaMaxDiaGeral: inteiro('IA_MAX_DIA_GERAL', 1500, 0, 1_000_000),
  // Chave de quem administra o servidor: libera /api/saude/diagnostico. Em branco (ou com menos de 16 caracteres) o diagnóstico fica desligado.
  adminToken: env.ADMIN_TOKEN ?? '',
  fusoMinutos: inteiro('FUSO_MINUTOS', -180, -720, 840),
  ...emailConfig,
  emailReal: Boolean(emailConfig.emailChave && emailConfig.emailRemetente),
  // Função que envia e-mail. Os testes trocam por uma que guarda a mensagem.
  enviarEmail: criarEnviador(emailConfig),
  emailMaxHoraIp: inteiro('EMAIL_MAX_HORA_IP', 10, 1), // pedidos de código por hora vindos do mesmo IP (cadastro e recuperação)
  emailMaxHora: inteiro('EMAIL_MAX_HORA', 100, 1), // limite geral de e-mails por hora (a Brevo grátis dá 300 por dia)
  loginMaxFalhas: inteiro('LOGIN_MAX_FALHAS', 10, 1),
  // A API também entrega o site (pasta frontend/dist, gerada por npm run build), então dá para publicar tudo num único serviço. SERVIR_SITE=0 desliga.
  servirSite: env.SERVIR_SITE !== '0',
  siteDir: path.resolve(raiz, '..', 'frontend', 'dist'),
  // Modo demonstração (DEMO=1): painel no login para entrar nas contas de exemplo e reiniciar os dados. Nunca em produção.
  demo: env.DEMO === '1',
};
