import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api.js';
import { sessao, ir, inicio, linkDeAcesso, lembrarSenha } from '../lib/base.js';
import { useAcao, useTitulo } from '../lib/hooks.js';
import { CaixaCodigo, CaixaLink } from '../components/ui.jsx';
import { FormCodigo, Marca } from '../components/Publico.jsx';

let proximaLinha = 1;
const novoMembro = () => ({ chave: proximaLinha++, nome: '', idade: '', adm: false });

function FamiliaCriada({ resposta }) {
  const { membros, codigoRecuperacao, usuario } = resposta;
  return (
    <main className="caixa larga">
      <Marca />
      <h2>Família criada</h2>
      <CaixaCodigo codigo={codigoRecuperacao} email={usuario.email} />
      <p className="suave">Cada pessoa entra pelo próprio link. Copie e envie só para ela: os links aparecem apenas agora, mas dá para gerar novos em Família.</p>
      {membros.map(({ membro, link }) => (
        <CaixaLink key={membro.id} titulo={`${membro.nome} (${membro.papel === 'responsavel' ? 'responsável' : 'criança'})`} link={linkDeAcesso(link)} />
      ))}
      {!membros.length && <p className="suave">Você não adicionou ninguém ainda. Dá para fazer isso depois, em Família.</p>}
      <div className="acoes">
        <Link className="btn primario" to={ir('responsavel/tarefas')}>Criar as primeiras tarefas</Link>
        <Link className="btn" to={inicio('responsavel')}>Ir para o painel</Link>
      </div>
    </main>
  );
}

export default function Cadastro() {
  useTitulo('Criar conta');
  const [dados, setDados] = useState({ nome: '', email: '', senha: '' });
  const [membros, setMembros] = useState(() => [novoMembro()]);
  const [fase, setFase] = useState('form'); // form -> codigo -> pronto
  const [aceite, setAceite] = useState(false);
  const [resposta, setResposta] = useState(null);
  const [ocupado, rodar] = useAcao();
  const emailPedido = useRef('');

  const corpo = () => ({
    responsavel: dados,
    aceitePrivacidade: aceite,
    membros: membros.map((m) => ({ nome: m.nome, idade: Number(m.idade), adm: m.adm })),
  });
  const mudarMembro = (chave, mudancas) => setMembros((lista) => lista.map((m) => (m.chave === chave ? { ...m, ...mudancas } : m)));

  if (fase === 'pronto') return <FamiliaCriada resposta={resposta} />;

  if (fase === 'codigo') {
    return (
      <main className="caixa larga">
        <Marca />
        <FormCodigo
          email={emailPedido.current}
          titulo="Confirme o seu e-mail"
          rotuloBotao="Confirmar e criar a família"
          aoReenviar={() => api.auth.cadastro(corpo())}
          aoVoltar={() => setFase('form')}
          aoConfirmar={async (codigo) => {
            const r = await api.auth.confirmarCadastro(emailPedido.current, codigo);
            sessao.salvar(r);
            await lembrarSenha(dados.email, dados.senha);
            setResposta(r);
            setFase('pronto');
          }}
        />
      </main>
    );
  }

  return (
    <main className="caixa larga">
      <Marca />
      <p className="suave">Cadastre sua família.</p>
      <form onSubmit={(e) => {
        e.preventDefault();
        rodar(async () => {
          const { email } = await api.auth.cadastro(corpo()); // a conta só nasce depois do código
          emailPedido.current = email;
          setFase('codigo');
        });
      }}>
        <h2>Seus dados</h2>
        <label>Nome completo <input name="nome" autoComplete="name" minLength={2} maxLength={80} required value={dados.nome} onChange={(e) => setDados({ ...dados, nome: e.target.value })} /></label>
        <label>E-mail <input name="email" type="email" autoComplete="email" required value={dados.email} onChange={(e) => setDados({ ...dados, email: e.target.value })} /></label>
        <label>Senha (mínimo 8 caracteres) <input name="senha" type="password" autoComplete="new-password" minLength={8} maxLength={100} required value={dados.senha} onChange={(e) => setDados({ ...dados, senha: e.target.value })} /></label>
        <h2>Membros da família</h2>
        <div id="membros">
          {membros.map((m) => (
            <div className="membro" key={m.chave}>
              <input type="text" aria-label="Nome do membro" placeholder="Nome" maxLength={60} required value={m.nome} onChange={(e) => mudarMembro(m.chave, { nome: e.target.value })} />
              <input type="number" aria-label="Idade" placeholder="Idade" min={0} max={120} required value={m.idade} onChange={(e) => mudarMembro(m.chave, { idade: e.target.value })} />
              <label className="check"><input type="checkbox" checked={m.adm} onChange={(e) => mudarMembro(m.chave, { adm: e.target.checked })} />Responsável</label>
              <button type="button" className="pequeno" onClick={() => setMembros((l) => l.filter((x) => x.chave !== m.chave))}>Remover</button>
            </div>
          ))}
        </div>
        <button type="button" id="adicionar" onClick={() => setMembros((l) => [...l, novoMembro()])}>Adicionar membro</button>
        <label className="check"><input type="checkbox" name="aceite" required checked={aceite} onChange={(e) => setAceite(e.target.checked)} />Li e aceito a <Link to={ir('privacidade')} target="_blank" rel="noreferrer">política de privacidade</Link>, e sou responsável legal pelas crianças que estou cadastrando.</label>
        <button className="primario" disabled={ocupado}>Criar família</button>
      </form>
      <p>Já tem conta? <Link to={ir('login')}>Entrar</Link></p>
      <p className="suave"><Link to={ir('privacidade')}>Privacidade e dados da família</Link></p>
    </main>
  );
}
