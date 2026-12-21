import { useState } from 'react';
import { api } from '../../lib/api.js';
import { toast } from '../../lib/bus.js';
import { comemorar } from '../../lib/efeitos.js';
import { emojiDaTarefa } from '../../lib/emoji.js';
import { plural, quando } from '../../lib/format.js';
import { useDados } from '../../lib/hooks.js';
import Janela from '../../components/Janela.jsx';
import { Pagina, useTopo } from '../../components/Topo.jsx';
import { BotaoAcao, ChipStatus, Info, ListaOuVazio } from '../../components/ui.jsx';

/** A sequência de dias seguidos chegou a um marco: comemora e avisa. */
function avisarBonus(nome, bonus) {
  if (!bonus) return;
  comemorar(['🔥', '🪙', '⭐']);
  toast(`🔥 ${nome} fez ${bonus.dias} dias seguidos e ganhou +${bonus.moedas} moedas de bônus!`);
}

export default function Aprovacao() {
  const { atualizarTopo } = useTopo();
  const [foto, setFoto] = useState(null); // { t, prova }
  const [dados, carregar] = useDados(async () => {
    const [{ tarefas }, { resgates }] = await Promise.all([api.tarefas.listar(), api.resgates.listar({ status: 'solicitado' })]);
    atualizarTopo();
    return { tarefas, resgates };
  });

  const aprovar = async (t) => {
    const { bonus } = await api.tarefas.aprovar(t.id);
    toast(`${t.crianca.nome} ganhou ${plural(t.pontos, 'moeda', 'moedas')}.`);
    avisarBonus(t.crianca.nome, bonus);
    await carregar();
  };
  const negar = async (t) => {
    const nota = prompt(`Recado para ${t.crianca.nome} (opcional):`);
    if (nota === null) return;
    await api.tarefas.negar(t.id, nota.trim() || null);
    toast('Tarefa devolvida para refazer.');
    await carregar();
  };
  const entregar = async (r) => {
    await api.resgates.entregar(r.id);
    toast('Entrega registrada.');
    await carregar();
  };
  /** A foto-prova só é pedida ao servidor quando o responsável quer ver, e some depois da decisão. */
  const verFoto = async (t) => {
    const { prova } = await api.tarefas.prova(t.id);
    setFoto({ t, prova });
  };
  // Grupos: uma aprovação só para o grupo, e as moedas saem quando todas as tarefas dele estiverem aprovadas.
  const aprovarGrupo = async (doGrupo) => {
    const { grupo, crianca } = doGrupo[0];
    const r = await api.grupos.aprovar(grupo.id);
    if (r.grupo) {
      comemorar(['🎉', '🪙', '⭐']);
      toast(`🎉 ${crianca.nome} terminou o grupo "${r.grupo.titulo}" e ganhou ${plural(r.grupo.moedas, 'moeda', 'moedas')}!`);
    } else {
      toast(`${plural(r.aprovadas, 'tarefa aprovada', 'tarefas aprovadas')}. As moedas saem quando o grupo todo estiver aprovado.`);
    }
    avisarBonus(crianca.nome, r.bonus);
    await carregar();
  };

  const linhaTarefa = (t) => (
    <div className="linha" key={t.id}>
      <Info titulo={`${emojiDaTarefa(t)} ${t.titulo}`} metas={[t.crianca.nome, `Enviada ${quando(t.enviadaEm).toLowerCase()}`, t.temProva && '📷 com foto']} />
      <div className="acoes">
        {t.temProva && <BotaoAcao className="pequeno" onClick={() => verFoto(t)}>Ver foto</BotaoAcao>}
        <BotaoAcao className="ok pequeno" onClick={() => aprovar(t)}>Aprovar +{t.pontos}</BotaoAcao>
        <BotaoAcao className="perigo pequeno" onClick={() => negar(t)}>Negar</BotaoAcao>
      </div>
    </div>
  );

  function CartaoGrupo({ doGrupo }) {
    const { grupo, crianca } = doGrupo[0];
    const esperando = doGrupo.filter((t) => t.status === 'aguardando');
    const semFazer = doGrupo.filter((t) => t.status === 'pendente' || t.status === 'negada').length;
    const total = doGrupo.reduce((soma, t) => soma + t.pontos, 0);
    return (
      <div className="grupo-cartao">
        <div className="linha">
          <span className="emoji grande" aria-hidden="true">{grupo.emoji ?? '🧩'}</span>
          <Info titulo={`${grupo.titulo} (grupo)`} metas={[crianca.nome, semFazer
            ? `${total} 🪙 saem quando todas forem aprovadas. Faltam ${plural(semFazer, 'tarefa', 'tarefas')} ainda sem fazer.`
            : `Ao aprovar, ${crianca.nome} ganha ${total} 🪙.`]} />
          <BotaoAcao className="ok pequeno" onClick={() => aprovarGrupo(doGrupo)}>Aprovar {plural(esperando.length, 'tarefa', 'tarefas')}</BotaoAcao>
        </div>
        <ul className="itens-lista">
          {doGrupo.map((t) => (
            <li key={t.id}>
              {`${emojiDaTarefa(t)} ${t.titulo} `}<ChipStatus status={t.status} />{t.temProva && ' 📷'}
              {t.status === 'aguardando' && (
                <span className="acoes">
                  {t.temProva && <BotaoAcao className="pequeno" onClick={() => verFoto(t)}>Ver foto</BotaoAcao>}
                  <BotaoAcao className="perigo pequeno" onClick={() => negar(t)}>Negar</BotaoAcao>
                </span>
              )}
            </li>
          ))}
        </ul>
      </div>
    );
  }

  let tarefasItens = [];
  if (dados) {
    const { tarefas } = dados;
    const esperando = tarefas.filter((t) => t.status === 'aguardando');
    const idsDosGrupos = [...new Set(esperando.filter((t) => t.grupo).map((t) => t.grupo.id))];
    tarefasItens = [
      ...idsDosGrupos.map((id) => <CartaoGrupo key={`g${id}`} doGrupo={tarefas.filter((t) => t.grupo?.id === id).sort((a, b) => a.id - b.id)} />),
      ...esperando.filter((t) => !t.grupo).map(linhaTarefa),
    ];
  }

  return (
    <Pagina ativo="aprovacao" titulo="Aprovações">
      <section><h2>Tarefas para aprovar</h2><div className="lista" id="tarefas">
        {dados && <ListaOuVazio vazio="Nada para aprovar." itens={tarefasItens} />}
      </div></section>
      <section><h2>Recompensas para entregar</h2><div className="lista" id="resgates">
        {dados && <ListaOuVazio vazio="Nenhuma recompensa esperando entrega." itens={dados.resgates.map((r) => (
          <div className="linha" key={r.id}>
            <Info titulo={`${r.crianca.nome} resgatou "${r.titulo}"`} metas={[quando(r.criadoEm), plural(r.custo, 'moeda', 'moedas')]} />
            <BotaoAcao className="primario pequeno" onClick={() => entregar(r)}>Marcar como entregue</BotaoAcao>
          </div>
        ))} />}
      </div></section>
      {foto && (
        <Janela classe="foto-prova" aoFechar={() => setFoto(null)}>
          <form method="dialog">
            <h2>{foto.t.crianca.nome}: {foto.t.titulo}</h2>
            <img src={foto.prova} alt={`Foto enviada por ${foto.t.crianca.nome}`} />
            <div className="acoes"><button className="primario">Fechar</button></div>
          </form>
        </Janela>
      )}
    </Pagina>
  );
}
