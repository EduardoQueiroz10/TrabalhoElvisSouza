import { useEffect, useState } from 'react';
import { api } from '../../lib/api.js';
import { toast } from '../../lib/bus.js';
import { pontos, plural, prazo, quando } from '../../lib/format.js';
import { useAcao, useDados } from '../../lib/hooks.js';
import { Pagina } from '../../components/Topo.jsx';
import { Avatar, ChipStatus, Grafico, Info, ListaOuVazio } from '../../components/ui.jsx';
import { primeiroNome } from '../../lib/format.js';

const RAPIDOS = ['Estou chegando em 10 minutos 🚗', 'O almoço está na geladeira, é só esquentar 🍲', 'Está na hora de dormir 🌙', 'Já fez a lição? 📚', 'Estou no trabalho, qualquer coisa me chame 💬'];

const Linha = ({ t, lado }) => (
  <div className="linha"><Info titulo={t.titulo} metas={[t.crianca.nome, t.grupo ? `grupo ${t.grupo.titulo}` : `${t.pontos} 🪙`]} />{lado}</div>
);

const visto = (a) => (a.lidaEm ? `Visto ${quando(a.lidaEm).toLowerCase()} ✅` : 'Ainda não visto');

function Avisos({ criancas }) {
  const [alvo, setAlvo] = useState('');
  const [texto, setTexto] = useState('');
  const [ocupado, rodar] = useAcao();
  const [avisos, recarregarAvisos] = useDados(() => api.avisos.listar(), { aoAtualizar: false });
  useEffect(() => { if (criancas.length === 1) setAlvo(String(criancas[0].id)); }, [criancas]);
  const semCriancas = !criancas.length;
  return (
    <section>
      <h2>📢 Enviar um aviso</h2>
      <p className="suave">Um recado para a criança ver ao abrir o site, sem moedas no meio. Ela toca em "Entendi" e você vê que foi lido.</p>
      <form className="formulario" id="f-aviso" onSubmit={(e) => {
        e.preventDefault();
        rodar(async () => {
          const { enviados } = await api.avisos.enviar(texto, alvo === 'todas' ? null : Number(alvo));
          toast(enviados === 1 ? 'Aviso enviado.' : `Aviso enviado para ${enviados} crianças.`);
          setTexto('');
          await recarregarAvisos();
        });
      }}>
        <label>Para quem
          <select name="crianca" required disabled={semCriancas} value={alvo} onChange={(e) => setAlvo(e.target.value)}>
            {criancas.length > 1 && <option value="" disabled>Escolha...</option>}
            {criancas.length > 1 && <option value="todas">Todas as crianças</option>}
            {criancas.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
        </label>
        <label className="largo">Aviso <input name="texto" required maxLength={300} disabled={semCriancas} placeholder="Fui na casa da vovó, volto em 2 horas. O almoço está na geladeira." value={texto} onChange={(e) => setTexto(e.target.value)} /></label>
        <div className="largo emojis" id="avisos-rapidos" role="group" aria-label="Avisos rápidos">
          {RAPIDOS.map((t) => <button key={t} type="button" className="pequeno chip-aviso" disabled={semCriancas} onClick={() => setTexto(t)}>{t}</button>)}
        </div>
        <div className="acoes"><button className="primario" disabled={ocupado || semCriancas}>Enviar aviso</button></div>
      </form>
      <div className="lista" id="avisos-enviados">
        {(avisos?.avisos ?? []).slice(0, 5).map((a) => (
          <div className="linha" key={a.id}>
            <span className="emoji" aria-hidden="true">{a.tipo === 'punicao' ? '👎' : '📢'}</span>
            <Info titulo={a.tipo === 'punicao' ? `${a.para} perdeu ${plural(a.pontos, 'moeda', 'moedas')}: ${a.texto}` : `Para ${a.para}: ${a.texto}`} metas={[quando(a.criadaEm), visto(a)]} />
          </div>
        ))}
      </div>
    </section>
  );
}

export default function Painel() {
  const [p] = useDados(() => api.painel());
  const t = p?.totais;
  return (
    <Pagina ativo="painel" titulo={(u) => `Olá, ${primeiroNome(u.nome)}`}>
      <p className="suave" id="resumo">
        {p && `${p.familia.nome} tem ${plural(t.membros, 'membro', 'membros')}, ${plural(t.tarefasConcluidas, 'tarefa concluída', 'tarefas concluídas')} e ${plural(t.resgates, 'prêmio resgatado', 'prêmios resgatados')}. As crianças somam ${t.saldoTotal} 🪙.`}
      </p>
      <Avisos criancas={p?.criancas ?? []} />
      {p && (
        <>
          <section><h2>Tarefas concluídas nos últimos 7 dias</h2><div id="grafico"><Grafico semana={p.semana} /></div></section>
          {p.criancas.length >= 2 && (
            <section id="criancas">
              <h2>Cada criança na semana</h2>
              <div className="lista" id="por-crianca">
                {/* Com mais de uma criança, um gráfico para cada uma deixa a comparação à vista. */}
                {p.criancas.map((c) => {
                  const feitas = c.semana.reduce((soma, d) => soma + d.tarefas, 0);
                  return (
                    <div className="crianca-semana" key={c.id}>
                      <div className="linha"><Avatar {...c} /><Info titulo={c.nome} metas={[`${plural(feitas, 'missão', 'missões')} nos últimos 7 dias`, `${c.ganhas} 🪙 ganhas`, `${c.saldo} 🪙 guardadas`]} /></div>
                      <Grafico semana={c.semana} />
                    </div>
                  );
                })}
              </div>
            </section>
          )}
          <section className="colunas">
            <div><h2>Em andamento</h2><div className="lista" id="andamento">
              <ListaOuVazio vazio="Nenhuma tarefa em andamento." itens={p.emAndamento.map((x) => <Linha key={x.id} t={x} lado={<ChipStatus status={x.status} />} />)} />
            </div></div>
            <div><h2>Próximas com prazo</h2><div className="lista" id="proximas">
              <ListaOuVazio vazio="Nenhuma tarefa com prazo marcado." itens={p.proximas.map((x) => <Linha key={x.id} t={x} lado={<span className="chip">{prazo(x.prazo)}</span>} />)} />
            </div></div>
          </section>
          <section><h2>Atividade recente</h2><div className="lista" id="atividades">
            <ListaOuVazio vazio="Ainda não há atividades." itens={p.atividades.map((a, i) => (
              <div className="linha" key={i}><Avatar {...a} /><Info titulo={`${a.nome} ${a.descricao}`} metas={[quando(a.criadoEm)]} /><span className={a.pontos > 0 ? 'pts' : ''}>{pontos(a.pontos)}</span></div>
            ))} />
          </div></section>
        </>
      )}
    </Pagina>
  );
}
