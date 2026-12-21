import { DIAS_SEMANA, diasDaRepeticao } from '../../lib/emoji.js';

export const REPETICAO_VAZIA = { repetir: '', dias: [] };
export const diasEscolhidos = ({ repetir, dias }) => diasDaRepeticao(repetir, [...dias].sort((a, b) => a - b));

/** Escolha de "repetir" (todo dia, segunda a sexta, dias à escolha) mais o prazo, usada nos formulários de tarefa e de grupo. */
export function SeletorRepeticao({ rotuloNao, valor, aoMudar, prazo, aoMudarPrazo, desabilitado }) {
  const repete = Boolean(valor.repetir);
  return (
    <>
      <label>Repetir
        <select name="repetir" disabled={desabilitado} value={valor.repetir} onChange={(e) => aoMudar({ ...valor, repetir: e.target.value })}>
          <option value="">{rotuloNao}</option>
          <option value="todos">Todo dia</option>
          <option value="uteis">Segunda a sexta</option>
          <option value="fim">Fim de semana</option>
          <option value="escolher">Escolher os dias...</option>
        </select>
      </label>
      {valor.repetir === 'escolher' && (
        <div className="largo dias">
          {DIAS_SEMANA.map((nome, i) => (
            <label className="check dia-opcao" key={nome}>
              <input type="checkbox" name="dia" value={i} checked={valor.dias.includes(i)}
                onChange={(e) => aoMudar({ ...valor, dias: e.target.checked ? [...valor.dias, i] : valor.dias.filter((d) => d !== i) })} />{nome}
            </label>
          ))}
        </div>
      )}
      <label>Prazo (opcional) <input name="prazo" type="date" disabled={desabilitado || repete} value={repete ? '' : prazo} onChange={(e) => aoMudarPrazo(e.target.value)} /></label>
    </>
  );
}
