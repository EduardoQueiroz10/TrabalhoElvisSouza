import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api.js';
import { sessao, contas, ir, inicio } from '../lib/base.js';
import { toast } from '../lib/bus.js';
import { AVATARES } from '../lib/emoji.js';
import { reduzirImagem } from '../lib/foto.js';
import { useAcao, useSessao } from '../lib/hooks.js';
import { definirVoz, falar, vozDisponivel, vozEscolhida, vozesEmPortugues } from '../lib/voz.js';
import { Pagina } from '../components/Topo.jsx';
import { Avatar, BotaoAcao, CaixaCodigo } from '../components/ui.jsx';

/** Foto, bichinho e nome. A foto e o bichinho são salvos assim que escolhidos; o nome, ao apertar Salvar. */
function SecaoPerfil({ usuario }) {
  const [nome, setNome] = useState(usuario.nome);
  const [ocupado, rodar] = useAcao();
  const { foto, avatar: bicho } = usuario;

  /** Grava no servidor e na sessão do navegador (o avatar do topo muda junto). */
  async function guardar(mudancas) {
    const { usuario: novo } = await api.auth.perfil(mudancas);
    sessao.salvar({ ...sessao.dados, usuario: novo });
  }
  return (
    <section>
      <h2>Foto, bichinho e nome</h2>
      <p className="suave">A foto ou o bichinho é salvo assim que você escolhe. O nome só muda quando você aperta Salvar.</p>
      <form className="formulario" id="f-perfil" onSubmit={(e) => {
        e.preventDefault();
        rodar(async () => {
          if (nome.trim() === usuario.nome) return toast('Nada mudou.');
          await guardar({ nome });
          return toast('Nome salvo.');
        });
      }}>
        <div className="foto largo">
          <span id="previa"><Avatar nome={nome.trim() || usuario.nome} foto={foto} avatar={bicho} /></span>
          <div className="acoes">
            <label className="btn" htmlFor="arquivo" style={{ cursor: 'pointer' }}>Escolher foto</label>
            {(foto || bicho) && (
              <BotaoAcao id="remover" className="texto" onClick={async () => { await guardar({ foto: null, avatar: null }); toast('Pronto, agora aparece só a inicial.'); }}>Usar só a inicial</BotaoAcao>
            )}
          </div>
          <input type="file" id="arquivo" accept="image/*" hidden onChange={async (e) => {
            const arquivo = e.target.files[0];
            e.target.value = '';
            if (!arquivo) return;
            await rodar(async () => { await guardar({ foto: await reduzirImagem(arquivo), avatar: null }); toast('Foto salva.'); });
          }} />
        </div>
        <div className="largo">
          <p className="suave" id="rotulo-bichinhos">Ou escolha um bichinho (sem foto, mais privacidade):</p>
          <div className="avatares" id="avatares" role="group" aria-labelledby="rotulo-bichinhos">
            {AVATARES.map((e) => (
              <BotaoAcao key={e} className="bicho-opcao" aria-label={`Usar o bichinho ${e}`} aria-pressed={e === bicho && !foto}
                onClick={async () => { await guardar({ avatar: e, foto: null }); toast('Bichinho salvo.'); }}>{e}</BotaoAcao>
            ))}
          </div>
        </div>
        <label className="largo">Nome <input name="nome" required minLength={2} maxLength={80} value={nome} onChange={(e) => setNome(e.target.value)} /></label>
        <div className="acoes"><button className="primario" disabled={ocupado}>Salvar</button></div>
      </form>
    </section>
  );
}

function SecaoVoz() {
  const [vozes, setVozes] = useState(null);
  const [escolhida, setEscolhida] = useState(vozEscolhida() ?? '');
  useEffect(() => { vozesEmPortugues().then(setVozes); }, []);
  if (!vozDisponivel || !vozes) return null;
  return (
    <section id="voz">
      <h2>Voz de leitura</h2>
      <p className="suave">É a voz que lê as missões e os recados em voz alta. "Automática" escolhe a voz feminina mais natural que o aparelho tiver.</p>
      <div className="formulario">
        <label className="largo">Voz
          <select id="voz-select" value={escolhida} onChange={(e) => { setEscolhida(e.target.value); definirVoz(e.target.value || null); falar('Olá! Eu vou ler as suas missões.'); }}>
            <option value="">{vozes.length ? 'Automática (recomendada)' : 'Nenhuma voz em português neste aparelho'}</option>
            {vozes.map((v) => <option key={v.name} value={v.name}>{v.name} ({v.lang})</option>)}
          </select>
        </label>
        <div className="acoes"><button type="button" id="voz-ouvir" onClick={() => falar('Olá! Eu vou ler as suas missões e os recados da família.')}>🔊 Ouvir um exemplo</button></div>
      </div>
    </section>
  );
}

function SecaoCasas({ usuario }) {
  const [, redesenhar] = useState(0);
  return (
    <section id="casas">
      <h2>Minhas casas</h2>
      <p className="suave">Quem mora em duas casas (pais separados) pode ter uma conta em cada família, com as próprias missões e moedas. Peça a cada responsável um link de acesso, abra os dois neste aparelho e troque de casa pelo 🏠 no topo da tela.</p>
      <div className="lista" id="lista-casas">
        {contas.casas().map((c) => {
          const atual = c.usuario.id === usuario.id;
          return (
            <div className="linha" key={c.usuario.id}>
              <span className="emoji" aria-hidden="true">🏠</span>
              <div className="info"><strong>{contas.rotulo(c)}</strong><small className="meta"><span>{atual ? 'Você está aqui' : 'Casa guardada neste aparelho'}</span></small></div>
              {!atual && <button type="button" className="pequeno" onClick={() => { sessao.trocarPara(c.usuario.id); location.href = inicio('crianca'); }}>Ir para esta casa</button>}
              {!atual && <button type="button" className="pequeno" onClick={() => { contas.remover(c.usuario.id); redesenhar((n) => n + 1); toast('Casa esquecida neste aparelho.'); }}>Esquecer</button>}
            </div>
          );
        })}
      </div>
    </section>
  );
}

function SecaoFamilia({ familia }) {
  const [nome, setNome] = useState(familia.nome);
  const [ocupado, rodar] = useAcao();
  return (
    <section id="familia">
      <h2>Família</h2>
      <form className="formulario" id="f-familia" onSubmit={(e) => {
        e.preventDefault();
        rodar(async () => {
          const { familia: nova } = await api.familia.renomear(nome);
          sessao.salvar({ ...sessao.dados, familia: nova });
          toast('Nome da família salvo.');
        });
      }}>
        <label className="largo">Nome da família <input name="nome" required minLength={2} maxLength={60} value={nome} onChange={(e) => setNome(e.target.value)} /></label>
        <div className="acoes"><button className="primario" disabled={ocupado}>Salvar</button></div>
      </form>
    </section>
  );
}

function SecaoPin({ usuario }) {
  const [pin, setPin] = useState('');
  const [atual, setAtual] = useState('');
  const [ocupado, rodar] = useAcao();
  const lembrarPin = (temPin) => sessao.salvar({ ...sessao.dados, usuario: { ...usuario, temPin } });
  return (
    <section id="pin">
      <h2>PIN da área dos pais</h2>
      <p className="suave">Se a criança usa o mesmo aparelho, o PIN (4 a 6 números) tranca a área dos pais depois de 15 minutos sem uso, ou na hora em que você aperta 🔒 no topo.</p>
      <form className="formulario" id="f-pin" onSubmit={(e) => {
        e.preventDefault();
        rodar(async () => {
          await api.auth.pin.definir(pin, atual || undefined);
          lembrarPin(true);
          setPin(''); setAtual('');
          toast('PIN salvo. Na próxima vez, ele tranca a área dos pais depois de 15 minutos parado.');
        });
      }}>
        {usuario.temPin && (
          <label id="rotulo-pin-atual">PIN atual (ou sua senha, se esqueceu o PIN) <input name="atual" type="password" autoComplete="off" maxLength={100} required value={atual} onChange={(e) => setAtual(e.target.value)} /></label>
        )}
        <label>Novo PIN <input name="pin" type="password" inputMode="numeric" pattern="[0-9]{4,6}" minLength={4} maxLength={6} required autoComplete="off" value={pin} onChange={(e) => setPin(e.target.value)} /></label>
        <div className="acoes">
          {usuario.temPin && (
            <BotaoAcao id="remover-pin" className="perigo" onClick={async () => {
              if (!atual) throw new Error('Digite o PIN atual para remover.');
              await api.auth.pin.remover(atual);
              lembrarPin(false);
              setAtual('');
              toast('PIN removido.');
            }}>Remover PIN</BotaoAcao>
          )}
          <button className="primario" disabled={ocupado}>Salvar PIN</button>
        </div>
      </form>
    </section>
  );
}

const RECURSOS = {
  ia: {
    titulo: 'Assistente com IA (OpenAI)',
    texto: 'Com a autorização, a pergunta digitada e um pequeno resumo da conta (primeiro nome, tarefas, moedas e prêmios de quem pergunta) são enviados pelo servidor à OpenAI para gerar a resposta. Sem ela, a Raposinha continua funcionando no modo simples, que não envia nada para fora.',
  },
  localizacao: {
    titulo: 'Localização ao vivo da criança',
    texto: 'Com a autorização, a criança pode iniciar, no site ou no aplicativo do celular dela, o compartilhamento da posição com os responsáveis da família, que a veem num mapa em tempo real. Cada compartilhamento dura até 1 hora e pode ser encerrado por você ou por ela. Ao revogar, o compartilhamento das crianças termina e a última posição delas é apagada. Os responsáveis também podem compartilhar a própria posição, sem depender desta autorização.',
  },
};

/** O responsável decide se a IA externa e a localização ficam ligadas para a família. Nada vem ligado. */
function SecaoConsentimentos() {
  const [estado, setEstado] = useState(null);
  const [ocupado, rodar] = useAcao();
  useEffect(() => { api.consentimentos.ver().then(setEstado).catch(() => {}); }, []);
  if (!estado) return null;
  return (
    <section id="consentimentos">
      <h2>Autorizações da família</h2>
      <p className="suave">Estes recursos usam dados das crianças além do básico e ficam desligados até um responsável autorizar. Você pode mudar de ideia quando quiser; cada decisão fica registrada.</p>
      {Object.entries(RECURSOS).map(([chave, { titulo, texto }]) => {
        const atual = estado[chave];
        return (
          <div key={chave} className="formulario">
            <h3>{titulo}: {atual.ativo ? 'autorizado' : 'desligado'}</h3>
            <p className="suave">{texto}</p>
            {atual.ativo && atual.em && <p className="suave">Autorizado em {new Date(atual.em).toLocaleString('pt-BR')}.</p>}
            <div className="acoes">
              <button type="button" className={atual.ativo ? 'perigo' : 'primario'} disabled={ocupado} onClick={() => rodar(async () => {
                if (atual.ativo && !confirm(`Revogar a autorização de "${titulo}"?`)) return;
                setEstado(await api.consentimentos.definir(chave, !atual.ativo));
                toast(atual.ativo ? 'Autorização revogada.' : 'Autorizado. Você pode revogar aqui quando quiser.');
              })}>{atual.ativo ? 'Revogar autorização' : 'Li e autorizo'}</button>
            </div>
          </div>
        );
      })}
    </section>
  );
}

function SecaoAvisosNavegador() {
  const [estado, setEstado] = useState(window.Notification?.permission);
  if (!window.Notification) return null;
  const textos = { granted: 'Ativados neste aparelho.', denied: 'Bloqueados no navegador.', default: 'Desativados.' };
  return (
    <section id="aviso-navegador">
      <h2>Avisos neste aparelho</h2>
      <p className="suave">Com o site aberto (mesmo em outra aba), o navegador avisa quando chega tarefa para aprovar ou pedido de prêmio.</p>
      <div className="acoes">
        <button type="button" id="ativar-avisos" onClick={async () => { await Notification.requestPermission(); setEstado(Notification.permission); }}>Ativar avisos</button>
        <span className="suave" id="estado-avisos">{textos[estado]}</span>
      </div>
    </section>
  );
}

function SecaoRecuperacao({ usuario }) {
  const [senha, setSenha] = useState('');
  const [codigo, setCodigo] = useState(null);
  const [ocupado, rodar] = useAcao();
  return (
    <section id="recuperacao">
      <h2>Código de recuperação</h2>
      <p className="suave">Se você esquecer a senha, este código deixa criar outra. Cada código vale uma vez, e gerar um novo cancela o anterior.</p>
      <form className="formulario" id="f-codigo" onSubmit={(e) => {
        e.preventDefault();
        rodar(async () => {
          const { codigoRecuperacao } = await api.auth.novoCodigo(senha);
          setSenha('');
          setCodigo(codigoRecuperacao);
          toast('Código novo gerado. O anterior não vale mais.');
        });
      }}>
        <label className="largo">Sua senha, para confirmar <input name="senha" type="password" autoComplete="current-password" required value={senha} onChange={(e) => setSenha(e.target.value)} /></label>
        <div className="acoes"><button className="primario" disabled={ocupado}>Gerar novo código</button></div>
      </form>
      <div id="codigo-novo">{codigo && <CaixaCodigo codigo={codigo} email={usuario.email} />}</div>
    </section>
  );
}

function SecaoSenha({ usuario }) {
  const [campos, setCampos] = useState({ atual: '', nova: '', confirma: '' });
  const [ocupado, rodar] = useAcao();
  const mudar = (nome) => (e) => setCampos({ ...campos, [nome]: e.target.value });
  return (
    <section>
      <h2>Senha</h2>
      {usuario.email ? (
        <form className="formulario" id="f-senha" onSubmit={(e) => {
          e.preventDefault();
          rodar(async () => {
            if (campos.nova !== campos.confirma) throw new Error('As duas senhas novas não são iguais.');
            await api.auth.senha(campos.atual, campos.nova);
            setCampos({ atual: '', nova: '', confirma: '' });
            toast('Senha alterada. As outras sessões foram encerradas.');
          });
        }}>
          <label className="largo">Senha atual <input name="atual" type="password" autoComplete="current-password" required value={campos.atual} onChange={mudar('atual')} /></label>
          <label>Nova senha (mínimo 8) <input name="nova" type="password" autoComplete="new-password" minLength={8} required value={campos.nova} onChange={mudar('nova')} /></label>
          <label>Repita a nova senha <input name="confirma" type="password" autoComplete="new-password" minLength={8} required value={campos.confirma} onChange={mudar('confirma')} /></label>
          <div className="acoes"><button className="primario" disabled={ocupado}>Alterar senha</button></div>
        </form>
      ) : (
        <p className="suave" id="sem-senha">Você entra por link de acesso, então não tem senha. Se perder o link, peça um novo ao responsável.</p>
      )}
    </section>
  );
}

function SecaoRisco() {
  const [senha, setSenha] = useState('');
  const [ocupado, rodar] = useAcao();
  return (
    <section id="risco">
      <h2>Apagar os dados da família</h2>
      <p className="suave">Remove a família, as crianças, as tarefas, as recompensas e as moedas. Não dá para desfazer.</p>
      <form className="formulario" id="f-apagar" onSubmit={(e) => {
        e.preventDefault();
        rodar(async () => {
          if (!confirm('Apagar a família e TODOS os dados? Isso não tem volta.')) return;
          await api.familia.apagar(senha);
          sessao.limpar();
          location.href = ir('login');
        });
      }}>
        <label className="largo">Sua senha, para confirmar <input name="senha" type="password" autoComplete="current-password" required value={senha} onChange={(e) => setSenha(e.target.value)} /></label>
        <div className="acoes"><button className="perigo" disabled={ocupado}>Apagar tudo</button></div>
      </form>
    </section>
  );
}

export default function Perfil() {
  const { usuario, familia } = useSessao();
  const responsavel = usuario.papel === 'responsavel';
  return (
    <Pagina ativo="perfil" titulo="Meu perfil">
      <SecaoPerfil usuario={usuario} />
      {responsavel && <SecaoFamilia familia={familia} />}
      {usuario.papel === 'crianca' && <SecaoCasas usuario={usuario} />}
      <SecaoVoz />
      {responsavel && <SecaoAvisosNavegador />}
      {responsavel && <SecaoConsentimentos />}
      {responsavel && <SecaoPin usuario={usuario} />}
      {responsavel && usuario.email && <SecaoRecuperacao usuario={usuario} />}
      <SecaoSenha usuario={usuario} />
      {responsavel && usuario.email && <SecaoRisco />}
      <p className="suave"><Link to={ir('privacidade')}>Como o TasKids cuida dos dados da família</Link></p>
    </Pagina>
  );
}
