/**
 * Quem está com o mapa aberto, por família. Cada assinante é uma função que recalcula o que aquela pessoa pode ver e envia.
 * Tudo em memória, num único processo: quando alguém compartilha, para ou perde a autorização, `publicar` acorda só a família afetada.
 * (Se o servidor um dia rodar em mais de uma cópia, o pulso periódico de cada fluxo continua entregando a posição, só que com alguns segundos de atraso.)
 */
const assinantes = new Map(); // familiaId -> Set<() => void>

/** Registra um assinante e devolve a função que o remove. */
export function assinar(familiaId, atualizar) {
  const grupo = assinantes.get(familiaId) ?? new Set();
  grupo.add(atualizar);
  assinantes.set(familiaId, grupo);
  return () => {
    grupo.delete(atualizar);
    if (!grupo.size && assinantes.get(familiaId) === grupo) assinantes.delete(familiaId);
  };
}

/** Avisa todos os mapas abertos da família de que algo mudou. Um assinante com defeito não atrapalha os outros. */
export function publicar(familiaId) {
  for (const atualizar of [...(assinantes.get(familiaId) ?? [])]) {
    try { atualizar(); } catch { /* conexão que caiu: o fluxo se limpa sozinho */ }
  }
}

export const quantosAssinantes = (familiaId) => assinantes.get(familiaId)?.size ?? 0;
