import { test } from 'node:test';
import assert from 'node:assert/strict';
import { abrirBanco } from '../src/db.js';
import { manutencao } from '../src/manutencao.js';

const dia = 86_400_000;
const iso = (ms) => new Date(ms).toISOString();

test('a faxina apaga sessões, códigos de e-mail e convites vencidos e preserva o resto', () => {
  const db = abrirBanco(':memory:');
  const agora = Date.parse('2026-12-20T12:00:00Z');
  db.prepare("INSERT INTO familias (id, nome, criada_em) VALUES (1, 'Família Teste', ?)").run(iso(agora));
  db.prepare("INSERT INTO usuarios (id, familia_id, nome, papel, criado_em) VALUES (1, 1, 'Maria', 'responsavel', ?)").run(iso(agora));

  const sessao = (hash, expira) => db.prepare('INSERT INTO sessoes (token_hash, usuario_id, criada_em, expira_em) VALUES (?, 1, ?, ?)').run(hash, iso(agora - 40 * dia), iso(expira));
  sessao('vencida', agora - 1000);
  sessao('valida', agora + dia);

  const codigo = (email, expira) => db.prepare("INSERT INTO codigos_email (email, finalidade, codigo_hash, dados, criado_em, expira_em) VALUES (?, 'cadastro', 'h', '{\"senhaHash\":\"x\"}', ?, ?)").run(email, iso(agora - 3600_000), iso(expira));
  codigo('abandonado@teste.com', agora - 60_000);
  codigo('pendente@teste.com', agora + 5 * 60_000);

  const convite = (hash, expira) => db.prepare("INSERT INTO convites (familia_id, email, token_hash, criado_em, expira_em) VALUES (1, 'x@teste.com', ?, ?, ?)").run(hash, iso(agora - 60 * dia), expira);
  convite('velho', iso(agora - 31 * dia)); // venceu há mais de 30 dias: sai
  convite('recente', iso(agora - 2 * dia)); // venceu há pouco: fica para a tela mostrar "venceu"
  convite('formato-estranho', '1766000000000'); // fora do padrão ISO: nunca é apagado por engano

  assert.deepEqual(manutencao(db, agora), { sessoes: 1, codigosEmail: 1, convites: 1 });
  assert.deepEqual(db.prepare('SELECT token_hash AS t FROM sessoes').all().map((r) => r.t), ['valida']);
  assert.deepEqual(db.prepare('SELECT email FROM codigos_email').all().map((r) => r.email), ['pendente@teste.com']);
  assert.deepEqual(db.prepare('SELECT token_hash AS t FROM convites ORDER BY id').all().map((r) => r.t), ['recente', 'formato-estranho']);
  assert.deepEqual(manutencao(db, agora), { sessoes: 0, codigosEmail: 0, convites: 0 }); // rodar de novo não apaga mais nada
});
