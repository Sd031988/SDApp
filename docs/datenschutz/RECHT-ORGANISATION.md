# Rechts- und Organisationsprüfung

Stand und Abrufdatum: **19. Dezember 2026**. Ansvar Gateway wurde für Art. 8, 35 und 44 DSGVO abgefragt; kostenlose Abfragen waren für EU-Gesetzgebung eingeschränkt. Kein Tarifwechsel; amtliche Quellen als Ersatz. Dies sind Prüfmaßstäbe und offene Betreiberentscheidungen, keine Bestätigung der Rechtskonformität.

| Thema | Prüfmaßstab / vorzulegender Nachweis |
|---|---|
| Grundsätze, Rechtsgrundlage und Information | Art. 5–7, 12–14, 25, 32 DSGVO: je Zweck Daten, Rolle, Rechtsgrundlage, Empfänger, Dauer, Sicherheit und Rechte dokumentieren. Vertrag nur bei objektiver Erforderlichkeit, berechtigtes Interesse nur nach dokumentierter Abwägung. Einwilligung freiwillig, granular, nachweisbar und leicht widerrufbar. |
| Browser-Speicher und externe Medien | § 25 TDDDG ist zusätzlich zu prüfen, auch ohne Personenbezug. LocalStorage, SessionStorage, Cookies, IndexedDB und vergleichbare Zugriffe je Zweck bewerten. Optionale Medien, Analyse und Komfort nicht laden bzw. speichern, sofern vorab eine Einwilligung erforderlich ist. Kein pauschales Banner. |
| Kinder und sensible Inhalte | Art. 8 betrifft direkt an Kinder gerichtete Online-Dienste, deren Verarbeitung auf Einwilligung beruht; in Deutschland grundsätzlich 16 Jahre, darunter Genehmigung der Sorgeberechtigten und angemessene Prüfung. Stimme und Bild sind nicht allein biometrische Identifizierung. Religion, Gesundheit und Ableitungen gesondert nach Art. 9 prüfen. Browserberechtigung allein ersetzt keine Datenschutz-Einwilligung. |
| Beschäftigte und Teamkalender | Art. 6, 88, § 26 BDSG mit EuGH C‑34/21 prüfen, § 26 nicht pauschal als alleinige Begründung ansetzen. Arbeitgeber-/Anbieterrollen, geringste erforderliche Rechte, Trennung privater Daten, freiwillige Einwilligung im Arbeitsverhältnis und ggf. Mitbestimmung gesondert klären. |
| Anbieter und Drittland | Art. 28, 44–49: Vertragspartner und Rolle, Region, Supportzugriff, Subunternehmer, Haltezeit und Nutzung für eigene Zwecke prüfen. AVV bei Auftragsverarbeitung. Transfers nur mit belegtem Mechanismus und ggf. Transferprüfung/zusätzlichen Maßnahmen. Art. 49 nicht als Dauerlösung. |
| Betroffenenrechte | Art. 12, 15–22: Identität verhältnismäßig prüfen; grundsätzlich ein Monat, Verlängerung um bis zu zwei Monate mit Mitteilung binnen eines Monats. Auskunft von Portabilität unterscheiden; Berichtigung, Löschen, Widerruf, Einschränkung, Widerspruch, Cloud-/Empfänger-/Backup-Folgen belegen. Aufbewahrungsausnahmen je Zweck klären. |
| Vorfälle | Art. 33–34: dokumentieren, intern sofort eskalieren, zuständige Behörde unverzüglich und möglichst binnen 72 Stunden nach Kenntnis informieren, sofern Risiko nicht unwahrscheinlich ist. Bei hohem Risiko Betroffene unverzüglich informieren, sofern keine Ausnahme greift. |
| DSFA und Datenschutzbeauftragter | Art. 35–37, § 38 BDSG: DSFA-Screening insbesondere für systematische Kinder-/Beschäftigtenauswertung, sensible Inhalte, Sprach-/KI-Profiling und Fernzugriff; bei voraussichtlich hohem Risiko DSFA, bei verbleibendem hohem Risiko Konsultation prüfen. DSB-Pflicht u.a. anhand Kerntätigkeit, Umfang, DSFA-Pflicht und deutscher 20-Personen-Regel prüfen. |
| EU AI Act | Funktion und Rolle je Anbieter bzw. Betreiber klären. Art. 4, 5 und 50 sowie Zeitpunkte/Übergangsvorschriften prüfen. Anhang III anhand des tatsächlichen Zwecks, etwa Auswahl durch Arbeitgeber oder Bewertung von Lernleistungen; bloßes Entwerfen eines Bewerbungstexts ist nicht dieselbe Tätigkeit. |

## Betreiberakte: Arbeitsvorlage

1. **Verzeichnis der Verarbeitungstätigkeiten und Datenflüsse:** pro App/Weg Verantwortliche, Zweck, Daten/Betroffene, Geräte-/Servergrenzen, Endpunkte, Empfänger, Drittland, Fristen, Löschtrigger, Rechtsgrundlage, TOM und Belege festhalten. [Statischer Bestand](BESTAND.md) ist die Startliste.
2. **Dienstleisterregister:** GitHub Pages; Firebase und Google Drive; OpenAI, Gemini, Anthropic; YouTube; CDN-Anbieter; Hosting und ggf. Render/Cloudflare; Hugging Face bzw. Modell-Download; für Ollama und SD Lotse lokale und externe Betriebswege trennen. Vertragspartner, Instanz, Region, konkrete Funktionen, Vertragsbelege und Transfers je tatsächlich aktivem Dienst bestätigen. Keine Freigabe echten Materials bis zur Klärung.
3. **TOM und Berechtigungsmatrix:** Servicekonten, minimale Rollen, Review, Auditprotokolle ohne Inhalte/Schlüssel, Verschlüsselung, Wiederherstellung, Wiederanlauf und Not-Aus. Nachweise, Verantwortliche und Intervalle ergänzen.
4. **Löschmatrix:** Daten bedarfsbezogen je Speicherort inkl. Wiederherstellungssicherungen und Drittdiensten löschen. Für unveröffentlichtes Feedback sind 90 Tage vorgesehen; technische Aktivierung gesondert prüfen und freigeben. Fristen für andere Zwecke beim Betreiber erheben, nicht schätzen.
5. **Verfahren:** dokumentierte Zuständigkeiten und Fristen für Betroffenenersuchen, Vorfälle, DSFA-/DSB-Entscheidung und regelmäßigen Rollenreview. Zuständigen Betreiber, Kontakt, geltende Sprachen, Aufsicht und genehmigte Rechtsgrundlagen vor Veröffentlichung bestätigen.

## Amtliche Quellen

* [DSGVO, EUR-Lex](https://eur-lex.europa.eu/legal-content/DE-EN/TXT/?uri=CELEX%3A32016R0679)
* [§ 25 TDDDG](https://www.gesetze-im-internet.de/ttdsg/__25.html), [§ 26 BDSG](https://www.gesetze-im-internet.de/bdsg_2018/__26.html), [§ 38 BDSG](https://www.gesetze-im-internet.de/bdsg_2018/__38.html)
* [EuGH, C‑34/21](https://infocuria.curia.europa.eu/tabs/redirect/juris/document/document.jsf?dir=&docid=272066&doclang=DE&mode=req&occ=first&pageIndex=0&part=1&text=)
* [EU AI Act, EUR-Lex](https://eur-lex.europa.eu/eli/reg/2024/1689), [Europäische Kommission: Transparenz nach Art. 50](https://digital-strategy.ec.europa.eu/en/faqs/transparency-obligations-under-article-50-ai-act)
* [Datenschutzkonferenz: KI und Datenschutz](https://www.datenschutzkonferenz-online.de/media/oh/20240506_DSK_Orientierungshilfe_KI_und_Datenschutz.pdf)
