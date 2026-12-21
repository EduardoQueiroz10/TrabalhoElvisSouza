import { useEffect, useRef, useState } from 'react';
import { api } from '../lib/api.js';
import { sessao } from '../lib/base.js';
import { BotaoOuvir } from './ui.jsx';

// A saudação é montada na hora de abrir (e não quando o arquivo é carregado), para usar o nome de quem entrou agora.
const boasVindas = () => ({ role: 'assistant', content: `Oi, ${sessao.usuario?.nome?.split(' ')[0] || 'tudo bem'}! 🦊 Eu sou a Raposinha. Posso ajudar você a entender as missões, moedas, prêmios e outras partes do TasKids. Toque numa pergunta ou escreva a sua!` });

const INICIAIS = {
  crianca: ['Quantas moedas eu tenho?', 'Quais são minhas missões?', 'O que tem na loja?'],
  responsavel: ['O que está esperando aprovação?', 'Como crio uma tarefa?', 'Como convido o outro responsável?'],
};

export default function AssistenteIA() {
  const [aberto, setAberto] = useState(false);
  const [mensagens, setMensagens] = useState(() => [boasVindas()]);
  const [sugestoes, setSugestoes] = useState(() => INICIAIS[sessao.usuario?.papel] ?? INICIAIS.crianca);
  const [modo, setModo] = useState(null); // 'ia' ou 'simples', como a última resposta foi gerada
  const [texto, setTexto] = useState('');
  const [carregando, setCarregando] = useState(false);
  const fim = useRef(null);
  const requisicao = useRef(0);
  const emCurso = useRef(false);
  const entrada = useRef(null);

  // Sempre mostra a mensagem mais nova.
  useEffect(() => { fim.current?.scrollIntoView({ block: 'end' }); }, [mensagens, carregando, aberto]);

  async function perguntar(pergunta) {
    const limpa = pergunta.trim();
    if (!limpa || emCurso.current) return;
    emCurso.current = true;
    const atual = ++requisicao.current;
    const historico = mensagens.slice(-8).map(({ role, content }) => ({ role, content }));
    setMensagens((m) => [...m, { role: 'user', content: limpa }]);
    setTexto('');
    setSugestoes([]);
    setCarregando(true);
    try {
      const r = await api.ia.conversar(limpa, historico);
      if (atual !== requisicao.current) return;
      setMensagens((m) => [...m, { role: 'assistant', content: r.resposta }]);
      setModo(r.modo);
      setSugestoes(r.sugestoes ?? []);
    } catch (erro) {
      if (atual !== requisicao.current) return;
      setMensagens((m) => [...m, { role: 'assistant', content: erro.message }]);
    } finally {
      if (atual === requisicao.current) {
        emCurso.current = false;
        setCarregando(false);
      }
    }
  }

  function recomecar() {
    requisicao.current++;
    emCurso.current = false;
    setCarregando(false);
    setTexto('');
    setMensagens([boasVindas()]);
    setSugestoes(INICIAIS[sessao.usuario?.papel] ?? INICIAIS.crianca);
    setModo(null);
    entrada.current?.focus();
  }

  return <div className="ia-flutuante">
    {aberto && <section className="ia-painel" aria-label="Assistente Raposinha">
      <header>
        <span>🦊 Raposinha <small>Ajuda do TasKids</small></span>
        <span className="ia-acoes">
          <button type="button" className="texto" onClick={recomecar} title="Começar uma conversa nova" aria-label="Começar uma conversa nova">↺</button>
          <button type="button" className="texto" onClick={() => setAberto(false)} aria-label="Fechar assistente">✕</button>
        </span>
      </header>
      <div className="ia-mensagens" role="log" aria-live="polite">
        {mensagens.map((m, i) => (
          <p key={i} className={`ia-bolha ${m.role}`}>
            {m.content}
            {m.role === 'assistant' && i > 0 && <BotaoOuvir texto={m.content} />}
          </p>
        ))}
        {carregando && <p className="ia-bolha assistant">Estou pensando... 💭</p>}
        <div ref={fim} />
      </div>
      {sugestoes.length > 0 && !carregando && (
        <div className="ia-sugestoes" role="group" aria-label="Perguntas sugeridas">
          {sugestoes.map((s) => <button key={s} type="button" className="pequeno" onClick={() => perguntar(s)}>{s}</button>)}
        </div>
      )}
      <form onSubmit={(e) => { e.preventDefault(); perguntar(texto); }} className="ia-envio">
        <input ref={entrada} value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={1000} placeholder="Digite sua dúvida..." aria-label="Sua mensagem" disabled={carregando} />
        <button className="primario" disabled={carregando || !texto.trim()}>Enviar</button>
      </form>
      <small className="ia-aviso">Não compartilhe senhas nem dados pessoais. Para assuntos importantes, fale com um responsável.{modo === 'simples' && ' Estou no modo simples: respondo só sobre o TasKids.'}</small>
    </section>}
    <button type="button" className="ia-abrir" onClick={() => setAberto((v) => !v)} aria-expanded={aberto}>🦊 Ajuda IA</button>
  </div>;
}
