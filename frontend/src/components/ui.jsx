import { useState } from 'react';
import { useAcao } from '../lib/hooks.js';
import { copiar, quando } from '../lib/format.js';
import { falar, vozDisponivel } from '../lib/voz.js';
import { infoDoNivel } from '../lib/niveis.js';
import { useNivel } from './Topo.jsx';

const STATUS = { pendente: 'A fazer', aguardando: 'Aguardando aprovação', aprovada: 'Concluída', negada: 'Refazer', solicitado: 'Aguardando entrega', entregue: 'Entregue' };

/** Botão que bloqueia clique duplo enquanto a ação roda e mostra o erro da API num aviso. */
export function BotaoAcao({ onClick, children, disabled, ...resto }) {
  const [ocupado, rodar] = useAcao();
  return <button type="button" {...resto} disabled={disabled || ocupado} onClick={(e) => rodar(() => onClick(e))}>{children}</button>;
}

export const Avatar = ({ nome, foto, avatar: bicho }) => (foto
  ? <img className="avatar" src={foto} alt="" />
  : <span className={`avatar${bicho ? ' bicho' : ''}`} aria-hidden="true">{bicho ?? nome.trim()[0].toUpperCase()}</span>);

export const Info = ({ titulo, metas = [] }) => (
  <div className="info"><strong>{titulo}</strong>
    <small className="meta">{metas.filter(Boolean).map((m, i) => <span key={i}>{m}</span>)}</small></div>
);

export const ChipStatus = ({ status }) => <span className={`chip chip-${status}`}>{STATUS[status]}</span>;

/** Recompensa em forma de vale: o prêmio de um lado, o preço e as ações do outro. */
export const Vale = ({ r, meta, children }) => (
  <div className={`vale${meta ? ' meta' : ''}`}>
    <div>{r.emoji && <span className="emoji" aria-hidden="true">{r.emoji}</span>}<strong>{r.titulo}</strong>{r.categoria && <small>{r.categoria}</small>}</div>
    <div><span className="pts">{r.custo} 🪙</span>{children}</div>
  </div>
);

export const Vazio = ({ children }) => <p className="vazio">{children}</p>;

/** Mostra os itens ou, se não houver nenhum, o texto de lista vazia. */
export const ListaOuVazio = ({ itens, vazio }) => (itens.length ? <>{itens}</> : (vazio ? <Vazio>{vazio}</Vazio> : null));

/** Lista dividida em blocos. definicoes: [título, filtro, limite?]. */
export function Grupos({ itens, definicoes, linha, vazio }) {
  const blocos = definicoes.flatMap(([titulo, filtro, limite]) => {
    const lista = itens.filter(filtro).slice(0, limite);
    return lista.length ? [<div key={titulo}><h3>{titulo}</h3><div className="lista">{lista.map(linha)}</div></div>] : [];
  });
  return blocos.length ? <>{blocos}</> : <Vazio>{vazio}</Vazio>;
}

/** Barras de tarefas concluídas nos últimos 7 dias (HTML e CSS, sem biblioteca). */
export function Grafico({ semana }) {
  const max = Math.max(1, ...semana.map((d) => d.tarefas));
  return (
    <div className="grafico" role="img" aria-label="Tarefas concluídas por dia nos últimos 7 dias">
      {semana.map((d) => (
        <div className="dia" key={d.rotulo + d.tarefas}>
          <b>{d.tarefas}</b>
          <span className="trilho"><span className="barra" style={{ height: `${(d.tarefas / max) * 100}%` }} /></span>
          <small>{d.rotulo}</small>
        </div>
      ))}
    </div>
  );
}

export function BarraXp({ rotulo, valor, total, mini }) {
  const maximo = Number.isFinite(total) && total > 0 ? total : 1;
  const atual = Number.isFinite(valor) ? Math.max(0, Math.min(valor, maximo)) : 0;
  return (
    <div className={`barra-xp${mini ? ' mini' : ''}`} role="progressbar" aria-label={rotulo}
      aria-valuemin={0} aria-valuemax={maximo} aria-valuenow={atual}>
      <span style={{ width: `${(atual / maximo) * 100}%` }} />
    </div>
  );
}

/** Imagem da marca (logo.png no topo, raposa.png no mascote). Se o arquivo não existir, entra o emoji. */
export function Raposa({ classe = 'raposa', arquivo = 'raposa.png' }) {
  const [falhou, setFalhou] = useState(false);
  return falhou
    ? <span className={classe} aria-hidden="true">🦊</span>
    : <img className={classe} src={`/assets/img/${arquivo}`} alt="" onError={() => setFalhou(true)} />;
}

/** A imagem da raposa deste nível, ou o espaço em branco "raposa com coroa colocar aqui" enquanto a arte não existe. */
export function RaposaDoNivel({ nivel, classe = 'raposa' }) {
  const atual = useNivel();
  const n = nivel ?? atual;
  const { arquivo, descricao } = infoDoNivel(n);
  const [falhou, setFalhou] = useState(false);
  if (!arquivo) return <Raposa classe={classe} />;
  return falhou
    ? <span className={`${classe} vazia`} role="img" aria-label={descricao}>{descricao} colocar aqui</span>
    : <img className={classe} src={`/assets/img/${arquivo}`} alt={descricao} onError={() => setFalhou(true)} />;
}

/** Botão 🔊 que lê o texto em voz alta (não aparece se o aparelho não tem voz). */
export const BotaoOuvir = ({ texto }) => (vozDisponivel
  ? <button type="button" className="ouvir" title="Ouvir" aria-label="Ouvir" onClick={() => falar(texto)}>🔊</button>
  : null);

/** A raposa falando: dá dicas e comemora com a criança. A imagem muda com o nível. */
export const Mascote = ({ fala }) => (
  <div className="mascote">
    <span className="quadro"><RaposaDoNivel /></span>
    <p className="fala" aria-live="polite">{fala} <BotaoOuvir texto={fala} /></p>
  </div>
);

/** Caixa que mostra o código de recuperação da senha (cadastro, recuperação e perfil). */
export const CaixaCodigo = ({ codigo, email }) => (
  <div className="codigo-recuperacao">
    <strong>Seu código de recuperação do TasKids</strong>
    {email && <small className="suave">Conta: {email}</small>}
    <code className="codigo">{codigo}</code>
    <p className="suave">Guarde em lugar seguro (anote ou imprima). Ele aparece só agora e vale uma vez: se você esquecer a senha, é ele que deixa criar uma nova.</p>
    <div className="acoes">
      <button type="button" className="pequeno" onClick={() => copiar(codigo)}>Copiar</button>
      <button type="button" className="pequeno" onClick={() => window.print()}>Imprimir</button>
    </div>
  </div>
);

/** Caixa com um link para copiar. */
export const CaixaLink = ({ link, titulo }) => (
  <div className="caixa-link">
    {titulo && <strong>{titulo}</strong>}
    <code>{link}</code>
    <button type="button" className="primario pequeno" onClick={() => copiar(link)}>Copiar</button>
  </div>
);

/** Linhas do extrato de moedas (usadas pelo responsável e pela criança). */
const ICONE = { tarefa: '✅', resgate: '🎁', ajuste: '✨' };
export const LinhasDoExtrato = ({ lancamentos }) => lancamentos.map((l) => (
  <div className="linha" key={l.id ?? `${l.criadoEm}${l.descricao}`}>
    <span className="emoji" aria-hidden="true">{l.descricao.startsWith('Punição') ? '👎' : l.descricao.startsWith('Bônus') ? '🔥' : ICONE[l.tipo]}</span>
    <Info titulo={l.descricao.charAt(0).toUpperCase() + l.descricao.slice(1)} metas={[quando(l.criadoEm)]} />
    <span className={l.pontos > 0 ? 'pts' : 'gasto'}>{l.pontos > 0 ? `+${l.pontos}` : l.pontos} 🪙</span>
  </div>
));
