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
COLUNAS = ["link", "nome", "preco", "foto", "loja", "anterior", "mudou_em", "minimo"]
FORMATO = 2  # mudou o formato dos arquivos: aumente, e todas as categorias são relidas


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
        loja = card.select_one('a[href^="/lojas/"]')
        logo = loja.select_one("img[alt]") if loja else None
        if not loja or "__" not in a["href"]:
            continue  # produto que junta várias lojas: aqui só entra anúncio com loja e link próprios
        loja_id = loja["href"].strip("/").split("/")[-1]
        itens.append({
            "link": a["href"],
            "nome": a.get_text(" ", strip=True),
            "preco": preco,
            "foto": foto.removeprefix(FOTOS) if foto.startswith("https://") else "",
            "loja": loja_id,
            "nome_loja": (logo["alt"].strip() if logo else "") or loja_id,
        })
    if itens and not total:
        raise ValueError("a página mudou: não achei o total de produtos")
    return total, itens


def lojas_da_categoria(html):
    """As lojas do filtro da página, no formato que o site aceita (loja-a--loja-b).
    Filtrando por todas elas, o site mostra cada anúncio separado em vez de juntar por produto."""
    lojas = {loja for grupo in re.findall(r"[?&;]loja=([a-z0-9-]+)", html) for loja in grupo.split("--")}
    if not lojas:
        raise ValueError("a página mudou: não achei as lojas da categoria")
    return "--".join(sorted(lojas))


def ler_categoria(cliente, slug, parcial):
    """Lê do mais barato ao mais caro. A cada bloco, guarda o que já leu e recomeça a partir do último preço.
    Assim passa do limite de 500 páginas do site e, se o programa parar, continua de onde estava."""
    salvo = abrir(parcial)
    if salvo and ("lojas" not in salvo or datetime.now(timezone.utc) - datetime.fromisoformat(salvo["inicio"]) >= VALIDADE):
        salvo = {}  # velho demais: misturaria preços de dias diferentes
    inicio = salvo.get("inicio") or datetime.now(timezone.utc).isoformat()
    achados, esperado, minimo = salvo.get("achados", {}), salvo.get("esperado"), salvo.get("minimo", 0)
    lojas = salvo.get("lojas") or lojas_da_categoria(pedir(cliente, f"{SITE}/{slug}/", RITMO))
    while True:
        for pagina in range(1, ULTIMA_PAGINA + 1):
            total, itens = ler_pagina(pedir(cliente, f"{SITE}/{slug}/?loja={lojas}&ordem=menor-preco&precomin={minimo}&page={pagina}", RITMO))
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
        gravar(parcial, {"inicio": inicio, "lojas": lojas, "esperado": esperado, "minimo": minimo, "achados": achados})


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
    """Lê uma categoria e grava o arquivo dela. Devolve o resumo para o índice e os nomes das lojas."""
    caminho = PASTA / f"{slug}.json"
    velho = abrir(caminho)
    antigos = {linha[0]: dict(zip(velho["colunas"], linha)) for linha in velho.get("itens", [])}
    parcial = PASTA / f"{slug}.parcial.json"
    if "ofertas" in velho.get("colunas", []):  # formato 1: tira os produtos que juntavam lojas
        antigos = {link: i for link, i in antigos.items() if "__" in link}
    novos, esperado = ler_categoria(cliente, slug, parcial)
    if not novos:
        raise ValueError("nenhum produto lido; dados anteriores mantidos")
    completa = len(novos) >= esperado * 0.9
    hoje = agora.astimezone(BRASILIA).date().isoformat()
    lojas = {n["loja"]: n["nome_loja"] for n in novos.values()}
    itens = comparar(novos, antigos, hoje, completa)
    gravar(caminho, {"colunas": COLUNAS, "itens": [[i[c] for c in COLUNAS] for i in itens.values()]})
    parcial.unlink(missing_ok=True)
    erro = None if completa else f"leitura incompleta: {len(novos)} de {esperado}"
    return {"itens": len(itens), "lido_em": agora.isoformat(timespec="seconds"), "erro": erro, "formato": FORMATO}, lojas


def main():
    grupos = json.loads(CONFIG.read_text(encoding="utf-8"))
    PASTA.mkdir(parents=True, exist_ok=True)
    indice = PASTA / "indice.json"
    lidas, lojas = abrir(indice).get("categorias", {}), abrir(indice).get("lojas", {})
    agora = datetime.now(timezone.utc)
    slugs = [s for categorias in grupos.values() for s in categorias]
    fazer = [s for s in slugs if not lidas.get(s, {}).get("lido_em") or lidas[s].get("formato") != FORMATO
             or agora - datetime.fromisoformat(lidas[s]["lido_em"]) >= VALIDADE]
    trava = threading.Lock()

    def uma(slug):
        try:
            resumo, novas = atualizar(cliente, slug, datetime.now(timezone.utc))
        except Exception as erro:
            novas, resumo = {}, {**lidas.get(slug, {"itens": 0, "lido_em": None}), "erro": resumo_erro(erro)}
        with trava:
            lidas[slug] = resumo
            lojas.update(novas)
            gravar(indice, {"fotos": FOTOS, "site": SITE, "grupos": grupos, "lojas": lojas,
                            "categorias": {s: lidas[s] for s in slugs if s in lidas}})
            print(f"{datetime.now():%H:%M} {slug}: {resumo['itens']} itens {resumo['erro'] or ''} (freadas: {RITMO.freadas}, ritmo: {RITMO.intervalo:.1f}s)", flush=True)

    cabecalho = {"User-Agent": "Mozilla/5.0 (compatible; ParaguayPriceTracker/1.0)"}
    with httpx.Client(headers=cabecalho, timeout=40, follow_redirects=True) as cliente, ThreadPoolExecutor(CONEXOES) as grupo:
        list(grupo.map(uma, fazer))
    print(f"Catálogo: {sum(c['itens'] for c in lidas.values())} itens em {len(lidas)} categorias", flush=True)


if __name__ == "__main__":
    main()
