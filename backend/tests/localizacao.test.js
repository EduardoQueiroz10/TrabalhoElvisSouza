import { test } from 'node:test';
import assert from 'node:assert/strict';
import { abrirBanco } from '../src/db.js';
import { rotasLocalizacao, posicoesVisiveis } from '../src/modules/localizacao.js';
import { assinar, publicar, quantosAssinantes } from '../src/tempo-real.js';

/** Família 1: Ana (criança), Bia (criança), Mãe e Pai (responsáveis). */
function bancoDeTeste({ autorizado = true } = {}) {
  const db = abrirBanco(':memory:');
  db.exec("INSERT INTO familias (id, nome, criada_em) VALUES (1, 'Família', '2026-01-01')");
  db.exec(`INSERT INTO usuarios (id, familia_id, nome, papel, criado_em) VALUES
    (1, 1, 'Ana', 'crianca', '2026-01-01'), (2, 1, 'Bia', 'crianca', '2026-01-01'),
    (3, 1, 'Mãe', 'responsavel', '2026-01-01'), (4, 1, 'Pai', 'responsavel', '2026-01-01')`);
  if (autorizado) db.exec("INSERT INTO consentimentos (familia_id, finalidade, concedido, usuario_id, versao, criado_em) VALUES (1, 'localizacao', 1, NULL, 'v1', '2026-01-01')");
  const rotas = new Map();
  const registrar = (p, ...fns) => rotas.set(p, fns.at(-1));
  rotasLocalizacao({ post: registrar, get: registrar });
  const como = (id, papel) => ({ db, usuario: { id, familiaId: 1, papel } });
  return { db, rotas, ana: como(1, 'crianca'), bia: como(2, 'crianca'), mae: como(3, 'responsavel'), pai: como(4, 'responsavel') };
}
const ponto = (sessao, latitude = -23.5, longitude = -46.6) => ({ sessao, latitude, longitude, precisao: 12 });

test('inicia, atualiza e encerra a localização ao vivo', () => {
  const { db, rotas, ana, mae } = bancoDeTeste();
  try {
    const { sessao } = rotas.get('/api/localizacao/iniciar')(ana);
    rotas.get('/api/localizacao/ponto')({ ...ana, body: ponto(sessao) });
    const dela = () => rotas.get('/api/localizacao')(mae).pessoas.find((p) => p.id === 1);
    assert.equal(dela().estado, 'ao-vivo');
    assert.equal(dela().latitude, -23.5);
    rotas.get('/api/localizacao/parar')({ ...ana, body: { sessao } });
    assert.equal(dela().estado, 'inativo');
    assert.equal(dela().latitude, null);
  } finally { db.close(); }
});

test('o responsável também compartilha, sem precisar da autorização que vale para as crianças', () => {
  const { db, rotas, ana, mae } = bancoDeTeste({ autorizado: false });
  try {
    assert.throws(() => rotas.get('/api/localizacao/iniciar')(ana), { status: 403 });
    const { sessao } = rotas.get('/api/localizacao/iniciar')(mae);
    rotas.get('/api/localizacao/ponto')({ ...mae, body: ponto(sessao, -6.5, -35.7) });
    const dela = posicoesVisiveis(db, mae.usuario).find((p) => p.id === 3);
    assert.deepEqual([dela.estado, dela.eu, dela.latitude], ['ao-vivo', true, -6.5]);
  } finally { db.close(); }
});

test('cada pessoa vê só o que pode: responsável vê todos; criança vê a si mesma e os responsáveis que compartilham', () => {
  const { db, rotas, ana, bia, mae, pai } = bancoDeTeste();
  try {
    const sMae = rotas.get('/api/localizacao/iniciar')(mae).sessao;
    rotas.get('/api/localizacao/ponto')({ ...mae, body: ponto(sMae) });
    const sBia = rotas.get('/api/localizacao/iniciar')(bia).sessao;
    rotas.get('/api/localizacao/ponto')({ ...bia, body: ponto(sBia, -1, -2) });
    const ids = (c) => posicoesVisiveis(db, c.usuario).map((p) => p.id).sort();
    assert.deepEqual(ids(pai), [1, 2, 3, 4]); // todos, mesmo quem não compartilha
    assert.deepEqual(ids(ana), [1, 3]); // ela mesma e a mãe (que compartilha). Nada da Bia nem do pai, que está desligado
    assert.deepEqual(ids(bia), [2, 3]);
    // coordenadas de quem não compartilha nunca vão para ninguém
    assert.equal(posicoesVisiveis(db, pai.usuario).find((p) => p.id === 1).latitude, null);
  } finally { db.close(); }
});

test('só o responsável encerra o compartilhamento, e apenas o de uma criança', () => {
  const { db, rotas, ana, mae, pai } = bancoDeTeste();
  try {
    const sAna = rotas.get('/api/localizacao/iniciar')(ana).sessao;
    rotas.get('/api/localizacao/ponto')({ ...ana, body: ponto(sAna) });
    rotas.get('/api/localizacao/iniciar')(pai);
    assert.throws(() => rotas.get('/api/localizacao/encerrar/:id')({ ...mae, params: { id: '4' } }), { status: 404 }); // outro responsável
    rotas.get('/api/localizacao/encerrar/:id')({ ...mae, params: { id: '1' } });
    assert.equal(posicoesVisiveis(db, mae.usuario).find((p) => p.id === 1).estado, 'inativo');
    assert.equal(posicoesVisiveis(db, mae.usuario).find((p) => p.id === 4).estado, 'aguardando'); // o do pai continua
  } finally { db.close(); }
});

test('ponto com sessão errada ou coordenadas absurdas é recusado', () => {
  const { db, rotas, ana } = bancoDeTeste();
  try {
    const { sessao } = rotas.get('/api/localizacao/iniciar')(ana);
    assert.throws(() => rotas.get('/api/localizacao/ponto')({ ...ana, body: ponto('outra') }), { status: 409 });
    assert.throws(() => rotas.get('/api/localizacao/ponto')({ ...ana, body: ponto(sessao, 91, 0) }), { status: 400 });
    assert.throws(() => rotas.get('/api/localizacao/ponto')({ ...ana, body: { sessao, latitude: '1', longitude: 2, precisao: 3 } }), { status: 400 });
  } finally { db.close(); }
});

test('posição que não é atualizada há mais de 2 minutos aparece como desatualizada, e a sessão vencida some', () => {
  const { db, rotas, ana, mae } = bancoDeTeste();
  try {
    const { sessao } = rotas.get('/api/localizacao/iniciar')(ana);
    rotas.get('/api/localizacao/ponto')({ ...ana, body: ponto(sessao) });
    const dela = (agora) => posicoesVisiveis(db, mae.usuario, agora).find((p) => p.id === 1);
    assert.equal(dela(Date.now() + 3 * 60_000).estado, 'desatualizado');
    assert.equal(dela(Date.now() + 61 * 60_000).estado, 'inativo');
  } finally { db.close(); }
});

test('tempo real: só a família afetada é avisada e quem sai deixa de receber', () => {
  const recebidos = [];
  const sai1 = assinar(1, () => recebidos.push('f1-a'));
  const sai2 = assinar(1, () => { throw new Error('conexão caiu'); }); // um assinante com defeito não impede os outros
  assinar(2, () => recebidos.push('f2'));
  publicar(1);
  assert.deepEqual(recebidos, ['f1-a']);
  sai1(); sai2();
  assert.equal(quantosAssinantes(1), 0);
  publicar(1);
  assert.deepEqual(recebidos, ['f1-a']);
});
