import { HttpError } from '../http.js';
import { autenticar, exigirPapel } from '../seguranca.js';
import { agora } from '../db.js';
import { publicar } from '../tempo-real.js';

/**
 * Consentimento dos responsáveis para os dois recursos que mexem com dados de crianças fora do básico:
 *  - "ia": a pergunta e um pequeno contexto da conta vão para a OpenAI (sem isso, o assistente só usa o modo simples, que não envia nada para fora);
 *  - "localizacao": a criança pode compartilhar a posição ao vivo com os responsáveis (o responsável compartilha a própria posição sem precisar dela).
 * Cada decisão (autorizar ou revogar) vira uma linha em `consentimentos`: quem decidiu, quando e qual versão do texto. O estado atual é a última linha.
 * Sem registro = sem consentimento. Aumente a versão do texto aqui quando o que a família lê ao autorizar mudar.
 */
export const FINALIDADES = { ia: 'v1', localizacao: 'v1' };
/** Versão do texto da política de privacidade que o responsável aceita ao se cadastrar. Aumente quando a tela de Privacidade mudar de um jeito que importe. */
export const VERSAO_PRIVACIDADE = 'v1';

/** Exige o aceite marcado na tela (aceitePrivacidade: true) e devolve o que fica guardado em usuarios. */
export function lerAceite(body) {
  if (body.aceitePrivacidade !== true) throw new HttpError(400, 'Para continuar, confirme que leu a política de privacidade.');
  return { aceiteEm: agora(), aceiteVersao: VERSAO_PRIVACIDADE };
}

export function consentimentoAtual(db, familiaId, finalidade) {
  const linha = db.prepare('SELECT concedido, criado_em AS em, versao FROM consentimentos WHERE familia_id = ? AND finalidade = ? ORDER BY id DESC LIMIT 1').get(familiaId, finalidade);
  return { ativo: Boolean(linha?.concedido), em: linha?.em ?? null, versao: linha?.versao ?? null };
}
export const temConsentimento = (db, familiaId, finalidade) => consentimentoAtual(db, familiaId, finalidade).ativo;

const estado = (db, familiaId) => Object.fromEntries(Object.keys(FINALIDADES).map((f) => [f, consentimentoAtual(db, familiaId, f)]));

export function rotasConsentimentos(r) {
  r.get('/api/consentimentos', autenticar, ({ db, usuario }) => estado(db, usuario.familiaId));

  r.post('/api/consentimentos/:finalidade', autenticar, exigirPapel('responsavel'), ({ db, usuario, params, body }) => {
    const versao = FINALIDADES[params.finalidade];
    if (!versao) throw new HttpError(404, 'Recurso não encontrado.');
    if (typeof body.concedido !== 'boolean') throw new HttpError(400, 'Informe se você autoriza (true) ou revoga (false).');
    if (body.concedido && body.ciente !== true) throw new HttpError(400, 'Confirme que leu como os dados são usados para autorizar.');
    if (consentimentoAtual(db, usuario.familiaId, params.finalidade).ativo === body.concedido) return estado(db, usuario.familiaId); // nada mudou
    db.prepare('INSERT INTO consentimentos (familia_id, finalidade, concedido, usuario_id, versao, criado_em) VALUES (?, ?, ?, ?, ?, ?)')
      .run(usuario.familiaId, params.finalidade, body.concedido ? 1 : 0, usuario.id, versao, agora());
    if (!body.concedido && params.finalidade === 'localizacao') {
      // Revogou: o compartilhamento das crianças termina na hora e as últimas posições delas são apagadas. (O responsável decide sozinho sobre a própria posição.)
      db.prepare("DELETE FROM localizacao_ao_vivo WHERE usuario_id IN (SELECT id FROM usuarios WHERE familia_id = ? AND papel = 'crianca')").run(usuario.familiaId);
      publicar(usuario.familiaId);
    }
    return estado(db, usuario.familiaId);
  });
}
