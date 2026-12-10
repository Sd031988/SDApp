/* SD Hub · Acht Hördialoge für das B1-Prüfungstraining.
   Gleiches Schema wie die Hörszenen in den Übungssätzen: Titel, Redebeiträge, eine Aufgabe.
   Statt einer festen MP3 spricht SDB1Ton jeden Beitrag nacheinander mit der genannten Stimme.
   Die sechs Übungssätze mit MP3 bleiben unverändert. */
(function () {
  "use strict";
  const K = "de-DE-KatjaNeural";
  const C = "de-DE-ConradNeural";
  const dialoge = [
    {title: "Sport", turns: [
      [K, "Hallo Thomas, kommst du heute mit zum Sport?"],
      [C, "Leider nicht, Julia. Ich muss heute länger arbeiten. Morgen um sechs hätte ich aber Zeit."]
    ], qs: [[1, "Warum kann Thomas heute nicht kommen?", ["Er muss arbeiten.", "Er ist krank.", "Er fährt in Urlaub."], 0]]},
    {title: "Fahrrad-Reparatur", turns: [
      [C, "Guten Tag, ich wollte fragen, ob mein Fahrrad schon fertig ist."],
      [K, "Ja, die Reparatur ist abgeschlossen. Sie können es morgen ab neun Uhr abholen. Heute schließen wir gleich."]
    ], qs: [[2, "Wann kann man das Fahrrad abholen?", ["Heute Abend", "Morgen ab neun", "Erst nächste Woche"], 1]]},
    {title: "Treffen im Park", turns: [
      [K, "Hallo Martin, treffen wir uns am Samstag wieder im Café?"],
      [C, "Nein, Lea, diesmal treffen wir uns im Park am Brunnen. Das Café wird gerade renoviert."]
    ], qs: [[3, "Wo ist das Treffen?", ["Im Park", "Im Café", "Im Kino"], 0]]},
    {title: "Bibliothek", turns: [
      [C, "Guten Tag, ich habe letzte Woche ein Buch bestellt. Ist es schon da?"],
      [K, "Ja, es liegt für Sie bereit. Bitte holen Sie es innerhalb einer Woche ab."]
    ], qs: [[4, "Wie lange kann man das Buch abholen?", ["Eine Woche", "Einen Monat", "Nur heute"], 0]]},
    {title: "Paket", turns: [
      [C, "Guten Tag, ich möchte mein Paket abholen. Reicht die Benachrichtigung?"],
      [K, "Nein, bitte bringen Sie auch Ihren Ausweis mit. Eine Rechnung brauchen Sie nicht."]
    ], qs: [[5, "Was muss man mitbringen?", ["Eine Rechnung", "Ein Foto", "Den Ausweis"], 2]]},
    {title: "Restaurant-Reservierung", turns: [
      [C, "Guten Abend, ich möchte für Freitag einen Tisch reservieren, um 19 Uhr."],
      [K, "Gerne. Für wie viele Personen?"],
      [C, "Für vier Personen, bitte."],
      [K, "Gut, ich habe die Reservierung eingetragen."]
    ], qs: [[6, "Für wie viele Personen ist reserviert?", ["Zwei", "Vier", "Sechs"], 1]]},
    {title: "Zugverspätung", turns: [
      [K, "Hallo, bist du schon unterwegs?"],
      [C, "Ja, aber mein Zug hat Verspätung. Ich komme etwa zwanzig Minuten später."]
    ], qs: [[7, "Warum kommt die Person später?", ["Wegen des Zuges", "Wegen der Arbeit", "Wegen des Wetters"], 0]]},
    {title: "Kino", turns: [
      [C, "Hallo Anna, wann beginnt der Film heute?"],
      [K, "Um acht Uhr abends, Paul. Ich habe die Karten schon gekauft. Wir sollten aber bereits um halb acht da sein."]
    ], qs: [[8, "Wann sollen die Freunde da sein?", ["Um 19:30 Uhr", "Um 20:30 Uhr", "Um 21 Uhr"], 0]]}
  ];

  const ziel = typeof window !== "undefined" ? window : globalThis;
  ziel.SDB1HoerDialoge = dialoge;

  function starten() {
    if (typeof document === "undefined") return;
    const host = document.getElementById("b1-hoerdialoge");
    if (!host || host.childElementCount) return;
    dialoge.forEach(function (item, index) {
      const frage = item.qs[0];
      const name = "hd-" + index;
      const artikel = document.createElement("article");
      artikel.dataset.title = item.title;
      const kopf = document.createElement("h3");
      kopf.textContent = item.title;
      artikel.appendChild(kopf);
      const hinweis = document.createElement("p");
      hinweis.className = "feedback ton-hinweis";
      hinweis.setAttribute("role", "status");
      const status = document.createElement("p");
      status.className = "feedback antwort";
      status.setAttribute("role", "status");
      function zeigeTon(r) {
        if (r && r.ausfall) {
          hinweis.textContent = r.stumm ? "Audio ist auf diesem Gerät nicht verfügbar." : "Ein Teil des Dialogs konnte nicht abgespielt werden.";
        } else hinweis.textContent = "";
      }
      const abspielen = document.createElement("button");
      abspielen.type = "button";
      abspielen.className = "b1-dialog-play";
      abspielen.textContent = "Hördialog abspielen";
      abspielen.setAttribute("aria-label", item.title + " abspielen");
      abspielen.addEventListener("click", function () {
        const ton = window.SDB1Ton;
        if (!ton) { zeigeTon({ausfall: true, stumm: true}); return; }
        ton.dialog(item.turns, {fertig: zeigeTon});
      });
      artikel.appendChild(abspielen);
      const stoppen = document.createElement("button");
      stoppen.type = "button";
      stoppen.textContent = "Stoppen";
      stoppen.setAttribute("aria-label", item.title + " stoppen");
      stoppen.addEventListener("click", function () {
        if (window.SDB1Ton) window.SDB1Ton.stopp();
      });
      artikel.appendChild(stoppen);
      const feld = document.createElement("fieldset");
      const legend = document.createElement("legend");
      legend.textContent = frage[1];
      feld.appendChild(legend);
      frage[2].forEach(function (option, i) {
        const label = document.createElement("label");
        const input = document.createElement("input");
        input.type = "radio";
        input.name = name;
        input.value = String(i);
        label.appendChild(input);
        label.appendChild(document.createTextNode(" " + option));
        feld.appendChild(label);
      });
      artikel.appendChild(feld);
      const pruefen = document.createElement("button");
      pruefen.type = "button";
      pruefen.textContent = "Antwort prüfen";
      pruefen.setAttribute("aria-label", item.title + " Antwort prüfen");
      pruefen.addEventListener("click", function () {
        const gewaehlt = artikel.querySelector('input[name="' + name + '"]:checked');
        if (!gewaehlt) { status.textContent = "Bitte wähle eine Antwort."; return; }
        const richtig = Number(gewaehlt.value) === frage[3];
        const loesung = frage[2][frage[3]];
        const satz = /[.!?]$/.test(loesung) ? loesung : loesung + ".";
        status.textContent = richtig ? "Richtig." : "Noch nicht. Die passende Antwort lautet: " + satz;
      });
      artikel.appendChild(hinweis);
      artikel.appendChild(pruefen);
      artikel.appendChild(status);
      host.appendChild(artikel);
    });
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", starten);
    else starten();
  }
})();
