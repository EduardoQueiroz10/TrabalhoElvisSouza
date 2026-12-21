export const DIA = 86_400_000;

/** Data local (AAAA-MM-DD) de um instante em ms, no fuso dado em minutos. */
export const dia = (ms, fuso = 0) => new Date(ms + fuso * 60_000).toISOString().slice(0, 10);

/** Dias seguidos com tarefa aprovada, até hoje (ou até ontem, se hoje ainda não teve). */
export function sequencia(lista, fuso) {
  const dias = new Set(lista.map((a) => dia(Date.parse(a.decididaEm), fuso)));
  let d = dia(Date.now(), fuso);
  if (!dias.has(d)) d = dia(Date.parse(d) - DIA);
  let n = 0;
  for (; dias.has(d); d = dia(Date.parse(d) - DIA)) n++;
  return n;
}
