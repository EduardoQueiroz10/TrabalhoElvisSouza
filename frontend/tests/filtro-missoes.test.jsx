import React, { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'vitest';
import { FiltroMissoes, FILTROS_MISSOES } from '../src/components/FiltroMissoes.jsx';

const tarefas = [{ status: 'pendente' }, { status: 'negada' }, { status: 'aguardando' }, { status: 'aprovada' }];
function Exemplo() {
  const [filtro, setFiltro] = useState('todas');
  return <FiltroMissoes tarefas={tarefas} filtro={filtro} aoMudar={setFiltro} />;
}
test('conta missões por situação, incluindo as que precisam ser refeitas', () => {
  expect(FILTROS_MISSOES.map((f) => tarefas.filter(f.status).length)).toEqual([4, 2, 1, 1]);
});
test('permite selecionar um filtro pelo teclado', async () => {
  const usuario = userEvent.setup();
  render(<Exemplo />);
  const botao = screen.getByRole('button', { name: /Para fazer/ });
  botao.focus();
  await usuario.keyboard('{Enter}');
  expect(botao.getAttribute('aria-pressed')).toBe('true');
  expect(screen.getByRole('button', { name: /Todas/ }).getAttribute('aria-pressed')).toBe('false');
});
