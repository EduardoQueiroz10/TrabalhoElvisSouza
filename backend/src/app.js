import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { criarRouter, enviar, lerJson, HttpError, Resposta, FLUXO, criado, ipDe } from './http.js';
import { semear, limparTudo } from './demo.js';
import { rotasAuth } from './modules/auth.js';
import { rotasFamilia } from './modules/familia.js';
import { rotasConvites } from './modules/convites.js';
import { rotasTarefas } from './modules/tarefas.js';
import { rotasRecompensas } from './modules/recompensas.js';
import { rotasGrupos } from './modules/grupos.js';
import { rotasMensagens } from './modules/mensagens.js';
import { rotasProgresso } from './modules/progresso.js';
import { rotasTempoUso } from './modules/tempo-uso.js';
import { rotasLocalizacao } from './modules/localizacao.js';
import { rotasConsentimentos } from './modules/consentimentos.js';
import { autenticar, limparVencidos } from './seguranca.js';
import { criarRotaChat, rotaSugestoes, chamadasIAHoje } from './assistente.js';

// O site só carrega o que é dele, mais as imagens (tiles) do mapa do OpenStreetMap (telas de localização). Ninguém pode embutir o TasKids em outra página.
const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://tile.openstreetmap.org; media-src 'self' data: blob:; connect-src 'self'; frame-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'";

function cabecalhos(req, res, { corsOrigens, confiarProxy }) {
  const origem = req.headers.origin;
  const todas = corsOrigens.includes('*');
  if (origem && (todas || corsOrigens.includes(origem))) {
    res.setHeader('Access-Control-Allow-Origin', todas ? '*' : origem);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
    res.setHeader('Access-Control-Max-Age', '600');
  }
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Security-Policy', CSP);
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer'); // o link de acesso leva um token no endereço
  res.setHeader('Permissions-Policy', 'camera=(self), geolocation=(self), microphone=()');
  if (req.socket.encrypted || (confiarProxy && req.headers['x-forwarded-proto'] === 'https')) res.setHeader('Strict-Transport-Security', 'max-age=15552000');
}

const TIPOS = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json', '.txt': 'text/plain; charset=utf-8',
};
/**
 * Entrega o site já construído (frontend/dist, gerado por `npm run build`). Arquivos que existem são servidos como estão;
 * endereços de telas (/pages/login, /pages/responsavel/painel...) recebem o index.html, e o React escolhe a tela.
 */
const comprimidos = new Map(); // arquivo -> { mtimeMs, bytes }: o gzip é feito uma vez por versão do arquivo
function servirSite(url, req, res, { siteDir }) {
  let caminho;
  try { caminho = decodeURIComponent(url.pathname); } catch { throw new HttpError(400, 'Endereço inválido.'); }
  const partes = caminho.split('/').filter(Boolean);
  const arquivo = path.resolve(siteDir, ...partes);
  const dentro = arquivo === siteDir || arquivo.startsWith(siteDir + path.sep);
  const existe = dentro && arquivo !== siteDir && fs.existsSync(arquivo) && fs.statSync(arquivo).isFile();
  const tela = !path.extname(arquivo); // endereço sem extensão é uma tela do site; com extensão é um arquivo que precisa existir
  const alvo = existe ? arquivo : tela && dentro ? path.join(siteDir, 'index.html') : null;
  const tipo = alvo && TIPOS[path.extname(alvo)];
  if (!alvo || !tipo || !fs.existsSync(alvo)) {
    throw new HttpError(404, alvo ? 'O site ainda não foi construído. Rode npm run build e reinicie.' : 'Página não encontrada.');
  }
  const { mtimeMs, size } = fs.statSync(alvo);
  const imutavel = /-[\w-]{8}\.(js|css)$/.test(alvo); // o Vite põe o hash no nome: o conteúdo daquele nome nunca muda
  const cabec = { 'Content-Type': tipo, 'Cache-Control': imutavel ? 'public, max-age=31536000, immutable' : 'no-cache', 'X-Content-Type-Options': 'nosniff', Vary: 'Accept-Encoding' };
  const gzip = /\bgzip\b/.test(req.headers['accept-encoding'] ?? '') && /text\/|javascript|svg|manifest/.test(tipo);
  if (!gzip) {
    res.writeHead(200, { ...cabec, 'Content-Length': size });
    return req.method === 'HEAD' ? res.end() : fs.createReadStream(alvo).pipe(res);
  }
  let c = comprimidos.get(alvo);
  if (c?.mtimeMs !== mtimeMs) comprimidos.set(alvo, c = { mtimeMs, bytes: zlib.gzipSync(fs.readFileSync(alvo)) });
  res.writeHead(200, { ...cabec, 'Content-Encoding': 'gzip', 'Content-Length': c.bytes.length });
  res.end(req.method === 'HEAD' ? undefined : c.bytes);
}

// Suba este número junto com API_VERSAO (frontend/src/lib/base.js) quando a API mudar de um jeito que o site precise acompanhar.
export const VERSAO_API = 9;

// Quem erra a chave do diagnóstico muitas vezes seguidas fica sem tentar por 15 minutos (por IP, em memória).
const falhasAdmin = new Map();
limparVencidos(falhasAdmin, (v) => v.ate <= Date.now());
const ADMIN_TOKEN_MIN = 16;
function exigirAdmin({ req, config }) {
  if (config.adminToken.length < ADMIN_TOKEN_MIN) throw new HttpError(404, 'Rota não encontrada.'); // sem chave configurada, a rota nem existe
  const ip = ipDe(req, config.confiarProxy);
  const f = falhasAdmin.get(ip);
  if (f && f.ate > Date.now() && f.n >= 10) throw new HttpError(429, 'Muitas tentativas. Aguarde alguns minutos.');
  const [tipo, token = ''] = (req.headers.authorization ?? '').split(' ');
  const hash = (t) => crypto.createHash('sha256').update(t).digest();
  if (tipo === 'Bearer' && crypto.timingSafeEqual(hash(token), hash(config.adminToken))) return falhasAdmin.delete(ip);
  if (!f || f.ate <= Date.now()) falhasAdmin.set(ip, { n: 1, ate: Date.now() + 15 * 60_000 });
  else f.n++;
  throw new HttpError(401, 'Chave de administrador inválida.');
}

// Rotas com id no caminho viram um modelo (/api/tarefas/:id) para o log agrupar e para nenhum valor de usuário ir parar nele.
const modeloDaRota = (caminho) => caminho.replace(/\/\d+(?=\/|$)/g, '/:id');

/** Escreve uma linha JSON por requisição da API. Sem corpo, sem query string, sem e-mail, sem token. O IP só aparece em erros e em /api/auth (para investigar abuso). */
function registrar(config, { id, req, res, caminho, inicio, ctx, ip }) {
  const status = res.statusCode;
  const linha = {
    t: new Date().toISOString(), nivel: status >= 500 ? 'erro' : status >= 400 ? 'aviso' : 'info', id,
    metodo: req.method, rota: modeloDaRota(caminho), status, ms: Math.round(performance.now() - inicio),
    ...(ctx?.usuario && { usuario: ctx.usuario.id, familia: ctx.usuario.familiaId }),
    ...((status >= 400 || caminho.startsWith('/api/auth')) && { ip }),
  };
  console.log(JSON.stringify(linha));
}

/** Devolve a função (req, res) que o http.createServer usa. */
export function criarApp({ db, config }) {
  const router = criarRouter();
  // Público e mínimo: o site e a hospedagem só precisam saber se a API está no ar e em que versão. Nada da configuração aparece aqui.
  router.get('/api/saude', () => ({ ok: true, versao: VERSAO_API, ...(config.demo && { demo: true }) }));
  // Como o servidor está configurado (sem revelar nenhuma chave). Só com ADMIN_TOKEN: curl -H "Authorization: Bearer $ADMIN_TOKEN" https://SEU-ENDERECO/api/saude/diagnostico
  router.get('/api/saude/diagnostico', (ctx) => {
    exigirAdmin(ctx);
    return {
      ok: true,
      versao: VERSAO_API,
      email: config.emailReal ? 'brevo' : 'simulado', // 'simulado' = o código só aparece no log, ninguém recebe e-mail
      assistente: config.consultarIA ? 'openai' : 'simples',
      ia: { chamadasHoje: chamadasIAHoje(db, config), maxDiaGeral: config.iaMaxDiaGeral, maxDiaFamilia: config.iaMaxDiaFamilia },
      ...(config.banco && { banco: config.banco }), // onde está o banco e quando nasceu: se "criadoEm" é sempre de hoje, a hospedagem apaga os dados
      backup: Boolean(config.backup.token && config.backup.repo && config.backup.senha),
      ...(config.demo && { demo: true }),
    };
  });
  if (config.demo) {
    router.post('/api/demo/reiniciar', async () => {
      limparTudo(db);
      return criado(await semear(db, config));
    });
  }
  // Assistente Raposinha: IA (OpenAI) quando há chave, e modo simples (sem custo) quando não há.
  router.post('/api/ia/chat', autenticar, criarRotaChat());
  router.get('/api/ia/sugestoes', autenticar, rotaSugestoes);

  [rotasAuth, rotasFamilia, rotasConvites, rotasTarefas, rotasRecompensas, rotasGrupos, rotasMensagens, rotasProgresso, rotasTempoUso, rotasLocalizacao, rotasConsentimentos].forEach((registrar) => registrar(router));

  return async (req, res) => {
    const id = crypto.randomUUID().slice(0, 8);
    const inicio = performance.now();
    let ctx;
    res.setHeader('X-Request-Id', id);
    if (config.logRequisicoes) {
      res.on('finish', () => {
        const caminho = req.url.split('?')[0];
        if (!caminho.startsWith('/api/') || caminho === '/api/saude') return; // o site e o health check da hospedagem não entram: só fariam barulho
        registrar(config, { id, req, res, caminho, inicio, ctx, ip: ipDe(req, config.confiarProxy) });
      });
    }
    try {
      cabecalhos(req, res, config);
      if (req.method === 'OPTIONS') return res.writeHead(204).end();
      const url = new URL(req.url, 'http://localhost');
      if (config.servirSite && !url.pathname.startsWith('/api/') && (req.method === 'GET' || req.method === 'HEAD')) return servirSite(url, req, res, config);
      const { handlers, params } = router.achar(req.method, url.pathname);
      ctx = { req, res, db, config, params, query: Object.fromEntries(url.searchParams), usuario: null, body: {} };
      if (req.method !== 'GET') ctx.body = await lerJson(req);
      for (const handler of handlers) {
        const resultado = await handler(ctx);
        if (resultado === undefined) continue;
        if (resultado === FLUXO) return; // a rota assumiu a resposta (fluxo de eventos) e cuida de fechá-la
        const { status, corpo } = resultado instanceof Resposta ? resultado : { status: 200, corpo: resultado };
        return enviar(res, status, corpo);
      }
      throw new Error(`Rota sem resposta: ${req.method} ${url.pathname}`);
    } catch (erro) {
      const conhecido = erro instanceof HttpError;
      // Erro inesperado: o rastro completo vai para o log com o mesmo id da requisição; quem usa só recebe o id para informar.
      if (!conhecido) console.error(JSON.stringify({ t: new Date().toISOString(), nivel: 'erro', id, mensagem: erro.message, pilha: erro.stack }));
      if (res.headersSent) return res.end();
      enviar(res, conhecido ? erro.status : 500, conhecido ? { erro: erro.message } : { erro: 'Erro interno do servidor.', idRequisicao: id });
    }
  };
}
