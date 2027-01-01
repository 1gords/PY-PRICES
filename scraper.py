"""Lê preços no Compras Paraguai e grava public/data/database.json.

Uso: python scraper.py
"""
import json
import re
import threading
import time
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from statistics import median
from urllib.parse import quote_plus, urljoin

import httpx
from bs4 import BeautifulSoup

import notifier

RAIZ = Path(__file__).parent
CONFIG = RAIZ / "config" / "targets.json"
BANCO = RAIZ / "public" / "data" / "database.json"
SITE = "https://www.comprasparaguai.com.br"
API_DOLAR = "https://economia.awesomeapi.com.br/json/last/USD-BRL,USD-BRLT"
API_BANCO_CENTRAL = "https://api.bcb.gov.br/dados/serie/bcdata.sgs.1/dados/ultimos/1?formato=json"
BRASILIA = timezone(timedelta(hours=-3))
DIAS_GUARDANDO_LOJA_SUMIDA = 60
# Página de produto termina em "_123/"; anúncio de uma loja só termina em "__123/".
LINK_PRODUTO = re.compile(r"^/[^/]*[^_/]_(\d+)/$")


# ---------- Leitura das páginas ----------

class Ritmo:
    """Fila única de pedidos ao site. Se ele responder "devagar" (429), todos esperam e o ritmo cai."""

    def __init__(self, intervalo):
        self.normal = self.intervalo = intervalo  # segundos entre pedidos
        self.proximo = self.freado_ate = 0
        self.freadas = 0
        self.trava = threading.Lock()

    def esperar(self):
        with self.trava:
            agora = time.monotonic()
            vez = max(agora, self.proximo)
            self.proximo = vez + self.intervalo
            self.intervalo = max(self.normal, self.intervalo * 0.998)  # volta ao normal aos poucos
        time.sleep(vez - agora)

    def frear(self, segundos):
        with self.trava:
            agora = time.monotonic()
            if agora >= self.freado_ate:  # vários avisos juntos contam como uma freada só
                self.freadas += 1
                self.intervalo = min(self.intervalo * 1.3, 10)
            self.freado_ate = max(self.freado_ate, agora + segundos)
            self.proximo = max(self.proximo, self.freado_ate)


def pedir(cliente, url, ritmo):
    """Abre uma página no ritmo combinado. Recusa do site (403) vira erro: não contornamos bloqueio."""
    for tentativa in range(8):
        ultima = tentativa == 7
        ritmo.esperar()
        try:
            resposta = cliente.get(url)
        except httpx.TransportError:
            if ultima:
                raise
            ritmo.frear(5)
            continue
        if resposta.status_code not in (429, 503) or ultima:
            break
        pedido = resposta.headers.get("Retry-After", "")
        ritmo.frear(min(int(pedido), 300) if pedido.isdigit() else 10 * (tentativa + 1))
    resposta.raise_for_status()
    return resposta.text


RITMO = Ritmo(3)


def abrir_no_navegador(url):
    """Plano B: abre no Chrome já instalado, para páginas montadas por JavaScript."""
    from playwright.sync_api import sync_playwright

    with sync_playwright() as p:
        navegador = p.chromium.launch(channel="chrome")
        try:
            pagina = navegador.new_page()
            pagina.goto(url, wait_until="networkidle", timeout=45000)
            return pagina.content()
        finally:
            navegador.close()


def baixar(cliente, url):
    html = pedir(cliente, url, RITMO)
    if "content-title" not in html and "<h1" not in html:
        html = abrir_no_navegador(url)
    return BeautifulSoup(html, "html.parser")


def ler_preco(texto):
    """'US$ 1.225,00' -> 1225.0. Sem preço ('Sob consulta', 'Indisponível') -> None."""
    achado = re.search(r"US\$\s*([\d.]+(?:,\d+)?)", texto or "")
    if not achado:
        return None
    valor = float(achado[1].replace(".", "").replace(",", "."))
    return valor if valor > 0 else None


def palavras(texto):
    return set(re.findall(r"[a-z0-9]+", texto.lower()))


def escolher_resultado(termo, links):
    """O 1º resultado pode ser outro modelo ('17 pro' traz '17 pro max' antes).
    Fica o link que tem todas as palavras do termo e menos palavras sobrando."""
    pedidas = palavras(termo)
    servem = [link for link in links if pedidas <= palavras(link)]
    return min(servem, key=lambda link: len(palavras(link) - pedidas), default=None)


def links_de_produto(sopa):
    # "col-sm-12" são os resultados; os blocos sem essa classe são anúncios.
    achados = sopa.select(".promocao-produtos-item.col-sm-12 .promocao-item-nome a[href]")
    return list(dict.fromkeys(a["href"] for a in achados if LINK_PRODUTO.match(a["href"])))


def chave_de(alvo):
    """O que identifica um item da lista de acompanhados."""
    return alvo.get("product_url") or alvo.get("search_term") or alvo["category_url"]


def achar_produtos(cliente, alvo):
    if "product_url" in alvo:
        return [alvo["product_url"]]
    if "category_url" in alvo:
        links = links_de_produto(baixar(cliente, alvo["category_url"]))[: alvo.get("limit", 5)]
    else:
        busca = f"{SITE}/busca/?q={quote_plus(alvo['search_term'])}"
        escolhido = escolher_resultado(alvo["search_term"], links_de_produto(baixar(cliente, busca)))
        links = [escolhido] if escolhido else []
    if not links:
        raise ValueError("nenhum produto encontrado")
    return [urljoin(SITE, link) for link in links]


def ler_historico(sopa):
    """O site dá o menor preço de cada mês; guardamos no dia 1º daquele mês."""
    grafico = sopa.select_one("#grafico-modelo[data-historico]")
    pontos = re.findall(r"'y': ([\d.]+), 'x': '(\d{2})/(\d{4})'", grafico["data-historico"] if grafico else "")
    historico = [{"date": f"{ano}-{mes}-01", "min_usd": float(preco)} for preco, mes, ano in pontos]
    # O site às vezes registra preço de acessório no lugar do produto (celular de US$ 57).
    meio = median(h["min_usd"] for h in historico) if historico else 0
    return [h for h in historico if h["min_usd"] > meio / 2]


def ler_ofertas(sopa, agora):
    """Cada anúncio de cada loja, com o próprio nome, foto e link."""
    lidas = {}
    for item in sopa.select(".promocao-produtos-item.tem-linha-de-acoes"):
        loja = item.select_one('a[href^="/lojas/"]')
        link = item.select_one(".promocao-item-nome a[href]")
        if not loja or not link:
            continue
        loja_id = loja["href"].strip("/").split("/")[-1]
        logo = loja.select_one("img[alt]")
        foto = item.select_one(".promocao-item-img img[data-src]")
        caixa = item.select_one(".promocao-item-preco-oferta")
        texto = caixa.get_text(" ", strip=True) if caixa else ""
        preco = None if re.search(r"indispon|sob consulta|esgotad", texto, re.I) else ler_preco(texto)
        url = urljoin(SITE, link["href"])
        if url in lidas and (preco or float("inf")) >= (lidas[url]["price_usd"] or float("inf")):
            continue
        lidas[url] = {
            "store_id": loja_id,
            "store_name": (logo["alt"].strip() if logo else "") or loja_id,
            "product_name": link.get_text(" ", strip=True),
            "image_url": foto["data-src"] if foto else None,
            "price_usd": preco,
            "in_stock": preco is not None,
            "prev_in_stock": None,
            "offer_url": url,
            "last_seen_utc": agora,
        }
    # O site às vezes mistura outro produto na lista (controle de Xbox entre celulares).
    # shortcut: um preço-bug real abaixo da metade também é ignorado; comparar nomes se isso importar.
    precos = [o["price_usd"] for o in lidas.values() if o["in_stock"]]
    minimo = median(precos) / 2 if len(precos) >= 3 else 0
    return [o for o in lidas.values() if not o["in_stock"] or o["price_usd"] >= minimo]


def ler_anuncio(sopa, url, agora):
    """Anúncio de uma loja só ("__123/"): preço e estoque vêm do bloco de dados da página."""
    blocos = [json.loads(t.string or "null") for t in sopa.select('script[type="application/ld+json"]')]
    dados = next((b["offers"] for b in blocos if isinstance(b, dict) and b.get("@type") == "Product" and "offers" in b), None)
    loja = sopa.select_one('a[href^="/lojas/"]:not([href="/lojas/"])')
    if not dados or not loja or dados.get("priceCurrency") != "USD":
        raise ValueError("anúncio sem preço em dólar ou sem loja")
    loja_id = loja["href"].split("/")[2]
    imagem = sopa.select_one('meta[property="og:image"]')
    preco = float(dados.get("price") or 0) or None
    return [{
        "store_id": loja_id,
        "store_name": dados.get("seller", {}).get("name") or loja_id,
        "product_name": sopa.select_one("h1").get_text(" ", strip=True),
        "image_url": imagem["content"] if imagem else None,
        "price_usd": preco,
        "in_stock": preco is not None and str(dados.get("availability", "")).endswith("/InStock"),
        "prev_in_stock": None,
        "offer_url": url,
        "last_seen_utc": agora,
    }]


def ler_produto(sopa, url, agora):
    titulo = sopa.select_one("h1")
    if not titulo:
        raise ValueError("página sem nome de produto")
    imagem = sopa.select_one('meta[property="og:image"]')
    return {
        "id": re.search(r"_(\d+)/$", url)[1],
        "name": titulo.get_text(" ", strip=True),
        "source_url": url,
        "image_url": imagem["content"] if imagem else None,
        "history": ler_historico(sopa),
        "offers": (ler_anuncio(sopa, url, agora) if "__" in url else ler_ofertas(sopa, agora)),
    }


def conferir_imagens(cliente, lido, antes):
    """Marca image_status "ok" ou "fallback" (a tela mostra um ícone). Só testa foto nova ou que falhou antes."""
    velhas = {i["image_url"] for i in ([antes, *antes["offers"]] if antes else []) if i.get("image_status") == "ok"}
    for item in (lido, *lido["offers"]):
        url = item["image_url"]
        boa = url in velhas
        if url and not boa:
            try:
                boa = cliente.head(url, timeout=10).is_success
            except (httpx.HTTPError, httpx.InvalidURL, ValueError):
                pass  # foto com problema nunca derruba o produto
        item["image_status"] = "ok" if boa else "fallback"


# ---------- Comparação com a leitura anterior ----------

def juntar(lido, antes, hoje, agora):
    """Completa o produto lido agora com o que se sabia dele antes."""
    ofertas_antes = {o["offer_url"]: o for o in antes["offers"]} if antes else {}
    ofertas = lido["offers"]
    for o in ofertas:
        velha = ofertas_antes.pop(o["offer_url"], {})
        o["prev_in_stock"] = velha.get("in_stock")
        if o["price_usd"] is None:
            o["price_usd"] = velha.get("price_usd")  # último preço conhecido, só para mostrar
        # Variação: o preço antes da última mudança e o dia em que mudou.
        mudou = velha.get("price_usd") is not None and velha["price_usd"] != o["price_usd"]
        o["previous_price_usd"] = velha["price_usd"] if mudou else velha.get("previous_price_usd")
        o["changed_on"] = hoje if mudou else velha.get("changed_on")
        era = o["previous_price_usd"]
        o["delta_usd"] = round(o["price_usd"] - era, 2) if era else None
        o["delta_pct"] = round((o["price_usd"] - era) / era * 100, 2) if era else None
    # Anúncio que sumiu da página = sem estoque; fica guardada para saber quando voltar.
    limite = (datetime.fromisoformat(agora) - timedelta(days=DIAS_GUARDANDO_LOJA_SUMIDA)).isoformat()
    for velha in ofertas_antes.values():
        if velha["last_seen_utc"] >= limite:
            ofertas.append({**velha, "in_stock": False, "prev_in_stock": velha["in_stock"]})
    ofertas.sort(key=lambda o: (not o["in_stock"], o["price_usd"] or float("inf")))

    precos = [o["price_usd"] for o in ofertas if o["in_stock"]]
    menor = min(precos) if precos else None
    anterior = antes["lowest_usd"] if antes else None
    tem_os_dois = menor is not None and anterior is not None

    historico = [dict(h) for h in (antes["history"] if antes else lido["history"])]
    if menor is not None:
        if historico and historico[-1]["date"] == hoje:
            historico[-1]["min_usd"] = min(menor, historico[-1]["min_usd"])
        else:
            historico.append({"date": hoje, "min_usd": menor})
    todos = [h["min_usd"] for h in historico]

    return {
        **lido,
        "lowest_usd": menor,
        "previous_lowest_usd": anterior,
        "delta_usd": round(menor - anterior, 2) if tem_os_dois else None,
        "delta_pct": round((menor - anterior) / anterior * 100, 2) if tem_os_dois else None,
        "min_30d_usd": minimo_30d(historico, hoje),
        "is_all_time_low": menor is not None and menor <= min(todos) < max(todos),
        "back_in_stock": any(o["in_stock"] and o["prev_in_stock"] is False for o in ofertas),
        "stale": False,
        "history": historico,
        "offers": ofertas,
        "target_alerted": antes.get("target_alerted", False) if antes else False,
        "last_alert_price": antes.get("last_alert_price") if antes else None,
        "last_alert_at": antes.get("last_alert_at") if antes else None,
        "pending_alerts": antes.get("pending_alerts", []) if antes else [],
    }


def minimo_30d(historico, hoje):
    inicio = (date.fromisoformat(hoje) - timedelta(days=30)).isoformat()
    return min((h["min_usd"] for h in historico if h["date"] >= inicio), default=None)


def manter_antigo(antes):
    """Anti-wipe: a leitura falhou, então os dados antigos ficam, marcados como antigos."""
    return {**antes, "back_in_stock": False, "stale": True}


# ---------- Rodada completa ----------

def ler_dolar(cliente, antes, agora):
    try:
        resposta = cliente.get(API_DOLAR)
        resposta.raise_for_status()
        dados = resposta.json()
        return {
            "commercial_brl": round(float(dados["USDBRL"]["ask"]), 4),
            "tourism_brl": round(float(dados["USDBRLT"]["ask"]), 4),
            "updated_at": agora,
            "tourism_updated_at": agora,
        }
    except (httpx.HTTPError, KeyError, ValueError):
        # Reserva: Banco Central. Só tem o comercial; o turismo fica com o último valor e a data dele.
        resposta = cliente.get(API_BANCO_CENTRAL)
        resposta.raise_for_status()
        antes = antes or {}
        return {
            "commercial_brl": round(float(resposta.json()[0]["valor"]), 4),
            "tourism_brl": antes.get("tourism_brl"),
            "updated_at": agora,
            "tourism_updated_at": antes.get("tourism_updated_at") or antes.get("updated_at"),
        }


def resumo_erro(erro):
    if isinstance(erro, httpx.HTTPStatusError):
        return f"o site respondeu com erro {erro.response.status_code}"
    return f"{type(erro).__name__}: {erro}".splitlines()[0][:200]


def rodar(config, banco, cliente, agora):
    hoje = datetime.fromisoformat(agora).astimezone(BRASILIA).date().isoformat()
    antigos = {p["id"]: p for p in banco.get("products", [])}
    regras = notifier.alerts_config(config)
    produtos, erros = {}, []

    try:
        dolar = ler_dolar(cliente, banco.get("meta", {}).get("exchange_rate"), agora)
    except Exception as erro:
        dolar = banco.get("meta", {}).get("exchange_rate")
        erros.append(f"Dólar: {resumo_erro(erro)}")

    for alvo in config["targets"]:
        chave = chave_de(alvo)
        # Produto já escolhido numa rodada anterior continua o mesmo, para o histórico não misturar.
        urls = [p["source_url"] for p in antigos.values() if p["search_term"] == chave]
        try:
            urls = urls or achar_produtos(cliente, alvo)
        except Exception as erro:
            erros.append(f"{chave}: {resumo_erro(erro)}")
            continue
        for url in urls:
            id_ = re.search(r"_(\d+)/$", url)[1]
            if id_ in produtos:
                continue
            antes = antigos.get(id_)
            try:
                lido = ler_produto(baixar(cliente, url), url, agora)
                if "__" not in url and not any(o["in_stock"] for o in lido["offers"]) and antes and antes["offers"]:
                    raise ValueError("nenhuma oferta válida agora; dados anteriores mantidos")
                conferir_imagens(cliente, lido, antes)
                p = juntar(lido, antes, hoje, agora)
                p.update(watched=alvo.get("watched", True), target_usd=alvo.get("target_usd"))
                erros += [f"Alerta de {p['name']}: {f}" for f in notifier.avisar(p, antes, regras, hoje, agora)]
            except Exception as erro:
                erros.append(f"{antes['name'] if antes else url}: {resumo_erro(erro)}")
                if not antes:
                    continue
                p = manter_antigo(antes)
            p.update(category_id=alvo["category_id"], search_term=chave, watched=alvo.get("watched", True), target_usd=alvo.get("target_usd"))
            produtos[id_] = p
            print(f"{'antigo' if p['stale'] else 'ok':6} US$ {p['lowest_usd']}  {p['name']}")

    # Se nada foi lido nesta rodada, um banco vazio nunca substitui o anterior.
    lista = list(produtos.values())
    if not lista and antigos and config["targets"]:
        lista = [manter_antigo(p) for p in antigos.values()]
    leu_algo = any(not p["stale"] for p in lista)
    lojas = {o["store_id"]: o["store_name"] for p in lista for o in p["offers"]}
    return {
        "meta": {
            "last_run_utc": agora,
            "status": "error" if config["targets"] and not leu_algo else "partial" if erros else "ok",
            "errors": erros,
            "exchange_rate": dolar,
        },
        "alerts_config": regras,
        "categories": config["categories"],
        "stores": [{"id": i, "name": n} for i, n in sorted(lojas.items(), key=lambda x: x[1].lower())],
        "products": lista,
    }


def gravar(caminho, dados):
    """Grava ao lado e troca no fim: se cair no meio, o arquivo bom continua inteiro."""
    temporario = caminho.with_suffix(".tmp")
    temporario.write_text(json.dumps(dados, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    for tentativa in range(20):
        try:
            return temporario.replace(caminho)
        except PermissionError:  # o Windows não troca um arquivo que a tela está lendo; espera ela soltar
            if tentativa == 19:
                raise
            time.sleep(0.25)


def main():
    config = json.loads(CONFIG.read_text(encoding="utf-8"))
    banco = json.loads(BANCO.read_text(encoding="utf-8")) if BANCO.exists() else {}
    agora = datetime.now(timezone.utc).isoformat(timespec="seconds")
    cabecalho = {"User-Agent": "Mozilla/5.0 (compatible; ParaguayPriceTracker/1.0)"}
    with httpx.Client(headers=cabecalho, timeout=30, follow_redirects=True) as cliente:
        novo = rodar(config, banco, cliente, agora)
    gravar(BANCO, novo)
    print(f"Situação: {novo['meta']['status']} | {len(novo['products'])} produtos")
    for erro in novo["meta"]["errors"]:
        print("  erro:", erro)


if __name__ == "__main__":
    main()
