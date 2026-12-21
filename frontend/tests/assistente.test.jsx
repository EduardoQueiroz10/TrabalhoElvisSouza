import { act, fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import AssistenteIA from '../src/components/AssistenteIA.jsx';

const conversar = vi.hoisted(() => vi.fn());
vi.mock('../src/lib/api.js', () => ({ api: { ia: { conversar } } }));
vi.mock('../src/lib/base.js', () => ({ sessao: { usuario: { nome: 'Ana', papel: 'crianca' } } }));
vi.mock('../src/components/ui.jsx', () => ({ BotaoOuvir: () => null }));

it('ignora respostas da conversa anterior ao recomeçar', async () => {
  let resolver;
  conversar.mockReturnValueOnce(new Promise((resolve) => { resolver = resolve; }));
  render(<AssistenteIA />);
  fireEvent.click(screen.getByText('🦊 Ajuda IA'));
  fireEvent.click(screen.getByText('Quantas moedas eu tenho?'));
  fireEvent.click(screen.getByLabelText('Começar uma conversa nova'));
  await act(async () => { resolver({ resposta: 'Resposta antiga', modo: 'simples' }); });
  expect(screen.queryByText('Resposta antiga')).toBeNull();
  expect(screen.getByLabelText('Sua mensagem').disabled).toBe(false);
});
