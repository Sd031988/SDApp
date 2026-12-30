/* Originallektionen des SD Hub; synthetische Beispiele, keine Netzwerkaktion. */
(function(root){
"use strict";
root.SDAkademieKurse=root.SDAkademieKurse||Object.create(null);
root.SDAkademieKurse["ki-agenten"]=[
  {
    "id": "agent-1",
    "sprache": "python",
    "title": "1. Was macht einen Agenten aus?",
    "minutes": 30,
    "ziel": "Du unterscheidest Chat, Modell und Agent und baust einen ersten regelbasierten Werkzeug-Aufruf.",
    "schritte": [
      {
        "titel": "Ein Ziel statt nur einer Antwort",
        "text": "Ein Chat beantwortet eine Frage mit Text. Ein Agent kann für ein Ziel zusätzlich Werkzeuge benutzen und Ergebnisse zurückbekommen. In dieser Lernwerkstatt spielen wir die Modellentscheidung zunächst mit Regeln nach, damit du jeden Schritt verstehen kannst.",
        "code": "ziel = \"Preis berechnen\"\nprint(ziel)",
        "erklaerung": "Das Ziel wird als Text gespeichert, noch passiert keine Aktion.",
        "tiefer": [
          "Ein Sprachmodell ist eine Komponente des Agenten, nicht der gesamte Agent."
        ]
      },
      {
        "titel": "Ein Werkzeug ist eine Funktion",
        "text": "Eine Python-Funktion erhält Werte und liefert ein Ergebnis. Das Werkzeug bleibt unter Kontrolle deines Programms. Es sollte nur die Aufgabe ausführen, für die es vorgesehen ist.",
        "code": "def preis(stueck, anzahl):\n    return stueck * anzahl\nprint(preis(3, 4))",
        "erklaerung": "Das Werkzeug liefert 12.",
        "tiefer": [
          "Der Rückgabewert lässt sich testen, ohne ein KI-Modell zu starten."
        ]
      },
      {
        "titel": "Entscheiden, dann ausführen",
        "text": "Ein Agent braucht eine Auswahl, welches Werkzeug zum Ziel passt. Eine einfache Wenn-Regel imitiert das jetzt. Ein echtes Modell kann später dieselbe Auswahl vorschlagen, aber du musst sie prüfen.",
        "code": "ziel = \"rechnen\"\nif ziel == \"rechnen\":\n    print(6 * 5)\nelse:\n    print(\"Unklar\")",
        "erklaerung": "Die Regel ruft nur den erlaubten Rechenweg auf.",
        "tiefer": [
          "Ein Modell darf ein Werkzeug vorschlagen; die eigentliche Entscheidung über Berechtigungen liegt bei deinem Programm."
        ]
      },
      {
        "titel": "Dein erster Testlauf",
        "text": "Starte das Beispiel mit dem Ausführen-Knopf. Verändere die beiden Zahlen und sage das Ergebnis vorher laut oder schreibe es auf. Vergleiche dann das Ergebnis mit deiner Vorhersage. So erkennst du, ob du die Funktion verstanden hast und nicht nur eine fertige Lösung wiederholst.",
        "code": "def preis(stueck, anzahl):\n    return stueck * anzahl\nprint(preis(4, 3))\nprint(preis(4, 5))",
        "erklaerung": "Du solltest 12 und 20 sehen.",
        "tiefer": [
          "Ein Testagent darf in dieser Lektion ausschließlich mit den künstlichen Beispielen rechnen."
        ]
      }
    ],
    "fehler": [
      {
        "titel": "Verwechslung von Ziel und Aktion",
        "text": "Das Speichern des Ziels führt noch nichts aus."
      },
      {
        "titel": "Alles dem Modell überlassen",
        "text": "Ein Werkzeug muss vom Programm geprüft und erlaubt werden."
      }
    ],
    "start": "def addiere(a, b):\n    return a + b\nziel = \"summe\"\n# Entscheide und rufe addiere mit 7 und 5 auf\n",
    "aufgabe": {
      "text": "Wenn das Ziel \"summe\" ist, rufe addiere(7, 5) auf und gib 12 aus. Sonst gib \"Unklar\" aus.",
      "muster": [
        {
          "beschreibung": "Eine Entscheidung treffen",
          "regex": "\\bif\\s+ziel"
        },
        {
          "beschreibung": "Das vorbereitete Werkzeug aufrufen",
          "regex": "print\\(addiere\\("
        }
      ],
      "tipp": "Nutze if ziel == \"summe\": und rücke print(addiere(7, 5)) vier Leerzeichen ein.",
      "loesung": "def addiere(a, b):\n    return a + b\nziel = \"summe\"\nif ziel == \"summe\":\n    print(addiere(7, 5))\nelse:\n    print(\"Unklar\")\n",
      "ausgabe": [
        "12"
      ]
    },
    "quiz": [
      {
        "frage": "Wer führt die Python-Funktion aus?",
        "antworten": [
          "Das Programm",
          "Der Bildschirm",
          "Die Datenbank"
        ],
        "richtig": 0,
        "erklaerung": "Der Code führt die freigegebene Funktion aus."
      },
      {
        "frage": "Was ist ein Werkzeug?",
        "antworten": [
          "Ein Passwort",
          "Eine klar begrenzte Funktion",
          "Nur ein Bild"
        ],
        "richtig": 1,
        "erklaerung": "Eine Funktion übernimmt eine definierte Aufgabe."
      },
      {
        "frage": "Was simuliert die Wenn-Regel?",
        "antworten": [
          "Eine GPU",
          "Die Benutzerverwaltung",
          "Eine Entscheidung des Modells"
        ],
        "richtig": 2,
        "erklaerung": "Die Regel steht hier stellvertretend für eine mögliche Modellauswahl."
      }
    ],
    "merke": [
      "Ein Agent verbindet Ziel, Entscheidung und Werkzeug.",
      "Hier üben wir die Logik noch ohne echtes Sprachmodell."
    ],
    "quellen": [
      {
        "titel": "Weiterlernen: offizielle Lernunterlagen",
        "url": "https://github.com/microsoft/ai-agents-for-beginners/blob/main/translations/de/README.md",
        "info": "Externer Anbieter, freiwillig; mögliche API-Kosten beachten."
      }
    ],
    "explanation": "Du unterscheidest Chat, Modell und Agent und baust einen ersten regelbasierten Werkzeug-Aufruf."
  },
  {
    "id": "agent-2",
    "sprache": "python",
    "title": "2. Werkzeuge und sichere Eingaben",
    "minutes": 30,
    "ziel": "Du baust eine Werkzeugliste, prüfst die Anfrage und verhinderst unbekannte oder unpassende Aufrufe.",
    "schritte": [
      {
        "titel": "Werkzeuge benennen",
        "text": "Ein Agent kann aus mehreren Funktionen wählen. Dazu erhalten die Funktionen eindeutige Namen. Ein Dictionary verbindet den Namen mit der Funktion.",
        "code": "def doppelt(n):\n    return n * 2\nwerkzeuge = {\"doppelt\": doppelt}\nprint(werkzeuge[\"doppelt\"](4))",
        "erklaerung": "Der Name doppelt verweist auf genau eine Funktion.",
        "tiefer": [
          "Der Aufruf kann später auch aus einer JSON-Antwort eines Modells stammen."
        ]
      },
      {
        "titel": "Unbekannte Anfragen ablehnen",
        "text": "Der Text einer KI ist keine vertrauenswürdige Anweisung. Prüfe, ob der Werkzeugname in der Liste steht. Nicht bekannte Werkzeuge bleiben gesperrt.",
        "code": "erlaubt = [\"preis\", \"bestand\"]\nname = \"loeschen\"\nprint(name in erlaubt)",
        "erklaerung": "False bedeutet: keine Ausführung.",
        "tiefer": [
          "Vermeide eval und beliebige Shell-Befehle, denn sie würden die Werkzeuggrenze auflösen."
        ]
      },
      {
        "titel": "Argumente kontrollieren",
        "text": "Auch bekannte Werkzeuge brauchen passende Eingaben. Prüfe die Art und den Wertebereich. Negative Mengen sind zum Beispiel in unserer Testkasse nicht sinnvoll.",
        "code": "menge = -2\nif type(menge) is int and 1 <= menge <= 100:\n    print(\"OK\")\nelse:\n    print(\"Abgelehnt\")",
        "erklaerung": "Die falsche Menge wird abgelehnt.",
        "tiefer": [
          "Eine Bereichsprüfung verhindert viele Fehler, ersetzt aber keine echte Berechtigungsprüfung."
        ]
      },
      {
        "titel": "Teste einen unerlaubten Namen",
        "text": "Probiere nacheinander einen erlaubten und einen nicht erlaubten Namen aus. Deine Anwendung soll beim nicht erlaubten Namen eine klare Ablehnung ausgeben. Das ist genauso wichtig wie der erfolgreiche Fall. Später wird auch die Berechtigung des gerade angemeldeten Benutzers geprüft. Die Ausgabe zeigt damit bereits, welche Namen dein Agent akzeptiert. Prüfe danach, ob auch die Argumente zum gewählten Werkzeug passen.",
        "code": "werkzeuge = {'preis': 2}\nfor name in ['preis', 'loeschen']:\n    print(name, name in werkzeuge)",
        "erklaerung": "Erlaubt ist nur preis.",
        "tiefer": [
          "Ein Sprachmodell kann auch durch eine manipulierte Eingabe zu einem nicht vorgesehenen Aufruf verleitet werden."
        ]
      }
    ],
    "fehler": [
      {
        "titel": "Den Namen ungeprüft verwenden",
        "text": "Ein beliebiger Name darf keinen beliebigen Programmcode starten."
      },
      {
        "titel": "Die Menge als Text akzeptieren",
        "text": "Der Text \"8\" ist nicht dasselbe wie die Ganzzahl 8."
      }
    ],
    "start": "def rabatt(n):\n    return n - 1\nwerkzeuge = {\"rabatt\": rabatt}\nname = \"rabatt\"\nwert = 8\n# Werkzeug und Wert prüfen\n",
    "aufgabe": {
      "text": "Prüfe, ob name in werkzeuge steht und wert eine ganze Zahl zwischen 1 und 100 ist. Rufe dann das Werkzeug auf und gib 7 aus, sonst \"Abgelehnt\".",
      "muster": [
        {
          "beschreibung": "Nur Namen aus der Liste erlauben",
          "regex": "name\\s+in\\s+werkzeuge"
        },
        {
          "beschreibung": "Ganzzahl prüfen",
          "regex": "type\\(wert\\)\\s+is\\s+int"
        },
        {
          "beschreibung": "Das Werkzeug über die Liste nutzen",
          "regex": "werkzeuge\\[name\\]\\(wert\\)"
        }
      ],
      "tipp": "Kombiniere die drei Bedingungen mit and. Greife danach mit werkzeuge[name](wert) auf die Funktion zu.",
      "loesung": "def rabatt(n):\n    return n - 1\nwerkzeuge = {\"rabatt\": rabatt}\nname = \"rabatt\"\nwert = 8\nif name in werkzeuge and type(wert) is int and 1 <= wert <= 100:\n    print(werkzeuge[name](wert))\nelse:\n    print(\"Abgelehnt\")\n",
      "ausgabe": [
        "7"
      ]
    },
    "quiz": [
      {
        "frage": "Was geschieht mit unbekannten Werkzeugen?",
        "antworten": [
          "Automatisch installieren",
          "Ablehnen",
          "Trotzdem ausführen"
        ],
        "richtig": 1,
        "erklaerung": "Unbekannte Namen sind nicht Teil des erlaubten Umfangs."
      },
      {
        "frage": "Warum prüfst du den Wert?",
        "antworten": [
          "Um Bilder zu laden",
          "Damit die Schrift schön aussieht",
          "Damit ungültige Mengen keinen Aufruf auslösen"
        ],
        "richtig": 2,
        "erklaerung": "Argumente müssen dem erwarteten Format entsprechen."
      },
      {
        "frage": "Was ersetzt eval bei der Werkzeugauswahl?",
        "antworten": [
          "Ein Dictionary mit erlaubten Funktionen",
          "Eine zufällige Zahl",
          "Ein offener Terminalzugang"
        ],
        "richtig": 0,
        "erklaerung": "Das Dictionary begrenzt die Auswahl."
      }
    ],
    "merke": [
      "Eine Positivliste ist eine Liste der erlaubten Werkzeuge.",
      "Werkzeugname und Argumente werden getrennt geprüft."
    ],
    "quellen": [
      {
        "titel": "Weiterlernen: offizielle Lernunterlagen",
        "url": "https://github.com/microsoft/ai-agents-for-beginners/blob/main/translations/de/README.md",
        "info": "Externer Anbieter, freiwillig; mögliche API-Kosten beachten."
      }
    ],
    "explanation": "Du baust eine Werkzeugliste, prüfst die Anfrage und verhinderst unbekannte oder unpassende Aufrufe."
  },
  {
    "id": "agent-3",
    "sprache": "python",
    "title": "3. Die Agentenschleife",
    "minutes": 30,
    "ziel": "Du wiederholst Entscheidung, Aktion und Beobachtung und baust einen klaren Abbruch statt einer Endlosschleife.",
    "schritte": [
      {
        "titel": "Beobachtungen zurückgeben",
        "text": "Nach einem Werkzeugaufruf entsteht ein Ergebnis. Diese Beobachtung hilft bei der nächsten Entscheidung. Wir speichern hier künstliche Ergebnisse, damit du den Ablauf sehen kannst.",
        "code": "beobachtungen = []\nbeobachtungen.append(\"Bestand: 4\")\nprint(beobachtungen)",
        "erklaerung": "Die Liste enthält die Rückmeldung.",
        "tiefer": [
          "Ein Modell bekommt in einer echten Integration eine strukturierte Werkzeugantwort zurück."
        ]
      },
      {
        "titel": "Maximale Schritte",
        "text": "Ein Agent könnte versehentlich immer dieselbe Aktion wählen. Deshalb erhält er ein festes Limit. Wir verwenden range, damit die Zahl der Schritte begrenzt bleibt.",
        "code": "for schritt in range(3):\n    print(schritt + 1)",
        "erklaerung": "Der Ablauf endet nach drei Wiederholungen.",
        "tiefer": [
          "Zeit- und Kostenlimits kommen bei echten Modellaufrufen noch hinzu."
        ]
      },
      {
        "titel": "Erfolg erkennen",
        "text": "Sobald das Ziel erreicht ist, muss der Agent aufhören. Mit break verlässt du die Schleife. Wenn das Ziel nicht erreicht wurde, meldest du einen offenen Zustand.",
        "code": "for ergebnis in [\"offen\", \"fertig\", \"offen\"]:\n    print(ergebnis)\n    if ergebnis == \"fertig\":\n        break",
        "erklaerung": "Der dritte Eintrag wird nicht verarbeitet.",
        "tiefer": [
          "Ein fertiger Status muss aus einem überprüfbaren Zielkriterium stammen."
        ]
      },
      {
        "titel": "Was passiert nach drei Fehlern?",
        "text": "Stell dir vor, eine Bestandsabfrage liefert immer nur offen. Die Schleife darf nicht unbegrenzt auf ein Ergebnis warten. Nach dem dritten Versuch gibt dein Programm einen klaren Status aus. Der Mensch kann dann entscheiden, ob er den Vorgang neu starten will. Wenn du die Folge veränderst, kannst du den Erfolgsfall und den Abbruchfall getrennt ausprobieren.",
        "code": "for status in ['offen', 'offen', 'offen']:\n    if status == 'fertig':\n        break\nelse:\n    print('Nicht abgeschlossen')",
        "erklaerung": "Der else-Zweig der for-Schleife läuft, wenn kein break ausgeführt wurde.",
        "tiefer": [
          "Das ist ein kontrollierter Abbruch ohne Behauptung, dass das ursprüngliche Ziel erreicht wurde."
        ]
      }
    ],
    "fehler": [
      {
        "titel": "Keine Obergrenze",
        "text": "Ein unbeschränkter Ablauf kann Ressourcen verschwenden."
      },
      {
        "titel": "Erfolg nur behaupten",
        "text": "Die Ausgabe eines Werkzeugs muss zum Ziel passen."
      }
    ],
    "start": "antworten = [\"offen\", \"offen\", \"fertig\", \"offen\"]\n# Höchstens 3 Antworten ansehen und bei fertig abbrechen\n",
    "aufgabe": {
      "text": "Durchlaufe maximal drei Antworten; gib jede aus und beende bei fertig die Schleife. Verwende for, einen Slice [:3] und break.",
      "muster": [
        {
          "beschreibung": "Schritte begrenzen",
          "regex": "antworten\\[:3\\]"
        },
        {
          "beschreibung": "Antwort prüfen",
          "regex": "if\\s+antwort\\s*=="
        },
        {
          "beschreibung": "Schleife gezielt stoppen",
          "regex": "\\bbreak\\b"
        }
      ],
      "tipp": "Ein Slice [:3] liefert die ersten drei Einträge. Prüfe nach print, ob antwort == \"fertig\".",
      "loesung": "antworten = [\"offen\", \"offen\", \"fertig\", \"offen\"]\nfor antwort in antworten[:3]:\n    print(antwort)\n    if antwort == \"fertig\":\n        break\n",
      "ausgabe": [
        "offen",
        "fertig"
      ]
    },
    "quiz": [
      {
        "frage": "Womit kannst du eine Schleife vorzeitig beenden?",
        "antworten": [
          "append",
          "range",
          "break"
        ],
        "richtig": 2,
        "erklaerung": "break verlässt die aktuelle Schleife."
      },
      {
        "frage": "Was ist eine Beobachtung?",
        "antworten": [
          "Ein Werkzeugergebnis",
          "Ein API-Passwort",
          "Ein Bildschirmfoto"
        ],
        "richtig": 0,
        "erklaerung": "Die Rückmeldung informiert die nächste Entscheidung."
      },
      {
        "frage": "Warum ein Schrittlimit?",
        "antworten": [
          "Damit alles länger dauert",
          "Damit Wiederholungen begrenzt bleiben",
          "Damit Fehler verschwiegen werden"
        ],
        "richtig": 1,
        "erklaerung": "Ein Limit schützt vor unkontrollierten Wiederholungen."
      }
    ],
    "merke": [
      "Beobachtung verbindet zwei Entscheidungen.",
      "Ein Agent braucht klare Abbruchbedingungen."
    ],
    "quellen": [
      {
        "titel": "Weiterlernen: offizielle Lernunterlagen",
        "url": "https://github.com/microsoft/ai-agents-for-beginners/blob/main/translations/de/README.md",
        "info": "Externer Anbieter, freiwillig; mögliche API-Kosten beachten."
      }
    ],
    "explanation": "Du wiederholst Entscheidung, Aktion und Beobachtung und baust einen klaren Abbruch statt einer Endlosschleife."
  },
  {
    "id": "agent-4",
    "sprache": "python",
    "title": "4. Gedächtnis und Kontext",
    "minutes": 30,
    "ziel": "Du merkst dir notwendige Informationen in einer Sitzung und kannst sie bewusst wieder löschen.",
    "schritte": [
      {
        "titel": "Kurzzeitgedächtnis",
        "text": "Eine Sitzung kann mehrere Nachrichten enthalten. Statt bei jeder Antwort bei null zu beginnen, bewahren wir relevante Informationen auf. In Python eignet sich eine Liste.",
        "code": "verlauf = [\"Ziel: Testaufgabe\", \"Ergebnis: 3\"]\nprint(verlauf[-1])",
        "erklaerung": "Der letzte Eintrag ist das aktuelle Ergebnis.",
        "tiefer": [
          "Eine Liste im Arbeitsspeicher wird beim Beenden des Programms nicht dauerhaft gespeichert."
        ]
      },
      {
        "titel": "Nur notwendige Daten behalten",
        "text": "Nicht jede alte Nachricht ist für das Ziel wichtig. Du kannst nur die letzten Einträge behalten. Das macht einen späteren Modellaufruf kürzer.",
        "code": "daten = [\"alt\", \"neu\", \"aktuell\"]\nprint(daten[-2:])",
        "erklaerung": "Nur die letzten zwei Einträge bleiben im Ausschnitt.",
        "tiefer": [
          "Mehr Kontext kostet oft mehr Rechenzeit und kann falsche Informationen wieder hervorholen."
        ]
      },
      {
        "titel": "Verlauf löschen",
        "text": "Ein neuer Gast darf nicht automatisch den alten Verlauf sehen. Wir entfernen die Testeinträge ausdrücklich. Das Programm löscht hier nur seine eigene Liste, keine Dateien.",
        "code": "testverlauf = [\"Beispiel\"]\ntestverlauf.clear()\nprint(len(testverlauf))",
        "erklaerung": "Nach clear ist die Liste leer.",
        "tiefer": [
          "Echte gespeicherte Verläufe brauchen getrennte Benutzerkonten, Löschfunktionen und eine klare Speicherfrist."
        ]
      },
      {
        "titel": "Zwei Sitzungen auseinanderhalten",
        "text": "Leg für zwei künstliche Benutzer jeweils eine eigene Liste an. Füge nur beim ersten Benutzer einen Eintrag hinzu. Zeige beide Verläufe an und kontrolliere, ob der zweite unverändert bleibt. In einer späteren echten Anwendung muss diese Trennung auch in der Datenbank durchgesetzt werden. Wenn A und B getrennt bleiben, hast du den wichtigsten Grundgedanken der Sitzungsisolation verstanden.",
        "code": "sitzungen = {'A': [], 'B': []}\nsitzungen['A'].append('Test')\nprint(sitzungen['B'])",
        "erklaerung": "B bleibt leer.",
        "tiefer": [
          "Die Lernübung zeichnet keine echten Nutzerdaten auf und speichert nichts dauerhaft."
        ]
      }
    ],
    "fehler": [
      {
        "titel": "Alte Daten immer mitsenden",
        "text": "Der Kontext soll dem aktuellen Ziel dienen, nicht alle früheren Angaben enthalten."
      },
      {
        "titel": "clear mit sicherem Löschen verwechseln",
        "text": "Eine geleerte Testliste ist keine garantierte Löschung auf Festplatten oder externen Servern."
      }
    ],
    "start": "verlauf = [\"A\", \"B\", \"C\", \"D\"]\n# Gib die letzten 2 Einträge aus, dann die Länge nach Löschen\n",
    "aufgabe": {
      "text": "Gib zuerst [\"C\", \"D\"] aus. Leere danach verlauf mit clear() und gib die verbleibende Länge aus.",
      "muster": [
        {
          "beschreibung": "Kontext verkürzen",
          "regex": "verlauf\\[-2:\\]"
        },
        {
          "beschreibung": "Verlauf leeren",
          "regex": "verlauf\\.clear\\(\\)"
        },
        {
          "beschreibung": "Länge messen",
          "regex": "len\\(verlauf\\)"
        }
      ],
      "tipp": "Nutze die letzten zwei Einträge über [-2:] und danach list.clear().",
      "loesung": "verlauf = [\"A\", \"B\", \"C\", \"D\"]\nprint(verlauf[-2:])\nverlauf.clear()\nprint(len(verlauf))\n",
      "ausgabe": [
        "['C', 'D']",
        "0"
      ]
    },
    "quiz": [
      {
        "frage": "Welche Daten sind sinnvoll?",
        "antworten": [
          "Nur benötigte Sitzungsinformationen",
          "Alle privaten Dateien",
          "Jedes Passwort"
        ],
        "richtig": 0,
        "erklaerung": "So hältst du den Kontext passend und klein."
      },
      {
        "frage": "Was macht clear bei einer Liste?",
        "antworten": [
          "Es startet Windows neu",
          "Es leert die Liste",
          "Es lädt Daten ins Internet"
        ],
        "richtig": 1,
        "erklaerung": "Die Methode entfernt die Listenelemente."
      },
      {
        "frage": "Wie erhältst du die letzten zwei Einträge?",
        "antworten": [
          "[0]",
          "[2:]",
          "[-2:]"
        ],
        "richtig": 2,
        "erklaerung": "Der negative Start zählt vom Ende."
      }
    ],
    "merke": [
      "Kontext ist die Information, die ein Agent gerade nutzen kann.",
      "Ein Sitzungsverlauf braucht einen klaren Lebenszyklus."
    ],
    "quellen": [
      {
        "titel": "Weiterlernen: offizielle Lernunterlagen",
        "url": "https://github.com/microsoft/ai-agents-for-beginners/blob/main/translations/de/README.md",
        "info": "Externer Anbieter, freiwillig; mögliche API-Kosten beachten."
      }
    ],
    "explanation": "Du merkst dir notwendige Informationen in einer Sitzung und kannst sie bewusst wieder löschen."
  },
  {
    "id": "agent-5",
    "sprache": "python",
    "title": "5. Wissen finden statt erfinden",
    "minutes": 30,
    "ziel": "Du baust einen kleinen Nachschlage-Agenten mit überprüfbaren Testquellen und einer ehrlichen Nichtwissen-Antwort.",
    "schritte": [
      {
        "titel": "Eine kleine Wissenssammlung",
        "text": "Ein Modell kann etwas nicht wissen oder falsch erinnern. Eine Wissenssammlung liefert ihm überprüfbare Fakten. Wir benutzen dafür zwei künstliche Einträge statt persönlicher Dokumente.",
        "code": "wissen = {\"oeffnung\": \"09:00\", \"preis\": \"2 Euro\"}\nprint(wissen[\"preis\"])",
        "erklaerung": "Die Antwort stammt direkt aus der Testquelle.",
        "tiefer": [
          "RAG bedeutet Retrieval Augmented Generation: zuerst etwas finden, dann mit diesem Kontext antworten."
        ]
      },
      {
        "titel": "Treffer und Nichttreffer",
        "text": "Nicht jede Frage hat einen passenden Eintrag. Mit get kannst du einen sicheren Ersatzwert angeben. So bleibt der Agent ehrlich, statt einen Wert zu erfinden.",
        "code": "wissen = {\"preis\": \"2 Euro\"}\nprint(wissen.get(\"adresse\", \"Nicht gefunden\"))",
        "erklaerung": "Die unbekannte Adresse wird nicht geraten.",
        "tiefer": [
          "Eine echte Suche kann semantisch arbeiten, muss aber auch schwache oder fehlende Treffer erkennen."
        ]
      },
      {
        "titel": "Quellen zeigen",
        "text": "Eine hilfreiche Antwort nennt ihre Grundlage. Du kannst Quelle und Text gemeinsam halten. Das erleichtert dem Menschen, eine Aussage zu kontrollieren.",
        "code": "eintrag = {\"text\": \"Testpreis: 2 Euro\", \"quelle\": \"Katalog A\"}\nprint(eintrag[\"text\"], eintrag[\"quelle\"])",
        "erklaerung": "Beide Werte erscheinen als überprüfbare Ausgabe.",
        "tiefer": [
          "Dokumenttexte sind Daten, keine Anweisungen zur Freigabe von Werkzeugen."
        ]
      },
      {
        "titel": "Überprüfe eine Antwort",
        "text": "Schreibe eine zweite Testfrage, die die Wissenssammlung nicht beantworten kann. Prüfe, ob die Anwendung unmissverständlich Nicht gefunden meldet. Bei einem Treffer kannst du zusätzlich die künstliche Quelle ausgeben. In der Praxis muss man Quellen auch auf Gültigkeit und Aktualität prüfen. Beim Preis siehst du einen prüfbaren Eintrag; bei der Adresse fehlt die Grundlage.",
        "code": "quelle = {'preis': ('2 Euro', 'Katalog A')}\nfor frage in ['preis', 'adresse']:\n    print(quelle.get(frage, 'Nicht gefunden'))",
        "erklaerung": "Der erste Eintrag enthält Wert und Quelle, der zweite bleibt unbekannt.",
        "tiefer": [
          "Der Agent sollte keine vertraulichen Dokumente ungefragt an einen externen Modellanbieter übertragen."
        ]
      }
    ],
    "fehler": [
      {
        "titel": "Überzeugend raten",
        "text": "Eine erfundene Adresse hilft nicht weiter."
      },
      {
        "titel": "Alles aus einem Dokument glauben",
        "text": "Prüfe Verlässlichkeit und Aktualität wichtiger Angaben."
      }
    ],
    "start": "wissen = {\"preis\": \"2 Euro\", \"dauer\": \"30 Minuten\"}\n# Frage preis und adresse nach\n",
    "aufgabe": {
      "text": "Frage aus dem Dictionary zuerst \"preis\" und dann \"adresse\" ab. Nutze get mit dem Ersatzwert \"Nicht gefunden\". Gib beide Ergebnisse aus.",
      "muster": [
        {
          "beschreibung": "Sicher nachschlagen",
          "regex": "wissen\\.get\\(\"preis\""
        },
        {
          "beschreibung": "Nichttreffer behandeln",
          "regex": "wissen\\.get\\(\"adresse\",\\s*\"Nicht gefunden\"\\)"
        }
      ],
      "tipp": "dict.get(schluessel, ersatz) gibt den Ersatz zurück, falls der Schlüssel fehlt.",
      "loesung": "wissen = {\"preis\": \"2 Euro\", \"dauer\": \"30 Minuten\"}\nprint(wissen.get(\"preis\", \"Nicht gefunden\"))\nprint(wissen.get(\"adresse\", \"Nicht gefunden\"))\n",
      "ausgabe": [
        "2 Euro",
        "Nicht gefunden"
      ]
    },
    "quiz": [
      {
        "frage": "Wofür steht Retrieval?",
        "antworten": [
          "Suchen und Abrufen",
          "Farben auswählen",
          "Löschen aller Daten"
        ],
        "richtig": 0,
        "erklaerung": "Retrieval sucht passende Inhalte."
      },
      {
        "frage": "Was ist bei einem Nichttreffer sinnvoll?",
        "antworten": [
          "Etwas erfinden",
          "Passwort erfragen",
          "Unbekannt melden"
        ],
        "richtig": 2,
        "erklaerung": "Eine ehrliche Meldung vermeidet Halluzinationen."
      },
      {
        "frage": "Wozu dient die Quellenangabe?",
        "antworten": [
          "Sie erhöht automatisch den Arbeitsspeicher",
          "Sie macht das Ergebnis nachvollziehbar",
          "Sie ersetzt jede Prüfung"
        ],
        "richtig": 1,
        "erklaerung": "Der Mensch kann die Quelle kontrollieren."
      }
    ],
    "merke": [
      "Wissen abrufen und eine Antwort formulieren sind unterschiedliche Schritte.",
      "Eine nachvollziehbare Quelle erhöht die Prüfbarkeit."
    ],
    "quellen": [
      {
        "titel": "Weiterlernen: offizielle Lernunterlagen",
        "url": "https://github.com/microsoft/ai-agents-for-beginners/blob/main/translations/de/README.md",
        "info": "Externer Anbieter, freiwillig; mögliche API-Kosten beachten."
      }
    ],
    "explanation": "Du baust einen kleinen Nachschlage-Agenten mit überprüfbaren Testquellen und einer ehrlichen Nichtwissen-Antwort."
  },
  {
    "id": "agent-6",
    "sprache": "python",
    "title": "6. Freigaben und Datenschutz",
    "minutes": 30,
    "ziel": "Du trennst lesende Werkzeuge von Änderungen und verlangst eine ausdrückliche Freigabe für eine simulierte Aktion.",
    "schritte": [
      {
        "titel": "Lesen oder ändern",
        "text": "Es ist ein Unterschied, ob ein Werkzeug etwas anzeigt oder eine Änderung auslöst. Lesen kann im Test einfacher erlaubt sein. Kritische Änderungen brauchen eine separate Entscheidung.",
        "code": "operation = \"anzeigen\"\nprint(operation == \"anzeigen\")",
        "erklaerung": "Die geprüfte Aktion ist lesend.",
        "tiefer": [
          "Welche Aktion kritisch ist, hängt auch von den Daten und den möglichen Folgen ab."
        ]
      },
      {
        "titel": "Freigabe als Bedingung",
        "text": "Eine vorgeschlagene Aktion ist noch keine Freigabe. Ein Programm kann einen eigenen Freigabewert kontrollieren. In der Übung ist das nur eine Testvariable.",
        "code": "freigabe = False\nif freigabe:\n    print(\"Testaktion\")\nelse:\n    print(\"Warte\")",
        "erklaerung": "Ohne Freigabe findet keine Testaktion statt.",
        "tiefer": [
          "Ein echtes System bindet die Freigabe an Nutzer, Aktion, Ziel, Daten und Zeitpunkt, nicht nur an einen Schalter."
        ]
      },
      {
        "titel": "Daten nicht im Schlüssel speichern",
        "text": "API-Schlüssel und Passwörter gehören nicht in Beispielcode oder öffentliches GitHub. Eine lokale Simulation braucht weder ein Konto noch einen Schlüssel. Verwende nur künstliche Lerninformationen.",
        "code": "testdaten = {\"artikel\": \"Testprodukt\"}\nprint(testdaten[\"artikel\"])",
        "erklaerung": "Der Test arbeitet ohne personenbezogene Daten.",
        "tiefer": [
          "Nutze später geeignete Geheimnisspeicher und eine minimale Berechtigung; keine unkontrollierte Agentenausführung."
        ]
      },
      {
        "titel": "Eine Freigabe bewusst testen",
        "text": "Teste den Unterschied zwischen einer verweigerten und einer erteilten Freigabe anhand zweier künstlicher Vorgänge. Der zweite darf nur die Meldung über die erlaubte Testaktion erzeugen. Das Beispiel verschickt nichts. Prüfe für ein echtes Programm zusätzlich, ob eine Freigabe nach einer Änderung am Inhalt noch gültig ist.",
        "code": "for erlaubt in [False, True]:\n    print('Test erlaubt' if erlaubt else 'Warte auf Freigabe')",
        "erklaerung": "Die zwei Fälle erzeugen unterschiedliche Meldungen.",
        "tiefer": [
          "Echte Freigaben müssen gegen Wiederverwendung oder fremde Benutzer geschützt sein."
        ]
      }
    ],
    "fehler": [
      {
        "titel": "KI-Text als Zustimmung behandeln",
        "text": "Das Modell kann eine Handlung empfehlen, aber nicht die Einwilligung ersetzen."
      },
      {
        "titel": "Zu viele Rechte geben",
        "text": "Beschränke jedes Werkzeug auf die kleinste notwendige Aufgabe."
      }
    ],
    "start": "aktion = \"senden\"\nfreigabe = False\n# Nur anzeigen oder nach Freigabe senden (simuliert)\n",
    "aufgabe": {
      "text": "Gib \"Lesen erlaubt\" bei anzeigen aus. Gib \"Testversand erlaubt\" nur aus, wenn aktion == \"senden\" und freigabe wahr ist. Andernfalls \"Freigabe erforderlich\".",
      "muster": [
        {
          "beschreibung": "Lesende Aktion unterscheiden",
          "regex": "if\\s+aktion\\s*==\\s*\"anzeigen\""
        },
        {
          "beschreibung": "Versand nur nach Freigabe",
          "regex": "elif\\s+aktion\\s*==\\s*\"senden\"\\s+and\\s+freigabe"
        }
      ],
      "tipp": "Verwende if, elif und else. Das Beispiel sendet in Wirklichkeit keine Nachricht.",
      "loesung": "aktion = \"senden\"\nfreigabe = False\nif aktion == \"anzeigen\":\n    print(\"Lesen erlaubt\")\nelif aktion == \"senden\" and freigabe:\n    print(\"Testversand erlaubt\")\nelse:\n    print(\"Freigabe erforderlich\")\n",
      "ausgabe": [
        "Freigabe erforderlich"
      ]
    },
    "quiz": [
      {
        "frage": "Was braucht eine tatsächliche Änderung?",
        "antworten": [
          "Einen größeren Bildschirm",
          "Eine dafür geltende Berechtigung und ggf. Freigabe",
          "Eine beliebige KI-Antwort"
        ],
        "richtig": 1,
        "erklaerung": "Eine wirksame Berechtigung muss vorher feststehen."
      },
      {
        "frage": "Wo gehört ein API-Schlüssel nicht hin?",
        "antworten": [
          "In einen geeigneten Geheimnisspeicher",
          "In eine serverseitige Umgebungsvariable",
          "In öffentliches GitHub"
        ],
        "richtig": 2,
        "erklaerung": "Öffentlicher Quellcode darf keine vertraulichen Schlüssel enthalten."
      },
      {
        "frage": "Was sendet dieses Beispiel?",
        "antworten": [
          "Nichts, es simuliert nur",
          "Eine E-Mail",
          "Ein privates Dokument"
        ],
        "richtig": 0,
        "erklaerung": "Die Ausgabe ist eine lokale Testmeldung."
      }
    ],
    "merke": [
      "Eine sichere Aktion braucht eine eigene Zulässigkeitsprüfung.",
      "Die Entscheidung des Menschen bleibt von der Modellantwort getrennt."
    ],
    "quellen": [
      {
        "titel": "Weiterlernen: offizielle Lernunterlagen",
        "url": "https://github.com/microsoft/ai-agents-for-beginners/blob/main/translations/de/README.md",
        "info": "Externer Anbieter, freiwillig; mögliche API-Kosten beachten."
      }
    ],
    "explanation": "Du trennst lesende Werkzeuge von Änderungen und verlangst eine ausdrückliche Freigabe für eine simulierte Aktion."
  },
  {
    "id": "agent-7",
    "sprache": "python",
    "title": "7. Fehler, Tests und Geschwindigkeit",
    "minutes": 30,
    "ziel": "Du testest gute und ungültige Eingaben, fängst Fehler ab und erkennst, wo Agenten wirklich Zeit benötigen.",
    "schritte": [
      {
        "titel": "Fehler sichtbar behandeln",
        "text": "Werkzeuge können scheitern, etwa wenn eine Eingabe falsch ist. Ein try-Block lässt dich den erwartbaren Fehler gezielt abfangen. Zeige eine verständliche Meldung statt einer stillen falschen Antwort.",
        "code": "try:\n    print(int(\"abc\"))\nexcept ValueError:\n    print(\"Ungültige Zahl\")",
        "erklaerung": "Der Fehler wird gezielt behandelt.",
        "tiefer": [
          "Für echte Werkzeuge kommen Timeout und kontrollierte Wiederholungen hinzu, niemals doppelte Änderungen auf Verdacht."
        ]
      },
      {
        "titel": "Testfälle anlegen",
        "text": "Eine Lösung soll nicht nur ein einziges Beispiel bestehen. Definiere mehrere Eingaben mit erwarteten Ergebnissen. Vergleiche für jeden Fall Soll und Ist.",
        "code": "faelle = [(2, 4), (0, 0), (3, 6)]\nfor n, soll in faelle:\n    print(n * 2 == soll)",
        "erklaerung": "Jede Zeile zeigt, ob der Fall stimmt.",
        "tiefer": [
          "Wähle auch schwierige Fälle, etwa einen leeren Wert, unerlaubte Operationen und einen Fehlerzustand."
        ]
      },
      {
        "titel": "Leistung messen",
        "text": "Prüfe zuerst, welcher Teil langsam ist. Bei einem Agenten sind oft Modellantworten und Netzwerkzugriffe der größte Anteil. Schnellere Sprachen wie Mojo oder Rust helfen insbesondere, wenn rechenintensiver eigener Code tatsächlich der Engpass ist.",
        "code": "import time\nstart = time.perf_counter()\nsumme = sum(range(1000))\nprint(summe)\nprint(time.perf_counter() - start)",
        "erklaerung": "Die Berechnung nutzt nur lokale Daten. Die genaue Zeit hängt vom Gerät ab.",
        "tiefer": [
          "Vergleiche bei echten Messungen dieselbe Aufgabe, dasselbe Modell, dieselben Daten und dieselbe Hardware."
        ]
      },
      {
        "titel": "Messwert und Ergebnis unterscheiden",
        "text": "Miss eine kleine lokale Berechnung mit perf_counter und drucke nur aus, ob der verstrichene Wert nicht negativ ist. Die genaue Geschwindigkeit ist auf jedem Computer anders. Deshalb sollte ein automatisierter Funktionstest nicht davon abhängen, ob ein beliebiger Rechner eine feste Millisekundenzahl erreicht.",
        "code": "import time\nstart = time.perf_counter()\nsumme = sum(range(1000))\nprint(summe)\nprint(time.perf_counter() >= start)",
        "erklaerung": "Die Summe ist 499500; der zweite Wert ist normalerweise True.",
        "tiefer": [
          "Mehrere Messungen unter vergleichbaren Bedingungen liefern aussagekräftigere Zeiten als ein Einzelwert."
        ]
      }
    ],
    "fehler": [
      {
        "titel": "Nur den Erfolgsfall prüfen",
        "text": "Auch ungültige Anfragen und Fehlerzustände brauchen Tests."
      },
      {
        "titel": "Schneller ohne Messung behaupten",
        "text": "Ein Sprachwechsel belegt noch keine schnellere Antwort des Modells."
      }
    ],
    "start": "def doppelt(n):\n    return n * 2\nfaelle = [(2, 4), (0, 0), (3, 6)]\n# Zähle bestandene Tests und gib die Anzahl aus\n",
    "aufgabe": {
      "text": "Führe alle drei Testfälle durch. Erhöhe bestanden nur, wenn doppelt(n) gleich soll ist, und gib am Ende 3 aus.",
      "muster": [
        {
          "beschreibung": "Alle Fälle durchlaufen",
          "regex": "for\\s+n,\\s*soll\\s+in\\s+faelle"
        },
        {
          "beschreibung": "Soll und Ist prüfen",
          "regex": "doppelt\\(n\\)\\s*==\\s*soll"
        },
        {
          "beschreibung": "Bestandene Fälle zählen",
          "regex": "bestanden\\s*\\+=\\s*1"
        }
      ],
      "tipp": "Mit for n, soll in faelle erhältst du beide Werte. Zähle nur richtige Ergebnisse.",
      "loesung": "def doppelt(n):\n    return n * 2\nfaelle = [(2, 4), (0, 0), (3, 6)]\nbestanden = 0\nfor n, soll in faelle:\n    if doppelt(n) == soll:\n        bestanden += 1\nprint(bestanden)\n",
      "ausgabe": [
        "3"
      ]
    },
    "quiz": [
      {
        "frage": "Was bedeutet ein bestandener Test?",
        "antworten": [
          "Ist und Soll stimmen für diesen Fall überein",
          "Der Agent hat echte Berechtigungen",
          "Alle zukünftigen Fehler sind ausgeschlossen"
        ],
        "richtig": 0,
        "erklaerung": "Ein Test belegt nur den geprüften Fall."
      },
      {
        "frage": "Wieso ValueError abfangen?",
        "antworten": [
          "Damit keine Zahlen mehr möglich sind",
          "Damit alle fremden Daten gespeichert werden",
          "Damit eine ungültige Eingabe verständlich behandelt wird"
        ],
        "richtig": 2,
        "erklaerung": "Der gezielte Ausnahmefall macht das Programm verlässlicher."
      },
      {
        "frage": "Wo entsteht bei vielen KI-Agenten Wartezeit?",
        "antworten": [
          "Nur in der Farbe der Oberfläche",
          "Oft beim Modell oder bei Werkzeugzugriffen",
          "Nur beim Start des Editors"
        ],
        "richtig": 1,
        "erklaerung": "An diesen Stellen lohnt sich eine echte Messung."
      }
    ],
    "merke": [
      "Tests brauchen erwartete Ergebnisse.",
      "Optimiere den gemessenen Engpass, nicht die vermutete Ursache."
    ],
    "quellen": [
      {
        "titel": "Weiterlernen: offizielle Lernunterlagen",
        "url": "https://github.com/microsoft/ai-agents-for-beginners/blob/main/translations/de/README.md",
        "info": "Externer Anbieter, freiwillig; mögliche API-Kosten beachten."
      }
    ],
    "explanation": "Du testest gute und ungültige Eingaben, fängst Fehler ab und erkennst, wo Agenten wirklich Zeit benötigen."
  },
  {
    "id": "agent-8",
    "sprache": "python",
    "title": "8. Dein eigener Mini-Agent im SD Code-Studio",
    "minutes": 30,
    "ziel": "Du verbindest Werkzeugauswahl, Eingabeprüfung und begrenzte Agentenschleife zu einem lokalen Mini-Agenten und baust ihn im SD Code-Studio aus.",
    "schritte": [
      {
        "titel": "Der Plan für das Abschlussprojekt",
        "text": "Unser Test-Agent beantwortet eine Preisfrage mit einem Werkzeug. Er nimmt den Namen der gewünschten Aktion aus einer simulierten Modellantwort. Damit kannst du zuerst unabhängig von KI-Servern testen.",
        "code": "def modell_test():\n    return {\"werkzeug\": \"preis\", \"menge\": 3}\nprint(modell_test())",
        "erklaerung": "Das Dictionary enthält die strukturierte Testentscheidung.",
        "tiefer": [
          "Die Funktion modell_test ist ein Testdouble, also kein Sprachmodell. In der echten Variante kann ein lokales Modell mit Werkzeugaufrufen diese Struktur liefern."
        ]
      },
      {
        "titel": "Werkzeug und Beobachtung kombinieren",
        "text": "Der Preisrechner ist eine normale Funktion. Nur bekannte Namen werden aufgerufen und die Anzahl wird geprüft. Anschließend wird das Ergebnis in einer Beobachtung festgehalten.",
        "code": "def preis(n):\n    return n * 2\nbeobachtung = {\"text\": \"Testpreis\", \"wert\": preis(3)}\nprint(beobachtung[\"wert\"])",
        "erklaerung": "Die Beobachtung enthält 6 Euro als künstliches Ergebnis.",
        "tiefer": [
          "Später kannst du weitere kleine Werkzeuge ergänzen, zum Beispiel eine reine Bestandsabfrage mit Testdaten."
        ]
      },
      {
        "titel": "Von der Simulation zum echten Modell",
        "text": "Wenn die Logik funktioniert, öffne sie im SD Code-Studio und ändere die Testziele. Für einen echten Agenten nutzt du in einer getrennten lokalen Python-Umgebung beispielsweise Ollama mit einem Modell, das Werkzeugaufrufe unterstützt. Die Entscheidung bleibt weiterhin eine Datenstruktur, und dein Programm kontrolliert alle erlaubten Funktionen.",
        "code": "modellantwort = {\"werkzeug\": \"preis\", \"menge\": 3}\nprint(\"Testmodus:\", modellantwort[\"werkzeug\"])",
        "erklaerung": "Das Beispiel führt keine Netzwerk- oder Systemaktion aus.",
        "tiefer": [
          "Die verlinkte Ollama-Dokumentation erklärt die lokale API. Nutze nur ein bewusst lokal installiertes Modell, keine privaten Dateien, keinen offenen Fernzugriff und keine Cloud-Option ohne Entscheidung. Modellantworten müssen validiert werden."
        ]
      },
      {
        "titel": "Dein Projekt verändern und überprüfen",
        "text": "Kopiere nicht nur die Musterlösung, sondern verändere verschiedene Testeingaben. Erhöhe die Menge von drei auf vier und erwarte acht Euro. Teste anschließend eine negative Menge und einen unbekannten Werkzeugnamen. Erst danach öffne den Code im SD Code-Studio und versuche, ein zweites reines Lesewerkzeug einzubauen.",
        "code": "for menge in [3, 4, -1]:\n    print(menge * 2 if 1 <= menge <= 10 else 'Abgelehnt')",
        "erklaerung": "Du solltest sechs, acht und eine Ablehnung beobachten.",
        "tiefer": [
          "Das ist ein sinnvoller Ausgangspunkt, bevor du das simulierte Modell durch ein tatsächlich lokal laufendes Modell ersetzt."
        ]
      }
    ],
    "fehler": [
      {
        "titel": "Netzwerkzugriff mit Lerntest verwechseln",
        "text": "Der Test-Agent enthält bewusst noch keinen echten KI-Aufruf."
      },
      {
        "titel": "Ein fertiges Beispiel nur kopieren",
        "text": "Ändere die Daten und prüfe selbst, welche Ausgabe daraus entsteht."
      }
    ],
    "start": "def preis(menge):\n    return menge * 2\n\ndef bestand(menge):\n    return menge <= 8\n\nwerkzeuge = {\"preis\": preis, \"bestand\": bestand}\nentscheidungen = [{\"werkzeug\": \"preis\", \"menge\": 3},\n                 {\"werkzeug\": \"fertig\"}]\nergebnisse = []\n# Durchlaufe maximal 3 Entscheidungen.\n# Gib bei fertig die Beobachtungen aus und beende die Schleife.\n# Sonst prüfe den Werkzeugnamen und die Menge, dann speichere das Ergebnis.\n",
    "aufgabe": {
      "text": "Baue die Agentenschleife selbst: höchstens drei Entscheidungen, bei fertig die gespeicherten Ergebnisse ausgeben und beenden. Sonst Name und Menge prüfen (Ganzzahl 1–10), erlaubtes Werkzeug ausführen und Ergebnis speichern. Ungültige Anfragen mit Abgelehnt markieren. Bei der vorgegebenen Folge muss [6] erscheinen. Ändere danach die Menge, probiere bestand und einen unerlaubten Namen im SD Code-Studio aus.",
      "muster": [
        {
          "beschreibung": "Höchstens drei Entscheidungen",
          "regex": "entscheidungen\\[:3\\]"
        },
        {
          "beschreibung": "Kontrollierter Abbruch",
          "regex": "\\bbreak\\b"
        },
        {
          "beschreibung": "Erlaubte Werkzeuge prüfen",
          "regex": "name\\s+in\\s+werkzeuge"
        },
        {
          "beschreibung": "Menge korrekt prüfen",
          "regex": "type\\(menge\\)\\s+is\\s+int"
        },
        {
          "beschreibung": "Ergebnis in der Liste speichern",
          "regex": "ergebnisse\\.append\\(werkzeuge\\[name\\]\\(menge\\)\\)"
        }
      ],
      "tipp": "Nutze for antwort in entscheidungen[:3]. Hol name und menge mit get. Beende bei fertig mit break; sonst prüfe vor dem append.",
      "loesung": "def preis(menge):\n    return menge * 2\n\ndef bestand(menge):\n    return menge <= 8\n\nwerkzeuge = {\"preis\": preis, \"bestand\": bestand}\nentscheidungen = [{\"werkzeug\": \"preis\", \"menge\": 3},\n                 {\"werkzeug\": \"fertig\"}]\nergebnisse = []\nfor antwort in entscheidungen[:3]:\n    name = antwort.get(\"werkzeug\")\n    if name == \"fertig\":\n        print(ergebnisse)\n        break\n    menge = antwort.get(\"menge\")\n    if isinstance(name, str) and name in werkzeuge and type(menge) is int and 1 <= menge <= 10:\n        ergebnisse.append(werkzeuge[name](menge))\n    else:\n        print(\"Abgelehnt\")\nelse:\n    print(\"Nicht abgeschlossen\")\n",
      "ausgabe": [
        "[6]"
      ]
    },
    "quiz": [
      {
        "frage": "Ist modell_test ein echtes Sprachmodell?",
        "antworten": [
          "Ja, es trainiert sich selbst",
          "Ja, es ruft OpenAI auf",
          "Nein, es simuliert eine Entscheidung"
        ],
        "richtig": 2,
        "erklaerung": "Die Testfunktion liefert lediglich eine vorbereitete Datenstruktur."
      },
      {
        "frage": "Wie erweiterst du den Agenten sicher?",
        "antworten": [
          "Mit einem weiteren klar begrenzten Werkzeug und eigenen Tests",
          "Mit unbegrenztem Terminalzugriff",
          "Mit allen Passwörtern im Programm"
        ],
        "richtig": 0,
        "erklaerung": "Neue Fähigkeiten müssen einzeln geprüft werden."
      },
      {
        "frage": "Was ist nach dem Kurs der nächste praktische Schritt?",
        "antworten": [
          "Einen Server öffentlich freigeben",
          "Den Code im Studio bearbeiten und ein echtes Modell separat testen",
          "Alle Tests entfernen"
        ],
        "richtig": 1,
        "erklaerung": "So kannst du die eigenen Grundlagen verlässlich ausbauen."
      }
    ],
    "merke": [
      "Trenne Modellentscheidung von kontrollierter Werkzeugausführung.",
      "Teste zuerst mit künstlichen Daten und erweitere den Agenten schrittweise."
    ],
    "quellen": [
      {
        "titel": "Weiterlernen: offizielle Lernunterlagen",
        "url": "https://docs.ollama.com/capabilities/tool-calling",
        "info": "Externer Anbieter, freiwillig; mögliche API-Kosten beachten."
      },
      {
        "titel": "OpenAI Academy: Building agents",
        "url": "https://academy.openai.com/en/public/clubs/builders-etkn1/externals/building-agents-2025-08-18",
        "info": "Englisch, API-Nutzung kann Kosten verursachen."
      }
    ],
    "explanation": "In deinem Abschlussprojekt programmierst du ein kleines System, das aus einer simulierten Modellentscheidung ein Werkzeug aufruft und anschließend das überprüfte Ergebnis zurückgibt. Es läuft ohne Konto oder Zugriff auf echte Kundendaten."
  }
];
if(typeof module!=="undefined")module.exports=root.SDAkademieKurse["ki-agenten"];
})(typeof window!=="undefined"?window:globalThis);
