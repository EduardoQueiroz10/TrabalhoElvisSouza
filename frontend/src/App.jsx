import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { inicio, ir } from './lib/base.js';
import { useSessao } from './lib/hooks.js';
import { AreaLogada } from './components/Topo.jsx';
import Acesso from './pages/Acesso.jsx';
import Cadastro from './pages/Cadastro.jsx';
import Convite from './pages/Convite.jsx';
import Login from './pages/Login.jsx';
import Recuperar from './pages/Recuperar.jsx';

// Só o que a pessoa abre primeiro (login e cadastro) vem no pacote inicial; as outras telas chegam quando ela entra nelas.
const Conversa = lazy(() => import('./pages/Conversa.jsx'));
const Perfil = lazy(() => import('./pages/Perfil.jsx'));
const Privacidade = lazy(() => import('./pages/Privacidade.jsx'));
const Aprovacao = lazy(() => import('./pages/responsavel/Aprovacao.jsx'));
const Extrato = lazy(() => import('./pages/responsavel/Extrato.jsx'));
const Familia = lazy(() => import('./pages/responsavel/Familia.jsx'));
const Painel = lazy(() => import('./pages/responsavel/Painel.jsx'));
const RecompensasResp = lazy(() => import('./pages/responsavel/Recompensas.jsx'));
const TarefasResp = lazy(() => import('./pages/responsavel/Tarefas.jsx'));
const TempoUso = lazy(() => import('./pages/responsavel/TempoUso.jsx'));
const Localizacao = lazy(() => import('./pages/responsavel/Localizacao.jsx'));
const Progresso = lazy(() => import('./pages/crianca/Progresso.jsx'));
const LocalizacaoCrianca = lazy(() => import('./pages/crianca/Localizacao.jsx'));
const RecompensasCrianca = lazy(() => import('./pages/crianca/Recompensas.jsx'));
const TarefasCrianca = lazy(() => import('./pages/crianca/Tarefas.jsx'));

/** A raiz do site manda cada pessoa para o lugar certo. */
function Raiz() {
  const dados = useSessao();
  return <Navigate to={dados?.token ? inicio(dados.usuario.papel) : ir('login')} replace />;
}

export default function Rotas() {
  return (
    <Suspense fallback={null}>
      <Routes>
        <Route path="/" element={<Raiz />} />
        <Route path="/pages/login" element={<Login />} />
        <Route path="/pages/cadastro" element={<Cadastro />} />
        <Route path="/pages/recuperar" element={<Recuperar />} />
        <Route path="/pages/acesso" element={<Acesso />} />
        <Route path="/pages/convite" element={<Convite />} />
        <Route path="/pages/privacidade" element={<Privacidade />} />
        <Route element={<AreaLogada />}>
          <Route path="/pages/perfil" element={<Perfil />} />
          <Route path="/pages/conversa" element={<Conversa />} />
        </Route>
        <Route element={<AreaLogada papel="responsavel" />}>
          <Route path="/pages/responsavel/painel" element={<Painel />} />
          <Route path="/pages/responsavel/tarefas" element={<TarefasResp />} />
          <Route path="/pages/responsavel/aprovacao" element={<Aprovacao />} />
          <Route path="/pages/responsavel/recompensas" element={<RecompensasResp />} />
          <Route path="/pages/responsavel/familia" element={<Familia />} />
          <Route path="/pages/responsavel/extrato" element={<Extrato />} />
          <Route path="/pages/responsavel/tempo-uso" element={<TempoUso />} />
          <Route path="/pages/responsavel/localizacao" element={<Localizacao />} />
        </Route>
        <Route element={<AreaLogada papel="crianca" />}>
          <Route path="/pages/crianca/tarefas" element={<TarefasCrianca />} />
          <Route path="/pages/crianca/recompensas" element={<RecompensasCrianca />} />
          <Route path="/pages/crianca/progresso" element={<Progresso />} />
          <Route path="/pages/crianca/localizacao" element={<LocalizacaoCrianca />} />
        </Route>
        <Route path="*" element={<Raiz />} />
      </Routes>
    </Suspense>
  );
}
