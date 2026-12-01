/** Liga a API (porta 3000) e o site (porta 5500) juntos. Ctrl+C encerra os dois. */
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const filhos = [['api', 'backend', 'src/server.js'], ['site', 'frontend', 'server.js']].map(([nome, pasta, arquivo]) => {
  const proc = spawn(process.execPath, ['--no-warnings', arquivo], { cwd: path.join(raiz, pasta), stdio: ['ignore', 'pipe', 'pipe'] });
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
