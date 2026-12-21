import { tocar } from './som.js';

/** Chuva de emojis (some sozinha). Quem pede menos movimento no sistema não vê. */
export function comemorar(emojis = ['⭐', '🪙', '🎉', '✨'], som = 'moeda') {
  tocar(som);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const festa = Array.from({ length: 24 }, (_, i) => {
    const el = document.createElement('span');
    el.className = 'confete';
    el.setAttribute('aria-hidden', 'true');
    el.style.cssText = `left:${Math.random() * 100}%;animation-delay:${Math.random() * 0.5}s`;
    el.textContent = emojis[i % emojis.length];
    return el;
  });
  document.body.append(...festa);
  setTimeout(() => festa.forEach((f) => f.remove()), 2500);
}
