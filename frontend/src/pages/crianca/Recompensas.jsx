import { api } from '../../lib/api.js';
import { toast, confirmar } from '../../lib/bus.js';
import { comemorar } from '../../lib/efeitos.js';
import { quando } from '../../lib/format.js';
import { useDados } from '../../lib/hooks.js';
import { Pagina, useTopo } from '../../components/Topo.jsx';
import { BarraXp, BotaoAcao, BotaoOuvir, ChipStatus, Info, ListaOuVazio, Mascote, Vale } from '../../components/ui.jsx';

function fala(recompensas, saldo, meta) {
  if (!recompensas.length) return 'Não tem prêmios na loja agora. Peça ao responsável para colocar mais!';
  if (meta) {
    const falta = meta.custo - saldo;
    return falta <= 0 ? `Sua meta ${meta.emoji ?? '🎁'} ${meta.titulo} já pode ser sua! Aperte "Quero!".`
      : `Sua meta é ${meta.emoji ?? '🎁'} ${meta.titulo}: faltam ${falta} 🪙. Você consegue!`;
  }
  const proxima = recompensas.find((r) => r.custo > saldo); // a lista já vem do mais barato ao mais caro
  if (!proxima) return `Você tem ${saldo} 🪙 e dá para trocar por qualquer prêmio. Qual você quer?`;
  return `Você tem ${saldo} 🪙. Só mais ${proxima.custo - saldo} para ${proxima.emoji ?? '🎁'} ${proxima.titulo}! Que tal fazer dele a sua meta?`;
}

export default function Recompensas() {
  const { atualizarTopo } = useTopo();
  const [dados, carregar] = useDados(async () => {
    const [{ recompensas }, { resgates }, { saldo, meta }] = await Promise.all([api.recompensas.listar(), api.resgates.listar(), api.resumo()]);
    atualizarTopo();
    return { recompensas, resgates, saldo, meta };
  });

  const resgatar = async (r) => {
    if (!await confirmar(`${r.emoji ?? '🎁'} ${r.titulo}`, `Trocar ${r.custo} moedas por esse prêmio?`)) return;
    await api.recompensas.resgatar(r.id);
    comemorar(['🎁', '🪙', '⭐']);
    toast('Pedido feito! Avise o responsável. 🎁');
    await carregar();
  };
  const escolherMeta = async (r, ehMeta) => {
    await api.meta(ehMeta ? null : r.id);
    toast(ehMeta ? 'Meta tirada.' : `Sua meta agora é ${r.emoji ?? '🎁'} ${r.titulo}!`);
    await carregar();
  };

  const { recompensas, resgates, saldo, meta } = dados ?? { recompensas: [], resgates: [], saldo: 0, meta: null };
  return (
    <Pagina ativo="recompensas" titulo="Loja de prêmios 🛍️">
      <div id="fala">{dados && <Mascote fala={fala(recompensas, saldo, meta)} />}</div>
      <section><h2>🎁 Prêmios</h2>
        <div className="vales" id="loja">
          {dados && <ListaOuVazio vazio="A loja está vazia por enquanto." itens={recompensas.map((r) => {
            // Cada vale mostra quanto da meta a criança já juntou: ver o prêmio chegando perto é o que motiva.
            const ehMeta = meta?.id === r.id;
            return (
              <Vale key={r.id} r={r} meta={ehMeta}>
                <BarraXp mini rotulo="Moedas guardadas para este prêmio" valor={Math.min(saldo, r.custo)} total={r.custo} />
                <BotaoAcao className="primario pequeno" disabled={r.custo > saldo} onClick={() => resgatar(r)}>{r.custo > saldo ? `Faltam ${r.custo - saldo} 🪙` : 'Quero!'}</BotaoAcao>
                <BotaoAcao className={`pequeno${ehMeta ? ' marcada' : ''}`} aria-pressed={ehMeta} onClick={() => escolherMeta(r, ehMeta)}>{ehMeta ? '⭐ Minha meta' : '☆ Fazer minha meta'}</BotaoAcao>
                <BotaoOuvir texto={`${r.titulo}. Custa ${r.custo} moedas.`} />
              </Vale>
            );
          })} />}
        </div>
      </section>
      <section><h2>📦 Meus pedidos</h2>
        <div className="lista" id="resgates">
          {dados && <ListaOuVazio vazio="Você ainda não pediu nenhum prêmio." itens={resgates.map((r) => (
            <div className="linha" key={r.id}><Info titulo={r.titulo} metas={[quando(r.criadoEm)]} /><span>-{r.custo} 🪙</span><ChipStatus status={r.status} /></div>
          ))} />}
        </div>
      </section>
    </Pagina>
  );
}
