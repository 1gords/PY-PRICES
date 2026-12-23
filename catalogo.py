"""Lê categorias inteiras do Compras Paraguai e grava public/data/catalogo/.

Cada categoria vira um arquivo, salvo assim que termina. Se o programa parar no meio,
na próxima vez ele pula as categorias já lidas nas últimas 20 horas
e continua as grandes de onde pararam (arquivo .parcial.json).
Uso: python catalogo.py
"""
import json
import re
import threading
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone

import httpx
from bs4 import BeautifulSoup

from scraper import BRASILIA, RAIZ, SITE, Ritmo, gravar, ler_preco, pedir, resumo_erro

CONFIG = RAIZ / "config" / "catalogo.json"
PASTA = RAIZ / "public" / "data" / "catalogo"
VALIDADE = timedelta(hours=20)
CONEXOES = 4  # categorias lidas ao mesmo tempo
RITMO = Ritmo(1)  # 1 página por segundo, somando todas as conexões
ULTIMA_PAGINA = 500  # o site não mostra nada depois dela
BLOCO = 100  # páginas entre um salvamento e outro
FOTOS = "https://bucket-prod.us-ord-10.linodeobjects.com/site/media/fotos/"
CARD = "promocao-produtos-item col-sm-12"
# Ordem das colunas de cada produto. Lista em vez de nomes repetidos: o arquivo fica bem menor.
COLUNAS = ["link", "nome", "preco", "foto", "ofertas", "loja", "anterior", "mudou_em", "minimo"]


def ler_pagina(html):
    """Devolve (total anunciado pelo site, produtos da página)."""
    total = re.search(r"\(([\d.]+) Resultados?\)", html)
    total = int(total[1].replace(".", "")) if total else 0
    inicio, fim = html.find(CARD), html.rfind(CARD)
    if inicio < 0:
        return total, []
    # Só o miolo da página: analisar os menus junto deixaria tudo muito mais lento.
    sopa = BeautifulSoup('<div class="' + html[inicio: fim + 8000], "html.parser")
    itens = []
    for card in sopa.select(".promocao-produtos-item.col-sm-12"):
        a = card.select_one(".promocao-item-nome a[href]")
        caixa = card.select_one(".promocao-item-preco-oferta")
        preco = ler_preco(caixa.get_text(" ", strip=True)) if a and caixa else None
        if preco is None:
            continue
        foto = card.select_one(".promocao-item-img img")
        foto = (foto.get("data-src") or "") if foto else ""
        loja = card.select_one('a[href^="/lojas/"] img[alt]')
        ofertas = re.search(r"(\d+)\s+OFERTA", caixa.get_text(" "))
        itens.append({
            "link": a["href"],
            "nome": a.get_text(" ", strip=True),
            "preco": preco,
            "foto": foto.removeprefix(FOTOS) if foto.startswith("https://") else "",
            "ofertas": int(ofertas[1]) if ofertas else 1,
            "loja": loja["alt"].strip() if loja else "",
        })
    if itens and not total:
        raise ValueError("a página mudou: não achei o total de produtos")
    return total, itens


def ler_categoria(cliente, slug, parcial):
    """Lê do mais barato ao mais caro. A cada bloco, guarda o que já leu e recomeça a partir do último preço.
    Assim passa do limite de 500 páginas do site e, se o programa parar, continua de onde estava."""
    salvo = abrir(parcial)
    if salvo and datetime.now(timezone.utc) - datetime.fromisoformat(salvo["inicio"]) >= VALIDADE:
        salvo = {}  # velho demais: misturaria preços de dias diferentes
    inicio = salvo.get("inicio") or datetime.now(timezone.utc).isoformat()
    achados, esperado, minimo = salvo.get("achados", {}), salvo.get("esperado"), salvo.get("minimo", 0)
    while True:
        for pagina in range(1, ULTIMA_PAGINA + 1):
            total, itens = ler_pagina(pedir(cliente, f"{SITE}/{slug}/?ordem=menor-preco&precomin={minimo}&page={pagina}", RITMO))
            if esperado is None:
                esperado = total
            for item in itens:
                achados[item["link"]] = item
            if not itens or pagina * 20 >= total:
                return achados, esperado
            if pagina >= BLOCO and int(itens[-1]["preco"]) > minimo:
                break
        # Se 10 mil itens tiverem o mesmo preço, avança 1 dólar para não ficar preso.
        minimo = max(int(itens[-1]["preco"]), minimo + 1)
        gravar(parcial, {"inicio": inicio, "esperado": esperado, "minimo": minimo, "achados": achados})


def comparar(novos, antigos, hoje, completa):
    """Junta com a leitura anterior: preço antes da última mudança e menor já visto."""
    for link, n in novos.items():
        a = antigos.get(link)
        n["anterior"], n["mudou_em"], n["minimo"] = None, None, n["preco"]
        if a:
            n["minimo"] = min(n["preco"], a["minimo"])
            mudou = a["preco"] != n["preco"]
            n["anterior"] = a["preco"] if mudou else a["anterior"]
            n["mudou_em"] = hoje if mudou else a["mudou_em"]
    # Leitura incompleta não apaga ninguém; na completa, quem sumiu saiu do site.
    return novos if completa else {**antigos, **novos}


def abrir(caminho):
    try:
        return json.loads(caminho.read_text(encoding="utf-8"))
    except FileNotFoundError:
        return {}


def atualizar(cliente, slug, agora):
    """Lê uma categoria e grava o arquivo dela. Devolve o resumo para o índice."""
    caminho = PASTA / f"{slug}.json"
    antigos = {linha[0]: dict(zip(COLUNAS, linha)) for linha in abrir(caminho).get("itens", [])}
    parcial = PASTA / f"{slug}.parcial.json"
    novos, esperado = ler_categoria(cliente, slug, parcial)
    if not novos:
        raise ValueError("nenhum produto lido; dados anteriores mantidos")
    completa = len(novos) >= esperado * 0.9
    hoje = agora.astimezone(BRASILIA).date().isoformat()
    itens = comparar(novos, antigos, hoje, completa)
    gravar(caminho, {"colunas": COLUNAS, "itens": [[i[c] for c in COLUNAS] for i in itens.values()]})
    parcial.unlink(missing_ok=True)
    erro = None if completa else f"leitura incompleta: {len(novos)} de {esperado}"
    return {"itens": len(itens), "lido_em": agora.isoformat(timespec="seconds"), "erro": erro}


def main():
    grupos = json.loads(CONFIG.read_text(encoding="utf-8"))
    PASTA.mkdir(parents=True, exist_ok=True)
    indice = PASTA / "indice.json"
    lidas = abrir(indice).get("categorias", {})
    agora = datetime.now(timezone.utc)
    slugs = [s for categorias in grupos.values() for s in categorias]
    fazer = [s for s in slugs if not lidas.get(s, {}).get("lido_em")
             or agora - datetime.fromisoformat(lidas[s]["lido_em"]) >= VALIDADE]
    trava = threading.Lock()

    def uma(slug):
        try:
            resumo = atualizar(cliente, slug, datetime.now(timezone.utc))
        except Exception as erro:
            resumo = {**lidas.get(slug, {"itens": 0, "lido_em": None}), "erro": resumo_erro(erro)}
        with trava:
            lidas[slug] = resumo
            gravar(indice, {"fotos": FOTOS, "site": SITE, "grupos": grupos,
                            "categorias": {s: lidas[s] for s in slugs if s in lidas}})
            print(f"{datetime.now():%H:%M} {slug}: {resumo['itens']} itens {resumo['erro'] or ''} (freadas: {RITMO.freadas}, ritmo: {RITMO.intervalo:.1f}s)", flush=True)

    cabecalho = {"User-Agent": "Mozilla/5.0 (compatible; ParaguayPriceTracker/1.0)"}
    with httpx.Client(headers=cabecalho, timeout=40, follow_redirects=True) as cliente, ThreadPoolExecutor(CONEXOES) as grupo:
        list(grupo.map(uma, fazer))
    print(f"Catálogo: {sum(c['itens'] for c in lidas.values())} itens em {len(lidas)} categorias", flush=True)


if __name__ == "__main__":
    main()
