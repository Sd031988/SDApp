"use strict";
const {test} = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const load = p => fs.readFileSync(path.join(root, p), "utf8");
const STIMMEN = ["de-DE-KatjaNeural", "de-DE-ConradNeural"];
// Skripte laufen in einer eigenen Umgebung. Dort erzeugte Arrays haben einen anderen Prototyp.
const hier = v => JSON.parse(JSON.stringify(v));

function loadDialoge() {
  const sandbox = {window: {}};
  vm.runInNewContext(load("deutsch/b1-hoerdialoge.js"), sandbox, {filename: "deutsch/b1-hoerdialoge.js"});
  return sandbox.window.SDB1HoerDialoge;
}

function parseSrc(src) {
  const url = new URL(src);
  return {text: url.searchParams.get("text"), voice: url.searchParams.get("voice")};
}

function loadTon(anfang) {
  const plays = [];
  const spoken = [];
  const pausiert = [];
  let pending = null, aktiv = null, mode = anfang;
  function Audio() {
    this.src = "";
    this.preload = "";
    this._spielt = false;
    this.onended = null;
    this.onerror = null;
    this.onplaying = null;
  }
  Audio.prototype.setAttribute = function () {};
  Audio.prototype.removeAttribute = function (name) { if (name === "src") this.src = ""; };
  Audio.prototype.load = function () {
    if (typeof this.onerror === "function") this.onerror();
  };
  Audio.prototype.pause = function () {
    if (this._spielt && this.src) pausiert.push(this.src);
    this._spielt = false;
    if (aktiv === this) aktiv = null;
  };
  Audio.prototype.play = function () {
    const self = this;
    plays.push(self.src);
    self._spielt = true;
    aktiv = self;
    if (mode === "reject" || mode === "speak-error" || (mode === "partial" && plays.length > 1)) return Promise.reject(new Error("audio"));
    if (mode === "step") {
      return new Promise(resolve => {
        pending = () => {
          if (typeof self.onplaying === "function") self.onplaying();
          if (typeof self.onended === "function") self.onended();
          self._spielt = false;
          if (aktiv === self) aktiv = null;
          resolve();
        };
      });
    }
    queueMicrotask(() => {
      if (typeof self.onplaying === "function") self.onplaying();
      if (typeof self.onended === "function") self.onended();
      self._spielt = false;
      if (aktiv === self) aktiv = null;
    });
    return Promise.resolve();
  };
  function SpeechSynthesisUtterance(text) {
    this.text = text;
    this.lang = "";
    this.rate = 1;
    this.pitch = 1;
    this.voice = null;
    this.onstart = null;
    this.onend = null;
    this.onerror = null;
  }
  const speechSynthesis = {
    speaking: false,
    pending: false,
    paused: false,
    getVoices() { return []; },
    cancel() {},
    resume() {},
    speak(u) {
      if (mode === "speak-error" || mode === "partial") { if (typeof u.onerror === "function") u.onerror(); return; }
      if (typeof u.onstart === "function") u.onstart();
      spoken.push(u.text);
      if (typeof u.onend === "function") u.onend();
    }
  };
  const sandbox = {
    window: {speechSynthesis},
    navigator: {userAgent: "node", platform: "Linux", maxTouchPoints: 0},
    localStorage: {getItem() { return null; }},
    Audio,
    SpeechSynthesisUtterance,
    setTimeout,
    clearTimeout
  };
  sandbox.window.window = sandbox.window;
  vm.runInNewContext(load("deutsch/b1-ton.js"), sandbox, {filename: "deutsch/b1-ton.js"});
  return {
    window: sandbox.window,
    ton: sandbox.window.SDB1Ton,
    plays,
    spoken,
    pausiert,
    spielt() { return aktiv && aktiv._spielt ? aktiv.src : ""; },
    setMode(m) { mode = m; },
    release() {
      const fertig = pending;
      pending = null;
      if (!fertig) throw new Error("kein wartender Hörbeitrag");
      fertig();
    }
  };
}

const inhalt = {
  "Sport": {
    antwort: "Er muss arbeiten.",
    hat: ["Julia", "Thomas", "länger arbeiten"],
    nicht: ["krank", "Urlaub"]
  },
  "Fahrrad-Reparatur": {
    antwort: "Morgen ab neun",
    hat: ["Fahrrad", "morgen ab neun Uhr", "Heute schließen wir gleich"],
    nicht: ["nächste Woche"]
  },
  "Treffen im Park": {
    antwort: "Im Park",
    hat: ["Lea", "Martin", "im Park am Brunnen", "Das Café wird gerade renoviert"],
    nicht: ["Kino"]
  },
  "Bibliothek": {
    antwort: "Eine Woche",
    hat: ["Buch", "innerhalb einer Woche"],
    nicht: ["Monat", "Nur heute"]
  },
  "Paket": {
    antwort: "Den Ausweis",
    hat: ["Ihren Ausweis", "Eine Rechnung brauchen Sie nicht"],
    nicht: ["Foto"]
  },
  "Restaurant-Reservierung": {
    antwort: "Vier",
    hat: ["Freitag", "19 Uhr", "vier Personen"],
    nicht: ["Sechs", "Zwei"]
  },
  "Zugverspätung": {
    antwort: "Wegen des Zuges",
    hat: ["Zug hat Verspätung", "zwanzig Minuten"],
    nicht: ["Arbeit", "Wetter"]
  },
  "Kino": {
    antwort: "Um 19:30 Uhr",
    hat: ["Anna", "Paul", "acht Uhr abends", "halb acht"],
    nicht: ["20:30", "21 Uhr"]
  }
};

test("acht Hördialoge haben abwechselnde Stimmen und eine passende Antwort", () => {
  const dialoge = loadDialoge();
  assert.equal(dialoge.length, 8);
  assert.deepEqual(hier(dialoge.map(d => d.title)), Object.keys(inhalt));
  for (const dialog of dialoge) {
    const text = dialog.turns.map(t => t[1]).join(" ");
    const frage = dialog.qs[0];
    const [, wortlaut, optionen, antwort] = frage;
    assert.ok(dialog.turns.length >= 2, dialog.title);
    assert.equal(dialog.turns.length, dialog.title === "Restaurant-Reservierung" ? 4 : 2, dialog.title);
    dialog.turns.forEach((turn, i) => {
      assert.equal(turn.length, 2, dialog.title);
      assert.ok(STIMMEN.includes(turn[0]), dialog.title + " Stimme");
      assert.ok(turn[1].length > 0, dialog.title);
      if (i > 0) assert.notEqual(turn[0], dialog.turns[i - 1][0], dialog.title + " wechselt die Stimme");
    });
    assert.equal(new Set(dialog.turns.map(t => t[0])).size, 2, dialog.title);
    assert.equal(optionen.length, 3, dialog.title);
    assert.equal(Number.isInteger(antwort) && antwort >= 0 && antwort < optionen.length, true, dialog.title);
    assert.equal(optionen[antwort], inhalt[dialog.title].antwort, dialog.title);
    assert.ok(wortlaut.endsWith("?"), dialog.title);
    for (const stueck of inhalt[dialog.title].hat) assert.ok(text.includes(stueck), dialog.title + " enthält " + stueck);
    for (const stueck of inhalt[dialog.title].nicht) assert.equal(text.includes(stueck), false, dialog.title + " ohne " + stueck);
    const falsch = optionen.filter((_, i) => i !== antwort);
    assert.equal(falsch.includes(optionen[antwort]), false);
  }
});

test("Wiedergabe spricht die Beiträge der Reihe nach mit der genannten Stimme", async () => {
  const dialoge = loadDialoge();
  for (const dialog of dialoge) {
    const env = loadTon("auto");
    await env.ton.dialog(dialog.turns);
    assert.deepEqual(env.plays.map(parseSrc), hier(dialog.turns.map(([voice, text]) => ({text, voice}))), dialog.title);
  }
});

test("ein neuer Dialog bricht die alte Wiedergabe ab", async () => {
  const dialoge = loadDialoge();
  const sport = dialoge.find(d => d.title === "Sport");
  const kino = dialoge.find(d => d.title === "Kino");
  const env = loadTon("step");
  const erste = env.ton.dialog(sport.turns);
  assert.equal(env.plays.length, 1);
  assert.equal(parseSrc(env.spielt()).text, sport.turns[0][1]);
  const zweite = env.ton.dialog(kino.turns);
  await erste;
  assert.deepEqual(env.pausiert.map(src => parseSrc(src).text), [sport.turns[0][1]]);
  assert.equal(parseSrc(env.spielt()).text, kino.turns[0][1]);
  env.release();
  await new Promise(r => setImmediate(r));
  env.release();
  await zweite;
  assert.deepEqual(env.plays.slice(1).map(parseSrc), hier(kino.turns.map(([voice, text]) => ({text, voice}))));
  assert.equal(env.plays.some(src => parseSrc(src).text === sport.turns[1][1]), false);
  assert.equal(env.spielt(), "");
});

test("abgebrochene Wiedergabe zählt nicht als Ausfall der Serverstimme", async () => {
  const dialoge = loadDialoge();
  const env = loadTon("step");
  env.ton.dialog(dialoge[0].turns);
  env.ton.dialog(dialoge[7].turns);
  env.ton.dialog(dialoge[1].turns);
  env.setMode("auto");
  const zug = dialoge.find(d => d.title === "Zugverspätung");
  const vorher = env.plays.length, gesprochen = env.spoken.length;
  await env.ton.dialog(zug.turns);
  assert.deepEqual(env.plays.slice(vorher).map(parseSrc), hier(zug.turns.map(([voice, text]) => ({text, voice}))));
  assert.equal(env.spoken.length, gesprochen);
});

test("ohne Audiodatei spricht das Gerät die Beiträge trotzdem der Reihe nach", async () => {
  const dialog = loadDialoge().find(d => d.title === "Restaurant-Reservierung");
  const env = loadTon("reject");
  let ergebnis;
  await env.ton.dialog(dialog.turns, {fertig: r => { ergebnis = hier(r); }});
  assert.deepEqual(env.spoken, hier(dialog.turns.map(t => t[1])));
  assert.deepEqual(ergebnis, {geraet: true, stumm: false, ausfall: false});
});

test("ein Fehler der Gerätestimme vor dem Beginn gilt als nicht gehört", async () => {
  const dialog = loadDialoge().find(d => d.title === "Sport");
  const env = loadTon("speak-error");
  let ergebnis;
  await env.ton.dialog(dialog.turns, {fertig: r => { ergebnis = hier(r); }});
  assert.equal(env.spoken.length, 0);
  assert.deepEqual(ergebnis, {geraet: false, stumm: true, ausfall: true});
});

test("ein später ausgefallener Beitrag wird gemeldet, auch wenn der erste zu hören war", async () => {
  const dialog = loadDialoge().find(d => d.title === "Sport");
  const env = loadTon("partial");
  let ergebnis;
  await env.ton.dialog(dialog.turns, {fertig: r => { ergebnis = hier(r); }});
  assert.deepEqual(ergebnis, {geraet: false, stumm: false, ausfall: true});
});

test("ohne Server- und ohne Gerätestimme meldet die Wiedergabe Stille", async () => {
  const dialog = loadDialoge().find(d => d.title === "Sport");
  const env = loadTon("reject");
  delete env.window.speechSynthesis;
  let ergebnis;
  await env.ton.dialog(dialog.turns, {fertig: r => { ergebnis = hier(r); }});
  assert.equal(env.spoken.length, 0);
  assert.deepEqual(ergebnis, {geraet: false, stumm: true, ausfall: true});
});

test("benannte Rollen behalten die bisherige Stimmreihenfolge", async () => {
  const env = loadTon("auto");
  await env.ton.dialog([["Beraterin", "Guten Morgen."], ["Teilnehmer", "Wann beginnt der Kurs?"]]);
  assert.deepEqual(env.plays.map(parseSrc), [
    {text: "Guten Morgen.", voice: "de-DE-KatjaNeural"},
    {text: "Wann beginnt der Kurs?", voice: "de-DE-ConradNeural"}
  ]);
});

test("die Prüfungsseite bindet die Dialoge ein und lässt die sechs MP3-Sätze stehen", () => {
  const seite = load("deutsch/b1-pruefung.html");
  const saetze = [...seite.matchAll(/href="pruefungssaetze\/([a-z]+-[12])\/"/g)].map(m => m[1]);
  assert.deepEqual(saetze, ["dtz-1", "dtz-2", "telc-1", "telc-2", "goethe-1", "goethe-2"]);
  assert.match(seite, /id="b1-hoerdialoge"/);
  assert.match(seite, /src="b1-hoerdialoge\.js/);
  assert.match(seite, /src="b1-ton\.js\?v=4"/);
  assert.equal(seite.includes("b1-musterpruefungen.js"), false);
  for (const datei of ["deutsch/index.html", "deutsch/b1-pruefung-archiv.html", "deutsch/b1-pruefung.html"]) {
    assert.deepEqual([...load(datei).matchAll(/b1-ton\.js\?v=(\d+)/g)].map(m => m[1]), ["4"], datei);
  }
});
