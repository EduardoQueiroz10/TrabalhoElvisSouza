import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const backend = path.resolve(import.meta.dirname, '..');

/** Carrega o config.js num processo novo, com as variáveis dadas, e devolve { status, saida, erro }. */
function carregar(variaveis) {
  const r = spawnSync(process.execPath, ['--input-type=module', '-e',
    "import('./src/config.js').then((m) => console.log(JSON.stringify({ login: m.config.loginMaxFalhas, sessao: m.config.sessaoDias, proxy: m.config.confiarProxy, url: m.config.frontendUrl })), (e) => { console.error(e.message); process.exit(1); })"],
  { cwd: backend, encoding: 'utf8', env: { ...process.env, LOGIN_MAX_FALHAS: '', SESSAO_DIAS: '', TRUST_PROXY: '', FRONTEND_URL: '', RENDER: '', ...variaveis } });
  return { status: r.status, saida: r.stdout.trim(), erro: r.stderr.trim() };
}

test('sem variáveis, vale o padrão (em branco também conta como ausente)', () => {
  const r = carregar({});
  assert.equal(r.status, 0, r.erro);
  assert.deepEqual(JSON.parse(r.saida), { login: 10, sessao: 30, proxy: 0, url: 'http://localhost:5500' });
});

test('valores válidos são lidos; a barra final do endereço sai', () => {
  const r = carregar({ LOGIN_MAX_FALHAS: '5', SESSAO_DIAS: '7', TRUST_PROXY: '2', FRONTEND_URL: 'https://taskids.exemplo.com.br/' });
  assert.equal(r.status, 0, r.erro);
  assert.deepEqual(JSON.parse(r.saida), { login: 5, sessao: 7, proxy: 2, url: 'https://taskids.exemplo.com.br' });
});

test('valor inválido derruba a subida e diz qual variável está errada', () => {
  for (const [nome, valor] of [['LOGIN_MAX_FALHAS', 'abc'], ['LOGIN_MAX_FALHAS', '0'], ['SESSAO_DIAS', '1.5'], ['SESSAO_DIAS', '-3'], ['TRUST_PROXY', 'true'], ['FRONTEND_URL', 'meusite.com.br']]) {
    const r = carregar({ [nome]: valor });
    assert.equal(r.status, 1, `${nome}=${valor} deveria falhar`);
    assert.match(r.erro, new RegExp(`Configuração inválida: ${nome}=`));
  }
});
