import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { sessao } from './base.js';
import { toast } from './bus.js';

/** A sessão do navegador (token, usuário e família). Muda quando a pessoa entra, sai ou troca de casa. */
export const useSessao = () => useSyncExternalStore(sessao.assinar, () => sessao.dados);

/** Evento que o topo dispara quando algo mudou no servidor (tarefa nova, moedas, mensagem...). */
export const EVENTO_ATUALIZAR = 'taskids:atualizar';

/**
 * Carrega dados quando a tela abre e de novo quando o topo avisa que algo mudou.
 * Devolve [dados, recarregar]. Erros viram um aviso na tela.
 */
export function useDados(carregar, { aoAtualizar = true } = {}) {
  const [dados, setDados] = useState(null);
  const ref = useRef(carregar);
  const versao = useRef(0);
  ref.current = carregar;
  const recarregar = useCallback(async () => {
    const atual = ++versao.current;
    try {
      const resultado = await ref.current();
      if (atual === versao.current) setDados(resultado);
    } catch (erro) {
      if (atual === versao.current) toast(erro.message, 'erro');
    }
  }, []);
  useEffect(() => {
    recarregar();
    return () => { versao.current++; };
  }, [recarregar]);
  useEffect(() => {
    if (!aoAtualizar) return undefined;
    const ouvir = () => { recarregar(); };
    document.addEventListener(EVENTO_ATUALIZAR, ouvir);
    return () => document.removeEventListener(EVENTO_ATUALIZAR, ouvir);
  }, [recarregar, aoAtualizar]);
  return [dados, recarregar];
}

/** Roda uma ação assíncrona bloqueando clique duplo e mostrando o erro da API num aviso. */
export function useAcao() {
  const [ocupado, setOcupado] = useState(false);
  const executando = useRef(false);
  const rodar = useCallback(async (fn) => {
    if (executando.current) return undefined;
    executando.current = true;
    setOcupado(true);
    try {
      return await fn();
    } catch (erro) {
      toast(erro.message, 'erro');
      return undefined;
    } finally {
      executando.current = false;
      setOcupado(false);
    }
  }, []);
  return [ocupado, rodar];
}

/** Valor que aparece só depois de um tempo parado (usado para esperar a voz carregar, por exemplo). */
export function useAoMontar(fn) {
  useEffect(fn, []); // eslint-disable-line react-hooks/exhaustive-deps
}

/** Título da aba do navegador. */
export function useTitulo(texto) {
  useEffect(() => { document.title = `TasKids | ${texto}`; }, [texto]);
}
