import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const raiz = path.resolve(import.meta.dirname, '..');
const config = fs.readFileSync(path.join(raiz, 'src', 'config.js'), 'utf8');
const exemplo = fs.readFileSync(path.join(raiz, '.env.example'), 'utf8');
const DA_HOSPEDAGEM = new Set(['RENDER']); // a Render define sozinha; ninguém precisa escrever no .env

test('toda variável de ambiente lida pelo config.js aparece no .env.example', () => {
  const usadas = new Set([
    ...[...config.matchAll(/\benv\.([A-Z][A-Z0-9_]*)/g)].map((m) => m[1]),
    ...[...config.matchAll(/\b(?:inteiro|endereco)\('([A-Z][A-Z0-9_]*)'/g)].map((m) => m[1]),
  ].filter((v) => !DA_HOSPEDAGEM.has(v)));
  assert.ok(usadas.size >= 25, `só achei ${usadas.size} variáveis; o jeito de ler o config.js mudou?`);
  const faltando = [...usadas].filter((v) => !new RegExp(`^#?\\s*${v}=`, 'm').test(exemplo));
  assert.deepEqual(faltando, [], `faltam no .env.example: ${faltando.join(', ')}`);
});
