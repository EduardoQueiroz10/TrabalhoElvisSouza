import { useEffect, useState } from 'react';
import { api } from '../../lib/api.js';
import { toast } from '../../lib/bus.js';
import { EMOJIS_RAPIDOS, emojiDaTarefa, resumoDosDias, sugerirEmoji } from '../../lib/emoji.js';
import { prazo } from '../../lib/format.js';
import { useAcao, useDados } from '../../lib/hooks.js';
import { Pagina, useTopo } from '../../components/Topo.jsx';
import { BotaoAcao, ChipStatus, Grupos, Info, ListaOuVazio } from '../../components/ui.jsx';
import { CartaoGrupo, FormularioGrupo, LinhaModelo } from './Grupos.jsx';
import { REPETICAO_VAZIA, SeletorRepeticao, diasEscolhidos } from './Repeticao.jsx';

const GRUPOS = [
  ['A fazer', (t) => t.status === 'pendente' || t.status === 'negada'],
  ['Aguardando aprovação', (t) => t.status === 'aguardando'],
  ['Concluídas recentemente', (t) => t.status === 'aprovada', 10],
];
const VAZIO = { titulo: '', crianca: '', pontos: 10, prazo: '', emoji: '', descricao: '', repeticao: REPETICAO_VAZIA };

/** Agrupa as tarefas que pertencem a grupos: [[tarefas do grupo A], [tarefas do grupo B]]. */
function porGrupo(tarefas) {
  const mapa = new Map();
  for (const t of tarefas.filter((x) => x.grupo)) mapa.set(t.grupo.id, [...(mapa.get(t.grupo.id) ?? []), t]);
  return [...mapa.values()].map((g) => g.sort((a, b) => a.id - b.id)); // na ordem em que o grupo foi montado
}

export default function Tarefas() {
  const { atualizarTopo } = useTopo();
  const [dados, carregar] = useDados(async () => {
    const [{ tarefas }, { repeticoes }, { modelos }] = await Promise.all([api.tarefas.listar(), api.repeticoes.listar(), api.grupos.modelos()]);
    return { tarefas, repeticoes, modelos };
  });
  const [criancas, setCriancas] = useState([]);
  const [f, setF] = useState(VAZIO);
  const [emojiEscolhido, setEmojiEscolhido] = useState(false); // se a pessoa mexeu, a sugestão deixa de sobrescrever
  const [grupoAberto, setGrupoAberto] = useState(false);
  const [ocupado, rodar] = useAcao();

  useEffect(() => {
    api.familia.obter().then(({ membros }) => {
      const lista = membros.filter((m) => m.papel === 'crianca');
      setCriancas(lista);
      if (!lista.length) toast('Cadastre uma criança em Família para criar tarefas.', 'erro');
    }).catch((erro) => toast(erro.message, 'erro'));
  }, []);
  useEffect(() => {
    // começando do zero: o grupo já aparece aberto
    if (dados && !dados.tarefas.length && !dados.repeticoes.length && !dados.modelos.length) setGrupoAberto(true);
  }, [dados]);

  const semCriancas = !criancas.length;
  // Com mais de uma criança, ninguém vem escolhido: assim nada vai para o filho errado por esquecimento.
  const crianca = criancas.length === 1 && !f.crianca ? String(criancas[0].id) : f.crianca;
  const mudar = (campo) => (e) => setF({ ...f, [campo]: e.target.value });

  const excluir = async (t) => {
    if (!confirm(`Excluir a tarefa "${t.titulo}"?`)) return;
    await api.tarefas.excluir(t.id);
    toast('Tarefa excluída.');
    await carregar();
    atualizarTopo();
  };
  const parar = async (r) => {
    if (!confirm(`Parar de repetir "${r.titulo}"? A tarefa de hoje, se ainda não foi começada, também sai.`)) return;
    await api.repeticoes.excluir(r.id);
    toast('Essa tarefa não vai mais se repetir.');
    await carregar();
  };

  const linha = (t) => (
    <div className="linha" key={t.id}>
      <Info titulo={`${emojiDaTarefa(t)} ${t.titulo}`} metas={[t.crianca.nome, prazo(t.prazo), t.repete && '🔁 repete', t.descricao, t.nota && <span className="recado">Recado: {t.nota}</span>]} />
      <span className="pts">+{t.pontos} 🪙</span>
      <ChipStatus status={t.status} />
      {t.status !== 'aprovada' && <BotaoAcao className="pequeno perigo" aria-label={`Excluir ${t.titulo}`} onClick={() => excluir(t)}>Excluir</BotaoAcao>}
    </div>
  );

  const doGrupo = dados ? porGrupo(dados.tarefas) : [];
  const repeticoesEModelos = dados ? [
    ...dados.modelos.map((m) => <LinhaModelo key={`m${m.id}`} m={m} aoMudar={carregar} />),
    ...dados.repeticoes.map((r) => (
      <div className="linha" key={`r${r.id}`}>
        <Info titulo={`${r.emoji ?? sugerirEmoji(r.titulo)} ${r.titulo}`} metas={[r.crianca.nome, resumoDosDias(r.dias)]} />
        <span className="pts">+{r.pontos} 🪙</span>
        <BotaoAcao className="pequeno perigo" onClick={() => parar(r)}>Parar de repetir</BotaoAcao>
      </div>
    )),
  ] : [];

  return (
    <Pagina ativo="tarefas" titulo="Tarefas">
      <section>
        <h2>Nova tarefa</h2>
        <form className="formulario" id="f-tarefa" onSubmit={(e) => {
          e.preventDefault();
          rodar(async () => {
            const nome = criancas.find((c) => String(c.id) === crianca)?.nome;
            const base = { titulo: f.titulo, criancaId: Number(crianca), pontos: Number(f.pontos), descricao: f.descricao || null, emoji: f.emoji.trim() || null };
            if (f.repeticao.repetir) {
              const dias = diasEscolhidos(f.repeticao);
              if (!dias.length) throw new Error('Escolha pelo menos um dia da semana.');
              await api.repeticoes.criar({ ...base, dias });
              toast(`${resumoDosDias(dias)}: tarefa repetida para ${nome}.`);
            } else {
              await api.tarefas.criar({ ...base, prazo: f.prazo || null });
              toast(`Tarefa criada para ${nome}.`);
            }
            setF(VAZIO);
            setEmojiEscolhido(false);
            await carregar();
          });
        }}>
          <label>Título <input name="titulo" required minLength={2} maxLength={100} placeholder="Arrumar a cama" disabled={semCriancas} value={f.titulo}
            onChange={(e) => {
              const titulo = e.target.value;
              setF({ ...f, titulo, ...(emojiEscolhido ? {} : { emoji: titulo.trim().length >= 2 ? sugerirEmoji(titulo) : '' }) });
            }} /></label>
          <label>Para quem
            <select name="crianca" required disabled={semCriancas} value={crianca} onChange={mudar('crianca')}>
              {criancas.length > 1 && <option value="" disabled>Escolha...</option>}
              {criancas.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </select>
          </label>
          <label>Moedas <input name="pontos" type="number" min={1} max={1000} required disabled={semCriancas} value={f.pontos} onChange={mudar('pontos')} /></label>
          <SeletorRepeticao rotuloNao="Não repete" desabilitado={semCriancas} valor={f.repeticao} aoMudar={(repeticao) => setF({ ...f, repeticao, prazo: repeticao.repetir ? '' : f.prazo })}
            prazo={f.prazo} aoMudarPrazo={(p) => setF({ ...f, prazo: p })} />
          <label>Emoji <input name="emoji" maxLength={8} placeholder="🎯" aria-describedby="dica-emoji" disabled={semCriancas} value={f.emoji}
            onChange={(e) => { setEmojiEscolhido(true); setF({ ...f, emoji: e.target.value }); }} /></label>
          <div className="largo emojis" id="emojis" role="group" aria-label="Escolher emoji">
            {EMOJIS_RAPIDOS.map((e) => <button key={e} type="button" className="emoji-opcao" aria-label={`Usar ${e}`} disabled={semCriancas} onClick={() => { setEmojiEscolhido(true); setF({ ...f, emoji: e }); }}>{e}</button>)}
          </div>
          <p className="largo suave" id="dica-emoji">A criança reconhece a missão pelo desenho, mesmo sem ler. Sugerimos um emoji pelo título; troque se quiser.</p>
          <label className="largo">Detalhes (opcional) <input name="descricao" maxLength={500} disabled={semCriancas} value={f.descricao} onChange={mudar('descricao')} /></label>
          <div className="acoes"><button className="primario" disabled={ocupado || semCriancas}>Adicionar tarefa</button></div>
        </form>
      </section>
      <section>
        <details id="det-grupos" open={grupoAberto} onToggle={(e) => setGrupoAberto(e.currentTarget.open)}>
          <summary><h2>🧩 Grupo de tarefas</h2></summary>
          <p className="suave">Junte várias tarefas num grupo. A criança só ganha as moedas quando terminar <strong>tudo</strong> o que está no grupo (e você aprovar). Ela vê o grupo como uma lista para ir marcando.</p>
          <FormularioGrupo criancas={criancas} aoCriar={carregar} />
        </details>
      </section>
      {dados && (dados.repeticoes.length > 0 || dados.modelos.length > 0) && (
        <section id="repeticoes"><h2>Tarefas e grupos que se repetem</h2><div className="lista" id="lista-repeticoes"><ListaOuVazio itens={repeticoesEModelos} /></div></section>
      )}
      {doGrupo.length > 0 && (
        <section id="sec-grupos"><h2>Grupos</h2><div className="lista" id="lista-grupos">
          {doGrupo.map((g) => <CartaoGrupo key={g[0].grupo.id} tarefas={g} aoMudar={carregar} />)}
        </div></section>
      )}
      <section><h2>Tarefas da família</h2><div id="lista">
        {dados && <Grupos itens={dados.tarefas.filter((t) => !t.grupo)} definicoes={GRUPOS} linha={linha} vazio="Nenhuma tarefa solta. Crie uma acima ou monte um grupo." />}
      </div></section>
    </Pagina>
  );
}
