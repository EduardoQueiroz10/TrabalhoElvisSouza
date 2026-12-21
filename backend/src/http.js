export class HttpError extends Error {
  constructor(status, mensagem) {
    super(mensagem);
    this.status = status;
  }
}

/**
 * IP de quem fez o pedido. Atrás de proxy (Render), o endereço da conexão é o do proxy e o IP real vem em X-Forwarded-For.
 * Cada proxy confiável ACRESCENTA no fim da lista o IP de quem falou com ele; o começo da lista o próprio cliente pode forjar.
 * Por isso contamos de trás para frente: saltos = quantos proxies seus ficam entre o visitante e o servidor (0 = nenhum, ignora o cabeçalho).
 * `true` vale como 1.
 */
export const ipDe = (req, saltos) => {
  const n = saltos === true ? 1 : Number(saltos) || 0;
  if (n > 0) {
    const lista = String(req.headers['x-forwarded-for'] ?? '').split(',').map((s) => s.trim()).filter(Boolean);
    const ip = lista[lista.length - n];
    if (ip) return ip;
  }
  return req.socket.remoteAddress;
};

export class Resposta {
  constructor(status, corpo) {
    this.status = status;
    this.corpo = corpo;
  }
}
/** Uma rota devolve isto quando já escreveu a resposta sozinha (ex.: fluxo de eventos que fica aberto). */
export const FLUXO = Symbol('fluxo');
export const criado = (corpo) => new Resposta(201, corpo);
export const semConteudo = () => new Resposta(204);

export function enviar(res, status, corpo) {
  if (corpo === undefined) return res.writeHead(status).end();
  const texto = JSON.stringify(corpo);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(texto) }).end(texto);
}

export async function lerJson(req, limite = 150_000) {
  const partes = [];
  let tamanho = 0;
  for await (const parte of req) {
    tamanho += parte.length;
    if (tamanho > limite) throw new HttpError(413, 'Requisição grande demais.');
    partes.push(parte);
  }
  if (!partes.length) return {};
  try {
    const valor = JSON.parse(Buffer.concat(partes).toString('utf8'));
    if (valor === null || typeof valor !== 'object' || Array.isArray(valor)) throw new Error();
    return valor;
  } catch {
    throw new HttpError(400, 'O corpo da requisição precisa ser um JSON válido.');
  }
}

/** Roteador mínimo: router.get('/api/x/:id', middleware, handler). */
export function criarRouter() {
  const rotas = [];
  const registrar = (metodo) => (caminho, ...handlers) => {
    const chaves = [];
    const regex = new RegExp(`^${caminho.replace(/:(\w+)/g, (_, k) => (chaves.push(k), '([^/]+)'))}/?$`);
    rotas.push({ metodo, regex, chaves, handlers });
  };
  return {
    get: registrar('GET'),
    post: registrar('POST'),
    patch: registrar('PATCH'),
    delete: registrar('DELETE'),
    achar(metodo, caminho) {
      const doCaminho = rotas.filter((r) => r.regex.test(caminho));
      const rota = doCaminho.find((r) => r.metodo === metodo);
      if (!rota) throw new HttpError(doCaminho.length ? 405 : 404, doCaminho.length ? 'Método não permitido.' : 'Rota não encontrada.');
      try {
        const m = rota.regex.exec(caminho);
        return { handlers: rota.handlers, params: Object.fromEntries(rota.chaves.map((k, i) => [k, decodeURIComponent(m[i + 1])])) };
      } catch {
        throw new HttpError(400, 'Endereço inválido.');
      }
    },
  };
}
