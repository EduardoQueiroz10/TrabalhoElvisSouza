/** Dados de demonstração (família Silva). Não rode em produção: npm run seed */
import { exigirNode } from './requisitos.js';

await exigirNode();
const { config } = await import('./config.js');
const { abrirBanco } = await import('./db.js');
const { semear, DEMO_EMAIL } = await import('./demo.js');

const db = abrirBanco(config.bancoCaminho);
if (db.prepare('SELECT 1 FROM usuarios WHERE email = ?').get(DEMO_EMAIL)) {
  console.log(`Os dados de exemplo já existem (${DEMO_EMAIL}). Nada foi alterado.`);
  process.exit(0);
}

const { email, senha, membros } = await semear(db, config);
console.log(`Dados de exemplo criados.\n\nResponsável: ${email} / ${senha}`);
for (const { membro, link } of membros) console.log(`${membro.nome.padEnd(8)} (${membro.papel}): ${link}`);
console.log('\nOs links só aparecem agora. Depois, gere novos em "Família".');
