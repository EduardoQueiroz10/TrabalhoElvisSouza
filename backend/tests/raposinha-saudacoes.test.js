import { test } from 'node:test';
import assert from 'node:assert/strict';
import { respostaLocal } from '../src/raposinha/modo-simples.js';

const crianca = { papel: 'crianca', nome: 'Lia', tarefas: [], saldosMoedas: [{ saldo: 3 }] };
const responsavel = { ...crianca, papel: 'responsavel' };

test('saudações preservam apresentação e acompanham o cumprimento', () => {
  for (const [entrada, inicio] of [['Bom dia', 'Bom dia'], ['Boa tarde', 'Boa tarde'], ['Boa noite', 'Boa noite'], ['Oi', 'Oi']]) {
    const resposta = respostaLocal(crianca, entrada);
    assert.ok(resposta.startsWith(inicio + ', Lia!'));
    assert.match(resposta, /Eu sou a Raposinha/);
    assert.match(resposta, /missões/);
  }
});

test('convites variam conforme o perfil', () => {
  assert.match(respostaLocal(responsavel, 'Olá'), /aprovações/);
  assert.match(respostaLocal(crianca, 'Olá'), /conquistas/);
});

test('incentivo infantil responde a pedidos explícitos', () => {
  assert.match(respostaLocal(crianca, 'Me anima'), /Vamos com calma/);
  assert.match(respostaLocal(crianca, 'Estou desanimada'), /Vamos com calma/);
});

test('perguntas sobre moedas continuam funcionando', () => {
  assert.match(respostaLocal(crianca, 'Quantas moedas eu tenho?'), /3 moedas/);
  assert.doesNotMatch(respostaLocal(crianca, 'oito'), /Eu sou a Raposinha/);
});
