import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api.js';
import { sessao, inicio, ir, lembrarSenha } from '../lib/base.js';
import { useAcao, useTitulo } from '../lib/hooks.js';
import { CaixaCodigo } from '../components/ui.jsx';
import { Marca } from '../components/Publico.jsx';

/** Quem recebeu o convite do outro responsável cria nome e senha e entra na mesma família. */
export default function Convite() {
  useTitulo('Convite');
  const token = useRef(new URLSearchParams(location.search).get('token'));
  const [convite, setConvite] = useState(null);
  const [mensagem, setMensagem] = useState('Abrindo o convite...');
  const [erro, setErro] = useState(false);
  const [nome, setNome] = useState('');
  const [senha, setSenha] = useState('');
  const [entrou, setEntrou] = useState(null);
  const [aceite, setAceite] = useState(false);
  const [ocupado, rodar] = useAcao();

  useEffect(() => {
    history.replaceState(null, '', location.pathname); // tira o token do endereço
    (async () => {
      try {
        if (!token.current) throw new Error('O link está incompleto. Peça a quem convidou para enviar de novo.');
        const c = await api.auth.verConvite(token.current);
        setConvite(c);
        setMensagem(`${c.convidadoPor} convidou você para acompanhar a família "${c.familia}" como responsável. Crie sua senha para entrar.`);
      } catch (e) {
        setMensagem(e.message);
        setErro(true);
      }
    })();
  }, []);

  if (entrou) {
    return (
      <main className="caixa">
        <Marca />
        <h2>Você entrou na família</h2>
        <CaixaCodigo codigo={entrou.codigoRecuperacao} email={convite.email} />
        <p><Link className="btn primario" to={inicio('responsavel')}>Ir para o painel</Link></p>
      </main>
    );
  }
  return (
    <main className="caixa">
      <Marca />
      <p id="mensagem">{mensagem}</p>
      {convite && (
        <form onSubmit={(e) => {
          e.preventDefault();
          rodar(async () => {
            const r = await api.auth.aceitarConvite(token.current, nome, senha);
            sessao.salvar(r);
            await lembrarSenha(convite.email, senha);
            setEntrou(r);
          });
        }}>
          <label>Seu nome completo <input name="nome" autoComplete="name" minLength={2} maxLength={80} required value={nome} onChange={(e) => setNome(e.target.value)} /></label>
          <label>E-mail <input name="email" type="email" autoComplete="username" readOnly value={convite.email} /></label>
          <label>Crie uma senha (mínimo 8 caracteres) <input name="senha" type="password" autoComplete="new-password" minLength={8} maxLength={100} required value={senha} onChange={(e) => setSenha(e.target.value)} /></label>
          <label className="check"><input type="checkbox" name="aceite" required checked={aceite} onChange={(e) => setAceite(e.target.checked)} />Li e aceito a <Link to={ir('privacidade')} target="_blank" rel="noreferrer">política de privacidade</Link>.</label>
          <button className="primario" disabled={ocupado}>Entrar na família</button>
        </form>
      )}
      {erro && <p id="voltar"><Link to={ir('login')}>Ir para o login</Link></p>}
    </main>
  );
}
