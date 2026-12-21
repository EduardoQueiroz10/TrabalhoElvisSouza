import { HttpError } from './http.js';
import { limparVencidos } from './seguranca.js';
import { transacao } from './db.js';
import { dia } from './calendario.js';
import { temConsentimento } from './modules/consentimentos.js';
import { proximasPerguntas, resolverContinuidade } from './conversa-topicos.js';
import { sinalDePerigo } from './perigo.js';
import { montarContexto } from './raposinha/contexto.js';
import { instrucaoDaIA } from './raposinha/prompt-ia.js';
import { SOCORRO, sugestoes, respostaLocal } from './raposinha/modo-simples.js';

export { criarConsultaIA } from './ia.js';
export { montarContexto, instrucaoDaIA, sugestoes, respostaLocal };

/**
 * Raposinha, a assistente do TasKids. Tem dois modos:
 *  - IA (OpenAI): quando existe OPENAI_API_KEY e os responsáveis autorizaram. A chave fica só no servidor.
 *  - Simples: sem chave (ou se a OpenAI falhar). Responde por regras, só com os dados da própria conta, de graça e sem enviar nada para fora.
 *
 * Este arquivo cuida da rota, dos limites e do teto diário. O resto fica em raposinha/:
 *  contexto.js (dados da conta), prompt-ia.js (texto da IA) e modo-simples.js (regras do modo simples).
 */

/**
 * Teto diário de chamadas à OpenAI, guardado no banco (reiniciar o servidor não zera): um por família e um do servidor inteiro (família 0).
 * Devolve false quando um dos dois já foi atingido; aí o assistente responde no modo simples. Se a chamada falhar, devolverChamadaIA desfaz a reserva.
 */
const hojeIA = (config) => dia(Date.now(), config.fusoMinutos);
export function reservarChamadaIA(db, config, familiaId) {
  const hoje = hojeIA(config);
  return transacao(db, () => {
    db.prepare('DELETE FROM uso_ia WHERE dia < ?').run(dia(Date.now() - 7 * 86_400_000, config.fusoMinutos));
    const usado = (id) => db.prepare('SELECT chamadas FROM uso_ia WHERE dia = ? AND familia_id = ?').get(hoje, id)?.chamadas ?? 0;
    const estourou = (usada, limite) => limite > 0 && usada >= limite;
    if (estourou(usado(familiaId), config.iaMaxDiaFamilia) || estourou(usado(0), config.iaMaxDiaGeral)) return false;
    for (const id of [familiaId, 0]) {
      db.prepare('INSERT INTO uso_ia (dia, familia_id, chamadas) VALUES (?, ?, 1) ON CONFLICT(dia, familia_id) DO UPDATE SET chamadas = chamadas + 1').run(hoje, id);
    }
    return true;
  });
}
const devolverChamadaIA = (db, config, familiaId) => {
  for (const id of [familiaId, 0]) db.prepare('UPDATE uso_ia SET chamadas = MAX(chamadas - 1, 0) WHERE dia = ? AND familia_id = ?').run(hojeIA(config), id);
};
/** Quantas chamadas à IA o servidor já fez hoje (para o diagnóstico). */
export const chamadasIAHoje = (db, config) => db.prepare('SELECT chamadas FROM uso_ia WHERE dia = ? AND familia_id = 0').get(hojeIA(config))?.chamadas ?? 0;

/** Rota POST /api/ia/chat: usa a IA se houver chave (e o teto do dia não foi atingido) e, se ela falhar, cai no modo simples. */
const limites = new Map(); // usuarioId -> horários dos últimos pedidos
limparVencidos(limites, (horarios) => horarios.every((t) => Date.now() - t >= 60_000));
// O que a IA "lembra" da conversa fica aqui, no servidor: o histórico que vem do navegador pode ter falas da Raposinha inventadas
// e nunca chega à OpenAI. Do navegador só vale o sinal de "conversa nova" (histórico vazio).
const CONVERSA_MS = 30 * 60_000;
const conversas = new Map(); // usuarioId -> { msgs: [{ role, content }], ate }
limparVencidos(conversas, (c) => c.ate <= Date.now());
const memoriaIA = (usuarioId) => {
  const c = conversas.get(usuarioId);
  return c && c.ate > Date.now() ? c.msgs : [];
};
const lembrarIA = (usuarioId, pergunta, resposta) =>
  conversas.set(usuarioId, { msgs: [...memoriaIA(usuarioId), { role: 'user', content: pergunta }, { role: 'assistant', content: resposta }].slice(-8), ate: Date.now() + CONVERSA_MS });
export function criarRotaChat() {
  return async ({ db, config, usuario, body }) => {
    const agora = Date.now();
    const recentes = (limites.get(usuario.id) ?? []).filter((t) => agora - t < 60_000);
    if (recentes.length >= 12) throw new HttpError(429, 'Você enviou muitas mensagens. Espere um minutinho e tente de novo.');
    limites.set(usuario.id, [...recentes, agora]);

    const pergunta = String(body.mensagem ?? '').trim();
    if (!pergunta || pergunta.length > 1000) throw new HttpError(400, 'Escreva uma mensagem de até 1000 caracteres.');
    const contexto = montarContexto(db, usuario);
    // Sinal de perigo numa mensagem de criança: socorro direto, sem chamar a OpenAI (o texto nem sai do servidor) e sem gastar o teto do dia.
    if (usuario.papel === 'crianca' && sinalDePerigo(pergunta)) {
      return { resposta: SOCORRO, modo: 'simples', sugestoes: sugestoes(contexto) };
    }
    // O histórico que vem do navegador só alimenta o modo simples (continuidade de assunto, sem enviar nada para fora).
    const historico = Array.isArray(body.historico) ? body.historico.slice(-8).map((m) => ({
      role: m?.role === 'assistant' ? 'assistant' : 'user',
      content: String(m?.content ?? '').slice(0, 1000),
    })) : [];

    // Só vai para a OpenAI se os responsáveis da família autorizaram; sem isso, o modo simples responde e nada sai do servidor.
    if (config.consultarIA && temConsentimento(db, usuario.familiaId, 'ia')) {
      if (reservarChamadaIA(db, config, usuario.familiaId)) {
        try {
          if (!historico.length) conversas.delete(usuario.id); // o site abriu uma conversa nova
          const resposta = await config.consultarIA({ instrucao: instrucaoDaIA(contexto), historico: memoriaIA(usuario.id), pergunta });
          lembrarIA(usuario.id, pergunta, resposta);
          return { resposta, modo: 'ia', sugestoes: sugestoes(contexto) };
        } catch (erro) {
          devolverChamadaIA(db, config, usuario.familiaId); // a chamada não deu certo: não gasta o teto da família
          console.error(`[ia] ${erro.message} Usando o modo simples.`);
        }
      } else {
        console.warn(`[ia] Teto diário de chamadas atingido (família ${usuario.familiaId}). Usando o modo simples até amanhã.`);
      }
    }
    const perguntaResolvida = resolverContinuidade(pergunta, historico);
    const proximas = proximasPerguntas(perguntaResolvida, usuario.papel);
    return {
      resposta: respostaLocal(contexto, perguntaResolvida),
      modo: 'simples',
      sugestoes: [...new Set([...proximas, ...sugestoes(contexto)])].slice(0, 3),
    };
  };
}

/** Perguntas prontas para mostrar assim que a conversa abre (antes de qualquer resposta). */
export const rotaSugestoes = ({ db, usuario }) => ({ sugestoes: sugestoes(montarContexto(db, usuario)) });
