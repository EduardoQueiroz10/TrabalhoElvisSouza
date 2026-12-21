import { useEffect, useRef, useState } from 'react';
import { ouvir } from '../lib/bus.js';
import Janela from './Janela.jsx';
import { Raposa } from './ui.jsx';

function JanelaConfirmar({ titulo, texto, resolve, fechar }) {
  const resposta = useRef('nao');
  return (
    <Janela aoFechar={() => { resolve(resposta.current === 'sim'); fechar(); }}>
      <form method="dialog" onSubmit={(e) => { resposta.current = e.nativeEvent.submitter?.value ?? 'nao'; }}>
        <Raposa /><h2>{titulo}</h2><p>{texto}</p>
        <div className="acoes"><button value="nao">Agora não</button><button className="primario" value="sim">Quero!</button></div>
      </form>
    </Janela>
  );
}

/** Janela do PIN da área dos pais. Esc não fecha: sem PIN, sem área dos pais. */
function JanelaPin({ validar, sair, resolve, fechar }) {
  const [erro, setErro] = useState('');
  const [pin, setPin] = useState('');
  const campo = useRef(null);
  useEffect(() => { campo.current?.focus(); }, []);
  async function enviar(e) {
    e.preventDefault();
    try {
      await validar(pin);
      resolve();
      fechar();
    } catch (falha) {
      setErro(falha.message);
      setPin('');
      campo.current?.focus();
    }
  }
  return (
    <Janela classe="pin" bloqueada>
      <form onSubmit={enviar}>
        <Raposa /><h2>🔒 Área dos pais</h2><p>Digite o PIN para continuar.</p>
        <input ref={campo} type="password" inputMode="numeric" pattern="[0-9]*" minLength={4} maxLength={6} autoComplete="off" aria-label="PIN" required value={pin} onChange={(e) => setPin(e.target.value)} />
        <p className="erro" role="alert">{erro}</p>
        <div className="acoes"><button type="button" onClick={sair}>Sair da conta</button><button className="primario">Entrar</button></div>
      </form>
    </Janela>
  );
}

/** Avisos passageiros, faixa de erro no topo e janelas (confirmar e PIN). Fica uma vez só, no começo do site. */
export default function Sobreposicoes() {
  const [avisos, setAvisos] = useState([]);
  const [faixa, setFaixa] = useState(null);
  const [janelas, setJanelas] = useState([]);
  const proximo = useRef(1);

  useEffect(() => ouvir((tipo, dados) => {
    if (tipo === 'toast') {
      const id = proximo.current++;
      setAvisos((a) => [...a, { id, ...dados }]);
      setTimeout(() => setAvisos((a) => a.filter((x) => x.id !== id)), 4500);
    } else if (tipo === 'faixa') {
      setFaixa(dados.mensagem);
    } else {
      setJanelas((j) => [...j, { id: proximo.current++, tipo, ...dados }]);
    }
  }), []);

  const fechar = (id) => () => setJanelas((j) => j.filter((x) => x.id !== id));
  return (
    <>
      {faixa && <p className="faixa" role="alert">{faixa}</p>}
      <div id="avisos" aria-live="polite">
        {avisos.map((a) => <p key={a.id} className={`aviso ${a.tipo}`} role={a.tipo === 'erro' ? 'alert' : 'status'}>{a.mensagem}</p>)}
      </div>
      {janelas.map((j) => (j.tipo === 'pin'
        ? <JanelaPin key={j.id} {...j} fechar={fechar(j.id)} />
        : <JanelaConfirmar key={j.id} {...j} fechar={fechar(j.id)} />))}
    </>
  );
}
