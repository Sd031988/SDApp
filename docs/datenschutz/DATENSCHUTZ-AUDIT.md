# The SD Hub: Datenschutz- und IT-Sicherheitsprüfung

**Prüfdatum:** 19. Dezember 2026  
**Geprüfte Ausgangsversion:** `6a2a1717b1a52f7bad09252372185902c5123183` (`main`)  
**Status:** Teilprüfung und Entwicklungsstand; keine Produktions- oder Rechtsfreigabe. Die Maßnahmen in diesem Branch sind nicht mit dem Live-Stand gleichzusetzen.

## Bestand und Methode

[Bestandsverzeichnis](BESTAND.md): 1.918 versionierte Dateien; vollständige Pfadliste aller 321 HTML-Dateien, einschließlich nicht von der Startseite verlinkter Pfade. Das Verzeichnis führt Anwendungen, Server-/CI-Einstiege, Desktop- und Erweiterungsartefakte sowie statisch erkennbare Netz- und Speichersignale zusammen. Ein inventarisierter Pfad ist nicht automatisch einzeln geprüft, öffentlich erreichbar oder produktiv aktiv.

Die gezielte Quellcodeprüfung erfasste `sd-ki.js`, `gemini-modelle.js`, `sd-auth.js`, `sd-sync.js`, `datenschutz.html`, `firebase.json`, `firebase/{firestore,storage}.rules`, `feedback-server/{domain,http,service}.cjs`, `docs/feedback-aktivierung.md`, `sw.js`, `agent/pc-online/{main.cjs,package.json}` und die Studio-Erweiterung samt Brücke. Dabei wurden Speicherzugriffe, Rechts- und UI-Angaben, Konto-/Dienstwechsel, Firebase-Regeln, Löschung und einige Cache-Grenzen geprüft. Kein produktiver Schreibzugriff, keine echten Testdaten, kein Angriff. Für Quellcode außerhalb dieser Schwerpunktdateien ersetzen statische Signale keine gezielte Prüfung.

Die vorhandenen offenen PRs wurden vor der Arbeit abgefragt; keine Zusammenführung, Schließung oder Änderung dieser PRs. Der Suchsnapshot enthielt 48 offene PRs; Beispiel #243 (Kalender), #229 (Deutsch), #196 (Fotobestand) und der Feedback-Kontext #195. Einzelprüfung möglicher Überschneidungen vor dem Merge bleibt erforderlich. Der Ausgangscommit ist lokal über einen Sicherungsbranch referenziert.

## Befunde und Maßnahmen

| Priorität | Befund am Ausgangscommit | Stand in diesem Branch |
|---|---|---|
| Hoch | Bereichssynchronisierung nutzte Browserwerte ohne eine verlässliche Konto- bzw. Gasttrennung. Das belegt keinen tatsächlichen Datenabfluss. | Die 15 verwalteten Bereichsschlüssel werden nach Gast- bzw. Kontoprofil getrennt. Speicherstände mit alter Kontomarkierung bleiben unverändert und werden nicht automatisch dem nächsten Konto zugeordnet. Wechsel lädt die Seite neu und verwirft wartende UI-/Sync-Aktionen. Der Zugriff auf alte, nicht sicher zuordenbare Bestände braucht noch einen geprüften Wiederherstellungsweg. |
| Hoch | Dauerhafte KI-Schlüsselspeicherung im gemeinsamen Dialog im Browser; weitere, eigenständige ältere Einstiege vorhanden. | Gemeinsamer Dialog verwendet tabgebundenen SessionStorage, blendet gespeicherte Schlüssel nicht ins Dokument ein und übernimmt LocalStorage-Schlüssel nicht automatisch. Kein Raw-Providerfehler im geänderten Pfad; Zugangsdaten per Header und keine Weiterleitungen. Legacy-Pfade in `Lebenslauf_app.html`, `assistent/index.html`, `schreibstudio/index.html` und `deutsch/lern-api.js` separat prüfen bzw. umstellen. |
| Hoch | Normale Google-Anmeldung und Drive-Berechtigung im gemeinsamen Auth-Modul gekoppelt. | Firebase-Login ohne neue Drive-Freigabe. Optionale Drive-Verbindung mit `drive.file` und Kontoabgleich, explizites Trennen und kein automatisches Wiederverbinden; Drive-Sicherung fällt nicht auf Firebase zurück. Auth-Kopien in PDF-/Schreibstudio und tatsächlicher OAuth-Ablauf separat prüfen. |
| Hoch | Firebase: Repo-Regeln beschränken Speicherpfade auf die UID. Clientseitige Kontingentberechnung und MIME-Metadaten belegen weder ein Gesamtkontingent auf dem Server noch eine Prüfung des Dateiinhalts. | Quellregeln gelesen; produktive Regeln, Download-Freigaben, Größen-/Inhaltslimits, Auth-Einstellungen, Admin-Claims und betriebliche Limits bleiben offen. Die unten aufgeführten Emulator-Ergebnisse gelten für die Repo-Regeln. |
| Mittel | Feedback: Überschneidung zwischen Freigabe und Ablaufbereinigung. | Löschen prüft Status und Frist jetzt in derselben Firestore-Transaktion. Abfragegrenze, planmäßige Löschung im tatsächlichen Betrieb, dauerhaft belastbarer Rate-Limiter und echte Admin-/Storage-Berechtigungen bleiben zu prüfen. Produktionsaktivierung bleibt aus und ist gesondert freizugeben. |
| Mittel | LocalStorage-Exklusivbehauptung und Angaben zum reinen lokalen Speichern widersprachen Codepfaden. | Deutsche zentrale Datenschutzerklärung präzisiert. Vollständiger Abgleich je Sprache, Anwendung und Ressource ausstehend; keine Konformitätszusage. |
| Hoch / offen | Alte Electron-Linie im Desktop-Build, kein vollständiger Klartext des separaten Agent-Servers oder des Kalender-Teamservers im Checkout belegt. | Kein Versionssprung ohne reproduzierbaren Paketbau. Rechte, Not-Aus, lokale Schnittstellen, Teamrollen und Berechtigungen bei „Tag erledigt“ in den betreffenden Quellprojekten prüfen. Encrypted Build-Artefakt ersetzt keinen Review. |

## Validierung und Grenzen

* Fokussierter Node-Lauf: **31/31** Tests bestanden. Enthält 9 neue Mock-/VM-Tests zu Konto, Drive und Schlüssel sowie die Regression zur Feedback-Aufbewahrung. Keine echten OAuth-Konten; keine Produktionsdaten.
* 68/68 ausgewählte bestehende Regressionstests bestanden (Startseite, Deutsch und Hub). Profilwechsel im lokalen Chromium dreimal mit synthetischer Authentifizierung geprüft (Desktop-, iPhone- und Android-Browserprofil; keine echten Mobilgeräte und kein Safari/WebKit). HTTPS-HEAD auf der Startseite lieferte HTTP/2 200; die abgefragten CSP-, HSTS-, X-Frame-, X-Content-Type-, Referrer- und Permissions-Header wurden in dieser einen Antwort nicht beobachtet. Keine Aussage über andere Routen.
* **Firebase-Emulator:** 12/12 Prüfungen für eigene Pfade, Kontoabgrenzung, Gastzugriff, Feedback-Sperre, Dateityp und Dateigröße mit synthetischen Konten bestanden. Reproduzierbar mit `tests/privacy-firebase.emulator.cjs` im lokalen Projekt `demo-sdhub-audit`. Kein Abgleich von Produktionsregeln.
* Bestandsliste ist ein Prüfregister, kein Abschlussnachweis. Tatsächliche Netzwerkdatenflüsse, Service-Worker-Upgrade, PWA/Offline und reale iOS-/Android-/Windows-Geräte fehlen als Freigabenachweis. Normale lokale Anwendungs- und Rollenprüfungen nur mit synthetischen Testdaten.
* Weitere Prüfpunkte: Abhängigkeiten und vendorte Browserbibliotheken, CSP zunächst als Report-only im isolierten Staging, HTTPS/Hosting-Header, CORS/CSRF, HTML-Sinks und Browser-/Datei-Ausführung, Datenexport und Löschung über alle Speicherorte. Prüfergebnisse sind nicht auf produktive Anbieter, Backups oder Datenbanken übertragbar.
* [Entwurfs-PR #245](https://github.com/Sd031988/SDApp/pull/245), [Commits](https://github.com/Sd031988/SDApp/pull/245/commits), [CI-Prüfungen](https://github.com/Sd031988/SDApp/pull/245/checks). Ohne bestätigte grüne CI, geprüfte Migration und Betreiberfreigabe **nicht mergen und nicht veröffentlichen**.

## Rechts- und Organisationsprüfung

Siehe [Prüfmaßstäbe und offene Betreiberaufgaben](RECHT-ORGANISATION.md) sowie [Arbeitsverzeichnis der Datenflüsse](DATENFLUESSE.md). Rechtsgrundlagen sind je Zweck zu bestätigen, nicht aus App-Namen oder Browserfreigaben abzuleiten. Verträge und produktive Provider-Einstellungen wurden nicht fingiert.

**Empfehlung:** Trennung und Wiederherstellung lokaler Altbestände zuerst mit zwei getrennten synthetischen Konten und realen Browserprofilen abnehmen. Anschließend Legacy-Module, serverseitige Regeln und offenen Rechtstext-Abgleich vor der Freigabe abschließen. Für Konten auf gemeinsam genutzten Geräten bis dahin getrennte Browserprofile verwenden.
