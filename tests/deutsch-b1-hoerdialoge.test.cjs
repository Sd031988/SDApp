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

function loadTon(mode) {
  const plays = [];
  const spoken = [];
  let pending = null;
  function Audio() {
    this.src = "";
    this.preload = "";
    this.onended = null;
    this.onerror = null;
    this.onplaying = null;
  }
  Audio.prototype.setAttribute = function () {};
  Audio.prototype.removeAttribute = function (name) { if (name === "src") this.src = ""; };
  Audio.prototype.load = function () {};
  Audio.prototype.pause = function () {
    if (typeof this.onended === "function") this.onended();
  };
  Audio.prototype.play = function () {
    const self = this;
    plays.push(self.src);
    if (mode === "reject") return Promise.reject(new Error("audio"));
    if (mode === "step") {
      return new Promise(resolve => {
        pending = () => {
          if (typeof self.onplaying === "function") self.onplaying();
          if (typeof self.onended === "function") self.onended();
          resolve();
        };
      });
    }
    queueMicrotask(() => {
      if (typeof self.onplaying === "function") self.onplaying();
      if (typeof self.onended === "function") self.onended();
    });
    return Promise.resolve();
  };
  function SpeechSynthesisUtterance(text) {
    this.text = text;
    this.lang = "";
    this.rate = 1;
    this.pitch = 1;
    this.voice = null;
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
    speak(u) { spoken.push(u.text); if (typeof u.onend === "function") u.onend(); }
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
    ton: sandbox.window.SDB1Ton,
    plays,
    spoken,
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
  const zweite = env.ton.dialog(kino.turns);
  assert.equal(parseSrc(env.plays[0]).text, sport.turns[0][1]);
  env.release();
  await new Promise(r => setImmediate(r));
  env.release();
  await zweite;
  assert.deepEqual(env.plays.slice(1).map(parseSrc), hier(kino.turns.map(([voice, text]) => ({text, voice}))));
  assert.equal(env.plays.some(src => parseSrc(src).text === sport.turns[1][1]), false);
  erste.catch(() => {});
});

test("ohne Audiodatei spricht das Gerät die Beiträge trotzdem der Reihe nach", async () => {
  const dialog = loadDialoge().find(d => d.title === "Restaurant-Reservierung");
  const env = loadTon("reject");
  await env.ton.dialog(dialog.turns);
  assert.deepEqual(env.spoken, hier(dialog.turns.map(t => t[1])));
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
  assert.match(seite, /src="b1-ton\.js/);
  assert.equal(seite.includes("b1-musterpruefungen.js"), false);
});
