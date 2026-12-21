import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';

// Versões recentes do Node expõem localStorage sem uma implementação ativa.
function armazenamentoEmMemoria() {
  const itens = new Map();
  return {
    get length() { return itens.size; },
    key: (i) => [...itens.keys()][i] ?? null,
    getItem: (chave) => itens.get(String(chave)) ?? null,
    setItem: (chave, valor) => { itens.set(String(chave), String(valor)); },
    removeItem: (chave) => { itens.delete(String(chave)); },
    clear: () => { itens.clear(); },
  };
}
for (const nome of ['localStorage', 'sessionStorage']) {
  if (!globalThis[nome]) Object.defineProperty(globalThis, nome, { configurable: true, value: armazenamentoEmMemoria() });
}

// O jsdom não implementa algumas partes do navegador que as telas usam.
HTMLDialogElement.prototype.showModal ??= function showModal() { this.open = true; };
HTMLDialogElement.prototype.close ??= function close() { this.open = false; this.dispatchEvent(new Event('close')); };
Element.prototype.scrollIntoView ??= () => {};
window.matchMedia ??= () => ({ matches: true, addEventListener() {}, removeEventListener() {} });

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  localStorage.clear();
});
