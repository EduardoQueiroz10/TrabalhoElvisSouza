import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

process.env.TASKIDS_SENHA_CUSTO = 'baixo'; // testes rápidos; o custo real é conferido num processo à parte, mais abaixo
const { hashSenha, conferirSenha, senhaPrecisaAtualizar } = await import('../src/seguranca.js');

const hex = (b) => b.toString('hex');
const legado = (senha) => { // formato antigo: "sal:hash", scrypt com os parâmetros padrão do Node
  const sal = crypto.randomBytes(16);
  return `${hex(sal)}:${hex(crypto.scryptSync(senha, sal, 64))}`;
};

test('hash novo guarda o custo dentro dele e confere a senha certa e a errada', async () => {
  const h = await hashSenha('senha12345');
  assert.match(h, /^scrypt\$\d+\$8\$\d+\$[0-9a-f]{32}\$[0-9a-f]{128}$/);
  assert.equal(await conferirSenha('senha12345', h), true);
  assert.equal(await conferirSenha('senha12346', h), false);
  assert.equal(senhaPrecisaAtualizar(h), false);
  assert.notEqual(h, await hashSenha('senha12345')); // sal novo a cada vez
});

test('hash no formato antigo continua valendo e pede atualização', async () => {
  const h = legado('senha12345');
  assert.equal(await conferirSenha('senha12345', h), true);
  assert.equal(await conferirSenha('outra-senha', h), false);
  assert.equal(senhaPrecisaAtualizar(h), true);
});

test('custo menor que o atual pede atualização', async () => {
  const sal = crypto.randomBytes(16);
  const fraco = `scrypt$1024$8$1$${hex(sal)}$${hex(crypto.scryptSync('senha12345', sal, 64, { N: 1024, r: 8, p: 1 }))}`;
  assert.equal(await conferirSenha('senha12345', fraco), true);
  assert.equal(senhaPrecisaAtualizar(fraco), true);
});

test('hash ausente, quebrado ou com parâmetros absurdos é recusado sem travar nem lançar erro', async () => {
  for (const ruim of [null, undefined, '', 'lixo', 'scrypt$', 'scrypt$1$1$1$aa$bb', 'scrypt$4096$8$1$zz$zz', `scrypt$${2 ** 30}$8$1$aabb$ccdd`, 'scrypt$4096$8$1$aabb$ccdd$extra', 'aabb:']) {
    assert.equal(await conferirSenha('qualquer', ruim), false, String(ruim));
    assert.equal(senhaPrecisaAtualizar(ruim), false, String(ruim));
  }
});

test('o custo real (sem a variável de teste) é N=2^15, r=8, p=3', () => {
  const r = spawnSync(process.execPath, ['--input-type=module', '-e', "import('./src/seguranca.js').then((m) => console.log(JSON.stringify(m.CUSTO_SENHA)))"],
    { cwd: path.resolve(import.meta.dirname, '..'), encoding: 'utf8', env: { ...process.env, TASKIDS_SENHA_CUSTO: '' } });
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(JSON.parse(r.stdout), { N: 32768, r: 8, p: 3 });
});

test('a variável de teste é ignorada em produção', () => {
  const r = spawnSync(process.execPath, ['--input-type=module', '-e', "import('./src/seguranca.js').then((m) => console.log(JSON.stringify(m.CUSTO_SENHA)))"],
    { cwd: path.resolve(import.meta.dirname, '..'), encoding: 'utf8', env: { ...process.env, TASKIDS_SENHA_CUSTO: 'baixo', NODE_ENV: 'production' } });
  assert.deepEqual(JSON.parse(r.stdout), { N: 32768, r: 8, p: 3 });
});
