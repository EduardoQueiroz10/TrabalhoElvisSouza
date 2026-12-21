/** Grupos de tarefas na tela do responsável: formulário de criação, cartão de cada grupo e linha dos grupos que se repetem. */
import { useState } from 'react';
import { api } from '../../lib/api.js';
import { toast } from '../../lib/bus.js';
import { emojiDaTarefa, resumoDosDias, sugerirEmoji } from '../../lib/emoji.js';
import { plural } from '../../lib/format.js';
import { useAcao } from '../../lib/hooks.js';
import { BotaoAcao, ChipStatus, Info } from '../../components/ui.jsx';
import { SeletorRepeticao, REPETICAO_VAZIA, diasEscolhidos } from './Repeticao.jsx';

const MIN_ITENS = 2;
const MAX_ITENS = 15;
let proxima = 1;
const novoItem = () => ({ chave: proxima++, emoji: '', titulo: '', pontos: 5, escolheuEmoji: false });
const VAZIO = () => ({ titulo: '', crianca: '', emoji: '', prazo: '', repeticao: REPETICAO_VAZIA, itens: [novoItem(), novoItem()] });

export function FormularioGrupo({ criancas, aoCriar }) {
  const [f, setF] = useState(VAZIO);
  const [ocupado, rodar] = useAcao();
  const semCriancas = !criancas.length;
  const valor = criancas.length === 1 && !f.crianca ? String(criancas[0].id) : f.crianca;
  const mudarItem = (chave, mudancas) => setF((a) => ({ ...a, itens: a.itens.map((i) => (i.chave === chave ? { ...i, ...mudancas } : i)) }));

  const preenchidos = f.itens.filter((i) => i.titulo.trim());
  const total = preenchidos.reduce((soma, i) => soma + (Number(i.pontos) || 0), 0);

  return (
    <form className="formulario" id="f-grupo" onSubmit={(e) => {
      e.preventDefault();
      rodar(async () => {
        const nome = criancas.find((c) => String(c.id) === valor)?.nome;
        const itens = preenchidos.map((i) => ({ titulo: i.titulo.trim(), emoji: i.emoji.trim() || null, pontos: Number(i.pontos) }));
        if (itens.length < MIN_ITENS) throw new Error(`Preencha pelo menos ${MIN_ITENS} tarefas do grupo.`);
        const repete = Boolean(f.repeticao.repetir);
        const dias = repete ? diasEscolhidos(f.repeticao) : null;
        if (repete && !dias.length) throw new Error('Escolha pelo menos um dia da semana.');
        const { grupo } = await api.grupos.criar({ titulo: f.titulo, emoji: f.emoji.trim() || null, criancaId: Number(valor), itens, dias, prazo: dias ? null : f.prazo || null });
        toast(`Grupo "${grupo.titulo}" criado para ${nome}: ${plural(grupo.total, 'moeda', 'moedas')} ao terminar tudo.`);
        setF(VAZIO());
        await aoCriar();
      });
    }}>
      <label>Nome do grupo <input name="titulo" required minLength={2} maxLength={60} placeholder="Rotina da noite" disabled={semCriancas} value={f.titulo} onChange={(e) => setF({ ...f, titulo: e.target.value })} /></label>
      <label>Para quem
        <select name="crianca" required disabled={semCriancas} value={valor} onChange={(e) => setF({ ...f, crianca: e.target.value })}>
          {criancas.length > 1 && <option value="" disabled>Escolha...</option>}
          {criancas.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
        </select>
      </label>
      <label>Emoji <input name="emoji" maxLength={8} placeholder="🌙" disabled={semCriancas} value={f.emoji} onChange={(e) => setF({ ...f, emoji: e.target.value })} /></label>
      <SeletorRepeticao rotuloNao="Só desta vez" desabilitado={semCriancas} valor={f.repeticao} aoMudar={(repeticao) => setF({ ...f, repeticao, prazo: repeticao.repetir ? '' : f.prazo })}
        prazo={f.prazo} aoMudarPrazo={(prazo) => setF({ ...f, prazo })} />
      <div className="largo">
        <p className="rotulo-itens" id="rotulo-itens">Tarefas do grupo (título e moedas de cada uma)</p>
        <div className="itens-grupo" id="g-itens" role="group" aria-labelledby="rotulo-itens">
          {f.itens.map((i) => (
            <div className="item-grupo" key={i.chave}>
              <input className="item-emoji" maxLength={8} placeholder="🎯" aria-label="Emoji da tarefa" disabled={semCriancas} value={i.emoji}
                onChange={(e) => mudarItem(i.chave, { emoji: e.target.value, escolheuEmoji: true })} />
              <input className="item-titulo" maxLength={100} placeholder="Tomar banho" aria-label="Título da tarefa" disabled={semCriancas} value={i.titulo}
                onChange={(e) => {
                  const titulo = e.target.value;
                  mudarItem(i.chave, { titulo, ...(i.escolheuEmoji ? {} : { emoji: titulo.trim().length >= 2 ? sugerirEmoji(titulo) : '' }) });
                }} />
              <input className="item-pontos" type="number" min={1} max={1000} aria-label="Moedas da tarefa" disabled={semCriancas} value={i.pontos} onChange={(e) => mudarItem(i.chave, { pontos: e.target.value })} />
              <button type="button" className="pequeno perigo" aria-label="Remover esta tarefa" onClick={() => {
                if (f.itens.length <= MIN_ITENS) return toast(`Um grupo precisa de pelo menos ${MIN_ITENS} tarefas.`, 'erro');
                return setF({ ...f, itens: f.itens.filter((x) => x.chave !== i.chave) });
              }}>✕</button>
            </div>
          ))}
        </div>
        <div className="acoes">
          <button type="button" id="g-mais" className="pequeno" disabled={semCriancas} onClick={() => {
            if (f.itens.length >= MAX_ITENS) return toast(`No máximo ${MAX_ITENS} tarefas por grupo.`, 'erro');
            return setF({ ...f, itens: [...f.itens, novoItem()] });
          }}>+ Adicionar outra tarefa</button>
        </div>
      </div>
      <p className="largo" id="g-total" aria-live="polite">
        {preenchidos.length ? `O grupo vale ${plural(total, 'moeda', 'moedas')}, pagas de uma vez quando as ${preenchidos.length} tarefas estiverem concluídas e aprovadas.` : ''}
      </p>
      <div className="acoes"><button className="primario" disabled={ocupado || semCriancas}>Criar grupo</button></div>
    </form>
  );
}

/** Cartão de um grupo criado (tarefas = as tarefas dele, todas da mesma criança). */
export function CartaoGrupo({ tarefas, aoMudar }) {
  const { grupo } = tarefas[0];
  const total = tarefas.reduce((soma, t) => soma + t.pontos, 0);
  const aprovadas = tarefas.filter((t) => t.status === 'aprovada').length;
  return (
    <div className="grupo-cartao">
      <div className="linha">
        <span className="emoji grande" aria-hidden="true">{grupo.emoji ?? '🧩'}</span>
        <Info titulo={grupo.titulo} metas={[tarefas[0].crianca.nome, grupo.repete && '🔁 grupo do dia', `${aprovadas} de ${tarefas.length} aprovadas`]} />
        <span className="pts">{total} 🪙</span>
        {grupo.pago
          ? <span className="chip chip-aprovada">Moedas pagas ✅</span>
          : (
            <BotaoAcao className="pequeno perigo" aria-label={`Excluir o grupo ${grupo.titulo}`} onClick={async () => {
              if (!confirm(`Excluir o grupo "${grupo.titulo}" e as ${tarefas.length} tarefas dele?`)) return;
              await api.grupos.excluir(grupo.id);
              toast('Grupo excluído.');
              await aoMudar();
            }}>Excluir grupo</BotaoAcao>
          )}
      </div>
      <ul className="itens-lista">
        {tarefas.map((t) => <li key={t.id}>{`${emojiDaTarefa(t)} ${t.titulo}`} <ChipStatus status={t.status} /></li>)}
      </ul>
    </div>
  );
}

/** Linha de um grupo que se repete (modelo). */
export const LinhaModelo = ({ m, aoMudar }) => (
  <div className="linha">
    <Info titulo={`${m.emoji ?? '🧩'} ${m.titulo} (grupo)`} metas={[m.crianca.nome, resumoDosDias(m.dias), plural(m.itens.length, 'tarefa', 'tarefas')]} />
    <span className="pts">{m.total} 🪙</span>
    <BotaoAcao className="pequeno perigo" onClick={async () => {
      if (!confirm(`Parar de repetir o grupo "${m.titulo}"? O grupo de hoje, se ainda não foi começado, também sai.`)) return;
      await api.grupos.excluir(m.id);
      toast('Esse grupo não vai mais se repetir.');
      await aoMudar();
    }}>Parar de repetir</BotaoAcao>
  </div>
);
