import { test } from 'node:test';
import assert from 'node:assert/strict';
import { identificarTopico, proximasPerguntas, resolverContinuidade } from '../src/conversa-topicos.js';

test('identifica assuntos com acentos e sugere perguntas relacionadas', () => {
  assert.equal(identificarTopico('Quais são minhas missões?').id, 'tarefas');
  assert.ok(proximasPerguntas('Quais são minhas missões?', 'crianca').length > 0);
});

test('continua a partir da última pergunta explícita do usuário', () => {
  const historico = [
    { role: 'user', content: 'Quantas moedas tenho?' },
    { role: 'assistant', content: 'Você tem moedas.' },
    { role: 'user', content: 'Qual é minha meta?' },
  ];
  assert.equal(resolverContinuidade('Me explica melhor?', historico), 'Quanto falta para minha meta?');
  assert.equal(resolverContinuidade('E agora?', []), 'E agora?');
  assert.equal(resolverContinuidade('Quais são minhas missões?', historico), 'Quais são minhas missões?');
});
