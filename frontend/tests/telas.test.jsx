/**
 * Testa as telas de verdade: sobe o back-end (banco em memória) e renderiza o site React contra ele.
 * Cobre o cadastro com código por e-mail, o login e todas as telas do responsável e da criança.
 */
import { spawn } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MemoryRouter } from 'react-router-dom';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, afterAll, describe, expect, it } from 'vitest';

// O back-end roda de verdade, num processo à parte e com banco em memória. Sem chave de e-mail, ele imprime
// os códigos no terminal, e é de lá que o teste "lê o e-mail".
const livre = () => new Promise((ok) => { const s = net.createServer().listen(0, () => { const { port } = s.address(); s.close(() => ok(port)); }); });
const porta = await livre();
const saidaDoBackend = [];
const backend = spawn(process.execPath, ['--no-warnings', 'src/server.js'], {
  cwd: path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'backend'),
  env: { ...process.env, PORT: String(porta), DB_PATH: ':memory:', BREVO_API_KEY: '', EMAIL_REMETENTE: '', SERVIR_SITE: '0' },
});
backend.stdout.on('data', (t) => saidaDoBackend.push(String(t)));
backend.stderr.on('data', (t) => saidaDoBackend.push(String(t)));
await new Promise((ok, falha) => {
  const espera = setInterval(() => { if (saidaDoBackend.join('').includes('API em')) { clearInterval(espera); ok(); } }, 50);
  setTimeout(() => falha(new Error(`O back-end não subiu:\n${saidaDoBackend.join('')}`)), 10_000);
});
const api = `http://127.0.0.1:${porta}/api`;
window.TASKIDS_API_URL = api;

// Só depois de definir o endereço da API é que o site pode ser carregado.
const { default: Rotas } = await import('../src/App.jsx');
const { default: Sobreposicoes } = await import('../src/components/Sobreposicoes.jsx');
const { sessao } = await import('../src/lib/base.js');

const abrir = (caminho) => render(<MemoryRouter initialEntries={[caminho]}><Sobreposicoes /><Rotas /></MemoryRouter>);
const post = async (caminho, corpo, token) => (await fetch(api + caminho, {
  method: 'POST', headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) }, body: JSON.stringify(corpo),
})).json();
const codigoPara = (email) => {
  const mensagens = [...saidaDoBackend.join('').matchAll(new RegExp(`\\[e-mail simulado\\] para ${email}[\\s\\S]*?\\n    (\\d{6})\\n`, 'g'))];
  return mensagens.at(-1)[1];
};

afterAll(() => { backend.kill(); });

describe('cadastro, login e telas', () => {
  const dono = { email: 'ana@teste.com', senha: 'senha12345' };
  let familia; // resposta do cadastro, com o token do responsável e o link de cada criança

  beforeAll(async () => {
    await post('/auth/cadastro', { aceitePrivacidade: true, responsavel: { nome: 'Ana Souza', ...dono }, membros: [{ nome: 'Lucas', idade: 9 }, { nome: 'Júlia', idade: 7 }] });
    familia = await post('/auth/cadastro/confirmar', { email: dono.email, codigo: codigoPara(dono.email) });
    const lucasId = familia.membros[0].membro.id;
    await post('/tarefas', { titulo: 'Arrumar a cama', criancaId: lucasId, pontos: 10 }, familia.token);
    await post('/recompensas', { titulo: 'Sorvete', custo: 5, criancaId: lucasId }, familia.token);
    await post('/familia/convites', { email: 'pai@teste.com' }, familia.token);
  });

  it('o cadastro só cria a conta depois do código enviado por e-mail', async () => {
    const usuario = userEvent.setup();
    abrir('/pages/cadastro');
    await usuario.type(screen.getByLabelText(/nome completo/i), 'Bia Lima');
    await usuario.type(screen.getByLabelText(/^e-mail/i), 'bia@teste.com');
    await usuario.type(screen.getByLabelText(/^senha/i), 'senha12345');
    await usuario.type(screen.getByLabelText('Nome do membro'), 'Caio');
    await usuario.type(screen.getByLabelText('Idade'), '8');
    await usuario.click(screen.getByRole('button', { name: 'Criar família' }));
    expect(sessao.token).toBeNull();
    expect(screen.queryByText('Confirme o seu e-mail')).toBeNull(); // sem marcar o aceite, o formulário nem sai
    await usuario.click(screen.getByLabelText(/política de privacidade/i));
    await usuario.click(screen.getByRole('button', { name: 'Criar família' }));

    expect(await screen.findByText('Confirme o seu e-mail')).toBeTruthy();
    expect(sessao.token).toBeNull(); // ainda sem conta
    await usuario.type(screen.getByLabelText('Código'), '000000'); // código errado
    await usuario.click(screen.getByRole('button', { name: /confirmar e criar/i }));
    expect(await screen.findByText('Código incorreto.')).toBeTruthy();

    await usuario.clear(screen.getByLabelText('Código'));
    await usuario.type(screen.getByLabelText('Código'), codigoPara('bia@teste.com'));
    await usuario.click(screen.getByRole('button', { name: /confirmar e criar/i }));
    expect(await screen.findByText('Família criada')).toBeTruthy();
    expect(screen.getByText(/Caio \(criança\)/)).toBeTruthy();
    expect(sessao.usuario.email).toBe('bia@teste.com');
  });

  it('login leva ao painel do responsável', async () => {
    const usuario = userEvent.setup();
    abrir('/pages/login');
    await usuario.type(screen.getByLabelText(/e-mail/i), dono.email);
    await usuario.type(screen.getByLabelText(/senha/i), dono.senha);
    await usuario.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Olá, Ana' })).toBeTruthy();
    expect(await screen.findByText(/Família Souza tem 3 membros/)).toBeTruthy();
  });

  it('sem sessão, uma tela interna manda para o login', async () => {
    abrir('/pages/responsavel/painel');
    expect(await screen.findByText('Entre com seu e-mail e senha.')).toBeTruthy();
  });

  it('esqueci a senha: pede o código por e-mail e troca a senha', async () => {
    const usuario = userEvent.setup();
    abrir('/pages/recuperar');
    await usuario.type(screen.getAllByLabelText(/^e-mail/i)[0], dono.email);
    await usuario.click(screen.getByRole('button', { name: 'Enviar código' }));
    expect(await screen.findByText('Digite o código e a senha nova')).toBeTruthy();
    await usuario.type(screen.getByLabelText('Código'), codigoPara(dono.email));
    await usuario.type(screen.getByLabelText('Senha nova'), 'senhaNova123');
    await usuario.type(screen.getByLabelText('Repita a senha nova'), 'senhaNova123');
    await usuario.click(screen.getByRole('button', { name: 'Trocar a senha' }));
    expect(await screen.findByText('Senha trocada')).toBeTruthy();
    dono.senha = 'senhaNova123';
  });

  const telasDoResponsavel = [
    ['/pages/responsavel/painel', 'Olá, Ana'], ['/pages/responsavel/tarefas', 'Tarefas'], ['/pages/responsavel/aprovacao', 'Aprovações'],
    ['/pages/responsavel/recompensas', 'Recompensas'], ['/pages/responsavel/familia', 'Família'], ['/pages/conversa', 'Conversa da família 💬'], ['/pages/perfil', 'Meu perfil'],
  ];
  it.each(telasDoResponsavel)('responsável abre %s', async (caminho, titulo) => {
    const login = await post('/auth/login', { email: dono.email, senha: dono.senha });
    sessao.salvar(login);
    abrir(caminho);
    expect(await screen.findByRole('heading', { level: 1, name: titulo })).toBeTruthy();
    await new Promise((ok) => setTimeout(ok, 300)); // deixa as listas carregarem
    expect(screen.queryByRole('alert')).toBeNull(); // nenhum erro apareceu
  });

  it('responsável cria tarefa e convida o outro pai', async () => {
    const usuario = userEvent.setup();
    sessao.salvar(await post('/auth/login', { email: dono.email, senha: dono.senha }));
    abrir('/pages/responsavel/tarefas');
    await screen.findByRole('heading', { level: 1, name: 'Tarefas' });
    const paraQuem = () => screen.getAllByLabelText('Para quem')[0]; // o formulário de grupo também tem um
    await waitFor(() => expect(within(paraQuem()).getAllByRole('option').length).toBeGreaterThan(1));
    await usuario.type(screen.getByLabelText('Título'), 'Escovar os dentes');
    await usuario.selectOptions(paraQuem(), 'Lucas');
    await usuario.click(screen.getByRole('button', { name: 'Adicionar tarefa' }));
    expect(await screen.findByText(/Tarefa criada para Lucas/)).toBeTruthy();
    expect(await screen.findByText(/Escovar os dentes/)).toBeTruthy();
  });

  it('família mostra os convites pendentes e o responsável convida por e-mail', async () => {
    const usuario = userEvent.setup();
    sessao.salvar(await post('/auth/login', { email: dono.email, senha: dono.senha }));
    abrir('/pages/responsavel/familia');
    expect(await screen.findByText('pai@teste.com')).toBeTruthy();
    await usuario.type(screen.getByLabelText(/e-mail de quem vai receber/i), 'mae@teste.com');
    await usuario.click(screen.getByRole('button', { name: 'Enviar convite' }));
    expect(await screen.findByText('Convite para mae@teste.com')).toBeTruthy();
    expect(screen.getByText(/\/pages\/convite\?token=/)).toBeTruthy();
  });

  it('o convite deixa o outro pai entrar na família', async () => {
    const usuario = userEvent.setup();
    const convite = await post('/familia/convites', { email: 'tio@teste.com' }, (await post('/auth/login', { email: dono.email, senha: dono.senha })).token);
    window.history.pushState({}, '', `/pages/convite?token=${new URL(convite.link).searchParams.get('token')}`);
    abrir(`/pages/convite?token=${new URL(convite.link).searchParams.get('token')}`);
    expect(await screen.findByText(/Ana Souza convidou você/)).toBeTruthy();
    await usuario.type(screen.getByLabelText(/nome completo/i), 'Tio Beto');
    await usuario.type(screen.getByLabelText(/crie uma senha/i), 'senha12345');
    await usuario.click(screen.getByLabelText(/política de privacidade/i));
    await usuario.click(screen.getByRole('button', { name: 'Entrar na família' }));
    expect(await screen.findByText('Você entrou na família')).toBeTruthy();
    expect(sessao.usuario.papel).toBe('responsavel');
  });

  const telasDaCrianca = [
    ['/pages/crianca/tarefas', 'Oi, Lucas! 👋'], ['/pages/crianca/recompensas', 'Loja de prêmios 🛍️'], ['/pages/crianca/progresso', 'Minhas conquistas 🏆'],
    ['/pages/conversa', 'Conversa da família 💬'], ['/pages/perfil', 'Meu perfil'],
  ];
  it.each(telasDaCrianca)('criança abre %s', async (caminho, titulo) => {
    const link = new URL(familia.membros[0].link);
    sessao.salvar(await post('/auth/acesso', { token: link.searchParams.get('token') }));
    abrir(caminho);
    expect(await screen.findByRole('heading', { level: 1, name: titulo })).toBeTruthy();
    await new Promise((ok) => setTimeout(ok, 300));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('criança termina a missão e vê o aviso de espera', async () => {
    const usuario = userEvent.setup();
    sessao.salvar(await post('/auth/acesso', { token: new URL(familia.membros[0].link).searchParams.get('token') }));
    abrir('/pages/crianca/tarefas');
    await usuario.click((await screen.findAllByRole('button', { name: /Terminei/ }))[0]);
    expect(await screen.findByText(/O responsável vai conferir/)).toBeTruthy();
  });

  it('responsável aprova e a criança ganha moedas', async () => {
    const usuario = userEvent.setup();
    sessao.salvar(await post('/auth/login', { email: dono.email, senha: dono.senha }));
    abrir('/pages/responsavel/aprovacao');
    await usuario.click(await screen.findByRole('button', { name: /Aprovar \+10/ }));
    expect(await screen.findByText(/Lucas ganhou 10 moedas/)).toBeTruthy();
  });

  it('a Raposinha responde com as moedas da criança (modo simples, sem chave de IA)', async () => {
    const usuario = userEvent.setup();
    sessao.salvar(await post('/auth/acesso', { token: new URL(familia.membros[0].link).searchParams.get('token') }));
    abrir('/pages/crianca/tarefas');
    await usuario.click(await screen.findByRole('button', { name: /Ajuda IA/ }));
    await usuario.type(screen.getByLabelText('Sua mensagem'), 'Quantas moedas eu tenho?');
    await usuario.click(screen.getByRole('button', { name: 'Enviar' }));
    expect(await screen.findByText(/Você tem 10 moedas/)).toBeTruthy(); // as moedas da missão aprovada antes
    expect(await screen.findByText(/modo simples/)).toBeTruthy();
  });

  it('a Raposinha oferece perguntas prontas e responde ao toque', async () => {
    const usuario = userEvent.setup();
    sessao.salvar(await post('/auth/acesso', { token: new URL(familia.membros[0].link).searchParams.get('token') }));
    abrir('/pages/crianca/tarefas');
    await usuario.click(await screen.findByRole('button', { name: /Ajuda IA/ }));
    await usuario.click(await screen.findByRole('button', { name: 'O que tem na loja?' }));
    expect(await screen.findByText(/Sorvete/)).toBeTruthy(); // a recompensa criada no começo
    expect(await screen.findByRole('group', { name: 'Perguntas sugeridas' })).toBeTruthy(); // novas sugestões depois da resposta
    await usuario.click(screen.getByRole('button', { name: 'Começar uma conversa nova' }));
    expect(screen.queryByText(/Sorvete/)).toBeNull();
  });

  it('uma criança não entra na área dos pais', async () => {
    sessao.salvar(await post('/auth/acesso', { token: new URL(familia.membros[0].link).searchParams.get('token') }));
    abrir('/pages/responsavel/painel');
    expect(await screen.findByRole('heading', { level: 1, name: 'Oi, Lucas! 👋' })).toBeTruthy();
  });
});
