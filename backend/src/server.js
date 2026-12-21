import http from 'node:http';
import { exigirNode } from './requisitos.js';

await exigirNode();
// Importados depois da checagem: num Node antigo, importar o banco daria um erro que ninguém entende.
let config;
try {
  ({ config } = await import('./config.js'));
} catch (erro) {
  if (!erro.configInvalida) throw erro;
  console.error(erro.message); // variável de ambiente com valor inválido: diz qual e para sem pilha de erro
  process.exit(1);
}
const { abrirBanco, registrarInicio } = await import('./db.js');
const { iniciarManutencao } = await import('./manutencao.js');
const { criarBackup } = await import('./backup.js');
const { criarApp } = await import('./app.js');

// Hospedagem sem disco persistente: restaura a última cópia do GitHub antes de abrir o banco (só se o banco estiver vazio).
const backup = criarBackup(config.backup);
await backup?.restaurarSeNecessario(config.bancoCaminho);

let db;
try {
  db = abrirBanco(config.bancoCaminho);
} catch (erro) {
  console.error(`Não consegui abrir o banco de dados em ${config.bancoCaminho}.\n${erro.message}`);
  console.error('Se outra cópia do back-end estiver aberta, feche-a e tente de novo.');
  process.exit(1);
}

const inicio = registrarInicio(db);
// Remove posições de sessões encerradas por prazo, inclusive sem consultas ao painel.
const limparLocalizacoes = () => db.prepare('DELETE FROM localizacao_ao_vivo WHERE expira_ms <= ?').run(Date.now());
limparLocalizacoes();
const limpezaLocal = setInterval(limparLocalizacoes, 60_000);
limpezaLocal.unref();
// Uma vez por hora: apaga sessões, códigos de e-mail e convites vencidos (veja manutencao.js).
const pararManutencao = iniciarManutencao(db);
config.banco = { caminho: config.bancoCaminho, criadoEm: inicio.criadoEm, inicios: inicio.inicios };
const servidor = http.createServer(criarApp({ db, config }));
servidor.on('error', (erro) => {
  if (erro.code !== 'EADDRINUSE') throw erro;
  console.error(`A porta ${config.porta} já está em uso, provavelmente por outra cópia do TasKids que ficou aberta.`);
  console.error('Feche o outro terminal (ou encerre esse processo) e rode de novo.');
  process.exit(1);
});
servidor.listen(config.porta, () => {
  console.log(`API em http://localhost:${config.porta}/api (banco: ${config.bancoCaminho})`);
  console.log(config.emailReal
    ? 'E-mail: Brevo configurada.'
    : 'E-mail: SIMULADO (falta BREVO_API_KEY ou EMAIL_REMETENTE). Os códigos de verificação aparecem só aqui no log; ninguém recebe e-mail.');
  console.log(`Banco: ${inicio.contas} conta(s). Criado em ${inicio.criadoEm}; é a ${inicio.inicios}ª vez que o servidor liga com ele.`);
  if (process.env.RENDER && !config.backup.token && !config.bancoCaminho.startsWith('/var/data')) {
    console.warn('ATENÇÃO: o banco NÃO está em /var/data. Na Render, sem disco persistente, as contas somem a cada reinício. Veja docs/PUBLICAR.md.');
  }
  backup?.iniciar(db);
  console.log(config.consultarIA ? `Assistente: OpenAI (${config.openaiModelo}).` : 'Assistente: modo simples (sem OPENAI_API_KEY).');
});

let parando = false;
const parar = async () => {
  if (parando) return;
  parando = true;
  clearInterval(limpezaLocal);
  pararManutencao();
  setTimeout(() => process.exit(1), 25_000).unref(); // última barreira: nunca fica pendurado
  // 1. Para de aceitar conexões novas e espera as requisições em andamento terminarem.
  //    Conexões abertas (keep-alive) seguram o close() para sempre: fecha as paradas já e, passados 8 s, as demais.
  const fechou = new Promise((ok) => servidor.close(ok));
  servidor.closeIdleConnections();
  setTimeout(() => servidor.closeAllConnections(), 8_000).unref();
  await fechou;
  // 2. Só agora, com ninguém mais escrevendo, a cópia final do banco enxerga tudo.
  try {
    await backup?.parar();
  } catch (erro) {
    console.error(`Não consegui fazer a cópia final do banco: ${erro.message}`);
  }
  // 3. Por último, fecha o banco.
  db.close();
  process.exit(0);
};
process.on('SIGINT', parar);
process.on('SIGTERM', parar);
// Erro que ninguém tratou: registra no mesmo formato JSON do log (com a pilha) e sai, para a hospedagem reiniciar em vez de seguir num estado desconhecido.
for (const evento of ['uncaughtException', 'unhandledRejection']) {
  process.on(evento, (erro) => {
    console.error(JSON.stringify({ t: new Date().toISOString(), nivel: 'erro', evento, mensagem: erro?.message ?? String(erro), pilha: erro?.stack }));
    process.exit(1);
  });
}
