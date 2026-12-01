import path from 'node:path';
import { fileURLToPath } from 'node:url';

const env = process.env;
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const config = {
  porta: Number(env.PORT ?? 3000),
  bancoCaminho: env.DB_PATH ?? path.join(raiz, 'data', 'taskids.db'),
  frontendUrl: (env.FRONTEND_URL ?? 'http://localhost:5500').replace(/\/$/, ''),
  corsOrigens: (env.CORS_ORIGINS ?? 'http://localhost:5500,http://127.0.0.1:5500').split(',').map((s) => s.trim()),
  sessaoDias: Number(env.SESSAO_DIAS ?? 30),
  fusoMinutos: Number(env.FUSO_MINUTOS ?? -180),
  loginMaxFalhas: Number(env.LOGIN_MAX_FALHAS ?? 10),
  // A API também entrega o site (pasta frontend), então dá para publicar tudo num único serviço. SERVIR_SITE=0 desliga.
  servirSite: env.SERVIR_SITE !== '0',
  siteDir: path.resolve(raiz, '..', 'frontend'),
  // Modo demonstração (DEMO=1): painel no login para entrar nas contas de exemplo e reiniciar os dados. Nunca em produção.
  demo: env.DEMO === '1',
};
