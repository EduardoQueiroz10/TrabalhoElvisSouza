import { HttpError, criado, semConteudo } from '../http.js';
import { autenticar, exigirPapel, novoToken, hashToken, conferirSenha, validadeDoAcesso } from '../seguranca.js';
import { agora, novoId, transacao, lancar, saldoDe } from '../db.js';
import { criarAviso } from './mensagens.js';
import { texto, inteiro, booleano, idDe } from '../validar.js';

export const buscarFamilia = (db, id) => db.prepare('SELECT id, nome FROM familias WHERE id = ?').get(id);
export const criarFamilia = (db, nome) => novoId(db.prepare('INSERT INTO familias (nome, criada_em) VALUES (?, ?)').run(nome, agora()));

export const criarUsuario = (db, u) => novoId(db.prepare(`
  INSERT INTO usuarios (familia_id, nome, idade, papel, email, senha_hash, acesso_token_hash, acesso_valido_ate, criado_em)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(u.familiaId, u.nome, u.idade ?? null, u.papel, u.email ?? null, u.senhaHash ?? null, u.acessoTokenHash ?? null, u.acessoValidoAte ?? null, agora()));

export const buscarMembro = (db, id, familiaId) =>
  db.prepare('SELECT id, familia_id AS familiaId, nome, idade, papel FROM usuarios WHERE id = ? AND familia_id = ? AND ativo = 1').get(id, familiaId);

const montarLink = (config, token) => `${config.frontendUrl}/pages/acesso/?token=${token}`;

export const validarMembro = (corpo, rotulo = 'membro') => ({
  nome: texto(corpo.nome, `Nome do ${rotulo}`, { max: 60 }),
  idade: inteiro(corpo.idade, `Idade do ${rotulo}`, { min: 0, max: 120 }),
  adm: booleano(corpo.adm),
});

/** Membros não têm e-mail nem senha: entram por um link de acesso, que só aparece uma vez. */
export function criarMembroComLink(db, config, familiaId, { nome, idade, adm }) {
  const token = novoToken();
  const papel = adm ? 'responsavel' : 'crianca';
  const id = criarUsuario(db, { familiaId, nome, idade, papel, acessoTokenHash: hashToken(token), acessoValidoAte: validadeDoAcesso(config) });
  return { membro: { id, nome, idade, papel }, link: montarLink(config, token) };
}

function exigirMembro(db, usuario, id) {
  const membro = buscarMembro(db, id, usuario.familiaId);
  if (!membro) throw new HttpError(404, 'Membro não encontrado.');
  return membro;
}

export function rotasFamilia(r) {
  const resp = [autenticar, exigirPapel('responsavel')];

  r.get('/api/familia', ...resp, ({ db, usuario }) => ({
    familia: buscarFamilia(db, usuario.familiaId),
    membros: db.prepare(`
      SELECT u.id, u.nome, u.idade, u.papel, u.email, u.foto, u.avatar,
             u.acesso_usado_em AS ultimoAcesso, -- última vez que entrou pelo link (para o responsável estranhar um uso que não foi da criança)
             COALESCE((SELECT SUM(pontos) FROM lancamentos WHERE usuario_id = u.id), 0) AS saldo
      FROM usuarios u WHERE u.familia_id = ? AND u.ativo = 1
      ORDER BY (u.papel = 'responsavel') DESC, u.id`).all(usuario.familiaId),
  }));

  r.patch('/api/familia', ...resp, ({ db, usuario, body }) => {
    const nome = texto(body.nome, 'Nome da família', { min: 2, max: 60 });
    db.prepare('UPDATE familias SET nome = ? WHERE id = ?').run(nome, usuario.familiaId);
    return { familia: { id: usuario.familiaId, nome } };
  });

  r.post('/api/familia/membros', ...resp, ({ db, config, usuario, body }) =>
    criado(criarMembroComLink(db, config, usuario.familiaId, validarMembro(body))));

  r.patch('/api/familia/membros/:id', ...resp, ({ db, usuario, body, params }) => {
    const id = idDe(params.id);
    const membro = exigirMembro(db, usuario, id);
    const nome = body.nome === undefined ? membro.nome : texto(body.nome, 'Nome', { max: 60 });
    const idade = body.idade === undefined ? membro.idade : inteiro(body.idade, 'Idade', { min: 0, max: 120 });
    db.prepare('UPDATE usuarios SET nome = ?, idade = ? WHERE id = ?').run(nome, idade, id);
    return { membro: { id, nome, idade, papel: membro.papel } };
  });

  r.delete('/api/familia/membros/:id', ...resp, ({ db, usuario, params }) => {
    const membro = exigirMembro(db, usuario, idDe(params.id));
    if (membro.id === usuario.id) throw new HttpError(409, 'Você não pode remover a si mesmo.');
    db.prepare('DELETE FROM recompensas WHERE crianca_id = ?').run(membro.id); // as recompensas feitas só para ela vão junto
    db.prepare('DELETE FROM usuarios WHERE id = ?').run(membro.id);
    return semConteudo();
  });

  // Dar ou tirar moedas na mão, sempre com um motivo (fica no extrato).
  r.post('/api/familia/membros/:id/ajuste', ...resp, ({ db, usuario, body, params }) => {
    const membro = exigirMembro(db, usuario, idDe(params.id));
    if (membro.papel !== 'crianca') throw new HttpError(400, 'Só crianças têm moedas.');
    const pontos = inteiro(body.pontos, 'Moedas', { min: -1000, max: 1000 });
    if (pontos === 0) throw new HttpError(400, 'Moedas deve ser diferente de zero.');
    const motivo = texto(body.motivo, 'Motivo', { min: 2, max: 80 });
    return transacao(db, () => {
      const saldo = saldoDe(db, membro.id);
      if (saldo + pontos < 0) throw new HttpError(409, `${membro.nome} só tem ${saldo} moedas.`);
      const punicao = pontos < 0; // tirar moedas é uma punição: a criança recebe um aviso 👎 com o motivo
      lancar(db, { familiaId: usuario.familiaId, usuarioId: membro.id, pontos, tipo: 'ajuste', descricao: `${punicao ? 'Punição' : 'Ajuste'}: ${motivo}` });
      if (punicao) criarAviso(db, { familiaId: usuario.familiaId, autorId: usuario.id, paraId: membro.id, tipo: 'punicao', texto: motivo, pontos: -pontos });
      return { saldo: saldo + pontos };
    });
  });

  // Apaga a família inteira (membros, tarefas, recompensas, moedas). Pede a senha de quem está pedindo.
  r.delete('/api/familia', ...resp, async ({ db, usuario, body }) => {
    const { senhaHash } = db.prepare('SELECT senha_hash AS senhaHash FROM usuarios WHERE id = ?').get(usuario.id);
    if (!senhaHash) throw new HttpError(400, 'Só quem criou a conta com e-mail e senha pode apagar a família.');
    if (!(await conferirSenha(String(body.senha ?? ''), senhaHash))) throw new HttpError(400, 'Senha incorreta.');
    transacao(db, () => {
      db.prepare('DELETE FROM recompensas WHERE familia_id = ?').run(usuario.familiaId);
      db.prepare('DELETE FROM familias WHERE id = ?').run(usuario.familiaId);
    });
    return semConteudo();
  });

  // Gera um link novo; o anterior e as sessões abertas por ele deixam de valer.
  r.post('/api/familia/membros/:id/link', ...resp, ({ db, config, usuario, params }) => {
    const id = idDe(params.id);
    exigirMembro(db, usuario, id);
    const token = novoToken();
    db.prepare('UPDATE usuarios SET acesso_token_hash = ?, acesso_valido_ate = ?, acesso_usado_em = NULL WHERE id = ?').run(hashToken(token), validadeDoAcesso(config), id);
    if (id !== usuario.id) db.prepare('DELETE FROM sessoes WHERE usuario_id = ?').run(id);
    return { link: montarLink(config, token) };
  });
}
