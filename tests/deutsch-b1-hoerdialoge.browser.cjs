"use strict";
// Acht Hördialoge auf der B1-Prüfungsseite: Reihenfolge der Stimmen und Antwortprüfung.
const assert = require("node:assert/strict");
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const {chromium} = require("playwright");

const root = path.resolve(__dirname, "..");
const mime = {".html": "text/html;charset=utf-8", ".js": "application/javascript;charset=utf-8", ".css": "text/css;charset=utf-8", ".svg": "image/svg+xml", ".mp3": "audio/mpeg"};
const server = http.createServer((req, res) => {
  const url = new URL(req.url, "http://localhost");
  let rel = decodeURIComponent(url.pathname).replace(/^\/+/, "");
  if (!rel || rel.endsWith("/")) rel += "index.html";
  const p = path.resolve(root, rel);
  if (!p.startsWith(root)) { res.writeHead(403); return res.end(); }
  fs.readFile(p, (e, b) => {
    if (e) { res.writeHead(404); return res.end(); }
    res.writeHead(200, {"Content-Type": mime[path.extname(p)] || "application/octet-stream"});
    res.end(b);
  });
});

(async () => {
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  const base = "http://127.0.0.1:" + server.address().port;
  const browser = await chromium.launch({headless: true, args: ["--no-sandbox"]});
  try {
    const page = await browser.newPage({locale: "de-DE", viewport: {width: 390, height: 844}});
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    page.on("dialog", d => d.accept());
    await page.route("**/*", route => {
      const url = route.request().url();
      return url.startsWith(base + "/") ? route.continue() : route.abort();
    });
    await page.addInitScript(() => {
      window.__plays = [];
      class FakeAudio {
        constructor() { this.preload = ""; this._src = ""; this.onended = null; this.onerror = null; this.onplaying = null; }
        set src(v) { this._src = v; }
        get src() { return this._src; }
        setAttribute() {}
        removeAttribute(name) { if (name === "src") this._src = ""; }
        pause() {}
        load() {}
        play() {
          window.__plays.push(this.src);
          queueMicrotask(() => {
            if (typeof this.onplaying === "function") this.onplaying();
            if (typeof this.onended === "function") this.onended();
          });
          return Promise.resolve();
        }
      }
      window.Audio = FakeAudio;
    });
    await page.goto(base + "/deutsch/b1-pruefung.html");
    assert.deepEqual(await page.locator("main section a").evaluateAll(as => as.map(a => a.getAttribute("href"))), [
      "pruefungssaetze/dtz-1/", "pruefungssaetze/dtz-2/", "pruefungssaetze/telc-1/", "pruefungssaetze/telc-2/", "pruefungssaetze/goethe-1/", "pruefungssaetze/goethe-2/"
    ]);
    const titel = await page.locator("#b1-hoerdialoge article").evaluateAll(as => as.map(a => a.dataset.title));
    assert.deepEqual(titel, ["Sport", "Fahrrad-Reparatur", "Treffen im Park", "Bibliothek", "Paket", "Restaurant-Reservierung", "Zugverspätung", "Kino"]);
    await page.getByRole("button", {name: "Restaurant-Reservierung abspielen"}).click();
    await page.waitForFunction(() => window.__plays.length === 4);
    const gehoert = await page.evaluate(() => window.__plays.map(src => {
      const url = new URL(src);
      return {text: url.searchParams.get("text"), voice: url.searchParams.get("voice")};
    }));
    const erwartet = await page.evaluate(() => window.SDB1HoerDialoge.find(d => d.title === "Restaurant-Reservierung").turns.map(([voice, text]) => ({text, voice})));
    assert.deepEqual(gehoert, erwartet);
    assert.deepEqual(gehoert.map(t => t.voice), ["de-DE-ConradNeural", "de-DE-KatjaNeural", "de-DE-ConradNeural", "de-DE-KatjaNeural"]);
    const sport = page.locator('article[data-title="Sport"]');
    await sport.getByLabel("Er ist krank.").click();
    await sport.getByRole("button", {name: "Sport Antwort prüfen"}).click();
    assert.equal(await sport.locator(".antwort").textContent(), "Noch nicht. Die passende Antwort lautet: Er muss arbeiten.");
    await sport.getByLabel("Er muss arbeiten.").click();
    await sport.getByRole("button", {name: "Sport Antwort prüfen"}).click();
    assert.equal(await sport.locator(".antwort").textContent(), "Richtig.");
    const still = await browser.newPage({locale: "de-DE", viewport: {width: 390, height: 844}});
    const stillErrors = [];
    still.on("pageerror", e => stillErrors.push(e.message));
    await still.route("**/*", route => route.request().url().startsWith(base + "/") ? route.continue() : route.abort());
    await still.addInitScript(() => {
      delete window.speechSynthesis;
      window.Audio = class {
        constructor() { this.preload = ""; this.src = ""; this.onended = null; this.onerror = null; this.onplaying = null; }
        setAttribute() {}
        removeAttribute(name) { if (name === "src") this.src = ""; }
        pause() {}
        load() {}
        play() { return Promise.reject(new Error("kein ton")); }
      };
    });
    await still.goto(base + "/deutsch/b1-pruefung.html");
    const bibliothek = still.locator('article[data-title="Bibliothek"]');
    await bibliothek.getByLabel("Einen Monat").click();
    await bibliothek.getByRole("button", {name: "Bibliothek Antwort prüfen"}).click();
    await bibliothek.getByRole("button", {name: "Bibliothek abspielen"}).click();
    const hinweis = bibliothek.locator(".ton-hinweis");
    await hinweis.filter({hasText: "Audio ist auf diesem Gerät nicht verfügbar."}).waitFor();
    assert.equal(await bibliothek.locator(".antwort").textContent(), "Noch nicht. Die passende Antwort lautet: Eine Woche.");
    await still.evaluate(() => {
      window.SpeechSynthesisUtterance = function () { this.onstart = null; this.onend = null; this.onerror = null; };
      window.speechSynthesis = {
        speaking: false, pending: false, paused: false,
        getVoices: () => [], cancel() {}, resume() {},
        speak(u) { if (typeof u.onstart === "function") u.onstart(); if (typeof u.onend === "function") u.onend(); }
      };
    });
    await bibliothek.getByRole("button", {name: "Bibliothek abspielen"}).click();
    await still.waitForFunction(() => document.querySelector('article[data-title="Bibliothek"] .ton-hinweis').textContent === "");
    assert.equal(await bibliothek.locator(".antwort").textContent(), "Noch nicht. Die passende Antwort lautet: Eine Woche.");
    assert.deepEqual(stillErrors, []);
    await still.close();
    for (const width of [390, 1280]) {
      await page.setViewportSize({width, height: 900});
      const ueberstand = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert.ok(ueberstand <= 2, "Überstand bei " + width + "px");
    }
    assert.deepEqual(errors, []);
    console.log("B1 Hördialoge: OK");
  } finally {
    await browser.close();
    server.close();
  }
})().catch(e => { console.error(e); process.exit(1); });
