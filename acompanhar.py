"""Muda a lista de acompanhados com o pedido enviado pelo botão "Enviar" do site.

Cada linha do pedido (variável PEDIDO) é "+ categoria /produto_123/" ou "- /produto_123/".
"""
import json
import os
import re
import unicodedata
from urllib.parse import urlsplit

from scraper import BANCO, CONFIG, RAIZ, SITE, chave_de

LINHA = re.compile(r"^(?:\+ ([a-z0-9-]+)|-) (/[a-z0-9_.-]+_\d+/)\s*$", re.M)
LIMITE = 200  # a 3 segundos por produto, a leitura leva uns 10 minutos


def categoria_de(config, grupos, slug):
    """Usa o grupo do catálogo como categoria e cria se ainda não existir."""
    nome = next((g for g, categorias in grupos.items() if slug in categorias), "Outros")
    sem_acento = unicodedata.normalize("NFD", nome).encode("ascii", "ignore").decode().lower()
    id_ = sem_acento.replace(" ", "-")
    if not any(c["id"] == id_ for c in config["categories"]):
        config["categories"].append({"id": id_, "name": nome, "slug": id_})
    return id_


def aplicar(config, produtos, grupos, pedido):
    """Muda config["targets"] e devolve (quantos entraram, quantos saíram, quantos não couberam)."""
    entraram = sairam = sobraram = 0
    for slug, link in LINHA.findall(pedido):
        alvos = config["targets"]
        ativas = {chave_de(a) for a in alvos}
        lidos = {urlsplit(p["source_url"]).path: p for p in produtos if p["search_term"] in ativas}
        chave = lidos[link]["search_term"] if link in lidos else SITE + link
        atual = next((a for a in alvos if chave_de(a) == chave), None)
        if slug and not atual:
            if len(alvos) >= LIMITE:
                sobraram += 1
                continue
            alvos.append({"category_id": categoria_de(config, grupos, slug), "product_url": SITE + link})
            entraram += 1
        elif not slug and atual:
            # Um alvo por categoria traz vários produtos: os outros continuam, agora um a um.
            outros = [{**{k: v for k, v in atual.items() if k in ("category_id", "target_usd")}, "product_url": p["source_url"]}
                      for l, p in lidos.items() if p["search_term"] == chave and l != link]
            posicao = alvos.index(atual)
            alvos[posicao:posicao + 1] = outros
            sairam += 1
    return entraram, sairam, sobraram


def main():
    config = json.loads(CONFIG.read_text(encoding="utf-8"))
    produtos = json.loads(BANCO.read_text(encoding="utf-8"))["products"]
    grupos = json.loads((RAIZ / "config" / "catalogo.json").read_text(encoding="utf-8"))
    entraram, sairam, sobraram = aplicar(config, produtos, grupos, os.environ["PEDIDO"].replace("\r", ""))
    CONFIG.write_text(json.dumps(config, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Entraram {entraram} e saíram {sairam}. A lista tem {len(config['targets'])} itens; o site atualiza em alguns minutos."
          + (f" {sobraram} não couberam: o limite é {LIMITE}." if sobraram else ""))


if __name__ == "__main__":
    main()
