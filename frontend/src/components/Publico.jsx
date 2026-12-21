import { useEffect, useRef, useState } from 'react';
import { BotaoAcao } from './ui.jsx';
import { useAcao } from '../lib/hooks.js';
import { toast } from '../lib/bus.js';

/** Marca do topo das telas de entrada. */
export const Marca = () => <h1 className="marca"><img className="logo" src="/assets/img/logo.png" alt="" />TasKids</h1>;

/**
 * Formulário do código de 6 números que chega por e-mail (confirmar o cadastro e recuperar a senha).
 * `extra` são campos a mais (senha nova, por exemplo); aoConfirmar(codigo) pode lançar erro com a mensagem.
 */
export function FormCodigo({ email, titulo, extra, rotuloBotao, aoConfirmar, aoReenviar, aoVoltar }) {
  const [codigo, setCodigo] = useState('');
  const [ocupado, rodar] = useAcao();
  const campo = useRef(null);
  useEffect(() => { campo.current?.focus(); }, []);
  return (
    <form onSubmit={(e) => { e.preventDefault(); rodar(() => aoConfirmar(codigo.replace(/\D/g, ''))); }}>
      <h2>{titulo}</h2>
      <p>Enviamos um código de 6 números para <strong>{email}</strong>. Pode levar alguns instantes; olhe também o spam.</p>
      <label>Código
        <input ref={campo} name="codigo" className="codigo-email" inputMode="numeric" autoComplete="one-time-code" maxLength={7} pattern="[0-9 ]{6,7}" placeholder="000000" required value={codigo} onChange={(e) => setCodigo(e.target.value)} />
      </label>
      {extra}
      <button className="primario" disabled={ocupado}>{rotuloBotao}</button>
      <div className="acoes">
        <BotaoAcao className="pequeno" onClick={async () => { await aoReenviar(); toast('Mandamos um código novo.'); }}>Reenviar código</BotaoAcao>
        <button type="button" className="pequeno" onClick={aoVoltar}>Voltar</button>
      </div>
    </form>
  );
}
