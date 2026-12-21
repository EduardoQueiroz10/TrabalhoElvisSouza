import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { abrirBanco, transacao } from '../src/db.js';

test('o banco abre com espera por trava, WAL e gravação NORMAL', () => {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'taskids-db-'));
  const db = abrirBanco(path.join(pasta, 'teste.db'));
  try {
    assert.equal(db.prepare('PRAGMA busy_timeout').get().timeout, 5000);
    assert.equal(db.prepare('PRAGMA journal_mode').get().journal_mode, 'wal');
    assert.equal(db.prepare('PRAGMA synchronous').get().synchronous, 1); // 1 = NORMAL
    assert.equal(db.prepare('PRAGMA foreign_keys').get().foreign_keys, 1);
  } finally {
    db.close();
    fs.rmSync(pasta, { recursive: true, force: true });
  }
});

test('transacao confirma quando dá certo e desfaz quando falha', () => {
  const db = abrirBanco(':memory:');
  const nomes = () => db.prepare('SELECT nome FROM familias ORDER BY id').all().map((f) => f.nome);
  const inserir = (nome) => db.prepare('INSERT INTO familias (nome, criada_em) VALUES (?, ?)').run(nome, 'agora');
  assert.equal(transacao(db, () => { inserir('A'); return 42; }), 42);
  assert.throws(() => transacao(db, () => { inserir('B'); throw new Error('falhou'); }), /falhou/);
  assert.deepEqual(nomes(), ['A']);
});

test('transacao recusa função async e desfaz o que ela fez antes de recusar', () => {
  const db = abrirBanco(':memory:');
  assert.throws(() => transacao(db, async () => { db.prepare('INSERT INTO familias (nome, criada_em) VALUES (?, ?)').run('C', 'agora'); }), /síncrona/);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM familias').get().n, 0);
  db.exec('BEGIN'); db.exec('ROLLBACK'); // o banco não ficou com uma transação aberta
});
