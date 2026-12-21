import { Link } from 'react-router-dom';
import { ir } from '../lib/base.js';
import { useTitulo } from '../lib/hooks.js';
import { Marca } from '../components/Publico.jsx';

export default function Privacidade() {
  useTitulo('Privacidade');
  return (
    <main className="caixa larga texto-longo">
      <Marca />
      <h2>Privacidade e dados da família</h2>
      <p className="suave">Resumo de como o TasKids trata os dados. O sistema é voltado a crianças, então guarda o mínimo necessário.</p>
    
      <h3>O que é guardado</h3>
      <ul>
        <li><strong>Do responsável:</strong> nome, e-mail e senha. A senha (e o PIN, se existir) é guardada embaralhada: nem quem administra o sistema consegue lê-la.</li>
        <li><strong>Das crianças e outros membros:</strong> nome e idade. Foto é opcional, e existe a opção de um bichinho no lugar dela.</li>
        <li><strong>Da rotina:</strong> tarefas, recompensas, moedas, pedidos de prêmio, o extrato de movimentos e as conquistas.</li>
        <li><strong>Do tempo de uso:</strong> intervalos em que o TasKids fica visível na conta da criança. Os responsáveis da família podem consultar os totais diários. O site não registra o uso de outros aplicativos.</li>
        <li><strong>Do aparelho:</strong> quando a família sincroniza pelo aplicativo Android, o TasKids recebe os totais diários do aparelho. O responsável também pode registrar manualmente o total do iPhone.</li>
        <li><strong>Da localização:</strong> durante o compartilhamento iniciado no site ou no aplicativo, o servidor recebe a última posição informada pelo aparelho e sua precisão e a mostra, em tempo real, num mapa. Os responsáveis da família veem a posição de todos que estão compartilhando; uma criança vê apenas a própria posição e a dos responsáveis que estão compartilhando, nunca a de outra criança. Para as crianças, só funciona depois que um responsável autoriza em Meu perfil, e a autorização pode ser revogada a qualquer momento (o compartilhamento das crianças termina e a posição é apagada). Os responsáveis compartilham a própria posição por decisão própria. O compartilhamento dura até uma hora e pode ser encerrado antes. As imagens do mapa são carregadas do OpenStreetMap, que recebe o endereço de internet de quem abre o mapa e a região mostrada, mas não os nomes nem a posição exata.</li>
        <li><strong>Da conversa e dos avisos:</strong> as mensagens do chat da família (ficam as últimas 500; quem escreve pode apagar as próprias e o responsável apaga qualquer uma), os avisos que o responsável envia para a criança e os avisos de moedas tiradas.</li>
        <li><strong>Foto da tarefa (opcional):</strong> se a criança enviar uma foto como prova, ela fica guardada só até o responsável aprovar ou devolver a tarefa. Depois disso é apagada.</li>
        <li><strong>No seu navegador:</strong> a sessão aberta e preferências simples, como som ligado ou desligado.</li>
      </ul>
    
      <h3>O que o TasKids não faz</h3>
      <ul>
        <li>Não mostra anúncios nem vende dados. Quando o assistente de IA é usado, a mensagem digitada e um pequeno contexto da conta (tarefas, moedas e recompensas) são enviados pelo servidor à OpenAI para gerar a resposta. A chave da API fica no servidor; a conversa com a IA não é gravada no banco do TasKids. O tratamento desses dados também depende dos termos e das configurações da conta da OpenAI.</li>
        <li>Não usa ferramentas externas de estatística para medir o tempo de uso.</li>
        <li>O chat é só da família: não aceita links, fotos nem pessoas de fora, e o responsável pode deixar as crianças só lendo. O assistente de IA é separado desse chat e não envia mensagens aos familiares.</li>
        <li>Não pede localização. A leitura em voz alta usa a voz do próprio aparelho e nada é enviado. A câmera só abre se a criança escolher tirar uma foto.</li>
      </ul>
    
      <h3>Quem vê o quê</h3>
      <p>Só as pessoas da mesma família. Cada criança vê apenas as próprias missões, moedas e prêmios. Os responsáveis veem tudo da família.</p>
    
      <h3>Assistente de IA</h3>
      <p>O assistente ajuda a entender as funções do TasKids, mas não cria tarefas, aprova missões, altera moedas nem entrega recompensas. Não digite senhas, endereço, telefone, escola, fotos ou outras informações pessoais. O envio à OpenAI só acontece depois que um responsável autoriza, em <strong>Meu perfil &gt; Autorizações da família</strong>. Sem a autorização, o assistente responde no modo simples e nada sai do servidor. A autorização pode ser revogada a qualquer momento, e cada decisão fica registrada (quem decidiu, quando e a versão do texto lido).</p>
      <p>Há também um teto diário de uso do assistente por família, para evitar abusos.</p>

      <h3>Crianças</h3>
      <p>Para criar a conta ou entrar por convite, o responsável precisa marcar que leu esta política e que é o responsável legal pelas crianças cadastradas; o sistema guarda quando isso aconteceu e qual versão do texto foi aceita. O cadastro de uma criança é feito por um responsável, que decide com consciência quais dados informar. Os dados pedidos são o mínimo para o sistema funcionar.</p>
    
      <h3>Seu controle</h3>
      <ul>
        <li>Em <strong>Família</strong>, o responsável edita, gera novo link de acesso ou remove um membro (as tarefas e moedas dele são apagadas junto).</li>
        <li>Os dois pais podem ser responsáveis da mesma família (por convite) e ver os mesmos dados do filho. Uma criança que mora em duas casas com famílias separadas tem uma conta em cada uma, e cada família só vê os dados da própria casa.</li>
        <li>A foto de perfil pode ser trocada ou removida a qualquer momento em <strong>Meu perfil</strong>.</li>
        <li>Em <strong>Meu perfil</strong>, o responsável que criou a conta pode <strong>apagar todos os dados da família</strong>, de forma definitiva.</li>
      </ul>
    
      <h3>Segurança</h3>
      <p>Senhas e links de acesso são protegidos, o login e o PIN têm limite de tentativas, e gerar um novo link invalida o anterior. Para uso real, o site deve ser publicado com HTTPS.</p>
    
      <p className="suave">Este é um projeto acadêmico (TCC). Antes de uso real por muitas famílias, vale uma revisão com um profissional de direito digital sobre a LGPD.</p>
      <p><Link to={ir('login')}>← Voltar</Link></p>
    </main>
  );
}
