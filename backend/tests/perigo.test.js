import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sinalDePerigo } from '../src/perigo.js';

test('sinais de perigo são reconhecidos (com acento, maiúsculas e pontuação)', () => {
  for (const frase of [
    'estou com medo', 'Estou com MEDO!', 'me bateram na escola', 'apanhei do meu irmão', 'estou sofrendo bullying',
    'quero sumir', 'me cortei', 'quero morrer', 'SOCORRO', 'meu tio mexeu comigo', 'ele me tocou', 'ele pediu segredo',
    'me empurraram', 'me trancaram no quarto', 'alguém vai me machucar', 'ele bateu em mim',
  ]) assert.equal(sinalDePerigo(frase), true, frase);
});

test('assuntos do dia a dia não disparam o alerta', () => {
  for (const frase of [
    'quanto falta de bateria do tablet?', 'como bater minha meta?', 'quero bater o recorde de missões', 'quantas moedas eu tenho?',
    'quero o prêmio do sorvete', 'como funciona o bate-papo?', 'como guardo minhas moedas', 'oi', '', undefined,
  ]) assert.equal(sinalDePerigo(frase), false, String(frase));
});
