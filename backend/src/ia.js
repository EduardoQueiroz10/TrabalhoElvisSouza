import { HttpError } from './http.js';

/** Devolve consultar({ instrucao, historico, pergunta }) -> texto, ou null se não há chave (aí vale o modo simples). */
export function criarConsultaIA({ chave, modelo }) {
  if (!chave) return null;
  return async ({ instrucao, historico, pergunta }) => {
    let resposta;
    try {
      resposta = await fetch('https://api.openai.com/v1/responses', {
        method: 'POST',
        headers: { Authorization: `Bearer ${chave}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: modelo, instructions: instrucao, input: [...historico, { role: 'user', content: pergunta }], max_output_tokens: 400 }),
        signal: AbortSignal.timeout(20_000),
      });
    } catch (erro) {
      throw new HttpError(502, `Falha ao falar com a OpenAI: ${erro.message}`);
    }
    if (!resposta.ok) throw new HttpError(502, `A OpenAI recusou o pedido (${resposta.status}). ${dicaOpenAI(resposta.status)}`);
    const dados = await resposta.json();
    const texto = dados.output?.flatMap((item) => item.content ?? []).find((item) => item.type === 'output_text')?.text;
    if (!texto) throw new HttpError(502, 'A resposta da OpenAI veio vazia.');
    return texto;
  };
}

const dicaOpenAI = (status) => ({
  401: 'A chave OPENAI_API_KEY está errada ou foi revogada.',
  402: 'A conta da OpenAI está sem crédito.',
  429: 'Limite de uso ou crédito esgotado na conta da OpenAI.',
  404: 'O modelo escolhido em OPENAI_MODEL não existe para essa conta.',
}[status] ?? '');
