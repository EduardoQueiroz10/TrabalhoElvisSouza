/**
 * A raposa muda a cada nível. As imagens de cada nível são suas: salve em public/assets/img/raposas/ com o nome indicado
 * (veja o LEIAME.txt da pasta). Enquanto o arquivo não existir, aparece um espaço em branco com a descrição, para você saber o que colocar.
 * Pode editar as descrições abaixo à vontade.
 */
export const NIVEIS_RAPOSA = [
  { nivel: 1, arquivo: null, descricao: 'raposa normal' }, // usa assets/img/raposa.png
  { nivel: 2, arquivo: 'raposas/nivel-2.png', descricao: 'raposa com boné' },
  { nivel: 3, arquivo: 'raposas/nivel-3.png', descricao: 'raposa com boné e medalha de bronze' },
  { nivel: 4, arquivo: 'raposas/nivel-4.png', descricao: 'raposa com capelo e medalha de prata' },
  { nivel: 5, arquivo: 'raposas/nivel-5.png', descricao: 'raposa com coroa' },
  { nivel: 6, arquivo: 'raposas/nivel-6.png', descricao: 'raposa com coroa, medalha de ouro e brilhos' },
];

export const infoDoNivel = (n) => NIVEIS_RAPOSA[Math.min(Math.max(Number(n) || 1, 1), NIVEIS_RAPOSA.length) - 1];
