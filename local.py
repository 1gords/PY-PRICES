"""Roda o tracker neste PC: mostra a tela, lê os acompanhados a cada 6 horas e o catálogo 1x por dia.

Uso: python local.py (ou dois cliques em abrir.bat)
"""
import json
import subprocess
import sys
import threading
import time
from datetime import datetime, timedelta, timezone
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

from scraper import BANCO, RAIZ

PORTA = 5010
INTERVALO = timedelta(hours=6)


class Tela(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass  # sem uma linha na janela para cada arquivo aberto


class Servidor(ThreadingHTTPServer):
    # No Windows, o padrão deixaria abrir duas cópias na mesma porta (e ler tudo em dobro).
    allow_reuse_address = False


def ultima_leitura():
    try:
        return datetime.fromisoformat(json.loads(BANCO.read_text(encoding="utf-8"))["meta"]["last_run_utc"])
    except (OSError, ValueError, KeyError):
        return datetime.min.replace(tzinfo=timezone.utc)


def ler_sempre():
    tentativa = datetime.min.replace(tzinfo=timezone.utc)
    while True:
        agora = datetime.now(timezone.utc)
        # Conta também a última tentativa, para uma falha não virar uma leitura por minuto.
        if agora - max(ultima_leitura(), tentativa) >= INTERVALO:
            tentativa = agora
            print(f"{datetime.now():%d/%m %H:%M} lendo preços...", flush=True)
            subprocess.run([sys.executable, "-u", str(RAIZ / "scraper.py")])
        time.sleep(60)


def ler_catalogo_sempre():
    while True:
        # O próprio catalogo.py pula o que já foi lido nas últimas 20 horas.
        subprocess.run([sys.executable, "-u", str(RAIZ / "catalogo.py")])
        time.sleep(3600)


if __name__ == "__main__":
    try:
        servidor = Servidor(("127.0.0.1", PORTA), partial(Tela, directory=RAIZ / "public"))
    except OSError:
        sys.exit("O tracker já está rodando (ou outro programa usa a porta 5010).")
    threading.Thread(target=ler_sempre, daemon=True).start()
    threading.Thread(target=ler_catalogo_sempre, daemon=True).start()
    print(f"Tracker ligado em http://127.0.0.1:{PORTA} — feche esta janela para desligar.", flush=True)
    servidor.serve_forever()
