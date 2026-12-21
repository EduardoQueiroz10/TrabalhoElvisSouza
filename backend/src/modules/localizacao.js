import { randomUUID } from 'node:crypto';
import { HttpError, FLUXO } from '../http.js';
import { autenticar, exigirPapel } from '../seguranca.js';
import { buscarMembro } from './familia.js';
import { inteiro } from '../validar.js';
import { temConsentimento } from './consentimentos.js';
import { assinar, publicar } from '../tempo-real.js';

const DURACAO = 60 * 60_000;
const RECENTE = 2 * 60_000;
const PULSO = 15_000; // de quanto em quanto tempo o fluxo reavalia (marca "desatualizado", mantém a conexão viva)
const VIDA_DO_FLUXO = 5 * 60_000; // depois disso o servidor fecha e o site reabre: a sessão e a lista de membros são conferidas de novo

const limparExpiradas = (db, agora) => db.prepare('DELETE FROM localizacao_ao_vivo WHERE expira_ms <= ?').run(agora);

/**
 * O que cada pessoa pode ver:
 *  - responsável: todos os membros da família (as crianças aparecem mesmo sem compartilhar, para o responsável saber que está desligado);
 *  - criança: ela mesma e os responsáveis que estão compartilhando agora. Uma criança nunca vê a posição de outra.
 */
export function posicoesVisiveis(db, usuario, agora = Date.now()) {
  limparExpiradas(db, agora);
  const linhas = db.prepare(`
    SELECT u.id, u.nome, u.papel, l.expira_ms AS expira, l.latitude, l.longitude, l.precisao, l.atualizado_ms AS atualizado
    FROM usuarios u LEFT JOIN localizacao_ao_vivo l ON l.usuario_id = u.id
    WHERE u.familia_id = ? AND u.ativo = 1 ORDER BY u.nome
  `).all(usuario.familiaId);
  const veja = (l) => usuario.papel === 'responsavel' || l.id === usuario.id || (l.papel === 'responsavel' && l.expira);
  return linhas.filter(veja).map((l) => ({
    ...l,
    eu: l.id === usuario.id,
    estado: !l.expira ? 'inativo' : !l.atualizado ? 'aguardando' : agora - l.atualizado > RECENTE ? 'desatualizado' : 'ao-vivo',
  }));
}

// A área dos pais pode estar trancada por PIN; a criança não tem PIN.
const pinDosPais = (ctx) => { if (ctx.usuario.papel === 'responsavel') exigirPapel('responsavel')(ctx); };

export function rotasLocalizacao(r) {
  // Qualquer membro da família compartilha a própria posição. Para a criança, é preciso que um responsável tenha autorizado o recurso.
  r.post('/api/localizacao/iniciar', autenticar, ({ db, usuario }) => {
    if (usuario.papel === 'crianca' && !temConsentimento(db, usuario.familiaId, 'localizacao')) {
      throw new HttpError(403, 'Os responsáveis ainda não autorizaram o compartilhamento de localização. Peça para eles ativarem em Meu perfil.');
    }
    const sessao = randomUUID();
    const expira = Date.now() + DURACAO;
    db.prepare(`
      INSERT INTO localizacao_ao_vivo (usuario_id, sessao, expira_ms) VALUES (?, ?, ?)
      ON CONFLICT(usuario_id) DO UPDATE SET sessao = excluded.sessao, expira_ms = excluded.expira_ms,
        latitude = NULL, longitude = NULL, precisao = NULL, atualizado_ms = NULL
    `).run(usuario.id, sessao, expira);
    publicar(usuario.familiaId);
    return { sessao, expira };
  });

  r.post('/api/localizacao/ponto', autenticar, ({ db, usuario, body }) => {
    const { latitude, longitude, precisao, sessao } = body;
    if (!Number.isFinite(latitude) || Math.abs(latitude) > 90 ||
        !Number.isFinite(longitude) || Math.abs(longitude) > 180 ||
        !Number.isFinite(precisao) || precisao < 0 || precisao > 100_000) {
      throw new HttpError(400, 'Localização inválida.');
    }
    const agora = Date.now();
    const atualizado = db.prepare(`
      UPDATE localizacao_ao_vivo SET latitude = ?, longitude = ?, precisao = ?, atualizado_ms = ?
      WHERE usuario_id = ? AND sessao = ? AND expira_ms > ?
    `).run(latitude, longitude, precisao, agora, usuario.id, String(sessao ?? ''), agora);
    if (!atualizado.changes) throw new HttpError(409, 'O compartilhamento terminou.');
    publicar(usuario.familiaId);
    return { ok: true };
  });

  r.post('/api/localizacao/parar', autenticar, ({ db, usuario, body }) => {
    db.prepare('DELETE FROM localizacao_ao_vivo WHERE usuario_id = ? AND sessao = ?').run(usuario.id, String(body.sessao ?? ''));
    publicar(usuario.familiaId);
    return { ok: true };
  });

  // O responsável encerra o compartilhamento de uma criança. (Responsável não encerra o de outro responsável: cada um decide sobre a própria posição.)
  r.post('/api/localizacao/encerrar/:id', autenticar, exigirPapel('responsavel'), ({ db, usuario, params }) => {
    const c = buscarMembro(db, inteiro(params.id, 'Criança', { min: 1 }), usuario.familiaId);
    if (c?.papel !== 'crianca') throw new HttpError(404, 'Criança não encontrada.');
    db.prepare('DELETE FROM localizacao_ao_vivo WHERE usuario_id = ?').run(c.id);
    publicar(usuario.familiaId);
    return { ok: true };
  });

  r.get('/api/localizacao', autenticar, pinDosPais, ({ db, usuario }) => ({ pessoas: posicoesVisiveis(db, usuario) }));

  /**
   * Fluxo de eventos (SSE): o servidor empurra a lista de posições toda vez que alguém da família se mexe, começa ou para.
   * O navegador lê com fetch (EventSource não envia o cabeçalho Authorization). Só reenvia quando algo mudou; senão manda um comentário para a conexão não cair.
   */
  r.get('/api/localizacao/ao-vivo', autenticar, pinDosPais, ({ req, res, db, usuario }) => {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-store, no-transform',
      'X-Accel-Buffering': 'no', // proxies como o nginx não podem segurar o fluxo
    });
    res.write('retry: 5000\n\n');
    let ultimo = '';
    const enviar = () => {
      const texto = JSON.stringify({ pessoas: posicoesVisiveis(db, usuario) });
      if (texto === ultimo) return void res.write(': pulso\n\n');
      ultimo = texto;
      res.write(`event: posicoes\ndata: ${texto}\n\n`);
    };
    const desassinar = assinar(usuario.familiaId, enviar);
    const pulso = setInterval(() => { try { enviar(); } catch { fechar(); } }, PULSO);
    const vida = setTimeout(() => fechar(), VIDA_DO_FLUXO);
    function fechar() {
      clearInterval(pulso);
      clearTimeout(vida);
      desassinar();
      if (!res.writableEnded) res.end();
    }
    res.on('close', fechar);
    req.on('error', fechar);
    enviar();
    return FLUXO;
  });
}
