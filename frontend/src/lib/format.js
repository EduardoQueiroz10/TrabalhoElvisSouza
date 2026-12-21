import { toast } from './bus.js';

export const primeiroNome = (nome) => nome.trim().split(/\s+/)[0];
export const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

export function dataLocal(dias = 0) {
  const d = new Date();
  d.setDate(d.getDate() + dias);
  return d.toLocaleDateString('sv-SE'); // AAAA-MM-DD no fuso do navegador
}

export function quando(iso) {
  const d = new Date(iso);
  const atras = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / 86_400_000);
  const dia = ['Hoje', 'Ontem'][atras] ?? d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  return `${dia}, ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
}

export function prazo(p) {
  if (!p) return 'Sem prazo';
  const curto = `${p.slice(8)}/${p.slice(5, 7)}`;
  if (p === dataLocal()) return 'Para hoje';
  if (p === dataLocal(1)) return 'Para amanhã';
  return p < dataLocal() ? `Atrasada desde ${curto}` : `Até ${curto}`;
}

export const pontos = (n) => (n > 0 ? `+${n}` : String(n));

export async function copiar(texto) {
  try {
    await navigator.clipboard.writeText(texto);
    toast('Link copiado.');
  } catch {
    prompt('Copie o link:', texto);
  }
}
