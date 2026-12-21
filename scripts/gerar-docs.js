/**
 * Gera as partes da documentação que vêm do próprio sistema, para não ficarem desatualizadas:
 *   docs/tcc/gerados/modelo-de-dados.md  (diagrama ER + dicionário de dados, lidos do banco)
 *   docs/tcc/gerados/api.md              (rotas, lidas do código)
 *   docs/tcc/gerados/testes.md           (resultado da suíte de testes, rodada agora)
 *   docs/tcc/diagramas/er.dot            (fonte do diagrama ER, em Graphviz)
 * Uso: node scripts/gerar-docs.js   (precisa só do Node; falha se algo novo não tiver descrição em scripts/docs-descricoes.js)
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { TABELAS, COLUNAS, PRINCIPAIS, ROTAS } from './docs-descricoes.js';

const raiz = path.resolve(import.meta.dirname, '..');
const saida = path.join(raiz, 'docs', 'tcc');
fs.mkdirSync(path.join(saida, 'gerados'), { recursive: true });
fs.mkdirSync(path.join(saida, 'diagramas'), { recursive: true });
const escrever = (arquivo, texto) => { fs.writeFileSync(path.join(saida, arquivo), texto); console.log('escrito', path.join('docs/tcc', arquivo)); };
const falta = [];

// ---------------------------------------------------------------- banco
const { abrirBanco } = await import(path.join(raiz, 'backend', 'src', 'db.js'));
const db = abrirBanco(':memory:');
const tabelas = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all().map((t) => t.name);
const esquema = tabelas.map((nome) => ({
  nome,
  colunas: db.prepare(`PRAGMA table_info(${nome})`).all(),
  fks: db.prepare(`PRAGMA foreign_key_list(${nome})`).all(),
}));

for (const t of esquema) {
  if (!TABELAS[t.nome]) falta.push(`tabela ${t.nome}`);
  for (const c of t.colunas) if (!COLUNAS[t.nome]?.[c.name]) falta.push(`coluna ${t.nome}.${c.name}`);
}

const versaoEsquema = db.prepare('PRAGMA user_version').get().user_version;
const tipo = (c) => (/INT/i.test(c.type) ? 'int' : 'string');
const fkDe = (t) => new Set(t.fks.map((f) => f.from));
// Para o desenho ficar legível: quase toda tabela guarda familia_id (isolamento entre famílias) e criada_por (auditoria).
// Essas duas ligações ficam só no dicionário de dados; no diagrama aparece apenas a de usuarios para familias.
const ruido = (t, coluna) => (coluna === 'familia_id' && t.nome !== 'usuarios') || coluna === 'criada_por';
const chavesDoDiagrama = (t) => t.colunas.filter((c) => !ruido(t, c.name) && (c.pk || fkDe(t).has(c.name) || (PRINCIPAIS[t.nome] ?? []).includes(c.name)));

// Diagrama ER em Graphviz (da esquerda para a direita, para ficar "em pé" na página): dot -Tpng -Gdpi=150 er.dot -o modelo-er.png
const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
let er = 'digraph er {\n  rankdir=LR; nodesep=0.25; ranksep=0.9; bgcolor="white";\n  node [shape=plain, fontname="DejaVu Sans", fontsize=10];\n  edge [fontname="DejaVu Sans", fontsize=9, color="#555555", dir=both];\n';
for (const t of esquema) {
  const linhas = chavesDoDiagrama(t).map((c) => {
    const marca = c.pk ? 'PK' : fkDe(t).has(c.name) ? 'FK' : '';
    return `<TR><TD ALIGN="LEFT">${esc(c.name)}</TD><TD ALIGN="LEFT"><FONT COLOR="#666666">${tipo(c)}</FONT></TD><TD ALIGN="LEFT">${marca ? `<B>${marca}</B>` : ' '}</TD></TR>`;
  }).join('');
  er += `  ${t.nome} [label=<<TABLE BORDER="1" CELLBORDER="0" CELLSPACING="0" CELLPADDING="3" BGCOLOR="#f6f6fc" COLOR="#8888aa"><TR><TD COLSPAN="3" BGCOLOR="#dcdcf5"><B>${t.nome}</B></TD></TR>${linhas}</TABLE>>];\n`;
}
for (const t of esquema) {
  for (const f of t.fks) {
    if (ruido(t, f.from)) continue;
    const coluna = t.colunas.find((c) => c.name === f.from);
    // pai: exatamente um (| |) ou, se a chave pode ficar vazia, zero ou um; filho: um (se a chave também é primária) ou zero a vários
    const pai = coluna.notnull || coluna.pk ? 'teetee' : 'teeodot';
    const filho = coluna.pk ? 'teeodot' : 'crowodot';
    er += `  ${f.table} -> ${t.nome} [arrowtail=${pai}, arrowhead=${filho}, label="${f.from}"];\n`;
  }
}
er += '}\n';
escrever('diagramas/er.dot', er);

const dicionario = esquema.map((t) => {
  const apagar = t.fks.length ? `\n\nChaves estrangeiras: ${t.fks.map((f) => `\`${f.from}\` → \`${f.table}.${f.to}\` (${f.on_delete === 'CASCADE' ? 'apaga junto' : f.on_delete === 'SET NULL' ? 'vira vazio' : 'sem ação'})`).join('; ')}.` : '';
  const linhas = t.colunas.map((c) => `| \`${c.name}\` | ${c.type || '—'}${c.pk ? ' (chave)' : ''} | ${c.notnull || c.pk ? 'sim' : 'não'} | ${COLUNAS[t.nome]?.[c.name] ?? ''} |`);
  return `### Tabela \`${t.nome}\`\n\n${TABELAS[t.nome] ?? ''}\n\n| Coluna | Tipo | Obrigatória | O que guarda |\n| --- | --- | --- | --- |\n${linhas.join('\n')}${apagar}`;
}).join('\n\n');
escrever('gerados/modelo-de-dados.md', `<!-- Gerado por scripts/gerar-docs.js. Não edite à mão. -->\n\n## Dicionário de dados\n\nO banco tem ${esquema.length} tabelas e ${esquema.reduce((n, t) => n + t.colunas.length, 0)} colunas, na versão ${versaoEsquema} do esquema (cada mudança é uma migração numerada, aplicada em ordem quando o banco é aberto). Datas e horas ficam em texto no formato ISO 8601 (UTC).\n\n${dicionario}\n`);

// ---------------------------------------------------------------- rotas
const arquivos = [...fs.readdirSync(path.join(raiz, 'backend/src/modules')).map((f) => `backend/src/modules/${f}`), 'backend/src/app.js'];
const rotas = [];
for (const arq of arquivos) {
  const fonte = fs.readFileSync(path.join(raiz, arq), 'utf8');
  for (const m of fonte.matchAll(/^\s*(?:r|router)\.(get|post|patch|delete)\('([^']+)',([^\n]*)/gm)) {
    const [, metodo, caminho, resto] = m;
    const quem = /\.\.\.resp|exigirPapel\('responsavel'\)/.test(resto) ? 'Responsável'
      : /exigirPapel\('crianca'\)/.test(resto) ? 'Criança' : /autenticar/.test(resto) ? 'Quem está logado' : 'Público';
    const chave = `${metodo.toUpperCase()} ${caminho}`;
    if (!ROTAS[chave]) falta.push(`rota ${chave}`);
    rotas.push({ metodo: metodo.toUpperCase(), caminho, quem, descricao: ROTAS[chave] ?? '' });
  }
}
rotas.sort((a, b) => a.caminho.localeCompare(b.caminho) || a.metodo.localeCompare(b.metodo));
for (const chave of Object.keys(ROTAS)) if (!rotas.some((r) => `${r.metodo} ${r.caminho}` === chave)) falta.push(`descrição de rota que não existe mais: ${chave}`);
const area = (c) => c.split('/')[2];
const nomes = { saude: 'Saúde e demonstração', demo: 'Saúde e demonstração', auth: 'Conta e acesso', familia: 'Família', tarefas: 'Tarefas', repeticoes: 'Tarefas', grupos: 'Grupos de tarefas', recompensas: 'Recompensas e loja', meta: 'Recompensas e loja', resgates: 'Recompensas e loja', resumo: 'Acompanhamento', progresso: 'Acompanhamento', extrato: 'Acompanhamento', painel: 'Acompanhamento', chat: 'Conversa e avisos', avisos: 'Conversa e avisos' };
const grupos = [...new Set(rotas.map((r) => nomes[area(r.caminho)]))];
const textoApi = grupos.map((g) => {
  const linhas = rotas.filter((r) => nomes[area(r.caminho)] === g).map((r) => `| ${r.metodo} | \`${r.caminho}\` | ${r.quem} | ${r.descricao} |`);
  return `### ${g}\n\n| Método | Rota | Quem usa | O que faz |\n| --- | --- | --- | --- |\n${linhas.join('\n')}`;
}).join('\n\n');
escrever('gerados/api.md', `<!-- Gerado por scripts/gerar-docs.js. Não edite à mão. -->\n\n## Rotas da API\n\nA API tem ${rotas.length} rotas, todas em JSON. "Quem usa" é o perfil que a rota exige.\n\n${textoApi}\n`);

// ---------------------------------------------------------------- testes
const exec = spawnSync(process.execPath, ['--no-warnings', '--test', '--test-reporter=spec'], { cwd: path.join(raiz, 'backend'), encoding: 'utf8' });
const saidaTestes = `${exec.stdout}\n${exec.stderr}`;
const casos = [...saidaTestes.matchAll(/^\s*([✔✖])\s+(.+?)\s+\(([\d.]+)ms\)\s*$/gm)].map((m) => ({ ok: m[1] === '✔', nome: m[2], ms: Number(m[3]) }));
const numero = (rotulo) => Number(new RegExp(`${rotulo}\\s+(\\d+)`).exec(saidaTestes)?.[1] ?? 0);
const total = numero('tests'); const passaram = numero('pass'); const falharam = numero('fail'); const duracao = numero('duration_ms') || casos.reduce((s, c) => s + c.ms, 0);
if (!total) falta.push('não consegui ler o resultado dos testes (rode: cd backend && node --test)');
const quando = new Date().toLocaleString('pt-BR', { dateStyle: 'long', timeStyle: 'short' });
const linhasTestes = casos.map((c, i) => `| ${i + 1} | ${c.nome} | ${c.ok ? 'passou' : '**falhou**'} |`).join('\n');
escrever('gerados/testes.md', `<!-- Gerado por scripts/gerar-docs.js. Não edite à mão. -->\n\n## Resultado da suíte automatizada\n\nSuíte automatizada da API (\`node --test\`, em \`backend/tests\`), executada em ${quando} com Node ${process.versions.node}.\n\n| Total | Passaram | Falharam |\n| --- | --- | --- |\n| ${total} | ${passaram} | ${falharam} |\n\nOs testes sobem a API de verdade (servidor HTTP e banco em memória) e fazem chamadas reais, como o navegador faria.\n\n| # | Cenário testado | Resultado |\n| --- | --- | --- |\n${linhasTestes}\n`);

if (falta.length) {
  console.error('\nFaltam descrições ou há algo errado:\n - ' + falta.join('\n - '));
  process.exit(1);
}
console.log(`\nPronto: ${esquema.length} tabelas, ${rotas.length} rotas, ${total} testes (${passaram} passaram).`);
