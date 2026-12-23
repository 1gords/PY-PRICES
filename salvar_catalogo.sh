#!/usr/bin/env bash
# Envia public/data/catalogo para o ramo "dados" do GitHub, sempre como uma única versão.
set -euo pipefail
rm -f public/data/catalogo/*.tmp
export GIT_INDEX_FILE="$(git rev-parse --absolute-git-dir)/indice-dados"
rm -f "$GIT_INDEX_FILE"
git --work-tree=public/data/catalogo add -A .
versao=$(git commit-tree "$(git write-tree)" -m "Dados do catálogo")
rm -f "$GIT_INDEX_FILE"
git push --force origin "$versao:refs/heads/dados"
