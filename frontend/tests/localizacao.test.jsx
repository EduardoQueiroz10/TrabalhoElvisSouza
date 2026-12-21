/**
 * Localização ao vivo no navegador: compartilhar a própria posição (GPS simulado), receber as posições em tempo real
 * (com a consulta de 10 em 10 s como plano B) e o mapa de verdade (Leaflet) recebendo os marcadores.
 */
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/lib/api.js', () => ({
  api: { localizacao: { iniciar: vi.fn(), ponto: vi.fn(), parar: vi.fn(), listar: vi.fn(), aoVivo: vi.fn(), encerrar: vi.fn() } },
  destravar: vi.fn(),
}));
// O jsdom não declara suporte a SVG e o Leaflet só desenha o círculo de precisão quando declara: o navegador de verdade declara.
SVGElement.prototype.createSVGRect ??= () => ({});
const { api } = await import('../src/lib/api.js');
const { sessao } = await import('../src/lib/base.js');
const { iniciarCompartilhamento, pararCompartilhamento, _reiniciar, usePosicoes } = await import('../src/lib/localizacao.js');
const { default: CompartilharLocalizacao } = await import('../src/components/CompartilharLocalizacao.jsx');
const { default: MapaAoVivo } = await import('../src/components/MapaAoVivo.jsx');
const { renderHook } = await import('@testing-library/react');

const posicao = (latitude, longitude, accuracy = 9) => ({ coords: { latitude, longitude, accuracy } });
let gps; // o "aparelho": guarda quem está ouvindo para o teste mandar posições
beforeEach(() => {
  vi.clearAllMocks();
  gps = { ouvinte: null, apagados: [], leitura: (ok) => ok(posicao(-6.84, -35.71)) };
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: {
      getCurrentPosition: (ok, falha) => gps.leitura(ok, falha),
      watchPosition: (ok) => { gps.ouvinte = ok; return 77; },
      clearWatch: (id) => gps.apagados.push(id),
    },
  });
  sessao.guardar?.({ token: 't', usuario: { id: 5, papel: 'crianca', nome: 'Lucas' }, familia: { id: 1, nome: 'F' } });
  api.localizacao.iniciar.mockResolvedValue({ sessao: 'S1', expira: Date.now() + 3_600_000 });
  api.localizacao.ponto.mockResolvedValue({ ok: true });
  api.localizacao.parar.mockResolvedValue({ ok: true });
});
afterEach(() => { act(() => { _reiniciar(); }); vi.useRealTimers(); });

describe('compartilhar a própria localização', () => {
  it('pede o GPS, abre a sessão, envia a primeira posição e para ao tocar em Parar', async () => {
    render(<CompartilharLocalizacao />);
    await userEvent.click(screen.getByRole('button', { name: 'Compartilhar minha localização' }));
    expect(await screen.findByText('Compartilhando agora')).toBeTruthy();
    expect(api.localizacao.iniciar).toHaveBeenCalledOnce();
    expect(api.localizacao.ponto).toHaveBeenCalledWith({ sessao: 'S1', latitude: -6.84, longitude: -35.71, precisao: 9 });

    await userEvent.click(screen.getByRole('button', { name: 'Parar de compartilhar' }));
    await waitFor(() => expect(api.localizacao.parar).toHaveBeenCalledWith('S1'));
    expect(gps.apagados).toEqual([77]); // o GPS do navegador foi desligado
    expect(screen.getByRole('button', { name: 'Compartilhar minha localização' })).toBeTruthy();
  });

  it('se a pessoa nega a permissão do navegador, nada é aberto no servidor e a mensagem explica o que fazer', async () => {
    gps.leitura = (ok, falha) => falha({ code: 1 });
    render(<CompartilharLocalizacao />);
    await userEvent.click(screen.getByRole('button', { name: 'Compartilhar minha localização' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/Libere a localização/);
    expect(api.localizacao.iniciar).not.toHaveBeenCalled();
  });

  it('bloqueio (família sem autorização): explica e deixa o botão desligado', () => {
    render(<CompartilharLocalizacao bloqueio="Seus responsáveis ainda não liberaram este recurso." />);
    expect(screen.getByText(/ainda não liberaram/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Compartilhar minha localização' }).disabled).toBe(true);
  });

  it('manda no máximo uma posição a cada 5 s, repete a última parado no lugar e avisa quando o servidor encerra', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'setInterval', 'clearTimeout', 'clearInterval', 'Date'] });
    await act(async () => { await iniciarCompartilhamento(); });
    expect(api.localizacao.ponto).toHaveBeenCalledTimes(1);

    await act(async () => { gps.ouvinte(posicao(-6.85, -35.72)); }); // 0 s depois: ignorada
    expect(api.localizacao.ponto).toHaveBeenCalledTimes(1);
    await act(async () => { await vi.advanceTimersByTimeAsync(6_000); gps.ouvinte(posicao(-6.86, -35.73)); }); // passou de 5 s
    expect(api.localizacao.ponto).toHaveBeenCalledTimes(2);
    expect(api.localizacao.ponto).toHaveBeenLastCalledWith({ sessao: 'S1', latitude: -6.86, longitude: -35.73, precisao: 9 });

    await act(async () => { await vi.advanceTimersByTimeAsync(31_000); }); // parado: o aparelho não avisa, o site repete a última posição
    expect(api.localizacao.ponto).toHaveBeenCalledTimes(3);
    expect(api.localizacao.ponto).toHaveBeenLastCalledWith({ sessao: 'S1', latitude: -6.86, longitude: -35.73, precisao: 9 });

    api.localizacao.ponto.mockRejectedValueOnce(new Error('O compartilhamento terminou.')); // um responsável encerrou
    await act(async () => { await vi.advanceTimersByTimeAsync(31_000); });
    expect(api.localizacao.parar).not.toHaveBeenCalled(); // o servidor já sabe
    expect(gps.apagados).toEqual([77]);
    const { useCompartilhamento } = await import('../src/lib/localizacao.js');
    const { result } = renderHook(() => useCompartilhamento());
    expect([result.current.fase, result.current.aviso]).toEqual(['parado', 'O compartilhamento terminou.']);
  });

  it('queda de rede não derruba o compartilhamento: segue tentando', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'setInterval', 'clearTimeout', 'clearInterval', 'Date'] });
    await act(async () => { await iniciarCompartilhamento(); });
    api.localizacao.ponto.mockRejectedValueOnce(new Error('Não consegui falar com o servidor.'));
    await act(async () => { await vi.advanceTimersByTimeAsync(31_000); });
    expect(gps.apagados).toEqual([]); // continua ligado
    await act(async () => { await vi.advanceTimersByTimeAsync(31_000); });
    expect(api.localizacao.ponto).toHaveBeenCalledTimes(3);
    await act(async () => { await pararCompartilhamento(); });
  });
});

describe('posições em tempo real', () => {
  it('mostra cada evento do fluxo assim que chega', async () => {
    let entregar;
    api.localizacao.aoVivo.mockImplementation((cb) => { entregar = cb; return new Promise(() => {}); });
    const { result, unmount } = renderHook(() => usePosicoes());
    expect(result.current.pessoas).toBeNull();
    await act(async () => { entregar({ pessoas: [{ id: 1, nome: 'Ana', latitude: 1, longitude: 2 }] }); });
    expect([result.current.pessoas[0].nome, result.current.aoVivo]).toEqual(['Ana', true]);
    await act(async () => { entregar({ pessoas: [{ id: 1, nome: 'Ana', latitude: 3, longitude: 4 }] }); });
    expect(result.current.pessoas[0].latitude).toBe(3);
    unmount();
  });

  it('se o fluxo cai, consulta a lista a cada 10 s e tenta reabrir o fluxo', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    api.localizacao.aoVivo.mockRejectedValue(new Error('caiu'));
    api.localizacao.listar.mockResolvedValue({ pessoas: [{ id: 1, nome: 'Ana', latitude: 1, longitude: 2 }] });
    const { result, unmount } = renderHook(() => usePosicoes());
    await act(async () => { await vi.advanceTimersByTimeAsync(0); });
    expect([result.current.aoVivo, result.current.pessoas[0].nome]).toEqual([false, 'Ana']);
    expect(api.localizacao.aoVivo).toHaveBeenCalledTimes(1);
    await act(async () => { await vi.advanceTimersByTimeAsync(10_000); });
    expect(api.localizacao.aoVivo).toHaveBeenCalledTimes(2);
    expect(api.localizacao.listar).toHaveBeenCalledTimes(2);
    unmount();
  });
});

describe('mapa (Leaflet de verdade)', () => {
  const ana = { id: 1, nome: 'Ana', papel: 'crianca', estado: 'ao-vivo', latitude: -6.84, longitude: -35.71, precisao: 10, eu: false };
  it('um marcador por pessoa com posição, nome como texto, e o marcador some quando a pessoa para', () => {
    const { container, rerender } = render(<MapaAoVivo pessoas={[ana, { id: 2, nome: '<img src=x onerror=alert(1)>', papel: 'responsavel', estado: 'desatualizado', latitude: -6.9, longitude: -35.8, precisao: 30, eu: true }, { id: 3, nome: 'Bia', papel: 'crianca', estado: 'inativo', latitude: null, longitude: null, eu: false }]} />);
    expect(container.querySelectorAll('.pino')).toHaveLength(2); // a Bia não compartilha: sem marcador
    expect(container.querySelector('.pino-crianca.pino-ao-vivo').textContent).toBe('A');
    expect(container.querySelector('.pino-responsavel.pino-desatualizado')).toBeTruthy();
    expect(container.querySelector('.leaflet-tooltip img')).toBeNull(); // o nome nunca vira HTML
    expect(container.textContent).toContain('(você)');
    expect(screen.queryByText(/Ninguém está compartilhando/)).toBeNull();

    rerender(<MapaAoVivo pessoas={[{ ...ana, latitude: -6.85, longitude: -35.72 }]} />); // andou, e o outro parou
    expect(container.querySelectorAll('.pino')).toHaveLength(1);
    rerender(<MapaAoVivo pessoas={[]} />);
    expect(container.querySelectorAll('.pino')).toHaveLength(0);
    expect(screen.getByText(/Ninguém está compartilhando/)).toBeTruthy();
  });

  it('as imagens do mapa vêm do OpenStreetMap com a atribuição obrigatória', () => {
    const { container } = render(<MapaAoVivo pessoas={[]} />);
    expect(container.querySelector('.leaflet-control-attribution a[href*="openstreetmap.org/copyright"]')).toBeTruthy();
  });
});
