import { HttpError } from '../http.js';
import { autenticar, exigirPapel } from '../seguranca.js';
import { agora as instanteAtual, transacao } from '../db.js';
import { data, inteiro, texto } from '../validar.js';
import { buscarMembro } from './familia.js';
import { DIA, dia } from '../calendario.js';

// Intervalos visíveis no TasKids. A união evita contar duas abas ao mesmo tempo.
export function registrarUso(db, criancaId, inicio, fim, agora = Date.now()) {
  if (!Number.isSafeInteger(inicio) || !Number.isSafeInteger(fim) ||
      inicio < agora - 120_000 || fim > agora + 10_000 || fim <= inicio || fim - inicio > 30_000) {
    throw new HttpError(400, 'Intervalo de uso inválido.');
  }
  return transacao(db, () => {
    const sobrepostos = db.prepare('SELECT id, inicio_ms, fim_ms FROM uso_taskids WHERE crianca_id = ? AND inicio_ms <= ? AND fim_ms >= ?')
      .all(criancaId, fim, inicio);
    for (const i of sobrepostos) {
      inicio = Math.min(inicio, i.inicio_ms);
      fim = Math.max(fim, i.fim_ms);
      db.prepare('DELETE FROM uso_taskids WHERE id = ?').run(i.id);
    }
    db.prepare('INSERT INTO uso_taskids (crianca_id, inicio_ms, fim_ms) VALUES (?, ?, ?)').run(criancaId, inicio, fim);
  });
}

export function relatorioUso(db, familiaId, fuso, dias = 7, agora = Date.now()) {
  const hoje = dia(agora, fuso);
  const meiaNoite = Date.parse(hoje + 'T00:00:00Z') - fuso * 60_000;
  const inicio = meiaNoite - (dias - 1) * DIA;
  const criancas = db.prepare("SELECT id, nome FROM usuarios WHERE familia_id = ? AND papel = 'crianca' AND ativo = 1 ORDER BY nome, id").all(familiaId);
  const linhas = [];
  for (const c of criancas) {
    const totais = Array(dias).fill(0);
    const intervalos = db.prepare('SELECT inicio_ms, fim_ms FROM uso_taskids WHERE crianca_id = ? AND fim_ms > ? AND inicio_ms < ?')
      .all(c.id, inicio, meiaNoite + DIA);
    for (const i of intervalos) {
      const a = Math.max(inicio, i.inicio_ms);
      const b = Math.min(meiaNoite + DIA, i.fim_ms);
      for (let pos = a; pos < b;) {
        const indice = Math.floor((pos - inicio) / DIA);
        const fim = Math.min(b, inicio + (indice + 1) * DIA);
        totais[indice] += fim - pos;
        pos = fim;
      }
    }
    const aparelho = new Map(db.prepare(`
      SELECT dia, SUM(CASE WHEN aparelho <> 'ios-manual' THEN segundos ELSE 0 END) AS android,
        SUM(CASE WHEN aparelho = 'ios-manual' THEN segundos ELSE 0 END) AS ios,
        COUNT(CASE WHEN aparelho <> 'ios-manual' THEN 1 END) AS n_android,
        COUNT(CASE WHEN aparelho = 'ios-manual' THEN 1 END) AS n_ios
      FROM uso_aparelho WHERE crianca_id = ? AND dia >= ? AND dia <= ? GROUP BY dia
    `).all(c.id, dia(inicio, fuso), hoje).map((l) => [l.dia, l]));
    totais.forEach((ms, i) => {
      const dataDia = dia(inicio + i * DIA, fuso);
      const registro = aparelho.get(dataDia);
      linhas.push({ criancaId: c.id, nome: c.nome, dia: dataDia, segundos: Math.floor(ms / 1000),
        aparelhoSegundos: registro?.n_android ? registro.android : null, iosSegundos: registro?.n_ios ? registro.ios : null });
    });
  }
  return { linhas, fusoMinutos: fuso };
}

export function rotasTempoUso(r) {
  r.post('/api/tempo-uso/ios-manual', autenticar, exigirPapel('responsavel'), ({ db, config, usuario, body }) => {
    const crianca = buscarMembro(db, inteiro(body.criancaId, 'Criança', { min: 1 }), usuario.familiaId);
    if (crianca?.papel !== 'crianca') throw new HttpError(404, 'Criança não encontrada.');
    const dataDia = data(body.dia, 'Dia');
    const hoje = dia(Date.now(), config.fusoMinutos);
    if (!dataDia || dataDia > hoje || dataDia < dia(Date.now() - 30 * DIA, config.fusoMinutos)) {
      throw new HttpError(400, 'Dia fora do período permitido.');
    }
    const minutos = inteiro(body.minutos, 'Minutos', { min: 0, max: 1440 });
    db.prepare(`
      INSERT INTO uso_aparelho (crianca_id, aparelho, dia, segundos, atualizado_em) VALUES (?, 'ios-manual', ?, ?, ?)
      ON CONFLICT(crianca_id, aparelho, dia) DO UPDATE SET segundos = excluded.segundos, atualizado_em = excluded.atualizado_em
    `).run(crianca.id, dataDia, minutos * 60, instanteAtual());
    return { ok: true };
  });
  r.post('/api/tempo-uso/aparelho', autenticar, exigirPapel('crianca'), ({ db, config, usuario, body }) => {
    const aparelho = texto(body.aparelho, 'Aparelho', { min: 8, max: 80 });
    if (!Array.isArray(body.dias) || !body.dias.length || body.dias.length > 30) throw new HttpError(400, 'Envie de 1 a 30 dias.');
    const hoje = dia(Date.now(), config.fusoMinutos);
    const minimo = dia(Date.now() - 30 * DIA, config.fusoMinutos);
    const dias = body.dias.map((d) => {
      const dataDia = data(d.dia, 'Dia');
      if (!dataDia || dataDia < minimo || dataDia > hoje) throw new HttpError(400, 'Dia fora do período permitido.');
      return { dia: dataDia, segundos: inteiro(d.segundos, 'Segundos', { min: 0, max: 90_000 }) };
    });
    transacao(db, () => {
      const salvar = db.prepare(`
        INSERT INTO uso_aparelho (crianca_id, aparelho, dia, segundos, atualizado_em) VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(crianca_id, aparelho, dia) DO UPDATE SET segundos = excluded.segundos, atualizado_em = excluded.atualizado_em
      `);
      for (const d of dias) salvar.run(usuario.id, aparelho, d.dia, d.segundos, instanteAtual());
    });
    return { dias: dias.length };
  });
  r.post('/api/tempo-uso/registrar', autenticar, exigirPapel('crianca'), ({ db, usuario, body }) => {
    registrarUso(db, usuario.id, body.inicio, body.fim);
    return { ok: true };
  });
  r.get('/api/tempo-uso', autenticar, exigirPapel('responsavel'), ({ db, config, usuario, query }) => {
    const dias = Number(query.dias ?? 7);
    if (![7, 30].includes(dias)) throw new HttpError(400, 'Escolha 7 ou 30 dias.');
    return relatorioUso(db, usuario.familiaId, config.fusoMinutos, dias);
  });
}
