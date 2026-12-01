/** Servidor de arquivos só para desenvolvimento (porta 5500). Em produção use qualquer hospedagem estática. */
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { dirname, extname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = dirname(fileURLToPath(import.meta.url));
const porta = Number(process.env.PORT ?? 5500);
const tipos = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json',
};

const servidor = createServer(async (req, res) => {
  try {
    let arquivo = join(raiz, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    if (relative(raiz, arquivo).startsWith('..')) throw new Error('fora da pasta');
    if ((await stat(arquivo)).isDirectory()) arquivo = join(arquivo, 'index.html');
    res.writeHead(200, { 'Content-Type': tipos[extname(arquivo)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(await readFile(arquivo));
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Página não encontrada');
  }
});
servidor.on('error', (erro) => {
  if (erro.code !== 'EADDRINUSE') throw erro;
  console.error(`A porta ${porta} já está em uso, provavelmente por outra cópia do site que ficou aberta. Feche-a e rode de novo.`);
  process.exit(1);
});
servidor.listen(porta, () => console.log(`Site em http://localhost:${porta}`));
