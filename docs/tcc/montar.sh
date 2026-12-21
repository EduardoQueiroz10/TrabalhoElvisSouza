#!/bin/sh
# Monta o Word com tudo (precisa do Pandoc). Rode dentro de docs/tcc: sh montar.sh
cd "$(dirname "$0")" && pandoc metadados.yaml \
  01-visao-geral.md 02-requisitos.md 03-casos-de-uso.md 04-arquitetura.md 05-modelo-de-dados.md gerados/modelo-de-dados.md \
  06-fluxos.md 07-interface-da-api.md gerados/api.md 08-seguranca-e-privacidade.md 09-telas.md \
  10-testes.md gerados/testes.md 10b-testes-navegador.md 11-limitacoes-e-trabalhos-futuros.md \
  --toc --toc-depth=2 --number-sections --lua-filter=colunas.lua --resource-path=. -o documentacao-tecnica.docx
# Pede ao Word para atualizar o sumário na abertura (o Pandoc deixa o sumário como um campo vazio)
python3 - <<'PY'
import zipfile, shutil, re
src = 'documentacao-tecnica.docx'; tmp = src + '.tmp'
with zipfile.ZipFile(src) as zin, zipfile.ZipFile(tmp, 'w', zipfile.ZIP_DEFLATED) as zout:
    for item in zin.infolist():
        dados = zin.read(item.filename)
        if item.filename == 'word/settings.xml' and b'updateFields' not in dados:
            dados = re.sub(r'(<w:settings[^>]*>)', r'\1<w:updateFields w:val="true"/>', dados.decode('utf8'), count=1).encode('utf8')
        zout.writestr(item, dados)
shutil.move(tmp, src)
PY
