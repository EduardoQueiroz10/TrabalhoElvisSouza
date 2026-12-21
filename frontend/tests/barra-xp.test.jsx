import React from 'react';
import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { BarraXp } from '../src/components/ui.jsx';

test('limita progresso acima do total', () => {
  render(<BarraXp rotulo="Meta" valor={15} total={10} />);
  expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('10');
});
test('aceita total zero sem produzir largura inválida', () => {
  render(<BarraXp rotulo="Meta" valor={0} total={0} />);
  const barra = screen.getByRole('progressbar');
  expect(barra.getAttribute('aria-valuemax')).toBe('1');
  expect(barra.firstChild.style.width).toBe('0%');
});
test('limita valores negativos', () => {
  render(<BarraXp rotulo="Meta" valor={-3} total={10} />);
  expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('0');
});
