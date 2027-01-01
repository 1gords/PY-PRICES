"""Testes sem internet. Uso: python test_catalogo.py"""
import json
import tempfile
import unittest
from datetime import datetime, timezone
from pathlib import Path
from unittest.mock import patch

import httpx

import catalogo as c

D1, D2 = datetime(2026, 1, 10, 12, tzinfo=timezone.utc), datetime(2026, 1, 11, 12, tzinfo=timezone.utc)

LOJAS = '<a href="/x/?loja=loja-b">B</a><a href="/x/?q=1&amp;loja=loja-a">A</a>'


def card(n, preco):
    return f'''<div class="promocao-produtos-item col-sm-12"><div class="promocao-item-img"><img data-src="{c.FOTOS}a/{n}.webp"></div>
      <div class="promocao-item-nome"><a href="/p__{n}/">Produto {n}</a></div>
      <div class="promocao-item-preco-oferta">US$ {preco},00</div><a href="/lojas/loja-a/"><img alt="Loja A"></a></div>'''


class Testes(unittest.TestCase):
    def ler(self, precos, status=200, total=None):
        """Imita o site: filtra por preço mínimo, ordena e divide em páginas de 20."""
        def responder(pedido):
            q = pedido.url.params
            if "page" not in q:
                return httpx.Response(status, text=LOJAS)
            assert q["loja"] == "loja-a--loja-b"
            lista = sorted((p, n) for n, p in precos.items() if p >= int(q["precomin"]))
            i = (int(q["page"]) - 1) * 20
            return httpx.Response(status, text=f"<h1>({total or len(lista)} Resultados)</h1>" + "".join(card(n, p) for p, n in lista[i:i + 20]))
        return httpx.Client(transport=httpx.MockTransport(responder))

    def atualizar(self, precos, quando, **k):
        with patch.object(c, "RITMO", c.Ritmo(0)), patch.object(c, "PASTA", self.pasta), self.ler(precos, **k) as cliente:
            resumo, self.lojas = c.atualizar(cliente, "x", quando)
        dados = json.loads((self.pasta / "x.json").read_text(encoding="utf-8"))
        return resumo, {l[0]: dict(zip(dados["colunas"], l)) for l in dados["itens"]}

    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.pasta = Path(temp.name)

    def test_passa_do_limite_de_paginas(self):
        precos = {n: n // 3 + 1 for n in range(150)}
        with patch.object(c, "ULTIMA_PAGINA", 2):
            resumo, itens = self.atualizar(precos, D1)
        self.assertEqual((len(itens), resumo["erro"]), (150, None))
        self.assertEqual((itens["/p__5/"]["foto"], itens["/p__5/"]["loja"], self.lojas), ("a/5.webp", "loja-a", {"loja-a": "Loja A"}))

    def test_continua_de_onde_parou(self):
        precos, pedidos = {n: n + 1 for n in range(100)}, []

        def site(limite):
            normal = self.ler(precos)

            def responder(pedido):
                if "page" in pedido.url.params:
                    pedidos.append(int(pedido.url.params["precomin"]))
                return httpx.Response(403) if len(pedidos) > limite else normal.send(pedido)
            return httpx.Client(transport=httpx.MockTransport(responder))

        with patch.object(c, "BLOCO", 1), patch.object(c, "RITMO", c.Ritmo(0)), patch.object(c, "PASTA", self.pasta):
            with self.assertRaises(httpx.HTTPStatusError):
                c.atualizar(site(3), "x", D1)
            parou = pedidos[-1]
            pedidos.clear()
            resumo, _ = c.atualizar(site(99), "x", D1)
        self.assertGreater(parou, 0)
        self.assertEqual((pedidos[0], resumo["itens"], resumo["erro"]), (parou, 100, None))
        self.assertFalse((self.pasta / "x.parcial.json").exists())

    def test_pagina_sem_total_nao_apaga(self):
        self.atualizar({n: n + 1 for n in range(50)}, D1)
        cliente = httpx.Client(transport=httpx.MockTransport(lambda _: httpx.Response(200, text=LOJAS + "(50 produtos)" + card(1, 5))))
        with patch.object(c, "RITMO", c.Ritmo(0)), patch.object(c, "PASTA", self.pasta), self.assertRaises(ValueError):
            c.atualizar(cliente, "x", D2)
        self.assertEqual(len(json.loads((self.pasta / "x.json").read_text(encoding="utf-8"))["itens"]), 50)

    def test_mudanca_de_preco_e_saida(self):
        self.atualizar({1: 100, 2: 50}, D1)
        _, itens = self.atualizar({1: 80}, D2)
        self.assertEqual(list(itens), ["/p__1/"])
        self.assertEqual((itens["/p__1/"]["anterior"], itens["/p__1/"]["mudou_em"], itens["/p__1/"]["minimo"]), (100, "2026-01-11", 80))
        _, itens = self.atualizar({1: 80}, D2)
        self.assertEqual(itens["/p__1/"]["anterior"], 100)

    def test_formato_antigo_perde_os_agrupados(self):
        antigo = {"colunas": ["link", "nome", "preco", "foto", "ofertas", "loja", "anterior", "mudou_em", "minimo"],
                  "itens": [["/p_7/", "Juntava 3 lojas", 10, "", 3, "", None, None, 10], ["/p__1/", "P", 100, "", 1, "Loja A", None, None, 90],
                            ["/p__8/", "P8", 5, "", 1, "Loja A", None, None, 5]]}
        (self.pasta / "x.json").write_text(json.dumps(antigo), encoding="utf-8")
        _, itens = self.atualizar({1: 80}, D2, total=2)  # leitura incompleta: mantém o anúncio antigo, não o agrupado
        self.assertEqual(sorted(itens), ["/p__1/", "/p__8/"])
        self.assertEqual((itens["/p__1/"]["anterior"], itens["/p__1/"]["minimo"]), (100, 80))

    def test_falha_nao_apaga(self):
        self.atualizar({1: 100, 2: 50}, D1)
        resumo, itens = self.atualizar({1: 90}, D2, total=2)
        self.assertEqual((len(itens), itens["/p__1/"]["preco"]), (2, 90))
        self.assertIn("incompleta", resumo["erro"])
        for falha in ({"precos": {}}, {"precos": {1: 1}, "status": 403}):
            with self.assertRaises(Exception):
                self.atualizar(quando=D2, **falha)
        self.assertEqual(len(json.loads((self.pasta / "x.json").read_text(encoding="utf-8"))["itens"]), 2)


if __name__ == "__main__":
    unittest.main()
