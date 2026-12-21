import { useEffect, useState } from 'react';
import { api } from '../../lib/api.js';
import { toast } from '../../lib/bus.js';
import { useAcao, useDados } from '../../lib/hooks.js';
import { Pagina } from '../../components/Topo.jsx';
import { BotaoAcao, ListaOuVazio, Vale } from '../../components/ui.jsx';

const PASSO = 10;
const VAZIO = { titulo: '', crianca: '', categoria: '', emoji: '', custo: 50 };

export default function Recompensas() {
  const [form, setForm] = useState(VAZIO);
  const [criancas, setCriancas] = useState([]);
  const [ocupado, rodar] = useAcao();
  const [dados, carregar] = useDados(() => api.recompensas.listar());
  const mudar = (campo) => (e) => setForm({ ...form, [campo]: e.target.value });

  useEffect(() => {
    api.familia.obter().then(({ membros }) => {
      const lista = membros.filter((m) => m.papel === 'crianca');
      setCriancas(lista);
      // Com mais de uma criança, ninguém vem escolhido: o responsável decide para quem é cada prêmio.
      if (lista.length === 1) setForm((f) => ({ ...f, crianca: String(lista[0].id) }));
      if (!lista.length) toast('Cadastre uma criança em Família para criar recompensas.', 'erro');
    }).catch((erro) => toast(erro.message, 'erro'));
  }, []);

  const ajustar = async (r, delta) => { await api.recompensas.atualizar(r.id, { custo: r.custo + delta }); await carregar(); };
  const remover = async (r) => {
    if (!confirm(`Remover "${r.titulo}" da loja?`)) return;
    await api.recompensas.remover(r.id);
    toast('Recompensa removida.');
    await carregar();
  };

  const semCriancas = !criancas.length;
  return (
    <Pagina ativo="recompensas" titulo="Recompensas">
      <section>
        <h2>Nova recompensa</h2>
        <form className="formulario" onSubmit={(e) => {
          e.preventDefault();
          rodar(async () => {
            await api.recompensas.criar({
              titulo: form.titulo, categoria: form.categoria || null, emoji: form.emoji || null, custo: Number(form.custo),
              criancaId: form.crianca === 'todas' ? null : Number(form.crianca),
            });
            setForm({ ...VAZIO, crianca: criancas.length === 1 ? String(criancas[0].id) : '' });
            toast('Recompensa adicionada.');
            await carregar();
          });
        }}>
          <label>Nome <input name="titulo" required minLength={2} maxLength={80} placeholder="Sorvete" disabled={semCriancas} value={form.titulo} onChange={mudar('titulo')} /></label>
          <label>Para quem
            <select name="crianca" required disabled={semCriancas} value={form.crianca} onChange={mudar('crianca')}>
              {criancas.length > 1 && <option value="" disabled>Escolha...</option>}
              {criancas.length > 1 && <option value="todas">Todas as crianças</option>}
              {criancas.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </select>
          </label>
          <label>Categoria <input name="categoria" maxLength={30} placeholder="Comida" disabled={semCriancas} value={form.categoria} onChange={mudar('categoria')} /></label>
          <label>Emoji <input name="emoji" maxLength={8} placeholder="🍦" disabled={semCriancas} value={form.emoji} onChange={mudar('emoji')} /></label>
          <label>Custo (moedas) <input name="custo" type="number" min={1} max={100000} required disabled={semCriancas} value={form.custo} onChange={mudar('custo')} /></label>
          <div className="acoes"><button className="primario" disabled={ocupado || semCriancas}>Adicionar recompensa</button></div>
        </form>
      </section>
      <section>
        <h2>Na loja agora</h2>
        <p className="suave">Quando uma criança resgata um prêmio, ele sai da loja dela. Em "todas as crianças", cada uma resgata uma vez.</p>
        <div className="vales" id="loja">
          {dados && <ListaOuVazio vazio="A loja está vazia. Adicione uma recompensa acima." itens={dados.recompensas.map((r) => (
            // "Para: Lucas, Júlia" mostra quem ainda pode resgatar; quem já resgatou sai da lista.
            <Vale key={r.id} r={{ ...r, categoria: [r.categoria, `Para ${r.disponivelPara.join(', ')}`].filter(Boolean).join(' · ') }}>
              <div className="acoes">
                <BotaoAcao className="pequeno" aria-label={`Diminuir o custo de ${r.titulo}`} disabled={r.custo <= PASSO} onClick={() => ajustar(r, -PASSO)}>-{PASSO}</BotaoAcao>
                <BotaoAcao className="pequeno" aria-label={`Aumentar o custo de ${r.titulo}`} onClick={() => ajustar(r, PASSO)}>+{PASSO}</BotaoAcao>
              </div>
              <BotaoAcao className="texto" onClick={() => remover(r)}>Remover</BotaoAcao>
            </Vale>
          ))} />}
        </div>
      </section>
    </Pagina>
  );
}
