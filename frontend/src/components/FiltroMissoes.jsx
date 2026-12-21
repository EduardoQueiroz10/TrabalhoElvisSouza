import React from 'react';

export const FILTROS_MISSOES = [
  { id: 'todas', nome: 'Todas', status: () => true },
  { id: 'fazer', nome: 'Para fazer', status: (t) => t.status === 'pendente' || t.status === 'negada' },
  { id: 'espera', nome: 'Aguardando', status: (t) => t.status === 'aguardando' },
  { id: 'feitas', nome: 'Concluídas', status: (t) => t.status === 'aprovada' },
];

export function FiltroMissoes({ tarefas, filtro, aoMudar }) {
  return (
    <div className="filtro-missoes" role="group" aria-label="Filtrar missões individuais">
      {FILTROS_MISSOES.map(({ id, nome, status }) => (
        <button key={id} type="button" aria-pressed={filtro === id} onClick={() => aoMudar(id)}>
          {nome} <span>({tarefas.filter(status).length})</span>
        </button>
      ))}
    </div>
  );
}
