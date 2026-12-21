// Confere se a cópia de segurança do GitHub abre e tem as contas. Não mexe no banco do site.
// Uso: npm run backup:verificar   (lê BACKUP_GITHUB_TOKEN, BACKUP_GITHUB_REPO e BACKUP_SENHA do ambiente ou de backend/.env)
import { verificarCopia } from '../backend/src/backup.js';

const env = process.env;
const r = await verificarCopia({ token: env.BACKUP_GITHUB_TOKEN, repo: env.BACKUP_GITHUB_REPO, senha: env.BACKUP_SENHA, api: env.BACKUP_GITHUB_API ?? 'https://api.github.com' });
if (!r.ok) {
  console.error(`✗ ${r.motivo}`);
  process.exit(1);
}
console.log(`✓ A cópia abre e o banco está íntegro (${r.kb} KB).`);
console.log(`  ${r.familias} família(s) e ${r.contas} conta(s). Banco criado em ${r.criadoEm}; o servidor ligou com ele ${r.inicios} vez(es).`);
console.log('  Se os números parecem poucos, o servidor pode ter perdido o banco desde a última cópia: veja /api/saude/diagnostico (precisa do ADMIN_TOKEN).');
