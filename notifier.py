"""Avisos no Telegram e no Discord, só para produtos acompanhados.

As chaves vêm de variáveis de ambiente (GitHub Secrets) e nunca são gravadas nem mostradas:
TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID e DISCORD_WEBHOOK_URL.
"""
import os
from datetime import datetime, timedelta

import httpx

REGRAS = {"enabled": True, "price_drop": True, "target_reached": True, "cooldown_days": 7}


def montar_envios(texto):
    """Um envio pronto (nome, endereço, corpo) para cada canal que tem chave configurada."""
    token, chat, discord = (os.getenv(n) for n in ("TELEGRAM_BOT_TOKEN", "TELEGRAM_CHAT_ID", "DISCORD_WEBHOOK_URL"))
    envios = []
    if token and chat:
        envios.append(("telegram", f"https://api.telegram.org/bot{token}/sendMessage", {"chat_id": chat, "text": texto[:4096]}))
    if discord:
        envios.append(("discord", discord, {"content": texto[:2000], "allowed_mentions": {"parse": []}}))
    return envios


def alerts_config(config):
    """O que vai para o database.json: as regras e quais canais estão ligados (nunca as chaves)."""
    ligados = [nome for nome, _, _ in montar_envios("")]
    return {**REGRAS, **config.get("alerts_config", {}), "channels": {n: n in ligados for n in ("telegram", "discord")}}


def enviar(texto):
    """Devolve (se algum canal recebeu, lista de falhas)."""
    enviado, falhas = False, []
    for nome, url, corpo in montar_envios(texto):
        try:
            httpx.post(url, json=corpo, timeout=20).raise_for_status()
            enviado = True
        except httpx.HTTPError as erro:
            # Só o tipo do erro: a mensagem completa traz o endereço com a chave secreta.
            falhas.append(f"{nome}: {type(erro).__name__}")
    return enviado, falhas


def motivos(p, antes, regras, agora):
    """Devolve (frase do alvo, frase da queda). Só estes dois motivos disparam aviso."""
    menor, alvo_usd, alvo, queda = p["lowest_usd"], p["target_usd"], None, None
    # O alvo tem a própria trava: avisa uma vez e só rearma quando o preço sobe acima dele.
    if alvo_usd is None or menor is None or menor > alvo_usd:
        p["target_alerted"] = False
    elif regras["target_reached"] and not p["target_alerted"]:
        alvo = f"Chegou no seu alvo de US$ {alvo_usd:.2f}"
    # Se estava sem estoque na leitura anterior, compara com o último preço que existia.
    ultimo = (antes["lowest_usd"] or next((h["min_usd"] for h in reversed(antes["history"])), None)) if antes else None
    if regras["price_drop"] and menor is not None and ultimo and menor < ultimo:
        queda = f"Baixou de US$ {ultimo:.2f} para US$ {menor:.2f} ({(menor - ultimo) / ultimo * 100:.1f}%)"
        # Anti-spam: preço que sobe e desce não repete um aviso igual ou pior que o último.
        if p["last_alert_at"] and menor >= p["last_alert_price"]:
            if datetime.fromisoformat(agora) - datetime.fromisoformat(p["last_alert_at"]) < timedelta(days=regras["cooldown_days"]):
                queda = None
    return alvo, queda


def avisar(p, antes, regras, hoje, agora):
    """Avisa se for o caso e anota no produto o que já foi avisado. Devolve as falhas de envio."""
    if not (regras["enabled"] and p["watched"]):
        return []
    alvo, queda = motivos(p, antes, regras, agora)
    linhas = [*p["pending_alerts"], *(m for m in (alvo, queda) if m)]
    if not linhas:
        return []
    melhor = next((o for o in p["offers"] if o["in_stock"]), None)
    onde = [f"{melhor['store_name']}: US$ {melhor['price_usd']:.2f}", melhor["offer_url"]] if melhor else [p["source_url"]]
    enviado, falhas = enviar("\n".join([p["name"], *linhas, *onde]))
    if enviado:
        p["pending_alerts"] = []
        if alvo or queda:
            p["last_alert_price"], p["last_alert_at"] = p["lowest_usd"], agora
        if alvo:
            p["target_alerted"] = True
    elif falhas and queda:
        # Guarda para a próxima rodada. O alvo não precisa: ele se repete até ser enviado.
        p["pending_alerts"] = (p["pending_alerts"] + [f"(aviso atrasado de {hoje}) {queda}"])[-5:]
    return falhas
