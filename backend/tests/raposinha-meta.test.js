import { test } from 'node:test';
import assert from 'node:assert/strict';
import { respostaLocal } from '../src/raposinha/modo-simples.js';

function perguntar(saldo, meta) {
  return respostaLocal({ papel: 'crianca', nome: 'Lia', tarefas: [], saldosMoedas: [{ saldo }], meta }, 'Quanto falta para minha meta?');
}
const meta = { titulo: 'Livro', custo: 10 };
test('sem meta oferece orientação', () => assert.match(perguntar(0, null), /Fazer minha meta/));
test('saldo parcial mostra moedas e progresso', () => assert.match(perguntar(4, meta), /faltam 6 moedas.*40%/));
test('falta uma moeda usa singular', () => assert.match(perguntar(9, meta), /falta 1 moeda/));
test('saldo suficiente celebra a conquista', () => {
  for (const saldo of [10, 15]) assert.match(perguntar(saldo, meta), /já tem moedas para Livro/);
});
test('custo zero não divide por zero', () => assert.match(perguntar(0, { titulo: 'Livro', custo: 0 }), /já tem moedas/));
