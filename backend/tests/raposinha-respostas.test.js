import { test } from 'node:test';
import assert from 'node:assert/strict';
import { respostaLocal, sugestoes } from '../src/raposinha/modo-simples.js';

const base = {
  papel: 'crianca', nome: 'Lia', tarefas: [], saldosMoedas: [{ saldo: 4 }],
  recompensas: [], meta: null, premiosAguardandoEntrega: 0,
};

test('pergunta de aprovação sugerida explica a aprovação', () => {
  const contexto = { ...base, tarefas: [{ status: 'aguardando' }] };
  const pergunta = sugestoes(contexto).find((s) => s.includes('aprovação'));
  assert.ok(pergunta);
  assert.match(respostaLocal(contexto, pergunta), /responsável aprova/);
});
test('pergunta sobre meta com moedas informa a meta', () => {
  assert.match(respostaLocal({ ...base, meta: { titulo: 'Livro', custo: 10 } }, 'Quantas moedas faltam para minha meta?'), /faltam 6 moedas/);
});
test('cumprimento seguido de pergunta não interrompe a resposta', () => {
  assert.match(respostaLocal(base, 'Oi, quantas moedas eu tenho?'), /4 moedas/);
});
test('próximo prêmio é o de menor custo ainda não alcançado', () => {
  const contexto = { ...base, recompensas: [{ titulo: 'Bola', custo: 20 }, { titulo: 'Livro', custo: 6 }] };
  assert.match(respostaLocal(contexto, 'O que tem na loja?'), /Livro: faltam 2 moedas/);
});
test('um prêmio disponível é listado sem sugerir que falta moeda', () => {
  const contexto = { ...base, recompensas: [{ titulo: 'Lápis', custo: 4 }] };
  const resposta = respostaLocal(contexto, 'O que tem na loja?');
  assert.match(resposta, /Lápis/);
  assert.doesNotMatch(resposta, /faltam/);
});
test('quanto falta para uma missão não vira pergunta sobre meta', () => {
  const contexto = { ...base, tarefas: [{ titulo: 'Ler', status: 'pendente', pontos: 2 }] };
  assert.match(respostaLocal(contexto, 'O que falta nas minhas missões?'), /Ler/);
});
