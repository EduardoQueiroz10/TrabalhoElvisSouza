import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { linkDeAcesso, linkDeConvite } from '../../lib/base.js';
import { toast } from '../../lib/bus.js';
import { plural } from '../../lib/format.js';
import { useAcao, useDados, useSessao } from '../../lib/hooks.js';
import Janela from '../../components/Janela.jsx';
import { Pagina } from '../../components/Topo.jsx';
import { Avatar, BotaoAcao, CaixaLink, Info } from '../../components/ui.jsx';

const PAPEL = { responsavel: 'Responsável', crianca: 'Criança' };

/** Janela para dar ou tirar moedas: quanto e por quê. */
function JanelaAjuste({ nome, aoConfirmar, aoFechar }) {
  const [tipo, setTipo] = useState('dar');
  const [quanto, setQuanto] = useState(10);
  const [motivo, setMotivo] = useState('');
  const confirmou = useRef(false);
  return (
    <Janela aoFechar={() => { if (!confirmou.current) aoFechar(); }}>
      <form method="dialog" onSubmit={(e) => {
        if (e.nativeEvent.submitter?.value !== 'ok') return;
        confirmou.current = true;
        aoConfirmar({ pontos: Number(quanto) * (tipo === 'tirar' ? -1 : 1), motivo: motivo.trim() });
      }}>
        <h2>Moedas de {nome}</h2>
        <label>O que fazer
          <select name="tipo" value={tipo} onChange={(e) => setTipo(e.target.value)}>
            <option value="dar">Dar moedas</option>
            <option value="tirar">👎 Tirar moedas (punição)</option>
          </select>
        </label>
        <label>Quantas <input name="quanto" type="number" min={1} max={1000} required value={quanto} onChange={(e) => setQuanto(e.target.value)} /></label>
        <label>Motivo (fica no extrato e a criança vê) <input name="motivo" required minLength={2} maxLength={80} placeholder="Ajudou a vizinha" value={motivo} onChange={(e) => setMotivo(e.target.value)} /></label>
        <div className="acoes"><button value="cancelar" formNoValidate>Cancelar</button><button className="primario" value="ok">Confirmar</button></div>
      </form>
    </Janela>
  );
}

function Membros({ membros, voce, recarregar, mostrarLink }) {
  const [ajuste, setAjuste] = useState(null);
  return (
    <>
      <div className="lista" id="membros">
        {membros.map((m) => {
          const eu = m.id === voce;
          return (
            <div className="linha" key={m.id}>
              <Avatar {...m} />
              <Info titulo={eu ? `${m.nome} (você)` : m.nome} metas={[PAPEL[m.papel], m.idade != null && `${m.idade} anos`, m.papel === 'crianca' && `${m.saldo} 🪙`, m.papel === 'responsavel' && m.email]} />
              <div className="acoes">
                {m.papel === 'crianca' && <button type="button" className="pequeno" onClick={() => setAjuste(m)}>Moedas</button>}
                {m.papel === 'crianca' && <Link className="btn pequeno" to={`/pages/responsavel/extrato?crianca=${m.id}`}>Extrato</Link>}
                <BotaoAcao className="pequeno" onClick={async () => {
                  if (!eu && !confirm(`O link atual de ${m.nome} vai deixar de funcionar. Gerar um novo?`)) return;
                  mostrarLink(`Link de acesso de ${m.nome}`, linkDeAcesso((await api.familia.novoLink(m.id)).link), 'Envie só para essa pessoa. O link aparece apenas agora; se perder, gere outro.');
                }}>Novo link</BotaoAcao>
                {!eu && (
                  <BotaoAcao className="pequeno perigo" onClick={async () => {
                    if (!confirm(`Remover ${m.nome} da família? As tarefas e as moedas dessa pessoa também serão apagados.`)) return;
                    await api.familia.removerMembro(m.id);
                    toast(`${m.nome} foi removido.`);
                    await recarregar();
                  }}>Remover</BotaoAcao>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {ajuste && (
        <JanelaAjuste nome={ajuste.nome} aoFechar={() => setAjuste(null)} aoConfirmar={async (a) => {
          const alvo = ajuste;
          setAjuste(null);
          try {
            const { saldo } = await api.familia.ajustar(alvo.id, a.pontos, a.motivo);
            toast(`${a.pontos < 0 ? '👎 ' : ''}${alvo.nome} agora tem ${plural(saldo, 'moeda', 'moedas')}.`);
            await recarregar();
          } catch (erro) { toast(erro.message, 'erro'); }
        }} />
      )}
    </>
  );
}

export default function Familia() {
  const { usuario } = useSessao();
  const [dados, recarregar] = useDados(() => api.familia.obter(), { aoAtualizar: false });
  const [convites, recarregarConvites] = useDados(() => api.familia.convites(), { aoAtualizar: false });
  const [caixa, setCaixa] = useState(null); // { titulo, texto, link }
  const caixaRef = useRef(null);
  const [membro, setMembro] = useState({ nome: '', idade: '', adm: false });
  const [email, setEmail] = useState('');
  const [ocupadoMembro, rodarMembro] = useAcao();
  const [ocupadoConvite, rodarConvite] = useAcao();

  useEffect(() => { if (caixa) caixaRef.current?.scrollIntoView({ block: 'center' }); }, [caixa]);
  const mostrarLink = (titulo, link, texto) => setCaixa({ titulo, link, texto });

  return (
    <Pagina ativo="familia" titulo="Família" subtitulo="Cada pessoa entra pelo próprio link de acesso.">
      {caixa && (
        <div id="link" ref={caixaRef}>
          <h2>{caixa.titulo}</h2>
          <p className="suave">{caixa.texto}</p>
          <CaixaLink link={caixa.link} />
        </div>
      )}
      <section><h2>Membros</h2>
        {dados && <Membros membros={dados.membros} voce={usuario.id} recarregar={recarregar} mostrarLink={mostrarLink} />}
      </section>
      <section>
        <h2>Adicionar membro</h2>
        <form className="formulario" id="membro" onSubmit={(e) => {
          e.preventDefault();
          rodarMembro(async () => {
            const r = await api.familia.adicionarMembro({ nome: membro.nome, idade: Number(membro.idade), adm: membro.adm });
            setMembro({ nome: '', idade: '', adm: false });
            mostrarLink(`Link de acesso de ${r.membro.nome}`, linkDeAcesso(r.link), 'Envie só para essa pessoa. O link aparece apenas agora; se perder, gere outro.');
            await recarregar();
          });
        }}>
          <label>Nome <input name="nome" required maxLength={60} value={membro.nome} onChange={(e) => setMembro({ ...membro, nome: e.target.value })} /></label>
          <label>Idade <input name="idade" type="number" min={0} max={120} required value={membro.idade} onChange={(e) => setMembro({ ...membro, idade: e.target.value })} /></label>
          <label className="check"><input name="adm" type="checkbox" checked={membro.adm} onChange={(e) => setMembro({ ...membro, adm: e.target.checked })} /> Também é responsável</label>
          <div className="acoes"><button className="primario" disabled={ocupadoMembro}>Adicionar e gerar link</button></div>
        </form>
      </section>
      <section>
        <h2>Convidar o outro pai ou mãe</h2>
        <p className="suave">Quando os pais moram separados, os dois podem acompanhar o mesmo filho na mesma família: cada um entra com o próprio e-mail e senha e vê as mesmas tarefas, moedas e recompensas. O convite vale por 7 dias e só funciona uma vez.</p>
        <form className="formulario" id="convite" onSubmit={(e) => {
          e.preventDefault();
          rodarConvite(async () => {
            const r = await api.familia.convidar(email);
            setEmail('');
            mostrarLink(`Convite para ${r.convite.email}`, linkDeConvite(r.link), r.emailEnviado
              ? 'Mandamos o convite por e-mail. Se a pessoa não achar, olhe o spam ou envie este link por mensagem:'
              : 'Não conseguimos enviar o e-mail agora. Envie este link por mensagem para a pessoa:');
            await recarregarConvites();
          });
        }}>
          <label>E-mail de quem vai receber o convite <input name="email" type="email" required maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} /></label>
          <div className="acoes"><button className="primario" disabled={ocupadoConvite}>Enviar convite</button></div>
        </form>
        <div className="lista" id="convites">
          {(convites?.convites ?? []).map((c) => (
            <div className="linha" key={c.id}>
              <Info titulo={c.email} metas={[`Convite pendente, vale até ${new Date(c.expiraEm).toLocaleDateString('pt-BR')}`]} />
              <div className="acoes"><BotaoAcao className="pequeno perigo" onClick={async () => { await api.familia.cancelarConvite(c.id); await recarregarConvites(); }}>Cancelar</BotaoAcao></div>
            </div>
          ))}
        </div>
      </section>
      <section>
        <h2>Criança que mora em duas casas</h2>
        <p className="suave">Se cada casa preferir ter a própria família, com tarefas e moedas separadas, a criança abre os dois links de acesso no mesmo aparelho e troca de casa pelo botão 🏠 no topo da tela. Dê a cada família um nome que ela reconheça, por exemplo "Casa da mãe", em Meu perfil.</p>
      </section>
    </Pagina>
  );
}
