import { useEffect } from 'react';
import { api } from '../../lib/api.js';
import { sessao } from '../../lib/base.js';
import { toast } from '../../lib/bus.js';
import { comemorar } from '../../lib/efeitos.js';
import { NIVEIS_RAPOSA, infoDoNivel } from '../../lib/niveis.js';
import { useDados } from '../../lib/hooks.js';
import { Pagina } from '../../components/Topo.jsx';
import { BarraXp, Grafico, LinhasDoExtrato, ListaOuVazio, RaposaDoNivel, Vazio } from '../../components/ui.jsx';

/** A raposa deste nível (a imagem é sua, em public/assets/img/raposas/) e o que vem no próximo. */
function RaposaAgora({ nivel }) {
  const proxima = nivel < NIVEIS_RAPOSA.length ? infoDoNivel(nivel + 1) : null;
  return (
    <div className="raposa-nivel"><span className="quadro grande"><RaposaDoNivel nivel={nivel} /></span>
      <p>Agora: {infoDoNivel(nivel).descricao}.{proxima && <small className="suave"> No nível {nivel + 1}: {proxima.descricao}!</small>}</p></div>
  );
}

export default function Progresso() {
  const [dados] = useDados(async () => {
    const [p, extrato] = await Promise.all([api.progresso(), api.extrato()]);
    return { p, extrato };
  }, { aoAtualizar: false });

  // Comemora as conquistas que ainda não tinham aparecido para esta criança neste aparelho.
  useEffect(() => {
    if (!dados) return;
    const { p } = dados;
    const chave = `taskids.conquistas.${sessao.usuario.id}`;
    const vistas = JSON.parse(localStorage.getItem(chave) ?? '[]');
    const ganhas = p.conquistas.filter((c) => c.desbloqueada);
    localStorage.setItem(chave, JSON.stringify(ganhas.map((c) => c.id)));
    const novas = ganhas.filter((c) => !vistas.includes(c.id));
    if (novas.length) {
      comemorar(novas.map((c) => c.emoji), 'conquista');
      toast(`Nova conquista: ${novas.map((c) => c.nome).join(', ')}! 🎉`);
    }
  }, [dados]);

  if (!dados) return <Pagina ativo="progresso" titulo="Minhas conquistas 🏆"><div /></Pagina>;
  const { p, extrato } = dados;
  return (
    <Pagina ativo="progresso" titulo="Minhas conquistas 🏆">
      <section id="nivel">
        <h2>Nível {p.nivel}: {p.titulo}</h2>
        <RaposaAgora nivel={p.nivel} />
        <BarraXp rotulo="Estrelas neste nível" valor={p.xpNoNivel} total={p.xpPorNivel} />
        <p className="suave">{p.xpNoNivel} de {p.xpPorNivel} ⭐. Faltam {p.faltam} para o nível {p.nivel + 1}!</p>
      </section>
      <section><dl className="numeros" id="numeros">
        {[['🪙 Moedas para gastar', p.saldo], ['✅ Missões feitas', p.tarefasConcluidas], ['🎁 Prêmios resgatados', p.premiosResgatados], ['🔥 Dias seguidos', p.sequencia]]
          .map(([rotulo, valor]) => <div key={rotulo}><dt>{rotulo}</dt><dd>{valor}</dd></div>)}
      </dl></section>
      <section><h2>🦊 A raposa em cada nível</h2>
        <div className="galeria-raposas" id="galeria">
          {NIVEIS_RAPOSA.map(({ nivel }) => (
            <figure key={nivel} className={nivel > p.nivel ? 'bloqueada' : ''}><RaposaDoNivel nivel={nivel} /><figcaption>Nível {nivel}{nivel > p.nivel ? ' 🔒' : ''}</figcaption></figure>
          ))}
        </div>
      </section>
      <section><h2>📅 Missões dos últimos 7 dias</h2><div id="grafico"><Grafico semana={p.semana} /></div></section>
      <section><h2>🏅 Medalhas</h2>
        <div className="conquistas" id="conquistas">
          {p.conquistas.length ? p.conquistas.map((c) => (
            <div key={c.id} className={`conquista${c.desbloqueada ? '' : ' bloqueada'}`}>
              <span className="emoji" aria-hidden="true">{c.desbloqueada ? c.emoji : '🔒'}</span>
              <strong>{c.nome}</strong><small>{c.descricao}</small><small>{c.desbloqueada ? 'Conquistada!' : 'Ainda não'}</small>
            </div>
          )) : null}
        </div>
      </section>
      <section><h2>🪙 Para onde foram as moedas</h2>
        <div className="lista" id="extrato">
          {extrato.lancamentos.length ? <LinhasDoExtrato lancamentos={extrato.lancamentos.slice(0, 15)} /> : <Vazio>Ainda não há movimentos.</Vazio>}
        </div>
      </section>
    </Pagina>
  );
}
