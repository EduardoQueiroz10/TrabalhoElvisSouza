import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api.js';
import { ir } from '../lib/base.js';
import { useAcao, useTitulo } from '../lib/hooks.js';
import { CaixaCodigo } from '../components/ui.jsx';
import { FormCodigo, Marca } from '../components/Publico.jsx';

const conferir = (nova, confirma) => {
  if (nova !== confirma) throw new Error('As duas senhas novas não são iguais.');
};

const Pronto = ({ codigoRecuperacao, email }) => (
  <main className="caixa">
    <Marca />
    <h2>Senha trocada</h2>
    <p>Pronto. As outras sessões foram encerradas e você já pode entrar com a senha nova.</p>
    <p className="suave">Este é o seu novo código de recuperação (o anterior não vale mais):</p>
    <CaixaCodigo codigo={codigoRecuperacao} email={email} />
    <p><Link className="btn primario" to={ir('login')}>Ir para o login</Link></p>
  </main>
);

export default function Recuperar() {
  useTitulo('Recuperar senha');
  const [fase, setFase] = useState('inicio'); // inicio -> codigo -> pronto
  const [email, setEmail] = useState('');
  const [nova, setNova] = useState('');
  const [confirma, setConfirma] = useState('');
  const [guardado, setGuardado] = useState({ email: '', codigo: '', nova: '', confirma: '' });
  const [pronto, setPronto] = useState(null);
  const [ocupado, rodar] = useAcao();

  if (pronto) return <Pronto {...pronto} />;

  if (fase === 'codigo') {
    return (
      <main className="caixa">
        <Marca />
        <FormCodigo
          email={email}
          titulo="Digite o código e a senha nova"
          rotuloBotao="Trocar a senha"
          extra={(
            <>
              <label>Senha nova <input name="nova" type="password" autoComplete="new-password" minLength={8} maxLength={100} required value={nova} onChange={(e) => setNova(e.target.value)} /></label>
              <label>Repita a senha nova <input name="confirma" type="password" autoComplete="new-password" minLength={8} maxLength={100} required value={confirma} onChange={(e) => setConfirma(e.target.value)} /></label>
            </>
          )}
          aoReenviar={() => api.auth.pedirRecuperacao(email)}
          aoVoltar={() => setFase('inicio')}
          aoConfirmar={async (codigo) => {
            conferir(nova, confirma);
            const r = await api.auth.recuperar(email, codigo, nova);
            setPronto({ codigoRecuperacao: r.codigoRecuperacao, email });
          }}
        />
      </main>
    );
  }

  return (
    <main className="caixa">
      <Marca />
      <h2>Recuperar a senha</h2>
      <form id="pedir" onSubmit={(e) => { e.preventDefault(); rodar(async () => { await api.auth.pedirRecuperacao(email.trim()); setEmail(email.trim()); setFase('codigo'); }); }}>
        <p className="suave">Digite o e-mail da conta. Vamos enviar um código de 6 números para ele.</p>
        <label>E-mail <input name="email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <button className="primario" disabled={ocupado}>Enviar código</button>
      </form>
      <details>
        <summary>Prefiro usar o código de recuperação guardado</summary>
        <p className="suave">É o código de 16 letras e números que apareceu quando você criou a conta (ou que você gerou depois em Meu perfil).</p>
        <form id="guardado" onSubmit={(e) => {
          e.preventDefault();
          rodar(async () => {
            conferir(guardado.nova, guardado.confirma);
            const r = await api.auth.recuperar(guardado.email, guardado.codigo, guardado.nova);
            setPronto({ codigoRecuperacao: r.codigoRecuperacao, email: guardado.email });
          });
        }}>
          <label>E-mail <input name="email" type="email" autoComplete="username" required value={guardado.email} onChange={(e) => setGuardado({ ...guardado, email: e.target.value })} /></label>
          <label>Código de recuperação <input name="codigo" autoComplete="off" required placeholder="XXXX-XXXX-XXXX-XXXX" maxLength={30} value={guardado.codigo} onChange={(e) => setGuardado({ ...guardado, codigo: e.target.value })} /></label>
          <label>Senha nova <input name="nova" type="password" autoComplete="new-password" minLength={8} maxLength={100} required value={guardado.nova} onChange={(e) => setGuardado({ ...guardado, nova: e.target.value })} /></label>
          <label>Repita a senha nova <input name="confirma" type="password" autoComplete="new-password" minLength={8} maxLength={100} required value={guardado.confirma} onChange={(e) => setGuardado({ ...guardado, confirma: e.target.value })} /></label>
          <button className="primario" disabled={ocupado}>Trocar a senha</button>
        </form>
      </details>
      <p className="suave">Quem entra por link (crianças e outros responsáveis) não tem senha: peça um link novo a quem criou a conta.</p>
      <p><Link to={ir('login')}>← Voltar para o login</Link></p>
    </main>
  );
}
