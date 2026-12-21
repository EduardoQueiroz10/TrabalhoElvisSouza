import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import { sessao, inicio, ir } from '../lib/base.js';
import { useTitulo } from '../lib/hooks.js';
import { Marca } from '../components/Publico.jsx';
import { Raposa } from '../components/ui.jsx';

/** Entrada por link de acesso (crianças e outros membros). O token sai do endereço assim que é lido. */
export default function Acesso() {
  useTitulo('Acesso');
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const token = useRef(params.get('token')); // guardado antes de limpar o endereço
  const [mensagem, setMensagem] = useState('Abrindo o TasKids para você...');
  const [erro, setErro] = useState(false);

  useEffect(() => {
    let ativo = true;
    history.replaceState(null, '', location.pathname); // tira o token do endereço
    (async () => {
      try {
        if (!token.current) throw new Error('O link está incompleto. Peça ao responsável para enviar de novo.');
        const resposta = await api.auth.acesso(token.current);
        if (!ativo) return;
        sessao.salvar(resposta);
        navigate(inicio(resposta.usuario.papel), { replace: true });
      } catch (e) {
        if (ativo) { setMensagem(e.message); setErro(true); }
      }
    })();
    return () => { ativo = false; };
  }, [navigate]);

  return (
    <main className="caixa">
      <Marca />
      <Raposa />
      <p id="mensagem">{mensagem}</p>
      {erro && <p id="voltar"><Link to={ir('login')}>Ir para o login</Link></p>}
    </main>
  );
}
