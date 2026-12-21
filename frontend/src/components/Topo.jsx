import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, Outlet } from 'react-router-dom';
import { api, destravar } from '../lib/api.js';
import { sessao, contas, ir, inicio } from '../lib/base.js';
import { toast } from '../lib/bus.js';
import { comemorar } from '../lib/efeitos.js';
import { primeiroNome } from '../lib/format.js';
import { EVENTO_ATUALIZAR, useSessao } from '../lib/hooks.js';
import { useTempoUso } from '../lib/uso.js';
import { pararCompartilhamento, useCompartilhamento } from '../lib/localizacao.js';
import { alternarSom, somLigado, tocar } from '../lib/som.js';
import '../lib/raposa-fala.js'; // a raposa pisca e fala junto com a leitura em voz alta
import { Avatar, Raposa } from './ui.jsx';
import AssistenteIA from './AssistenteIA.jsx';

// [id, rótulo, caminho]: sem caminho, a página fica em pages/<papel>/<id>. A conversa é uma página só, para todos.
const MENUS = {
  responsavel: [['painel', 'Painel'], ['tarefas', 'Tarefas'], ['aprovacao', 'Aprovações'], ['recompensas', 'Recompensas'], ['familia', 'Família'], ['tempo-uso', 'Tempo de uso'], ['localizacao', 'Localização'], ['conversa', '💬 Conversa', 'conversa']],
  crianca: [['tarefas', '🎯 Missões'], ['recompensas', '🛍️ Loja'], ['progresso', '🏆 Conquistas'], ['localizacao', '📍 Onde estou'], ['conversa', '💬 Conversa', 'conversa']],
};

const TopoContexto = createContext({ resumo: null, nivel: 1, atualizarTopo: async () => {}, definirAtivo: () => {} });
export const useTopo = () => useContext(TopoContexto);
export const useNivel = () => useContext(TopoContexto).nivel;

function avisar(texto, som = 'aviso') {
  toast(texto);
  tocar(som);
  if (document.hidden && window.Notification?.permission === 'granted') new Notification('TasKids', { body: texto, icon: '/assets/img/icone-apple.png' });
}

/**
 * Protege as telas internas (sem sessão vai para o login; perfil errado vai para a página certa) e mantém a barra do topo:
 * o saldo, os selos de novidades e os avisos ao vivo. O site confere de tempos em tempos e avisa quando algo novo chega.
 */
export function AreaLogada({ papel }) {
  const dados = useSessao();
  const [resumo, setResumo] = useState(null);
  const [nivel, setNivel] = useState(() => Number(localStorage.getItem(`taskids.nivel.${dados?.usuario.id}`) ?? 1));
  const [ativo, setAtivo] = useState('');
  const anterior = useRef(null); // o que a última conferência viu
  const ativoRef = useRef('');
  const usuarioId = dados?.usuario.id;
  const papelUsuario = dados?.usuario.papel;
  useTempoUso(papelUsuario === 'crianca' ? usuarioId : null);

  const definirAtivo = useCallback((id) => { ativoRef.current = id; setAtivo(id); }, []);

  const atualizarTopo = useCallback(async () => {
    const r = await api.resumo().catch(() => null);
    if (!r || !sessao.usuario) return;
    if (r.travado) await destravar(); // PIN vencido ou área bloqueada: pede na hora, em qualquer página dos pais
    const crianca = sessao.usuario.papel === 'crianca';
    const antes = anterior.current;
    const agora = crianca
      ? { abertas: r.missoesAbertas, saldo: r.saldo, avisos: r.avisosNovos, chat: r.chatNovas }
      : { tarefas: r.tarefasAguardando, resgates: r.resgatesSolicitados, chat: r.chatNovas };
    setResumo(r);

    if (antes && r.chatNovas > antes.chat && ativoRef.current !== 'conversa') avisar('Mensagem nova na conversa da família 💬');
    if (crianca) {
      localStorage.setItem(`taskids.nivel.${sessao.usuario.id}`, r.nivel);
      setNivel(r.nivel);
      // As moedas chegam quando o responsável aprova, em outro aparelho: comemora quando o saldo sobe.
      const chave = `taskids.saldo.${sessao.usuario.id}`;
      const antesSaldo = Number(localStorage.getItem(chave) ?? r.saldo);
      localStorage.setItem(chave, r.saldo);
      if (r.saldo > antesSaldo) { comemorar(); toast(`Chegaram ${r.saldo - antesSaldo} moedas! 🎉`); }
      else if (antes && r.avisosNovos > antes.avisos) avisar('Tem um recado novo para você! 📢');
      else if (antes && r.missoesAbertas > antes.abertas) avisar('Tem missão nova para você! 🎯');
    } else {
      if (antes && r.tarefasAguardando > antes.tarefas) avisar('Tem tarefa nova para aprovar ✅');
      else if (antes && r.resgatesSolicitados > antes.resgates) avisar('Pediram um prêmio da loja 🎁');
    }
    const mudou = antes && JSON.stringify(antes) !== JSON.stringify(agora);
    anterior.current = agora;
    if (mudou) document.dispatchEvent(new CustomEvent(EVENTO_ATUALIZAR));
  }, []);

  useEffect(() => {
    if (!usuarioId) return undefined;
    document.body.classList.add(papelUsuario);
    anterior.current = null;
    atualizarTopo();
    const relogio = setInterval(atualizarTopo, 20_000);
    const voltou = () => { if (!document.hidden) atualizarTopo(); };
    document.addEventListener('visibilitychange', voltou);
    return () => {
      document.body.classList.remove(papelUsuario);
      clearInterval(relogio);
      document.removeEventListener('visibilitychange', voltou);
    };
  }, [usuarioId, papelUsuario, atualizarTopo]);

  // O número do nível vira um atributo do body: o CSS dá acessórios à raposa.
  useEffect(() => {
    if (papelUsuario === 'crianca') document.body.dataset.nivel = Math.min(nivel, 6);
    return () => { delete document.body.dataset.nivel; };
  }, [nivel, papelUsuario]);

  const valor = useMemo(() => ({ resumo, nivel, atualizarTopo, definirAtivo, ativo }), [resumo, nivel, atualizarTopo, definirAtivo, ativo]);

  if (!dados?.token) return <Navigate to={ir('login')} replace />;
  if (papel && dados.usuario.papel !== papel) return <Navigate to={inicio(dados.usuario.papel)} replace />;
  return (
    <TopoContexto.Provider value={valor}>
      <Topo usuario={dados.usuario} />
      <FaixaCompartilhando />
      <Outlet />
      <AssistenteIA />
    </TopoContexto.Provider>
  );
}

async function sair() {
  await pararCompartilhamento().catch(() => {}); // antes do logout: ainda há sessão para avisar o servidor
  await api.auth.logout().catch(() => {});
  sessao.limpar();
  location.href = sessao.destinoDepoisDeSair(); // criança com duas casas continua na outra
}

async function bloquear() {
  await api.auth.pin.bloquear().catch(() => {});
  location.reload(); // a primeira chamada da página pede o PIN
}

function BotaoSom() {
  const [ligado, setLigado] = useState(somLigado());
  return (
    <button type="button" className="texto som" id="som" title="Ligar ou desligar os sons" aria-label="Ligar ou desligar os sons"
      onClick={() => setLigado(alternarSom())}>{ligado ? '🔊' : '🔇'}</button>
  );
}

/** Criança com mais de uma casa (pais separados): troca de família sem digitar nada. */
function SeletorDeCasa({ usuario }) {
  const casas = contas.casas();
  if (casas.length < 2) return null;
  return (
    <select className="casa" aria-label="Trocar de casa" value={usuario.id}
      onChange={(e) => { sessao.trocarPara(Number(e.target.value)); location.href = inicio('crianca'); }}>
      {casas.map((c) => <option key={c.usuario.id} value={c.usuario.id}>🏠 {contas.rotulo(c)}</option>)}
    </select>
  );
}

function Topo({ usuario }) {
  const { resumo, ativo } = useTopo();
  const crianca = usuario.papel === 'crianca';
  const pendencias = resumo ? resumo.tarefasAguardando + resumo.resgatesSolicitados : 0;
  const selo = (id) => {
    if (id === 'conversa' && resumo?.chatNovas && ativo !== 'conversa') return <span className="selo" title={`${resumo.chatNovas} mensagens novas`}>{resumo.chatNovas}</span>;
    if (id === 'aprovacao' && !crianca && pendencias) return <span className="selo" title={`${pendencias} pendências`}>{pendencias}</span>;
    return null;
  };
  return (
    <header className="topo">
      <Link className="marca" to={inicio(usuario.papel)}><Raposa classe="logo" arquivo="logo.png" />TasKids</Link>
      <nav>
        {MENUS[usuario.papel].map(([id, rotulo, caminho]) => (
          <Link key={id} id={`nav-${id}`} to={ir(caminho ?? `${usuario.papel}/${id}`)} aria-current={id === ativo ? 'page' : undefined}>{rotulo}{selo(id)}</Link>
        ))}
      </nav>
      <div className="conta">
        {crianca && <SeletorDeCasa usuario={usuario} />}
        {crianca && <span className="pts" id="saldo">{resumo ? `🪙 ${resumo.saldo}` : ''}</span>}
        {crianca && <BotaoSom />}
        <Link className="perfil" to={ir('perfil')} aria-current={ativo === 'perfil' ? 'page' : undefined}>
          <Avatar {...usuario} />{primeiroNome(usuario.nome)}
        </Link>
        {usuario.temPin && <button type="button" className="texto" title="Trancar a área dos pais agora" onClick={bloquear}>🔒</button>}
        <button type="button" className="texto" onClick={sair}>Sair</button>
      </div>
    </header>
  );
}

/** Enquanto a pessoa compartilha a localização, uma faixa em todas as telas lembra disso e deixa parar com um toque. */
function FaixaCompartilhando() {
  const c = useCompartilhamento();
  if (c.fase !== 'ativo' && c.fase !== 'aguardando') return null;
  return (
    <p className="faixa-local" role="status">📍 Compartilhando sua localização
      <button type="button" onClick={() => pararCompartilhamento()}>Parar</button></p>
  );
}

/** Moldura de cada tela interna: título, subtítulo e o conteúdo. `ativo` marca o item do menu. */
export function Pagina({ ativo, titulo, subtitulo, children }) {
  const { definirAtivo } = useTopo();
  const dados = useSessao();
  useEffect(() => { definirAtivo(ativo); }, [ativo, definirAtivo]);
  const nome = typeof titulo === 'function' ? titulo(dados.usuario) : titulo;
  useEffect(() => { document.title = `TasKids | ${typeof nome === 'string' ? nome.replace(/[^\p{L}\p{N} ,!:]/gu, '').trim() : ''}`; }, [nome]);
  return (
    <main id="pagina">
      <header className="cabecalho"><h1>{nome}</h1>{subtitulo && <p className="suave">{subtitulo}</p>}</header>
      {children}
    </main>
  );
}
