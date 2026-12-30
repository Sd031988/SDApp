# Dein erster Agent mit einem echten lokalen Modell (freiwillige Vertiefung)

Nach dem deutschen KI-Agenten-Kurs kennst du die Komponenten. Das Zusatzprojekt
`mini-agent.py` verbindet sie. Es verwendet ausschließlich eine feste künstliche Preisfrage
und keine fremden Konten, Urheberdaten, Dateien, Eingaben oder Zugangsschlüssel.

## 1. Erst ohne Modell
Lade die Python-Datei herunter. Kopiere sie in ein neues Testprojekt, zum Beispiel im
SD Code-Studio. Klicke Ausführen. Alternativ öffne eine lokale Python-Konsole im
Ordner und starte `python mini-agent.py` (auf manchen Systemen `python3`).
Du solltest als bestätigtes Werkzeugergebnis 6 Euro sehen. Das ist noch keine echte KI,
sondern eine Testfunktion, die eine Modellantwort nachstellt.

Finde die Funktion `preis`. Erkläre selbst, wie die Menge in Euro umgerechnet wird.
Ändere den Preis auf 3 Euro, teste erneut und erwarte 9 Euro. Prüfe danach, was bei einer
unerlaubten Menge oder einem unbekannten Werkzeug passiert. Der Status muss „abgelehnt“
sein. Erweitere nie die erlaubten Funktionen auf beliebige Terminalbefehle.

## 2. Optional am eigenen Computer mit lokalem Ollama
Der Browser-Durchlauf bleibt der kostenlose Testmodus. Für die echte Modellausführung
benötigst du separat eine lokale Python-Umgebung, laufendes Ollama und ein bereits
installiertes **lokales** Modell mit Tool-Calling-Unterstützung. Schalte Cloud-Funktionen
in Ollama bewusst ab und verwende ausschließlich künstliche Daten. Keine Ports ins
Netzwerk öffnen, keine API-Schlüssel erforderlich.

Mit `ollama list` siehst du die installierten Modelle. Kopiere den exakten Namen des
lokalen Modells, nicht eines Cloud-Modells. Im lokalen Terminal startest du:

```
python mini-agent.py --lokales-modell MODELLNAME
```

Ersetze MODELLNAME durch den Namen aus deiner Liste. Falls kein geeignetes Modell
vorhanden ist oder Ollama nicht antwortet, bricht das Programm verständlich ab.
Das Skript lädt nicht automatisch Modelle herunter. Die Modellantwort ist nicht
deterministisch; vergleiche jede Antwort mit dem tatsächlich ausgeführten Werkzeug.
Das Beispiel verarbeitet nur die Testfrage, die im Code steht. Nicht für echte
Kundendaten oder freie Online-Aktionen verwenden.

## 3. Dein nächster eigener Versuch
- Erweitere den Testrechner um einen zweiten erlaubten, rein lesenden Befehl für den
  künstlichen Warenbestand. Schreibe dafür den passenden Test, bevor du den Agenten änderst.
- Wie verhält sich der Agent, wenn das Modell kein Werkzeug aufruft?
- Erfindet er einen Namen? Prüfe, dass die Positivliste ihn abweist.
- Teste das Schrittlimit und bestätige, dass kein Ergebnis fälschlich als erledigt gilt.

Diese Vertiefung ist kein fertiges Produkt. Der Modellanschluss muss auf der konkreten
Hardware ausprobiert werden. Die SD Akademie kann das reale lokale Modell nicht
automatisch im Browser starten.

Offizielle Dokumentation: https://docs.ollama.com/capabilities/tool-calling und
https://docs.ollama.com/quickstart


### Lokaler Lernstand (Web-Anwendung)
Der Fortschritt wird gemeinsam mit den Agenten-Abschlussbelegen in einem lokalen Snapshot gespeichert. Die Schaltfläche „Lokale Daten löschen“ führt den expliziten Reset aus; eine einzelne Entfernung des alten Schlüssels `sdhub.personal.v1` ist **kein** vollständiger Reset der aktualisierten Anwendung. Integrationen müssen `SDAgentSpeicher.agentReset(localStorage, SDAgentSpeicher.agentKoordination(indexedDB))` verwenden; der Aufruf setzt den persönlichen Snapshot einschließlich des alten Schlüssels zurück. Die Lernoberfläche übernimmt auch die Löschung der Wiederholungskarten. Die alte Seite bitte in allen Tabs aktualisieren. Falls IndexedDB blockiert ist, werden koordinierte Schreibvorgänge absichtlich abgelehnt: ein unabhängiger Web-Locks-Fallback könnte parallel zu einer anderen IndexedDB-Transaktion laufen. In diesem Fall Einstellungen prüfen und den Lernstand gegebenenfalls als Sicherung exportieren.

Die Sicherung des persönlichen Lernstands enthält jetzt auch die geprüften XP-Abschlussbelege der Agenten-Lektionen. Ältere Sicherungen ohne Belege bleiben importierbar. Ein ungültiger neuer Snapshot wird nicht durch möglicherweise veraltete private Daten aus dem alten Schlüssel ersetzt; verwende eine gültige Sicherung oder die ausdrücklich bestätigte Löschfunktion.
