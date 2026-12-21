import { lojaDaCrianca, lojaDaFamilia, metaDe } from '../modules/recompensas.js';

/** Os dados da conta que a assistente pode usar. Só da própria criança, ou da própria família no caso do responsável. */
export function montarContexto(db, usuario) {
  const crianca = usuario.papel === 'crianca';
  const tarefas = crianca
    ? db.prepare('SELECT titulo, status, pontos, prazo FROM tarefas WHERE familia_id = ? AND crianca_id = ? ORDER BY id DESC LIMIT 15').all(usuario.familiaId, usuario.id)
    : db.prepare('SELECT t.titulo, t.status, t.pontos, t.prazo, u.nome AS crianca FROM tarefas t JOIN usuarios u ON u.id = t.crianca_id WHERE t.familia_id = ? ORDER BY t.id DESC LIMIT 25').all(usuario.familiaId);
  const saldos = crianca
    ? [{ saldo: db.prepare('SELECT COALESCE(SUM(pontos),0) AS saldo FROM lancamentos WHERE usuario_id = ?').get(usuario.id).saldo }]
    : db.prepare("SELECT u.nome AS crianca, COALESCE(SUM(l.pontos),0) AS saldo FROM usuarios u LEFT JOIN lancamentos l ON l.usuario_id = u.id WHERE u.familia_id = ? AND u.papel = 'crianca' AND u.ativo = 1 GROUP BY u.id").all(usuario.familiaId);
  // Só os prêmios que ainda estão na loja (e, para a criança, só os que ela pode resgatar).
  const recompensas = (crianca ? lojaDaCrianca(db, usuario) : lojaDaFamilia(db, usuario.familiaId)).slice(0, 12).map((r) => ({ titulo: r.titulo, custo: r.custo }));
  const nome = db.prepare('SELECT nome FROM usuarios WHERE id = ?').get(usuario.id)?.nome ?? '';
  const m = crianca ? metaDe(db, usuario) : null;
  const meta = m ? { titulo: m.titulo, custo: m.custo } : null;
  const entregas = crianca
    ? db.prepare("SELECT COUNT(*) AS n FROM resgates WHERE crianca_id = ? AND status = 'solicitado'").get(usuario.id).n
    : db.prepare("SELECT COUNT(*) AS n FROM resgates WHERE familia_id = ? AND status = 'solicitado'").get(usuario.familiaId).n;
  return { papel: usuario.papel, nome: nome.split(/\s+/)[0], saldosMoedas: saldos, tarefas, recompensas, meta, premiosAguardandoEntrega: entregas };
}
