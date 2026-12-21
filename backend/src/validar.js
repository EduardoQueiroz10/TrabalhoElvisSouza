import { HttpError } from './http.js';

const invalido = (mensagem) => new HttpError(400, mensagem);
const vazio = (v) => v == null || v === '';

export function texto(valor, campo, { min = 1, max = 120, opcional = false } = {}) {
  if (vazio(valor) && opcional) return null;
  if (vazio(valor)) throw invalido(`${campo} é obrigatório.`);
  if (typeof valor !== 'string') throw invalido(`${campo} precisa ser um texto.`);
  const limpo = valor.trim();
  if (opcional && !limpo) return null;
  if (limpo.length < min || limpo.length > max) throw invalido(`${campo} deve ter entre ${min} e ${max} caracteres.`);
  return limpo;
}

export function inteiro(valor, campo, { min = 0, max = 1_000_000, opcional = false } = {}) {
  if (vazio(valor) && opcional) return null;
  if (vazio(valor)) throw invalido(`${campo} é obrigatório.`);
  const n = typeof valor === 'string' && valor.trim() ? Number(valor) : valor;
  if (!Number.isInteger(n) || n < min || n > max) throw invalido(`${campo} deve ser um número inteiro entre ${min} e ${max}.`);
  return n;
}

export function email(valor) {
  const v = texto(valor, 'E-mail', { max: 254 }).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) throw invalido('E-mail inválido.');
  return v;
}

export function data(valor, campo) {
  if (vazio(valor)) return null;
  const ok = typeof valor === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(valor) && !Number.isNaN(Date.parse(valor))
    && new Date(`${valor}T00:00:00Z`).toISOString().slice(0, 10) === valor;
  if (!ok) throw invalido(`${campo} deve estar no formato AAAA-MM-DD.`);
  return valor;
}

/** Foto de perfil ou foto-prova: data URL de um JPEG pequeno (o site reduz a imagem antes de enviar). null remove. */
export function imagem(valor, max = 60_000) {
  if (valor === null) return null;
  if (typeof valor !== 'string' || valor.length > max || !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(valor)) {
    throw invalido('Foto inválida. Envie uma imagem JPG pequena.');
  }
  return valor;
}

/** Bichinhos que a criança pode usar no lugar da foto. Mantenha igual à lista de frontend/src/lib/emoji.js. */
export const AVATARES = ['🦊', '🐱', '🐶', '🐼', '🦁', '🐸', '🐵', '🐰', '🦄', '🐯', '🐨', '🐙', '🐧', '🦉', '🐢', '🐬'];
export function avatar(valor) {
  if (valor === null) return null;
  if (!AVATARES.includes(valor)) throw invalido('Avatar inválido.');
  return valor;
}

/** Dias da semana de uma repetição: lista de 0 (domingo) a 6 (sábado), sem repetir. */
export function diasDaSemana(valor) {
  const lista = Array.isArray(valor) ? [...new Set(valor)].sort() : null;
  if (!lista?.length || !lista.every((d) => Number.isInteger(d) && d >= 0 && d <= 6)) throw invalido('Escolha pelo menos um dia da semana.');
  return lista;
}

export const booleano = (v) => v === true || v === 'true' || v === 1;

/** Converte o :id da URL. Id inválido vira 404, como se o registro não existisse. */
export function idDe(valor) {
  const n = Number(valor);
  if (!Number.isInteger(n) || n < 1) throw new HttpError(404, 'Registro não encontrado.');
  return n;
}
