import http from 'node:http';
import { exigirNode } from './requisitos.js';

await exigirNode();
// Importados depois da checagem: num Node antigo, importar o banco daria um erro que ninguém entende.
const { config } = await import('./config.js');
const { abrirBanco } = await import('./db.js');
const { criarApp } = await import('./app.js');

let db;
try {
  db = abrirBanco(config.bancoCaminho);
} catch (erro) {
  console.error(`Não consegui abrir o banco de dados em ${config.bancoCaminho}.\n${erro.message}`);
  console.error('Se outra cópia do back-end estiver aberta, feche-a e tente de novo.');
  process.exit(1);
}

const servidor = http.createServer(criarApp({ db, config }));
servidor.on('error', (erro) => {
  if (erro.code !== 'EADDRINUSE') throw erro;
  console.error(`A porta ${config.porta} já está em uso, provavelmente por outra cópia do TasKids que ficou aberta.`);
  console.error('Feche o outro terminal (ou encerre esse processo) e rode de novo.');
  process.exit(1);
});
servidor.listen(config.porta, () => console.log(`API em http://localhost:${config.porta}/api (banco: ${config.bancoCaminho})`));

const parar = () => servidor.close(() => { db.close(); process.exit(0); });
process.on('SIGINT', parar);
process.on('SIGTERM', parar);
