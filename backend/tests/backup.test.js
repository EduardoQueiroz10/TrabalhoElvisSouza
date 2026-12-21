import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { abrirBanco, registrarInicio } from '../src/db.js';
import { criarFamilia } from '../src/modules/familia.js';
import { criarBackup, criptografar, descriptografar, verificarCopia } from '../src/backup.js';

const calado = { log() {}, error() {} };
const pasta = () => fs.mkdtempSync(path.join(os.tmpdir(), 'taskids-bkp-'));

/** Um "GitHub" de mentira: só a parte de arquivos do repositório que o backup usa. */
async function githubDeMentira() {
  const estado = { arquivo: null, sha: 0, envios: 0, falhar: false };
  const servidor = http.createServer((req, res) => {
    if (estado.falhar) { res.writeHead(500); return res.end('erro'); }
    if (req.headers.authorization !== 'Bearer token-certo') { res.writeHead(401); return res.end(); }
    if (req.method === 'GET') {
      if (!estado.arquivo) { res.writeHead(404); return res.end(); }
      if (String(req.headers.accept).includes('raw')) { res.writeHead(200); return res.end(estado.arquivo); }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ sha: String(estado.sha) }));
    }
    let corpo = '';
    req.on('data', (c) => { corpo += c; });
    req.on('end', () => {
      const pedido = JSON.parse(corpo);
      if (estado.arquivo && pedido.sha !== String(estado.sha)) { res.writeHead(409); return res.end('sha errado'); }
      estado.arquivo = Buffer.from(pedido.content, 'base64');
      estado.sha += 1;
      estado.envios += 1;
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end('{}');
    });
  });
  await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
  return { estado, api: `http://127.0.0.1:${servidor.address().port}`, fechar: () => servidor.close() };
}

const config = (api, extra = {}) => ({ token: 'token-certo', repo: 'dupla/taskids-privado', senha: 'uma-senha-bem-longa', api, log: calado, ...extra });

test('criptografia: ida e volta, e senha errada não abre', () => {
  const original = Buffer.from('dados da família Silva');
  const cifrado = criptografar(original, 'segredo');
  assert.ok(!cifrado.includes(Buffer.from('família Silva'))); // nada legível
  assert.deepEqual(descriptografar(cifrado, 'segredo'), original);
  assert.throws(() => descriptografar(cifrado, 'outra-senha'), /BACKUP_SENHA/);
  assert.throws(() => descriptografar(Buffer.from('lixo qualquer'), 'segredo'), /formato/);
});

test('sem as variáveis, o backup fica desligado', () => {
  assert.equal(criarBackup({}), null);
  assert.equal(criarBackup({ token: 'x', repo: 'a/b' }), null); // falta a senha
});

test('o banco apagado pela hospedagem volta do GitHub, e só envia cópia quando algo mudou', async () => {
  const github = await githubDeMentira();
  try {
    const caminho = path.join(pasta(), 'taskids.db');
    // 1ª vida do servidor: banco novo, ainda sem cópia no GitHub
    let backup = criarBackup(config(github.api));
    await backup.restaurarSeNecessario(caminho);
    let db = abrirBanco(caminho);
    criarFamilia(db, 'Família Sobrevivente');
    backup.iniciar(db);
    await backup.agora();
    assert.ok(github.estado.envios >= 1);
    assert.ok(!github.estado.arquivo.includes(Buffer.from('Sobrevivente'))); // o que está no GitHub é ilegível
    const enviosAntes = github.estado.envios;
    await backup.agora(); // nada mudou
    assert.equal(github.estado.envios, enviosAntes);
    criarFamilia(db, 'Outra família');
    await backup.parar(); // última cópia ao desligar
    assert.equal(github.estado.envios, enviosAntes + 1);
    db.close();

    // a hospedagem apaga o disco (plano grátis)
    fs.rmSync(path.dirname(caminho), { recursive: true, force: true });
    assert.ok(!fs.existsSync(caminho));

    // 2ª vida: o banco volta com os dados
    backup = criarBackup(config(github.api));
    await backup.restaurarSeNecessario(caminho);
    db = abrirBanco(caminho);
    assert.deepEqual(db.prepare('SELECT nome FROM familias ORDER BY id').all().map((f) => f.nome), ['Família Sobrevivente', 'Outra família']);
    const inicio = registrarInicio(db);
    assert.equal(typeof inicio.criadoEm, 'string');
    db.close();
  } finally { github.fechar(); }
});

test('se não dá para ler a cópia existente, nunca sobrescreve (um banco vazio apagaria a cópia boa)', async () => {
  const github = await githubDeMentira();
  try {
    const caminho = path.join(pasta(), 'taskids.db');
    const primeiro = criarBackup(config(github.api));
    await primeiro.restaurarSeNecessario(caminho);
    let db = abrirBanco(caminho);
    criarFamilia(db, 'Dados importantes');
    primeiro.iniciar(db);
    await primeiro.agora();
    await primeiro.parar();
    db.close();
    const guardado = Buffer.from(github.estado.arquivo);
    const envios = github.estado.envios;

    // senha errada na restauração
    fs.rmSync(path.dirname(caminho), { recursive: true, force: true });
    const errado = criarBackup(config(github.api, { senha: 'senha-errada' }));
    await errado.restaurarSeNecessario(caminho);
    db = abrirBanco(caminho); // sobe vazio
    criarFamilia(db, 'Vazio novo');
    errado.iniciar(db);
    await errado.agora();
    assert.equal(github.estado.envios, envios);
    assert.deepEqual(github.estado.arquivo, guardado); // a cópia boa continua intacta
    db.close();

    // GitHub fora do ar na restauração
    fs.rmSync(path.dirname(caminho), { recursive: true, force: true });
    github.estado.falhar = true;
    const fora = criarBackup(config(github.api));
    await fora.restaurarSeNecessario(caminho);
    github.estado.falhar = false;
    db = abrirBanco(caminho);
    fora.iniciar(db);
    await fora.agora();
    assert.equal(github.estado.envios, envios);
    db.close();
  } finally { github.fechar(); }
});

test('ensaio de restauração: confere a cópia do GitHub sem tocar no banco do site', async () => {
  const github = await githubDeMentira();
  try {
    assert.match((await verificarCopia(config(github.api))).motivo, /Ainda não há cópia/); // servidor nunca enviou nada
    assert.match((await verificarCopia({ ...config(github.api), token: '' })).motivo, /BACKUP_SENHA/);

    const caminho = path.join(pasta(), 'taskids.db');
    const backup = criarBackup(config(github.api));
    await backup.restaurarSeNecessario(caminho);
    const db = abrirBanco(caminho);
    registrarInicio(db);
    criarFamilia(db, 'Família Um');
    criarFamilia(db, 'Família Dois');
    backup.iniciar(db);
    await backup.parar();
    db.close();

    const r = await verificarCopia(config(github.api));
    assert.deepEqual({ ok: r.ok, integridade: r.integridade, familias: r.familias, contas: r.contas, inicios: r.inicios }, { ok: true, integridade: 'ok', familias: 2, contas: 0, inicios: 1 });
    assert.equal(typeof r.criadoEm, 'string');

    const errada = await verificarCopia(config(github.api, { senha: 'outra-senha-qualquer' }));
    assert.equal(errada.ok, false);
    assert.match(errada.motivo, /BACKUP_SENHA diferente/); // a senha errada é dita com clareza
  } finally { github.fechar(); }
});
