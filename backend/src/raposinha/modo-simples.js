import { sinalDePerigo } from '../perigo.js';

/** O modo simples da Raposinha: responde por regras, só com os dados da conta, de graça e sem enviar nada para fora. */

// ---------- Modo simples: reconhece o assunto pela pergunta e responde com os dados da conta ----------
const limpar = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const palavras = (p) => p.split(/[^a-z0-9]+/).filter(Boolean);
/** Alguma palavra da pergunta começa com um dos radicais (pega plural e conjugação: "missões" casa com "miss"). */
const radical = (p, ...radicais) => palavras(p).some((w) => radicais.some((r) => w.startsWith(r)));
const frase = (p, ...trechos) => trechos.some((t) => p.includes(t));
const lista = (itens, max = 5) => itens.slice(0, max).join(', ') + (itens.length > max ? ` e mais ${itens.length - max}` : '');
const moedas = (n) => `${n} ${n === 1 ? 'moeda' : 'moedas'}`;
const missoes = (n) => `${n} ${n === 1 ? 'missão' : 'missões'}`;

const dataIso = (valor) => typeof valor === 'string' ? /^(\d{4})-(\d{2})-(\d{2})(?:$|T| )/.exec(valor) : null;
const formatarPrazo = (valor) => {
  const partes = dataIso(valor);
  return partes ? `${partes[3]}/${partes[2]}/${partes[1]}` : '';
};

export const SOCORRO = 'Sinto muito que isso esteja acontecendo. Procure agora um adulto de confiança, como seu responsável, e conte para ele. Se for uma emergência, um adulto pode ligar para 190 (polícia) ou 192 (SAMU). Você não está sozinho(a). 💛';

/** Perguntas prontas que aparecem como botões, escolhidas conforme o que há na conta. */
export function sugestoes(contexto) {
  if (contexto.papel === 'crianca') {
    const temStatus = (status) => contexto.tarefas.some((t) => t.status === status);
    const prioridades = [];
    if (temStatus('negada') || temStatus('pendente')) prioridades.push('Quais são minhas missões?');
    if (temStatus('aguardando')) prioridades.push('Como funciona a aprovação?');
    if (contexto.meta) prioridades.push('Quanto falta para minha meta?');
    return [...new Set([...prioridades, 'Quantas moedas eu tenho?', 'Como ganho moedas?', 'O que tem na loja?'])].slice(0, 3);
  }
  const esperando = contexto.tarefas.some((t) => t.status === 'aguardando');
  return [
    esperando ? 'O que está esperando aprovação?' : 'Quanto cada criança tem?',
    'Como crio uma tarefa?',
    'Como convido o outro responsável?',
  ];
}

/** Reconhece o assunto: alguma palavra começa com um dos radicais, ou a pergunta tem uma das frases. */
const tem = (radicais = [], frases = []) => (p) => radical(p, ...radicais) || frase(p, ...frases);
const comoFazer = tem([], ['como ', 'onde ', 'quero criar', 'preciso criar', 'posso criar', 'consigo', 'criar', 'adicionar', 'cadastrar']);
const e = (...testes) => (p) => testes.every((t) => t(p));

/**
 * Os assuntos do modo simples, na ordem em que valem (o primeiro que casa responde).
 * [para quem, como reconhecer a pergunta, resposta]. A resposta é um texto, uma função dos dados da conta,
 * ou { crianca, responsavel } quando muda conforme quem pergunta.
 * Perguntas de "como faço" vêm antes das de dados, para "como crio um grupo" não virar uma lista de tarefas.
 */
/** Responde ao cumprimento recebido sem depender do fuso horário do servidor. */
function saudar({ p, nome, crianca }) {
  const abertura = frase(p, 'bom dia') ? 'Bom dia'
    : frase(p, 'boa tarde') ? 'Boa tarde'
    : frase(p, 'boa noite') ? 'Boa noite' : 'Oi';
  const convite = crianca
    ? 'Quer conversar sobre suas missões, moedas ou conquistas?'
    : 'Quer ver os saldos, as tarefas ou as aprovações?';
  return `${abertura}${nome}! 🦊 Eu sou a Raposinha! Que bom ter você por aqui! ${convite}`;
}

const ASSUNTOS = [
  // Segurança primeiro: qualquer sinal de perigo recebe o mesmo cuidado, sempre (a detecção está em perigo.js e também roda antes da IA).
  ['todos', sinalDePerigo, SOCORRO],
  ['crianca', (p) => radical(p, 'senha', 'endereco', 'telefone', 'cpf', 'cartao') || palavras(p).includes('pin'),
    'Senhas e dados pessoais são segredo de família. Eu não preciso deles e você não deve digitar isso aqui. Se tiver dúvida, fale com um responsável. 🔒'],
  // Para o responsável, "senha" e "PIN" são perguntas de uso (como trocar, como criar), não um dado sendo entregue: ele recebe o passo a passo.
  // Ficam antes dos "como criar..." genéricos, senão "como crio um PIN" vira "como criar uma tarefa".
  ['responsavel', (p) => radical(p, 'senha'), 'Para trocar a senha: toque no seu nome no topo para abrir Meu perfil e use a opção de senha (ela pede a senha atual). Se esqueceu, use "Esqueci a senha" na tela de entrada. Não digite a senha aqui na conversa. 🔒'],
  ['responsavel', (p) => palavras(p).includes('pin') || frase(p, 'trancar'), 'O PIN tranca a área dos pais quando a criança usa o mesmo aparelho. Crie em Meu perfil > PIN da área dos pais.'],
  ['responsavel', (p) => radical(p, 'endereco', 'telefone', 'cpf', 'cartao'), 'Eu não preciso de dados como CPF, telefone, endereço ou cartão, e o TasKids não pede esses campos. Evite digitá-los aqui. A tela de Privacidade explica o que é guardado. 🔒'],
  ['todos', (p) => /^(oi+|ola+|eai|opa|hey|hello|bom dia|boa tarde|boa noite)$/.test(p.trim()),
    saudar],
  ['crianca', tem([], ['preciso de incentivo', 'me anime', 'me anima', 'estou desanimado', 'estou desanimada', 'nao consigo fazer']),
    ({ aFazer, aguardando, refazer }) => {
      if (refazer.length) return 'Vamos com calma! 🦊 Leia o recado do responsável sobre a missão para saber como refazer. Peça ajuda se precisar.';
      if (aFazer.length) return `Vamos com calma! 🦊 Você pode começar por “${aFazer[0].titulo}”. Se estiver difícil, peça ajuda a um responsável. Cada tentativa conta!`;
      if (aguardando.length) return 'Boa! 🦊 Há uma missão aguardando aprovação do responsável. Enquanto isso, faça uma pausa se precisar.';
      return 'Vamos com calma! 🦊 Se quiser uma missão nova, converse com um responsável. Cada tentativa conta!';
    }],
  ['todos', tem(['obrigad', 'brigad', 'valeu', 'show', 'legal', 'bacana']), 'De nada! 🦊 Se precisar de mais alguma coisa, é só chamar.'],
  ['todos', tem(['tchau', 'flw', 'falou'], ['ate logo', 'ate mais']), 'Até logo! 🦊 Boas missões!'],
  ['todos', (p) => frase(p, 'quem e voce', 'quem voce e', 'o que voce faz', 'o que voce sabe', 'como voce pode ajudar', 'o que posso perguntar') || (palavras(p).length <= 3 && radical(p, 'ajuda', 'ajudar', 'help')), {
    crianca: 'Eu sou a Raposinha, a assistente do TasKids! 🦊 Eu sei dizer quantas moedas você tem, quais missões faltam, o que tem na loja e quanto falta para sua meta. Também explico como tudo funciona.',
    responsavel: 'Sou a Raposinha, assistente do TasKids. 🦊 Posso mostrar os saldos das crianças, o que espera aprovação, a loja e explicar passo a passo como criar tarefas, grupos, recompensas e convidar o outro responsável.',
  }],
  ['todos', (p) => /^(como funciona|como usar|como uso|para que serve|o que e) (o )?taskids$/.test(p.trim()) || /^(como funciona|como usar|como uso|explica)$/.test(p.trim()), {
    crianca: 'É assim: o responsável cria missões, você faz e toca em "Terminei!", ele confere e as moedas chegam. Com as moedas você escolhe prêmios na Loja. Quanto mais missões, mais estrelas e níveis! 🦊',
    responsavel: 'Você cria tarefas com moedas, a criança marca como feita, você aprova e as moedas entram. Com elas, a criança resgata prêmios que você cadastra. Há grupos, repetição, metas, níveis e conversa da família.',
  }],

  // Passo a passo do responsável
  ['responsavel', tem(['convid'], ['outro pai', 'outra mae', 'outro responsavel', 'pais separados', 'separad']), 'Em Família, use "Convidar o outro pai ou mãe": a pessoa recebe um link por e-mail (vale 7 dias), cria o próprio nome e senha e entra na mesma família, vendo as mesmas tarefas e moedas dos filhos.'],
  ['responsavel', tem(['grupo']), 'Grupo de tarefas: em Tarefas, abra "Grupo de tarefas", dê um nome, escolha a criança e adicione 2 ou mais tarefas. A criança só ganha as moedas quando todas forem aprovadas.'],
  ['responsavel', tem(['repet', 'diari'], ['todo dia', 'dias da semana']), 'Ao criar a tarefa, escolha em "Repetir" (todo dia, segunda a sexta, fim de semana ou dias à escolha). Uma nova missão aparece sozinha nos dias marcados.'],
  ['responsavel', tem(['puni', 'ajust', 'bonus'], ['dar moeda', 'tirar moeda', 'tirar ponto', 'dar ponto']), 'Em Família, na criança, toque em "Moedas": escolha dar ou tirar, a quantidade e o motivo. O motivo fica no extrato e a criança vê.'],
  ['responsavel', tem(['extrato', 'historico']), 'O extrato mostra para onde foram as moedas de cada criança. Em Família, toque em "Extrato" na criança.'],
  ['responsavel', tem(['apagar', 'excluir', 'deletar', 'privacidade', 'lgpd']), 'Em Meu perfil, no fim da página, está "Apagar os dados da família". A tela de Privacidade explica quais dados o TasKids guarda.'],
  ['responsavel', e(comoFazer, tem(['recompens', 'premio', 'loja'])), 'Em Recompensas, preencha o nome, para quem é, o custo e (se quiser) um emoji. Cada prêmio pode ser resgatado uma vez por criança.'],
  ['responsavel', e(comoFazer, tem(['tarefa', 'missao', 'crianca', 'filho', 'membro'])), ({ p }) => (radical(p, 'crianca', 'filho', 'membro')
    ? 'Para adicionar uma criança, vá em Família > Adicionar membro e depois envie o link de acesso para ela.'
    : 'Para criar uma tarefa, vá em Tarefas > Nova tarefa: escolha a criança, as moedas e, se quiser, repetição, prazo e emoji.')],
  ['responsavel', e(comoFazer, tem(['cri', 'nov', 'adicion', 'cadastr'])), 'Para criar uma tarefa, vá em Tarefas > Nova tarefa. Para um prêmio, Recompensas > Nova recompensa. Para adicionar uma criança, Família > Adicionar membro.'],

  // Explicações para a criança
  ['crianca', tem([], ['o que faco primeiro', 'qual missao faco primeiro', 'qual missao fazer primeiro', 'por onde comeco', 'por onde comecar']),
    ({ aFazer, aguardando, refazer }) => {
      if (refazer.length) return `Leia o recado do responsável sobre “${refazer[0].titulo}” antes de refazer. Peça ajuda se precisar. 🦊`;
      const ordenadas = [...aFazer].sort((a, b) => {
        const prazoA = dataIso(a.prazo)?.[0]?.slice(0, 10) ?? '9999-12-31';
        const prazoB = dataIso(b.prazo)?.[0]?.slice(0, 10) ?? '9999-12-31';
        return prazoA.localeCompare(prazoB);
      });
      if (ordenadas.length) {
        const tarefa = ordenadas[0];
        const prazo = formatarPrazo(tarefa.prazo);
        return `Você pode começar por “${tarefa.titulo}”${prazo ? `, com prazo em ${prazo}` : ''}. 🦊`;
      }
      if (aguardando.length) return 'Suas missões estão aguardando aprovação do responsável. 🦊';
      return 'Você não tem missões para fazer agora. Converse com um responsável se quiser uma nova. 🦊';
    }],
  ['crianca', tem(['repet']), 'Algumas missões se repetem sozinhas nos dias que o responsável escolher. Elas aparecem de novo com o ícone 🔁. 🔁'],
  ['crianca', tem(['grupo']), 'Um grupo é uma lista de missões juntas. Você marca cada uma que terminar e, quando todas estiverem feitas e aprovadas, as moedas do grupo chegam de uma vez! 🧩'],
  ['crianca', tem(['puni', 'ajust'], ['tirar moeda', 'perder moeda', 'perdi moeda']), 'Só o responsável pode dar ou tirar moedas, e o motivo aparece no extrato. Se perdeu moedas, leia o recado no topo das Missões ou pergunte a ele na Conversa.'],

  ['todos', tem([], ['como ganho', 'como ganhar', 'como consigo', 'como conseguir', 'ganhar moeda', 'ganhar ponto']), {
    crianca: 'Você ganha moedas fazendo as missões! Toque em "Terminei!" quando acabar (se quiser, mande uma foto no 📷). Depois o responsável confere e aprova, e as moedas chegam. Fazer missões em dias seguidos dá bônus! 🔥',
    responsavel: 'As crianças ganham moedas quando você aprova as missões que elas terminaram (em Aprovações). Missões em dias seguidos dão bônus, e você também pode dar moedas em Família > Moedas.',
  }],

  // Dados da conta
  ['todos', tem(['negad', 'refaz', 'recus'], ['nao aprov', 'mandou refazer']), ({ crianca, refazer }) => (refazer.length && crianca
    ? `Quando uma missão volta para refazer, leia o recado do responsável, faça de novo e toque em "Terminei!". Agora volta para refazer: ${lista(refazer.map((t) => t.titulo))}. 💪`
    : 'Quando uma missão é negada, ela volta para "Missões" com um recado do responsável. É só ler o recado, fazer de novo e tocar em "Terminei!". 💪')],
  ['todos', tem(['prazo', 'atrasad', 'venc']), ({ contexto, crianca }) => {
    const comPrazo = contexto.tarefas.filter((t) => t.prazo && t.status !== 'aprovada');
    return comPrazo.length
      ? `Missões com prazo: ${lista(comPrazo.map((t) => `${t.titulo}${crianca ? '' : ` (${t.crianca})`} até ${formatarPrazo(t.prazo) || 'data a conferir'}`))}. ⏰`
      : 'Nenhuma missão com prazo marcado agora.';
  }],
  ['todos', tem(['meta', 'objetivo']), {
    responsavel: 'Cada criança escolhe a própria meta na Loja, no botão "☆ Fazer minha meta". Você acompanha o quanto cada uma juntou pelos saldos em Família.',
    crianca: ({ contexto: { meta }, saldo }) => {
      if (!meta) return 'Na Loja, toque em "☆ Fazer minha meta" no prêmio que você mais quer. Uma barrinha mostra quanto falta, e a raposa te avisa quando der para trocar! ⭐';
      const falta = meta.custo - saldo;
      if (falta <= 0) return `Você já tem moedas para ${meta.titulo}! Vá na Loja e toque em "Quero!". 🎉`;
      const progresso = meta.custo > 0 ? Math.max(0, Math.min(100, Math.floor(saldo / meta.custo * 100))) : 0;
      return `Sua meta é ${meta.titulo}: ${falta === 1 ? 'falta' : 'faltam'} ${moedas(falta)}. Você já chegou a ${progresso}% da meta. Cada missão aproxima você! ⭐`;
    },
  }],
  ['todos', (p) => (radical(p, 'moeda', 'saldo', 'ponto') && !radical(p, 'trocar', 'resgat', 'comprar', 'loja', 'premio')) || frase(p, 'quanto tenho', 'quantas tenho', 'quanto eu tenho', 'quanto dinheiro'), {
    crianca: ({ nome, saldo, aFazer }) => `Você tem ${moedas(saldo)} agora${nome}. 🪙 ${aFazer.length ? `Faltam ${missoes(aFazer.length)} para você fazer.` : 'Suas missões estão em dia!'}`,
    responsavel: ({ contexto }) => (contexto.saldosMoedas.length
      ? `Saldos de agora: ${contexto.saldosMoedas.map((x) => `${x.crianca} tem ${moedas(x.saldo)}`).join('; ')}. O extrato de cada criança fica em Família.`
      : 'Ainda não há crianças na família. Adicione uma em Família.'),
  }],
  ['todos', tem(['loja', 'premio', 'recompensa', 'resgat', 'comprar', 'trocar', 'presente']), ({ contexto, crianca, saldo }) => {
    const { recompensas, premiosAguardandoEntrega } = contexto;
    if (!recompensas.length) return crianca ? 'A loja está vazia por enquanto. Peça ao responsável para colocar prêmios! 🎁' : 'A loja está vazia. Crie recompensas na aba Recompensas.';
    if (!crianca) {
      return `Na loja agora: ${lista(recompensas.map((r) => `${r.titulo} (${r.custo} moedas)`))}.${premiosAguardandoEntrega ? ` Tem ${premiosAguardandoEntrega} pedido(s) esperando entrega, em Aprovações.` : ''} Gerencie na aba Recompensas.`;
    }
    const pode = recompensas.filter((r) => r.custo <= saldo);
    const proximo = recompensas.filter((r) => r.custo > saldo).reduce((menor, r) => !menor || r.custo < menor.custo ? r : menor, null);
    return `${pode.length ? `Você já pode trocar por: ${lista(pode.map((r) => `${r.titulo} (${r.custo})`))}.` : 'Ainda não dá para trocar por nenhum prêmio.'} ${proximo ? `O próximo é ${proximo.titulo}: faltam ${moedas(proximo.custo - saldo)}.` : ''} 🎁`.replace(/\s+/g, ' ').trim();
  }],
  ['todos', tem(['missao', 'missoes', 'tarefa', 'dever', 'pendente'], ['o que fazer', 'tenho que fazer', 'preciso fazer', 'o que falta', 'para fazer', 'fazer hoje', 'para hoje', 'de hoje']), ({ contexto, crianca, aFazer, aguardando, refazer }) => {
    if (!contexto.tarefas.length) return crianca ? 'Ainda não tem missões para você. Peça ao responsável para criar algumas! 🎯' : 'Ainda não há tarefas. Crie a primeira em Tarefas.';
    if (!crianca) {
      return aguardando.length
        ? `Tem ${aguardando.length} ${aguardando.length === 1 ? 'tarefa esperando' : 'tarefas esperando'} sua aprovação, na aba Aprovações: ${lista(aguardando.map((t) => `${t.titulo} (${t.crianca})`), 3)}. Ainda por fazer: ${aFazer.length}.`
        : `Nada esperando aprovação agora. Tarefas ainda por fazer: ${aFazer.length}.`;
    }
    const novas = aFazer.filter((t) => t.status === 'pendente');
    const partes = [
      refazer.length && `Para refazer: ${lista(refazer.map((t) => t.titulo))}. Leia o recado do responsável!`,
      novas.length && `Para fazer: ${lista(novas.map((t) => `${t.titulo} (+${t.pontos})`))}.`,
      aguardando.length && `O responsável vai conferir: ${lista(aguardando.map((t) => t.titulo))}.`,
    ].filter(Boolean);
    return partes.length ? `${partes.join(' ')} 🎯` : 'Você está com tudo em dia. Parabéns! ⭐';
  }],
  ['todos', tem(['nivel', 'conquista', 'medalha', 'estrela', 'raposa', 'xp', 'sequencia']), 'Cada missão feita rende estrelas e a criança sobe de nível. A raposa muda de visual a cada nível! As medalhas ficam na aba Conquistas, e missões em dias seguidos dão moedas de bônus. 🏆'],
  ['todos', tem(['conversa', 'chat', 'mensagem']), 'A Conversa é um chat só da família: só quem está na família vê e escreve. Não dá para mandar links nem fotos. 💬'],
  ['todos', tem(['foto', 'camera', 'imagem']), 'Ao terminar uma missão, a criança pode tocar no 📷 e mandar uma foto, para o responsável ver antes de aprovar. É opcional.'],
  ['todos', tem(['aprov', 'confer', 'demor'], ['quem aprova', 'quem decide']), {
    crianca: 'Só o responsável aprova as missões e entrega os prêmios. Você marca como feita, ele confere, e as moedas chegam. Se demorar, avise ele na Conversa! ✅',
    responsavel: 'Em Aprovações você vê as tarefas enviadas, pode abrir a foto, aprovar (as moedas entram) ou negar com um recado para a criança refazer.',
  }],
  ['todos', tem(['avis', 'recado']), {
    crianca: 'Os recados do responsável aparecem no topo das Missões. Toque em "Entendi" quando ler. 📢',
    responsavel: 'No Painel, "Enviar um aviso" manda um recado para uma criança (ou todas). Ela toca em "Entendi" e você vê que foi lido.',
  }],
];

const NAO_ENTENDI = {
  crianca: 'Hmm, não entendi bem. 🦊 Posso ajudar com: suas moedas, missões, a loja de prêmios, metas e conquistas. Toque numa pergunta abaixo, ou fale com um responsável!',
  responsavel: 'Não entendi bem. Posso ajudar com: saldos, tarefas esperando aprovação, loja, como criar tarefas, grupos e convidar o outro responsável. Toque numa pergunta abaixo.',
};

/** O modo simples: devolve a resposta para a pergunta usando só os dados da conta. */
export function respostaLocal(contexto, perguntaBruta) {
  const p = limpar(perguntaBruta);
  const papel = contexto.papel === 'crianca' ? 'crianca' : 'responsavel';
  const crianca = papel === 'crianca';
  const tarefas = contexto.tarefas;
  const dados = {
    p, contexto, crianca,
    nome: contexto.nome ? `, ${contexto.nome}` : '',
    aFazer: tarefas.filter((t) => t.status === 'pendente' || t.status === 'negada'),
    aguardando: tarefas.filter((t) => t.status === 'aguardando'),
    refazer: tarefas.filter((t) => t.status === 'negada'),
    saldo: crianca ? contexto.saldosMoedas[0]?.saldo ?? 0 : null,
  };
  const [, , resposta = NAO_ENTENDI] = ASSUNTOS.find(([para, casa]) => (para === 'todos' || para === papel) && casa(p)) ?? [];
  const texto = typeof resposta === 'object' ? resposta[papel] : resposta;
  return typeof texto === 'function' ? texto(dados) : texto;
}
