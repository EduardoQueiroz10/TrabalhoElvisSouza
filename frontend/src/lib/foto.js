/** Reduz a imagem escolhida para um JPEG pequeno (data URL): o servidor guarda poucos KB por foto. */
export async function reduzirImagem(arquivo, { lado = 160, quadrado = true, qualidade = 0.82, maxCaracteres = 100_000 } = {}) {
  const img = await createImageBitmap(arquivo).catch(() => { throw new Error('Não consegui ler essa imagem. Tente um arquivo JPG ou PNG.'); });
  const corte = Math.min(img.width, img.height);
  const escala = lado / Math.max(img.width, img.height);
  const [largura, altura] = quadrado ? [lado, lado] : [Math.round(img.width * escala), Math.round(img.height * escala)];
  const ctx = Object.assign(document.createElement('canvas'), { width: largura, height: altura }).getContext('2d');
  ctx.fillStyle = '#fff'; // PNG com fundo transparente não vira preto
  ctx.fillRect(0, 0, largura, altura);
  if (quadrado) ctx.drawImage(img, (img.width - corte) / 2, (img.height - corte) / 2, corte, corte, 0, 0, largura, altura);
  else ctx.drawImage(img, 0, 0, largura, altura);
  let q = qualidade;
  let saida = ctx.canvas.toDataURL('image/jpeg', q);
  while (saida.length > maxCaracteres && q > 0.3) saida = ctx.canvas.toDataURL('image/jpeg', (q -= 0.1)); // foto cheia de detalhes: comprime mais
  return saida;
}
