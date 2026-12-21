import { test } from 'node:test';
import assert from 'node:assert/strict';
import { abrirBanco } from '../src/db.js';
import { registrarUso, relatorioUso, rotasTempoUso } from '../src/modules/tempo-uso.js';
import { dia } from '../src/calendario.js';

test('soma o uso por dia sem duplicar abas ou reenvios', () => {
  const db = abrirBanco(':memory:');
  try {
    db.exec("INSERT INTO familias (id, nome, criada_em) VALUES (1, 'Família', '2026-01-01')");
    db.exec("INSERT INTO usuarios (id, familia_id, nome, papel, criado_em) VALUES (1, 1, 'Ana', 'crianca', '2026-01-01')");
    const meiaNoite = Date.parse('2026-12-20T03:00:00Z');
    registrarUso(db, 1, meiaNoite - 10_000, meiaNoite + 10_000, meiaNoite + 20_000);
    registrarUso(db, 1, meiaNoite, meiaNoite + 15_000, meiaNoite + 20_000);
    const { linhas } = relatorioUso(db, 1, -180, 7, meiaNoite + 20_000);
    assert.equal(linhas.find((l) => l.dia === '2026-12-19').segundos, 10);
    assert.equal(linhas.find((l) => l.dia === '2026-12-20').segundos, 15);
    assert.equal(relatorioUso(db, 2, -180, 7, meiaNoite).linhas.length, 0);
  } finally { db.close(); }
});

test('atualiza totais do aparelho e mantém o registro manual separado', () => {
  const db = abrirBanco(':memory:');
  try {
    db.exec("INSERT INTO familias (id, nome, criada_em) VALUES (1, 'Família', '2026-01-01')");
    db.exec("INSERT INTO usuarios (id, familia_id, nome, papel, criado_em) VALUES (1, 1, 'Ana', 'crianca', '2026-01-01')");
    const rotas = new Map();
    rotasTempoUso({ post: (p, ...fns) => rotas.set(p, fns.at(-1)), get: () => {} });
    const hoje = dia(Date.now(), -180);
    const config = { fusoMinutos: -180 };
    const enviar = (segundos) => rotas.get('/api/tempo-uso/aparelho')({ db, config, usuario: { id: 1 },
      body: { aparelho: 'aparelho-teste', dias: [{ dia: hoje, segundos }] } });
    enviar(60);
    enviar(120);
    rotas.get('/api/tempo-uso/ios-manual')({ db, config, usuario: { familiaId: 1 }, body: { criancaId: 1, dia: hoje, minutos: 5 } });
    const linha = relatorioUso(db, 1, -180).linhas.find((l) => l.dia === hoje);
    assert.equal(linha.aparelhoSegundos, 120);
    assert.equal(linha.iosSegundos, 300);
  } finally { db.close(); }
});
