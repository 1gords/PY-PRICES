"""Testes sem internet. Uso: python test_scraper.py"""
import copy
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import httpx

import acompanhar
import notifier
import scraper as s

D1, D2 = "2026-01-10T12:00:00+00:00", "2026-01-11T12:00:00+00:00"
CONFIG = {"categories": [], "targets": [{"category_id": "c", "search_term": "fone x", "target_usd": 90}]}


def oferta(loja, preco, anuncio=1):
    return f'''<div class="promocao-produtos-item tem-linha-de-acoes"><div class="promocao-item-img"><img data-src="https://fotos/{loja}.webp"></div>
      <div class="promocao-item-nome"><a href="/o__{loja}{anuncio}/">Fone {loja}</a></div><div class="promocao-item-preco-oferta"><strong>{preco}</strong></div>
      <a href="/lojas/{loja}/"><img alt="{loja.upper()}"></a></div>'''


def pagina(*ofertas):
    return ('<h1 class="content-title">Fone X</h1><canvas id="grafico-modelo" data-historico="'
            "[{'y': 5.0, 'x': '11/2025'}, {'y': 120.0, 'x': '12/2025'}, {'y': 110.0, 'x': '01/2026'}]\"></canvas>" + "".join(ofertas))


BUSCA = '''<h1 class="content-title">x</h1><div class="promocao-produtos-item col-sm-12">
  <div class="promocao-item-nome"><a href="/fone-x-max_2/">a</a></div></div>
  <div class="promocao-produtos-item col-sm-12"><div class="promocao-item-nome"><a href="/fone-x_1/">b</a></div></div>'''


class Testes(unittest.TestCase):
    def rodada(self, html, banco=None, agora=D1, status=200, envio=(True, [])):
        def responder(pedido):
            if "awesomeapi" in pedido.url.host:
                return httpx.Response(200, json={"USDBRL": {"ask": "5.5"}, "USDBRLT": {"ask": "5.8"}})
            if pedido.url.path == "/busca/":
                return httpx.Response(200, text=BUSCA)
            return httpx.Response(status, text=html)

        with patch.object(s, "RITMO", s.Ritmo(0)), patch.object(notifier, "enviar", return_value=envio) as self.enviar, \
                httpx.Client(transport=httpx.MockTransport(responder)) as cliente, patch("builtins.print"):
            return s.rodar(CONFIG, copy.deepcopy(banco or {}), cliente, agora)

    def test_preco(self):
        self.assertEqual(s.ler_preco("US$\xa01.225,50"), 1225.5)
        for texto in ("Sob consulta", "US$ 0,00", "", None):
            self.assertIsNone(s.ler_preco(texto))

    def test_escolhe_modelo_certo(self):
        links = ["/iphone-17-pro-max-256gb_2/", "/iphone-17-pro-256gb_1/"]
        self.assertEqual(s.escolher_resultado("iphone 17 pro 256gb", links), links[1])
        self.assertIsNone(s.escolher_resultado("galaxy", links))

    def test_primeira_leitura(self):
        p = self.rodada(pagina(oferta("a", "US$ 105,00"), oferta("a", "US$ 100,00"), oferta("b", "Sob consulta")))["products"][0]
        self.assertEqual((p["id"], p["lowest_usd"], len(p["offers"])), ("1", 100, 2))
        self.assertFalse(p["offers"][1]["in_stock"])
        self.assertEqual([h["min_usd"] for h in p["history"]], [120, 110, 100])
        self.assertTrue(p["is_all_time_low"])
        self.enviar.assert_not_called()

    def test_ignora_produto_misturado(self):
        ofertas = [oferta("a", "US$ 20,00"), oferta("a", "US$ 101,00", 2), oferta("b", "US$ 100,00"), oferta("c", "US$ 99,00")]
        p = self.rodada(pagina(*ofertas))["products"][0]
        self.assertEqual([o["price_usd"] for o in p["offers"]], [99, 100, 101])

    def test_queda_alerta_uma_vez(self):
        b1 = self.rodada(pagina(oferta("a", "US$ 100,00")))
        b2 = self.rodada(pagina(oferta("a", "US$ 80,00")), b1, D2)
        p = b2["products"][0]
        self.assertEqual((p["delta_usd"], p["delta_pct"], p["last_alert_price"]), (-20, -20, 80))
        self.enviar.assert_called_once()
        self.rodada(pagina(oferta("a", "US$ 80,00")), b2, D2)
        self.enviar.assert_not_called()

    def test_alvo_tenta_de_novo_se_envio_falhar(self):
        b = self.rodada(pagina(oferta("a", "US$ 80,00")), envio=(False, ["Discord: ConnectError"]))
        self.assertEqual(b["meta"]["status"], "partial")
        self.rodada(pagina(oferta("a", "US$ 80,00")), b, D2)
        self.enviar.assert_called_once()

    def test_alvo_avisa_mesmo_depois_de_aviso_mais_barato(self):
        b = self.rodada(pagina(oferta("a", "US$ 100,00")))
        b["products"][0].update(last_alert_price=80, last_alert_at=D1)
        b = self.rodada(pagina(oferta("a", "US$ 85,00")), b, D2)
        self.enviar.assert_called_once()
        self.assertIn("alvo", self.enviar.call_args[0][0])
        self.assertNotIn("Baixou", self.enviar.call_args[0][0])
        self.rodada(pagina(oferta("a", "US$ 85,00")), b, D2)
        self.enviar.assert_not_called()

    def test_aviso_que_falhou_vai_na_rodada_seguinte(self):
        cem, noventa_e_cinco = pagina(oferta("a", "US$ 100,00")), pagina(oferta("a", "US$ 95,00"))
        banco = self.rodada(noventa_e_cinco, self.rodada(cem), D2, envio=(False, ["discord: ConnectError"]))
        banco = self.rodada(noventa_e_cinco, banco, D2)
        self.assertIn("Baixou de US$ 100.00 para US$ 95.00", self.enviar.call_args[0][0])
        self.assertIn("/o__a1/", self.enviar.call_args[0][0])
        self.rodada(noventa_e_cinco, banco, D2)
        self.enviar.assert_not_called()

    def test_so_avisa_queda_de_item_acompanhado(self):
        antes = self.rodada(pagina(oferta("a", "US$ 100,00"), oferta("b", "US$ 120,00")))
        for depois in (pagina(oferta("a", "US$ 101,00")), pagina(oferta("a", "US$ 100,00"), oferta("c", "US$ 110,00"))):
            self.rodada(depois, antes, D2)
            self.enviar.assert_not_called()
        for extra in ({"watched": False}, {"target_usd": None}):
            with patch.dict(CONFIG, {"targets": [{**CONFIG["targets"][0], **extra}]}):
                b = self.rodada(pagina(oferta("a", "US$ 80,00")), antes, D2)
            self.assertEqual(self.enviar.called, "target_usd" in extra)
            self.assertEqual(b["products"][0]["watched"], "target_usd" in extra)
        with patch.dict(CONFIG, {"alerts_config": {"enabled": False}}):
            self.rodada(pagina(oferta("a", "US$ 80,00")), antes, D2)
        self.enviar.assert_not_called()

    def test_sobe_e_desce_nao_repete_aviso(self):
        banco = self.rodada(pagina(oferta("a", "US$ 100,00")))
        for preco, avisa in ((95, True), (99, False), (95, False), (94, True)):
            banco = self.rodada(pagina(oferta("a", f"US$ {preco},00")), banco, D2)
            self.assertEqual(self.enviar.called, avisa, preco)

    def test_canais_sem_mostrar_chaves(self):
        with patch.dict("os.environ", {"TELEGRAM_BOT_TOKEN": "SEGREDO", "TELEGRAM_CHAT_ID": "7", "DISCORD_WEBHOOK_URL": ""}):
            b = self.rodada(pagina(oferta("a", "US$ 100,00")))
            self.assertEqual(notifier.montar_envios("oi"), [("telegram", "https://api.telegram.org/botSEGREDO/sendMessage", {"chat_id": "7", "text": "oi"})])
        self.assertEqual(b["alerts_config"]["channels"], {"telegram": True, "discord": False})
        self.assertNotIn("SEGREDO", str(b))

    def test_cada_anuncio_e_uma_oferta_com_variacao(self):
        banco = self.rodada(pagina(oferta("a", "US$ 100,00"), oferta("a", "US$ 120,00", 2)))
        banco = self.rodada(pagina(oferta("a", "US$ 100,00"), oferta("a", "US$ 90,00", 2)), banco, D2)
        um, dois = banco["products"][0]["offers"]
        self.assertEqual((um["offer_url"], um["product_name"], um["delta_usd"], um["delta_pct"], um["changed_on"]), (s.SITE + "/o__a2/", "Fone a", -30, -25, "2026-01-11"))
        self.assertEqual((dois["price_usd"], dois["delta_usd"]), (100, None))

    def test_foto_com_problema_nao_derruba(self):
        lido = {"image_url": None, "offers": [{"image_url": u} for u in ("https://f/boa", "https://f/ruim", "https://f/cai", "https://[quebrado", "/static/images/sem-imagem.png")]}

        def fotos(pedido):
            if "cai" in pedido.url.path:
                raise httpx.ConnectError("x")
            return httpx.Response(200 if "boa" in pedido.url.path else 403)
        # Com cookie guardado (o site manda um), endereço incompleto dá ValueError em vez de erro do httpx.
        with httpx.Client(transport=httpx.MockTransport(fotos), cookies={"a": "1"}) as cliente:
            s.conferir_imagens(cliente, lido, None)
        self.assertEqual([i["image_status"] for i in (lido, *lido["offers"])], ["fallback", "ok", "fallback", "fallback", "fallback", "fallback"])

    def test_gravar_espera_o_windows_soltar_o_arquivo(self):
        with tempfile.TemporaryDirectory() as pasta, patch.object(s.time, "sleep"):
            caminho, original, falhas = Path(pasta) / "x.json", Path.replace, [PermissionError, PermissionError]

            def replace(self_, destino):
                if falhas:
                    raise falhas.pop()
                return original(self_, destino)
            with patch.object(Path, "replace", replace):
                s.gravar(caminho, {"a": 1})
            self.assertEqual(caminho.read_text(), '{"a":1}')

    def test_voltou_ao_estoque(self):
        a, b = oferta("a", "US$ 100,00"), oferta("b", "US$ 120,00")
        banco = self.rodada(pagina(a, b))
        banco = self.rodada(pagina(a), banco, D2)
        self.assertEqual([o["in_stock"] for o in banco["products"][0]["offers"]], [True, False])
        banco = self.rodada(pagina(a, b), banco, D2)
        self.assertTrue(banco["products"][0]["back_in_stock"])
        self.enviar.assert_not_called()
        banco = self.rodada(pagina(a, b), banco, D2)
        self.assertFalse(banco["products"][0]["back_in_stock"])
        self.enviar.assert_not_called()

    def test_dolar_reserva_do_banco_central(self):
        def site(pedido):
            return httpx.Response(429) if "awesomeapi" in pedido.url.host else httpx.Response(200, json=[{"data": "09/01/2026", "valor": "5.6635"}])
        antes = {"commercial_brl": 5, "tourism_brl": 6, "updated_at": D1}
        with httpx.Client(transport=httpx.MockTransport(site)) as cliente:
            self.assertEqual(s.ler_dolar(cliente, antes, D2), {"commercial_brl": 5.6635, "tourism_brl": 6, "updated_at": D2, "tourism_updated_at": D1})
            self.assertIsNone(s.ler_dolar(cliente, None, D2)["tourism_brl"])

    def test_anuncio_de_uma_loja(self):
        def html(estoque):
            return ('<h1>Boné</h1><a href="/lojas/">Lojas</a><a href="/lojas/loja-a/">ver</a><script type="application/ld+json">'
                    '{"@type":"Product","offers":{"priceCurrency":"USD","price":"12.5","availability":"https://schema.org/%s",'
                    '"seller":{"name":"Loja A"}}}</script>' % estoque)
        url = s.SITE + "/bone__77/"
        config = {"categories": [], "targets": [{"category_id": "c", "product_url": url}]}
        with patch.dict(CONFIG, config):
            um = self.rodada(html("InStock"))
            dois = self.rodada(html("OutOfStock"), um, D2)
        o = um["products"][0]["offers"][0]
        self.assertEqual((o["store_id"], o["store_name"], o["price_usd"], o["in_stock"]), ("loja-a", "Loja A", 12.5, True))
        self.assertEqual((dois["products"][0]["lowest_usd"], dois["products"][0]["stale"]), (None, False))

    def test_lista_vazia_de_proposito(self):
        um = self.rodada(pagina(oferta("a", "US$ 100,00")))
        with patch.dict(CONFIG, {"targets": []}):
            dois = self.rodada("", um, D2)
        self.assertEqual((dois["products"], dois["meta"]["status"]), ([], "ok"))

    def test_mudar_acompanhados(self):
        config = {"categories": [{"id": "c", "name": "C"}], "targets": [
            {"category_id": "c", "search_term": "fone x", "target_usd": 90}, {"category_id": "c", "category_url": "u", "limit": 2}]}
        produtos = [{"source_url": s.SITE + l, "search_term": t} for l, t in (("/fone-x_1/", "fone x"), ("/d_2/", "u"), ("/d_3/", "u"))]
        pedido = ("texto\n+ hd-ssd /ssd__9/\n+ hd-ssd /ssd__9/\n+ tv /fone-x_1/\n- /d_2/\n- /nao-tem_8/\n"
                  "+ tv https://outro.site/x_1/\n+ tv /a_1/ $(rm)\n")
        self.assertEqual(acompanhar.aplicar(config, produtos, {"Peças de PC": {"hd-ssd": "HD"}}, pedido), (1, 1, 0, 0))
        self.assertEqual(config["targets"], [
            {"category_id": "c", "search_term": "fone x", "target_usd": 90}, {"category_id": "c", "product_url": s.SITE + "/d_3/"},
            {"category_id": "pecas-de-pc", "product_url": s.SITE + "/ssd__9/"}])
        self.assertEqual(config["categories"][-1], {"id": "pecas-de-pc", "name": "Peças de PC", "slug": "pecas-de-pc"})

    def test_mudar_preco_alvo(self):
        config = {"categories": [], "targets": [{"category_id": "c", "search_term": "fone x", "target_usd": 90}, {"category_id": "c", "category_url": "u"}]}
        produtos = [{"source_url": s.SITE + l, "search_term": t} for l, t in (("/fone-x_1/", "fone x"), ("/d_2/", "u"), ("/d_3/", "u"))]
        self.assertEqual(acompanhar.aplicar(config, produtos, {}, "= 0 /fone-x_1/\n= 50.5 /d_3/\n= 9 /nada_9/\n= x /d_2/"), (0, 0, 2, 0))
        self.assertEqual(config["targets"], [{"category_id": "c", "search_term": "fone x"}, {"category_id": "c", "product_url": s.SITE + "/d_2/"},
                                             {"category_id": "c", "product_url": s.SITE + "/d_3/", "target_usd": 50.5}])

    def test_dia_de_brasilia(self):
        b = self.rodada(pagina(oferta("a", "US$ 100,00")), agora="2026-01-11T02:00:00+00:00")
        self.assertEqual(b["products"][0]["history"][-1]["date"], "2026-01-10")

    def test_anti_wipe(self):
        antes = self.rodada(pagina(oferta("a", "US$ 100,00")))
        for html, status in ((pagina(), 200), (pagina(oferta("a", "Sob consulta")), 200), ("", 403)):
            b = self.rodada(html, antes, D2, status)
            p = b["products"][0]
            self.assertEqual((p["lowest_usd"], p["stale"], b["meta"]["status"]), (100, True, "error"))
            self.assertEqual(p["offers"], antes["products"][0]["offers"])
            self.assertTrue(b["meta"]["errors"])

    def test_espera_quando_o_site_pede(self):
        respostas = [httpx.Response(429, headers={"Retry-After": "7"}), httpx.Response(200, text="ok")]
        ritmo = s.Ritmo(1)
        with httpx.Client(transport=httpx.MockTransport(lambda _: respostas.pop(0))) as cliente, patch.object(s.time, "sleep") as dormir:
            self.assertEqual(s.pedir(cliente, "https://x/", ritmo), "ok")
        self.assertGreater(dormir.call_args[0][0], 6)
        self.assertGreater(ritmo.intervalo, 1.2)

    def test_token_nao_vaza_no_erro(self):
        with patch.dict("os.environ", {"TELEGRAM_BOT_TOKEN": "SEGREDO", "TELEGRAM_CHAT_ID": "1", "DISCORD_WEBHOOK_URL": ""}), \
                patch.object(notifier.httpx, "post", side_effect=httpx.ConnectError("falhou em botSEGREDO")):
            enviado, falhas = notifier.enviar("oi")
        self.assertFalse(enviado)
        self.assertNotIn("SEGREDO", str(falhas))


if __name__ == "__main__":
    unittest.main()
