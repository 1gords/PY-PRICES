#!/usr/bin/env bash
# Traz o catálogo salvo no ramo "dados" do GitHub para public/data/catalogo.
# O que vier depois do nome vai para o tar (ex.: --exclude='*.parcial.json').
set -euo pipefail
mkdir -p public/data/catalogo
codigo=0
git ls-remote --exit-code --heads origin dados > /dev/null || codigo=$?
if [ "$codigo" -eq 2 ]; then # 2 = o ramo ainda não existe: é a primeira vez
  echo "Ainda não há catálogo salvo."
  exit 0
elif [ "$codigo" -ne 0 ]; then # falha de rede: parar, para não gravar um catálogo vazio por cima do bom
  echo "Não consegui consultar o GitHub (código $codigo)." >&2
  exit "$codigo"
fi
git fetch --depth 1 origin dados
git archive FETCH_HEAD | tar -x -C public/data/catalogo "$@"
