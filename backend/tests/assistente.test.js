import { test } from 'node:test';
import assert from 'node:assert/strict';
import { respostaLocal } from '../src/assistente.js';

const base = { nome: 'Ana', saldosMoedas: [{ saldo: 3 }], tarefas: [], recompensas: [], meta: null, premiosAguardandoEntrega: 0 };
const pai = { ...base, papel: 'responsavel', saldosMoedas: [{ crianca: 'Lucas', saldo: 3 }] };
const crianca = { ...base, papel: 'crianca' };

test('responsável recebe o passo a passo de senha e PIN, não o aviso de segredo', () => {
  assert.match(respostaLocal(pai, 'Como crio um PIN?'), /O PIN tranca a área dos pais/);
  assert.match(respostaLocal(pai, 'como troco minha senha?'), /Meu perfil/);
  assert.match(respostaLocal(pai, 'esqueci minha senha'), /Esqueci a senha/);
  assert.match(respostaLocal(pai, 'qual o cpf que devo cadastrar?'), /não pede esses campos/);
});

test('criança continua recebendo o aviso de que senha e dados pessoais são segredo', () => {
  assert.match(respostaLocal(crianca, 'qual é a minha senha?'), /segredo de família/);
  assert.match(respostaLocal(crianca, 'meu telefone é 9999'), /segredo de família/);
});

test('o alerta de perigo vale para os dois papéis e não confunde bateria com bater', () => {
  assert.match(respostaLocal(crianca, 'estou sofrendo bullying'), /adulto de confiança/);
  assert.match(respostaLocal(crianca, 'me cortei'), /adulto de confiança/);
  assert.doesNotMatch(respostaLocal(crianca, 'quanto falta de bateria?'), /adulto de confiança/); // "bater" não casa mais com "bateria"
});

test('os passos a passo de sempre continuam respondendo', () => {
  assert.match(respostaLocal(pai, 'como crio uma tarefa?'), /Tarefas > Nova tarefa/);
  assert.match(respostaLocal(pai, 'como crio um grupo?'), /Grupo de tarefas: em Tarefas/);
  assert.match(respostaLocal(crianca, 'quantas moedas eu tenho?'), /Você tem 3 moedas/);
});

test('saudação só vale com a palavra inteira ("oito" não é "oi")', () => {
  for (const oi of ['oi', 'oii', 'Olá!', 'bom dia', 'boa tarde']) assert.match(respostaLocal(crianca, oi), /Eu sou a Raposinha/, oi);
  assert.doesNotMatch(respostaLocal(crianca, 'oito'), /Eu sou a Raposinha/);
  assert.doesNotMatch(respostaLocal(crianca, 'bonus de moedas'), /Eu sou a Raposinha/);
});
