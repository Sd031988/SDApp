"""SD Akademie: eigenes Lernprojekt. Standard: offline mit einer Test-KI.
Optional: bewusst ein bereits lokal installiertes Ollama-Modell auswählen.
Nur feste künstliche Beispieldaten, keine Datei- oder Systemwerkzeuge.
"""
import argparse
import http.client
import json
import re

FRAGE = "Was kosten 3 Testartikel zu je 2 Euro? Verwende das Preis-Werkzeug."
WERKZEUGE = [{"type": "function", "function": {
    "name": "preis", "description": "Berechnet den künstlichen Preis in Euro",
    "parameters": {"type": "object", "properties": {"menge": {
        "type": "integer", "minimum": 1, "maximum": 10}},
        "required": ["menge"], "additionalProperties": False}}}]


def preis(menge):
    """Eines unserer selbst programmierten Werkzeuge."""
    return menge * 2


def werkzeug_ausfuehren(name, argumente):
    """Das Modell schlägt nur vor; unser Programm prüft."""
    if name != "preis" or not isinstance(argumente, dict):
        return {"ok": False, "fehler": "Werkzeug nicht erlaubt"}
    menge = argumente.get("menge")
    if set(argumente) != {"menge"} or type(menge) is not int or not 1 <= menge <= 10:
        return {"ok": False, "fehler": "Ungültige Menge"}
    return {"ok": True, "euro": preis(menge)}


def test_modell(nachrichten):
    """Simuliert die Modellentscheidung, ohne eine KI zu kontaktieren."""
    if any(n["role"] == "tool" for n in nachrichten):
        return {"role": "assistant", "content": "Die Berechnung ist abgeschlossen."}
    return {"role": "assistant", "content": "", "tool_calls": [
        {"function": {"name": "preis", "arguments": {"menge": 3}}}]}


def agent(modell):
    nachrichten = [
        {"role": "system", "content": "Nutze ausschließlich das bereitgestellte Werkzeug. Das ist eine fiktive Lernaufgabe."},
        {"role": "user", "content": FRAGE},
    ]
    ergebnisse = []
    for _ in range(3):  # Keine Endlosschleife.
        antwort = modell(nachrichten)
        if not isinstance(antwort, dict) or antwort.get("role") != "assistant":
            return {"status": "ungueltige Antwort", "ergebnisse": ergebnisse}
        aufrufe = antwort.get("tool_calls", []) or []
        if not isinstance(aufrufe, list) or len(aufrufe) > 3:
            return {"status": "zu viele oder ungültige Werkzeugaufrufe", "ergebnisse": ergebnisse}
        if not aufrufe:
            # Nicht blind behaupten, dass das Modell korrekt gerechnet hat.
            ok = any(e.get("ok") for e in ergebnisse)
            return {"status": "Werkzeugergebnis vorhanden" if ok else "kein bestätigtes Ergebnis",
                    "ergebnisse": ergebnisse, "modelltext": str(antwort.get("content", ""))[:1000]}
        nachrichten.append(antwort)
        for aufruf in aufrufe:
            func = aufruf.get("function", {}) if isinstance(aufruf, dict) else {}
            if not isinstance(func, dict):
                return {"status": "ungueltiger Werkzeugaufruf", "ergebnisse": ergebnisse}
            name = func.get("name")
            ergebnis = werkzeug_ausfuehren(name, func.get("arguments"))
            ergebnisse.append(ergebnis)
            if not ergebnis["ok"]:
                # Abbruch, keine eigenmächtige Erweiterung der Berechtigung.
                return {"status": "abgelehnt", "ergebnisse": ergebnisse}
            nachrichten.append({"role": "tool", "tool_name": name,
                                "content": json.dumps(ergebnis, ensure_ascii=False)})
    return {"status": "Schrittlimit erreicht", "ergebnisse": ergebnisse}


def ollama_json(pfad, payload=None):
    """Nur direkte Verbindung zu 127.0.0.1; keine Proxys oder Weiterleitungen."""
    conn = http.client.HTTPConnection("127.0.0.1", 11434, timeout=60)
    try:
        conn.request("GET" if payload is None else "POST", pfad,
                     None if payload is None else json.dumps(payload).encode(),
                     {"Content-Type": "application/json"})
        res = conn.getresponse()
        if res.status != 200:
            raise RuntimeError(f"Lokaler Ollama-Aufruf: HTTP {res.status}")
        raw = res.read(1_000_001)
        if len(raw) > 1_000_000:
            raise RuntimeError("Modellantwort zu groß")
        return json.loads(raw)
    finally:
        conn.close()


def lokales_modell(name):
    # Der Lernende wählt ausdrücklich ein vorhandenes lokales Modell.
    if not re.fullmatch(r"[a-zA-Z0-9_-][a-zA-Z0-9._-]*(?:/[a-zA-Z0-9_-][a-zA-Z0-9._-]*)*(?::[a-zA-Z0-9._-]+)?", name) or "cloud" in name.lower():
        raise ValueError("Nur ausdrücklich lokale, bereits installierte Modellnamen verwenden")
    modelle = ollama_json("/api/tags").get("models", [])
    if not any(m.get("name") == name and m.get("size", 0) > 0 and not m.get("remote_host") and not m.get("remote_model")
               for m in modelle if isinstance(m, dict)):
        raise ValueError("Dieses lokale Modell ist nicht in der Modellliste vorhanden")
    info = ollama_json("/api/show", {"model": name})
    if info.get("remote_host") or info.get("remote_model") or "tools" not in info.get("capabilities", []):
        raise ValueError("Lokales Modell mit Werkzeugunterstützung erforderlich")
    def aufruf(nachrichten):
        return ollama_json("/api/chat", {"model": name, "stream": False,
            "messages": nachrichten, "tools": WERKZEUGE,
            "options": {"temperature": 0, "num_predict": 256}})["message"]
    return aufruf


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Mini-Agent: fiktive Beispiele, keine externen Aktionen")
    parser.add_argument("--lokales-modell", help="Exakt installierter Modellname aus ollama list")
    args = parser.parse_args()
    try:
        if args.lokales_modell:
            print("Bewusst gewählter lokaler Modellmodus. Nur Testfrage. Verwende Ollama ohne Cloud-Funktionen.")
        result = agent(lokales_modell(args.lokales_modell) if args.lokales_modell else test_modell)
        print(json.dumps(result, indent=2, ensure_ascii=False))
    except (OSError, ValueError, RuntimeError, KeyError) as e:
        print("Test abgebrochen:", e)
        raise SystemExit(1)
