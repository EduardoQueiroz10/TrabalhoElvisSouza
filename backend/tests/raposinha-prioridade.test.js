import { test } from 'node:test';
import assert from 'node:assert/strict';
import { respostaLocal } from '../src/raposinha/modo-simples.js';

const base = { papel: 'crianca', nome: 'Lia', saldosMoedas: [{ saldo: 0 }] };
test('sugere primeiro a missão com prazo mais próximo', () => {
  const tarefas = [
    { titulo: 'Desenhar', status: 'pendente', prazo: '2026-12-25' },
    { titulo: 'Ler', status: 'pendente', prazo: '2026-12-21' },
    { titulo: 'Guardar', status: 'aguardando', prazo: '2026-12-20' },
  ];
  assert.match(respostaLocal({ ...base, tarefas }, 'O que faço primeiro?'), /Ler.*21\/12\/2026/);
});
test('missão para refazer recebe orientação própria', () => {
  const tarefas = [{ titulo: 'Mesa', status: 'negada', prazo: null }];
  assert.match(respostaLocal({ ...base, tarefas }, 'Qual missão faço primeiro?'), /recado.*Mesa/);
});
test('sem missão para fazer informa o que está aguardando', () => {
  const tarefas = [{ titulo: 'Ler', status: 'aguardando' }];
  assert.match(respostaLocal({ ...base, tarefas }, 'O que faço primeiro?'), /aguardando aprovação/);
});
test('sem missões oferece orientação', () => {
  assert.match(respostaLocal({ ...base, tarefas: [] }, 'O que faço primeiro?'), /responsável/);
});
test('prazo é exibido com mês e ano', () => {
  const tarefas = [{ titulo: 'Ler', status: 'pendente', prazo: '2026-12-21' }];
  assert.match(respostaLocal({ ...base, tarefas }, 'Qual é o prazo?'), /21\/12\/2026/);
});
