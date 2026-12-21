-- Distribui a largura das colunas das tabelas pelo tamanho do conteúdo (o padrão do Pandoc deixa todas iguais).
-- Tabelas com imagens ficam como estão.
function Table(tbl)
  local n = #tbl.colspecs
  local soma, maior, linhas, tem_imagem = {}, {}, 0, false
  for i = 1, n do soma[i] = 0; maior[i] = 0 end
  local function contar(row)
    for i, cell in ipairs(row.cells) do
      if i <= n then
        local texto = pandoc.utils.stringify(cell.contents)
        soma[i] = soma[i] + #texto
        for palavra in string.gmatch(texto, "%S+") do if #palavra > maior[i] then maior[i] = #palavra end end -- a coluna precisa caber a maior palavra
        pandoc.walk_block(pandoc.Div(cell.contents), { Image = function() tem_imagem = true end })
      end
    end
    linhas = linhas + 1
  end
  for _, row in ipairs(tbl.head.rows) do contar(row) end
  for _, corpo in ipairs(tbl.bodies) do for _, row in ipairs(corpo.body) do contar(row) end end
  if tem_imagem then return nil end
  local pesos, total = {}, 0
  for i = 1, n do
    pesos[i] = math.max(8, math.min(60, soma[i] / math.max(linhas, 1)), math.min(40, maior[i] * 1.8))
    total = total + pesos[i]
  end
  for i = 1, n do tbl.colspecs[i][2] = pesos[i] / total end
  return tbl
end
