import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sugestoes } from '../src/raposinha/modo-simples.js';
const base = { papel: 'crianca', tarefas: [], meta: null };
test('sem missões oferece assuntos distintos', () => {
  const s = sugestoes(base);
  assert.equal(s.length, 3);
  assert.equal(new Set(s).size, 3);
  assert.ok(s.includes('Como ganho moedas?'));
});
test('missões para refazer têm prioridade', () => {
  const s = sugestoes({ ...base, tarefas: [{ status: 'negada' }] });
  assert.equal(s[0], 'Quais são minhas missões?');
});
test('aprovação e meta aparecem quando relevantes', () => {
  const s = sugestoes({ ...base, tarefas: [{ status: 'aguardando' }], meta: { titulo: 'Livro' } });
  assert.ok(s.includes('Como funciona a aprovação?'));
  assert.ok(s.includes('Quanto falta para minha meta?'));
});
test('responsável mantém sugestões de aprovação', () => {
  assert.equal(sugestoes({ ...base, papel: 'responsavel', tarefas: [{ status: 'aguardando' }] })[0], 'O que está esperando aprovação?');
});
