import { useEffect, useRef } from 'react';

/** Janela <dialog> que abre sozinha ao aparecer na tela. */
export default function Janela({ children, classe, aoFechar, bloqueada }) {
  const ref = useRef(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} className={classe} onClose={aoFechar} onCancel={bloqueada ? (e) => e.preventDefault() : undefined}>
      {children}
    </dialog>
  );
}
