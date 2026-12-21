import { test } from 'node:test';
import assert from 'node:assert/strict';
import { respostaLocal } from '../src/raposinha/modo-simples.js';

const base = { papel: 'crianca', nome: 'Lia', saldosMoedas: [{ saldo: 0 }], tarefas: [] };
test('orientação sem missões', () => {
  assert.match(respostaLocal(base, 'me anime'), /responsável/);
});
test('orientação com missão pendente', () => {
  const contexto = { ...base, tarefas: [{ status: 'pendente', titulo: 'Arrumar a mesa' }] };
  assert.match(respostaLocal(contexto, 'me anime'), /Arrumar a mesa/);
});
test('orientação com missão aguardando aprovação', () => {
  const contexto = { ...base, tarefas: [{ status: 'aguardando', titulo: 'Arrumar a mesa' }] };
  assert.match(respostaLocal(contexto, 'me anime'), /aprovação/);
});
test('missão negada sugere consultar o recado', () => {
  const contexto = { ...base, tarefas: [{ status: 'negada', titulo: 'Arrumar a mesa' }] };
  assert.match(respostaLocal(contexto, 'me anime'), /recado/);
});
