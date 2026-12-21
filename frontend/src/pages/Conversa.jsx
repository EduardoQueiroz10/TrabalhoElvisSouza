import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { api } from '../lib/api.js';
import { toast } from '../lib/bus.js';
import { quando } from '../lib/format.js';
import { useSessao } from '../lib/hooks.js';
import { Pagina, useTopo } from '../components/Topo.jsx';
import { Avatar, BotaoAcao, BotaoOuvir } from '../components/ui.jsx';

export default function Conversa() {
  const { usuario } = useSessao();
  const { atualizarTopo } = useTopo();
  const responsavel = usuario.papel === 'responsavel';
  const caixa = useRef(null);
  const autores = useRef(new Map()); // id -> { nome, papel, foto, avatar }
  const ultimoId = useRef(0);
  const rolar = useRef(true);
  const [mensagens, setMensagens] = useState([]);
  const [criancasEscrevem, setCriancasEscrevem] = useState(true);
  const [texto, setTexto] = useState('');

  /** Mostra as mensagens novas; só rola para o fim se a pessoa já estava no fim (para não atrapalhar quem relê). */
  const mostrar = useCallback(({ mensagens: novas, autores: novosAutores, config }) => {
    novosAutores.forEach((a) => autores.current.set(a.id, a));
    const el = caixa.current;
    const noFim = !el || el.scrollHeight - el.scrollTop - el.clientHeight < 80;
    rolar.current = noFim || novas.some((m) => m.autorId === usuario.id);
    if (novas.length) {
      setMensagens((antes) => [...antes, ...novas]);
      ultimoId.current = novas.at(-1).id;
    }
    setCriancasEscrevem(config.criancasEscrevem);
  }, [usuario.id]);

  const atualizar = useCallback(async () => {
    const dados = await api.chat.listar(ultimoId.current || undefined);
    if (dados.mensagens.length || !ultimoId.current) mostrar(dados);
    if (dados.mensagens.length && !document.hidden) { await api.chat.lido(); atualizarTopo(); }
  }, [mostrar, atualizarTopo]);

  useEffect(() => {
    let ativo = true;
    (async () => {
      try {
        await atualizar();
        await api.chat.lido();
        atualizarTopo();
        if (ativo && caixa.current) caixa.current.scrollTop = caixa.current.scrollHeight;
      } catch (erro) {
        toast(erro.message, 'erro');
      }
    })();
    // Conversa precisa ser rápida: confere a cada poucos segundos enquanto a página está aberta.
    const relogio = setInterval(() => { if (!document.hidden) atualizar().catch(() => {}); }, 4000);
    return () => { ativo = false; clearInterval(relogio); };
  }, [atualizar, atualizarTopo]);

  useLayoutEffect(() => {
    if (rolar.current && caixa.current) caixa.current.scrollTop = caixa.current.scrollHeight;
  }, [mensagens]);

  const pausado = !criancasEscrevem && !responsavel;
  const enviar = async (e) => {
    e?.preventDefault();
    const limpo = texto.trim();
    if (!limpo) return;
    try {
      await api.chat.enviar(limpo);
      setTexto('');
      await atualizar();
    } catch (erro) {
      toast(erro.message, 'erro');
    }
  };

  const bolha = (m) => {
    const dele = m.autorId === usuario.id;
    const autor = autores.current.get(m.autorId) ?? { nome: 'Alguém da família' };
    return (
      <div className={`bolha${dele ? ' minha' : ''}`} id={`msg-${m.id}`} key={m.id}>
        {!dele && <Avatar nome={autor.nome} foto={autor.foto} avatar={autor.avatar} />}
        <div className="balao">
          <small className="quem">{dele ? 'Você' : `${autor.nome}${autor.papel === 'responsavel' ? ' (responsável)' : ''}`}</small>
          <p>{m.texto}</p>
          <small className="hora">{quando(m.criadaEm)} <BotaoOuvir texto={m.texto} />
            {(dele || responsavel) && (
              <BotaoAcao className="texto apagar" title="Apagar esta mensagem" aria-label="Apagar esta mensagem" onClick={async () => {
                await api.chat.apagar(m.id);
                setMensagens((l) => l.filter((x) => x.id !== m.id));
              }}>🗑</BotaoAcao>
            )}
          </small>
        </div>
      </div>
    );
  };

  return (
    <Pagina ativo="conversa" titulo="Conversa da família 💬">
      <p className="suave">Uma conversa só da família: só quem está na família vê e escreve aqui. Sem links, sem fotos e sem pessoas de fora. Ficam guardadas as últimas 500 mensagens.</p>
      {responsavel && (
        <label className="check" id="controle-pais">
          <input type="checkbox" id="criancas-escrevem" checked={criancasEscrevem} onChange={async (e) => {
            const marcado = e.target.checked;
            try {
              await api.chat.config(marcado);
              setCriancasEscrevem(marcado);
              toast(marcado ? 'As crianças podem escrever.' : 'As crianças agora só leem.');
            } catch (erro) { toast(erro.message, 'erro'); }
          }} /> As crianças podem escrever
        </label>
      )}
      <div className="chat" id="chat" ref={caixa} role="log" aria-live="polite" aria-label="Mensagens da família">
        {mensagens.map(bolha)}
        {!mensagens.length && <p className="vazio suave">Ainda não tem mensagens. Que tal dizer um oi? 👋</p>}
      </div>
      {pausado && <p className="suave" id="aviso-leitura">As crianças estão só lendo por enquanto. Um responsável pode liberar a escrita.</p>}
      <form className="chat-envio" id="f-chat" onSubmit={enviar}>
        <textarea name="texto" rows={2} maxLength={500} required placeholder="Escreva uma mensagem..." aria-label="Mensagem" disabled={pausado}
          value={texto} onChange={(e) => setTexto(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); enviar(); } }} />
        <button className="primario" disabled={pausado}>Enviar</button>
      </form>
    </Pagina>
  );
}
