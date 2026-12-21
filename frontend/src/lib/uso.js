import { useEffect } from 'react';
import { api } from './api.js';

/** Mede apenas o tempo em que uma página do TasKids está visível. */
export function useTempoUso(ativo) {
  useEffect(() => {
    if (!ativo) return undefined;
    let inicio = document.hidden ? null : Date.now();
    const enviar = () => {
      if (inicio === null) return;
      const fim = Date.now();
      // Depois de suspensão do aparelho, não atribuir todo o intervalo ao uso.
      const de = Math.max(inicio, fim - 15_000);
      inicio = fim;
      if (fim > de) api.tempoUso.registrar(de, fim).catch(() => {});
    };
    const visibilidade = () => {
      if (document.hidden) {
        enviar();
        inicio = null;
      } else {
        inicio = Date.now();
      }
    };
    const relogio = setInterval(enviar, 15_000);
    document.addEventListener('visibilitychange', visibilidade);
    return () => {
      clearInterval(relogio);
      document.removeEventListener('visibilitychange', visibilidade);
    };
  }, [ativo]);
}

export function duracaoUso(segundos) {
  const minutos = Math.floor(segundos / 60);
  if (!minutos) return `${segundos} s`;
  return `${Math.floor(minutos / 60)} h ${String(minutos % 60).padStart(2, '0')} min`;
}

export function csvUso(linhas) {
  const escapar = (v) => `"${String(v).replace(/"/g, '""')}"`;
  return ['Data;Criança;Segundos Android;Segundos iOS manual;Segundos TasKids', ...linhas.map((l) =>
    [l.dia, l.nome, l.aparelhoSegundos ?? '', l.iosSegundos ?? '', l.segundos].map(escapar).join(';'))].join('\r\n');
}
