import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, saudeSemAviso } from '../lib/api.js';
import { sessao, inicio, ir, lembrarSenha, linkDeAcesso } from '../lib/base.js';
import { toast } from '../lib/bus.js';
import { useAcao, useTitulo } from '../lib/hooks.js';
import { BotaoAcao } from '../components/ui.jsx';
import { Marca } from '../components/Publico.jsx';

const CHAVE_DEMO = 'taskids.demo';

/** Modo demonstração (back-end ligado com DEMO=1): entra na família de exemplo e abre cada criança em outra aba. */
function Demonstracao() {
  const navigate = useNavigate();
  const [membros, setMembros] = useState(() => JSON.parse(localStorage.getItem(CHAVE_DEMO) ?? '[]'));
  return (
    <section id="demo" className="demo">
      <h2>🎬 Modo demonstração</h2>
      <p className="suave">Dados de exemplo para apresentar o sistema. Reiniciar apaga tudo e recria a família Silva.</p>
      <div className="acoes">
        <BotaoAcao id="demo-entrar" className="primario" onClick={async () => {
          const resposta = await api.auth.login('maria@exemplo.com', 'senha12345');
          sessao.salvar(resposta);
          navigate(inicio(resposta.usuario.papel));
        }}>Entrar como Maria (responsável)</BotaoAcao>
        <BotaoAcao id="demo-reiniciar" onClick={async () => {
          if (!confirm('Apagar tudo e recriar os dados de exemplo?')) return;
          const { membros: novos } = await api.demo.reiniciar();
          localStorage.setItem(CHAVE_DEMO, JSON.stringify(novos));
          sessao.limpar();
          setMembros(novos);
          toast('Dados de exemplo recriados.');
        }}>Reiniciar os dados</BotaoAcao>
      </div>
      <div className="acoes" id="demo-links">
        {membros.map(({ membro, link }) => (
          <a key={membro.id} className="btn pequeno" href={linkDeAcesso(link)} target="_blank" rel="noopener noreferrer">Abrir {membro.nome} em outra aba</a>
        ))}
      </div>
    </section>
  );
}

export default function Login() {
  useTitulo('Entrar');
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [ocupado, rodar] = useAcao();
  const [demo, setDemo] = useState(false);
  useEffect(() => { saudeSemAviso().then((s) => setDemo(Boolean(s?.demo))); }, []);

  const entrar = (e) => {
    e.preventDefault();
    rodar(async () => {
      const resposta = await api.auth.login(email, senha);
      sessao.salvar(resposta);
      await lembrarSenha(email, senha);
      navigate(inicio(resposta.usuario.papel));
    });
  };

  return (
    <main className="caixa">
      <Marca />
      <p className="suave">Entre com seu e-mail e senha.</p>
      <form onSubmit={entrar}>
        <label>E-mail <input name="email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label>Senha <input name="senha" type="password" autoComplete="current-password" required value={senha} onChange={(e) => setSenha(e.target.value)} /></label>
        <button className="primario" disabled={ocupado}>Entrar</button>
      </form>
      <p><Link to={ir('recuperar')}>Esqueci minha senha</Link></p>
      <p className="suave">Crianças e outros membros entram pelo link que o responsável enviou.</p>
      <p>Primeira vez aqui? <Link to={ir('cadastro')}>Criar conta</Link></p>
      <p className="suave"><Link to={ir('privacidade')}>Privacidade e dados da família</Link></p>
      {demo && <Demonstracao />}
    </main>
  );
}
