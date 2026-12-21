/** O back-end usa node:sqlite, que só existe sem flags a partir do Node 22.13 (ou 23.4). */
export async function exigirNode() {
  try {
    await import('node:sqlite');
  } catch {
    console.error(`O TasKids precisa do Node 22.13 ou mais novo, e esta máquina tem o ${process.version} (sem o módulo node:sqlite).`);
    console.error('Baixe a versão LTS em https://nodejs.org, instale e rode de novo.');
    process.exit(1);
  }
}
