# SD Lotze – lokale KI ohne Cloud-Zwang (Integrationsentwurf)

## Bereits vorbereitet

- `agent/local-ki.js` stellt eine browserlokale Planungsfunktion über das vorhandene `sd-ki.js` bereit. Keine API-Schlüssel, kein automatischer Anbieterwechsel. Der vorhandene Download-Dialog bleibt maßgeblich; ein erster Modelldownload kann Internet erfordern.
- `browserStatus()` prüft WebGPU und verwendet den vorhandenen Modellkatalog samt Geräteempfehlung und Absturz-Sperren. Die Angaben sind Schätzungen, keine Garantie über freien GPU-Speicher.
- `pcStatus()` prüft auf ausdrücklichen Nutzerklick nur die vorhandene lokale Agent-Verbindung (ping). Das beweist weder, dass Ollama läuft, noch welche Modelle installiert sind. Für lokale PC-Aufträge ist bis zur vollständigen Integration die bereits installierte native Agent-Oberfläche zuständig.
- `plan(task, {onToken})` erzeugt nur einen Plan als Text; keine Werkzeugausführung. Rückgabe: `{provider, text, executed:false}`. Text als Text rendern, niemals als ausführbaren Code interpretieren.

## Integration in die geschützte App (offen)

1. Autorisierter Admin entschlüsselt Web- und PC-Paket ausschließlich lokal mit `tools/agent_zugang.cjs entschluesseln <privater Ordner>`. ADMIN_CODE nur als lokale Umgebungsvariable, niemals im Chat, GitHub, Logs oder Quellcode. Bestehende verschlüsselte Releases sichern.
2. Tatsächlichen Agenten-Code prüfen. Bestehende Anbieter- und Werkzeuglogik erhalten. Lokale Auswahl als eigener Anbieter, Cloud weiterhin freiwillig; keine Cloud-Schlüsselpflicht im lokalen Modus. UI für lokale Geräteprüfung, Modellwahl und Downloadzustand auf Basis des vorhandenen Katalogs; keine globale Einstellung ohne Nutzeraktion ändern. Die neue Planungsfunktion zunächst nur als Planung verwenden; keine vollständige Werkzeugfähigkeit versprechen.
3. Native PC-Anwendung: vorhandene Ollama-Erkennung und Modellliste prüfen; nur installierte lokale Modelle ohne Cloud-Zwang anbieten. Hardware-Empfehlungen auf tatsächliche verfügbare Ressourcen stützen, nicht automatisch Modelle installieren. Fehlende WebGPU, nicht laufender PC-Agent und fehlende lokale Modelle getrennt anzeigen.
4. Werkzeugausführung nur durch vorhandene Freigabe- und Validierungslogik. Keine neuen direkten Web-Zugriffe auf /__tool, keine Öffnung von Ollama ins LAN, kein OLLAMA_ORIGINS=*, kein Ausführen von Modelltext. Über /__vom_hub weiterhin nur vorhandene erlaubte Aktionen, hier ausschließlich ping. Modellvorschläge sind keine Berechtigungen.
5. Tests: `node --test tests/lotze-local-provider.test.cjs`; danach im echten entschlüsselten Agenten Windows/Edge und iPhone/Safari prüfen: lokaler Modus ohne Cloud-Key, Modelldownload nach Zustimmung, mehrere Nachrichten, Wiederherstellung nach Modellverlust, ungültige Werkzeugaufrufe und Abbruch, keine heimliche Cloud-Anfrage; native PC-Version mit installiertem und fehlendem Ollama, lokalen Modellen, verweigerter Freigabe, Updater und bestehendem GLM-Modus.
6. Erst nach echten Tests und Freigabe neues Web- und aktualisiertes PC-Paket zusammen mit dem bestehenden Verfahren verschlüsseln, committen und veröffentlichen. Siehe [PC-UPDATE.md](PC-UPDATE.md). Keine entschlüsselten Dateien ins Repo.

Diese Grundlage ist bewusst nicht in die verschlüsselte Agent-Oberfläche eingebunden. Die Original-Quelldateien und die native Testumgebung fehlen. Keine produktive Änderung oder Umgehung des Zugangsschutzes.

## Ergänzung: Einrichtung auf Windows (Entwurf)

- `prepare()` startet den vorhandenen Browser-Download-Dialog und Modellstart auf Nutzerklick. Die Geräteprüfung allein lädt nichts.
- `native-local-setup.py` bietet der nativen Windows-Oberfläche `inspect()` und `setup(approved, expected_model, progress)`. Ermittelt werden Gesamtspeicher, verfügbarer RAM, freier Speicherplatz, GPU-Namen, Ollama-CLI und erreichbare unterstützte Modell-Tags. GPU-Beschleunigung und verfügbarer VRAM sind nicht verifiziert. Modell-Empfehlungen sind konservative Richtwerte (Qwen3.5 0.8B/2B/4B/9B), kein Leistungstest.
- Installation nur nach lokaler Nutzerbestätigung des konkreten Modells über Windows-Paketmanager (`Ollama.Ollama`, Quelle winget); Modell per festem `ollama pull`-Argument. Keine Shell, kein Modelltext als Befehl, keine Web-Freigabe. Bereits vorhandene unterstützte Modelle werden wiederverwendet. Bei fehlendem Paketmanager, nicht laufender lokaler Ollama-Anwendung oder geänderter Empfehlung stoppt der Helfer. Fortschrittsmeldungen sind Phasenmeldungen, keine Prozentanzeige. Ein echter Inferenztest bleibt Pflicht. Installation und Download benötigen Internet; der lokale Betrieb anschließend keinen Cloud-API-Key.
- UI muss diese Funktionen in einem Worker-Thread der nativen App ausführen, nur nach tatsächlichem Nutzerklick, mit Fehleranzeige und Abbruch-Konzept. Nicht als neue HTTP-Route, KI-Werkzeug oder öffentlich aufrufbare Aktion exponieren. Mac/Linux-native Installation nicht implementiert.
- Quellen für technische Planung: https://ollama.com/library/qwen3.5 , https://github.com/ollama/ollama/blob/main/docs/windows.mdx .
- Testworkflow `.github/workflows/lotze-local-setup.yml` führt simulierte Browser- und Native-Tests unter Windows und Linux aus; echte Installation/Inferenz werden dort absichtlich nicht ausgeführt.
