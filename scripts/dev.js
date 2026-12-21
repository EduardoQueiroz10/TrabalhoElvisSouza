/** Liga a API (porta 3000) e o site em desenvolvimento (Vite, porta 5500) juntos. Ctrl+C encerra os dois. */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
if (!fs.existsSync(path.join(raiz, 'frontend', 'node_modules'))) {
  console.error('Faltam as dependências do site. Rode uma vez: npm run instalar');
  process.exit(1);
}
const filhos = [['api', 'backend', 'src/server.js'], ['site', 'frontend', 'node_modules/vite/bin/vite.js']].map(([nome, pasta, arquivo]) => {
  const proc = spawn(process.execPath, ['--no-warnings', ...(pasta === 'backend' ? ['--env-file-if-exists=.env'] : []), arquivo], { cwd: path.join(raiz, pasta), stdio: ['ignore', 'pipe', 'pipe'] });
  const mostrar = (escrever) => (texto) => escrever(String(texto).trimEnd().split('\n').map((l) => `[${nome}] ${l}`).join('\n'));
  proc.stdout.on('data', mostrar(console.log));
  proc.stderr.on('data', mostrar(console.error));
  proc.on('close', (codigo) => {
    console.error(`\n[${nome}] parou (código ${codigo}). Leia a mensagem acima, corrija e rode de novo.`);
    encerrar(1);
  });
  return proc;
});

function encerrar(codigo = 0) {
  filhos.forEach((f) => f.kill());
  process.exit(codigo);
}
process.on('SIGINT', () => encerrar());
process.on('SIGTERM', () => encerrar());
console.log('Abra http://localhost:5500 (Ctrl+C para parar)');
