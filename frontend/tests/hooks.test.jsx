import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { EVENTO_ATUALIZAR, useAcao, useDados } from '../src/lib/hooks.js';

function promessaControlada() {
  let resolver;
  const promessa = new Promise((resolve) => { resolver = resolve; });
  return { promessa, resolver };
}

describe('recargas e ações', () => {
  it('mantém a resposta mais recente quando recargas terminam fora de ordem', async () => {
    const primeira = promessaControlada();
    const segunda = promessaControlada();
    const carregar = vi.fn().mockReturnValueOnce(primeira.promessa).mockReturnValueOnce(segunda.promessa);
    const { result } = renderHook(() => useDados(carregar));
    act(() => { document.dispatchEvent(new Event(EVENTO_ATUALIZAR)); });
    await act(async () => { segunda.resolver('nova'); });
    expect(result.current[0]).toBe('nova');
    await act(async () => { primeira.resolver('antiga'); });
    expect(result.current[0]).toBe('nova');
  });

  it('evita executar duas ações simultâneas', async () => {
    const pendente = promessaControlada();
    const acao = vi.fn(() => pendente.promessa);
    const { result } = renderHook(() => useAcao());
    let primeira;
    act(() => {
      primeira = result.current[1](acao);
      result.current[1](acao);
    });
    expect(acao).toHaveBeenCalledTimes(1);
    expect(result.current[0]).toBe(true);
    await act(async () => { pendente.resolver(); await primeira; });
    await waitFor(() => expect(result.current[0]).toBe(false));
  });
});
