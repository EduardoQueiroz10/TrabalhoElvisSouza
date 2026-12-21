/**
 * Faxina do banco: apaga o que já venceu e não serve mais, para dado pessoal não ficar parado.
 * (Os códigos de cadastro guardam nome, e-mail, crianças e hash da senha de quem nunca confirmou o e-mail.)
 */
const DIA_MS = 86_400_000;

/** Apaga o que venceu. Devolve quantas linhas saíram de cada tabela. `quando` existe para os testes. */
export function manutencao(db, quando = Date.now()) {
  const agora = new Date(quando).toISOString();
  const apagar = (sql, ...args) => Number(db.prepare(sql).run(...args).changes);
  return {
    sessoes: apagar('DELETE FROM sessoes WHERE expira_em <= ?', agora),
    codigosEmail: apagar('DELETE FROM codigos_email WHERE expira_em <= ?', agora),
    // Convite vencido fica 30 dias, caso a tela do responsável ainda mostre "venceu"; o LIKE protege contra datas fora do padrão ISO.
    convites: apagar("DELETE FROM convites WHERE expira_em LIKE '____-__-__T%' AND expira_em <= ?", new Date(quando - 30 * DIA_MS).toISOString()),
  };
}

/** Roda a faxina agora e a cada hora. Devolve a função que para o relógio. Um erro vira linha de log; nunca derruba o servidor. */
export function iniciarManutencao(db, intervaloMs = 3_600_000) {
  const rodar = () => {
    try {
      const apagados = manutencao(db);
      if (Object.values(apagados).some(Boolean)) console.log(JSON.stringify({ t: new Date().toISOString(), nivel: 'info', evento: 'manutencao', apagados }));
    } catch (erro) {
      console.error(JSON.stringify({ t: new Date().toISOString(), nivel: 'erro', evento: 'manutencao', mensagem: erro.message }));
    }
  };
  rodar();
  const relogio = setInterval(rodar, intervaloMs);
  relogio.unref();
  return () => clearInterval(relogio);
}
