const normalizar = (texto) => texto.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

const TOPICOS = [
  { id: 'meta', termos: /\b(meta|objetivo|quanto falta)\b/, pergunta: 'Quanto falta para minha meta?' },
  { id: 'loja', termos: /\b(loja|premio|premios|recompensa|recompensas|resgatar)\b/, pergunta: 'O que tem na loja?' },
  { id: 'aprovacao', termos: /\b(aprovacao|aprovacoes|aprovar|aprova|conferir)\b/, pergunta: 'Como funciona a aprovação?' },
  { id: 'tarefas', termos: /\b(missao|missoes|tarefa|tarefas|deveres)\b/, pergunta: 'Quais são as missões?' },
  { id: 'moedas', termos: /\b(moeda|moedas|saldo|pontos)\b/, pergunta: 'Quantas moedas tenho?' },
  { id: 'conquistas', termos: /\b(nivel|niveis|conquistas|medalhas|estrelas)\b/, pergunta: 'Como funcionam as conquistas?' },
  { id: 'familia', termos: /\b(familia|convidar|convite)\b/, pergunta: 'Como convido o outro responsável?' },
  { id: 'conversa', termos: /\b(conversa|chat|mensagens)\b/, pergunta: 'Como funciona a conversa?' },
];

export function identificarTopico(texto) {
  const p = normalizar(texto);
  return TOPICOS.find((t) => t.termos.test(p)) ?? null;
}

/** Resolve perguntas curtas usando a última pergunta explícita da conversa. */
export function resolverContinuidade(pergunta, historico) {
  const p = normalizar(pergunta).trim().replace(/[?!.,]+$/g, '').trim();
  if (!/^(e agora|como faco isso|como funciona isso|me explica melhor|pode explicar melhor|e sobre isso)$/.test(p)) return pergunta;
  const anterior = [...historico].reverse().find((m) => m.role === 'user' && identificarTopico(m.content));
  return anterior ? identificarTopico(anterior.content).pergunta : pergunta;
}

const PROXIMAS = {
  meta: ['O que tem na loja?', 'Como ganho moedas?'],
  loja: ['Como funciona minha meta?', 'Como ganho moedas?'],
  tarefas: ['Como funciona a aprovação?', 'Quais são os prazos?'],
  moedas: ['Como ganho moedas?', 'Quanto falta para minha meta?'],
  aprovacao: ['O que está esperando aprovação?', 'Como crio uma tarefa?'],
  conquistas: ['Como ganho moedas?', 'Quais são as missões?'],
  familia: ['Como crio uma tarefa?', 'Como crio uma recompensa?'],
  conversa: ['Como funciona a aprovação?', 'Quais são as missões?'],
};

export function proximasPerguntas(pergunta, papel) {
  const id = identificarTopico(pergunta)?.id;
  const lista = papel === 'crianca'
    ? {
      aprovacao: ['Quais são minhas missões?', 'Como ganho moedas?'],
      familia: ['Como funciona a conversa?', 'Quais são minhas missões?'],
    }[id] ?? PROXIMAS[id]
    : {
      meta: ['Como funciona a loja?', 'Como crio uma recompensa?'],
      moedas: ['Onde vejo o extrato?', 'Como está a aprovação das tarefas?'],
      tarefas: ['Como crio uma tarefa?', 'Como funciona a aprovação?'],
      loja: ['Como crio uma recompensa?', 'Como aprovo uma entrega?'],
    }[id] ?? PROXIMAS[id];
  return (lista ?? []).filter((p) => normalizar(p) !== normalizar(pergunta));
}
