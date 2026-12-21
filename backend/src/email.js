import { HttpError } from './http.js';

const dicaBrevo = (status) => ({
  400: 'DICA: o e-mail remetente (EMAIL_REMETENTE) precisa estar verificado na Brevo, em Senders, Domains & Dedicated IPs.',
  401: 'DICA: a chave BREVO_API_KEY está errada, ou a Brevo bloqueou o endereço de onde o servidor envia. Confira em Security > Authorised IPs e desative o bloqueio.',
  403: 'DICA: a conta da Brevo ainda não foi liberada para enviar e-mails (veja o aviso no painel da Brevo).',
  429: 'DICA: o limite diário de e-mails da Brevo acabou.',
}[status] ?? 'DICA: veja o painel da Brevo em Transactional > Logs.');

/**
 * Devolve enviar({ para, assunto, texto }). Com BREVO_API_KEY manda o e-mail de verdade (API HTTP da Brevo, sem
 * biblioteca extra). Sem a chave, só imprime no terminal: serve para testar no seu computador, nunca para o site no ar.
 */
export function criarEnviador({ emailChave, emailRemetente, emailNome }) {
  if (!emailChave || !emailRemetente) {
    return async ({ para, assunto, texto }) => console.log(`\n[e-mail simulado] para ${para}\n${assunto}\n${texto}\n`);
  }
  return async ({ para, assunto, texto }) => {
    let resposta;
    try {
      resposta = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: { 'api-key': emailChave, 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          sender: { name: emailNome, email: emailRemetente },
          to: [{ email: para }],
          subject: assunto,
          textContent: texto,
        }),
        signal: AbortSignal.timeout(10_000),
      });
    } catch (erro) {
      console.error('Falha ao falar com a Brevo:', erro.message);
      throw new HttpError(502, 'Não consegui enviar o e-mail agora. Tente de novo em instantes.');
    }
    if (!resposta.ok) {
      console.error(`A Brevo recusou o envio (${resposta.status}): ${await resposta.text().catch(() => '')}\n${dicaBrevo(resposta.status)}`);
      throw new HttpError(502, 'Não consegui enviar o e-mail agora. Tente de novo em instantes.');
    }
  };
}
