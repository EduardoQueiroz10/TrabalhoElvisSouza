import { useState } from 'react';
import { FiltroMissoes, FILTROS_MISSOES } from '../../components/FiltroMissoes.jsx';
import { api } from '../../lib/api.js';
import { toast } from '../../lib/bus.js';
import { comemorar } from '../../lib/efeitos.js';
import { emojiDaTarefa } from '../../lib/emoji.js';
import { reduzirImagem } from '../../lib/foto.js';
import { dataLocal, plural, prazo, primeiroNome, quando } from '../../lib/format.js';
import { useDados } from '../../lib/hooks.js';
import { Pagina, useTopo } from '../../components/Topo.jsx';
import { BarraXp, BotaoAcao, BotaoOuvir, ChipStatus, Grupos, Info, Mascote } from '../../components/ui.jsx';

const aFazer = (t) => t.status === 'pendente' || t.status === 'negada';
const GRUPOS = [
  ['🎯 Missões para fazer', aFazer],
  ['⏳ O responsável vai conferir', (t) => t.status === 'aguardando'],
  ['🏆 Já conquistadas', (t) => t.status === 'aprovada', 8],
];
const total = (tarefas) => tarefas.reduce((soma, t) => soma + t.pontos, 0);

/** Quantas missões abertas, das de mais moedas para as de menos, somam o que falta para a meta. */
function missoesParaMeta(abertas, falta) {
  let soma = 0;
  const ordenadas = abertas.map((t) => t.pontos).sort((a, b) => b - a);
  for (let i = 0; i < ordenadas.length; i++) if ((soma += ordenadas[i]) >= falta) return i + 1;
  return null;
}

/** Os grupos da criança: [[tarefas do grupo A], [tarefas do grupo B]]. */
function porGrupo(tarefas) {
  const mapa = new Map();
  for (const t of tarefas.filter((x) => x.grupo)) mapa.set(t.grupo.id, [...(mapa.get(t.grupo.id) ?? []), t]);
  return [...mapa.values()].map((g) => g.sort((a, b) => a.id - b.id)); // na ordem em que o responsável montou o grupo
}

function fala(tarefas, { saldo, meta, avisosNovos }) {
  const fazer = tarefas.filter(aFazer);
  if (avisosNovos) return 'Tem um recado para você lá em cima. Toque em "Entendi" quando ler!';
  if (!tarefas.length) return 'Ainda não tem missões. Peça ao responsável para criar algumas!';
  if (fazer.some((t) => t.status === 'negada')) return 'Algumas missões pedem um capricho extra. Leia o recado do responsável!';
  const quaseLa = porGrupo(tarefas).find((g) => !g[0].grupo.pago && g.filter(aFazer).length === 1);
  if (quaseLa) return `Falta só 1 missão do grupo ${quaseLa[0].grupo.emoji ?? '🧩'} ${quaseLa[0].grupo.titulo} para ganhar ${total(quaseLa)} 🪙!`;
  if (meta) {
    const falta = meta.custo - saldo;
    if (falta <= 0) return `Você já pode resgatar ${meta.emoji ?? '🎁'} ${meta.titulo}! Vai na loja!`;
    const n = missoesParaMeta(fazer.filter((t) => !t.grupo), falta);
    return n
      ? `Faltam só ${plural(n, 'missão', 'missões')} para ganhar ${meta.emoji ?? '🎁'} ${meta.titulo}. Bora?`
      : `Faltam ${falta} 🪙 para ${meta.emoji ?? '🎁'} ${meta.titulo}. Cada missão ajuda!`;
  }
  if (fazer.length) return `Você tem ${plural(fazer.length, 'missão', 'missões')} esperando. Bora ganhar moedas?`;
  if (tarefas.some((t) => t.status === 'aguardando')) return 'Tudo enviado! Agora é só esperar o responsável conferir.';
  return 'Missões em dia! Que tal dar uma olhada na loja?';
}

function CartaoAviso({ a, aoLer }) {
  const punicao = a.tipo === 'punicao';
  const texto = punicao ? `Você perdeu ${plural(a.pontos, 'moeda', 'moedas')}. Motivo: ${a.texto}` : a.texto;
  return (
    <div className={`aviso-crianca${punicao ? ' punicao' : ''}`} role="alert">
      <span className="emoji grande" aria-hidden="true">{punicao ? '👎' : '📢'}</span>
      <div><strong>{punicao ? `${a.autor} tirou moedas` : `Recado de ${a.autor}`}</strong><p>{texto}</p><small className="suave">{quando(a.criadaEm)}</small></div>
      <BotaoOuvir texto={`${punicao ? `${a.autor} tirou moedas.` : `Recado de ${a.autor}.`} ${texto}`} />
      <BotaoAcao className="ok" onClick={aoLer}>✅ Entendi</BotaoAcao>
    </div>
  );
}

export default function Tarefas() {
  const [filtro, setFiltro] = useState('todas');
  const { atualizarTopo } = useTopo();
  const [dados, carregar] = useDados(async () => {
    const [{ tarefas }, resumo, { avisos }] = await Promise.all([api.tarefas.listar(), api.resumo(), api.avisos.listar()]);
    atualizarTopo();
    return { tarefas, resumo, avisos };
  });

  const concluir = async (tarefa, prova) => {
    await api.tarefas.concluir(tarefa.id, prova);
    comemorar(['⭐', '🎉', '✨'], 'ok');
    toast('Muito bem! Quando o responsável aprovar, as moedas chegam.');
    await carregar();
  };
  // Foto é opcional: a criança tira uma foto da missão feita e o responsável vê antes de aprovar.
  const comFoto = async (tarefa, entrada) => {
    const arquivo = entrada.files[0];
    entrada.value = '';
    if (!arquivo) return;
    try {
      await concluir(tarefa, await reduzirImagem(arquivo, { lado: 640, quadrado: false, qualidade: 0.6 }));
    } catch (erro) {
      toast(erro.message, 'erro');
    }
  };

  function linha(t, noGrupo = false) {
    return (
      <div className="linha missao" key={t.id}>
        <span className="emoji grande" aria-hidden="true">{emojiDaTarefa(t)}</span>
        <Info titulo={t.titulo} metas={[prazo(t.prazo), t.repete && '🔁 repete', t.descricao,
          t.status === 'negada' && <span className="recado">{t.nota ? `Recado do responsável: ${t.nota}` : 'O responsável pediu para refazer.'}</span>]} />
        <BotaoOuvir texto={noGrupo ? `${t.titulo}. ${t.descricao ?? ''}` : `${t.titulo}. ${t.descricao ?? ''} Vale ${t.pontos} moedas.`} />
        {!noGrupo && <span className="pts">+{t.pontos} 🪙</span>}
        {aFazer(t) ? (
          <div className="acoes">
            <BotaoAcao className="ok" onClick={() => concluir(t)}>Terminei! ✅</BotaoAcao>
            <label className="btn foto-botao" title="Terminei com foto" aria-label="Terminei com foto">📷
              <input type="file" accept="image/*" capture="environment" hidden onChange={(e) => comFoto(t, e.target)} />
            </label>
          </div>
        ) : <ChipStatus status={t.status} />}
      </div>
    );
  }

  /** Um grupo é uma lista para ir marcando: só no fim, com tudo aprovado, as moedas chegam juntas. */
  function cartaoGrupo(doGrupo) {
    const { grupo } = doGrupo[0];
    const moedas = total(doGrupo);
    const prontas = doGrupo.filter((t) => t.status === 'aguardando' || t.status === 'aprovada').length;
    const frase = grupo.pago ? `Moedas recebidas: +${moedas} 🪙` : prontas === doGrupo.length ? 'Tudo feito! Falta o responsável conferir.' : `Termine tudo para ganhar ${moedas} 🪙`;
    return (
      <div className={`grupo-crianca${grupo.pago ? ' pago' : ''}`} key={grupo.id}>
        <div className="grupo-topo">
          <span className="emoji grande" aria-hidden="true">{grupo.emoji ?? '🧩'}</span>
          <div><strong>{grupo.titulo}</strong><small className="suave">{prontas} de {doGrupo.length} feitas</small></div>
          <BotaoOuvir texto={`Grupo ${grupo.titulo}. ${frase}.`} />
          <span className="pts">🎁 {moedas} 🪙</span>
        </div>
        <BarraXp rotulo={`Tarefas do grupo ${grupo.titulo}`} valor={prontas} total={doGrupo.length} />
        <small className="suave">{frase}</small>
        {doGrupo.map((t) => linha(t, true))}
      </div>
    );
  }

  if (!dados) return <Pagina ativo="tarefas" titulo={(u) => `Oi, ${primeiroNome(u.nome)}! 👋`}><div /></Pagina>;
  const { tarefas, resumo, avisos } = dados;
  const novos = avisos.filter((a) => !a.lidaEm);
  const antigos = avisos.filter((a) => a.lidaEm).slice(0, 5);
  const hoje = (t) => t.decididaEm && new Date(t.decididaEm).toLocaleDateString('sv-SE') === dataLocal();
  const feitas = tarefas.filter((t) => t.status === 'aguardando' || (t.status === 'aprovada' && hoje(t))).length;
  const totalDoDia = feitas + tarefas.filter(aFazer).length;
  const { meta, saldo } = resumo;
  const individuais = tarefas.filter((t) => !t.grupo);
  const filtroAtivo = FILTROS_MISSOES.find((f) => f.id === filtro) ?? FILTROS_MISSOES[0];
  const individuaisVisiveis = individuais.filter(filtroAtivo.status);
  const todos = porGrupo(tarefas);
  const ativos = todos.filter((g) => !g[0].grupo.pago);
  const pagos = todos.filter((g) => g[0].grupo.pago).slice(-3);

  return (
    <Pagina ativo="tarefas" titulo={(u) => `Oi, ${primeiroNome(u.nome)}! 👋`}>
      <div id="recados">
        {novos.map((a) => <CartaoAviso key={a.id} a={a} aoLer={async () => { await api.avisos.lido(a.id); await carregar(); }} />)}
        {antigos.length > 0 && (
          <details className="avisos-antigos"><summary>Recados anteriores</summary>
            <div className="lista">
              {antigos.map((a) => (
                <div className="linha" key={a.id}>
                  <span className="emoji" aria-hidden="true">{a.tipo === 'punicao' ? '👎' : '📢'}</span>
                  <Info titulo={a.tipo === 'punicao' ? `Perdeu ${plural(a.pontos, 'moeda', 'moedas')}: ${a.texto}` : a.texto} metas={[`${a.autor}, ${quando(a.criadaEm)}`]} />
                </div>
              ))}
            </div>
          </details>
        )}
      </div>
      <div id="hoje">
        <Mascote fala={fala(tarefas, resumo)} />
        {totalDoDia > 0 && <div className="hoje"><strong>{feitas} de {totalDoDia} missões</strong><BarraXp rotulo="Missões feitas" valor={feitas} total={totalDoDia} /></div>}
        {meta && (
          <div className="hoje"><strong>⭐ Minha meta: {meta.emoji ?? '🎁'} {meta.titulo}</strong><BarraXp rotulo="Moedas para a meta" valor={saldo} total={meta.custo} />
            <small className="suave">{saldo >= meta.custo ? 'Dá para resgatar agora!' : `${saldo} de ${meta.custo} 🪙`}</small></div>
        )}
      </div>
      <div id="grupos">
        {ativos.length > 0 && <h3 className="secao">🧩 Meus grupos</h3>}
        {ativos.map(cartaoGrupo)}
        {pagos.length > 0 && <h3 className="secao">🏅 Grupos concluídos</h3>}
        {pagos.map(cartaoGrupo)}
      </div>
      <div id="lista">
        {individuais.length > 0 && <FiltroMissoes tarefas={individuais} filtro={filtro} aoMudar={setFiltro} />}
        <Grupos itens={individuaisVisiveis} definicoes={GRUPOS} linha={(t) => linha(t)}
          vazio={individuais.length && filtro !== 'todas' ? 'Nenhuma missão neste filtro.' : tarefas.some((t) => t.grupo) ? 'Nenhuma missão solta por enquanto.' : 'Nenhuma missão por enquanto.'} />
      </div>
    </Pagina>
  );
}
