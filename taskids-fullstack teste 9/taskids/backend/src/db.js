import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

// Para mudar o esquema, acrescente um item novo. Nunca edite os antigos.
const MIGRACOES = [
  `
  CREATE TABLE familias (
    id INTEGER PRIMARY KEY,
    nome TEXT NOT NULL,
    criada_em TEXT NOT NULL
  );
  CREATE TABLE usuarios (
    id INTEGER PRIMARY KEY,
    familia_id INTEGER NOT NULL REFERENCES familias(id) ON DELETE CASCADE,
    nome TEXT NOT NULL,
    idade INTEGER CHECK (idade IS NULL OR idade BETWEEN 0 AND 120),
    papel TEXT NOT NULL CHECK (papel IN ('responsavel', 'crianca')),
    email TEXT UNIQUE COLLATE NOCASE,
    senha_hash TEXT,
    acesso_token_hash TEXT UNIQUE,
    ativo INTEGER NOT NULL DEFAULT 1,
    criado_em TEXT NOT NULL
  );
  CREATE INDEX idx_usuarios_familia ON usuarios(familia_id);
  CREATE TABLE sessoes (
    token_hash TEXT PRIMARY KEY,
    usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    criada_em TEXT NOT NULL,
    expira_em TEXT NOT NULL
  );
  CREATE INDEX idx_sessoes_usuario ON sessoes(usuario_id);
  CREATE TABLE tarefas (
    id INTEGER PRIMARY KEY,
    familia_id INTEGER NOT NULL REFERENCES familias(id) ON DELETE CASCADE,
    crianca_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    titulo TEXT NOT NULL,
    descricao TEXT,
    pontos INTEGER NOT NULL CHECK (pontos BETWEEN 1 AND 1000),
    prazo TEXT,
    status TEXT NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente', 'aguardando', 'aprovada', 'negada')),
    nota TEXT,
    criada_por INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
    criada_em TEXT NOT NULL,
    enviada_em TEXT,
    decidida_em TEXT
  );
  CREATE INDEX idx_tarefas_familia_status ON tarefas(familia_id, status);
  CREATE INDEX idx_tarefas_crianca ON tarefas(crianca_id, status);
  CREATE TABLE recompensas (
    id INTEGER PRIMARY KEY,
    familia_id INTEGER NOT NULL REFERENCES familias(id) ON DELETE CASCADE,
    titulo TEXT NOT NULL,
    categoria TEXT,
    emoji TEXT,
    custo INTEGER NOT NULL CHECK (custo BETWEEN 1 AND 100000),
    ativa INTEGER NOT NULL DEFAULT 1,
    criada_em TEXT NOT NULL
  );
  CREATE INDEX idx_recompensas_familia ON recompensas(familia_id, ativa);
  CREATE TABLE resgates (
    id INTEGER PRIMARY KEY,
    familia_id INTEGER NOT NULL REFERENCES familias(id) ON DELETE CASCADE,
    recompensa_id INTEGER NOT NULL REFERENCES recompensas(id) ON DELETE CASCADE,
    crianca_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    titulo TEXT NOT NULL,
    custo INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'solicitado' CHECK (status IN ('solicitado', 'entregue')),
    criado_em TEXT NOT NULL,
    entregue_em TEXT
  );
  CREATE INDEX idx_resgates_familia ON resgates(familia_id, status);
  CREATE TABLE lancamentos (
    id INTEGER PRIMARY KEY,
    familia_id INTEGER NOT NULL REFERENCES familias(id) ON DELETE CASCADE,
    usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    pontos INTEGER NOT NULL CHECK (pontos <> 0),
    tipo TEXT NOT NULL CHECK (tipo IN ('tarefa', 'resgate', 'ajuste')),
    descricao TEXT NOT NULL,
    criado_em TEXT NOT NULL
  );
  CREATE INDEX idx_lancamentos_usuario ON lancamentos(usuario_id);
  CREATE INDEX idx_lancamentos_familia ON lancamentos(familia_id, criado_em);
  `,
  'ALTER TABLE usuarios ADD COLUMN foto TEXT', // data URL JPEG
  // Para quem é a recompensa. NULL = todas as crianças (cada uma resgata uma vez).
  'ALTER TABLE recompensas ADD COLUMN crianca_id INTEGER REFERENCES usuarios(id)',
  // Emoji das tarefas, foto-prova, repetição, avatar de bichinho, meta da criança e PIN do responsável.
  `
  ALTER TABLE tarefas ADD COLUMN emoji TEXT;
  ALTER TABLE tarefas ADD COLUMN prova TEXT; -- foto opcional da criança; é apagada quando o responsável decide
  ALTER TABLE tarefas ADD COLUMN modelo_id INTEGER; -- veio de uma repetição
  ALTER TABLE usuarios ADD COLUMN avatar TEXT;
  ALTER TABLE usuarios ADD COLUMN meta_recompensa_id INTEGER;
  ALTER TABLE usuarios ADD COLUMN pin_hash TEXT;
  ALTER TABLE sessoes ADD COLUMN pin_ate TEXT;
  CREATE TABLE repeticoes (
    id INTEGER PRIMARY KEY,
    familia_id INTEGER NOT NULL REFERENCES familias(id) ON DELETE CASCADE,
    crianca_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    titulo TEXT NOT NULL,
    descricao TEXT,
    emoji TEXT,
    pontos INTEGER NOT NULL CHECK (pontos BETWEEN 1 AND 1000),
    dias TEXT NOT NULL, -- dias da semana em que repete (0 = domingo): "1,2,3,4,5"
    ativa INTEGER NOT NULL DEFAULT 1,
    criada_por INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
    criada_em TEXT NOT NULL
  );
  CREATE INDEX idx_repeticoes_familia ON repeticoes(familia_id, ativa);
  CREATE UNIQUE INDEX idx_tarefas_repeticao_dia ON tarefas(modelo_id, prazo) WHERE modelo_id IS NOT NULL;
  `,
  // Código de recuperação da senha (só o hash fica guardado).
  'ALTER TABLE usuarios ADD COLUMN recuperacao_hash TEXT',
  // Grupos de tarefas: as moedas só chegam quando todas as tarefas do grupo estão aprovadas.
  `
  CREATE TABLE grupos (
    id INTEGER PRIMARY KEY,
    familia_id INTEGER NOT NULL REFERENCES familias(id) ON DELETE CASCADE,
    crianca_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    titulo TEXT NOT NULL,
    emoji TEXT,
    itens TEXT, -- só nos modelos que se repetem: as tarefas do grupo em JSON
    dias TEXT, -- dias da semana (0 = domingo) em que o modelo se repete; vazio = grupo de uma vez só
    modelo_id INTEGER, -- grupo do dia criado por um modelo
    prazo TEXT,
    ativa INTEGER NOT NULL DEFAULT 1,
    pago_em TEXT, -- quando as moedas foram creditadas (nunca duas vezes)
    criada_por INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
    criada_em TEXT NOT NULL
  );
  ALTER TABLE tarefas ADD COLUMN grupo_id INTEGER REFERENCES grupos(id) ON DELETE CASCADE;
  CREATE INDEX idx_tarefas_grupo ON tarefas(grupo_id);
  CREATE INDEX idx_grupos_familia ON grupos(familia_id);
  CREATE UNIQUE INDEX idx_grupos_modelo_dia ON grupos(modelo_id, prazo) WHERE modelo_id IS NOT NULL;
  `,
  // Chat fechado da família, avisos dos responsáveis para as crianças (sem moedas) e o aviso de punição.
  `
  ALTER TABLE familias ADD COLUMN chat_criancas INTEGER NOT NULL DEFAULT 1; -- as crianças podem escrever no chat?
  CREATE TABLE mensagens (
    id INTEGER PRIMARY KEY,
    familia_id INTEGER NOT NULL REFERENCES familias(id) ON DELETE CASCADE,
    autor_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    tipo TEXT NOT NULL CHECK (tipo IN ('chat', 'aviso', 'punicao')),
    para_id INTEGER REFERENCES usuarios(id) ON DELETE CASCADE, -- aviso e punição: a criança que recebe
    texto TEXT NOT NULL,
    pontos INTEGER, -- punição: quantas moedas foram tiradas
    criada_em TEXT NOT NULL,
    lida_em TEXT -- aviso e punição: quando a criança tocou em "Entendi"
  );
  CREATE INDEX idx_mensagens_chat ON mensagens(familia_id, tipo, id);
  CREATE INDEX idx_mensagens_para ON mensagens(para_id, lida_em);
  CREATE TABLE leituras (
    usuario_id INTEGER PRIMARY KEY REFERENCES usuarios(id) ON DELETE CASCADE,
    ate_id INTEGER NOT NULL DEFAULT 0 -- última mensagem do chat que a pessoa já viu
  );
  `,
];

export const agora = () => new Date().toISOString();
export const novoId = (resultado) => Number(resultado.lastInsertRowid);

export function abrirBanco(caminho) {
  if (caminho !== ':memory:') fs.mkdirSync(path.dirname(caminho), { recursive: true });
  const db = new DatabaseSync(caminho);
  db.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL');
  for (let v = db.prepare('PRAGMA user_version').get().user_version; v < MIGRACOES.length; v++) {
    db.exec(`BEGIN; ${MIGRACOES[v]}; PRAGMA user_version = ${v + 1}; COMMIT`);
  }
  return db;
}

/** Roda fn (síncrona) numa transação: ou tudo, ou nada. */
export function transacao(db, fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const resultado = fn();
    db.exec('COMMIT');
    return resultado;
  } catch (erro) {
    db.exec('ROLLBACK');
    throw erro;
  }
}

// Pontos são um livro-caixa: saldo = soma dos lançamentos, XP = soma dos positivos.
export const lancar = (db, { familiaId, usuarioId, pontos, tipo, descricao, quando = agora() }) =>
  db.prepare('INSERT INTO lancamentos (familia_id, usuario_id, pontos, tipo, descricao, criado_em) VALUES (?, ?, ?, ?, ?, ?)')
    .run(familiaId, usuarioId, pontos, tipo, descricao, quando);
export const saldoDe = (db, usuarioId) =>
  db.prepare('SELECT COALESCE(SUM(pontos), 0) AS v FROM lancamentos WHERE usuario_id = ?').get(usuarioId).v;
export const xpDe = (db, usuarioId) =>
  db.prepare('SELECT COALESCE(SUM(pontos), 0) AS v FROM lancamentos WHERE usuario_id = ? AND pontos > 0').get(usuarioId).v;
