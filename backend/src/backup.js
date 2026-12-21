import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { DatabaseSync } from 'node:sqlite';

/**
 * Cópia de segurança do banco num repositório PRIVADO do GitHub, para hospedagem SEM disco persistente (como o plano grátis da Render).
 *  - Ao ligar com o banco vazio, baixa a última cópia e restaura.
 *  - De tempos em tempos (e ao desligar), envia uma cópia nova se algo mudou.
 * A cópia vai compactada e CRIPTOGRAFADA (AES-256-GCM, chave derivada de BACKUP_SENHA): quem ler o repositório vê só lixo.
 * Limite honesto: o que aconteceu depois da última cópia se perde se o servidor for derrubado de repente.
 * Com disco persistente isto não é necessário: deixe as variáveis BACKUP_* em branco.
 */
const MAGIA = Buffer.from('TKB1');

export const criptografar = (bytes, senha) => {
  const sal = crypto.randomBytes(16);
  const iv = crypto.randomBytes(12);
  const cifra = crypto.createCipheriv('aes-256-gcm', crypto.scryptSync(senha, sal, 32), iv);
  const dados = Buffer.concat([cifra.update(zlib.gzipSync(bytes)), cifra.final()]);
  return Buffer.concat([MAGIA, sal, iv, cifra.getAuthTag(), dados]);
};

export function descriptografar(bytes, senha) {
  if (!bytes.subarray(0, 4).equals(MAGIA)) throw new Error('o arquivo de cópia não tem o formato esperado');
  const sal = bytes.subarray(4, 20);
  const decifra = crypto.createDecipheriv('aes-256-gcm', crypto.scryptSync(senha, sal, 32), bytes.subarray(20, 32));
  decifra.setAuthTag(bytes.subarray(32, 48));
  try {
    return zlib.gunzipSync(Buffer.concat([decifra.update(bytes.subarray(48)), decifra.final()]));
  } catch {
    throw new Error('não consegui abrir a cópia: BACKUP_SENHA diferente da usada para criá-la?');
  }
}

/** Devolve null se o backup não está configurado; senão {restaurarSeNecessario, iniciar, agora, parar}. */
export function criarBackup({ token, repo, senha, intervaloMin = 5, api = 'https://api.github.com', arquivo = 'taskids-backup.enc', log = console } = {}) {
  if (!token || !repo || !senha) return null;
  const url = `${api}/repos/${repo}/contents/${arquivo}`;
  const cabecalhos = (aceita) => ({ Authorization: `Bearer ${token}`, Accept: aceita, 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'taskids-backup' });
  const pedir = (metodo, corpo, aceita = 'application/vnd.github+json') => fetch(url, {
    method: metodo, headers: { ...cabecalhos(aceita), ...(corpo && { 'Content-Type': 'application/json' }) }, body: corpo && JSON.stringify(corpo), signal: AbortSignal.timeout(30_000),
  });

  let bloqueado = false; // se não deu para conferir a cópia existente, nunca sobrescrevemos: o banco vazio apagaria a cópia boa
  let ultimaMudanca = -1;
  let db;
  let relogio;
  let enviando = Promise.resolve();

  async function restaurarSeNecessario(caminhoBanco) {
    if (caminhoBanco === ':memory:') return;
    if (fs.existsSync(caminhoBanco) && fs.statSync(caminhoBanco).size > 0) {
      log.log('Backup: o banco já existe neste disco, não preciso restaurar.');
      return;
    }
    try {
      const resposta = await pedir('GET', null, 'application/vnd.github.raw+json');
      if (resposta.status === 404) { log.log('Backup: ainda não há cópia no GitHub (primeira vez). Começando com o banco vazio.'); return; }
      if (!resposta.ok) throw new Error(`o GitHub respondeu ${resposta.status}`);
      const bytes = descriptografar(Buffer.from(await resposta.arrayBuffer()), senha);
      fs.mkdirSync(path.dirname(caminhoBanco), { recursive: true });
      fs.writeFileSync(caminhoBanco, bytes);
      log.log(`Backup: banco restaurado do GitHub (${Math.round(bytes.length / 1024)} KB).`);
    } catch (erro) {
      bloqueado = true;
      log.error(`Backup: NÃO consegui restaurar a cópia (${erro.message}). Por segurança, não vou enviar cópias novas nesta execução. Corrija e reinicie.`);
    }
  }

  async function enviar() {
    if (bloqueado || !db) return false;
    const mudancas = db.prepare('SELECT total_changes() AS n').get().n;
    if (mudancas === ultimaMudanca) return false; // nada mudou desde a última cópia
    const temporario = path.join(os.tmpdir(), `taskids-backup-${process.pid}-${Date.now()}.db`);
    try {
      db.exec(`VACUUM INTO '${temporario.replaceAll("'", "''")}'`); // cópia consistente, mesmo com o servidor em uso
      const conteudo = criptografar(fs.readFileSync(temporario), senha).toString('base64');
      const atual = await pedir('GET');
      if (!atual.ok && atual.status !== 404) throw new Error(`o GitHub respondeu ${atual.status} ao consultar a cópia`);
      const sha = atual.ok ? (await atual.json()).sha : undefined;
      const resposta = await pedir('PUT', { message: `Backup do TasKids ${new Date().toISOString()}`, content: conteudo, ...(sha && { sha }) });
      if (!resposta.ok) throw new Error(`o GitHub respondeu ${resposta.status} ao enviar: ${(await resposta.text()).slice(0, 200)}`);
      ultimaMudanca = mudancas;
      log.log(`Backup: cópia enviada ao GitHub (${Math.round(conteudo.length / 1365)} KB).`);
      return true;
    } catch (erro) {
      log.error(`Backup: falhou (${erro.message}). Tento de novo no próximo ciclo.`);
      return false;
    } finally {
      fs.rmSync(temporario, { force: true });
    }
  }

  // Um envio por vez, em fila.
  const agora = () => (enviando = enviando.then(enviar, enviar));

  return {
    restaurarSeNecessario,
    agora,
    iniciar(banco) {
      db = banco;
      relogio = setInterval(agora, intervaloMin * 60_000);
      relogio.unref();
      log.log(`Backup: ligado (a cada ${intervaloMin} min, para ${repo}).`);
      agora(); // a primeira cópia sai logo, para a restauração ter o que restaurar
    },
    async parar() {
      clearInterval(relogio);
      await Promise.race([agora(), new Promise((ok) => setTimeout(ok, 10_000))]); // última cópia ao desligar, com limite de tempo
    },
  };
}

/**
 * Ensaio de restauração: baixa a cópia do GitHub para uma pasta temporária, abre e confere o que tem dentro.
 * Não toca no banco que está no ar. Devolve { ok, motivo } ou { ok, contas, familias, kb, integridade, criadoEm, inicios }.
 */
export async function verificarCopia(cfg) {
  const avisos = [];
  const backup = criarBackup({ ...cfg, log: { log() {}, error: (m) => avisos.push(m) } });
  if (!backup) return { ok: false, motivo: 'Preencha BACKUP_GITHUB_TOKEN, BACKUP_GITHUB_REPO e BACKUP_SENHA.' };
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'taskids-verificar-'));
  const caminho = path.join(pasta, 'copia.db');
  let db;
  try {
    await backup.restaurarSeNecessario(caminho);
    if (!fs.existsSync(caminho)) return { ok: false, motivo: avisos[0] ?? 'Ainda não há cópia no GitHub: o servidor precisa ficar ligado com o backup configurado para a primeira sair.' };
    db = new DatabaseSync(caminho);
    const contar = (tabela) => db.prepare(`SELECT COUNT(*) AS n FROM ${tabela}`).get().n;
    const sistema = (chave) => db.prepare('SELECT valor FROM sistema WHERE chave = ?').get(chave)?.valor ?? null;
    const integridade = db.prepare('PRAGMA integrity_check').get().integrity_check;
    return {
      ok: integridade === 'ok', integridade, kb: Math.round(fs.statSync(caminho).size / 1024),
      contas: contar('usuarios'), familias: contar('familias'), criadoEm: sistema('criado_em'), inicios: Number(sistema('inicios') ?? 0),
      ...(integridade !== 'ok' && { motivo: 'A cópia abriu, mas o banco está com defeito.' }),
    };
  } catch (erro) {
    return { ok: false, motivo: `Não consegui conferir a cópia: ${erro.message}` };
  } finally {
    db?.close();
    fs.rmSync(pasta, { recursive: true, force: true });
  }
}
