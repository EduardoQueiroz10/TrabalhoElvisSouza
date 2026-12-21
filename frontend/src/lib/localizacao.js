/**
 * Compartilhar a própria localização pelo navegador e acompanhar o mapa da família em tempo real.
 *
 * O compartilhamento mora aqui (e não dentro de uma tela) para continuar enquanto a pessoa navega pelo site:
 * quem começa a compartilhar e vai para as Missões não interrompe o envio. Fechar a aba, recarregar a página
 * ou sair da conta encerra; no navegador a posição só atualiza com a página aberta e a tela ligada.
 * Para continuar com a tela apagada existem os aplicativos do aparelho (docs/localizacao.md).
 */
import { useEffect, useState, useSyncExternalStore } from 'react';
import { api } from './api.js';
import { sessao } from './base.js';

const ENVIO_MIN_MS = 5_000; // no máximo um envio a cada 5 s, mesmo que o GPS avise com mais frequência
const REPETIR_MS = 30_000; // parado no mesmo lugar o GPS não avisa; repetimos a última posição para o mapa não marcar "desatualizado"
const OPCOES_GPS = { enableHighAccuracy: true, maximumAge: 10_000, timeout: 20_000 };

const PARADO = { fase: 'parado', expira: null, erro: '', aviso: '', enviadoEm: null };
let estado = PARADO; // fase: parado | iniciando | aguardando (sem o primeiro envio) | ativo
const ouvintes = new Set();
const mudar = (novo) => { estado = { ...estado, ...novo }; ouvintes.forEach((f) => f()); };

let sessaoId = null;
let dono = null; // quem iniciou: se a conta mudar, o envio para
let vigia = null;
let ultima = null; // última posição lida do GPS
let ultimoEnvio = 0;
let repetidor = null;
let fim = null;
let travaDeTela = null;

const mensagemDoGps = (e) => ({
  1: 'O navegador não deixou usar a localização. Libere a localização para este site nas configurações do navegador e tente de novo.',
  2: 'Não consegui descobrir onde você está. Vá para um lugar com melhor sinal de GPS e tente de novo.',
  3: 'O GPS demorou demais para responder. Tente de novo.',
}[e?.code] ?? e?.message ?? 'Não consegui obter a localização.');

async function pedirTrava() {
  try { travaDeTela = await navigator.wakeLock?.request('screen'); } catch { travaDeTela = null; } // sem suporte ou negado: segue sem
}
const aoVoltar = () => { if (document.visibilityState === 'visible' && sessaoId) pedirTrava(); };

function desligarSensores() {
  if (vigia != null) navigator.geolocation.clearWatch(vigia);
  vigia = null;
  clearInterval(repetidor);
  clearTimeout(fim);
  travaDeTela?.release?.().catch(() => {});
  travaDeTela = null;
  document.removeEventListener('visibilitychange', aoVoltar);
  sessaoId = null;
  dono = null;
  ultima = null;
}

async function enviar(pos) {
  if (!sessaoId) return;
  if (sessao.usuario?.id !== dono) return parar({ aviso: '' }); // trocou de conta neste navegador
  const agora = Date.now();
  if (agora - ultimoEnvio < ENVIO_MIN_MS) return;
  ultimoEnvio = agora;
  const { latitude, longitude, accuracy } = pos.coords;
  try {
    await api.localizacao.ponto({ sessao: sessaoId, latitude, longitude, precisao: accuracy ?? 0 });
    mudar({ fase: 'ativo', enviadoEm: agora, erro: '' });
  } catch (e) {
    if (/terminou/i.test(e.message)) return parar({ servidor: false, aviso: 'O compartilhamento terminou.' }); // venceu a hora ou um responsável encerrou
    mudar({ erro: 'Sem conexão com o servidor. Vou tentar de novo.' }); // queda de rede: o próximo envio tenta outra vez
  }
}

/** Pede a permissão do navegador, abre a sessão no servidor e passa a enviar a posição. Só funciona com a página em https (ou localhost). */
export async function iniciarCompartilhamento() {
  if (estado.fase !== 'parado') return;
  if (!navigator.geolocation) return mudar({ erro: 'Este navegador não consegue informar a localização.', aviso: '' });
  if (window.isSecureContext === false) return mudar({ erro: 'O navegador só libera a localização em páginas seguras (https).', aviso: '' });
  mudar({ fase: 'iniciando', erro: '', aviso: '' });
  try {
    // A permissão vem antes de qualquer coisa no servidor: se a pessoa negar, nada é aberto.
    const primeira = await new Promise((ok, falha) => navigator.geolocation.getCurrentPosition(ok, falha, OPCOES_GPS));
    const { sessao: id, expira } = await api.localizacao.iniciar();
    sessaoId = id;
    dono = sessao.usuario?.id;
    ultimoEnvio = 0;
    ultima = primeira;
    mudar({ fase: 'aguardando', expira });
    await enviar(primeira);
    if (!sessaoId) return; // o primeiro envio já descobriu que terminou
    vigia = navigator.geolocation.watchPosition((pos) => { ultima = pos; enviar(pos); }, (e) => mudar({ erro: mensagemDoGps(e) }), OPCOES_GPS);
    repetidor = setInterval(() => { if (ultima) enviar(ultima); }, REPETIR_MS);
    fim = setTimeout(() => parar({ aviso: 'O compartilhamento de 1 hora terminou.' }), Math.max(0, expira - Date.now()));
    document.addEventListener('visibilitychange', aoVoltar);
    pedirTrava();
  } catch (e) {
    desligarSensores();
    mudar({ ...PARADO, erro: e.code ? mensagemDoGps(e) : e.message });
  }
}

/** Para de enviar e avisa o servidor (a menos que ele mesmo já tenha encerrado). */
export async function parar({ servidor = true, aviso = '' } = {}) {
  const id = sessaoId;
  desligarSensores();
  mudar({ ...PARADO, aviso });
  if (servidor && id) await api.localizacao.parar(id).catch(() => {}); // sem rede, a sessão expira sozinha em até 1 hora
}
export const pararCompartilhamento = parar;

const assinar = (f) => { ouvintes.add(f); return () => ouvintes.delete(f); };
export const useCompartilhamento = () => useSyncExternalStore(assinar, () => estado);

/** Só para os testes: volta ao estado inicial. */
export const _reiniciar = () => { desligarSensores(); estado = PARADO; ouvintes.forEach((f) => f()); };

/**
 * A lista de posições que a pessoa pode ver, atualizada em tempo real pelo fluxo do servidor.
 * Se o fluxo cair (rede, proxy), o site consulta de 10 em 10 segundos até ele voltar: o mapa nunca fica parado sem avisar.
 */
export function usePosicoes() {
  const [pessoas, setPessoas] = useState(null);
  const [erro, setErro] = useState('');
  const [aoVivo, setAoVivo] = useState(false);
  useEffect(() => {
    let ativo = true;
    const parada = new AbortController();
    const esperar = (ms) => new Promise((ok) => { const t = setTimeout(ok, ms); parada.signal.addEventListener('abort', () => { clearTimeout(t); ok(); }, { once: true }); });
    (async () => {
      while (ativo) {
        try {
          await api.localizacao.aoVivo((r) => { if (!ativo) return; setPessoas(r.pessoas); setErro(''); setAoVivo(true); }, parada.signal);
          if (ativo) await esperar(1000); // o servidor renova o fluxo de tempos em tempos
        } catch (e) {
          if (!ativo) return;
          setAoVivo(false);
          try { const r = await api.localizacao.listar(); if (ativo) { setPessoas(r.pessoas); setErro(''); } } catch (e2) { if (ativo) setErro(e2.message); }
          await esperar(10_000);
        }
      }
    })();
    return () => { ativo = false; parada.abort(); };
  }, []);
  return { pessoas, erro, aoVivo };
}
