import fs from 'node:fs';
import path from 'node:path';
import { criarRouter, enviar, lerJson, HttpError, Resposta, criado } from './http.js';
import { semear, limparTudo } from './demo.js';
import { rotasAuth } from './modules/auth.js';
import { rotasFamilia } from './modules/familia.js';
import { rotasTarefas } from './modules/tarefas.js';
import { rotasRecompensas } from './modules/recompensas.js';
import { rotasGrupos } from './modules/grupos.js';
import { rotasMensagens } from './modules/mensagens.js';
import { rotasProgresso } from './modules/progresso.js';

function cabecalhos(req, res, { corsOrigens }) {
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
}

const TIPOS = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json', '.txt': 'text/plain; charset=utf-8',
};
const PASTAS_DO_SITE = ['assets', 'pages'];
const ARQUIVOS_DO_SITE = ['index.html', 'sw.js', 'manifest.webmanifest'];

/** Entrega um arquivo do site (só assets/, pages/ e os arquivos da raiz que o navegador precisa). */
function servirSite(url, req, res, { siteDir }) {
  let relativo = decodeURIComponent(url.pathname);
  if (relativo.endsWith('/')) relativo += 'index.html';
  const partes = relativo.split('/').filter(Boolean);
  const permitido = partes.length === 1 ? ARQUIVOS_DO_SITE.includes(partes[0]) : PASTAS_DO_SITE.includes(partes[0]);
  const arquivo = path.resolve(siteDir, ...partes);
  const tipo = TIPOS[path.extname(arquivo)];
  if (!permitido || !tipo || !arquivo.startsWith(siteDir + path.sep) || !fs.existsSync(arquivo) || !fs.statSync(arquivo).isFile()) {
    throw new HttpError(404, 'Página não encontrada.');
  }
  res.writeHead(200, { 'Content-Type': tipo, 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' });
  if (req.method === 'HEAD') return res.end();
  fs.createReadStream(arquivo).pipe(res);
}

// Suba este número junto com API_VERSAO (frontend/assets/js/base.js) quando a API mudar de um jeito que o site precise acompanhar.
const VERSAO_API = 3;

/** Devolve a função (req, res) que o http.createServer usa. */
export function criarApp({ db, config }) {
  const router = criarRouter();
  router.get('/api/saude', () => ({ ok: true, versao: VERSAO_API, ...(config.demo && { demo: true }) }));
  if (config.demo) {
    router.post('/api/demo/reiniciar', async () => {
      limparTudo(db);
      return criado(await semear(db, config));
    });
  }
  [rotasAuth, rotasFamilia, rotasTarefas, rotasRecompensas, rotasGrupos, rotasMensagens, rotasProgresso].forEach((registrar) => registrar(router));

  return async (req, res) => {
    try {
      cabecalhos(req, res, config);
      if (req.method === 'OPTIONS') return res.writeHead(204).end();
      const url = new URL(req.url, 'http://localhost');
      if (config.servirSite && !url.pathname.startsWith('/api/') && (req.method === 'GET' || req.method === 'HEAD')) return servirSite(url, req, res, config);
      const { handlers, params } = router.achar(req.method, url.pathname);
      const ctx = { req, db, config, params, query: Object.fromEntries(url.searchParams), usuario: null, body: {} };
      if (req.method !== 'GET') ctx.body = await lerJson(req);
      for (const handler of handlers) {
        const resultado = await handler(ctx);
        if (resultado === undefined) continue;
        const { status, corpo } = resultado instanceof Resposta ? resultado : { status: 200, corpo: resultado };
        return enviar(res, status, corpo);
      }
      throw new Error(`Rota sem resposta: ${req.method} ${url.pathname}`);
    } catch (erro) {
      const conhecido = erro instanceof HttpError;
      if (!conhecido) console.error(erro);
      if (res.headersSent) return res.end();
      enviar(res, conhecido ? erro.status : 500, { erro: conhecido ? erro.message : 'Erro interno do servidor.' });
    }
  };
}
