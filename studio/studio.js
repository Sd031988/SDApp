/* =====================================================================
   SD Code-Studio (online) – professioneller Code-Editor im Browser
   Projekte liegen im Browser-Speicher (IndexedDB). Webseiten laufen isoliert.
   Python bevorzugt Pyodide; andere Programme laufen nach Zustimmung über wandbox.org.
   ===================================================================== */
'use strict';
const $ = id => document.getElementById(id);
const esc = t => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const store = { get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* voll */ } } };
const CM_BASE = 'https://cdnjs.cloudflare.com/ajax/libs/codemirror/5.65.16/';
const S = { p: null, tabs: [], aktiv: null, docs: {}, cm: null, ta: null, offen: new Set(), swBereit: false, problemeVorschau: [], problemeProgramm: [], problemeAnalyse: [], visuellerModus: false, konsole: [], frei: false };

/* ---------------- Speicher ---------------- */
let dbP = null;
let dbVerbunden = null;
function db() {
  if (!dbP) dbP = new Promise((ok, nein) => { const r = indexedDB.open('sdCodeStudio', 1);
    r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains('projekte')) r.result.createObjectStore('projekte', { keyPath: 'name' }); };
    r.onsuccess = () => { dbVerbunden = r.result; dbVerbunden.onclose = () => { if (dbVerbunden === r.result) dbVerbunden = null; }; ok(r.result); };
    r.onerror = () => nein(r.error); });
  return dbP;
}
async function dbTx(modus, fn) { const d = await db(); return new Promise((ok, nein) => { const t = d.transaction('projekte', modus); const os = t.objectStore('projekte'); let erg; const q = fn(os); if (q) q.onsuccess = () => { erg = q.result; }; t.oncomplete = () => ok(erg); t.onerror = () => nein(t.error); t.onabort = () => nein(t.error); }); }
const projAlle = () => dbTx('readonly', os => os.getAll());
const projLesen = name => dbTx('readonly', os => os.get(name));
const projSchreiben = p => { p.t = Date.now(); return dbTx('readwrite', os => os.put(p)); };
const projLoeschen = name => dbTx('readwrite', os => os.delete(name));

/* ---------------- kleine Helfer ---------------- */
function toast(t) { let n = $('toast'); n.textContent = t; n.classList.add('an'); clearTimeout(n._t); n._t = setTimeout(() => n.classList.remove('an'), 3000); }
function einst() { return store.get('sdStudioEinst', {}); }
function einstSetzen(k, v) { const e = einst(); e[k] = v; store.set('sdStudioEinst', e); }
function slug(t) { return String(t || '').trim().toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '') || 'projekt'; }
function sicherPfad(p) { p = String(p || '').replace(/\\/g, '/').replace(/^\/+/, '').replace(/\/{2,}/g, '/').trim(); if (!p || p.split('/').some(x => x === '..' || x === '.')) return null; return p; }
function istBinaer(inhalt) { return typeof inhalt === 'string' && /^data:(?!text\/)[^,]*;base64,/.test(inhalt); }
function icon(p) { return /\.html?$/i.test(p) ? '🌐' : /\.(css|scss|less)$/i.test(p) ? '🎨' : /\.py$/i.test(p) ? '🐍' : /\.(m?js|jsx)$/i.test(p) ? '🟨' : /\.(ts|tsx)$/i.test(p) ? '🔷' : /\.json$/i.test(p) ? '🧩' : /\.(md|txt)$/i.test(p) ? '📄' : /\.(png|jpe?g|gif|webp|svg|ico|avif|jxl)$/i.test(p) ? '🖼' : /\.(c|cc|cpp|h|hpp)$/i.test(p) ? '⚙️' : /\.java$/i.test(p) ? '☕' : /\.cs$/i.test(p) ? '🟪' : /\.rs$/i.test(p) ? '🦀' : /\.go$/i.test(p) ? '🐹' : /\.(mp3|wav|ogg)$/i.test(p) ? '🎵' : '📃'; }
function modus(p) { const e = (p.split('.').pop() || '').toLowerCase();
  return { html: 'htmlmixed', htm: 'htmlmixed', svg: 'xml', xml: 'xml', vue: 'htmlmixed', css: 'css', scss: 'text/x-scss', less: 'text/x-less', js: 'javascript', mjs: 'javascript', jsx: 'jsx', json: { name: 'javascript', json: true },
    ts: 'text/typescript', tsx: 'text/typescript-jsx', py: 'python', c: 'text/x-csrc', h: 'text/x-csrc', cc: 'text/x-c++src', cpp: 'text/x-c++src', hpp: 'text/x-c++src', cs: 'text/x-csharp', java: 'text/x-java', kt: 'text/x-kotlin',
    rs: 'rust', go: 'go', md: 'markdown', sql: 'sql', sh: 'shell', yml: 'yaml', yaml: 'yaml', toml: 'toml', php: 'php' }[e] || 'text/plain'; }
function sprachName(p) { const e = (p || '').split('.').pop().toLowerCase(); return { html: 'HTML', htm: 'HTML', css: 'CSS', scss: 'SCSS', js: 'JavaScript', mjs: 'JavaScript', jsx: 'JSX', ts: 'TypeScript', tsx: 'TSX', json: 'JSON', py: 'Python', c: 'C', h: 'C', cc: 'C++', cpp: 'C++', hpp: 'C++', cs: 'C#', java: 'Java', rs: 'Rust', go: 'Go', md: 'Markdown', svg: 'SVG', xml: 'XML', txt: 'Text', sql: 'SQL', yml: 'YAML', yaml: 'YAML', php: 'PHP', kt: 'Kotlin' }[e] || 'Text'; }

/* ---------------- Vorlagen ---------------- */
const STIL_MODERN = `:root {
  --farbe: #6d28d9;
  --farbe2: #db2777;
  --text: #1f2937;
  --grau: #6b7280;
  --hell: #f8fafc;
}
* { box-sizing: border-box; }
body { margin: 0; font-family: system-ui, "Segoe UI", sans-serif; color: var(--text); background: var(--hell); line-height: 1.6; }
.leiste { display: flex; justify-content: space-between; align-items: center; padding: 18px 6vw; }
.logo { font-weight: 800; font-size: 1.3rem; color: var(--farbe); text-decoration: none; }
nav a { margin-left: 22px; color: var(--text); text-decoration: none; }
nav a:hover { color: var(--farbe); }
.held { padding: 12vh 6vw; background: linear-gradient(135deg, var(--farbe), var(--farbe2)); color: white; }
.held h1 { font-size: clamp(2.2rem, 6vw, 4rem); line-height: 1.1; margin: 0 0 16px; max-width: 14ch; }
.held p { font-size: 1.2rem; max-width: 45ch; opacity: .92; }
.knopf { display: inline-block; margin-top: 18px; padding: 14px 26px; border-radius: 999px; background: white; color: var(--farbe); font-weight: 700; text-decoration: none; transition: transform .2s; }
.knopf:hover { transform: translateY(-2px); }
.raster { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 22px; padding: 8vh 6vw; }
.karte { background: white; border-radius: 18px; padding: 26px; box-shadow: 0 10px 30px rgba(0, 0, 0, .06); }
.karte span { font-size: 2rem; }
footer { text-align: center; padding: 30px; color: var(--grau); }
@media (max-width: 600px) { nav { display: none; } }
`;
const VORLAGEN = [
  { id: 'web', label: '🌐 Webseite', info: 'HTML + CSS + JavaScript', haupt: 'index.html', dateien: {
    'index.html': '<!doctype html>\n<html lang="de">\n<head>\n  <meta charset="utf-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1">\n  <title>Meine Seite</title>\n  <link rel="stylesheet" href="style.css">\n</head>\n<body>\n  <header class="leiste">\n    <a class="logo" href="#">● Meine Seite</a>\n    <nav><a href="#angebot">Angebot</a><a href="#kontakt">Kontakt</a></nav>\n  </header>\n  <section class="held">\n    <h1>Willkommen auf meiner Seite</h1>\n    <p>Hier steht, was du anbietest – kurz, klar und freundlich.</p>\n    <a class="knopf" id="knopf" href="#angebot">Mehr erfahren</a>\n  </section>\n  <section class="raster" id="angebot">\n    <div class="karte"><span>⚡</span><h3>Schnell</h3><p>Lädt in Sekunden.</p></div>\n    <div class="karte"><span>📱</span><h3>Fürs Handy</h3><p>Sieht überall gut aus.</p></div>\n    <div class="karte"><span>💜</span><h3>Mit Liebe</h3><p>Gemacht mit dem SD Code-Studio.</p></div>\n  </section>\n  <footer id="kontakt">© <span id="jahr"></span> Meine Seite</footer>\n  <script src="script.js"></script>\n</body>\n</html>\n',
    'style.css': STIL_MODERN,
    'script.js': 'document.getElementById("jahr").textContent = new Date().getFullYear();\n\ndocument.getElementById("knopf").addEventListener("click", () => {\n  console.log("Knopf geklickt!");\n});\n' } },
  { id: 'landing', label: '🚀 Landingpage (Produkt)', info: 'Startbereich, Vorteile, Preise, FAQ', haupt: 'index.html', dateien: {
    'index.html': '<!doctype html>\n<html lang="de">\n<head>\n  <meta charset="utf-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1">\n  <title>Produkt</title>\n  <link rel="stylesheet" href="style.css">\n</head>\n<body>\n  <header class="leiste"><a class="logo" href="#">◆ Produkt</a><nav><a href="#vorteile">Vorteile</a><a href="#preise">Preise</a><a href="#faq">FAQ</a></nav></header>\n  <section class="held">\n    <h1>Die einfachste Art, mehr zu schaffen</h1>\n    <p>Ein Satz, der erklärt, warum dein Produkt das Leben leichter macht.</p>\n    <a class="knopf" href="#preise">Jetzt starten</a>\n  </section>\n  <section class="raster" id="vorteile">\n    <div class="karte"><span>🎯</span><h3>Klar</h3><p>Ohne Schnickschnack.</p></div>\n    <div class="karte"><span>🔒</span><h3>Sicher</h3><p>Deine Daten bleiben deine.</p></div>\n    <div class="karte"><span>🤝</span><h3>Hilfsbereit</h3><p>Wir antworten schnell.</p></div>\n  </section>\n  <section class="raster" id="preise">\n    <div class="karte preis"><h3>Start</h3><b>0 €</b><p>Zum Ausprobieren</p></div>\n    <div class="karte preis beliebt"><h3>Plus</h3><b>9 €</b><p>Für die meisten</p></div>\n    <div class="karte preis"><h3>Team</h3><b>29 €</b><p>Für Firmen</p></div>\n  </section>\n  <section class="faq" id="faq">\n    <h2>Häufige Fragen</h2>\n    <details><summary>Kann ich jederzeit kündigen?</summary><p>Ja, mit einem Klick.</p></details>\n    <details><summary>Gibt es eine App?</summary><p>Die Seite funktioniert auf jedem Handy.</p></details>\n  </section>\n  <footer>© Produkt</footer>\n</body>\n</html>\n',
    'style.css': STIL_MODERN + '.preis b { font-size: 2.4rem; display: block; }\n.beliebt { outline: 3px solid var(--farbe); transform: scale(1.03); }\n.faq { max-width: 720px; margin: 0 auto; padding: 4vh 6vw 10vh; }\ndetails { background: white; border-radius: 12px; padding: 14px 18px; margin: 10px 0; box-shadow: 0 4px 14px rgba(0,0,0,.05); }\nsummary { cursor: pointer; font-weight: 600; }\n' } },
  { id: 'portfolio', label: '👤 Portfolio / Lebenslauf', info: 'Über mich, Projekte, Kontakt', haupt: 'index.html', dateien: {
    'index.html': '<!doctype html>\n<html lang="de">\n<head>\n  <meta charset="utf-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1">\n  <title>Mein Portfolio</title>\n  <link rel="stylesheet" href="style.css">\n</head>\n<body>\n  <main class="seite">\n    <img class="foto" src="foto.svg" alt="Foto">\n    <h1>Dein Name</h1>\n    <p class="rolle">Webdesigner · Entwickler</p>\n    <p>Ein paar Sätze über dich: was du machst, was dich begeistert.</p>\n    <h2>Projekte</h2>\n    <ul class="projekte" id="projekte"></ul>\n    <a class="knopf" href="mailto:name@beispiel.de">Kontakt aufnehmen</a>\n  </main>\n  <script src="script.js"></script>\n</body>\n</html>\n',
    'style.css': 'body { margin: 0; font-family: Georgia, serif; background: #faf7f2; color: #2d2a26; }\n.seite { max-width: 680px; margin: 0 auto; padding: 8vh 24px; text-align: center; }\n.foto { width: 140px; height: 140px; border-radius: 50%; }\nh1 { font-size: 2.6rem; margin: 16px 0 0; }\n.rolle { color: #b45309; font-family: system-ui, sans-serif; letter-spacing: .08em; text-transform: uppercase; font-size: .85rem; }\n.projekte { list-style: none; padding: 0; text-align: left; }\n.projekte li { background: white; border-radius: 12px; padding: 14px 18px; margin: 10px 0; box-shadow: 0 4px 14px rgba(0,0,0,.05); }\n.knopf { display: inline-block; margin-top: 20px; padding: 12px 24px; border-radius: 10px; background: #2d2a26; color: white; text-decoration: none; font-family: system-ui, sans-serif; }\n',
    'script.js': 'const projekte = [\n  { name: "Webseite für ein Café", jahr: 2026 },\n  { name: "Online-Shop", jahr: 2025 },\n  { name: "Handy-App", jahr: 2025 }\n];\n\ndocument.getElementById("projekte").innerHTML = projekte\n  .map(p => `<li><b>${p.name}</b> · ${p.jahr}</li>`)\n  .join("");\n',
    'foto.svg': '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#f59e0b"/><stop offset="1" stop-color="#db2777"/></linearGradient></defs><rect width="100" height="100" fill="url(#g)"/><circle cx="50" cy="40" r="18" fill="#fff" opacity=".9"/><path d="M18 92c4-20 18-28 32-28s28 8 32 28" fill="#fff" opacity=".9"/></svg>\n' } },
  { id: 'spiel', label: '🎮 Spiel (Canvas)', info: 'Fang-den-Punkt mit Punkten', haupt: 'index.html', dateien: {
    'index.html': '<!doctype html>\n<html lang="de">\n<head>\n  <meta charset="utf-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1">\n  <title>Mini-Spiel</title>\n  <style>\n    body { margin: 0; background: #0f172a; color: white; font-family: system-ui; display: grid; place-items: center; height: 100vh; }\n    canvas { background: #1e293b; border-radius: 16px; max-width: 95vw; touch-action: none; }\n  </style>\n</head>\n<body>\n  <div>\n    <h2>Punkte: <span id="punkte">0</span></h2>\n    <canvas id="feld" width="480" height="360"></canvas>\n  </div>\n  <script src="spiel.js"></script>\n</body>\n</html>\n',
    'spiel.js': 'const feld = document.getElementById("feld");\nconst ctx = feld.getContext("2d");\nlet ziel = neuesZiel(), punkte = 0;\n\nfunction neuesZiel() {\n  return { x: 30 + Math.random() * 420, y: 30 + Math.random() * 300, r: 22 };\n}\n\nfeld.addEventListener("pointerdown", e => {\n  const b = feld.getBoundingClientRect();\n  const x = (e.clientX - b.left) * feld.width / b.width;\n  const y = (e.clientY - b.top) * feld.height / b.height;\n  if (Math.hypot(x - ziel.x, y - ziel.y) < ziel.r) {\n    punkte++;\n    document.getElementById("punkte").textContent = punkte;\n    ziel = neuesZiel();\n  }\n});\n\nfunction malen(t) {\n  ctx.clearRect(0, 0, feld.width, feld.height);\n  const puls = Math.sin(t / 200) * 4;\n  ctx.beginPath();\n  ctx.arc(ziel.x, ziel.y, ziel.r + puls, 0, Math.PI * 2);\n  ctx.fillStyle = "#f472b6";\n  ctx.fill();\n  requestAnimationFrame(malen);\n}\nrequestAnimationFrame(malen);\n' } },
  { id: 'app', label: '🧮 Kleine App (Rechner)', info: 'Formular + JavaScript-Logik', haupt: 'index.html', dateien: {
    'index.html': '<!doctype html>\n<html lang="de">\n<head>\n  <meta charset="utf-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1">\n  <title>Trinkgeld-Rechner</title>\n  <link rel="stylesheet" href="style.css">\n</head>\n<body>\n  <form class="app" id="form">\n    <h1>💶 Trinkgeld-Rechner</h1>\n    <label>Rechnung (€) <input id="betrag" type="number" step="0.01" value="42"></label>\n    <label>Trinkgeld <input id="prozent" type="range" min="0" max="25" value="10"> <b id="pz">10 %</b></label>\n    <label>Personen <input id="personen" type="number" min="1" value="2"></label>\n    <output id="ergebnis"></output>\n  </form>\n  <script src="app.js"></script>\n</body>\n</html>\n',
    'style.css': 'body { margin: 0; min-height: 100vh; display: grid; place-items: center; font-family: system-ui; background: linear-gradient(135deg, #a7f3d0, #93c5fd); }\n.app { background: white; padding: 28px; border-radius: 20px; width: min(380px, 92vw); display: grid; gap: 14px; box-shadow: 0 20px 50px rgba(0,0,0,.15); }\nlabel { display: grid; gap: 6px; font-weight: 600; }\ninput[type=number] { font-size: 1.1rem; padding: 10px; border-radius: 10px; border: 1px solid #cbd5e1; }\noutput { font-size: 1.4rem; background: #f1f5f9; border-radius: 12px; padding: 14px; text-align: center; }\n',
    'app.js': 'const $ = id => document.getElementById(id);\n\nfunction rechnen() {\n  const betrag = parseFloat($("betrag").value) || 0;\n  const prozent = parseInt($("prozent").value, 10);\n  const personen = Math.max(1, parseInt($("personen").value, 10) || 1);\n  const gesamt = betrag * (1 + prozent / 100);\n  $("pz").textContent = prozent + " %";\n  $("ergebnis").textContent = `Pro Person: ${(gesamt / personen).toFixed(2)} €`;\n}\n\n$("form").addEventListener("input", rechnen);\nrechnen();\n' } },
  { id: 'python', label: '🐍 Python-Programm', info: 'läuft online über wandbox.org', haupt: 'main.py', dateien: { 'main.py': 'def main():\n    namen = ["Anna", "Ben", "Cem"]\n    for i, name in enumerate(namen, 1):\n        print(f"{i}. Hallo {name}!")\n\n\nif __name__ == "__main__":\n    main()\n' } },
  { id: 'cpp', label: '⚙️ C++-Programm', info: 'läuft online über wandbox.org', haupt: 'main.cpp', dateien: { 'main.cpp': '#include <iostream>\n#include <vector>\n\nint main() {\n    std::vector<int> zahlen{3, 1, 4, 1, 5};\n    int summe = 0;\n    for (int z : zahlen) summe += z;\n    std::cout << "Summe: " << summe << std::endl;\n    return 0;\n}\n' } },
  { id: 'java', label: '☕ Java-Programm', info: 'läuft online über wandbox.org', haupt: 'Main.java', dateien: { 'Main.java': 'public class Main {\n    public static void main(String[] args) {\n        for (int i = 1; i <= 3; i++) {\n            System.out.println("Hallo aus Java " + i);\n        }\n    }\n}\n' } },
  { id: 'csharp', label: '🟪 C#-Programm', info: 'läuft online über wandbox.org', haupt: 'Program.cs', dateien: { 'Program.cs': 'using System;\n\nclass Program {\n    static void Main() {\n        Console.WriteLine("Hallo aus C#!");\n    }\n}\n' } },
  { id: 'rust', label: '🦀 Rust-Programm', info: 'läuft online über wandbox.org', haupt: 'src/main.rs', dateien: { 'src/main.rs': 'fn main() {\n    let zahlen = vec![1, 2, 3];\n    let summe: i32 = zahlen.iter().sum();\n    println!("Rust sagt: {}", summe);\n}\n' } },
  { id: 'go', label: '🐹 Go-Programm', info: 'läuft online über wandbox.org', haupt: 'main.go', dateien: { 'main.go': 'package main\n\nimport "fmt"\n\nfunc main() {\n\tfmt.Println("Hallo aus Go!")\n}\n' } },
  { id: 'leer', label: '📄 Leeres Projekt', info: 'ohne Dateien', haupt: null, dateien: {} }
];

/* ---------------- Projekte ---------------- */
async function projektOeffnen(name, datei, optionen) {
  // Offene Editor-Änderungen müssen vor dem Projektwechsel dauerhaft
  // gespeichert sein; bei einem Fehler bleibt das aktuelle Projekt offen.
  // Auch ein bereits angestoßener Speichervorgang muss fertig sein, sonst
  // liest der Wechsel eine Revision, die gleich danach überschrieben wird.
  if (S.p) {
    try { await (S.geaendert ? speichernJetzt() : speicherKette); }
    catch (err) {
      if (S.geaendert && !speicherFehlerIstKonflikt(err)) { toast('Projektwechsel abgebrochen: Änderungen konnten nicht gespeichert werden.'); return; }
    }
    if (S.geaendert) {
      try { await speichernJetzt(); }
      catch (err) {
        if (!speicherFehlerIstKonflikt(err)) { toast('Projektwechsel abgebrochen: Änderungen konnten nicht gespeichert werden.'); return; }
      }
    }
  }
  const p = await projLesen(name); if (!p) { toast('Projekt nicht gefunden'); return; }
  S.p = p; S.visuellerModus=false; if($('visTextBtn')){$('visTextBtn').classList.remove('an');$('visTextBtn').setAttribute('aria-pressed','false');}
  S.tabs = []; S.docs = {}; S.aktiv = null; S.problemeVorschau = []; S.problemeProgramm = []; S.problemeAnalyse = []; diagnoseAktualisieren();
  if (Object.prototype.hasOwnProperty.call(p,'kiQuelle')) {
    // Stop any earlier preview immediately; the AI copy must remain inactive until ▶ Run.
    const frame=$('frame');frame.removeAttribute('src');frame.srcdoc='';frame.setAttribute('sandbox','allow-scripts allow-forms');
  }
  if ($('studioStart')) studioStartSchliessen();
  if ($('kopfProjektName')) $('kopfProjektName').textContent=name;
  store.set('sdStudioRecent',[name,...store.get('sdStudioRecent',[]).filter(n=>n!==name)].slice(0,5));
  store.set('sdStudioLetztes', name); $('projektName').textContent = name;
  const dat = Object.keys(p.dateien).sort();
  const haupt = datei && p.dateien[datei] != null ? datei : (p.haupt && p.dateien[p.haupt] != null ? p.haupt : dat.find(d => /(^|\/)index\.html$/.test(d)) || dat.find(d => !istBinaer(p.dateien[d])) || null);
  S.offen = new Set(dat.map(d => d.split('/').slice(0, -1).join('/')).filter(Boolean).map(o => o.split('/')[0]));
  baum(); if (haupt) dateiOeffnen(haupt); else { editorLeer(); }
  tabsZeigen(); status(); projektListe();
  // Imported AI code must not execute automatically when a fresh project copy opens.
  if (istWebProjekt() && !(optionen && optionen.keineAutoVorschau) && !Object.prototype.hasOwnProperty.call(S.p,'kiQuelle')) vorschau(true); else { $('vorschau').hidden = true; }
}
async function projektNeu(vorlageId, nameVorschlag) {
  const v = VORLAGEN.find(x => x.id === vorlageId) || VORLAGEN[0];
  let name = (prompt('Name des neuen Projekts (' + v.label.replace(/^\S+\s/, '') + '):', nameVorschlag || slug(v.label.replace(/^\S+\s/, '')) ) || '').trim();
  if (!name) return; name = name.replace(/[\/\\<>:"|?*]+/g, '-');
  if (await projLesen(name)) { if (!confirm('„' + name + '“ gibt es schon. Trotzdem überschreiben?')) return; }
  await projSchreiben({ name, dateien: JSON.parse(JSON.stringify(v.dateien)), haupt: v.haupt, versionen: [], erstellt: Date.now() });
  await projektOeffnen(name); ausgabe('＋ Projekt „' + name + '“ angelegt (' + v.label + '). ▶ Ausführen oder F5 startet es.');
}
/* ---------------- Firmen-Vorlagen (fertige, professionelle One-Page-Webseiten) ---------------- */
const FIRMEN = [
  { id: 'cafe', name: 'Café', emoji: '☕', titel: 'Café Sonnenschein', slogan: 'Frisch gerösteter Kaffee, hausgemachter Kuchen und ein Lächeln.', a: '#7c4a2d', b: '#d97706', hell: '#fdf6ee', schrift: 'Georgia, "Times New Roman", serif',
    leistungen: [['☕', 'Kaffee-Spezialitäten', 'Espresso, Cappuccino, Flat White', 'ab 2,50 €'], ['🍰', 'Hausgemachter Kuchen', 'Jeden Tag frisch gebacken', 'ab 3,20 €'], ['🥐', 'Frühstück', 'Bis 12 Uhr, auch vegan', 'ab 6,90 €']],
    galerie: ['☕', '🍰', '🥐', '🫖', '🧁', '🍪'], zeiten: [['Mo–Fr', '07:30', '18:00'], ['Sa', '08:00', '17:00'], ['So', '09:00', '16:00']], knopf: 'Tisch reservieren' },
  { id: 'friseur', name: 'Friseur', emoji: '💇', titel: 'Salon Schnitt & Stil', slogan: 'Dein neuer Look – mit Zeit, Beratung und Liebe zum Detail.', a: '#111827', b: '#db2777', hell: '#fdf2f8', schrift: '"Segoe UI", system-ui, sans-serif',
    leistungen: [['✂️', 'Damenschnitt', 'Waschen, Schneiden, Föhnen', 'ab 39 €'], ['💈', 'Herrenschnitt', 'Inklusive Bartpflege', 'ab 24 €'], ['🎨', 'Farbe & Strähnen', 'Individuelle Beratung', 'ab 59 €']],
    galerie: ['💇', '💈', '✂️', '💅', '🪮', '✨'], zeiten: [['Di–Fr', '09:00', '19:00'], ['Sa', '08:00', '14:00']], knopf: 'Termin buchen' },
  { id: 'handwerk', name: 'Handwerker', emoji: '🔧', titel: 'Meisterbetrieb Müller', slogan: 'Sanitär, Heizung und Reparaturen – schnell, sauber, zuverlässig.', a: '#1e3a8a', b: '#f59e0b', hell: '#f8fafc', schrift: '"Segoe UI", system-ui, sans-serif',
    leistungen: [['🚿', 'Badsanierung', 'Planung bis Fertigstellung', 'Angebot'], ['🔥', 'Heizung', 'Wartung und Notdienst', 'ab 89 €'], ['🔧', 'Reparaturen', 'Kleine und große Aufträge', 'ab 49 €']],
    galerie: ['🔧', '🚿', '🔥', '🛠️', '🏠', '⚡'], zeiten: [['Mo–Fr', '07:00', '17:00'], ['Notdienst', '00:00', '23:59']], knopf: 'Angebot anfragen' },
  { id: 'restaurant', name: 'Restaurant', emoji: '🍝', titel: 'Trattoria Bella', slogan: 'Echte italienische Küche – wie bei Nonna zu Hause.', a: '#14532d', b: '#dc2626', hell: '#fffbeb', schrift: '"Palatino Linotype", Palatino, Georgia, serif',
    leistungen: [['🍕', 'Pizza aus dem Steinofen', 'Teig 48 Stunden gereift', 'ab 9,50 €'], ['🍝', 'Pasta fresca', 'Täglich frisch gemacht', 'ab 11,90 €'], ['🍷', 'Weine', 'Aus kleinen Weingütern', 'ab 5,50 €']],
    galerie: ['🍕', '🍝', '🍷', '🥗', '🍮', '🫒'], zeiten: [['Di–Sa', '17:00', '23:00'], ['So', '12:00', '22:00']], knopf: 'Tisch reservieren' },
  { id: 'foto', name: 'Fotograf', emoji: '📷', titel: 'Lichtblick Fotografie', slogan: 'Hochzeiten, Porträts und Firmenfotos, die Geschichten erzählen.', a: '#0f172a', b: '#a855f7', hell: '#faf5ff', schrift: '"Segoe UI", system-ui, sans-serif',
    leistungen: [['💍', 'Hochzeit', 'Ganzer Tag, alle Bilder bearbeitet', 'ab 1.290 €'], ['🙂', 'Porträt', '1 Stunde Shooting, 10 Bilder', 'ab 149 €'], ['🏢', 'Business', 'Team- und Produktfotos', 'Angebot']],
    galerie: ['📷', '💍', '🌅', '🌸', '🏙️', '🎞️'], zeiten: [['Termine', '09:00', '20:00']], knopf: 'Shooting anfragen' },
  { id: 'praxis', name: 'Praxis', emoji: '🩺', titel: 'Physiotherapie am Park', slogan: 'Wieder schmerzfrei bewegen – mit Zeit für dich.', a: '#0f766e', b: '#38bdf8', hell: '#f0fdfa', schrift: '"Segoe UI", system-ui, sans-serif',
    leistungen: [['🦴', 'Krankengymnastik', 'Alle Kassen und privat', 'Rezept'], ['💆', 'Massage', 'Klassisch und Faszien', 'ab 35 €'], ['🏃', 'Training', 'Rücken und Haltung', 'ab 25 €']],
    galerie: ['🩺', '🦴', '💆', '🏃', '🧘', '🌿'], zeiten: [['Mo–Do', '08:00', '19:00'], ['Fr', '08:00', '15:00']], knopf: 'Termin vereinbaren' },
  { id: 'verein', name: 'Verein', emoji: '⚽', titel: 'SV Grün-Weiß 1920', slogan: 'Sport, Gemeinschaft und Spaß – für alle Altersgruppen.', a: '#166534', b: '#facc15', hell: '#f7fee7', schrift: '"Trebuchet MS", Verdana, sans-serif',
    leistungen: [['⚽', 'Fußball', 'Bambini bis Senioren', 'ab 8 €/Monat'], ['🏓', 'Tischtennis', 'Training Di und Do', 'ab 6 €/Monat'], ['🎉', 'Vereinsleben', 'Feste, Ausflüge, Turniere', 'inklusive']],
    galerie: ['⚽', '🏆', '🏓', '🎉', '👟', '🥅'], zeiten: [['Training', '17:00', '21:00']], knopf: 'Probetraining' },
  { id: 'hochzeit', name: 'Hochzeit / Event', emoji: '💍', titel: 'Anna & Ben', slogan: 'Wir heiraten! Feiert mit uns am 12. Juni.', a: '#9d174d', b: '#f9a8d4', hell: '#fff1f2', schrift: 'Georgia, "Times New Roman", serif',
    leistungen: [['⛪', 'Trauung', '14:00 Uhr, Stadtkirche', ''], ['🥂', 'Empfang', '15:30 Uhr im Garten', ''], ['💃', 'Feier', 'Ab 18:00 Uhr mit Musik', '']],
    galerie: ['💍', '💐', '🥂', '🎂', '💃', '📸'], zeiten: [], knopf: 'Zusage geben' },
  { id: 'shop', name: 'Laden / Shop', emoji: '🛍️', titel: 'Kleiner Laden', slogan: 'Schöne Dinge aus der Region – handverlesen für dich.', a: '#7c2d12', b: '#fb923c', hell: '#fff7ed', schrift: '"Segoe UI", system-ui, sans-serif',
    leistungen: [['🕯️', 'Kerzen', 'Handgegossen aus Bienenwachs', 'ab 8 €'], ['🧺', 'Geschenkkörbe', 'Individuell gepackt', 'ab 25 €'], ['🍯', 'Feinkost', 'Honig, Öle, Gewürze', 'ab 4 €']],
    galerie: ['🛍️', '🕯️', '🧺', '🍯', '🎁', '🌻'], zeiten: [['Mo–Fr', '10:00', '18:30'], ['Sa', '10:00', '16:00']], knopf: 'Jetzt vorbeikommen' },
  { id: 'links', name: 'Link-Seite (Bio)', emoji: '🔗', titel: '@deinname', slogan: 'Alle meine Links an einem Ort.', a: '#4c1d95', b: '#ec4899', hell: '#faf5ff', schrift: '"Segoe UI", system-ui, sans-serif', bio: true,
    leistungen: [['📸', 'Instagram', '', ''], ['▶️', 'YouTube', '', ''], ['🎵', 'TikTok', '', ''], ['✉️', 'E-Mail schreiben', '', '']], galerie: [], zeiten: [], knopf: '' }
];
function firmaDateien(f) {
  const e = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  if (f.bio) return {
    'index.html': '<!doctype html>\n<html lang="de">\n<head>\n  <meta charset="utf-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1">\n  <title>' + e(f.titel) + '</title>\n  <link rel="stylesheet" href="style.css">\n</head>\n<body>\n  <main class="karte">\n    <div class="bild">' + f.emoji + '</div>\n    <h1>' + e(f.titel) + '</h1>\n    <p>' + e(f.slogan) + '</p>\n    <nav class="links">\n' +
      f.leistungen.map(l => '      <a href="#">' + l[0] + ' ' + e(l[1]) + '</a>').join('\n') + '\n    </nav>\n    <footer>Erstellt mit dem SD Code-Studio</footer>\n  </main>\n</body>\n</html>\n',
    'style.css': ':root {\n  --farbe: ' + f.a + ';\n  --farbe2: ' + f.b + ';\n}\n* { box-sizing: border-box; }\nbody { margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 24px; font-family: ' + f.schrift + '; background: linear-gradient(135deg, var(--farbe), var(--farbe2)); color: #fff; }\n.karte { width: min(420px, 100%); text-align: center; }\n.bild { width: 110px; height: 110px; margin: 0 auto 14px; border-radius: 50%; display: grid; place-items: center; font-size: 52px; background: rgba(255,255,255,.2); border: 3px solid rgba(255,255,255,.6); }\nh1 { margin: 0; }\n.links { display: grid; gap: 12px; margin-top: 24px; }\n.links a { display: block; padding: 16px; border-radius: 16px; background: rgba(255,255,255,.95); color: var(--farbe); font-weight: 700; text-decoration: none; transition: transform .2s; }\n.links a:hover { transform: scale(1.03); }\nfooter { margin-top: 30px; opacity: .7; font-size: .85rem; }\n' };
  const zeitenHtml = f.zeiten.length ? '\n  <section class="bereich zeiten" id="zeiten">\n    <h2>Öffnungszeiten</h2>\n    <p class="jetzt" id="jetzt"></p>\n    <table>\n' + f.zeiten.map(z => '      <tr><td>' + e(z[0]) + '</td><td>' + z[1] + ' – ' + z[2] + ' Uhr</td></tr>').join('\n') + '\n    </table>\n  </section>' : '';
  return {
    'index.html': '<!doctype html>\n<html lang="de">\n<head>\n  <meta charset="utf-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1">\n  <title>' + e(f.titel) + '</title>\n  <meta name="description" content="' + e(f.slogan) + '">\n  <link rel="stylesheet" href="style.css">\n</head>\n<body>\n  <header class="leiste">\n    <a class="logo" href="#">' + f.emoji + ' ' + e(f.titel) + '</a>\n    <button class="menue" id="menue" aria-label="Menü">☰</button>\n    <nav id="nav">\n      <a href="#leistungen">' + (f.id === 'hochzeit' ? 'Ablauf' : 'Angebot') + '</a>\n      <a href="#galerie">Galerie</a>\n' + (f.zeiten.length ? '      <a href="#zeiten">Öffnungszeiten</a>\n' : '') + '      <a href="#kontakt">Kontakt</a>\n    </nav>\n  </header>\n\n' +
      '  <section class="held">\n    <div class="held-text">\n      <h1>' + e(f.titel) + '</h1>\n      <p>' + e(f.slogan) + '</p>\n      <a class="knopf" href="#kontakt">' + e(f.knopf) + '</a>\n    </div>\n    <div class="held-bild">' + f.emoji + '</div>\n  </section>\n\n' +
      '  <section class="bereich" id="leistungen">\n    <h2>' + (f.id === 'hochzeit' ? 'Der Ablauf' : 'Unser Angebot') + '</h2>\n    <div class="raster">\n' + f.leistungen.map(l => '      <article class="karte erscheinen">\n        <span class="symbol">' + l[0] + '</span>\n        <h3>' + e(l[1]) + '</h3>\n        <p>' + e(l[2]) + '</p>\n' + (l[3] ? '        <b class="preis">' + e(l[3]) + '</b>\n' : '') + '      </article>').join('\n') + '\n    </div>\n  </section>\n\n' +
      '  <section class="bereich" id="galerie">\n    <h2>Galerie</h2>\n    <div class="galerie">\n' + f.galerie.map((g, i) => '      <div class="kachel erscheinen" style="--i:' + i + '">' + g + '</div>').join('\n') + '\n    </div>\n    <p class="hinweis">Tipp: Ersetze die Symbole durch eigene Fotos – Datei hochladen und &lt;img src="foto.jpg"&gt; einsetzen.</p>\n  </section>\n' + zeitenHtml + '\n\n' +
      '  <section class="bereich kontakt" id="kontakt">\n    <h2>Kontakt</h2>\n    <div class="raster zwei">\n      <div>\n        <p>📍 Musterstraße 1, 69117 Heidelberg</p>\n        <p>📞 <a href="tel:+490000000000">0000 000000</a></p>\n        <p>✉️ <a href="mailto:info@beispiel.de">info@beispiel.de</a></p>\n      </div>\n      <form class="formular" id="formular">\n        <input name="name" placeholder="Dein Name" required>\n        <input name="email" type="email" placeholder="Deine E-Mail" required>\n        <textarea name="nachricht" rows="4" placeholder="Deine Nachricht" required></textarea>\n        <button class="knopf" type="submit">Absenden</button>\n      </form>\n    </div>\n  </section>\n\n' +
      '  <footer>© <span id="jahr"></span> ' + e(f.titel) + ' · <a href="#">Impressum</a> · <a href="#">Datenschutz</a></footer>\n  <script src="script.js"></script>\n</body>\n</html>\n',
    'style.css': ':root {\n  --farbe: ' + f.a + ';\n  --farbe2: ' + f.b + ';\n  --hell: ' + f.hell + ';\n  --text: #1f2937;\n  --schrift: ' + f.schrift + ';\n}\n* { box-sizing: border-box; }\nhtml { scroll-behavior: smooth; }\nbody { margin: 0; font-family: "Segoe UI", system-ui, sans-serif; color: var(--text); background: var(--hell); line-height: 1.6; }\nh1, h2, h3, .logo { font-family: var(--schrift); }\na { color: var(--farbe); }\n\n' +
      '.leiste { position: sticky; top: 0; z-index: 10; display: flex; align-items: center; justify-content: space-between; padding: 14px 6vw; background: rgba(255,255,255,.85); backdrop-filter: blur(10px); box-shadow: 0 1px 0 rgba(0,0,0,.06); }\n.logo { font-weight: 700; font-size: 1.2rem; text-decoration: none; color: var(--farbe); }\nnav a { margin-left: 22px; text-decoration: none; color: var(--text); font-weight: 500; }\nnav a:hover { color: var(--farbe2); }\n.menue { display: none; background: none; border: 0; font-size: 1.6rem; cursor: pointer; }\n\n' +
      '.held { display: grid; grid-template-columns: 1.3fr 1fr; align-items: center; gap: 30px; padding: 10vh 6vw; background: linear-gradient(135deg, var(--farbe), var(--farbe2)); color: #fff; }\n.held h1 { font-size: clamp(2.2rem, 6vw, 4rem); line-height: 1.1; margin: 0 0 14px; }\n.held p { font-size: 1.2rem; opacity: .92; max-width: 40ch; }\n.held-bild { font-size: clamp(6rem, 18vw, 12rem); text-align: center; filter: drop-shadow(0 20px 30px rgba(0,0,0,.3)); animation: schweben 4s ease-in-out infinite; }\n@keyframes schweben { 50% { transform: translateY(-14px); } }\n\n' +
      '.knopf { display: inline-block; margin-top: 16px; padding: 14px 28px; border: 0; border-radius: 999px; background: #fff; color: var(--farbe); font-weight: 700; text-decoration: none; cursor: pointer; font-size: 1rem; box-shadow: 0 8px 20px rgba(0,0,0,.15); transition: transform .2s; }\n.knopf:hover { transform: translateY(-2px); }\n.kontakt .knopf, .formular .knopf { background: var(--farbe); color: #fff; }\n\n' +
      '.bereich { padding: 9vh 6vw; }\n.bereich h2 { font-size: clamp(1.7rem, 4vw, 2.4rem); margin: 0 0 24px; text-align: center; }\n.raster { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 22px; max-width: 1100px; margin: 0 auto; }\n.raster.zwei { grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); align-items: start; }\n.karte { background: #fff; border-radius: 20px; padding: 26px; box-shadow: 0 10px 30px rgba(0,0,0,.06); }\n.symbol { font-size: 2.4rem; }\n.preis { display: inline-block; margin-top: 6px; color: var(--farbe2); font-size: 1.15rem; }\n\n' +
      '.galerie { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 14px; max-width: 1100px; margin: 0 auto; }\n.kachel { aspect-ratio: 1; border-radius: 18px; display: grid; place-items: center; font-size: 3.5rem; background: linear-gradient(135deg, color-mix(in srgb, var(--farbe) 18%, #fff), color-mix(in srgb, var(--farbe2) 28%, #fff)); }\n.hinweis { text-align: center; color: #6b7280; font-size: .9rem; }\n\n' +
      '.zeiten table { margin: 0 auto; border-collapse: collapse; font-size: 1.1rem; background: #fff; border-radius: 16px; overflow: hidden; box-shadow: 0 10px 30px rgba(0,0,0,.06); }\n.zeiten td { padding: 12px 26px; border-bottom: 1px solid #eee; }\n.jetzt { text-align: center; font-weight: 700; }\n.jetzt.offen { color: #16a34a; }\n.jetzt.zu { color: #dc2626; }\n\n' +
      '.formular { display: grid; gap: 12px; }\n.formular input, .formular textarea { padding: 12px 14px; border: 1px solid #d1d5db; border-radius: 12px; font: inherit; }\nfooter { text-align: center; padding: 30px; color: #6b7280; }\n\n' +
      '.erscheinen { opacity: 0; transform: translateY(24px); transition: opacity .6s, transform .6s; transition-delay: calc(var(--i, 0) * 60ms); }\n.erscheinen.da { opacity: 1; transform: none; }\n\n' +
      '@media (max-width: 760px) {\n  .menue { display: block; }\n  nav { display: none; position: absolute; top: 100%; left: 0; right: 0; background: #fff; flex-direction: column; padding: 10px 6vw; box-shadow: 0 10px 20px rgba(0,0,0,.08); }\n  nav.offen { display: flex; }\n  nav a { margin: 8px 0; }\n  .held { grid-template-columns: 1fr; text-align: center; }\n  .held p { margin: 0 auto; }\n}\n',
    'script.js': '// Jahr im Fußbereich\ndocument.getElementById("jahr").textContent = new Date().getFullYear();\n\n// Menü auf dem Handy\nconst nav = document.getElementById("nav");\ndocument.getElementById("menue").addEventListener("click", () => nav.classList.toggle("offen"));\nnav.querySelectorAll("a").forEach(a => a.addEventListener("click", () => nav.classList.remove("offen")));\n\n// Elemente beim Scrollen sanft einblenden\nconst beobachter = new IntersectionObserver(eintraege => {\n  eintraege.forEach(e => { if (e.isIntersecting) e.target.classList.add("da"); });\n}, { threshold: 0.15 });\ndocument.querySelectorAll(".erscheinen").forEach(el => beobachter.observe(el));\n\n' +
      (f.zeiten.length ? '// „Jetzt geöffnet“ anzeigen – Tage: 0 = Sonntag … 6 = Samstag\nconst ZEITEN = ' + JSON.stringify(f.zeiten.map(z => ({ tage: tageAus(z[0]), von: z[1], bis: z[2] }))) + ';\nfunction offenJetzt() {\n  const d = new Date(), tag = d.getDay(), min = d.getHours() * 60 + d.getMinutes();\n  const m = t => { const [h, mm] = t.split(":").map(Number); return h * 60 + mm; };\n  return ZEITEN.some(z => z.tage.includes(tag) && min >= m(z.von) && min <= m(z.bis));\n}\nconst jetzt = document.getElementById("jetzt");\nif (jetzt) {\n  const offen = offenJetzt();\n  jetzt.textContent = offen ? "🟢 Jetzt geöffnet" : "🔴 Gerade geschlossen";\n  jetzt.className = "jetzt " + (offen ? "offen" : "zu");\n}\n\n' : '') +
      '// Kontaktformular: öffnet das E-Mail-Programm (für echtes Versenden einen Formular-Dienst eintragen)\ndocument.getElementById("formular").addEventListener("submit", e => {\n  e.preventDefault();\n  const f = new FormData(e.target);\n  location.href = "mailto:info@beispiel.de?subject=" + encodeURIComponent("Anfrage von " + f.get("name")) + "&body=" + encodeURIComponent(f.get("nachricht") + "\\n\\n" + f.get("email"));\n});\n' };
}
function tageAus(t) { const T = { Mo: 1, Di: 2, Mi: 3, Do: 4, Fr: 5, Sa: 6, So: 0 }; const m = /^(Mo|Di|Mi|Do|Fr|Sa|So)(?:–(Mo|Di|Mi|Do|Fr|Sa|So))?$/.exec(t); if (!m) return [0, 1, 2, 3, 4, 5, 6];
  const r = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'], a = r.indexOf(m[1]), b = m[2] ? r.indexOf(m[2]) : a, aus = []; for (let i = a; ; i = (i + 1) % 7) { aus.push(T[r[i]]); if (i === b) break; } return aus; }
FIRMEN.forEach(f => VORLAGEN.splice(VORLAGEN.length - 1, 0, { id: 'firma-' + f.id, label: f.emoji + ' ' + f.name, info: 'Fertige Firmen-Webseite', haupt: 'index.html', firma: true, get dateien() { return firmaDateien(f); } }));
/* Galerie mit Live-Vorschau */
function vorschauHtml(dateien) { let h = dateien['index.html'] || ''; if (dateien['style.css']) h = h.replace(/<link rel="stylesheet" href="style.css">/, '<style>' + dateien['style.css'] + '</style>'); return h.replace(/<script src="[^"]+"><\/script>/g, '').replace('class="karte erscheinen"', 'class="karte"').replace(/erscheinen/g, 'erscheinen da'); }
function vorlagenWaehlen() {
  const box = $('galerie'); box.hidden = false; const raster = $('galRaster'); raster.innerHTML = ''; let gruppe = 'firma';
  const zeigen = () => { raster.innerHTML = ''; document.querySelectorAll('#galTabs button').forEach(b => b.classList.toggle('an', b.dataset.g === gruppe));
    VORLAGEN.filter(v => gruppe === 'firma' ? v.firma : !v.firma).forEach(v => { const k = document.createElement('button'); k.className = 'galKarte';
      const d = v.dateien, web = !!d['index.html'];
      k.innerHTML = '<div class="galBild">' + (web ? '<iframe tabindex="-1" loading="lazy" sandbox="" title=""></iframe>' : '<pre></pre>') + '</div><b></b><small></small>';
      k.querySelector('b').textContent = v.label; k.querySelector('small').textContent = v.info;
      if (web) k.querySelector('iframe').srcdoc = vorschauHtml(d); else k.querySelector('pre').textContent = (Object.values(d)[0] || 'Leeres Projekt – ganz ohne Dateien').slice(0, 400);
      k.onclick = () => { box.hidden = true; projektNeu(v.id, v.firma ? slug(v.label.replace(/^\S+\s/, '')) + '-seite' : undefined); }; raster.appendChild(k); }); requestAnimationFrame(() => raster.querySelectorAll('.galBild iframe').forEach(f => { f.style.transform = 'scale(' + (f.parentNode.clientWidth / 1280) + ')'; })); };
  document.querySelectorAll('#galTabs button').forEach(b => b.onclick = () => { gruppe = b.dataset.g; zeigen(); });
  $('galZu').onclick = () => { box.hidden = true; }; box.onclick = e => { if (e.target === box) box.hidden = true; };
  zeigen();
}

async function projektListe() { const l = (await projAlle()).sort((a, b) => b.t - a.t); const s = $('projektWahl'); s.innerHTML = '';
  l.forEach(p => { const o = document.createElement('option'); o.value = p.name; o.textContent = p.name; if (S.p && p.name === S.p.name) o.selected = true; s.appendChild(o); });
  const neu = document.createElement('option'); neu.value = '__neu'; neu.textContent = '＋ Neues Projekt …'; s.appendChild(neu); }
let speicherT = null;
let speicherRevision = 0;
let speicherKette = Promise.resolve();
const speicherTab = Math.random().toString(36).slice(2, 10);
const letzteSpeicherFolge = new WeakMap();
let letzterKonfliktSchluessel = '';
function dateienFuerSpeicher(projekt) {
  const dateien = { ...(projekt.dateien || {}) };
  // Nur die Dokumente des Projekts übernehmen, das gerade offen ist.
  // Nach einem Projektwechsel gehören S.docs schon zum neuen Projekt.
  if (projekt === S.p) {
    for (const [pfad, doc] of Object.entries(S.docs)) dateien[pfad] = doc && doc.getValue ? doc.getValue() : (doc ? doc.wert : dateien[pfad]);
  }
  return dateien;
}
function projektSnapshot(projekt, dateien) {
  return { ...projekt, dateien: dateien || dateienFuerSpeicher(projekt) };
}
function sicherungsName(name) {
  const basis = String(name || 'Projekt').replace(/ · Tab-Sicherung [a-z0-9]+$/i, '');
  return basis.slice(0, 120) + ' · Tab-Sicherung ' + speicherTab;
}
function speicherFehlerIstKonflikt(err) { return !!(err && err.message === 'SD_SAVE_CONFLICT'); }
function konfliktMelden(err) {
  const name = (S.p && S.p.name) || 'Projekt';
  const sicherung = err && err.sicherung;
  S.speicherHinweis = '● Konflikt – Kopie gesichert';
  const schluessel = name + '|' + (sicherung || '');
  if (letzterKonfliktSchluessel === schluessel) return;
  letzterKonfliktSchluessel = schluessel;
  toast(sicherung
    ? 'Speicherkonflikt: Ein anderer Tab hat „' + name + '“ geändert. Dieser Stand liegt unter „' + sicherung + '“.'
    : 'Speicherkonflikt: Ein anderer Tab hat „' + name + '“ geändert. Bitte diesen Stand als ZIP sichern.');
}
function speicherAnfrageFehler(anfrage, tx, merken) {
  anfrage.onerror = ev => {
    merken(anfrage.error || (ev.target && ev.target.error));
    ev.preventDefault();
    try { tx.abort(); } catch (e) { /* schon beendet */ }
  };
}
// Vergleich und Schreiben laufen in einer IndexedDB-Transaktion.
// Ein anderer Tab kann dazwischen nicht unbemerkt committen.
function speicherVergleichen(d, projekt, snapshot, basis, folge) {
  return new Promise((ok, nein) => {
    let tx;
    try { tx = d.transaction('projekte', 'readwrite'); }
    catch (e) { nein(e); return; }
    let erledigt = false;
    let fehler = null;
    let uebersprungen = false;
    let konflikt = false;
    let sicherung = '';
    let geschriebenT = null;
    const fertig = (err, ergebnis) => { if (erledigt) return; erledigt = true; if (err) nein(err); else ok(ergebnis); };
    const merken = err => { if (err) fehler = err; };
    const os = tx.objectStore('projekte');
    const q = os.get(snapshot.name);
    speicherAnfrageFehler(q, tx, merken);
    q.onsuccess = () => {
      if (letzteSpeicherFolge.get(projekt) !== folge) { uebersprungen = true; return; }
      const aktuell = q.result;
      const frisch = S.p === projekt ? projektSnapshot(projekt) : snapshot;
      const eigeneVorgaenger = !!(aktuell && aktuell.sdTab === speicherTab && typeof aktuell.sdFolge === 'number' && aktuell.sdFolge < folge && S.p === projekt);
      // Kein Datensatz und keine geladene Revision: Projekt existierte nur im Speicher.
      const erstesSpeichern = !aktuell && basis == null;
      if (erstesSpeichern || (aktuell && (aktuell.t === basis || eigeneVorgaenger))) {
        const t = Math.max(Date.now(), (Number(aktuell && aktuell.t) || 0) + 1);
        const schreiben = os.put({ ...frisch, t, sdTab: speicherTab, sdFolge: folge });
        speicherAnfrageFehler(schreiben, tx, merken);
        geschriebenT = t;
        return;
      }
      konflikt = true;
      sicherung = sicherungsName(snapshot.name);
      const rettung = os.put({ ...frisch, name: sicherung, t: Date.now(), sdTab: speicherTab, sdFolge: folge, sdSicherungVon: snapshot.name });
      speicherAnfrageFehler(rettung, tx, merken);
    };
    tx.oncomplete = () => {
      if (uebersprungen) fertig(null, { skipped: true });
      else if (konflikt) { const err = new Error('SD_SAVE_CONFLICT'); err.sicherung = sicherung; fertig(err); }
      else fertig(null, { t: geschriebenT });
    };
    tx.onabort = () => fertig(fehler || tx.error || new Error('Speichern abgebrochen'));
    tx.onerror = ev => { merken(tx.error); ev.preventDefault(); };
  });
}
function speichernJetzt() {
  if (!S.p) return Promise.resolve();
  clearTimeout(speicherT);
  const projekt = S.p;
  const revision = speicherRevision;
  const folge = (letzteSpeicherFolge.get(projekt) || 0) + 1;
  letzteSpeicherFolge.set(projekt, folge);
  // Snapshot sofort festhalten: ein späterer Projektwechsel darf die Dateien
  // des vorherigen Projekts nicht mit dem neuen Projekt überschreiben.
  // Die Revision gehört zum selben Zeitpunkt, nicht zum späteren Ausführungszeitpunkt.
  const basis = projekt.t;
  const snapshot = projektSnapshot(projekt);
  const starten = d => speicherVergleichen(d, projekt, snapshot, basis, folge).then(ergebnis => {
    if (ergebnis.skipped) return;
    projekt.t = ergebnis.t;
    if (ergebnis.t != null) { projekt.sdTab = speicherTab; projekt.sdFolge = folge; }
    journalAbgedeckt(projekt.name, dateienFuerSpeicher(projekt));
    if (S.p === projekt && speicherRevision === revision) {
      S.geaendert = false;
      S.speicherHinweis = '';
      letzterKonfliktSchluessel = '';
      status();
    }
  });
  // Transaktion noch im Aufrufer starten (pagehide/beforeunload), nicht erst
  // nach einem await. Der Browser darf die Seite sonst vorher verwerfen.
  const lauf = dbVerbunden ? starten(dbVerbunden) : db().then(starten);
  const auftrag = speicherKette.catch(() => {}).then(() => lauf);
  speicherKette = auftrag;
  return auftrag.catch(err => {
    if (S.p === projekt) {
      S.geaendert = true;
      if (speicherFehlerIstKonflikt(err)) konfliktMelden(err);
      else S.speicherHinweis = '';
      status();
    }
    if (speicherFehlerIstKonflikt(err)) { console.error('Studio: Speicherkonflikt', err.sicherung || err); journalLoeschen(projekt.name); }
    else { console.error('Studio: Speichern fehlgeschlagen', err); toast('Speichern fehlgeschlagen – bitte Speicherplatz und Browser prüfen.'); }
    throw err;
  });
}
function speichernBeimVerlassen() {
  if (!S.p || !S.geaendert) return;
  // localStorage ist synchron. IndexedDB überlebt das Schließen eines Tabs
  // nicht immer; das Journal wird beim nächsten Start eingespielt.
  journalSichern(S.p);
  speichernJetzt().catch(() => {});
}
const JOURNAL_KEY = 'sdStudioJournal';
function journalLesen() {
  try {
    const raw = localStorage.getItem(JOURNAL_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || typeof data.name !== 'string' || !data.dateien || typeof data.dateien !== 'object' || Array.isArray(data.dateien)) return null;
    const dateien = {};
    for (const [pfad, inhalt] of Object.entries(data.dateien)) {
      if (typeof inhalt !== 'string' || !sicherPfad(pfad)) continue;
      dateien[pfad] = inhalt;
    }
    return { name: data.name.slice(0, 180), basis: data.basis, haupt: typeof data.haupt === 'string' ? data.haupt : null, versionen: Array.isArray(data.versionen) ? data.versionen.slice(0, 30) : [], dateien };
  } catch (e) { return null; }
}
function journalSichern(projekt) {
  const basis = { name: projekt.name, basis: projekt.t, haupt: projekt.haupt || null, dateien: dateienFuerSpeicher(projekt) };
  try { localStorage.setItem(JOURNAL_KEY, JSON.stringify({ ...basis, versionen: projekt.versionen || [] })); }
  catch (e) { try { localStorage.setItem(JOURNAL_KEY, JSON.stringify(basis)); } catch (e2) { /* Kontingent voll */ } }
}
function journalLoeschen(name) {
  try {
    if (name) { const aktuell = journalLesen(); if (aktuell && aktuell.name !== name) return; }
    localStorage.removeItem(JOURNAL_KEY);
  } catch (e) { /* privat oder voll */ }
}
function journalAbgedeckt(name, dateien) {
  const journal = journalLesen();
  if (!journal || journal.name !== name) return;
  for (const [pfad, inhalt] of Object.entries(journal.dateien)) if (dateien[pfad] !== inhalt) return;
  journalLoeschen();
}
async function journalEinspielen() {
  const journal = journalLesen();
  if (!journal) return;
  const d = await db();
  await new Promise((ok, nein) => {
    let tx;
    try { tx = d.transaction('projekte', 'readwrite'); }
    catch (e) { nein(e); return; }
    const os = tx.objectStore('projekte');
    const q = os.get(journal.name);
    q.onsuccess = () => {
      const aktuell = q.result;
      const gleich = aktuell && Object.keys(journal.dateien).every(pfad => aktuell.dateien && aktuell.dateien[pfad] === journal.dateien[pfad]) && Object.keys(aktuell.dateien || {}).every(pfad => journal.dateien[pfad] === aktuell.dateien[pfad]);
      if (gleich) return;
      if (!aktuell || aktuell.t === journal.basis) {
        const grund = aktuell || { name: journal.name, erstellt: Date.now(), versionen: [] };
        const t = Math.max(Date.now(), (Number(aktuell && aktuell.t) || 0) + 1);
        os.put({ ...grund, name: journal.name, dateien: journal.dateien, haupt: journal.haupt || grund.haupt || null, versionen: journal.versionen.length ? journal.versionen : (grund.versionen || []), t, sdTab: speicherTab, sdFolge: 1 });
        return;
      }
      os.put({ name: sicherungsName(journal.name), dateien: journal.dateien, haupt: journal.haupt, versionen: journal.versionen, erstellt: Date.now(), t: Date.now(), sdSicherungVon: journal.name, sdTab: speicherTab, sdFolge: 1 });
    };
    q.onerror = ev => { ev.preventDefault(); try { tx.abort(); } catch (e) {} };
    tx.oncomplete = () => { journalLoeschen(journal.name); ok(); };
    tx.onabort = () => nein(tx.error || new Error('Journal'));
    tx.onerror = ev => { ev.preventDefault(); };
  }).catch(err => { console.error('Studio: Exit-Journal', err); });
}
function speichernBald() {
  speicherRevision++;
  S.geaendert = true;
  status();
  diagnoseBald();
  clearTimeout(speicherT);
  speicherT = setTimeout(async () => {
    try {
      await speichernJetzt();
      if (einst().live !== false && istWebDatei(S.aktiv) && !$('vorschau').hidden) vorschau(false);
    } catch (err) { /* Fehlermeldung bereits in speichernJetzt */ }
  }, 450);
}
function istWebDatei(p) { return /\.(html?|css|m?js|json|svg)$/i.test(p || ''); }
function istWebProjekt() { if (!S.p) return false; const d = Object.keys(S.p.dateien); return d.some(x => /\.html?$/i.test(x)) && !(S.aktiv && programmSprache(S.aktiv)); }

/* ---------------- Editor ---------------- */
function editorLaden() {
  return new Promise(ok => {
    const lade = (u, css) => new Promise((ja, nein) => { const e = document.createElement(css ? 'link' : 'script'); if (css) { e.rel = 'stylesheet'; e.href = u; } else e.src = u; e.onload = ja; e.onerror = nein; document.head.appendChild(e); });
    const opt = u => lade(CM_BASE + u + '.min.js').catch(() => {});
    lade(CM_BASE + 'codemirror.min.css', true).then(() => lade(CM_BASE + 'codemirror.min.js'))
      // TOML and other modes depend on defineSimpleMode; load addon before parallel modes.
      .then(() => lade(CM_BASE + 'addon/mode/simple.min.js').catch(() => {}))
      .then(() => Promise.all(['mode/clike/clike', 'mode/rust/rust', 'mode/go/go', 'mode/python/python', 'mode/javascript/javascript', 'mode/xml/xml', 'mode/css/css', 'mode/toml/toml', 'mode/shell/shell', 'mode/sql/sql', 'mode/markdown/markdown', 'mode/yaml/yaml',
        'addon/search/searchcursor', 'addon/dialog/dialog', 'addon/edit/matchbrackets', 'addon/edit/closebrackets', 'addon/selection/active-line', 'addon/comment/comment', 'addon/fold/foldcode', 'addon/hint/show-hint', 'addon/edit/matchtags', 'addon/display/placeholder'].map(opt)))
      .then(() => Promise.all(['mode/htmlmixed/htmlmixed', 'mode/jsx/jsx', 'mode/php/php', 'addon/search/search', 'addon/search/jump-to-line', 'addon/edit/closetag', 'addon/fold/foldgutter', 'addon/fold/brace-fold', 'addon/fold/indent-fold', 'addon/fold/xml-fold', 'addon/hint/anyword-hint', 'addon/hint/javascript-hint', 'addon/hint/css-hint', 'addon/hint/xml-hint', 'addon/hint/html-hint'].map(opt)))
      .then(() => Promise.all(['theme/material-darker', 'addon/dialog/dialog', 'addon/fold/foldgutter', 'addon/hint/show-hint'].map(u => lade(CM_BASE + u + '.min.css', true).catch(() => {}))))
      .then(() => ok(!!window.CodeMirror)).catch(() => ok(false));
  });
}

/* Editor-Diagnostik: JSON-Fehler ohne Änderungen an Projektdateien markieren. */
let editorDiagnoseTimer=null;
let editorDiagnoseMarker=null;
function editorJsonDiagnose(text,pfad) {
 if(!/\.json$/i.test(pfad||''))return null;
 try { JSON.parse(text);return null; }
 catch(e) {
  const message=String(e.message||'Ungültiges JSON');
  // Browser unterscheiden sich im Wortlaut ihrer JSON-Fehlermeldungen.
  // Position und Zeile können vorhanden sein, müssen es aber nicht.
  const lineColumn=message.match(/line\s+(\d+)[,\s;]*column\s+(\d+)/i);
  const positionMatch=message.match(/position\s+(\d+)/i);
  let position=positionMatch?Math.min(text.length,Math.max(0,Number(positionMatch[1]))):null;
  let line=0,ch=0;
  if(lineColumn) {
   line=Math.max(0,Number(lineColumn[1])-1);
   ch=Math.max(0,Number(lineColumn[2])-1);
  } else {
   if(position===null){
    // Fallback for engines that only report "Unexpected token".
    // Prefer an empty JSON value (e.g. '"bad": }') over the end of the file.
    const emptyValue=/:\s*[}\]]/g;
    let token,loc=null;
    while((token=emptyValue.exec(text)))loc=token.index+token[0].length-1;
    position=loc!==null?loc:Math.max(0,text.length-1);
   }
   const before=text.slice(0,position);
   line=(before.match(/\n/g)||[]).length;
   ch=before.length-(before.lastIndexOf('\n')+1);
  }
  const lines=text.split('\n');
  line=Math.min(line,Math.max(0,lines.length-1));
  ch=Math.min(ch,(lines[line]||'').length);
  return {line:Math.max(0,line),ch:Math.max(0,ch),message};
 }
}
function editorDiagnoseAktualisieren() {
 if(editorDiagnoseMarker){editorDiagnoseMarker.clear();editorDiagnoseMarker=null;}
 if(!S.cm||!S.aktiv||!S.p)return;
 const pfad=S.aktiv,code=S.cm.getValue(),problem=editorJsonDiagnose(code,pfad);
 if(!problem)return;
 const zeile=Math.min(problem.line,S.cm.lineCount()-1);
 const ende=S.cm.getLine(zeile).length;
 const von={line:zeile,ch:Math.min(problem.ch,Math.max(0,ende-1))};
 const bis={line:zeile,ch:Math.min(ende,von.ch+1)};
 if(von.ch<bis.ch)editorDiagnoseMarker=S.cm.markText(von,bis,{className:'sd-json-fehler',title:problem.message});
}
function editorDiagnoseBald() {
 clearTimeout(editorDiagnoseTimer);
 editorDiagnoseTimer=setTimeout(editorDiagnoseAktualisieren,350);
}
function editorDiagnoseAnzeigen() {
 if(!S.cm||!S.aktiv){toast('Keine Datei geöffnet.');return;}
 const problem=editorJsonDiagnose(S.cm.getValue(),S.aktiv);
 if(!/\.json$/i.test(S.aktiv)){toast('JSON-Diagnose unterstützt aktuell .json-Dateien.');return;}
 if(!problem){toast('✓ JSON-Syntax ist gültig.');return;}
 S.cm.setCursor({line:problem.line,ch:problem.ch});
 S.cm.focus();
 alert('JSON-Syntaxfehler in '+S.aktiv+'\nZeile '+(problem.line+1)+', Spalte '+(problem.ch+1)+'\n'+problem.message);
}

function editorBauen(mitCM) {
  const box = $('editor');
  if (mitCM) {
    S.cm = CodeMirror(box, { value: '', lineNumbers: true, indentUnit: 2, tabSize: 2, theme: 'material-darker', autoCloseBrackets: true, matchBrackets: true, autoCloseTags: true, matchTags: { bothTags: true }, styleActiveLine: true, foldGutter: true,
      lineWrapping: !!einst().umbruch, gutters: ['CodeMirror-linenumbers', 'CodeMirror-foldgutter'], placeholder: 'Hier Code schreiben oder einfügen …',
      extraKeys: { Tab: c => c.somethingSelected() ? c.indentSelection('add') : c.replaceSelection(' '.repeat(c.getOption('indentUnit'))), 'Shift-Tab': c => c.indentSelection('subtract'),
        'Ctrl-/': 'toggleComment', 'Cmd-/': 'toggleComment', 'Ctrl-Space': 'autocomplete', 'Ctrl-H': 'replace', 'Cmd-Alt-F': 'replace', 'Ctrl-G': 'jumpToLine', 'Cmd-G': 'findNext', 'Cmd-Shift-G': 'findPrev', 'Cmd-F': 'find', 'Alt-Up': 'swapLineUp', 'Alt-Down': 'swapLineDown',
        'Ctrl-D': c => { const s = c.getCursor(); c.replaceRange(c.getLine(s.line) + '\n', { line: s.line, ch: 0 }); }, 'Shift-Alt-F': () => formatieren() } });
    S.cm.on('change', (c, ch) => { if (ch.origin !== 'setValue' && S.aktiv) { S.p.dateien[S.aktiv] = c.getValue(); tabsZeigen(); speichernBald(); } farbChipsBald(); });
    S.cm.on('cursorActivity', status); S.cm.on('change', editorDiagnoseBald); S.cm.on('viewportChange', farbChipsBald);
    S.cm.on('inputRead', (c, ch) => { if (einst().vorschlaege === false) return; const t = ch.text[0]; const m = c.getMode().name; if (typeof c.showHint === 'function' && /^[a-zA-Z]$/.test(t) && !c.state.completionActive && /css|javascript|xml/.test(m)) { const tok = c.getTokenAt(c.getCursor()); if (tok.string.length >= 2) c.showHint({ completeSingle: false }); } });
    S.cm.on('paste', (c, e) => { const t = e.clipboardData && e.clipboardData.getData('text'); if (t && abIstAnleitung(t)) { e.preventDefault(); einfuegenDialog(t); } });
  } else {
    S.ta = document.createElement('textarea'); S.ta.className = 'roh'; S.ta.spellcheck = false; box.appendChild(S.ta);
    S.ta.oninput = () => { if (S.aktiv) { S.p.dateien[S.aktiv] = S.ta.value; tabsZeigen(); speichernBald(); } };
    S.ta.addEventListener('paste', e => { const t = e.clipboardData && e.clipboardData.getData('text'); if (t && abIstAnleitung(t)) { e.preventDefault(); einfuegenDialog(t); } });
  }
  schrift(0);
}
function editorLeer() { $('leer').hidden = false; if (S.cm) S.cm.getWrapperElement().style.display = 'none'; if (S.ta) S.ta.style.display = 'none'; $('bildAnsicht').hidden = true; }
function dateiOeffnen(pfad, zeile) {
  if (!S.p || S.p.dateien[pfad] == null) return;
  if (!S.tabs.includes(pfad)) S.tabs.push(pfad);
  S.aktiv = pfad; $('leer').hidden = true;
  const inhalt = S.p.dateien[pfad];
  if (istBinaer(inhalt) || /\.(png|jpe?g|gif|webp|ico|avif|jxl)$/i.test(pfad)) {
    if (S.cm) S.cm.getWrapperElement().style.display = 'none'; if (S.ta) S.ta.style.display = 'none';
    const b = $('bildAnsicht'); b.hidden = false; b.innerHTML = '<img alt=""><p></p>';
    const bild = b.querySelector('img'), hinweis = b.querySelector('p');
    hinweis.textContent = pfad + ' · ' + Math.round(inhalt.length * 0.75 / 1024) + ' KB';
    if (/\.jxl$/i.test(pfad)) {
      // Browser ohne JPEG-XL-Decoding bekommen eine vorhandene Projekt-Alternative.
      const ersatz = ['.jpg', '.jpeg', '.png', '.webp', '.avif']
        .map(ext => pfad.replace(/\.jxl$/i, ext))
        .find(name => istBinaer(S.p.dateien[name]));
      bild.onerror = () => {
        bild.onerror = null;
        if (ersatz) {
          bild.src = S.p.dateien[ersatz];
          hinweis.textContent += ' · Ersatzbild: ' + ersatz;
        } else {
          bild.hidden = true;
          hinweis.textContent += ' · JPEG XL konnte hier nicht angezeigt werden; füge JPEG/PNG als Ersatz hinzu.';
        }
      };
    }
    bild.src = inhalt;
  } else {
    $('bildAnsicht').hidden = true;
    if (S.cm) { S.cm.getWrapperElement().style.display = '';
      if (!S.docs[pfad]) { S.docs[pfad] = CodeMirror.Doc(inhalt, modus(pfad)); }
      if (S.cm.getDoc() !== S.docs[pfad]) S.cm.swapDoc(S.docs[pfad]);
      editorDiagnoseBald();
      const iu = /\.(py|java|cs|go|rs|c|cpp|cc|h|hpp|kt)$/i.test(pfad) ? 4 : 2; S.cm.setOption('indentUnit', iu); S.cm.setOption('tabSize', iu);
      setTimeout(() => { S.cm.refresh(); S.cm.focus(); if (zeile) { S.cm.setCursor({ line: zeile - 1, ch: 0 }); S.cm.scrollIntoView({ line: zeile - 1, ch: 0 }, 120); S.cm.addLineClass(zeile - 1, 'background', 'blitz'); setTimeout(() => S.cm.removeLineClass(zeile - 1, 'background', 'blitz'), 1400); } farbChips(); }, 10);
    } else { S.ta.style.display = ''; S.ta.value = inhalt; S.docs[pfad] = { wert: inhalt, getValue: () => S.p.dateien[pfad] }; }
  }
  tabsZeigen(); baumMarkieren(); status();
}
function tabZu(pfad) { const i = S.tabs.indexOf(pfad); if (i < 0) return; S.tabs.splice(i, 1); delete S.docs[pfad];
  if (S.aktiv === pfad) { const n = S.tabs[Math.max(0, i - 1)]; if (n) dateiOeffnen(n); else { S.aktiv = null; editorLeer(); } } tabsZeigen(); status(); }
function tabsZeigen() { const box = $('tabs'); box.innerHTML = ''; if (S.aktiv) { const w = document.createElement('div'); w.className = 'tabWerkzeug'; w.innerHTML = '<button id="leerenBtn" title="Ganzen Code dieser Datei löschen">🧹 <span>Leeren</span></button><button id="ersetzenBtn" title="Ganzen Code durch die Zwischenablage ersetzen">📥 <span>Einfügen</span></button>'; w.querySelector('#leerenBtn').onclick = dateiLeeren; w.querySelector('#ersetzenBtn').onclick = dateiErsetzen; setTimeout(() => { box.querySelectorAll('.tabWerkzeug').forEach(x => x.remove()); box.appendChild(w); }, 0); } S.tabs.forEach(p => { const t = document.createElement('div'); t.className = 'tab' + (p === S.aktiv ? ' an' : ''); t.title = p;
    t.innerHTML = '<span></span><button title="Schließen (Strg+W)">×</button>'; t.querySelector('span').textContent = icon(p) + ' ' + p.split('/').pop();
    t.onclick = e => { if (e.target.tagName === 'BUTTON') tabZu(p); else dateiOeffnen(p); }; t.onauxclick = e => { if (e.button === 1) tabZu(p); }; box.appendChild(t); }); }

/* ---------------- Dateibaum ---------------- */
function baum() {
  const box = $('baum'); box.innerHTML = ''; if (!S.p) return;
  const dateien = Object.keys(S.p.dateien).sort((a, b) => { const A = a.split('/'), B = b.split('/'); for (let i = 0; i < Math.min(A.length, B.length); i++) { if (A[i] !== B[i]) { const aO = i < A.length - 1, bO = i < B.length - 1; if (aO !== bO) return aO ? -1 : 1; return A[i].localeCompare(B[i]); } } return A.length - B.length; });
  const gezeigt = new Set();
  dateien.forEach(d => { const teile = d.split('/');
    for (let i = 0; i < teile.length - 1; i++) { const o = teile.slice(0, i + 1).join('/'); if (gezeigt.has(o)) continue; const eltern = teile.slice(0, i).join('/'); if (i && !S.offen.has(eltern)) break; gezeigt.add(o);
      const z = zeile((S.offen.has(o) ? '📂 ' : '📁 ') + teile[i], i, 'ordner'); z.dataset.ordner = o; z.onclick = e => { if (e.target.tagName === 'BUTTON') return; S.offen.has(o) ? S.offen.delete(o) : S.offen.add(o); baum(); };
      knoepfe(z, [['＋', 'Neue Datei in diesem Ordner', () => neueDatei(o + '/')], ['✎', 'Umbenennen', () => umbenennen(o, true)], ['🗑', 'Löschen', () => loeschen(o, true)]]); box.appendChild(z); }
    const ordner = teile.slice(0, -1).join('/'); if (ordner && !teile.slice(0, -1).every((_, i) => S.offen.has(teile.slice(0, i + 1).join('/')))) return;
    if (/(^|\/)\.gitkeep$/.test(d)) return;
    const z = zeile(icon(d) + ' ' + teile[teile.length - 1], teile.length - 1, 'datei'); z.dataset.pfad = d; z.onclick = e => { if (e.target.tagName !== 'BUTTON') dateiOeffnen(d); };
    knoepfe(z, [['✎', 'Umbenennen', () => umbenennen(d)], ['🗑', 'Löschen', () => loeschen(d)]]); box.appendChild(z); });
  if (!dateien.length) box.innerHTML = '<div class="hinweis">Noch keine Dateien. ＋ Datei, 📋 Einfügen oder ⬆ Hochladen.</div>';
  katalogOnline();
  baumMarkieren();
}
function zeile(text, tiefe, art) { const z = document.createElement('div'); z.className = 'bz ' + art; z.style.paddingLeft = (8 + tiefe * 14) + 'px'; const s = document.createElement('span'); s.textContent = text; z.appendChild(s); return z; }
function knoepfe(z, liste) { const k = document.createElement('i'); k.className = 'bk'; liste.forEach(([t, ti, fn]) => { const b = document.createElement('button'); b.textContent = t; b.title = ti; b.onclick = e => { e.stopPropagation(); fn(); }; k.appendChild(b); }); z.appendChild(k); }
function baumMarkieren() { document.querySelectorAll('#baum .bz.datei').forEach(z => z.classList.toggle('an', z.dataset.pfad === S.aktiv)); }
async function neueDatei(vorne) {
  if (!S.p) { await projektNeu('leer'); if (!S.p) return; }
  const p = sicherPfad(prompt('Name der neuen Datei (mit Ordner möglich, z. B. css/stil.css):', vorne || '')); if (!p) return;
  if (S.p.dateien[p] != null) { dateiOeffnen(p); return; }
  S.p.dateien[p] = vorlageFuer(p); await projSchreiben(S.p); const o = p.split('/').slice(0, -1); o.forEach((_, i) => S.offen.add(o.slice(0, i + 1).join('/'))); baum(); dateiOeffnen(p);
}
function vorlageFuer(p) { if (/\.html?$/i.test(p)) return '<!doctype html>\n<html lang="de">\n<head>\n  <meta charset="utf-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1">\n  <title>' + esc(p.split('/').pop().replace(/\.html?$/, '')) + '</title>\n</head>\n<body>\n  \n</body>\n</html>\n'; return ''; }
async function umbenennen(alt, istOrdner) {
  const neu = sicherPfad(prompt('Neuer Name:', alt)); if (!neu || neu === alt) return;
  const d = S.p.dateien, map = {};
  Object.keys(d).forEach(k => { if (istOrdner ? k.startsWith(alt + '/') : k === alt) map[k] = istOrdner ? neu + k.slice(alt.length) : neu; });
  if (Object.values(map).some(n => d[n] != null && !map[n])) { alert('Dort gibt es schon eine Datei mit diesem Namen.'); return; }
  await speichernJetzt();
  Object.entries(map).forEach(([a, n]) => { d[n] = d[a]; delete d[a]; const i = S.tabs.indexOf(a); if (i >= 0) S.tabs[i] = n; if (S.docs[a]) { S.docs[n] = S.docs[a]; delete S.docs[a]; } if (S.aktiv === a) S.aktiv = n; });
  await projSchreiben(S.p); baum(); tabsZeigen(); status(); ausgabe('✎ Umbenannt: ' + alt + ' → ' + neu);
}
async function loeschen(pfad, istOrdner) {
  const betroffen = Object.keys(S.p.dateien).filter(k => istOrdner ? k.startsWith(pfad + '/') : k === pfad);
  if (!confirm((istOrdner ? 'Ordner „' + pfad + '“ mit ' + betroffen.length + ' Datei(en)' : '„' + pfad + '“') + ' löschen?\n\nVorher wird automatisch eine Version gespeichert – in 🕘 Versionen kannst du alles zurückholen.')) return;
  await versionNeu('Vor dem Löschen von ' + pfad, true);
  betroffen.forEach(k => { delete S.p.dateien[k]; if (S.tabs.includes(k)) tabZu(k); });
  await projSchreiben(S.p); baum(); ausgabe('🗑 Gelöscht: ' + pfad + ' (in 🕘 Versionen wiederherstellbar)');
}
function projektStartdateiFinden(dateien) {
 const pfade=Object.keys(dateien);
 const prioritaet=['index.html','public/index.html','dist/index.html','build/index.html','src/index.html','main.py','app.py','server.py','main.js','app.js','index.js','src/main.ts','src/main.js','src/App.tsx','src/App.jsx','main.go','Main.java'];
 for(const p of prioritaet)if(Object.prototype.hasOwnProperty.call(dateien,p))return p;
 const html=pfade.find(p=>/(^|\/)index\.html?$/i.test(p))||pfade.find(p=>/\.html?$/i.test(p));
 if(html)return html;
 const pkg=(()=>{try{return JSON.parse(dateien['package.json']||'{}')}catch{return {}}})();
 for(const p of [pkg.main,pkg.module].filter(x=>typeof x==='string'))if(Object.prototype.hasOwnProperty.call(dateien,p))return p;
 return pfade.find(p=>/(^|\/)(main|app|index|server)\.(py|js|ts|go|java|rs|php|cpp|cs)$/i.test(p))||
 pfade.find(p=>/\.(py|js|ts|go|java|rs|php|cpp|cs)$/i.test(p))||'';
}
function projektImportBericht(analyse) {
 return ['📋 Automatische Projektanalyse','Dateien: '+analyse.pfade.length,'Sprache: '+analyse.sprache,
 'Framework: '+(analyse.framework?.name||'Nicht erkannt'),
 'Startdatei: '+(analyse.start||'Nicht gefunden'),
 'Hinweis: HTML-Webseiten erhalten eine direkte Vorschau. Frameworks mit Build-Schritt benötigen eine passende Build-Umgebung.',
 '',...analyse.hinweise].join('\n');
}

function zipProjektAnalyse(dateien) {
  const pfade = Object.keys(dateien).sort();
  const framework = frameworkErkennen(dateien);
  const pruefung = projektPruefen(dateien);
  const pkg = (() => { try { return JSON.parse(dateien['package.json'] || '{}'); } catch (e) { return {}; } })();
  const start = projektStartdateiFinden(dateien);
  const sprache = pfade.some(p => /\.(ts|tsx)$/i.test(p)) ? 'TypeScript' :
    pfade.some(p => /\.(jsx|js|mjs)$/i.test(p)) ? 'JavaScript' :
    pfade.some(p => /\.py$/i.test(p)) ? 'Python' :
    pfade.some(p => /\.html?$/i.test(p)) ? 'HTML' : 'Andere / gemischt';
  const ordner = [...new Set(pfade.filter(p => p.includes('/')).map(p => p.split('/')[0]))];
  const hinweise = [...pruefung.meldungen];
  if (framework && !framework.fehler && !framework.build) hinweise.push('Für einen Framework-Export muss ein build-Skript ergänzt werden.');
  if (pkg.scripts && pkg.scripts.dev) hinweise.push('Entwicklungsstart: npm run dev (benötigt Node.js).');
  return {pfade, framework, start, sprache, ordner, hinweise};
}

async function hochladen(dateien) {
  const liste = Array.from(dateien);
  if (!liste.length) return;
  const zipDateien = liste.filter(f => /\.zip$/i.test(f.name));
  // ZIP-Archive standardmäßig in ein NEUES Projekt importieren.
  // Damit können gleichnamige Dateien bestehende Arbeiten nicht überschreiben.
  if (zipDateien.length) {
    if (liste.length !== 1) { alert('Bitte ZIP-Archive einzeln hochladen. Weitere Dateien anschließend hinzufügen.'); return; }
    const f = zipDateien[0];
    if (f.size > 80e6) { alert('ZIP ist zu groß (maximal 80 MB).'); return; }
    const nameBasis = slug(f.name.replace(/\.zip$/i, '')) || 'zip-projekt';
    let name = nameBasis, nr = 2;
    while (await projLesen(name)) name = nameBasis + '-' + nr++;
    const dateienNeu = {};
    let n;
    try { n = await zipEinlesen(f, dateienNeu); }
    catch (err) { console.error(err); alert('ZIP konnte nicht vollständig gelesen werden: ' + err.message); return; }
    if (!n) { toast('Keine unterstützten Dateien im ZIP gefunden.'); return; }
    const analyse = zipProjektAnalyse(dateienNeu);
    const vorschau = [
      'Intelligenter ZIP-Import – Vorschau',
      '',
      'Neues Projekt: ' + name,
      'Dateien: ' + analyse.pfade.length,
      'Sprache: ' + analyse.sprache,
      'Framework: ' + (analyse.framework ? analyse.framework.name : 'Statische Dateien / nicht erkannt'),
      'Startdatei: ' + (analyse.start || 'Keine HTML-Startdatei'),
      'Ordner: ' + (analyse.ordner.join(', ') || '(Projektwurzel)'),
      '',
      'Prüfung:',
      ...analyse.hinweise.slice(0, 12),
      '',
      'OK = Als NEUES Projekt importieren.',
      'Abbrechen = ZIP verwerfen. Bestehende Projekte bleiben unverändert.'
    ].join('\n');
    if (!confirm(vorschau)) { toast('ZIP-Import abgebrochen.'); return; }
    try {
      if (S.p && S.geaendert) await speichernJetzt();
      await projSchreiben({ name, dateien: dateienNeu, haupt: analyse.start, versionen: [], erstellt: Date.now(), fremdQuelle: 'zip' });
      await projektOeffnen(name);
      ausgabe('⬆ ZIP importiert: ' + n + ' Dateien. Originalprojekt bleibt erhalten.\n\n' + projektImportBericht(analyse));
    } catch (err) { console.error(err); toast('ZIP-Import fehlgeschlagen.'); }
    return;
  }
  if (!S.p) { await projektNeu('leer', 'hochgeladen'); if (!S.p) return; }
  let n = 0;
  for (const f of liste) {
    const pfad = sicherPfad(f.webkitRelativePath ? f.webkitRelativePath.split('/').slice(1).join('/') : f.name);
    if (!pfad || f.size > 8e6) continue;
    if (S.p.dateien[pfad] != null && !confirm('Datei „' + pfad + '“ existiert bereits. Überschreiben?')) continue;
    S.p.dateien[pfad] = await dateiLesen(f); n++;
    if (/\.(html?|m?js|svg)$/i.test(pfad)) S.p.fremdQuelle = S.p.fremdQuelle || 'hochgeladen';
  }
  await projSchreiben(S.p); baum(); ausgabe('⬆ ' + n + ' Datei(en) hinzugefügt.');
  if (istWebProjekt()) vorschau(true);
}
function dateiLesen(f) { return new Promise(ok => { const r = new FileReader(); const text = /^text\/|json|javascript|xml|svg/.test(f.type) || /\.(html?|css|js|mjs|ts|tsx|jsx|json|md|txt|py|java|cs|c|cc|cpp|h|hpp|rs|go|kt|php|rb|sql|yml|yaml|toml|svg|xml|csv|env|gitignore|vue|svelte)$/i.test(f.name);
  r.onload = () => {
    const value = r.result;
    // Unbekannte Browser-Dateitypen haben ggf. application/octet-stream statt image/jxl.
    ok(!text && /\.jxl$/i.test(f.name) && typeof value === 'string'
      ? value.replace(/^data:[^,]*;base64,/, 'data:image/jxl;base64,') : value);
  };
  if (text) r.readAsText(f); else r.readAsDataURL(f); }); }

/* ---------------- ZIP (ohne Bibliothek) ---------------- */
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(b) { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function zipBauen(dateien) {
  const enc = new TextEncoder(), teile = [], zentral = []; let off = 0;
  for (const [pfad, inhalt] of Object.entries(dateien)) {
    let daten; if (istBinaer(inhalt)) { const b = atob(inhalt.split(',')[1]); daten = Uint8Array.from(b, c => c.charCodeAt(0)); } else daten = enc.encode(inhalt);
    const name = enc.encode(pfad), crc = crc32(daten), h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint32(14, crc, true); h.setUint32(18, daten.length, true); h.setUint32(22, daten.length, true); h.setUint16(26, name.length, true);
    teile.push(new Uint8Array(h.buffer), name, daten);
    const z = new DataView(new ArrayBuffer(46)); z.setUint32(0, 0x02014b50, true); z.setUint16(4, 20, true); z.setUint16(6, 20, true); z.setUint16(8, 0x0800, true); z.setUint32(16, crc, true); z.setUint32(20, daten.length, true); z.setUint32(24, daten.length, true); z.setUint16(28, name.length, true); z.setUint32(42, off, true);
    zentral.push(new Uint8Array(z.buffer), name); off += 30 + name.length + daten.length;
  }
  const zLaenge = zentral.reduce((s, x) => s + x.length, 0), e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, Object.keys(dateien).length, true); e.setUint16(10, Object.keys(dateien).length, true); e.setUint32(12, zLaenge, true); e.setUint32(16, off, true);
  return new Blob([...teile, ...zentral, new Uint8Array(e.buffer)], { type: 'application/zip' });
}
async function zipEinlesen(f, ziel = S.p.dateien) {
  const buf = new Uint8Array(await f.arrayBuffer()), dv = new DataView(buf.buffer); let ende = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 70000); i--) if (dv.getUint32(i, true) === 0x06054b50) { ende = i; break; }
  if (ende < 0) { alert('Das ist keine gültige ZIP-Datei.'); return 0; }
  const anzahl = dv.getUint16(ende + 10, true); let p = dv.getUint32(ende + 16, true), n = 0; const dec = new TextDecoder();
  if (anzahl > 2000) throw new Error('ZIP enthält zu viele Dateien (maximal 2000).');
  let gesamtEntpackt = 0;
  const namen = [];
  for (let i = 0; i < anzahl; i++) {
    if (p + 46 > buf.length || dv.getUint32(p, true) !== 0x02014b50) throw new Error('Beschädigtes ZIP-Dateiverzeichnis.');
    const art = dv.getUint16(p + 10, true), gr = dv.getUint32(p + 20, true), entpackt = dv.getUint32(p + 24, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), kl = dv.getUint16(p + 32, true), lo = dv.getUint32(p + 42, true);
    if (p + 46 + nl + xl + kl > buf.length) throw new Error('Ungültiger ZIP-Eintrag.');
    gesamtEntpackt += entpackt;
    if (gesamtEntpackt > 100e6 || entpackt > 20e6) throw new Error('ZIP enthält zu große entpackte Dateien.');
    namen.push({ name: dec.decode(buf.subarray(p + 46, p + 46 + nl)), art, gr, lo }); p += 46 + nl + xl + kl; }
  const gemeinsam = (() => { const erste = namen.filter(x => !x.name.endsWith('/')).map(x => x.name.split('/')[0]); return erste.length && erste.every(x => x === erste[0]) && namen.every(x => x.name.includes('/')) ? erste[0] + '/' : ''; })();
  for (const z of namen) { if (z.name.endsWith('/') || /(^|\/)(__MACOSX|\.git|node_modules)\//.test(z.name)) continue;
    const pfad = sicherPfad(z.name.slice(gemeinsam.length)); if (!pfad) continue;
    if (z.lo + 30 > buf.length || dv.getUint32(z.lo, true) !== 0x04034b50) throw new Error('Beschädigter ZIP-Dateieintrag.');
    const nl = dv.getUint16(z.lo + 26, true), xl = dv.getUint16(z.lo + 28, true), start = z.lo + 30 + nl + xl;
    if (start + z.gr > buf.length) throw new Error('ZIP-Datei ist unvollständig.');
    let daten = buf.subarray(start, start + z.gr);
    if (z.art === 8) { try { daten = new Uint8Array(await new Response(new Blob([daten]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()); } catch (e) { continue; } }
    else if (z.art !== 0) continue;
    const textArt = /\.(html?|css|js|mjs|ts|tsx|jsx|json|md|txt|py|java|cs|c|cc|cpp|h|hpp|rs|go|kt|php|rb|sql|ya?ml|toml|svg|xml|csv|env|gitignore|vue|svelte|lock)$/i.test(pfad) || !/\./.test(pfad.split('/').pop());
    if (textArt) ziel[pfad] = dec.decode(daten);
    else { let s = ''; for (let i = 0; i < daten.length; i += 0x8000) s += String.fromCharCode.apply(null, daten.subarray(i, i + 0x8000)); ziel[pfad] = 'data:' + (mimeVon(pfad)) + ';base64,' + btoa(s); }
    n++; }
  return n;
}
function mimeVon(p) { const e = (p.split('.').pop() || '').toLowerCase(); return { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', ico: 'image/x-icon', avif: 'image/avif', jxl: 'image/jxl', mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg', mp4: 'video/mp4', woff: 'font/woff', woff2: 'font/woff2', ttf: 'font/ttf', pdf: 'application/pdf' }[e] || 'application/octet-stream'; }
function herunterladen(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
// Herunterladen als Startpaket: vorher prüfen, dann mit Startdatei (Windows/Mac/Linux) und Anleitung (studio/startpaket.js)
async function zipExport() { if (!S.p) return;
  try { await speichernJetzt(); }
  catch (err) { if (!speicherFehlerIstKonflikt(err)) throw err; }
  if (window.SDStartpaket) { try { await SDStartpaket.exportieren(S.p, S.aktiv, slug(S.p.name), herunterladen, toast); return; } catch (e) { console.error(e); toast('Startpaket ging nicht – lade den reinen Quellcode.'); } }
  zipSichern(); }
function zipSichern() { if (!S.p) return; herunterladen(zipBauen(dateienFuerSpeicher(S.p)), slug(S.p.name) + '.zip'); toast('⬇ ' + slug(S.p.name) + '.zip gespeichert (Downloads)'); }

/* Desktop-App als eigenständiges Electron-Projekt exportieren. */

// Framework-Projekte werden erkannt, ohne ihren Quellcode zu verändern.
function frameworkErkennen(dateien) {
  let pkg;
  try { pkg = JSON.parse(dateien['package.json'] || '{}'); } catch (e) { return {name:'Unbekannt', fehler:'package.json ist kein gültiges JSON'}; }
  const deps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
  const name = deps['@angular/core'] ? 'Angular' : deps['next'] ? 'Next.js' : deps['nuxt'] ? 'Nuxt' : deps['vue'] ? 'Vue' : deps['react'] ? 'React' : deps['svelte'] ? 'Svelte' : deps['vite'] ? 'Vite' : null;
  if (!name) return null;
  const scripts = pkg.scripts || {};
  return { name, build: typeof scripts.build === 'string' && !!scripts.build.trim(), ausgabe: deps['next'] ? 'out' : deps['@angular/core'] ? 'dist' : deps['nuxt'] ? '.output/public' : 'dist' };
}
function frameworkBuildExport(dateien, projektName, info) {
  const ausgabe = prompt('Build-Ausgabeordner für ' + info.name + ' (bei Angular ggf. dist/PROJEKT/browser):', info.ausgabe);
  if (ausgabe === null) return;
  const ordner = sicherPfad(ausgabe);
  if (!ordner || ordner.startsWith('.') && ordner !== '.output/public') { alert('Ungültiger Ausgabeordner.'); return; }
  const kopie = { ...dateien };
  const workflow = [
    'name: Framework-Projekt bauen',
    'on:',
    '  workflow_dispatch:',
    'permissions:',
    '  contents: read',
    'jobs:',
    '  build:',
    '    runs-on: ubuntu-latest',
    '    steps:',
    '      - uses: actions/checkout@v4',
    '      - uses: actions/setup-node@v4',
    '        with:',
    '          node-version: 22',
    '      - run: npm install --no-audit --no-fund',
    '      - run: npm run build',
    '      - uses: actions/upload-artifact@v4',
    '        with:',
    '          name: fertige-webseite',
    '          path: ' + JSON.stringify(ordner),
    '          if-no-files-found: error'
  ].join('\n');
  kopie['.github/workflows/sd-framework-build.yml'] = workflow;
  kopie['SD-STUDIO-BUILD-ANLEITUNG.md'] =
    '# ' + info.name + ' – Projekt-Build\n\nDieses ZIP enthält den unveränderten Quellcode und einen GitHub-Actions-Build.\n' +
    '1. In ein neues GitHub-Repository hochladen.\n2. Actions → Framework-Projekt bauen → Run workflow.\n' +
    '3. Das Artefakt fertige-webseite herunterladen.\n\n' +
    'Build-Ausgabe: ' + ordner + '\n\n' +
    'Das Studio führt npm-Pakete aus Sicherheitsgründen nicht direkt im Browser aus.\n' +
    'Bei Next.js ist für eine statische Ausgabe gegebenenfalls output: export in next.config erforderlich.\n' +
    'Bei serverseitigen Framework-Funktionen ist ein eigener Server notwendig.\n';
  herunterladen(zipBauen(kopie), slug(projektName) + '-framework-build.zip');
  toast(info.name + '-Projekt mit GitHub-Actions-Build exportiert');
}
async function frameworkProjektExport() {
  if (!S.p) return;
  const p = S.p;
  try { await speichernJetzt(); } catch (e) { if (!speicherFehlerIstKonflikt(e)) return; }
  if (S.p !== p) return;
  const dateien = dateienFuerSpeicher(p);
  const info = frameworkErkennen(dateien);
  if (!info) { alert('Kein unterstütztes Framework in package.json erkannt. Für HTML/CSS/JS nutze den normalen Desktop-Export.'); return; }
  if (info.fehler) { alert(info.fehler); return; }
  if (!info.build) { alert(info.name + ' erkannt, aber in package.json fehlt ein build-Skript.'); return; }
  frameworkBuildExport(dateien, p.name, info);
}


/* Projekt-Assistent: statische Prüfung ohne Ausführen fremden Codes. */
function projektPruefen(dateien) {
  const pfade = Object.keys(dateien);
  const meldungen = [];
  const info = frameworkErkennen(dateien);
  const html = pfade.find(p => p === 'index.html') || pfade.find(p => p.endsWith('/index.html')) || pfade.find(p => /\.html?$/i.test(p));
  if (!pfade.length) meldungen.push('❌ Das Projekt enthält keine Dateien.');
  if (info && info.fehler) meldungen.push('❌ ' + info.fehler);
  else if (info) {
    meldungen.push('✓ Framework erkannt: ' + info.name);
    if (!info.build) meldungen.push('⚠ In package.json fehlt scripts.build.');
    if (!pfade.includes('package-lock.json') && !pfade.includes('npm-shrinkwrap.json')) meldungen.push('⚠ Keine npm-Lockdatei vorhanden. Builds können sich zwischen Versionen unterscheiden.');
    if (info.name === 'Next.js' || info.name === 'Nuxt') meldungen.push('⚠ Serverfunktionen können nicht als rein statische Desktop-App exportiert werden.');
  } else if (html) meldungen.push('✓ Webprojekt erkannt. HTML-Startdatei: ' + html);
  else meldungen.push('⚠ Keine HTML-Startdatei und kein unterstütztes Framework erkannt.');
  if (pfade.some(p => p.split('/').includes('node_modules'))) meldungen.push('⚠ node_modules im Projekt gefunden. Für den Build besser neu installieren.');
  if (pfade.some(p => /(^|\/)\.env(\.|$)/.test(p))) meldungen.push('⚠ Umgebungsdateien gefunden. Vor dem Export auf Zugangsdaten prüfen!');
  for (const pfad of pfade.filter(p => /\.html?$/i.test(p)).slice(0, 30)) {
    const inhalt = dateien[pfad];
    if (typeof inhalt !== 'string' || istBinaer(inhalt)) continue;
    const refs = [...inhalt.matchAll(/(?:src|href)\s*=\s*["']([^"']+)["']/gi)].map(m => m[1]);
    for (const ref of refs) {
      if (/^(?:https?:|data:|#|mailto:|javascript:|\/\/|\{)/i.test(ref)) continue;
      const ziel = ref.split(/[?#]/)[0];
      if (!ziel || ziel.startsWith('/')) continue;
      const teile = pfad.split('/'); teile.pop();
      for (const segment of ziel.split('/')) {
        if (segment === '..') teile.pop();
        else if (segment !== '.' && segment) teile.push(segment);
      }
      const lokal = teile.join('/');
      if (!dateien[lokal] && !/\.(?:html?|css|js|mjs|png|jpe?g|svg|gif|webp|ico|json|woff2?)$/i.test(lokal)) continue;
      if (dateien[lokal] == null && meldungen.length < 35) meldungen.push('⚠ Datei fehlt: ' + lokal + ' (verlinkt in ' + pfad + ')');
    }
  }
  return { info, html, meldungen };
}

/* KI-Projekt-Assistent: sichere Übergabe an KI und Import in ein NEUES Projekt.
   Ohne angebundene KI-API werden keine erfundenen KI-Ergebnisse angezeigt. */
function kiProjektAnweisung(wunsch) {
  const beschreibung = String(wunsch || '').trim().slice(0, 4000);
  if (!beschreibung) return '';
  return [
    'Du bist ein erfahrener Webentwickler. Erstelle ein vollständiges, direkt lauffähiges Projekt.',
    'Wunsch des Benutzers:',
    beschreibung,
    '',
    'Antworte mit vollständig ausgeschriebenen Dateien, jede Datei in einem eigenen Markdown-Codeblock.',
    'Schreibe unmittelbar vor jeden Codeblock den relativen Dateipfad, z. B. index.html, css/style.css oder js/app.js.',
    'Verwende für einfache Webseiten HTML, CSS und JavaScript ohne externe Build-Abhängigkeiten.',
    'Erstelle mindestens index.html, css/style.css und js/app.js.',
    'Verwende keine Geheimnisse, API-Schlüssel oder Zugangsdaten.',
    'Achte darauf, dass alle lokalen Links und Dateipfade zusammenpassen.',
    'Keine Platzhalter wie TODO oder „hier Code einfügen“.'
  ].join('\n');
}
async function kiProjektAssistent() {
  const wunsch = prompt('✨ KI-Projekt-Assistent\n\nBeschreibe deine gewünschte Website oder App:');
  if (!wunsch || !wunsch.trim()) return;
  const anweisung = kiProjektAnweisung(wunsch);
  const auswahl = confirm(
    'Projekt-Anweisung ist vorbereitet.\n\nOK: Anweisung kopieren, in einem KI-Chat verwenden und die Antwort anschließend im Studio importieren.\n\nAbbrechen: Stattdessen ein neues HTML/CSS/JS-Starterprojekt erstellen.\n\nVorhandene Projekte bleiben unverändert.'
  );
  if (auswahl) {
    try { await navigator.clipboard.writeText(anweisung); toast('KI-Anweisung kopiert. KI-Antwort anschließend über „Anleitung/Code einfügen“ importieren.'); }
    catch (e) { prompt('KI-Anweisung zum Kopieren:', anweisung); }
    return;
  }
  const nameBasis = slug(wunsch).slice(0, 42) || 'ki-projekt';
  let name = nameBasis, nr = 2;
  while (await projLesen(name)) name = nameBasis + '-' + nr++;
  const titel = wunsch.trim().slice(0, 100);
  const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const dateien = {
    'index.html': '<!doctype html>\n<html lang="de">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1">\n<title>' + esc(titel) + '</title>\n<link rel="stylesheet" href="css/style.css">\n</head>\n<body>\n<main><h1>' + esc(titel) + '</h1><p>Dein neues Projekt ist bereit. Ergänze hier die gewünschten Inhalte.</p><button id="start">Loslegen</button><p id="status" role="status"></p></main>\n<script src="js/app.js"></script>\n</body>\n</html>\n',
    'css/style.css': 'body{margin:0;font:16px system-ui,sans-serif;background:#f5f3ff;color:#221b3d}main{max-width:760px;margin:12vh auto;padding:32px;background:white;border-radius:20px;box-shadow:0 12px 40px #221b3d16}button{background:#6d28d9;color:white;border:0;border-radius:10px;padding:12px 22px;cursor:pointer}',
    'js/app.js': "document.getElementById('start').addEventListener('click',()=>{document.getElementById('status').textContent='Das Projekt funktioniert!';});",
    'PROJEKT-IDEE.md': '# Projektidee\n\n' + wunsch.trim() + '\n\nDies ist ein Starterprojekt, keine KI-generierte Umsetzung. Für KI-generierten Code die KI-Anweisung verwenden.\n'
  };
  if (S.p && S.geaendert) { try { await speichernJetzt(); } catch (e) { toast('Neues Projekt nicht erstellt: Speichern fehlgeschlagen.'); return; } }
  await projSchreiben({name,dateien,haupt:'index.html',versionen:[],erstellt:Date.now()});
  await projektOeffnen(name);
  toast('Neues Starterprojekt erstellt – bestehende Projekte bleiben unverändert.');
}


/* Automatischer Fehlerfinder: rein statische Analyse, niemals fremden Code ausführen. */
function fehlerFinden(dateien) {
  const probleme = [];
  const melden = (datei, text, typ, reparatur) => probleme.push({datei,text,typ,reparatur});
  for (const [datei,inhalt] of Object.entries(dateien)) {
    if (typeof inhalt !== 'string' || istBinaer(inhalt)) continue;
    if (/\.json$/i.test(datei)) {
      try { JSON.parse(inhalt); }
      catch (e) { melden(datei,'Ungültiges JSON: '+e.message,'json'); }
    }
    if (/\.html?$/i.test(datei)) {
      const refs = [...inhalt.matchAll(/\b(?:src|href)\s*=\s*["']([^"']+)["']/gi)];
      for (const match of refs) {
        const ref = match[1].split(/[?#]/)[0];
        if (!ref || /^(?:[a-z][\w+.-]*:|\/\/|#|\/|\{)/i.test(ref)) continue;
        const teile = datei.split('/').slice(0,-1);
        for (const segment of ref.split('/')) {
          if (segment === '..') { if (!teile.length) { teile.push('..'); break; } teile.pop(); }
          else if (segment && segment !== '.') teile.push(segment);
        }
        const ziel = teile.join('/');
        if (ziel.startsWith('..')) continue;
        if (dateien[ziel] == null) melden(datei,'Verlinkte Datei fehlt: '+ziel,'referenz',{art:'platzhalter',ziel});
      }
    }
  }
  if (typeof dateien['package.json'] === 'string') {
    try {
      const pkg = JSON.parse(dateien['package.json']);
      const deps = {...pkg.dependencies,...pkg.devDependencies};
      if (Object.keys(deps).some(n => ['react','vue','svelte','next','nuxt','@angular/core','vite'].includes(n)) &&
          (!pkg.scripts || typeof pkg.scripts.build !== 'string' || !pkg.scripts.build.trim())) {
        melden('package.json','Build-Skript fehlt (scripts.build).','build');
      }
    } catch (e) { /* bereits als JSON-Fehler erfasst */ }
  }
  return probleme.slice(0,100);
}
async function automatischerFehlerfinder() {
  if (!S.p) { alert('Bitte zuerst ein Projekt öffnen.'); return; }
  const projekt = S.p;
  try { await speichernJetzt(); } catch (e) { toast('Fehlerprüfung abgebrochen: Speichern fehlgeschlagen.'); return; }
  if (S.p !== projekt) return;
  const funde = fehlerFinden(projekt.dateien);
  S.problemeProgramm = funde.map(f => ({datei:f.datei,text:f.text}));
  probleme(); unten('probleme');
  if (!funde.length) { toast('Keine Probleme bei der statischen Prüfung gefunden.'); return; }
  const reparierbar = funde.filter(f => f.reparatur && f.reparatur.art === 'platzhalter' &&
    sicherPfad(f.reparatur.ziel) === f.reparatur.ziel && !projekt.dateien[f.reparatur.ziel] &&
    /\.(?:css|js)$/i.test(f.reparatur.ziel));
  const bericht = 'Automatischer Fehlerfinder\n\n' +
    funde.slice(0,25).map(f => '• '+f.datei+': '+f.text).join('\n') +
    (funde.length > 25 ? '\n… weitere Probleme im Probleme-Fenster.' : '') +
    '\n\nStatische Analyse: Es wurde kein Code ausgeführt.' +
    (reparierbar.length ? '\n\nOK: '+reparierbar.length+' fehlende CSS/JS-Datei(en) als leere Platzhalter in einer NEUEN Projektkopie anlegen.\nAbbrechen: Nur Bericht anzeigen.' : '');
  if (!reparierbar.length || !confirm(bericht)) { if (!reparierbar.length) alert(bericht); return; }
  const kopie = {...projekt.dateien};
  for (const f of reparierbar) if (kopie[f.reparatur.ziel] == null) kopie[f.reparatur.ziel] =
    '/* Automatisch angelegter Platzhalter: '+f.reparatur.ziel.replace(/\*\//g,'')+' */\n';
  const basis = slug(projekt.name+'-repariert').slice(0,70);
  let name=basis, nummer=2;
  while (await projLesen(name)) name=basis+'-'+nummer++;
  if (!confirm('Reparierte Projektkopie „'+name+'“ erstellen? Das Original bleibt unverändert.')) return;
  try {
    await projSchreiben({name,dateien:kopie,haupt:projekt.haupt,versionen:[],erstellt:Date.now(),...(projekt.fremdQuelle?{fremdQuelle:projekt.fremdQuelle}:{})});
    await projektOeffnen(name);
    toast('Reparaturvorschlag als neues Projekt gespeichert.');
  } catch (e) { console.error(e); alert('Projektkopie konnte nicht gespeichert werden.'); }
}

async function projektAssistent() {
  if (!S.p) { alert('Bitte zuerst ein Projekt öffnen oder ZIP importieren.'); return; }
  const p = S.p;
  try { await speichernJetzt(); } catch (e) { toast('Projektprüfung: Speichern fehlgeschlagen.'); return; }
  if (S.p !== p) return;
  const pruefung = projektPruefen(p.dateien);
  const angebot = pruefung.info && !pruefung.info.fehler && pruefung.info.build
    ? 'Framework-Build vorbereiten'
    : pruefung.html && !pruefung.info ? 'Electron-Desktop-App exportieren'
    : null;
  const nachricht = 'SD Studio – Projektprüfung\n\n' + pruefung.meldungen.join('\n') +
    '\n\nDies ist eine statische Prüfung, kein ausgeführter Build.' +
    (angebot ? '\n\nOK: ' + angebot + '\nAbbrechen: Nur Prüfung' : '');
  if (!angebot) { alert(nachricht); return; }
  if (confirm(nachricht)) {
    if (pruefung.info) await frameworkProjektExport();
    else await desktopExport();
  }
}


/* Ein-Klick-App-Builder: nur Export-Kopien, niemals Projektdateien verändern. */
function appBuilderPlan(dateien) {
  const pruefung = projektPruefen(dateien);
  const framework = pruefung.info && !pruefung.info.fehler ? pruefung.info : null;
  const html = pruefung.html;
  const optionen = [];
  if (html && !framework) {
    optionen.push({id:'web', name:'Web-App (ZIP mit allen Quelldateien)'});
    optionen.push({id:'desktop', name:'Desktop-Installer (Windows, macOS, Linux via GitHub Actions)'});
  }
  if (framework && framework.build) optionen.push({id:'framework', name:framework.name + ' – Build-Paket für GitHub Actions'});
  if (html && framework) optionen.push({id:'source', name:'Quellcode als ZIP (kein fertiger Framework-Build)'});
  return {pruefung, framework, html, optionen};
}
async function einKlickAppBuilder() {
  if (!S.p) { alert('Bitte zuerst ein Projekt öffnen oder ZIP importieren.'); return; }
  const projekt = S.p;
  try { await speichernJetzt(); } catch (e) { if (!speicherFehlerIstKonflikt(e)) { alert('Export abgebrochen: Projekt konnte nicht gespeichert werden.'); return; } }
  if (S.p !== projekt) return;
  const exportDateien = dateienFuerSpeicher(projekt);
  const plan = appBuilderPlan(exportDateien);
  if (!plan.optionen.length) {
    alert('Für dieses Projekt ist noch kein passender App-Export verfügbar.\n\n' + plan.pruefung.meldungen.join('\n'));
    return;
  }
  const auswahl = prompt(
    '📦 Ein-Klick-App-Builder – ' + projekt.name + '\n\n' +
    plan.optionen.map((o,i) => (i+1) + '. ' + o.name).join('\n') +
    '\n\nProjektprüfung:\n' + plan.pruefung.meldungen.slice(0, 8).join('\n') +
    '\n\nNummer eingeben (Abbrechen = keine Änderung):', '1'
  );
  if (auswahl === null) return;
  const nummer = Number(auswahl.trim());
  if (!Number.isInteger(nummer) || nummer < 1 || nummer > plan.optionen.length) {
    alert('Bitte eine gültige Nummer auswählen.'); return;
  }
  const typ = plan.optionen[nummer-1].id;
  if (typ === 'desktop') {
    if (!confirm('Desktop-Export vorbereiten?\n\nEs wird ein ZIP mit Electron und GitHub-Actions-Build für Windows, macOS und Linux heruntergeladen. Fertige Installer werden erst beim Build erstellt. Codesignierung ist nicht enthalten. Das Originalprojekt bleibt unverändert.')) return;
    await desktopExport();
  } else if (typ === 'framework') {
    frameworkBuildExport(exportDateien, projekt.name, plan.framework);
  } else {
    herunterladen(zipBauen({...exportDateien}), slug(projekt.name) + (typ === 'source' ? '-quellcode' : '-web-app') + '.zip');
    toast('Projektkopie als ZIP exportiert.');
  }
}

async function desktopExport() {
  if (!S.p) return;
  const projekt = S.p;
  try { await speichernJetzt(); } catch (e) { if (!speicherFehlerIstKonflikt(e)) return; }
  if (S.p !== projekt) return;
  const quelle = { ...dateienFuerSpeicher(projekt) };
  const start = Object.keys(quelle).find(p => p === 'index.html') || Object.keys(quelle).find(p => p.toLowerCase().endsWith('/index.html')) || Object.keys(quelle).find(p => p.toLowerCase().endsWith('.html') || p.toLowerCase().endsWith('.htm'));
  if (!start) { alert('Desktop-Export benötigt eine HTML-Datei.'); return; }
  const name = projekt.name.slice(0, 80) || 'SD Desktop App';
  const slugName = slug(name).replace(/[^a-z0-9-]/g, '').slice(0, 45);
  const pkg = {name:'sd-'+slugName,version:'1.0.0',private:true,main:'electron/main.cjs',scripts:{start:'electron .',dist:'electron-builder --publish never'},devDependencies:{electron:'^35.0.0','electron-builder':'^26.0.0'},build:{appId:'com.sd-studio.'+slugName,productName:name,directories:{output:'dist'},files:['electron/**/*','app/**/*','desktop-config.json','package.json'],asar:true,win:{target:['nsis']},mac:{target:['dmg']},linux:{target:['AppImage','deb'],category:'Development'}}};
  const dateien = {'package.json':JSON.stringify(pkg,null,2),'desktop-config.json':JSON.stringify({entry:start}), 'electron/main.cjs':"'use strict';\nconst {app,BrowserWindow,shell}=require('electron');\nconst path=require('node:path');\nconst {pathToFileURL}=require('node:url');\nconst entry=require('../desktop-config.json').entry;\nfunction createWindow(){\n const win=new BrowserWindow({width:1200,height:800,webPreferences:{nodeIntegration:false,contextIsolation:true,sandbox:true}});\n win.webContents.setWindowOpenHandler(({url})=>{if(/^https?:\\/\\//.test(url))shell.openExternal(url);return {action:'deny'};});\n win.webContents.on('will-navigate',(event,url)=>{const base=pathToFileURL(path.join(__dirname,'..','app')+path.sep).href;if(!url.startsWith(base))event.preventDefault();});\n win.loadFile(path.join(__dirname,'..','app',...entry.split('/')));\n}\napp.whenReady().then(()=>{createWindow();app.on('activate',()=>{if(BrowserWindow.getAllWindows().length===0)createWindow();});});\napp.on('window-all-closed',()=>{if(process.platform!=='darwin')app.quit();});",'.github/workflows/build-desktop.yml':"name: Desktop-Apps bauen\non:\n  workflow_dispatch:\n  push:\n    tags:\n      - 'v*'\npermissions:\n  contents: read\njobs:\n  build:\n    strategy:\n      fail-fast: false\n      matrix:\n        include:\n          - os: windows-latest\n            platform: windows\n          - os: macos-latest\n            platform: macos\n          - os: ubuntu-latest\n            platform: linux\n    runs-on: ${{ matrix.os }}\n    steps:\n      - uses: actions/checkout@v4\n      - uses: actions/setup-node@v4\n        with:\n          node-version: 22\n      - run: npm install --no-audit --no-fund\n      - run: npm run dist\n        env:\n          CSC_IDENTITY_AUTO_DISCOVERY: \"false\"\n      - uses: actions/upload-artifact@v4\n        with:\n          name: desktop-${{ matrix.platform }}\n          path: dist/\n          if-no-files-found: error",'README.md':"# SD Studio Desktop Export\n\nDieses ZIP enthält eine eigenständige Electron-Anwendung mit dem kopierten Webprojekt.\n\n## Lokal ausführen\nNode.js 22 installieren, ZIP entpacken, im Ordner npm install und npm start ausführen.\n\n## Installer erstellen\nZIP in ein NEUES GitHub-Repository hochladen. Unter Actions den Workflow \"Desktop-Apps bauen\" starten. Die Installationsdateien liegen nach erfolgreichem Build bei den Workflow-Artefakten. Alternativ lokal npm run dist ausführen.\n\nWindows: NSIS Setup; macOS: DMG; Linux: AppImage und DEB.\nNicht signierte Installer können Sicherheitswarnungen auslösen. Codesignierung/Notarisierung ist nicht eingerichtet.\nNur HTML/CSS/JavaScript-Webprojekte werden unterstützt. file:// kann bei Server-APIs, fetch und Routing Anpassungen erfordern.\nDas ursprüngliche Studio-Projekt bleibt unverändert.\n",'.gitignore':'node_modules/\\ndist/\\n'};
  for (const [pfad, inhalt] of Object.entries(quelle)) {
    const safe = sicherPfad(pfad);
    if (!safe || safe.startsWith('.') || safe.split('/').includes('node_modules')) continue;
    dateien['app/'+safe] = inhalt;
  }
  herunterladen(zipBauen(dateien), slug(name)+'-desktop-electron.zip');
  toast('Electron-Projekt mit Build für Windows, macOS und Linux heruntergeladen');
}

async function einzelHtml() {
  if (!S.p) return;
  try { await speichernJetzt(); } catch (e) { if (!speicherFehlerIstKonflikt(e)) throw e; }
  const d = dateienFuerSpeicher(S.p);
  Object.assign(S.p.dateien, d);
  const start = Object.keys(d).find(x => /(^|\/)index\.html$/.test(x)) || Object.keys(d).find(x => /\.html?$/.test(x));
  if (!start) { alert('In diesem Projekt gibt es keine HTML-Datei.'); return; }
  herunterladen(new Blob([htmlZusammenbauen(start)], { type: 'text/html' }), slug(S.p.name) + '.html'); toast('⬇ Eine einzige HTML-Datei mit allem drin gespeichert');
}

/* ---------------- Vorschau ---------------- */
async function swStarten() {
  if (!('serviceWorker' in navigator)) return false;
  try { const reg = await navigator.serviceWorker.register('vorschau-sw.js', { scope: 'vorschau/' });
    const w = reg.installing || reg.waiting || reg.active; if (w && w.state !== 'activated') await new Promise(ok => { w.addEventListener('statechange', () => { if (w.state === 'activated') ok(); }); setTimeout(ok, 4000); });
    S.swBereit = !!(reg.active || w); return S.swBereit; } catch (e) { return false; }
}
function relAufloesen(basis, ref) { if (/^(https?:|data:|blob:|mailto:|tel:|#|\/\/|javascript:)/i.test(ref)) return null; const t = (basis.includes('/') ? basis.slice(0, basis.lastIndexOf('/') + 1) : '') + ref.split(/[?#]/)[0]; const out = []; t.split('/').forEach(x => { if (x === '..') out.pop(); else if (x && x !== '.') out.push(x); }); return out.join('/'); }
/* Listen for errors in opaque-origin srcdoc previews, without sharing storage with Studio. */
function sichereVorschauBruecke() {
  const code = [
    '(function(){',
    'var P=window.parent;if(!P||P===window)return;',
    'var studioOrigin='+JSON.stringify(location.origin)+';',
    'function fmt(x){try{if(x instanceof Error)return x.message;if(typeof x==="object")return JSON.stringify(x);return String(x)}catch(_){return String(x)}}',
    'function send(kind,args,file,line){try{P.postMessage({sdVorschau:1,typ:kind,text:Array.prototype.map.call(args,fmt).join(" "),datei:file||null,zeile:line||null},"*")}catch(_){}}',
    '["log","info","warn","error"].forEach(function(kind){var original=console[kind];console[kind]=function(){send(kind,arguments);return original.apply(console,arguments)}});',
    'window.addEventListener("error",function(e){',
    'var src=String(e.filename||"");var m=/sd-studio-preview\\/([^?#\\s]+)/.exec(src);',
    'var file=null;try{if(m)file=decodeURIComponent(m[1])}catch(_){}',
    'send("fehler",[e.message||"Unbekannter JavaScript-Fehler"],file,e.lineno||null);',
    '});',
    'window.addEventListener("unhandledrejection",function(e){var reason=e.reason;send("fehler",["Promise: "+(reason&&reason.message||fmt(reason))],null,null)});',
    'var visual=false;',
    'window.addEventListener("message",function(e){if(e.source===P&&e.origin===studioOrigin&&e.data&&typeof e.data.sdVisual==="boolean")visual=e.data.sdVisual});',
    'window.addEventListener("message",function(e){if(e.source===P&&e.origin===studioOrigin&&typeof e.data?.sdFragment==="string"&&e.data.sdFragment){try{document.getElementById(decodeURIComponent(e.data.sdFragment))?.scrollIntoView()}catch(_){}}});',
    'window.addEventListener("dblclick",function(e){if(!visual||!e.target.closest)return;',
    'var n=e.target.closest("h1,h2,h3,h4,p,button,a,label,span,li");if(!n||n.children.length)return;',
    'var t=String(n.textContent||"").trim();if(!t||t.length>600)return;e.preventDefault();e.stopPropagation();',
    'P.postMessage({sdVorschau:1,typ:"visual-text",tag:n.tagName.toLowerCase(),text:t},"*");',
    '},true);',
    '})();'
  ].join('');
  return '<script>' + code.replace(/<\/script/gi, '<\\/script') + '<\/script>';
}

// Resolve only project-relative paths; never grant access to Studio storage.
function vorschauPfad(basis, ref, dateien) {
  if (typeof ref !== 'string' || !ref || /^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(ref)) return null;
  try {
    const path = ref.split(/[?#]/)[0];
    const parts = path.startsWith('/') ? [] : basis.split('/').slice(0,-1);
    for (const raw of path.split('/')) {
      const segment = decodeURIComponent(raw);
      if (!segment || segment === '.') continue;
      if (segment === '..') { if (!parts.length) return null; parts.pop(); }
      else { if (/[\\/]/.test(segment)) return null; parts.push(segment); }
    }
    if (!path || path.endsWith('/')) parts.push('index.html');
    const p = parts.join('/');
    return Object.prototype.hasOwnProperty.call(dateien,p) ? p : null;
  } catch (_) { return null; }
}
function vorschauMime(p) {
  const ext = p.split('.').pop().toLowerCase();
  return ({html:'text/html',htm:'text/html',css:'text/css',js:'text/javascript',mjs:'text/javascript',json:'application/json',svg:'image/svg+xml',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',gif:'image/gif',webp:'image/webp',avif:'image/avif',jxl:'image/jxl',woff:'font/woff',woff2:'font/woff2',ttf:'font/ttf',mp3:'audio/mpeg',mp4:'video/mp4',wasm:'application/wasm',xml:'application/xml',csv:'text/csv'})[ext] || 'text/plain';
}
function vorschauData(p, d, mime = vorschauMime) {
  const v = d[p];
  return /^data:[^,]*;base64,/.test(v) ? v : 'data:' + mime(p) + ';charset=utf-8,' + encodeURIComponent(v);
}
function vorschauCss(css, basis, d, stack = []) {
  return css.replace(/@import\s+(?:url\(\s*(['"]?)([^'")]+)\1\s*\)|(['"])([^'"]+)\3)\s*([^;]*);/gi,(m,q,a,q2,b,media)=>{
    const p=vorschauPfad(basis,(a||b).trim(),d);
    if(!p || stack.includes(p)) return m;
    const c=vorschauCss(d[p],p,d,stack.concat(p));
    return media.trim() ? '@media '+media.trim()+'{'+c+'}' : c;
  }).replace(/url\(\s*(?:(["'])(.*?)\1|([^)]*))\s*\)/gi,(m,q,a,b)=>{
    const p=vorschauPfad(basis,(a||b||'').trim(),d);
    return p ? 'url("'+vorschauData(p,d)+'")' : m;
  });
}
function vorschauDateiBruecke(start, d) {
  // This code runs inside the opaque iframe. Only project files are embedded.
  const runtime = function(start, files, resolve, dataUrl, mime, studioOrigin) {
    const nativeFetch = window.fetch.bind(window);
    window.fetch = async function(input, init) {
      const ref = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      const p = resolve(start, ref, files);
      if (!p) return nativeFetch(input, init);
      const method = String(init?.method || input?.method || 'GET').toUpperCase();
      if (method !== 'GET' && method !== 'HEAD') return new Response(null,{status:405});
      const response = await nativeFetch(dataUrl(p,files,mime), {signal:init?.signal || input?.signal});
      return new Response(method === 'HEAD' ? null : response.body,{status:200,headers:{'Content-Type':mime(p)}});
    };
    document.addEventListener('click', function(e) {
      const a = e.target.closest?.('a[href]');
      if (!a || a.hasAttribute('download') || e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      const ref = a.getAttribute('href'), p = resolve(start,ref,files);
      if (!p || !/\.html?$/i.test(p)) return;
      e.preventDefault();
      parent.postMessage({sdVorschau:1,typ:'navigation',text:p,fragment:ref.includes('#')?ref.slice(ref.indexOf('#')+1):''},studioOrigin);
    });
  };
  const code = '('+runtime.toString()+')('+[JSON.stringify(start).replace(/</g,'\\u003c'),JSON.stringify(d).replace(/</g,'\\u003c'),vorschauPfad.toString(),vorschauData.toString(),vorschauMime.toString(),JSON.stringify(location.origin)].join(',')+');';
  return '<script>'+code.replace(/<\/script/gi,'<\\/script')+'</script>';
}

function htmlZusammenbauen(start, isoliert = false) {   // für die Einzeldatei und die isolierte Vorschau
  const d = S.p.dateien; let h = d[start];
  h = h.replace(/<link\b[^>]*href=["']([^"']+)["'][^>]*>/gi, (m, href) => { if (!/stylesheet/i.test(m)) return m; const p = isoliert ? vorschauPfad(start, href, d) : relAufloesen(start, href); return p && d[p] != null ? '<style>/* ' + p + ' */\n' + (isoliert ? vorschauCss(d[p],p,d,[p]) : d[p]) + '\n</style>' : m; });
  h = h.replace(/<script\b([^>]*)\bsrc=["']([^"']+)["']([^>]*)><\/script>/gi, (m, a, src, b) => {
    const p = relAufloesen(start,src);
    if(!p||d[p]==null)return m;
    if(/\btype\s*=\s*["']module["']/i.test(a+' '+b)){
      try {
        const url=window.SDStudioModules?.bundle(p,d);
        if(!url)throw Error('Module-Unterstützung nicht geladen');
        return '<script type="module" src="'+url+'"><\/script>';
      } catch(e) {
        return '<script>console.error('+JSON.stringify('Modul-Vorschau: '+e.message)+');<\/script>';
      }
    }
    return '<script'+a+b+'>/* '+p+' */\n'+d[p].replace(/<\/script/gi,'<\\/script')+'\n//# sourceURL=sd-studio-preview/'+encodeURIComponent(p)+'\n<\/script>';
  });
  h = h.replace(/(src|href)=["']([^"']+\.(?:png|jpe?g|gif|webp|svg|ico|avif|jxl))["']/gi, (m, attr, ref) => { const p = relAufloesen(start, ref); if (!p || d[p] == null) return m; const v = d[p]; return attr + '="' + (istBinaer(v) ? v : 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(v)) + '"'; });
  if (isoliert) {
    h = h.replace(/<style\b([^>]*)>([\s\S]*?)<\/style>/gi,(m,a,c)=>'<style'+a+'>'+vorschauCss(c,start,d)+'</style>');
    h = h.replace(/\bstyle=(["'])(.*?)\1/gi,(m,q,c)=>'style='+q+vorschauCss(c,start,d).replaceAll(q,q==='"'?'&quot;':'&#39;')+q);
    h = h.replace(/\b(src|poster|href)=(["'])(.*?)\2/gi,(m,a,q,ref)=>{
      const p=vorschauPfad(start,ref,d);
      return p && !/\.html?$/i.test(p) ? a+'='+q+vorschauData(p,d)+q : m;
    });
  }
  const bridge = sichereVorschauBruecke() + (isoliert ? vorschauDateiBruecke(start,d) : '');
  return /<head\b[^>]*>/i.test(h) ? h.replace(/<head\b[^>]*>/i, head => head + bridge) : bridge + h;
}
function startSeite() { const d = Object.keys(S.p.dateien); if (S.aktiv && /\.html?$/i.test(S.aktiv)) return S.aktiv; return d.find(x => x === 'index.html') || d.find(x => /(^|\/)index\.html$/.test(x)) || d.find(x => /\.html?$/i.test(x)); }
/* Alle Projekte bleiben origin-isoliert. Fremdcode hat zusätzlich weniger Sandbox-Berechtigungen. */
function istIsoliert(p) { return !!p && (Object.prototype.hasOwnProperty.call(p, 'kiQuelle') || !!p.fremdQuelle); }
function vorschauSandbox(p) {
  return istIsoliert(p) ? 'allow-scripts allow-forms' : 'allow-scripts allow-forms allow-modals allow-popups allow-downloads';
}
async function projektVertrauen() {
  if (!S.p || !S.p.fremdQuelle) { toast('Die Vorschau bleibt isoliert.'); return; }
  if (!confirm('Diesem Projekt vertrauen?\n\nDie Vorschau bleibt isoliert, ohne Zugriff auf Studio-Daten. Bei Nicht-KI-Projekten werden zusätzliche Funktionen wie Pop-ups und Downloads erlaubt.')) return;
  delete S.p.fremdQuelle; await projSchreiben(S.p); toast('Vertrauensstatus aktualisiert; die Vorschau bleibt isoliert.'); if (istWebProjekt() && !$('vorschau').hidden) vorschau(true);
}
async function vorschau(neu, ziel, fragment = '') {
  if (!S.p) return; const start = ziel || startSeite(); if (!start) { $('vorschau').hidden = true; return; }
  const vorschauProjekt = S.p;
  try { await speichernJetzt(); }
  catch (err) { toast('Vorschau nicht aktualisiert: Speichern fehlgeschlagen.'); return; }
  if (S.p !== vorschauProjekt) return;
  $('vorschau').hidden = false; S.problemeVorschau = []; diagnoseAktualisieren(); if (neu) S.konsole = [];
  const f = $('frame');
  f.onload=()=>{try{f.contentWindow.postMessage({sdVisual:!!S.visuellerModus,sdFragment:fragment},'*')}catch(_){}};
  // srcdoc umgeht Service-Worker-Navigationsprobleme bei opaken Origins.
  f.setAttribute('sandbox', vorschauSandbox(S.p));
  f.removeAttribute('src');
  S.vorschauSeite = start;
  f.srcdoc = htmlZusammenbauen(start,true);
  $('url').value = '/' + start + ' (sichere lokale Vorschau)';
  if (neu) konfetti();
}
window.addEventListener('message', e => { const m = e.data; if (e.origin !== 'null' || !m || m.sdVorschau !== 1 || e.source !== $('frame').contentWindow || typeof m.text !== 'string' || !['log','info','warn','error','fehler','visual-text','navigation'].includes(m.typ)) return;
  if(m.typ==='navigation') {
    if (S.p && Object.prototype.hasOwnProperty.call(S.p.dateien,m.text) && /\.html?$/i.test(m.text)) vorschau(false,m.text,typeof m.fragment==='string'?m.fragment:'');
    return;
  }
  if(m.typ==='visual-text'){
    if(S.visuellerModus)visuellerTextAendern(m).catch(err=>toast('Visuelle Bearbeitung fehlgeschlagen: '+err.message));
    return;
  }
  S.konsole.push(m); if (S.konsole.length > 300) S.konsole.shift(); konsoleZeigen();
  if (m.typ === 'fehler' || m.typ === 'error') {
    const match = /\(([^():]+):(\d+)\)\s*$/.exec(m.text);
    const file = typeof m.datei === 'string' && S.p?.dateien?.[m.datei] != null ? m.datei : (match ? match[1] : null);
    const line = Number.isInteger(m.zeile) && m.zeile > 0 ? m.zeile : (match ? +match[2] : null);
    S.problemeVorschau.push({ text: m.text, datei: file, zeile: line });
    if (S.problemeVorschau.length > 100) S.problemeVorschau.shift();
    probleme();
  } });
async function visuellerTextAendern(m){
 if(!S.visuellerModus||!S.p||!window.SDStudioVisualText)return;
 const original=S.p,oldStart=S.vorschauSeite||startSeite();if(!oldStart)return;
 const originalText=String(m.text||'');
 if(!originalText||originalText.length>600)return;
 const neu=prompt('✏️ Text in '+oldStart+' ändern:',originalText);
 if(neu===null||neu===originalText)return;
 const dateien={...S.p.dateien};
 for(const [name,doc] of Object.entries(S.docs))if(doc?.getValue)dateien[name]=doc.getValue();
 let update;
 try{update=window.SDStudioVisualText.replaceText(dateien[oldStart],m.tag,originalText,neu);}
 catch(e){toast(e.message);return}
 await versionNeu('Vor visueller Textänderung',true);
 if(S.p!==original)throw Error('Projekt wurde gewechselt.');
 if(S.p.dateien[oldStart]!==dateien[oldStart]&&S.docs[oldStart]?.getValue()!==dateien[oldStart])
  throw Error('Der Quelltext wurde inzwischen geändert.');
 S.p.dateien[oldStart]=update.content;
 delete S.docs[oldStart];
 await projSchreiben(S.p);
 if(S.aktiv===oldStart)dateiOeffnen(oldStart,update.line);
 diagnoseAktualisieren();
 await vorschau(true);
 toast('✓ Text geändert und vorherige Version gesichert.');
}
function visuellenModusSchalten(){
 if(!S.p||!startSeite()){toast('Zum visuellen Bearbeiten zuerst eine HTML-Datei öffnen.');return}
 S.visuellerModus=!S.visuellerModus;
 $('visTextBtn').classList.toggle('an',S.visuellerModus);
 $('visTextBtn').setAttribute('aria-pressed',String(S.visuellerModus));
 if(S.visuellerModus){
   vorschau(true);
   toast('✏️ Textmodus: Überschrift, Text oder Knopf in der Vorschau doppelklicken.');
 }else{
   try{$('frame').contentWindow.postMessage({sdVisual:false},'*')}catch(_){}
   toast('Visueller Textmodus ausgeschaltet.');
 }
}
function konsoleZeigen() { const box = $('konsoleAus'); if (!box) return; box.innerHTML = ''; S.konsole.slice(-200).forEach(m => { const z = document.createElement('div'); z.className = 'kz ' + m.typ; z.textContent = ({ error: '⨯ ', fehler: '⨯ ', warn: '⚠ ', ergebnis: '← ' }[m.typ] || '') + m.text; box.appendChild(z); }); box.scrollTop = box.scrollHeight;
  const n = S.konsole.filter(m => m.typ === 'error' || m.typ === 'fehler').length; $('konsoleAnz').textContent = n ? n : ''; }
function geraet(w) { $('frame').style.width = w; document.querySelectorAll('#geraete button').forEach(b => b.classList.toggle('an', b.dataset.w === w)); }

/* ---------------- Programme über wandbox.org ---------------- */
const WB = 'https://wandbox.org/api/', WB_STD = { cpp: 'gcc-13.2.0', c: 'gcc-13.2.0-c', csharp: 'mono-6.12.0.199', java: 'openjdk-jdk-22+36', rust: 'rust-1.82.0', go: 'go-1.23.2', python: 'cpython-3.12.7', node: 'nodejs-20.17.0', typescript: 'typescript-5.6.2', php: 'php-8.3.12', ruby: 'ruby-3.4.9', perl: 'perl-5.42.0', lua: 'lua-5.4.7', swift: 'swift-6.0.1', scala: 'scala-3.5.1', haskell: 'ghc-9.10.1', rlang: 'r-4.4.1', bash: 'bash', sql: 'sqlite-3.46.1', julia: 'julia-1.10.5' };
const SPR = { cpp: 'C++', c: 'C', csharp: 'C#', java: 'Java', rust: 'Rust', go: 'Go', python: 'Python', node: 'JavaScript (Node.js)', typescript: 'TypeScript', php: 'PHP', ruby: 'Ruby', perl: 'Perl', lua: 'Lua', swift: 'Swift', scala: 'Scala', haskell: 'Haskell', rlang: 'R', bash: 'Bash', sql: 'SQL (SQLite)', julia: 'Julia', kotlin: 'Kotlin' };
let wbListe = null, wbKette = Promise.resolve();
function programmSprache(p) { const e = (p || '').split('.').pop().toLowerCase(); return { py: 'python', c: 'c', cc: 'cpp', cpp: 'cpp', cxx: 'cpp', cs: 'csharp', java: 'java', rs: 'rust', go: 'go', php: 'php', rb: 'ruby', pl: 'perl', lua: 'lua', swift: 'swift', scala: 'scala', hs: 'haskell', r: 'rlang', sh: 'bash', sql: 'sql', jl: 'julia', kt: 'kotlin' }[e] || null; }
async function wbCompiler(sp) { if (!wbListe) wbListe = fetch(WB + 'list.json').then(r => r.json()).catch(() => []); const l = await wbListe;
  const regel = { cpp: x => x.language === 'C++' && /^gcc-\d/.test(x.name), c: x => x.language === 'C' && /^gcc-\d/.test(x.name), csharp: x => x.language === 'C#' && /^mono-/.test(x.name), java: x => x.language === 'Java' && /^openjdk-/.test(x.name), rust: x => x.language === 'Rust' && /^rust-\d/.test(x.name), go: x => x.language === 'Go' && /^go-\d/.test(x.name), python: x => x.language === 'Python' && /^cpython-3\.\d+\.\d+$/.test(x.name), node: x => x.language === 'JavaScript' && /^nodejs-\d/.test(x.name), typescript: x => x.language === 'TypeScript' && /^typescript-\d/.test(x.name), php: x => x.language === 'PHP' && /^php-\d/.test(x.name), ruby: x => x.language === 'Ruby' && /^ruby-3\.\d/.test(x.name), perl: x => x.language === 'Perl' && /^perl-\d/.test(x.name), lua: x => x.language === 'Lua' && /^lua-5\.4/.test(x.name), swift: x => x.language === 'Swift' && /^swift-\d/.test(x.name), scala: x => x.language === 'Scala' && /^scala-3/.test(x.name), haskell: x => x.language === 'Haskell' && /^ghc-\d/.test(x.name), rlang: x => x.language === 'R' && /^r-\d/.test(x.name), julia: x => x.language === 'Julia' && /^julia-\d/.test(x.name) }[sp];
  const f = Array.isArray(l) && regel ? l.find(regel) : null; return f ? f.name : WB_STD[sp]; }
function wbSenden(body) { const lauf = wbKette.then(async () => { for (let i = 0; i < 4; i++) { const r = await fetch(WB + 'compile.json', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); const tx = await r.text();
    if (/^Error: Too many/i.test(tx) || r.status === 429) { await new Promise(ok => setTimeout(ok, 2500 * (i + 1))); continue; } try { return JSON.parse(tx); } catch (e) { throw new Error('Online-Compiler antwortet nicht richtig: ' + tx.slice(0, 120)); } }
    throw new Error('Online-Compiler ist gerade überlastet – bitte gleich nochmal.'); }); wbKette = lauf.catch(() => {}); return lauf; }
async function programmStarten(spWahl) {
  const sp = spWahl || programmSprache(S.aktiv); await speichernJetzt();
  const info = sp === 'python' ? (i => ({ gruende: [i.pakete.length ? 'Python-Pakete: ' + i.pakete.map(k => k + (PIP_NAMEN[k] ? ' (' + PIP_NAMEN[k] + ')' : '')).join(', ') : '', i.fenster ? 'ein Fenster (tkinter/turtle)' : ''].filter(Boolean) }))(pyFremde(S.p.dateien)) : nurAufPc(sp, S.p.dateien);
  if (sp === 'python' && window.SDPython && einst().pyLokal !== false) info.gruende = info.gruende.filter(g => !/^Python-Pakete/.test(g));   // Pyodide lädt viele Pakete selbst
  if (info.gruende.length) { const w = await pcFrage(info); if (!w) return; if (w === 'pc') return aufPcAusfuehren(); if (w === 'paket') return zipExport(); }
  let stdinText = ($('eingabe').value || '').replace(/ \| /g, '\n'); if (!stdinText.trim() && liestEingabe(sp, S.p.dateien)) { const e = await eingabeFragen(sp); if (e == null) return; stdinText = e; }
  if (sp === 'python' && window.SDPython && einst().pyLokal !== false) {
    const d0 = S.p.dateien, k0 = Object.keys(d0);
    const h = S.aktiv && /\.pyw?$/.test(S.aktiv) ? S.aktiv : (k0.find(x => /(^|\/)(main|app)\.py$/.test(x)) || k0.find(x => /\.py$/.test(x)));
    const texte = {}; for (const [k, v] of Object.entries(d0)) if (typeof v === 'string' && !/^data:/.test(v)) texte[k] = v;
    unten('ausgabe'); ansicht('ausgabe'); S.problemeProgramm = []; probleme(); $('starten').disabled = true;
    let r; try { r = await SDPython.starten({ dateien: texte, haupt: h, stdin: stdinText }); } finally { $('starten').disabled = false; }
    if (r !== 'fallback') { if (r === 'ok' && !S.p.erfolg) { S.p.erfolg = 1; konfetti(); } return; }
  }
  if (!store.get('sdStudioWbDatenschutzOk', false)) { if (!confirm('Externer Dienst: wandbox.org\n\nFür ' + SPR[sp] + ' werden Programmcode, benötigte Quelldateien und Eingaben (stdin) an wandbox.org übertragen. Keine Passwörter, Zugangsschlüssel oder vertraulichen Daten mitsenden. Python wird bevorzugt lokal mit Pyodide ausgeführt.\n\nEinverstanden?')) return; store.set('sdStudioWbDatenschutzOk', true); }
  const d = S.p.dateien, alle = Object.keys(d).filter(x => programmSprache(x) === sp || (sp === 'cpp' && /\.(h|hpp)$/.test(x)) || (sp === 'c' && /\.h$/.test(x)) || (sp === 'node' && /\.(m?js|cjs|json)$/.test(x) && !/^package(-lock)?\.json$/.test(x)) || (sp === 'typescript' && /\.ts$/.test(x)));
  let haupt = S.aktiv; const t = d[haupt];
  const mainRe = { cpp: /\bint\s+main\s*\(/, c: /\bint\s+main\s*\(/, java: /static\s+void\s+main\s*\(/, csharp: /static\s+(async\s+)?\S+\s+Main\s*\(/, rust: /fn\s+main\s*\(/, go: /func\s+main\s*\(/, python: /./, node: /./, typescript: /./ }[sp] || /./;
  if (!mainRe.test(t)) haupt = alle.find(x => mainRe.test(d[x])) || haupt;
  const basis = haupt.includes('/') ? haupt.slice(0, haupt.lastIndexOf('/') + 1) : '';
  const neben = alle.filter(n => n !== haupt && n.startsWith(basis)).map(n => ({ file: n.slice(basis.length), code: d[n] }));
  let code = d[haupt]; if (sp === 'java') { const ohnePaket = t => t.replace(/^\s*package\s+[\w.]+\s*;[ \t]*$/m, ''); code = ohnePaket(code).replace(/\bpublic\s+((?:final\s+|abstract\s+)?class\s+)/, '$1'); neben.forEach(f => { f.code = ohnePaket(f.code); }); }
  const roh = []; if (sp === 'cpp' || sp === 'c' || sp === 'csharp') neben.filter(f => /\.(c|cc|cpp|cxx|cs)$/.test(f.file)).forEach(f => roh.push(f.file)); if (sp === 'cpp') roh.push('-std=c++17'); if (sp === 'c') roh.push('-std=c11');
  unten('ausgabe'); ansicht('ausgabe'); const t0 = Date.now(), warte = () => ausgabe('⏳ Baue und starte ' + haupt + ' (' + SPR[sp] + ', online über wandbox.org) … ' + Math.round((Date.now() - t0) / 1000) + ' s' + (Date.now() - t0 > 8000 ? '\n(Java, Go und Node.js brauchen online oft 10–20 Sekunden – bitte kurz warten.)' : '')); warte(); const uhr = setInterval(warte, 1000);
  S.problemeProgramm = []; probleme(); $('starten').disabled = true;
  try { const r = await wbSenden({ compiler: await wbCompiler(sp), code, codes: neben, stdin: stdinText, 'compiler-option-raw': roh.join('\n') });
    const cErr = String(r.compiler_error || ''), out = String(r.program_output || ''), pErr = String(r.program_error || ''), st = String(r.status == null ? '' : r.status), name = haupt.split('/').pop();
    const fehlerText = (cErr + '\n' + pErr).replace(/\bprog\.(cc|c|java|rs|go|py|cs)\b/g, name);
    if (st !== '0' && /error/i.test(cErr) && !out) { ausgabe('❌ BAUFEHLER (' + SPR[sp] + ')\n\n' + fehlerText.trim()); fehlerSammeln(fehlerText, haupt); }
    else if (st !== '0' || r.signal) { ausgabe('❌ LAUFZEITFEHLER (Exit-Code ' + (st || '?') + (r.signal ? ', ' + r.signal : '') + ')\n\n' + (out ? 'Ausgabe:\n' + out + '\n' : '') + fehlerText.trim() + (/No module named|ModuleNotFoundError|_tkinter|no display name|TclError/.test(fehlerText) ? '\n\n💡 Online gibt es nur reines Python ohne Zusatz-Pakete (z. B. kein cv2/OpenCV, numpy, Flask) und ohne Fenster (tkinter). Solche Programme laufen in der PC-Version des SD KI-Agenten – dort installiert ▶ die Pakete automatisch.' : '')); fehlerSammeln(fehlerText, haupt); }
    else { ausgabe('✅ Gebaut und ausgeführt (' + SPR[sp] + ', online über wandbox.org)\n\n' + (out || '(keine Ausgabe)') + (cErr.trim() ? '\n\nHinweise vom Compiler:\n' + cErr.trim() : '')); if (!S.p.erfolg) { S.p.erfolg = 1; konfetti(); } }
  } catch (e) { ausgabe('❌ ' + e.message + (navigator.onLine ? '' : '\n➜ Keine Internetverbindung. Webseiten (HTML/CSS/JS) laufen auch offline, Programme brauchen Internet.')); }
  finally { clearInterval(uhr); $('starten').disabled = false; }
}
function fehlerSammeln(text, haupt) { const zeilen = text.split('\n'); const funde = []; zeilen.forEach(z => { for (const m of z.matchAll(/([\w./-]+\.(?:c|cc|cpp|cxx|h|hpp|cs|java|rs|go|py))(?::(\d+)|\((\d+),\d+\)|", line (\d+))/g)) { let k = m[1].replace(/^\.\//, ''); const nr = +(m[2] || m[3] || m[4]); const voll = S.p.dateien[k] != null ? k : Object.keys(S.p.dateien).find(x => x.endsWith('/' + k) || x.split('/').pop() === k.split('/').pop()) || haupt; funde.push({ text: z.trim(), datei: voll, zeile: nr }); } });
  const letzte = zeilen.reverse().find(z => /^\w*(Error|Exception)\b/.test(z.trim())); if (letzte && funde.length) funde[funde.length - 1].text = letzte.trim() + '  ·  ' + funde[funde.length - 1].datei + ':' + funde[funde.length - 1].zeile;
  S.problemeProgramm = funde.slice(0, 50); probleme(); if (funde.length) unten('probleme'); }
let diagnoseTimer = null;
function diagnoseAktualisieren() {
  if (!S.p || !window.SDKIDiagnose) { S.problemeAnalyse = []; probleme(); return []; }
  const files = { ...S.p.dateien };
  for (const [name, doc] of Object.entries(S.docs)) {
    if (doc && typeof doc.getValue === 'function') files[name] = doc.getValue();
  }
  try { S.problemeAnalyse = window.SDKIDiagnose.inspect(files); }
  catch (e) { console.warn('Studio-Diagnose:', e); S.problemeAnalyse = []; }
  if (window.SDLinter) SDLinter.nachDiagnose();
  probleme();
  return S.problemeAnalyse;
}
function diagnoseBald() {
  clearTimeout(diagnoseTimer);
  diagnoseTimer = setTimeout(() => diagnoseAktualisieren(), 350);
}
function diagnoseAnzeigen() {
  const issues = diagnoseAktualisieren();
  unten('probleme');
  if (typeof istHandy === 'function' && istHandy()) ansicht('ausgabe');
  toast(issues.length ? '🩺 ' + issues.length + ' mögliche Probleme gefunden.' : '✓ Keine Fehler in den geprüften Webdateien erkannt.');
}
function diagnoseKIStarten() {
  const alle = [...(S.problemeAnalyse || []), ...S.problemeProgramm, ...S.problemeVorschau];
  if (!S.p || !alle.length) { toast('Keine Probleme für die KI-Korrektur vorhanden.'); return; }
  if (!window.SDKICodingUI || !window.SDKIDiagnose) { toast('KI-Werkstatt ist nicht geladen.'); return; }
  window.SDKICodingUI.openDialog();
  if ($('kiOverlay').hidden) return;
  const normalized = alle.map(p => ({ file: p.file || p.datei || '(Vorschau)',
    line: p.line || p.zeile || 1, text: p.text || '', suggestion: p.suggestion || 'Fehler prüfen.' }));
  $('kiGoal').value = window.SDKIDiagnose.fixPrompt(normalized, S.p.name).slice(0, 3000);
  $('kiGoal').focus();
}
function probleme() {
  const box = $('problemListe'); box.replaceChildren();
  const alle = [...(S.problemeAnalyse || []), ...S.problemeProgramm, ...S.problemeVorschau];
  alle.forEach(p => {
    const z = document.createElement('div'), warn = p.severity === 'warning';
    z.className = 'pr ' + (warn ? 'warn' : 'error');
    const file = p.file || p.datei, line = p.line || p.zeile;
    z.textContent = (warn ? '⚠ ' : '⨯ ') + (file ? file + (line ? ':' + line : '') + '  ' : '') +
      p.text + (p.suggestion ? ' – ' + p.suggestion : '');
    if (file && S.p && S.p.dateien[file] != null) {
      z.tabIndex = 0; z.title = 'Datei an dieser Stelle öffnen';
      z.onclick = () => { dateiOeffnen(file, line); if (typeof istHandy === 'function' && istHandy()) ansicht('code'); };
      z.onkeydown = e => { if (e.key === 'Enter') z.click(); };
    }
    box.appendChild(z);
  });
  if (!alle.length) {
    const tip = document.createElement('div'); tip.className = 'hinweis';
    tip.textContent = '✓ Keine Probleme in den geprüften Dateien erkannt. Externe Dienste und Framework-Builds sind nicht vollständig prüfbar.';
    box.appendChild(tip);
  }
  $('problemAnz').textContent = alle.length || '';
  $('sbProbleme').textContent = '⨯ ' + alle.length;
  if ($('diagnoseKI')) $('diagnoseKI').disabled = !alle.length;
  // Der explizite Fehlerfinder besitzt seine Statusanzeige, solange sein Panel im KI-Dialog liegt.
  // Automatische Vorschau-/Lint-Meldungen aktualisieren weiterhin Liste und Zähler.
  if ($('diagnoseStand') && !(!$('kiOverlay')?.hidden && $('kiDiagnoseSlot')?.contains($('diagnoseStand')) && $('diagnoseStand').textContent.startsWith('Fehlerfinder:'))) $('diagnoseStand').textContent =
    (S.problemeAnalyse || []).length + ' statische Hinweise · ' +
    (S.problemeVorschau.length + S.problemeProgramm.length) + ' Laufzeitmeldungen';
}

/* ---------------- Ausführen ---------------- */
async function ausfuehren() {
  if (S.p && Object.prototype.hasOwnProperty.call(S.p,'kiQuelle') && !confirm('Dieser Code wurde von einer KI vorgeschlagen und nicht automatisch geprüft. Möchtest du ihn jetzt in einer isolierten Browser-Vorschau ausführen?\n\nUnbekannten Code nie mit privaten Daten oder Zugangsdaten testen.')) return;
  if (!S.p) { vorlagenWaehlen(); return; }
  if (S.aktiv && programmSprache(S.aktiv)) return programmStarten();
  if (S.aktiv && /\.(m?js|cjs|ts)$/.test(S.aktiv)) { const t = S.p.dateien[S.aktiv] || '', name = S.aktiv.split('/').pop();
    const inHtml = Object.entries(S.p.dateien).some(([p, h]) => /\.html?$/.test(p) && typeof h === 'string' && h.includes(name));
    const dom = /\b(document|window|localStorage|alert\(|addEventListener|querySelector)/.test(t);
    if (inHtml && startSeite()) { vorschau(true); ansicht('vorschau'); ausgabe('▶ Vorschau gestartet – ' + name + ' läuft in der Webseite. console.log erscheint unter KONSOLE.'); return; }
    if (dom && !/\.ts$/.test(S.aktiv)) { if (!confirm(name + ' benutzt die Webseite (document/window). Soll ich eine index.html anlegen, die das Skript lädt, und die Vorschau starten?')) return;
      const html = S.p.dateien['index.html'] == null ? 'index.html' : 'seite-' + name.replace(/\.\w+$/, '') + '.html';
      S.p.dateien[html] = '<!doctype html>\n<html lang="de">\n<head>\n  <meta charset="utf-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1">\n  <title>' + name + '</title>\n</head>\n<body>\n  <h1>' + name + '</h1>\n  <script src="' + S.aktiv + '"><\/script>\n</body>\n</html>\n';
      await projSchreiben(S.p); baum(); const alt = S.aktiv; dateiOeffnen(html); vorschau(true); ansicht('vorschau'); dateiOeffnen(alt); ausgabe('▶ ' + html + ' angelegt – sie lädt ' + name + '. Ausgaben von console.log stehen unter KONSOLE.'); return; }
    return programmStarten(/\.ts$/.test(S.aktiv) ? 'typescript' : 'node'); }
  if (startSeite()) { vorschau(true); ansicht('vorschau'); ausgabe('▶ Vorschau gestartet: ' + startSeite() + (S.swBereit ? ' – läuft wie auf einem echten Server (nur in deinem Browser).' : ' – einfache Vorschau (dein Browser unterstützt keinen Vorschau-Server).')); return; }
  const prog = Object.keys(S.p.dateien).find(programmSprache); if (prog) { dateiOeffnen(prog); return programmStarten(); }
  ausgabe('Nichts zum Ausführen gefunden. Lege eine index.html (Webseite) oder z. B. main.py an.');
}

/* ---------------- Unteres Feld ---------------- */
function unten(n) { document.querySelectorAll('#untenTabs button[data-u]').forEach(b => b.classList.toggle('an', b.dataset.u === n)); document.querySelectorAll('#unten [data-feld]').forEach(f => f.hidden = f.dataset.feld !== n); $('haupt').classList.remove('untenZu'); }
function ausgabe(t) { $('ausgabe').textContent = t; if (!$('unten').querySelector('[data-feld="ausgabe"]').hidden) return; }

/* ---------------- Seitenleiste ---------------- */
function seite(n) {
  document.querySelectorAll('#akt button[data-s]').forEach(b => b.classList.toggle('an', b.dataset.s === n));
  // The file tree stays in the sidebar. Search, versions and settings have their own dialog.
  document.querySelectorAll('#studioPanel [data-panel]').forEach(p => p.hidden = p.dataset.panel !== n);
  $('studioPanel').hidden = n === 'explorer';
  if (n === 'versionen') versionenZeigen();
  if (n !== 'explorer') setTimeout(() => $(n === 'suche' ? 'suchQ' : n === 'versionen' ? 'versText' : 'themaWahl').focus(), 30);
}
function sucheLaufen() { const q = $('suchQ').value, box = $('suchErg'); box.innerHTML = ''; if (!q || !S.p) return; const gross = $('suchGross').checked; let treffer = 0, dateien = 0;
  for (const [pfad, inhalt] of Object.entries(S.p.dateien)) { if (istBinaer(inhalt)) continue; const zeilen = inhalt.split('\n'); const funde = [];
    zeilen.forEach((z, i) => { if ((gross ? z : z.toLowerCase()).includes(gross ? q : q.toLowerCase())) funde.push([i + 1, z]); });
    if (!funde.length) continue; dateien++; treffer += funde.length; const k = document.createElement('div'); k.className = 'sd'; k.textContent = icon(pfad) + ' ' + pfad + ' (' + funde.length + ')'; box.appendChild(k);
    funde.slice(0, 50).forEach(([nr, z]) => { const r = document.createElement('div'); r.className = 'sz'; r.textContent = nr + ': ' + z.trim().slice(0, 120); r.onclick = () => dateiOeffnen(pfad, nr); box.appendChild(r); }); }
  const kopf = document.createElement('div'); kopf.className = 'hinweis'; kopf.textContent = treffer + ' Treffer in ' + dateien + ' Datei(en)'; box.prepend(kopf); }
async function ersetzenAlle() { const q = $('suchQ').value, n = $('ersetzQ').value; if (!q || !S.p) return; const gross = $('suchGross').checked; let z = 0;
  await versionNeu('Vor „Alle ersetzen“: ' + q, true);
  const re = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), gross ? 'g' : 'gi');
  for (const [pfad, inhalt] of Object.entries(S.p.dateien)) { if (istBinaer(inhalt)) continue; const neu = inhalt.replace(re, () => { z++; return n; }); if (neu !== inhalt) { S.p.dateien[pfad] = neu; if (S.docs[pfad] && S.docs[pfad].setValue) S.docs[pfad].setValue(neu); } }
  await projSchreiben(S.p); sucheLaufen(); toast('↻ ' + z + '× ersetzt (Version davor gespeichert)'); if (istWebProjekt() && !$('vorschau').hidden) vorschau(false); }
async function versionNeu(text, still) {
  const projekt=S.p;if(!projekt)return;
  await speichernJetzt();
  if(S.p!==projekt)throw Error('Projektwechsel während Versionssicherung');
  const vorher=projekt.versionen;
  projekt.versionen=[{t:Date.now(),text:text||'Version',dateien:JSON.parse(JSON.stringify(projekt.dateien))},...(vorher||[])].slice(0,30);
  try{await projSchreiben(projekt);}
  catch(e){if(S.p!==projekt){projekt.versionen=vorher;throw e;}projekt.versionen=projekt.versionen.slice(0,5);try{await projSchreiben(projekt);}catch(err){projekt.versionen=vorher;throw err;}}
  if(S.p!==projekt)throw Error('Projektwechsel während Versionssicherung');
  if(!still){toast('🕘 Version gespeichert');versionenZeigen();}
}
function versionenZeigen() { const box = $('versListe'); box.innerHTML = ''; const l = (S.p && S.p.versionen) || [];
  if (!l.length) box.innerHTML = '<div class="hinweis">Noch keine Versionen. Speichere einen Stand, bevor du größere Änderungen machst.</div>';
  l.forEach((v, i) => { const r = document.createElement('div'); r.className = 'vz'; r.innerHTML = '<b></b><small></small><button>↺ Zurückholen</button>'; r.querySelector('b').textContent = '● ' + v.text; r.querySelector('small').textContent = new Date(v.t).toLocaleString('de-DE') + ' · ' + Object.keys(v.dateien).length + ' Dateien';
    r.querySelector('button').onclick = async () => { if (!confirm('Projekt auf „' + v.text + '“ zurücksetzen? Der jetzige Stand wird vorher als Version gespeichert.')) return; await versionNeu('Vor dem Zurückholen', true); S.p.dateien = JSON.parse(JSON.stringify(v.dateien)); await projSchreiben(S.p); await projektOeffnen(S.p.name); toast('↺ Zurückgeholt: ' + v.text); }; box.appendChild(r); }); }

/* ---------------- Palette (Strg+P / Strg+Umschalt+P) ---------------- */
let PAL = null;
function palette(items, platzhalter, fn) { PAL = { alle: items, liste: items, wahl: 0, fn }; $('palette').hidden = false; const inp = $('palIn'); inp.value = ''; inp.placeholder = platzhalter;
  inp.oninput = () => { const q = inp.value.toLowerCase().trim(); PAL.liste = !q ? PAL.alle : PAL.alle.filter(x => { let i = 0; const t = (x.label + ' ' + (x.info || '')).toLowerCase(); for (const ch of q) { i = t.indexOf(ch, i); if (i < 0) return false; i++; } return true; }); PAL.wahl = 0; palZeigen(); };
  inp.onkeydown = e => { if (e.key === 'ArrowDown') { e.preventDefault(); PAL.wahl = Math.min(PAL.liste.length - 1, PAL.wahl + 1); palZeigen(); } else if (e.key === 'ArrowUp') { e.preventDefault(); PAL.wahl = Math.max(0, PAL.wahl - 1); palZeigen(); } else if (e.key === 'Enter') { e.preventDefault(); const x = PAL.liste[PAL.wahl]; palZu(); if (x) PAL.fn(x); } else if (e.key === 'Escape') { e.preventDefault(); palZu(); } };
  palZeigen(); inp.focus(); setTimeout(() => inp.focus(), 20); }
function palZeigen() { const box = $('palListe'); box.innerHTML = ''; PAL.liste.forEach((x, i) => { const e = document.createElement('div'); e.className = i === PAL.wahl ? 'an' : ''; e.innerHTML = '<span></span><small></small>'; e.querySelector('span').textContent = x.label; e.querySelector('small').textContent = x.info || ''; e.onclick = () => { palZu(); PAL.fn(x); }; box.appendChild(e); }); if (!PAL.liste.length) box.innerHTML = '<div style="opacity:.6;padding:8px">Nichts gefunden</div>'; }
function palZu() { $('palette').hidden = true; if (S.cm) S.cm.focus(); }
function dateiSuchen() { if (!S.p) return; palette(Object.keys(S.p.dateien).filter(d => !/\.gitkeep$/.test(d)).map(d => ({ label: icon(d) + ' ' + d.split('/').pop(), info: d, d })), 'Datei öffnen …', x => dateiOeffnen(x.d)); }
function befehle() { const B = [
  ['▶ Ausführen', 'F5', ausfuehren], ['＋ Neue Datei', '', () => neueDatei('')], ['＋ Neues Projekt (Vorlage)', '', vorlagenWaehlen], ['🎓 Programmier-Lernmodus', '', programmierLernmodus], ['🎓 Lernaufgabe prüfen', '', lernaufgabePruefen], ['🎓 Lernfortschritt', '', lernfortschrittAnzeigen], ['🎓 Teilnahmezertifikat erstellen', '', lernZertifikat], ['📋 Anleitung/Code einfügen → Projekt aufbauen', '', () => einfuegenDialog('')],
  ['📄 Datei öffnen …', 'Strg+P', dateiSuchen], ['🔎 JSON-Syntax prüfen', '', editorDiagnoseAnzeigen], ['✨ Code formatieren', 'Umschalt+Alt+F', formatieren], ['🧹 Ganze Datei leeren', '', dateiLeeren], ['📥 Ganze Datei durch Zwischenablage ersetzen', '', dateiErsetzen], ['🔍 In allen Dateien suchen', 'Strg+Umschalt+F', () => seite('suche')], ['🕘 Version speichern', '', () => { seite('versionen'); }],
  ['⬆ Dateien hochladen', '', () => $('hochDatei').click()], ['⬆ Ordner hochladen', '', () => $('hochOrdner').click()], ['⬆ ZIP öffnen', '', () => $('hochZip').click()], ['🔓 Importiertem Projekt vertrauen', '', projektVertrauen],
  ['🌐 Online stellen (eigener Link)', '', onlineDialog], ['🌐 Meine Seiten online', '', meineSeiten], ['🗑 Seite offline nehmen', '', seiteLoeschen], ['💻 Auf meinem PC ausführen (SD KI-Agent)', '', aufPcAusfuehren], ['🖥 KI im Terminal (Gemini, Claude, Codex – PC)', '', () => window.SDPcTerminal && SDPcTerminal.kiImTerminal()], ['🖥 PC-Ordner öffnen (z. B. Unreal-Projekt)', '', () => window.SDPcOrdner && SDPcOrdner.oeffnen()], ['⬇ Projekt als ZIP', '', zipExport], ['🚀 Ein-Klick-App-Builder', '', einKlickAppBuilder], ['📦 Desktop-App exportieren (Windows/macOS/Linux)', '', desktopExport], ['⚙ Framework-Projekt bauen (React/Vue/Angular)', '', frameworkProjektExport], ['🔎 Automatischer Fehlerfinder', '', automatischerFehlerfinder], ['🧪 Projekt prüfen und Export-Assistent', '', projektAssistent], ['✨ KI-Projekt-Assistent (Projektidee → Code)', '', kiProjektAssistent], ['⬇ Als eine HTML-Datei', '', einzelHtml], ['🖌 Visueller Website-Designer (sichere Kopie)', '', visuellerWebsiteDesigner], ['🎨 Im Design-Studio gestalten', '', designOeffnen], ['🖼 JPEG XL Bild-Assets', '', () => window.open('./jpeg-xl.html', '_blank', 'noopener')],
  ['✎ Projekt umbenennen', '', projektUmbenennen], ['💾 Backup als ZIP herunterladen', '', cloudProjektBackup], ['🐙 Öffentliches GitHub-Projekt importieren', '', githubProjektImport], ['⧉ Projekt duplizieren', '', projektDuplizieren], ['🗑 Projekt löschen', '', projektLoeschen],
  ['🧘 Fokus-Modus', '', fokus], ['🌈 Farbthema wechseln …', '', () => setTimeout(() => palette(Object.keys(THEMEN).map(n => ({ label: '🌈 ' + n, info: (einst().thema || 'Mitternacht') === n ? 'aktiv' : '', n })), 'Farbthema …', x => thema(x.n)), 30)],
  ['A+ Schrift größer', 'Strg+=', () => schrift(1)], ['A− Schrift kleiner', 'Strg+-', () => schrift(-1)], ['↵ Zeilenumbruch an/aus', 'Alt+Z', () => { einstSetzen('umbruch', !einst().umbruch); if (S.cm) S.cm.setOption('lineWrapping', !!einst().umbruch); }],
  ['⌨ Konsole', '', () => unten('konsole')], ['⨯ Probleme', '', () => unten('probleme')], ['🖥 Vorschau: PC', '', () => geraet('100%')], ['📱 Vorschau: Handy', '', () => geraet('390px')], ['⟳ Vorschau neu laden', '', () => vorschau(false)], ['↗ Vorschau in neuem Tab', '', () => $('neuTab').click()],
  ['⎋ Alle Tabs schließen', '', () => { [...S.tabs].forEach(tabZu); }], ['⌨ Tastenkürzel', '', () => ausgabe(KUERZEL)] ];
  palette(B.map(([l, k, fn]) => ({ label: l, info: k, fn })), 'Befehl eingeben …', x => x.fn()); }
const KUERZEL = 'Tastenkürzel:\nF5 / Strg+Enter  Ausführen\nStrg+S  Speichern (passiert auch automatisch)\nStrg+P  Datei öffnen\nStrg+Umschalt+P  Alle Befehle\nStrg+Umschalt+F  In allen Dateien suchen\nStrg+F (Windows/Linux) / Cmd+F (Mac)  Suchen in der Datei\nStrg+H / Cmd+Alt+F (Mac)  Ersetzen in der Datei\nStrg+G  Gehe zu Zeile\nStrg+/  Kommentar an/aus\nStrg+D  Zeile verdoppeln\nAlt+↑/↓  Zeile verschieben\nStrg+Leertaste  Vorschläge\nUmschalt+Alt+F  Code formatieren\nStrg+W  Tab schließen\nStrg+B  Seitenleiste ein/aus\nStrg+J  Unteres Feld ein/aus';
async function projektUmbenennen() { if (!S.p) return; const n = (prompt('Neuer Projektname:', S.p.name) || '').trim(); if (!n || n === S.p.name) return; if (await projLesen(n)) { alert('Den Namen gibt es schon.'); return; } await speichernJetzt(); const alt = S.p.name; S.p.name = n; await projSchreiben(S.p); await projLoeschen(alt); await projektOeffnen(n); }

/* GitHub & Cloud-Projekte: öffentlicher Read-only-Import + portable Cloud-Backups.
   Keine Zugangsdaten im Browser und kein Schreiben in fremde Repositories. */
function githubAdressePruefen(eingabe) {
  const wert = String(eingabe || '').trim();
  const match = wert.match(/^(?:https:\/\/github\.com\/)?([a-z\d](?:[a-z\d-]{0,37}[a-z\d])?)\/([a-z\d._-]+?)(?:\.git)?\/?$/i);
  if (!match || match[2] === '.' || match[2] === '..') return null;
  return {owner:match[1],repo:match[2]};
}
function githubPfadSicher(pfad) {
  return typeof pfad === 'string' && pfad.length <= 240 &&
    sicherPfad(pfad) === pfad && !pfad.split('/').some(x => !x || x === '.git' || x === 'node_modules');
}
async function githubProjektImport() {
  const eingabe = prompt('GitHub-Projekt importieren (öffentliches Repository):\n\nhttps://github.com/OWNER/REPO\n\nEs wird ausschließlich eine neue lokale Projektkopie angelegt.');
  if (!eingabe) return;
  const adresse = githubAdressePruefen(eingabe);
  if (!adresse) { alert('Ungültige GitHub-Repository-Adresse.'); return; }
  try {
    const api = 'https://api.github.com/repos/' + encodeURIComponent(adresse.owner) + '/' + encodeURIComponent(adresse.repo);
    const response = await fetch(api,{headers:{Accept:'application/vnd.github+json'}});
    if (!response.ok) throw new Error('GitHub-Repository nicht verfügbar (HTTP '+response.status+').');
    const meta = await response.json();
    if (meta.private || !meta.default_branch) throw new Error('Nur öffentliche Repositories werden unterstützt.');
    const branch = meta.default_branch;
    const treeResponse = await fetch(api+'/git/trees/'+encodeURIComponent(branch)+'?recursive=1',
      {headers:{Accept:'application/vnd.github+json'}});
    if (!treeResponse.ok) throw new Error('Dateiliste nicht verfügbar (HTTP '+treeResponse.status+').');
    const tree = await treeResponse.json();
    if (tree.truncated) throw new Error('Repository zu groß: Dateiliste unvollständig.');
    const files = (tree.tree || []).filter(x => x.type === 'blob' && githubPfadSicher(x.path));
    if (!files.length || files.length > 250) throw new Error('Es werden 1 bis 250 Dateien unterstützt.');
    if (files.some(x => x.size > 2e6) || files.reduce((n,x)=>n+(x.size||0),0)>15e6)
      throw new Error('Repository überschreitet das Größenlimit (2 MB pro Datei, 15 MB insgesamt).');
    if (!confirm('GitHub-Projekt „'+adresse.owner+'/'+adresse.repo+'“ mit '+files.length+
      ' Dateien als NEUES Projekt importieren?\n\nNur öffentliche Inhalte. Keine bestehenden Projekte werden überschrieben.')) return;
    const dateien = {};
    for (const file of files) {
      const blob = await fetch(api+'/git/blobs/'+file.sha,{headers:{Accept:'application/vnd.github+json'}});
      if (!blob.ok) throw new Error('Datei konnte nicht geladen werden: '+file.path);
      const data = await blob.json();
      if (data.encoding !== 'base64' || typeof data.content !== 'string') throw new Error('Unbekanntes Dateiformat: '+file.path);
      const bytes = Uint8Array.from(atob(data.content.replace(/\s/g,'')),c=>c.charCodeAt(0));
      if (bytes.length > 2e6) throw new Error('Datei zu groß: '+file.path);
      const textArt = /\.(?:html?|css|js|mjs|cjs|ts|tsx|jsx|json|md|txt|py|java|cs|c|cc|cpp|h|hpp|rs|go|kt|php|rb|sql|ya?ml|toml|svg|xml|csv|env|gitignore|vue|svelte|lock)$/i.test(file.path) || !file.path.split('/').pop().includes('.');
      if (textArt) dateien[file.path] = new TextDecoder().decode(bytes);
      else {
        let raw=''; for(let i=0;i<bytes.length;i+=8192) raw+=String.fromCharCode(...bytes.subarray(i,i+8192));
        dateien[file.path]='data:'+mimeVon(file.path)+';base64,'+btoa(raw);
      }
    }
    const basis=slug(adresse.repo).slice(0,65)||'github-projekt'; let name=basis,n=2;
    while(await projLesen(name)) name=basis+'-'+n++;
    if (S.p && S.geaendert) await speichernJetzt();
    await projSchreiben({name,dateien,haupt:Object.keys(dateien).find(p=>/(^|\/)index\.html?$/i.test(p))||'',versionen:[],erstellt:Date.now(),fremdQuelle:'github'});
    await projektOeffnen(name);
    toast('GitHub-Projekt als lokale Kopie importiert.');
  } catch(e) { console.error(e); alert('GitHub-Import fehlgeschlagen: '+e.message+'\n\nEs wurden keine bestehenden Projekte verändert.'); }
}
async function cloudProjektBackup() {
  if (!S.p) { alert('Bitte zuerst ein Projekt öffnen.'); return; }
  const p=S.p;
  try { await speichernJetzt(); } catch(e) { if (!speicherFehlerIstKonflikt(e)) { toast('Backup abgebrochen: Speichern fehlgeschlagen.'); return; } }
  if (S.p!==p) return;
  const dateien={...dateienFuerSpeicher(p)};
  dateien['SD-CLOUD-BACKUP-INFO.txt'] =
    'SD Code-Studio – portables Projektbackup\nProjekt: '+p.name+
    '\nErstellt: '+new Date().toISOString()+
    '\n\nDieses ZIP kann im Studio über „ZIP öffnen“ auf einem anderen Gerät importiert werden.'+
    '\nDie Cloud-Synchronisierung erfolgt nicht automatisch. Das ZIP kann in einem eigenen Cloud-Speicher abgelegt werden.\n';
  herunterladen(zipBauen(dateien),slug(p.name)+'-backup.zip');
  toast('ZIP-Backup erstellt. Bitte in iCloud Drive oder auf deinem PC sichern. Kein automatisches Cloud-Backup.');
  alert('Bitte sichere die heruntergeladene ZIP-Datei in iCloud Drive oder auf deinem PC. Es findet keine automatische Cloud-Synchronisierung statt.');
}


/* Programmier-Lernmodus: eigenständige Übungen ohne Eingriff in Benutzerprojekte. */
const LERN_LEKTIONEN = [
  {id:'html',titel:'HTML – Überschriften und Absätze',datei:'index.html',
   aufgabe:'Erstelle eine Überschrift und einen Absatz mit deinem eigenen Text.',
   code:'<!doctype html>\n<html lang="de">\n<head><meta charset="utf-8"><title>Meine erste Seite</title></head>\n<body>\n  <!-- Schreibe hier eine h1-Überschrift und einen p-Absatz. -->\n</body>\n</html>\n',
   pruefen:code=>/<h1\b[^>]*>[\s\S]*?\S[\s\S]*?<\/h1\s*>/i.test(code)&&/<p\b[^>]*>[\s\S]*?\S[\s\S]*?<\/p\s*>/i.test(code),
   tipp:'Nutze <h1>Meine Überschrift</h1> und <p>Mein Absatz</p>.'},
  {id:'css',titel:'CSS – Farben und Gestaltung',datei:'style.css',
   aufgabe:'Gib der Seite eine Hintergrundfarbe und dem h1 eine Textfarbe.',
   code:'/* Übung: Ergänze background-color und color. */\nbody {\n}\nh1 {\n}\n',
   pruefen:code=>/body\s*\{[^}]*background-color\s*:\s*[^;\s}]+/i.test(code)&&/h1\s*\{[^}]*\bcolor\s*:\s*[^;\s}]+/i.test(code),
   tipp:'Zum Beispiel body { background-color: lightblue; } und h1 { color: navy; }.'},
  {id:'javascript',titel:'JavaScript – Variablen und Ausgabe',datei:'app.js',
   aufgabe:'Lege eine Variable namens begruessung an und gib sie mit console.log aus.',
   code:'// Ergänze deine Variable und console.log.\n',
   pruefen:code=>/\b(?:const|let|var)\s+begruessung\s*=/.test(code)&&/console\.log\s*\(\s*begruessung\s*\)/.test(code),
   tipp:"const begruessung = 'Hallo!'; console.log(begruessung);"},
  {id:'python',titel:'Python – Variablen und print',datei:'main.py',
   aufgabe:'Speichere einen Namen in der Variable name und gib ihn mit print aus.',
   code:'# Ergänze name und print.\n',
   pruefen:code=>/^\s*name\s*=\s*.+/m.test(code)&&/\bprint\s*\(\s*name\s*\)/.test(code),
   tipp:"name = 'Alex'\nprint(name)"}
];

/* Aufbaukurs: Lektionen bleiben eigenständig und überschreiben keine Projekte. */
LERN_LEKTIONEN.push(
  {id:'html-links',titel:'HTML Aufbau – Links und Bilder',stufe:'Aufbau',datei:'index.html',
   aufgabe:'Erstelle einen Link mit href und ein Bild mit src und alt.',
   code:'<!doctype html>\n<html lang="de"><head><meta charset="utf-8"><title>Links und Bilder</title></head><body>\n<!-- Ergänze einen Link und ein Bild. -->\n</body></html>',
   pruefen:c=>/<a\b[^>]*href\s*=\s*["'][^"']+["'][^>]*>[\s\S]*?<\/a>/i.test(c)&&/<img\b[^>]*src\s*=\s*["'][^"']+["'][^>]*alt\s*=\s*["'][^"']+["']/i.test(c),
   tipp:'Nutze <a href="https://example.org">Link</a> und <img src="bild.png" alt="Beschreibung">.'},
  {id:'css-layout',titel:'CSS Aufbau – Flexbox',stufe:'Aufbau',datei:'style.css',
   aufgabe:'Erstelle eine .container-Regel mit display:flex und gap.',
   code:'.container {\n  /* Flexbox und Abstand ergänzen */\n}\n',
   pruefen:c=>/\.container\s*\{[^}]*display\s*:\s*flex\s*;?[^}]*gap\s*:\s*[^;\s}]+/i.test(c),
   tipp:'.container { display: flex; gap: 16px; }'},
  {id:'javascript-functions',titel:'JavaScript Aufbau – Funktionen',stufe:'Aufbau',datei:'app.js',
   aufgabe:'Schreibe eine Funktion addieren(a, b), die a + b zurückgibt.',
   code:'// Ergänze deine Funktion.\n',
   pruefen:c=>/(?:function\s+addieren\s*\(\s*a\s*,\s*b\s*\)|(?:const|let)\s+addieren\s*=\s*\(\s*a\s*,\s*b\s*\)\s*=>)[\s\S]*?\breturn\s+a\s*\+\s*b/.test(c),
   tipp:'function addieren(a, b) { return a + b; }'},
  {id:'python-loops',titel:'Python Aufbau – Schleifen',stufe:'Aufbau',datei:'main.py',
   aufgabe:'Schreibe eine for-Schleife mit range(5), die print verwendet.',
   code:'# Schreibe eine Schleife mit range(5).\n',
   pruefen:c=>/\bfor\s+\w+\s+in\s+range\s*\(\s*5\s*\)\s*:[\s\S]*?\bprint\s*\(/.test(c),
   tipp:'for zahl in range(5):\n    print(zahl)'},
  {id:'web-project',titel:'Praxisprojekt – Persönliche Webseite',stufe:'Projekt',datei:'index.html',
   aufgabe:'Baue eine Webseite mit h1, Navigation (nav), main und mindestens zwei section-Bereichen.',
   code:'<!doctype html>\n<html lang="de"><head><meta charset="utf-8"><title>Mein Portfolio</title></head><body>\n<!-- Navigation, Hauptinhalt und zwei Bereiche ergänzen -->\n</body></html>',
   pruefen:c=>/<h1\b/i.test(c)&&/<nav\b/i.test(c)&&/<main\b/i.test(c)&&(c.match(/<section\b/gi)||[]).length>=2,
   tipp:'Nutze <nav>, <main>, <h1> und zweimal <section>.'}
);
function lernKursStatus(fortschritt) {
  const abgeschlossen=LERN_LEKTIONEN.filter(l=>fortschritt[l.id]==='abgeschlossen').length;
  return {abgeschlossen,gesamt:LERN_LEKTIONEN.length,fertig:abgeschlossen===LERN_LEKTIONEN.length};
}
function lernZertifikat() {
  const fortschritt=store.get('sdStudioLernfortschritt',{})||{};
  const status=lernKursStatus(fortschritt);
  if(!status.fertig) { alert('Das Abschlusszertifikat wird nach allen '+status.gesamt+' Lektionen freigeschaltet. Aktuell: '+status.abgeschlossen+'/'+status.gesamt+'.'); return; }
  const name=(prompt('Name für dein persönliches Teilnahmezertifikat:')||'').trim().slice(0,100);
  if(!name) return;
  const esc=t=>String(t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const win=window.open('','_blank');
  if(!win) { alert('Bitte Pop-ups für das Zertifikat erlauben.'); return; }
  win.document.open();
  win.document.write('<!doctype html><html lang="de"><meta charset="utf-8"><title>SD Studio Lernzertifikat</title>'+
    '<body style="font:20px system-ui;text-align:center;padding:9vh 6vw"><h1>🎓 Teilnahmezertifikat</h1>'+
    '<h2>'+esc(name)+'</h2><p>hat alle '+status.gesamt+' Übungen des SD Code-Studio Programmier-Lernmodus abgeschlossen.</p>'+
    '<p>HTML · CSS · JavaScript · Python · Praxisprojekt</p><p>'+esc(new Date().toLocaleDateString('de-DE'))+'</p>'+
    '<small>Automatisch erstellter Lernnachweis – keine staatlich anerkannte Qualifikation.</small>'+
    '<p><button onclick="window.print()">Drucken / als PDF speichern</button></p></body></html>');
  win.document.close();
}


/* Kursdidaktik: Erklärungen, Verständnisfragen und sichere Fortschrittsprüfung. */
const LERN_WISSEN = {
 html:['HTML beschreibt die Struktur einer Webseite. Eine Überschrift verwendet h1, Fließtext p.','Welches Element bezeichnet eine Hauptüberschrift?',['<h1>','<p>','<div>'],0],
 css:['CSS gestaltet die Darstellung. Selektoren bestimmen, welche Elemente Regeln erhalten.','Welche Eigenschaft legt die Hintergrundfarbe fest?',['color','background-color','font-size'],1],
 javascript:['JavaScript verarbeitet Daten und Ereignisse. const und let deklarieren Variablen.','Welche Anweisung schreibt eine Nachricht in die Entwicklerkonsole?',['alert.log()','console.log()','print()'],1],
 python:['Python verwendet Einrückungen für Codeblöcke. print gibt Werte aus.','Welche Funktion gibt in Python einen Wert aus?',['echo()','console.log()','print()'],2],
 'html-links':['Links werden mit a und href erstellt. Bilder brauchen ein src und einen aussagekräftigen alt-Text.','Welches Attribut beschreibt ein Bild für Screenreader?',['href','alt','target'],1],
 'css-layout':['Flexbox ordnet Elemente entlang einer Achse an. gap steuert den Abstand zwischen ihnen.','Welche CSS-Eigenschaft aktiviert Flexbox?',['display','position','visibility'],0],
 'javascript-functions':['Funktionen bündeln wiederverwendbare Anweisungen. return liefert einen Wert zurück.','Welches Schlüsselwort gibt einen Wert aus einer Funktion zurück?',['break','return','continue'],1],
 'python-loops':['Eine for-Schleife wiederholt Anweisungen für jedes Element einer Folge. range(5) erzeugt fünf Werte.','Wie oft durchläuft for x in range(5) die Schleife?',['4-mal','5-mal','6-mal'],1],
 'web-project':['Ein Portfolio nutzt semantische Bereiche: nav für Navigation, main für Hauptinhalt und section für Themenbereiche.','Welches HTML-Element markiert die Hauptinhalte einer Seite?',['<aside>','<main>','<footer>'],1]
};
function lernQuizPruefen(id,antwort) {
  const wissen=LERN_WISSEN[id];
  return !!wissen && Number.isInteger(antwort) && antwort===wissen[3];
}
function lernLektionAusProjekt(projekt) {
  if (!projekt || !projekt.dateien || !projekt.dateien['LEKTION.md']) return null;
  const name=String(projekt.name);
  return LERN_LEKTIONEN.find(l=>name==='lernen-'+l.id||name.startsWith('lernen-'+l.id+'-')&&/^\d+$/.test(name.slice(('lernen-'+l.id+'-').length)))||null;
}
function lernNaechsteLektion(fortschritt) {
  return LERN_LEKTIONEN.find(l=>fortschritt[l.id]!=='abgeschlossen')||null;
}
function lernQuizFrage(lektion) {
  const w=LERN_WISSEN[lektion.id];
  const eingabe=prompt('📚 '+lektion.titel+'\n\n'+w[0]+'\n\nWissensfrage: '+w[1]+'\n'+
    w[2].map((a,i)=>(i+1)+'. '+a).join('\n')+'\n\nAntwort (1–3):');
  if (eingabe===null) return null;
  if (!/^[1-3]$/.test(eingabe.trim())) return false;
  const nummer=Number(eingabe);
  return lernQuizPruefen(lektion.id,nummer-1);
}


/* Erweiterte Lektionen und ausführbare JS-Tests in isoliertem Frame. */
LERN_LEKTIONEN.push(
{id:'js-conditions',titel:'JavaScript – Bedingungen',datei:'app.js',aufgabe:'Implementiere function istVolljaehrig(alter): true ab 18, sonst false.',code:'function istVolljaehrig(alter) {\n  // Ergänzen\n}\n',pruefen:c=>c.includes('function istVolljaehrig('),tipp:'Vergleiche alter >= 18.'},
{id:'js-arrays',titel:'JavaScript – Arrays',datei:'app.js',aufgabe:'Implementiere function summe(zahlen), die alle Arraywerte addiert.',code:'function summe(zahlen) {\n  // Ergänzen\n}\n',pruefen:c=>c.includes('function summe('),tipp:'Nutze eine Schleife oder reduce.'}
);
Object.assign(LERN_WISSEN,{
'js-conditions':['Bedingungen steuern den Ablauf anhand eines Wahrheitswerts.','Welcher Operator prüft strikte Gleichheit?',['=','===','=>'],1],
'js-arrays':['Arrays speichern Werte in einer Reihenfolge. length gibt ihre Anzahl zurück.','Welche Eigenschaft gibt die Länge eines Arrays zurück?',['size','length','count'],1]
});
const LERN_AUSFUEHRBARE_TESTS={
'javascript-functions':{fn:'addieren',cases:[[[2,3],5],[[-4,2],-2],[[0,0],0]]},
'js-conditions':{fn:'istVolljaehrig',cases:[[[17],false],[[18],true],[[0],false]]},
'js-arrays':{fn:'summe',cases:[[[[1,2,3]],6],[[[]],0],[[[-2,5]],3]]}
};
async function lernCodeTesten(id,code) {
 const spec=LERN_AUSFUEHRBARE_TESTS[id];
 if(!spec)return {bestanden:lernAufgabePruefen(id,code),unterstuetzt:false};
 if(typeof code!=='string'||code.length>30000)return {bestanden:false,unterstuetzt:true,fehler:'Code zu groß.'};
 return new Promise(resolve=>{
  const frame=document.createElement('iframe');frame.setAttribute('sandbox','allow-scripts');frame.hidden=true;
  const token='sd'+Math.random().toString(36).slice(2);let done=false;
  const finish=result=>{if(done)return;done=true;clearTimeout(timer);window.removeEventListener('message',receive);frame.remove();resolve({unterstuetzt:true,...result});};
  const receive=e=>{if(e.source===frame.contentWindow&&e.data&&e.data.token===token)finish(e.data.result);};
  window.addEventListener('message',receive);
  const timer=setTimeout(()=>finish({bestanden:false,fehler:'Zeitlimit überschritten.'}),2000);
  const data=JSON.stringify({token,code,fn:spec.fn,cases:spec.cases}).replace(/</g,'\\u003c');
  const script='const p='+data+';let result;try{const fn=new Function(p.code+"\\nreturn "+p.fn+";")();let ok=0;for(const [args,expected] of p.cases){if(JSON.stringify(fn(...args))===JSON.stringify(expected))ok++;}result={bestanden:ok===p.cases.length,erfolgreich:ok,anzahl:p.cases.length};}catch(e){result={bestanden:false,fehler:String(e.message)}}parent.postMessage({token:p.token,result},"*");';
  frame.srcdoc='<meta http-equiv="Content-Security-Policy" content="default-src &#39;none&#39;; script-src &#39;unsafe-inline&#39; &#39;unsafe-eval&#39;; connect-src &#39;none&#39;"><script>'+script+'</scr'+'ipt>';
  document.body.appendChild(frame);
 });
}

function lernAufgabePruefen(id,code) {
  const lektion=LERN_LEKTIONEN.find(x=>x.id===id);
  return !!lektion && typeof code==='string' && lektion.pruefen(code);
}
async function programmierLernmodus() {
  const bisher=store.get('sdStudioLernfortschritt',{})||{};
  const naechste=lernNaechsteLektion(bisher);
  const auswahl=prompt('🎓 Programmier-Lernmodus – Lernpfad\n\n'+LERN_LEKTIONEN.map((l,i)=>(i+1)+'. '+(bisher[l.id]==='abgeschlossen'?'✓ ':'')+l.titel).join('\n')+
    '\n\nWähle eine Lektion (1–'+LERN_LEKTIONEN.length+'): ',String(Math.max(1,LERN_LEKTIONEN.indexOf(naechste)+1)));

  if (auswahl===null) return;
  const index=Number(auswahl)-1, lektion=LERN_LEKTIONEN[index];
  if (!Number.isInteger(index)||!lektion) { alert('Bitte eine gültige Lektionsnummer eingeben.'); return; }
  const fortschritt=store.get('sdStudioLernfortschritt',{})||{};
  const nameBasis='lernen-'+lektion.id;
  let name=nameBasis,n=2;
  while(await projLesen(name)) name=nameBasis+'-'+n++;
  if (!confirm(lektion.titel+'\n\nAufgabe: '+lektion.aufgabe+
    '\n\nOK: Eigenes Übungsprojekt „'+name+'“ anlegen.\nAbbrechen: Keine Änderung.')) return;
  if(S.p&&S.geaendert) {
    try { await speichernJetzt(); } catch(e) { toast('Lernmodus abgebrochen: Speichern fehlgeschlagen.'); return; }
  }
  await projSchreiben({name,dateien:{[lektion.datei]:lektion.code,
    'LEKTION.md':'# '+lektion.titel+'\n\n## Erklärung\n'+LERN_WISSEN[lektion.id][0]+'\n\n## Aufgabe\n'+lektion.aufgabe+
    '\n\nÖffne die Befehlspalette und wähle „🎓 Lernaufgabe prüfen“, sobald du fertig bist.\n'},
    haupt:lektion.datei,versionen:[],erstellt:Date.now()});
  await projektOeffnen(name);
  fortschritt[lektion.id]=fortschritt[lektion.id]||'begonnen';
  store.set('sdStudioLernfortschritt',fortschritt);
  toast('Übungsprojekt angelegt. Aufgabe in LEKTION.md.');
}
async function lernaufgabePruefen() {
  if(!S.p) { alert('Bitte zuerst ein Lernprojekt öffnen.'); return; }
  const lektion=lernLektionAusProjekt(S.p);
  if(!lektion) { alert('Dies ist kein Lernmodus-Projekt. Starte zuerst eine Lektion.'); return; }
  try { await speichernJetzt(); } catch(e) { toast('Prüfung abgebrochen: Speichern fehlgeschlagen.'); return; }
  const test=await lernCodeTesten(lektion.id,S.p.dateien[lektion.datei]);
  const ok=test.bestanden;
  if(ok) {
    const quiz=lernQuizFrage(lektion);
    if(quiz===null) { alert('Codeprüfung bestanden. Die Wissensfrage ist noch offen.'); return; }
    if(!quiz) { alert('Codeprüfung bestanden, aber die Wissensfrage ist noch nicht richtig. Lies die Erklärung in LEKTION.md und versuche es erneut.'); return; }
    const fortschritt=store.get('sdStudioLernfortschritt',{})||{};
    fortschritt[lektion.id]='abgeschlossen'; store.set('sdStudioLernfortschritt',fortschritt);
    const naechste=lernNaechsteLektion(fortschritt);
    alert('✅ Codeaufgabe und Wissensfrage bestanden! '+lektion.titel+'\n\n'+(naechste?'Nächste Lektion: '+naechste.titel:'Alle Lektionen abgeschlossen! Zertifikat freigeschaltet.')+'\n\nFortschritt wurde in diesem Browser gespeichert.');
  } else alert('Noch nicht ganz geschafft.'+(test.unterstuetzt?'\n\nTestfälle: '+(test.erfolgreich||0)+'/'+(test.anzahl||0)+(test.fehler?'\n'+test.fehler:''):'')+'\n\nAufgabe: '+lektion.aufgabe+'\n\nTipp: '+lektion.tipp+
    '\n\nDie Prüfung erkennt einfache Code-Muster, führt den Code aber nicht aus.');
}
function lernfortschrittAnzeigen() {
  const fortschritt=store.get('sdStudioLernfortschritt',{})||{};
  alert('🎓 Dein Lernfortschritt\n\n'+LERN_LEKTIONEN.map(l=>
    (fortschritt[l.id]==='abgeschlossen'?'✅':fortschritt[l.id]==='begonnen'?'🟡':'○')+
    ' '+l.titel).join('\n')+'\n\nFortschritt ist lokal in diesem Browser gespeichert.');
}

async function projektDuplizieren() { if (!S.p) return; const n = (prompt('Name der Kopie:', S.p.name + '-kopie') || '').trim(); if (!n) return; await speichernJetzt(); await projSchreiben({ ...JSON.parse(JSON.stringify(S.p)), name: n }); await projektOeffnen(n); toast('⧉ Kopie angelegt'); }
async function projektLoeschen() { if (!S.p) return; if (!confirm('Projekt „' + S.p.name + '“ wirklich löschen? Tipp: vorher ⬇ als ZIP sichern.')) return; if (prompt('Zum Bestätigen den Projektnamen eintippen:') !== S.p.name) return; await projLoeschen(S.p.name); S.p = null; const l = await projAlle(); if (l.length) projektOeffnen(l[0].name); else { baum(); editorLeer(); projektListe(); } }

/* ---------------- Code formatieren (Prettier, wird erst bei Bedarf geladen) ---------------- */
let prettierP = null;
function prettierLaden() { if (!prettierP) { const B = 'https://cdn.jsdelivr.net/npm/prettier@3.3.3/'; const lade = u => new Promise((ok, nein) => { const s = document.createElement('script'); s.src = B + u; s.onload = ok; s.onerror = nein; document.head.appendChild(s); });
  prettierP = lade('standalone.js').then(() => Promise.all(['plugins/html.js', 'plugins/postcss.js', 'plugins/babel.js', 'plugins/estree.js', 'plugins/markdown.js', 'plugins/typescript.js'].map(lade))).then(() => window.prettier).catch(e => { prettierP = null; throw e; }); } return prettierP; }
async function formatieren() { if (!S.aktiv || !S.cm) return; const e = S.aktiv.split('.').pop().toLowerCase();
  if (/^pyw?$/.test(e) && window.SDLinter) return SDLinter.formatieren();
  const parser = { html: 'html', htm: 'html', vue: 'vue', css: 'css', scss: 'scss', less: 'less', js: 'babel', mjs: 'babel', jsx: 'babel', json: 'json', ts: 'typescript', tsx: 'typescript', md: 'markdown' }[e];
  if (!parser) { toast('Formatieren gibt es für HTML, CSS, JavaScript, TypeScript, JSON, Markdown und Python.'); return; }
  try { toast('✨ Formatiere …'); const pr = await prettierLaden(); const neu = await pr.format(S.cm.getValue(), { parser, plugins: window.prettierPlugins ? Object.values(window.prettierPlugins) : [], tabWidth: 2, printWidth: 110 });
    const pos = S.cm.getCursor(); S.cm.setValue(neu); S.cm.setCursor(pos); S.p.dateien[S.aktiv] = neu; speichernBald(); toast('✨ Formatiert'); }
  catch (err) { toast('Formatieren ging nicht: ' + String(err.message || err).split('\n')[0].slice(0, 120)); } }

/* ---------------- Design-Studio-Verbindung ---------------- */

/* Visueller Website-Designer: Änderungen ausschließlich in einer Projektkopie. */
function websiteDesignVorschlag(html, einstellungen) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const clean = value => String(value || '').trim().slice(0, 160);
  const titel = clean(einstellungen.titel);
  const ueberschrift = clean(einstellungen.ueberschrift);
  const beschreibung = clean(einstellungen.beschreibung);
  if (titel) doc.title = titel;
  const h1 = doc.querySelector('h1');
  if (h1 && ueberschrift) h1.textContent = ueberschrift;
  const p = doc.querySelector('main p, section p, p');
  if (p && beschreibung) p.textContent = beschreibung;
  const farbe = String(einstellungen.farbe || '');
  if (/^#[0-9a-fA-F]{6}$/.test(farbe)) {
    const style = doc.createElement('style');
    style.setAttribute('data-sd-visual-designer', 'true');
    style.textContent = ':root{--sd-design-accent:' + farbe + ';} a,button{accent-color:var(--sd-design-accent)} button,[type="submit"]{background-color:var(--sd-design-accent);color:white}';
    doc.head.appendChild(style);
  }
  return '<!doctype html>\n' + doc.documentElement.outerHTML;
}
async function visuellerWebsiteDesigner() {
  if (!S.p) { alert('Bitte zuerst ein Webprojekt öffnen.'); return; }
  const projekt = S.p;
  try { await speichernJetzt(); } catch (e) { toast('Designer abgebrochen: Speichern fehlgeschlagen.'); return; }
  if (S.p !== projekt) return;
  const start = Object.keys(projekt.dateien).find(p => p === 'index.html') ||
    Object.keys(projekt.dateien).find(p => /(^|\/)index\.html?$/i.test(p));
  if (!start || istBinaer(projekt.dateien[start])) {
    alert('Der visuelle Designer benötigt eine index.html-Datei.'); return;
  }
  const quelltext = projekt.dateien[start];
  const doc = new DOMParser().parseFromString(quelltext, 'text/html');
  const dialog = document.createElement('div');
  dialog.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#000b;display:flex;align-items:center;justify-content:center;padding:16px';
  const panel = document.createElement('section');
  panel.style.cssText = 'width:min(1100px,96vw);max-height:94vh;overflow:auto;background:#211b36;color:white;border:1px solid #66578e;border-radius:16px;padding:20px;font:15px system-ui';
  const heading = document.createElement('h2'); heading.textContent = '🎨 Visueller Website-Designer – Vorschau'; panel.appendChild(heading);
  const hint = document.createElement('p'); hint.textContent = 'Bearbeite Texte und Akzentfarbe. Erst „Als neues Projekt speichern“ erstellt eine getrennte Kopie. Das Original bleibt unverändert.'; panel.appendChild(hint);
  const fields = {};
  const inputs = [
    ['titel','Seitentitel',doc.title || projekt.name],
    ['ueberschrift','Hauptüberschrift',doc.querySelector('h1')?.textContent || ''],
    ['beschreibung','Beschreibung',doc.querySelector('main p, section p, p')?.textContent || ''],
    ['farbe','Akzentfarbe','#6d28d9']
  ];
  for (const [key,label,value] of inputs) {
    const wrap = document.createElement('label'); wrap.style.cssText='display:inline-flex;flex-direction:column;gap:5px;margin:6px;min-width:180px;max-width:100%';
    wrap.append(document.createTextNode(label));
    const input = document.createElement('input'); input.type = key === 'farbe' ? 'color' : 'text';
    input.value = value; input.maxLength = 160;
    input.style.cssText='background:#fff;color:#171325;border:1px solid #aaa;border-radius:7px;padding:9px';
    wrap.appendChild(input); panel.appendChild(wrap); fields[key] = input;
  }
  const preview = document.createElement('iframe'); preview.title='Vorschau der Website'; preview.setAttribute('sandbox','');
  preview.style.cssText='display:block;width:100%;height:min(48vh,520px);border:1px solid #888;border-radius:9px;background:white;margin:12px 0';
  panel.appendChild(preview);
  const buttons = document.createElement('div'); buttons.style.cssText='display:flex;gap:10px;flex-wrap:wrap';
  const makeButton = (label,fn) => { const b=document.createElement('button'); b.type='button'; b.textContent=label; b.style.cssText='padding:11px 16px;border:0;border-radius:8px;cursor:pointer'; b.onclick=fn; buttons.appendChild(b); };
  const settings = () => Object.fromEntries(Object.entries(fields).map(([key,input])=>[key,input.value]));
  const render = () => { const result = websiteDesignVorschlag(quelltext,settings()); preview.srcdoc = result.replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi,'').replace(/<script\b[^>]*\/>/gi,''); };
  for (const input of Object.values(fields)) input.addEventListener('input',render);
  const close = () => dialog.remove();
  makeButton('Abbrechen',close);
  makeButton('Als neues Projekt speichern',async () => {
    let basis = slug(projekt.name + '-design').slice(0,70), name=basis, i=2;
    while (await projLesen(name)) name=basis+'-'+i++;
    if (!confirm('Neue Projektkopie „'+name+'“ speichern? Das Original „'+projekt.name+'“ bleibt unverändert.')) return;
    const kopie = {...projekt.dateien,[start]:websiteDesignVorschlag(quelltext,settings())};
    try {
      await projSchreiben({name,dateien:kopie,haupt:start,versionen:[],erstellt:Date.now(),...(projekt.fremdQuelle?{fremdQuelle:projekt.fremdQuelle}:{})});
      close(); await projektOeffnen(name); toast('Website-Design als neues Projekt gespeichert.');
    } catch (e) { console.error(e); alert('Speichern der Projektkopie fehlgeschlagen.'); }
  });
  panel.appendChild(buttons); dialog.appendChild(panel); document.body.appendChild(dialog); render();
}

function designOeffnen() {
  if (S.p && S.p.dateien['design.json']) { try { const j = JSON.parse(S.p.dateien['design.json']); const l = store.get('oc_designs', {}); l[j.name || S.p.name] = { d: j.design, t: Date.now() }; localStorage.setItem('oc_designs', JSON.stringify(l)); store.set('oc_design_letztes', j.name || S.p.name); store.set('sdDesignZiel', S.p.name); } catch (e) { /* egal */ } }
  location.href = '../design/index.html';
}
async function designUebernehmen() {   // vom Design-Studio: ?neu=<name>
  const q = new URLSearchParams(location.search); const n = q.get('projekt'); if (n && await projLesen(n)) { await projektOeffnen(n, 'index.html'); history.replaceState(null, '', location.pathname); return true; } return false; }

/* ---------------- Einstellungen, Themen, Kreatives ---------------- */
const THEMEN={"VS Dunkel":{"--sbg":"#1e1e1e","--sside":"#252526","--sakt":"#333333","--sline":"#3c3c3c","--stext":"#d4d4d4","--smut":"#9d9d9d","--sacc":"#0e639c","--shov":"#2a2d2e","--ssel":"#37373d","--sstat":"#007acc"},"Hell":{"--sbg":"#ffffff","--sside":"#f3f3f3","--sakt":"#e8e8e8","--sline":"#e0e0e0","--stext":"#1f1f1f","--smut":"#6b6b6b","--sacc":"#7c3aed","--shov":"#ececec","--ssel":"#e4e6f1","--sstat":"#7c3aed"},
 "Mitternacht":{"--sbg":"#1a1530","--sside":"#221b3d","--sakt":"#150f29","--sline":"#382d5e","--stext":"#e6e1ff","--smut":"#a59bd0","--sacc":"#8b5cf6","--shov":"#2c2450","--ssel":"#3b2f6b","--sstat":"#7c3aed"},
 "Ozean":{"--sbg":"#0b1d2e","--sside":"#0f2a40","--sakt":"#08172a","--sline":"#1d4060","--stext":"#d6ecff","--smut":"#86aac8","--sacc":"#0891b2","--shov":"#163650","--ssel":"#1b4466","--sstat":"#0e7490"},
 "Sonnenuntergang":{"--sbg":"#2a1420","--sside":"#361a28","--sakt":"#20101a","--sline":"#55283c","--stext":"#ffe4d6","--smut":"#d39a9a","--sacc":"#f97316","--shov":"#452033","--ssel":"#5a2840","--sstat":"#db2777"},
 "Wald":{"--sbg":"#13201a","--sside":"#192a22","--sakt":"#0e1914","--sline":"#2b4637","--stext":"#dcefe2","--smut":"#93b8a0","--sacc":"#16a34a","--shov":"#21362b","--ssel":"#294536","--sstat":"#15803d"},
 "Kaffee":{"--sbg":"#231c17","--sside":"#2d241e","--sakt":"#1b1511","--sline":"#47392f","--stext":"#efe3d6","--smut":"#b8a08b","--sacc":"#b45309","--shov":"#3a2f27","--ssel":"#4a3b30","--sstat":"#92400e"},
 "Neon":{"--sbg":"#0a0a0f","--sside":"#111118","--sakt":"#07070b","--sline":"#262640","--stext":"#e0fffb","--smut":"#7f8fa8","--sacc":"#d946ef","--shov":"#1a1a2a","--ssel":"#2a1f3d","--sstat":"#06b6d4"}};

function thema(name) { einstSetzen('thema', name); const t = THEMEN[name] || THEMEN.Mitternacht; const app = $('app'); Object.entries(t).forEach(([k, v]) => document.documentElement.style.setProperty(k, v)); app.classList.toggle('hell', name === 'Hell');
  if (S.cm) S.cm.setOption('theme', name === 'Hell' ? 'default' : 'material-darker'); if ($('themaWahl')) $('themaWahl').value = name; }
function schrift(r) { const fs = Math.max(10, Math.min(26, (einst().fs || 14) + r)); if (r) einstSetzen('fs', fs); $('app').style.setProperty('--fs', fs + 'px'); if (S.cm) setTimeout(() => S.cm.refresh(), 20); }
function fokus() { $('app').classList.toggle('fokus'); setTimeout(() => S.cm && S.cm.refresh(), 60); }
const FARB_RE = /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b|rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*(?:,\s*[\d.]+\s*)?\)|hsla?\(\s*[\d.]+\s*,\s*[\d.]+%\s*,\s*[\d.]+%\s*(?:,\s*[\d.]+\s*)?\)/g;
let chipT = null; function farbChipsBald() { clearTimeout(chipT); chipT = setTimeout(farbChips, 250); }
function hex(c) { try { const x = document.createElement('canvas').getContext('2d'); x.fillStyle = c; const v = x.fillStyle; return /^#/.test(v) ? v : '#000000'; } catch (e) { return '#000000'; } }
function farbChips() { const cm = S.cm; if (!cm) return; (S.chips || []).forEach(m => m.clear()); S.chips = []; if (einst().chips === false || !/\.(css|scss|less|html?|vue|svelte|jsx?|tsx?|json|svg|py)$/i.test(S.aktiv || '')) return;
  const vp = cm.getViewport(); let n = 0;
  for (let l = vp.from; l < vp.to && n < 300; l++) { const z = cm.getLine(l) || ''; if (z.length > 2000) continue; FARB_RE.lastIndex = 0; let m;
    while ((m = FARB_RE.exec(z)) && n < 300) { if (m[0][0] === '#' && /[\w&]/.test(z[m.index - 1] || '')) continue; const farbe = m[0]; const w = document.createElement('span'); w.className = 'chip'; w.style.background = farbe; w.title = 'Farbe ändern: ' + farbe;
      const bm = cm.setBookmark({ line: l, ch: m.index }, { widget: w, insertLeft: true }); S.chips.push(bm); n++;
      w.onmousedown = ev => { ev.preventDefault(); ev.stopPropagation(); const pos = bm.find(); if (!pos) return; const inp = document.createElement('input'); inp.type = 'color'; inp.value = hex(farbe); inp.style.cssText = 'position:fixed;left:' + ev.clientX + 'px;top:' + ev.clientY + 'px;opacity:0;width:1px;height:1px'; document.body.appendChild(inp);
        let akt = farbe; inp.oninput = () => { const p = bm.find() || pos; cm.replaceRange(inp.value, p, { line: p.line, ch: p.ch + akt.length }, '+farbe'); akt = inp.value; }; inp.onchange = () => { inp.remove(); farbChipsBald(); }; inp.onblur = () => setTimeout(() => inp.remove(), 300); inp.click(); }; } } }
function konfetti() { if (einst().konfetti === false || matchMedia('(prefers-reduced-motion: reduce)').matches || S.konfettiGezeigt === (S.p && S.p.name)) return; S.konfettiGezeigt = S.p && S.p.name;
  const c = document.createElement('canvas'); c.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:90'; c.width = innerWidth; c.height = innerHeight; document.body.appendChild(c);
  const x = c.getContext('2d'), F = ['#a855f7', '#ec4899', '#f59e0b', '#22c55e', '#3b82f6', '#fff'], t = []; for (let i = 0; i < 120; i++) t.push({ x: innerWidth * (.4 + Math.random() * .2), y: innerHeight * .3, vx: (Math.random() - .5) * 13, vy: -Math.random() * 12 - 3, r: Math.random() * 6 + 3, f: F[i % 6], w: Math.random() * 6 });
  let n = 0; (function lauf() { x.clearRect(0, 0, c.width, c.height); t.forEach(p => { p.x += p.vx; p.y += p.vy; p.vy += .35; p.w += .2; x.save(); x.translate(p.x, p.y); x.rotate(p.w); x.fillStyle = p.f; x.fillRect(-p.r / 2, -p.r / 2, p.r, p.r * .6); x.restore(); }); if (++n < 100) requestAnimationFrame(lauf); else c.remove(); })(); }
function status() { const cm = S.cm, a = S.aktiv; $('sbDatei').textContent = a ? icon(a) + ' ' + a : '—'; $('sbSprache').textContent = a ? sprachName(a) : '';
  $('sbPos').textContent = cm && a && $('leer').hidden ? 'Zeile ' + (cm.getCursor().line + 1) + ', Spalte ' + (cm.getCursor().ch + 1) : '';
  $('sbGesp').textContent = S.speicherHinweis ? S.speicherHinweis : (S.geaendert ? '● speichert …' : '✓ gespeichert'); $('starten').title = a && programmSprache(a) ? '▶ Programm bauen und starten (online über wandbox.org) – F5' : '▶ Vorschau starten – F5'; }

/* ---------------- Anleitung einfügen → Projekt aufbauen ---------------- */
function nameAusInhalt(code,lang){const t=code.slice(0,3000);let m;
  const L={kotlin:"Main.kt",kt:"Main.kt",bash:"script.sh",sh:"script.sh",shell:"script.sh",powershell:"script.ps1",ps1:"script.ps1",bat:"start.bat",sql:"abfrage.sql",php:"index.php",ruby:"main.rb",rb:"main.rb",swift:"main.swift",lua:"main.lua",dart:"main.dart",yaml:"config.yaml",yml:"config.yaml",xml:"daten.xml",markdown:"README.md",md:"README.md",jsx:"App.jsx",tsx:"App.tsx",vue:"App.vue",scss:"style.scss"};
  if(L[lang])return L[lang];
  if(/<html|<!doctype/i.test(t))return "index.html";
  if(m=/public\s+(?:final\s+)?class\s+(\w+)/.exec(t))return /using\s+System|Console\.Write/.test(t)?"Program.cs":m[1]+".java";
  if(/using\s+System|static\s+void\s+Main\s*\(|Console\.Write/.test(t))return "Program.cs";
  if(/#include\s*<(iostream|vector|string|bits)|std::|cout\s*<</.test(t))return "main.cpp";
  if(/#include\s*<stdio\.h>|printf\s*\(/.test(t)&&!/print\(/.test(t))return "main.c";
  if(/\bfn\s+main\s*\(|println!\s*\(/.test(t))return "src/main.rs";
  if(/^package\s+main\b|\bfunc\s+main\s*\(/m.test(t))return "main.go";
  if(/^\s*(def |import |from [\w.]+ import|print\(|if __name__|class \w+(\(.*\))?:\s*$|elif |async def )/m.test(t))return /\bFlask\(|FastAPI\(|tk\.Tk\(|tkinter|streamlit/.test(t)?"app.py":"main.py";
  if(/^<\?php/.test(t))return "index.php";
  if(/^\s*fun\s+main\s*\(/m.test(t))return "Main.kt";
  if(/^\s*(SELECT|CREATE TABLE|INSERT INTO|UPDATE \w+ SET)\b/im.test(t)&&!/[{};]\s*$/m.test(t.replace(/;\s*$/gm,"")))return "abfrage.sql";
  if(/^\s*[\[{]/.test(t)){try{JSON.parse(t);return "daten.json"}catch(e){}}
  if(/^\s*[.#]?[\w-]+\s*\{[^}]*:[^}]*\}/m.test(t)&&!/function|=>|;\s*$/m.test(t))return "style.css";
  if(/^[^{}()\n;=]+\{\s*$/m.test(t)&&/^\s*[\w-]+\s*:\s*[^;{}]+;/m.test(t)&&!/\b(function|return|const|let|var|if|for|while|int|void|class|def|fn|func|public|import)\b|=>|#include/.test(t))return "style.css";
  if(/\b(function|const|let|var)\b|=>|document\.|console\.log/.test(t))return "script.js";
  return null}
const AB_DATEI_RE=/(?:^|[\s`*"'(\[])((?:[\w.\-]+\/)*(?:[\w\-]+\.(?:py|pyw|txt|js|mjs|cjs|ts|tsx|jsx|html?|css|scss|json|md|toml|ya?ml|cfg|ini|sql|sh|bat|ps1|java|kt|c|cc|cpp|h|hpp|cs|csproj|rs|go|php|rb|swift|dart|vue|svelte|xml|svg|lock|example)|\.env(?:\.\w+)?|\.gitignore|\.dockerignore|Dockerfile|Makefile|Procfile|README))(?=$|[\s`*"'),:;\]])/g;
const AB_SHELL_SPR=/^(bash|sh|shell|zsh|console|terminal|powershell|ps|ps1|cmd|bat|batch)$/i;
const AB_BEFEHL=/^\s*(\$|>|PS>)?\s*(pip3?|python3?|py|uvicorn|gunicorn|flask|django-admin|npm|npx|node|yarn|pnpm|cd|mkdir|git|docker|docker-compose|cargo|go|dotnet|java|javac|mvn|gradle|streamlit|alembic|pytest|curl|brew|winget|apt|sudo|set|export|source|\.\\|venv)\b/i;
function abBaumParsen(code){
  // Ordnerbaum („├── app/“, „│   └── main.py  # Kommentar“) -> Pfade
  const zeilen=code.split("\n").filter(z=>z.trim()&&!/^[│|\s]*$/.test(z));let wurzel="",stapel=[],dateien=[],ordner=[];
  for(const roh of zeilen){
    const ohneKomm=roh.replace(/\s+#.*$/,"").replace(/\s+\/\/.*$/,"").replace(/\s+$/,"");
    const m=ohneKomm.match(/^([\s│|├└─┬┼`+\-\\]*)(.+)$/);if(!m)continue;
    let name=m[2].trim().replace(/^[-*]\s+/,"");if(!name||/\s/.test(name.replace(/\/$/,"")))continue;
    const tiefe=Math.round(m[1].replace(/\t/g,"    ").length/4);
    const istOrdner=/\/$/.test(name)||(!/\./.test(name)&&!/^(Dockerfile|Makefile|Procfile|README|LICENSE)$/i.test(name));
    name=name.replace(/\/$/,"");
    if(tiefe===0&&!wurzel&&istOrdner&&!dateien.length&&!ordner.length){wurzel=name;stapel=[];continue}
    const ebene=wurzel?tiefe-1:tiefe;stapel=stapel.slice(0,Math.max(0,ebene));
    const pfad=[...stapel,name].join("/");
    if(istOrdner){ordner.push(pfad);stapel.push(name)}else dateien.push(pfad)}
  return {wurzel,dateien,ordner}}
function anleitungParsen(text){
  text=String(text||"").replace(/\r\n?/g,"\n");
  const erg={name:"",dateien:{},ordner:[],befehle:[],baum:[]};
  const re=/```([^\n`]*)\n([\s\S]*?)```/g;let m,letztesEnde=0;const bloecke=[];
  while((m=re.exec(text)))bloecke.push({lang:(m[1]||"").trim().toLowerCase().split(/\s+/)[0],code:m[2].replace(/\s+$/,""),davor:text.slice(letztesEnde,m.index),start:m.index}),letztesEnde=re.lastIndex;
  // 1) Ordnerbaum
  if(!bloecke.length){const roh=abRohCode(text);if(roh){erg.dateien[roh.datei]=roh.code;erg.roh=roh;erg.sprache=roh.sprache;erg.sprachen=roh.sprache?[roh.sprache.icon+" "+roh.sprache.name]:[];return erg}}
  for(const b of bloecke){if(/[├└]──|\|--|`--/.test(b.code)||(/^[\w.\-]+\/\s*$/m.test(b.code)&&/^\s+[\w.\-]+/m.test(b.code)&&!/[=(){};]/.test(b.code))){
    const t=abBaumParsen(b.code);if(t.dateien.length+t.ordner.length){b.baum=true;if(t.wurzel&&!erg.name)erg.name=t.wurzel;
      t.ordner.forEach(o=>{if(!erg.ordner.includes(o))erg.ordner.push(o)});t.dateien.forEach(d=>{if(!(d in erg.dateien))erg.dateien[d]="";erg.baum.push(d)})}}}
  // 2) Projektname aus dem Text („Ordner … (z. B. `marketplace-backend`)“)
  if(!erg.name){const n=text.match(/(?:ordner|projekt|folder|project)[^\n`]{0,60}`([\w.\-]+)`/i);if(n&&!/\./.test(n[1]))erg.name=n[1]}
  // 3) Code-Blöcke den Dateien zuordnen
  const bekannt=()=>Object.keys(erg.dateien);
  for(const b of bloecke){if(b.baum)continue;
    const zeilen=b.code.split("\n").filter(z=>z.trim());
    const shell=AB_SHELL_SPR.test(b.lang)||(zeilen.length&&zeilen.length<=6&&zeilen.every(z=>AB_BEFEHL.test(z)||/^\s*#/.test(z)));
    // Dateiname: erste Kommentarzeile („# app/main.py“) oder letzte Nennung kurz vor dem Block
    let datei=null;const k=(zeilen[0]||"").match(/^\s*(?:#|\/\/|<!--|--|\/\*)\s*((?:[\w.\-]+\/)*[\w.\-]+\.\w+)\s*(?:-->|\*\/)?\s*$/);
    if(k)datei=k[1];
    if(!datei){const vorne=b.davor.split("\n").slice(-6).join("\n");const funde=[...vorne.matchAll(AB_DATEI_RE)].map(x=>x[1]).filter(x=>!/^https?:/.test(x));
      if(funde.length){const imBaum=funde.filter(f=>bekannt().some(d=>d===f||d.endsWith("/"+f)));datei=(imBaum.length?imBaum:funde)[ (imBaum.length?imBaum:funde).length-1 ]}}
    if(shell&&(!datei||!/\.(sh|bat|ps1)$/.test(datei))){zeilen.forEach(z=>{const c=z.replace(/^\s*(\$|>|PS>)\s*/,"").trim();if(c&&!c.startsWith("#")&&!erg.befehle.includes(c))erg.befehle.push(c)});continue}
    if(!datei)datei=nameAusInhalt(b.code,b.lang)||("code-"+(Object.keys(erg.dateien).length+1)+".txt");
    // Datei aus dem Baum mit vollem Pfad bevorzugen (z. B. „main.py“ -> „app/main.py“)
    if(!datei.includes("/")){const voll=bekannt().filter(d=>d.endsWith("/"+datei));if(voll.length===1)datei=voll[0]}
    if(erg.dateien[datei]&&erg.dateien[datei].trim()&&erg.dateien[datei]!==b.code+"\n"){let i=2;const pkt=datei.lastIndexOf(".");while(erg.dateien[datei.slice(0,pkt)+"-"+i+datei.slice(pkt)])i++;datei=datei.slice(0,pkt)+"-"+i+datei.slice(pkt)}
    erg.dateien[datei]=b.code+"\n"}
  // Befehle auch aus dem Fließtext („Installiere sie mit: `pip install -r requirements.txt`“)
  for(const x of text.matchAll(/`((?:pip3?|npm|npx|uvicorn|python3?|node|yarn|pnpm|docker|cargo|go|dotnet|streamlit|alembic|pytest)\s[^`\n]{2,120})`/gi)){const c=x[1].trim();if(!erg.befehle.includes(c))erg.befehle.push(c)}
  const rang=c=>/\b(install|add|venv|init|mkdir)\b|^cd\s/i.test(c)?0:/\b(migrate|upgrade|build|alembic)\b/i.test(c)?1:2;
  erg.befehle.sort((a,b)=>rang(a)-rang(b));
  erg.sprachen=[...new Set(Object.keys(erg.dateien).map(d=>abSprache(d)).filter(Boolean).map(x=>x.icon+" "+x.name))];
  return erg}
const AB_SPRACHEN={html:["HTML-Webseite","🌐","webseite"],htm:["HTML-Webseite","🌐","webseite"],css:["CSS (Design)","🎨","design"],js:["JavaScript","🟨","javascript"],ts:["TypeScript","🔷","typescript"],py:["Python","🐍","python-programm"],
  cpp:["C++","⚙️","cpp-programm"],c:["C","⚙️","c-programm"],java:["Java","☕","java-programm"],cs:["C#","🟪","csharp-programm"],rs:["Rust","🦀","rust-programm"],go:["Go","🐹","go-programm"],php:["PHP","🐘","php-projekt"],
  kt:["Kotlin","🟣","kotlin-programm"],sql:["SQL","🗄","datenbank"],json:["JSON-Daten","🧩","daten"],sh:["Shell-Skript","🐚","skripte"],md:["Markdown","📄","texte"],jsx:["React (JSX)","⚛️","react-app"],tsx:["React (TSX)","⚛️","react-app"],vue:["Vue","🟩","vue-app"]};
function abSprache(datei){const e=(String(datei||"").split(".").pop()||"").toLowerCase();const x=AB_SPRACHEN[e];return x?{name:x[0],icon:x[1],ordner:x[2],endung:e}:null}
function abRohCode(text){const t=String(text||"").trim();if(!t||/```/.test(t))return null;
  const zeilen=t.split("\n"),codeArtig=zeilen.filter(z=>/[{}();=<>:#\[\]]|^\s{2,}\S|^(def|class|import|from|function|const|let|var|public|private|package|using|fn|func|SELECT|CREATE)\b/.test(z)).length;
  if(codeArtig<Math.max(1,zeilen.length*0.3))return null;const datei=nameAusInhalt(t,"");if(!datei)return null;return {datei,code:t+"\n",sprache:abSprache(datei)}}
function abIstAnleitung(t){
 t=String(t||"");
 // Do not hijack pasted Markdown documentation; code paste elsewhere uses one shared parser.
 if(/\.(?:md|txt|rst)$/i.test(S.aktiv||''))return false;
 if(!/(?:```|~~~)/.test(t))return false;
 const parser=window.SDKICoding;
 if(parser){const r=parser.parse(t,S.aktiv,S.p?.dateien||{});return r.files.length>0||r.errors.length>0}
 const fences=(t.match(/```/g)||[]).length/2;
 return fences>=1;
}


/* Uploads im Einfügen-Dialog erzeugen grundsätzlich ein neues Projekt. */
async function einfuegenDateienImportieren(dateien,istOrdner=false) {
 const liste=Array.from(dateien||[]);
 if(!liste.length)return;
 if(liste.length===1&&/\.zip$/i.test(liste[0].name))return hochladen(liste);
 if(liste.some(f=>/\.zip$/i.test(f.name))){alert('ZIP-Dateien bitte einzeln auswählen.');return;}
 if(liste.length>2000){alert('Maximal 2000 Dateien pro Import.');return;}
 const neu={},root=istOrdner&&liste[0].webkitRelativePath?liste[0].webkitRelativePath.split('/')[0]:'';
 let bytes=0;
 for(const f of liste){
  if(f.size>20e6){alert('Datei zu groß: '+f.name+' (maximal 20 MB).');return;}
  bytes+=f.size;if(bytes>100e6){alert('Import zu groß (maximal 100 MB).');return;}
  const raw=istOrdner&&f.webkitRelativePath?f.webkitRelativePath.split('/').slice(1).join('/'):f.name;
  const pfad=sicherPfad(raw);
  if(!pfad||/(^|\/)(\.git|node_modules)(\/|$)/.test(pfad))continue;
  if(Object.prototype.hasOwnProperty.call(neu,pfad)){alert('Doppelter Dateipfad: '+pfad);return;}
  neu[pfad]=await dateiLesen(f);
 }
 if(!Object.keys(neu).length){alert('Keine unterstützten Dateien gefunden.');return;}
 const analyse=zipProjektAnalyse(neu);
 const basis=slug(root||(liste.length===1?liste[0].name.replace(/\.[^.]+$/,''):'importiertes-projekt'))||'importiertes-projekt';
 let name=basis,n=2;while(await projLesen(name))name=basis+'-'+n++;
 if(!confirm('Automatischer Projektimport\n\nNeues Projekt: '+name+'\nDateien: '+analyse.pfade.length+
 '\nSprache: '+analyse.sprache+'\nFramework: '+(analyse.framework?.name||'Nicht erkannt')+
 '\nStartdatei: '+(analyse.start||'Automatisch wählen')+
 '\n\nOK: Neues Projekt anlegen. Bestehende Projekte bleiben unverändert.'))return;
 if(S.p&&S.geaendert)await speichernJetzt();
 await projSchreiben({name,dateien:neu,haupt:analyse.start||analyse.pfade[0],versionen:[],erstellt:Date.now(),fremdQuelle:'ordner'});
 await projektOeffnen(name);
 ausgabe('📦 Import abgeschlossen.\n\n'+projektImportBericht(analyse));
 if(typeof ansicht==='function')ansicht('code');
}

function einfuegenDialog(text) {
  const box = $('einfuegen'); box.hidden = false; const ta = $('efText'), vor = $('efVorschau'); let erg = null, nameHand = false, ziel = null;
  const offenSpr = S.aktiv ? abSprache(S.aktiv) : null;
  const zeigen = () => {
    // Both "Einfügen" and "KI Coding" must use the SAME code-only parser.
    const parser = window.SDKICoding;
    const parsed = parser ? parser.parse(ta.value, S.aktiv, S.p?.dateien||{}) : null;
    if (!parser && /```|~~~/.test(ta.value)) {
      erg={ki:{files:[],errors:['KI-Import noch nicht geladen. Seite aktualisieren.']}};
      vor.replaceChildren(); const msg=document.createElement('div'); msg.textContent='KI-Dateierkennung wird noch geladen. Bitte die Seite neu laden.';vor.appendChild(msg);
      $('efLos').disabled=true;return;
    }
    // Anleitungen mit Ordnerbaum oder echten Dateinamen (z. B. „app/main.py“, „requirements.txt“) erkennt der genaue Parser besser:
    // er übernimmt Struktur, Ordner und Namen. Der KI-Parser bleibt für reine KI-Antworten ohne Dateinamen.
    const genau = anleitungParsen(ta.value), genauNamen = Object.keys(genau.dateien).filter(d => !/^code-\d+\.txt$/.test(d));
    const kiNamen = new Set(((parsed && parsed.files) || []).map(f => String(f.path || f.name || f.datei || '')));
    const genauBesser = (genau.baum && genau.baum.length) || genau.ordner.length || genauNamen.some(d => !kiNamen.has(d));
    if (parsed && !genauBesser && (parsed.files.length || (/(?:```|~~~)/.test(ta.value) && parsed.errors.length))) {
      erg = {ki:parsed}; vor.replaceChildren();
      const h = (message, cls) => {const e=document.createElement('div');e.textContent=message;if(cls)e.className=cls;vor.appendChild(e);};
      h('✨ KI-Code erkannt: '+parsed.files.length+' Datei(en). Nur Code wird importiert.','erkannt');
      for (const file of parsed.files) h('  '+file.path+' ('+file.language+') · '+file.content.split('\n').length+' Zeilen','mono');
      parsed.warnings.forEach(w=>h('ⓘ '+w,'grau'));
      parsed.errors.forEach(w=>h('⚠ '+w,'grau'));
      $('efName').disabled=true;
      $('efLos').disabled=!!parsed.errors.length||!parsed.files.length;
      $('efLos').textContent='✨ Alle KI-Dateien prüfen und übernehmen';
      return;
    }
    $('efLos').disabled=false;
    erg = anleitungParsen(ta.value); if (!nameHand) $('efName').value = erg.name || (erg.roh && erg.roh.sprache ? erg.roh.sprache.ordner : 'mein-projekt');
    const dat = Object.keys(erg.dateien).sort(); vor.innerHTML = ''; const h = (t, k) => { const e = document.createElement('div'); if (k) e.className = k; e.textContent = t; vor.appendChild(e); return e; };
    if (!dat.length && !erg.ordner.length) { h(ta.value.trim() ? 'Keine Programmiersprache erkannt.' : 'Noch nichts eingefügt.', 'grau'); h('Füge Code ein (HTML, CSS, JavaScript, Python, C++, Java, C#, Rust, Go, PHP, SQL …) – die Sprache wird automatisch erkannt. Oder eine Anleitung mit ``` Code-Blöcken.', 'grau'); $('efLos').textContent = '🏗 Projekt aufbauen'; return; }
    if (erg.sprachen && erg.sprachen.length) h('✅ Erkannt: ' + erg.sprachen.join(' · '), 'erkannt');
    if (erg.roh) { const sp = erg.roh.sprache || { name: 'Code', icon: '📄', endung: '' }; const gleich = offenSpr && offenSpr.endung === sp.endung;
      if (!ziel) ziel = gleich ? 'datei' : 'neu'; if (ziel === 'datei' && !S.aktiv) ziel = 'neu'; if (ziel === 'projekt' && !S.p) ziel = 'neu';
      h('Wohin soll der ' + sp.name + '-Code?', 'fett');
      const opt = (id, text, ok) => { if (!ok) return; const l = document.createElement('label'); l.className = 'zielWahl'; l.innerHTML = '<input type="radio" name="efZiel"><span></span>'; l.querySelector('span').textContent = text; const i = l.querySelector('input'); i.checked = ziel === id; i.onchange = () => { ziel = id; zeigen(); }; vor.appendChild(l); };
      opt('datei', 'In die offene Datei „' + (S.aktiv || '') + '“ (ersetzt ihren Inhalt)' + (gleich ? ' – gleiche Sprache ✓' : ''), !!S.aktiv);
      opt('projekt', 'Als neue Datei „' + erg.roh.datei + '“ ins Projekt „' + (S.p ? S.p.name : '') + '“', !!S.p);
      opt('neu', 'Neues Projekt (Ordner) – Name unten: „' + ($('efName').value || sp.ordner) + '“', true);
      $('efName').disabled = ziel !== 'neu'; $('efLos').textContent = ziel === 'neu' ? '🏗 Projekt aufbauen' : '📥 Einfügen';
      h('   ' + icon(erg.roh.datei) + ' ' + erg.roh.datei + '  ' + erg.roh.code.split('\n').filter(Boolean).length + ' Zeilen', 'mono'); return; }
    $('efName').disabled = false; $('efLos').textContent = '🏗 Projekt aufbauen';
    h('📁 ' + ($('efName').value || S.p && S.p.name || 'projekt') + '/', 'fett');
    erg.ordner.filter(o => !dat.some(d => d.startsWith(o + '/'))).forEach(o => h('   📁 ' + o + '/  (leer)', 'mono grau'));
    dat.forEach(d => { const z = erg.dateien[d].split('\n').filter(Boolean).length; h('   ' + icon(d) + ' ' + d + '  ' + (z ? z + ' Zeilen' : '(leer)'), 'mono'); });
    if (erg.befehle.length) { h('⌨ Befehle aus der Anleitung (laufen nur in der PC-Version):', 'fett'); erg.befehle.forEach(c => h('   ❯ ' + c, 'mono grau')); } };
  const zipInput=$('efZipDatei'),ordnerInput=$('efOrdnerDatei'),dateiInput=$('efMehrDateien');
  if(zipInput)zipInput.onchange=async()=>{const fs=zipInput.files;box.hidden=true;try{await einfuegenDateienImportieren(fs);}catch(e){console.error(e);alert('ZIP-Import fehlgeschlagen: '+e.message);}finally{zipInput.value='';}};
  if(ordnerInput)ordnerInput.onchange=async()=>{const fs=ordnerInput.files;box.hidden=true;try{await einfuegenDateienImportieren(fs,true);}catch(e){console.error(e);alert('Ordnerimport fehlgeschlagen: '+e.message);}finally{ordnerInput.value='';}};
  if(dateiInput)dateiInput.onchange=async()=>{const fs=dateiInput.files;box.hidden=true;try{await einfuegenDateienImportieren(fs);}catch(e){console.error(e);alert('Dateiimport fehlgeschlagen: '+e.message);}finally{dateiInput.value='';}};
  ta.oninput = zeigen; $('efName').oninput = () => { nameHand = true; zeigen(); };
  $('efZu').onclick = () => { box.hidden = true; };
  $('efNurText').onclick = () => { const t = ta.value; box.hidden = true; if (S.cm && S.aktiv) S.cm.replaceSelection(t); };
  $('efLos').onclick = async () => {
    if (!erg) zeigen();
    if (erg?.ki) {
      if (erg.ki.errors.length || !erg.ki.files.length) {alert('Der KI-Code enthält noch ungültige Dateipfade. Bitte überprüfen.');return;}
      if (!window.SDKICodingUI?.openDialogWithCode) {alert('Die KI-Dateierkennung konnte nicht geladen werden. Bitte diese Seite neu laden.');return;}
      box.hidden=true;
      if (!window.SDKICodingUI.openDialogWithCode(ta.value)) box.hidden=false;
      return;
    }
    if (erg.roh && ziel === 'datei') { box.hidden = true; if (S.cm) S.cm.replaceRange(erg.roh.code, { line: 0, ch: 0 }, { line: S.cm.lastLine() }, '+einfuegen'); else { S.ta.value = erg.roh.code; S.ta.dispatchEvent(new Event('input')); }
      S.p.dateien[S.aktiv] = erg.roh.code; await speichernJetzt(); if (istWebProjekt() && !$('vorschau').hidden) vorschau(false); toast('📥 Code in ' + S.aktiv + ' eingefügt – ↶ holt den alten zurück'); return; }
    if (erg.roh && ziel === 'projekt') { let pfad = erg.roh.datei; if (S.p.dateien[pfad] != null && !confirm('„' + pfad + '“ gibt es schon. Ersetzen? (Abbrechen = neuer Name)')) { const n = sicherPfad(prompt('Neuer Dateiname:', pfad.replace(/(\.\w+)$/, '-2$1'))); if (!n) return; pfad = n; }
      await speichernJetzt(); S.p.dateien[pfad] = erg.roh.code; delete S.docs[pfad]; await projSchreiben(S.p); box.hidden = true; baum(); dateiOeffnen(pfad); if (typeof ansicht === 'function') ansicht('code'); toast('📥 ' + pfad + ' eingefügt'); return; }
    const leer = !Object.keys(erg.dateien).length && !erg.ordner.length; if (leer) { alert('In dem Text habe ich keine Dateien erkannt.'); return; }
    const name = ($('efName').value.trim() || 'mein-projekt').replace(/[\/\\<>:"|?*]+/g, '-'); let p = await projLesen(name);
    if (p && !confirm('Das Projekt „' + name + '“ gibt es schon.\n\nOK = Dateien dort hinzufügen bzw. aktualisieren (vorheriger Stand kommt in 🕘 Versionen).')) return;
    if (p) { S.p = p; await versionNeu('Vor dem Einfügen', true); p = S.p; } else p = { name, dateien: {}, versionen: [], erstellt: Date.now() };
    erg.ordner.forEach(o => { if (!Object.keys({ ...p.dateien, ...erg.dateien }).some(d => d.startsWith(o + '/'))) p.dateien[o + '/.gitkeep'] = ''; });
    Object.entries(erg.dateien).forEach(([pfad, inhalt]) => { const sp = sicherPfad(pfad); if (sp && (inhalt.trim() || p.dateien[sp] == null)) p.dateien[sp] = inhalt; });
    if (Object.keys(erg.dateien).some(d => /\.(html?|m?js|svg)$/i.test(d))) p.fremdQuelle = p.fremdQuelle || 'eingefuegt';
    await projSchreiben(p); box.hidden = true;
    const haupt = Object.keys(erg.dateien).find(d => /(^|\/)(main|app|server|index)\.(py|js|ts|html)$/.test(d)) || Object.keys(erg.dateien).find(d => erg.dateien[d].trim()) || Object.keys(erg.dateien)[0];
    await projektOeffnen(name, haupt);
    ausgabe('🏗 Projekt „' + name + '“ aufgebaut: ' + Object.keys(erg.dateien).length + ' Dateien' + (erg.ordner.length ? ', ' + erg.ordner.length + ' Ordner' : '') + '.\n' + Object.keys(erg.dateien).map(d => '  ' + d).join('\n') +
      (erg.befehle.length ? '\n\nDie Befehle aus der Anleitung (' + erg.befehle.join(' · ') + ') brauchen einen echten PC – online laufen Webseiten und Programme in Python, C++, Java, C#, Rust und Go.' : '')); };
  ta.value = text || ''; zeigen(); setTimeout(() => ta.focus(), 30);
}

/* ---------- Datei-Katalog: alles, was man zum Programmieren braucht – nach Bereichen, aufklappbar ---------- */
const KAT_SEITE = (titel, inhalt) => '<!doctype html>\n<html lang="de">\n<head>\n  <meta charset="utf-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1">\n  <title>' + titel + '</title>\n  <link rel="stylesheet" href="style.css">\n</head>\n<body>\n  <main style="max-width: 800px; margin: 0 auto; padding: 40px 20px;">\n' + inhalt + '\n    <p><a href="index.html">← Zur Startseite</a></p>\n  </main>\n</body>\n</html>\n';
const KATALOG = [
  { name: 'Seiten (HTML)', icon: '🌐', dateien: [
    ['index.html', 'Startseite', () => KAT_SEITE('Startseite', '    <h1>Willkommen</h1>\n    <p>Das ist die Startseite.</p>')],
    ['ueber-uns.html', 'Über uns', () => KAT_SEITE('Über uns', '    <h1>Über uns</h1>\n    <p>Wer wir sind und was uns wichtig ist.</p>')],
    ['kontakt.html', 'Kontakt mit Formular', () => KAT_SEITE('Kontakt', '    <h1>Kontakt</h1>\n    <form id="formular" style="display: grid; gap: 12px;">\n      <input name="name" placeholder="Dein Name" required>\n      <input name="email" type="email" placeholder="Deine E-Mail" required>\n      <textarea name="nachricht" rows="5" placeholder="Deine Nachricht" required></textarea>\n      <button type="submit">Absenden</button>\n    </form>\n    <p>📍 Musterstraße 1, 69117 Heidelberg · 📞 0000 000000</p>')],
    ['galerie.html', 'Bilder-Galerie', () => KAT_SEITE('Galerie', '    <h1>Galerie</h1>\n    <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px;">\n      <img src="bilder/bild1.jpg" alt="Bild 1" style="width: 100%; border-radius: 12px;">\n      <img src="bilder/bild2.jpg" alt="Bild 2" style="width: 100%; border-radius: 12px;">\n    </div>')],
    ['blog.html', 'Blog / Neuigkeiten', () => KAT_SEITE('Neuigkeiten', '    <h1>Neuigkeiten</h1>\n    <article>\n      <h2>Erster Beitrag</h2>\n      <small>29. Oktober 2026</small>\n      <p>Hier steht der Text des Beitrags.</p>\n    </article>')],
    ['impressum.html', 'Impressum (Pflicht in DE)', () => KAT_SEITE('Impressum', '    <h1>Impressum</h1>\n    <p>Angaben gemäß § 5 DDG:</p>\n    <p>Vorname Nachname<br>Straße Hausnummer<br>PLZ Ort</p>\n    <p>Telefon: …<br>E-Mail: …</p>\n    <p><b>Bitte mit deinen echten Angaben füllen und rechtlich prüfen lassen.</b></p>')],
    ['datenschutz.html', 'Datenschutzerklärung', () => KAT_SEITE('Datenschutz', '    <h1>Datenschutzerklärung</h1>\n    <p>Verantwortlich: …</p>\n    <p>Welche Daten werden erhoben, wofür, wie lange gespeichert, welche Rechte haben Besucher?</p>\n    <p><b>Bitte mit einem Datenschutz-Generator erstellen und rechtlich prüfen lassen.</b></p>')],
    ['404.html', 'Fehlerseite „Nicht gefunden“', () => KAT_SEITE('Seite nicht gefunden', '    <h1>404 – Seite nicht gefunden</h1>\n    <p>Diese Seite gibt es leider nicht (mehr).</p>')] ] },
  { name: 'Design (CSS)', icon: '🎨', dateien: [
    ['style.css', 'Haupt-Design', () => '* { box-sizing: border-box; }\nbody {\n  margin: 0;\n  font-family: system-ui, "Segoe UI", sans-serif;\n  line-height: 1.6;\n  color: #1f2937;\n}\n'],
    ['css/farben.css', 'Farben & Variablen', () => ':root {\n  --farbe: #6d28d9;      /* Hauptfarbe */\n  --farbe2: #db2777;     /* Akzent */\n  --text: #1f2937;\n  --hintergrund: #ffffff;\n  --rund: 14px;\n  --schatten: 0 10px 30px rgba(0, 0, 0, .08);\n}\n'],
    ['css/handy.css', 'Fürs Handy (responsive)', () => '/* Gilt nur auf kleinen Bildschirmen */\n@media (max-width: 700px) {\n  body { font-size: 17px; }\n  nav { display: none; }\n  .raster { grid-template-columns: 1fr; }\n}\n'],
    ['css/animationen.css', 'Animationen', () => '@keyframes einblenden {\n  from { opacity: 0; transform: translateY(20px); }\n  to { opacity: 1; transform: none; }\n}\n.einblenden { animation: einblenden .6s ease both; }\n\n@keyframes pulsieren { 50% { transform: scale(1.05); } }\n.pulsieren { animation: pulsieren 2s ease-in-out infinite; }\n'],
    ['css/dunkel.css', 'Dunkles Design (Dark Mode)', () => '@media (prefers-color-scheme: dark) {\n  :root {\n    --text: #e5e7eb;\n    --hintergrund: #111827;\n  }\n  body { background: var(--hintergrund); color: var(--text); }\n}\n'],
    ['css/reset.css', 'Browser-Standard zurücksetzen', () => '*, *::before, *::after { box-sizing: border-box; }\nbody, h1, h2, h3, p, figure { margin: 0; }\nimg { max-width: 100%; display: block; }\nbutton, input, textarea, select { font: inherit; }\n'] ] },
  { name: 'JavaScript', icon: '🟨', dateien: [
    ['script.js', 'Haupt-Skript', () => '// Wird ausgeführt, sobald die Seite geladen ist\ndocument.addEventListener("DOMContentLoaded", () => {\n  console.log("Seite ist bereit");\n});\n'],
    ['js/menue.js', 'Handy-Menü (☰)', () => '// HTML: <button id="menue">☰</button> <nav id="nav">…</nav>\nconst knopf = document.getElementById("menue");\nconst nav = document.getElementById("nav");\nknopf?.addEventListener("click", () => nav.classList.toggle("offen"));\n'],
    ['js/formular.js', 'Formular prüfen', () => '// HTML: <form id="formular"> … </form>\nconst form = document.getElementById("formular");\nform?.addEventListener("submit", e => {\n  e.preventDefault();\n  const daten = Object.fromEntries(new FormData(form));\n  if (!daten.email || !daten.email.includes("@")) {\n    alert("Bitte eine gültige E-Mail eingeben.");\n    return;\n  }\n  console.log("Formular ok:", daten);\n  form.reset();\n});\n'],
    ['js/slider.js', 'Bilder-Slider', () => '// HTML: <div id="slider"><img …><img …></div>\nconst bilder = document.querySelectorAll("#slider img");\nlet nr = 0;\nfunction zeige(i) {\n  bilder.forEach((b, k) => (b.style.display = k === i ? "block" : "none"));\n}\nif (bilder.length) {\n  zeige(0);\n  setInterval(() => zeige((nr = (nr + 1) % bilder.length)), 3000);\n}\n'],
    ['js/dunkel.js', 'Hell/Dunkel umschalten', () => '// HTML: <button id="modus">🌙</button>\nconst modus = document.getElementById("modus");\nmodus?.addEventListener("click", () => {\n  document.body.classList.toggle("dunkel");\n  localStorage.setItem("dunkel", document.body.classList.contains("dunkel"));\n});\nif (localStorage.getItem("dunkel") === "true") document.body.classList.add("dunkel");\n'],
    ['js/api.js', 'Daten aus dem Internet laden (fetch)', () => '// Beispiel: Daten von einer Schnittstelle (API) holen\nasync function laden() {\n  try {\n    const antwort = await fetch("daten.json");\n    const daten = await antwort.json();\n    console.log(daten);\n  } catch (fehler) {\n    console.error("Laden fehlgeschlagen:", fehler);\n  }\n}\nladen();\n'],
    ['daten.json', 'Daten (JSON)', () => '{\n  "produkte": [\n    { "name": "Kaffee", "preis": 2.5 },\n    { "name": "Kuchen", "preis": 3.2 }\n  ]\n}\n'] ] },
  { name: 'Bilder & Symbole', icon: '🖼', dateien: [
    ['favicon.svg', 'Symbol im Browser-Tab', () => '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">\n  <rect width="64" height="64" rx="14" fill="#6d28d9"/>\n  <text x="32" y="44" font-size="34" text-anchor="middle" fill="#fff" font-family="system-ui">S</text>\n</svg>\n'],
    ['bilder/logo.svg', 'Logo', () => '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 60">\n  <circle cx="30" cy="30" r="22" fill="#db2777"/>\n  <text x="62" y="40" font-size="28" font-weight="700" fill="#1f2937" font-family="system-ui">Meine Firma</text>\n</svg>\n'],
    ['bilder/hintergrund.svg', 'Hintergrund-Muster', () => '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40">\n  <circle cx="20" cy="20" r="2" fill="#6d28d9" opacity=".25"/>\n</svg>\n'] ] },
  { name: 'Web-App & Google', icon: '📱', dateien: [
    ['manifest.json', 'Als App installierbar (PWA)', () => '{\n  "name": "Meine Seite",\n  "short_name": "Meine Seite",\n  "start_url": "index.html",\n  "display": "standalone",\n  "background_color": "#ffffff",\n  "theme_color": "#6d28d9",\n  "icons": [{ "src": "favicon.svg", "sizes": "any", "type": "image/svg+xml" }]\n}\n'],
    ['robots.txt', 'Für Suchmaschinen', () => 'User-agent: *\nAllow: /\n\nSitemap: https://www.deine-seite.de/sitemap.xml\n'],
    ['sitemap.xml', 'Seitenliste für Google', () => '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>https://www.deine-seite.de/</loc></url>\n  <url><loc>https://www.deine-seite.de/kontakt.html</loc></url>\n</urlset>\n'] ] },
  { name: 'Projekt & Einstellungen', icon: '⚙️', dateien: [
    ['README.md', 'Beschreibung des Projekts', () => '# Mein Projekt\n\nKurze Beschreibung, was das Projekt macht.\n\n## Starten\n\n1. Projekt öffnen\n2. ▶ Ausführen\n'],
    ['.gitignore', 'Dateien, die Git ignoriert', () => 'node_modules/\n.venv/\n__pycache__/\n.env\n.DS_Store\n'],
    ['package.json', 'Node.js-Projekt', () => '{\n  "name": "mein-projekt",\n  "version": "1.0.0",\n  "scripts": {\n    "start": "node server.js"\n  },\n  "dependencies": {}\n}\n'],
    ['.env', 'Geheime Einstellungen', () => '# Zugangsdaten hier eintragen – diese Datei NICHT veröffentlichen\nAPI_KEY=\n'],
    ['LICENSE', 'Lizenz (MIT)', () => 'MIT License\n\nCopyright (c) 2026 Dein Name\n\nPermission is hereby granted, free of charge, to any person obtaining a copy of this software, to deal in the Software without restriction.\n'] ] },
  { name: 'Python', icon: '🐍', dateien: [
    ['main.py', 'Python-Programm', () => 'def main():\n    print("Hallo aus Python!")\n\n\nif __name__ == "__main__":\n    main()\n'],
    ['app.py', 'Web-App (Flask)', () => 'from flask import Flask\n\napp = Flask(__name__)\n\n\n@app.route("/")\ndef start():\n    return "<h1>Hallo von Flask!</h1>"\n\n\nif __name__ == "__main__":\n    app.run(debug=True)\n'],
    ['requirements.txt', 'Benötigte Pakete', () => '# Ein Paket pro Zeile, z. B.:\nflask\nrequests\n'],
    ['test_main.py', 'Tests', () => 'from main import main\n\n\ndef test_main(capsys):\n    main()\n    assert "Hallo" in capsys.readouterr().out\n'] ] },
  { name: 'Weitere Sprachen', icon: '⚙️', dateien: [
    ['main.cpp', 'C++', () => '#include <iostream>\n\nint main() {\n    std::cout << "Hallo aus C++!" << std::endl;\n    return 0;\n}\n'],
    ['main.c', 'C', () => '#include <stdio.h>\n\nint main(void) {\n    printf("Hallo aus C!\\n");\n    return 0;\n}\n'],
    ['Main.java', 'Java', () => 'public class Main {\n    public static void main(String[] args) {\n        System.out.println("Hallo aus Java!");\n    }\n}\n'],
    ['Program.cs', 'C#', () => 'using System;\n\nclass Program {\n    static void Main() {\n        Console.WriteLine("Hallo aus C#!");\n    }\n}\n'],
    ['main.go', 'Go', () => 'package main\n\nimport "fmt"\n\nfunc main() {\n\tfmt.Println("Hallo aus Go!")\n}\n'],
    ['src/main.rs', 'Rust', () => 'fn main() {\n    println!("Hallo aus Rust!");\n}\n'],
    ['server.js', 'Node.js-Server', () => 'const http = require("http");\n\nhttp.createServer((anfrage, antwort) => {\n  antwort.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });\n  antwort.end("<h1>Hallo von Node.js!</h1>");\n}).listen(3000, () => console.log("Läuft auf http://localhost:3000"));\n'],
    ['abfrage.sql', 'SQL-Datenbank', () => 'CREATE TABLE kunden (\n  id INTEGER PRIMARY KEY,\n  name TEXT NOT NULL,\n  email TEXT\n);\n\nSELECT * FROM kunden;\n'] ] }
];
/* Katalog zeichnen – vorhanden(pfad) sagt, ob es die Datei schon gibt; nehmen(pfad, inhalt) legt an/öffnet */
function katalogZeigen(box, vorhanden, nehmen) {
  const offen = (() => { try { return JSON.parse(localStorage.getItem('sdKatalogOffen') || '[]'); } catch (e) { return []; } })();
  box.innerHTML = '';
  KATALOG.forEach((g, gi) => {
    const kopf = document.createElement('div'); kopf.className = 'katG'; const auf = offen.includes(gi);
    kopf.innerHTML = '<span class="katPfeil">' + (auf ? '▾' : '▸') + '</span><span>' + g.icon + ' ' + g.name + '</span><small>' + g.dateien.length + '</small>';
    kopf.onclick = () => { const i = offen.indexOf(gi); if (i >= 0) offen.splice(i, 1); else offen.push(gi); try { localStorage.setItem('sdKatalogOffen', JSON.stringify(offen)); } catch (e) { /* egal */ } katalogZeigen(box, vorhanden, nehmen); };
    box.appendChild(kopf);
    if (!auf) return;
    g.dateien.forEach(([pfad, info, inhalt]) => { const z = document.createElement('div'); const da = vorhanden(pfad); z.className = 'katD' + (da ? ' da' : '');
      z.title = da ? pfad + ' öffnen' : pfad + ' anlegen und öffnen';
      z.innerHTML = '<span></span><small></small><b>' + (da ? '↗' : '＋') + '</b>'; z.querySelector('span').textContent = pfad; z.querySelector('small').textContent = info;
      z.onclick = () => nehmen(pfad, inhalt()); box.appendChild(z); });
  });
}
const KATALOG_CSS = '.katG{display:flex;align-items:center;gap:6px;padding:6px 10px;cursor:pointer;font-weight:600;font-size:13px}.katG:hover{background:var(--shov)}.katG small{margin-left:auto;color:var(--smut);font-weight:400}.katPfeil{width:12px;color:var(--smut)}' +
  '.katD{display:grid;grid-template-columns:1fr auto;column-gap:6px;padding:4px 10px 4px 30px;cursor:pointer;font-size:12.5px}.katD:hover{background:var(--shov)}.katD span{font-family:ui-monospace,Consolas,monospace;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
  '.katD small{grid-column:1;color:var(--smut);font-size:11px}.katD b{grid-row:1/3;grid-column:2;align-self:center;color:var(--sacc);font-weight:700}.katD.da span{color:var(--smut)}.katD.da b{color:var(--smut)}';

function katalogOnline() { if (!$('katStil')) { const st = document.createElement('style'); st.id = 'katStil'; st.textContent = KATALOG_CSS; document.head.appendChild(st); }
  katalogZeigen($('katalog'), p => !!(S.p && S.p.dateien[p] != null), async (pfad, inhalt) => { if (!S.p) return;
    if (S.p.dateien[pfad] == null) { S.p.dateien[pfad] = inhalt; await projSchreiben(S.p); const o = pfad.split('/').slice(0, -1); o.forEach((_, i) => S.offen.add(o.slice(0, i + 1).join('/'))); baum(); toast('＋ ' + pfad + ' angelegt'); }
    dateiOeffnen(pfad); if (typeof ansicht === 'function') ansicht('code'); }); }
/* ---------------- 💻 Auf meinem PC ausführen (SD KI-Agent auf localhost:8765) ---------------- */
const PY_STD = new Set(["__future__", "_abc", "_aix_support", "_android_support", "_apple_support", "_ast", "_asyncio", "_bisect", "_blake2", "_bz2", "_codecs", "_codecs_cn", "_codecs_hk", "_codecs_iso2022", "_codecs_jp", "_codecs_kr", "_codecs_tw", "_collections", "_collections_abc", "_colorize", "_compat_pickle", "_compression", "_contextvars", "_csv", "_ctypes", "_curses", "_curses_panel", "_datetime", "_dbm", "_decimal", "_elementtree", "_frozen_importlib", "_frozen_importlib_external", "_functools", "_gdbm", "_hashlib", "_heapq", "_imp", "_interpchannels", "_interpqueues", "_interpreters", "_io", "_ios_support", "_json", "_locale", "_lsprof", "_lzma", "_markupbase", "_md5", "_multibytecodec", "_multiprocessing", "_opcode", "_opcode_metadata", "_operator", "_osx_support", "_overlapped", "_pickle", "_posixshmem", "_posixsubprocess", "_py_abc", "_pydatetime", "_pydecimal", "_pyio", "_pylong", "_pyrepl", "_queue", "_random", "_scproxy", "_sha1", "_sha2", "_sha3", "_signal", "_sitebuiltins", "_socket", "_sqlite3", "_sre", "_ssl", "_stat", "_statistics", "_string", "_strptime", "_struct", "_suggestions", "_symtable", "_sysconfig", "_thread", "_threading_local", "_tkinter", "_tokenize", "_tracemalloc", "_typing", "_uuid", "_warnings", "_weakref", "_weakrefset", "_winapi", "_wmi", "_zoneinfo", "abc", "antigravity", "argparse", "array", "ast", "asyncio", "atexit", "base64", "bdb", "binascii", "bisect", "builtins", "bz2", "cProfile", "calendar", "cmath", "cmd", "code", "codecs", "codeop", "collections", "colorsys", "compileall", "concurrent", "configparser", "contextlib", "contextvars", "copy", "copyreg", "csv", "ctypes", "curses", "dataclasses", "datetime", "dbm", "decimal", "difflib", "dis", "doctest", "email", "encodings", "ensurepip", "enum", "errno", "faulthandler", "fcntl", "filecmp", "fileinput", "fnmatch", "fractions", "ftplib", "functools", "gc", "genericpath", "getopt", "getpass", "gettext", "glob", "graphlib", "grp", "gzip", "hashlib", "heapq", "hmac", "html", "http", "idlelib", "imaplib", "importlib", "inspect", "io", "ipaddress", "itertools", "json", "keyword", "linecache", "locale", "logging", "lzma", "mailbox", "marshal", "math", "mimetypes", "mmap", "modulefinder", "msvcrt", "multiprocessing", "netrc", "nt", "ntpath", "nturl2path", "numbers", "opcode", "operator", "optparse", "os", "pathlib", "pdb", "pickle", "pickletools", "pkgutil", "platform", "plistlib", "poplib", "posix", "posixpath", "pprint", "profile", "pstats", "pty", "pwd", "py_compile", "pyclbr", "pydoc", "pydoc_data", "pyexpat", "queue", "quopri", "random", "re", "readline", "reprlib", "resource", "rlcompleter", "runpy", "sched", "secrets", "select", "selectors", "shelve", "shlex", "shutil", "signal", "site", "smtplib", "socket", "socketserver", "sqlite3", "sre_compile", "sre_constants", "sre_parse", "ssl", "stat", "statistics", "string", "stringprep", "struct", "subprocess", "symtable", "sys", "sysconfig", "syslog", "tabnanny", "tarfile", "tempfile", "termios", "textwrap", "this", "threading", "time", "timeit", "tkinter", "token", "tokenize", "tomllib", "trace", "traceback", "tracemalloc", "tty", "turtle", "turtledemo", "types", "typing", "unicodedata", "unittest", "urllib", "uuid", "venv", "warnings", "wave", "weakref", "webbrowser", "winreg", "winsound", "wsgiref", "xml", "xmlrpc", "zipapp", "zipfile", "zipimport", "zlib", "zoneinfo"]);
const PIP_NAMEN = { cv2: 'opencv-python', PIL: 'pillow', yaml: 'pyyaml', sklearn: 'scikit-learn', skimage: 'scikit-image', bs4: 'beautifulsoup4', docx: 'python-docx', fitz: 'pymupdf', dotenv: 'python-dotenv', serial: 'pyserial' };
function pyFremde(dateien) {   // Pakete/Fenster, die es online nicht gibt
  const eigene = new Set(Object.keys(dateien).filter(d => d.endsWith('.py')).map(d => d.split('/').pop().slice(0, -3)).concat(Object.keys(dateien).map(d => d.split('/')[0])));
  const pakete = new Set(); let fenster = false;
  for (const [pfad, t] of Object.entries(dateien)) { if (!pfad.endsWith('.py') || typeof t !== 'string') continue;
    for (const m of t.matchAll(/^\s*(?:import\s+([\w.]+(?:\s*,\s*[\w.]+)*)|from\s+([\w.]+)\s+import)/gm)) for (const teil of (m[1] || m[2] || '').split(',')) {
      const k = teil.trim().split(/\s+as\s+/)[0].split('.')[0]; if (!k) continue;
      if (/^(tkinter|turtle)$/.test(k)) { fenster = true; continue; }
      if (!PY_STD.has(k) && !eigene.has(k)) pakete.add(k); } }
  return { pakete: [...pakete], fenster };
}
const PC_URL = (window.SD_PC && window.SD_PC.agent) || 'http://localhost:8765';
async function pcErreichbar() { try { const c = new AbortController(); const t = setTimeout(() => c.abort(), 2500);
  const r = await fetch(PC_URL + '/__vom_hub', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"aktion":"ping"}', signal: c.signal }); clearTimeout(t); return (await r.json()).ok === true; } catch (e) { return false; } }
async function aufPcAusfuehren() {
  if (!S.p) return; await speichernJetzt(); const fenster = window.open('', '_blank');
  if (fenster) fenster.document.write('<body style="font-family:system-ui;background:#1a1530;color:#e6e1ff;padding:30px"><h2>⏳ Übertrage an den SD KI-Agenten auf deinem PC …</h2></body>');
  const zu = () => { try { fenster && fenster.close(); } catch (e) { /* egal */ } };
  if (!(await pcErreichbar())) { zu();
    pcHinweis('Der SD KI-Agent auf deinem PC ist gerade nicht erreichbar.', 'So geht es:\n1. Starte den „SD KI-Agent“ auf deinem PC (Desktop-Symbol).\n2. Klick hier nochmal auf „💻 Auf meinem PC ausführen“.\n\nFragt der Browser „thesdhub.com möchte auf Geräte in deinem lokalen Netzwerk zugreifen“ → Zulassen.\n\nNoch nicht installiert? Den PC-Agenten bekommst du auf der Seite des KI-Agenten (mit Zugangsschlüssel). Oder: ⬇ Projekt als ZIP herunterladen und am PC öffnen.'); return; }
  try { const r = await fetch(PC_URL + '/__vom_hub', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: S.p.name, dateien: S.p.dateien }) }); const j = await r.json();
    if (!j.ok) { zu(); pcHinweis('Übertragen ging nicht', j.error || '?'); return; }
    const url = PC_URL + '/?studio=' + encodeURIComponent(j.name) + (S.aktiv ? '&datei=' + encodeURIComponent(S.aktiv) : '');
    if (fenster) fenster.location.href = url; else window.open(url, '_blank');
    ausgabe('💻 Projekt „' + j.name + '“ wurde an deinen PC übergeben (' + j.dateien.length + ' Dateien) und im SD KI-Agenten geöffnet.\nDort ▶ Ausführen – fehlende Pakete werden automatisch installiert, Fenster-Programme öffnen sich als echtes Fenster.');
  } catch (e) { zu(); pcHinweis('Übertragen ging nicht', String(e.message || e)); }
}
function pcHinweis(titel, text) { let o = $('pcHinweis'); if (!o) { o = document.createElement('div'); o.id = 'pcHinweis'; o.className = 'dialog'; document.body.appendChild(o); }
  o.hidden = false; o.innerHTML = '<div class="karte" style="width:min(560px,96vw)"><b style="font-size:16px"></b><pre style="white-space:pre-wrap;font:13px/1.55 system-ui;margin:0"></pre><div class="reihe"><span style="flex:1"></span><a class="knopfLink" href="../agent/index.html" target="_blank">🤖 Zum KI-Agenten</a><button id="pcZip">⬇ Als ZIP</button><button class="primary" id="pcZu">OK</button></div></div>';
  o.querySelector('b').textContent = titel; o.querySelector('pre').textContent = text; $('pcZu').onclick = () => { o.hidden = true; }; $('pcZip').onclick = () => { o.hidden = true; zipExport(); }; o.onclick = e => { if (e.target === o) o.hidden = true; }; }
function pcFrage(info) { return new Promise(ok => { let o = $('pcFrage'); if (!o) { o = document.createElement('div'); o.id = 'pcFrage'; o.className = 'dialog'; document.body.appendChild(o); }
  const was = (info.gruende || []).join(' und ');
  o.hidden = false; o.innerHTML = '<div class="karte" style="width:min(600px,96vw)"><b style="font-size:16px">💻 Dieses Programm läuft nur auf deinem PC</b><p style="margin:0;line-height:1.55"></p>' +
    '<p class="hinweis" style="padding:0">Online laufen nur Konsolen-Programme mit der Standard-Bibliothek – ohne Fenster, ohne Zusatz-Pakete und ohne Server. Auf deinem PC nutzt der SD KI-Agent deine installierten Programme und holt fehlende Pakete (pip, npm …) automatisch.</p>' +
    '<p class="hinweis" style="padding:0">Ohne SD KI-Agent: Lade das Projekt als <b>Startpaket</b> herunter, entpacke es und starte START-WINDOWS.cmd – Umgebung und Pakete richtet die Datei selbst ein.</p>' +
    '<div class="reihe" style="flex-wrap:wrap"><button id="pfOnline">Trotzdem online versuchen</button><button id="pfPaket">⬇ Als Startpaket herunterladen</button><span style="flex:1"></span><button id="pfAbbr">Abbrechen</button><button class="primary" id="pfPc">💻 Auf meinem PC ausführen</button></div></div>';
  o.querySelector('p').textContent = 'Dein Code braucht ' + was + '.';
  const fertig = w => { o.hidden = true; ok(w); }; $('pfPc').onclick = () => fertig('pc'); $('pfPaket').onclick = () => fertig('paket'); $('pfOnline').onclick = () => fertig('online'); $('pfAbbr').onclick = () => fertig(null); o.onclick = e => { if (e.target === o) fertig(null); }; }); }

/* Was läuft online NICHT (Fenster, Zusatz-Pakete, Server)? -> lieber auf dem PC */
const NODE_EINGEBAUT = new Set('assert buffer child_process cluster console constants crypto dgram dns domain events fs http http2 https inspector module net os path perf_hooks process punycode querystring readline repl stream string_decoder timers tls tty url util v8 vm worker_threads zlib test'.split(' '));
function nurAufPc(sp, dateien) {
  const g = [], alle = Object.entries(dateien).filter(([p, t]) => typeof t === 'string');
  const text = re => alle.filter(([p]) => re.test(p)).map(([, t]) => t).join('\n');
  if (sp === 'java') { const t = text(/\.java$/); if (/import\s+(javax\.swing|java\.awt|javafx)\b/.test(t)) g.push('ein Fenster (Swing/AWT/JavaFX)');
    const fremd = [...new Set([...t.matchAll(/^\s*import\s+(?:static\s+)?([\w.]+)\s*;/gm)].map(m => m[1]).filter(x => !/^(java|javax|jdk|sun)\./.test(x)).map(x => x.split('.').slice(0, 2).join('.')))];
    const eigen = new Set(alle.filter(([p]) => p.endsWith('.java')).map(([, c]) => ((/^\s*package\s+([\w.]+)/m.exec(c) || [])[1] || '').split('.').slice(0, 2).join('.')));
    const f2 = fremd.filter(x => !eigen.has(x)); if (f2.length) g.push('Java-Bibliotheken (Maven/Gradle): ' + f2.join(', ')); }
  if (sp === 'csharp') { const t = text(/\.cs$/); if (/using\s+System\.(Windows|Drawing)\b|Application\.Run\(/.test(t)) g.push('ein Fenster (Windows Forms/WPF)');
    const fremd = [...new Set([...t.matchAll(/^\s*using\s+([A-Z][\w.]*)\s*;/gm)].map(m => m[1]).filter(x => !/^(System|Microsoft\.CSharp)\b/.test(x)))]; if (fremd.length) g.push('NuGet-Pakete: ' + fremd.join(', ')); }
  if (sp === 'cpp' || sp === 'c') { const t = text(/\.(c|cc|cpp|cxx|h|hpp)$/);
    if (/#include\s*[<"](windows\.h|conio\.h|SFML\/|SDL2?\/|SDL\.h|GL\/|GLFW|Q\w+|opencv2|wx\/|raylib|graphics\.h)/.test(t)) g.push('Windows-/Grafik-Bibliotheken (z. B. windows.h, SFML, SDL, Qt, OpenCV)');
    else if (/#include\s*[<"](curl|boost|nlohmann|fmt\/|sqlite3|mysql)/.test(t)) g.push('Zusatz-Bibliotheken (z. B. curl, boost, json, sqlite)'); }
  if (sp === 'rust') { const t = text(/\.rs$/), cargo = dateien['Cargo.toml'] || '';
    const fremd = [...new Set([...t.matchAll(/^\s*(?:use|extern\s+crate)\s+(\w+)/gm)].map(m => m[1]).filter(x => !['std', 'core', 'alloc', 'crate', 'self', 'super'].includes(x)))];
    const mods = new Set(alle.filter(([p]) => p.endsWith('.rs')).map(([p]) => p.split('/').pop().replace(/\.rs$/, '')));
    const f2 = fremd.filter(x => !mods.has(x)); if (f2.length || /\[dependencies\][^\[]*\w+\s*=/.test(cargo)) g.push('Rust-Crates: ' + (f2.join(', ') || 'aus Cargo.toml')); }
  if (sp === 'go') { const t = text(/\.go$/); const fremd = [...new Set([...t.matchAll(/"([\w-]+\.[\w.-]+\/[^"]+)"/g)].map(m => m[1]))]; if (fremd.length) g.push('Go-Module: ' + fremd.slice(0, 4).join(', ')); }
  if (sp === 'php') { const t = text(/\.php$/); if (/\$_(GET|POST|FILES|SERVER|SESSION|COOKIE|REQUEST)\b|session_start\(|header\s*\(|<(html|body|form|div|h1|p)\b/i.test(t) || alle.some(([p]) => /\.html?$/.test(p))) g.push('einen Webserver (PHP-Webseite mit Formularen/Uploads)'); if (/mysqli|PDO\s*\(/.test(t)) g.push('eine Datenbank (MySQL/PDO)'); }
  if (sp === 'ruby') { const t = text(/\.rb$/); if (/require\s+['"](sinatra|rails|gosu|ruby2d|tk)['"]/.test(t)) g.push('Ruby-Gems/Webserver (z. B. Sinatra, Rails)'); }
  if (sp === 'kotlin') g.push('den Kotlin-Compiler (online nicht verfügbar)');
  if (sp === 'node' || sp === 'typescript') { const t = text(/\.(m?js|cjs|ts)$/);
    const fremd = [...new Set([...t.matchAll(/(?:require\(\s*|from\s+|import\s+)['"]([^'"./][^'"]*)['"]/g)].map(m => m[1].replace(/^node:/, '').split('/')[0]))].filter(x => !NODE_EINGEBAUT.has(x));
    if (fremd.length) g.push('npm-Pakete: ' + fremd.join(', ')); if (/\.listen\(|createServer\(/.test(t)) g.push('einen Server (läuft dauerhaft, braucht localhost)'); }
  return { gruende: g };
}
const EINGABE_RE = { python: /\binput\s*\(|sys\.stdin/, java: /new\s+Scanner\s*\(\s*System\.in|BufferedReader\s*\(\s*new\s+InputStreamReader\s*\(\s*System\.in|System\.console\(\)/, cpp: /\b(std::)?cin\s*>>|getline\s*\(\s*(std::)?cin|scanf\s*\(/, c: /scanf\s*\(|fgets\s*\([^)]*stdin|getchar\s*\(/,
  csharp: /Console\.Read(Line|Key)?\s*\(/, rust: /std::io::stdin|io::stdin\(\)/, go: /fmt\.Scan|bufio\.NewReader\s*\(\s*os\.Stdin|bufio\.NewScanner\s*\(\s*os\.Stdin/, node: /readline|process\.stdin/, typescript: /readline|process\.stdin/ };
function liestEingabe(sp, dateien) { const re = EINGABE_RE[sp]; if (!re) return false; return Object.entries(dateien).some(([p, t]) => programmSprache(p) === sp || (sp === 'node' && /\.m?js$/.test(p)) ? re.test(String(t)) : false) || re.test(String(dateien[S.aktiv] || '')); }
function eingabeFragen(sp) { return new Promise(ok => { let o = $('einFrage'); if (!o) { o = document.createElement('div'); o.id = 'einFrage'; o.className = 'dialog'; document.body.appendChild(o); }
  o.hidden = false; o.innerHTML = '<div class="karte" style="width:min(560px,96vw)"><b style="font-size:16px">⌨ Dein Programm fragt nach Eingaben</b>' +
    '<p class="hinweis" style="padding:0">Online kann man nicht während des Laufens tippen. Schreib die Eingaben vorher hier hinein – <b>jede Zeile ist eine Eingabe</b> (z. B. erst den Namen, dann eine Zahl).</p>' +
    '<textarea id="einText" rows="5" placeholder="Anna\n42" style="font:13px ui-monospace,Consolas,monospace"></textarea>' +
    '<div class="reihe"><button id="einPc">💻 Lieber auf meinem PC (live tippen)</button><span style="flex:1"></span><button id="einAbbr">Abbrechen</button><button class="primary" id="einLos">▶ Mit diesen Eingaben starten</button></div></div>';
  const fertig = w => { o.hidden = true; ok(w); }; $('einLos').onclick = () => fertig($('einText').value.replace(/\s+$/, '') + '\n'); $('einAbbr').onclick = () => fertig(null);
  $('einPc').onclick = () => { fertig(null); aufPcAusfuehren(); }; setTimeout(() => $('einText').focus(), 30); }); }
/* ---------------- 🌐 Online stellen (nur mit Zugangsschlüssel) ---------------- */
const HUB = 'https://sd-maschinen-kenner.onrender.com';
function gemerkterCode() { try { return sessionStorage.getItem('sdAgentZugang') || ''; } catch (e) { return ''; } }
async function hubPost(pfad, daten, wartenText) {
  const ctrl = new AbortController(), t = setTimeout(() => ctrl.abort(), 100000); let wach = null;
  if (wartenText) wach = setTimeout(() => wartenText('⏳ Der Server wacht gerade auf (kann bis zu einer Minute dauern) …'), 6000);
  try { const r = await fetch(HUB + pfad, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(daten), signal: ctrl.signal });
    const j = await r.json().catch(() => ({ error: 'Server-Antwort unlesbar (' + r.status + ')' })); return j; }
  catch (e) { return { error: e.name === 'AbortError' ? 'Der Server hat nicht rechtzeitig geantwortet. Bitte gleich nochmal.' : 'Server nicht erreichbar – bist du online?' }; }
  finally { clearTimeout(t); clearTimeout(wach); }
}
function qualitaetBericht(files) {
  const check=window.SDStudioQualitaet;
  const issues=check?check.preflight(files,window.SDKIDiagnose?.inspect):[];
  const fails=issues.filter(i=>i.severity==='error');
  const title=fails.length?'⛔ '+fails.length+' wichtige Probleme erkannt':issues.length?'⚠ '+issues.length+' Hinweise vor der Veröffentlichung':'✓ Statische Projektprüfung ohne Befund';
  return {issues,fails,title,lines:[title,...issues.slice(0,18).map(i=>'• '+(i.file?i.file+': ':'')+i.text)]};
}
function projektCheckAnzeigen() {
  if(!S.p)return;
  const files={...S.p.dateien};
  for(const [name,doc] of Object.entries(S.docs))if(doc?.getValue)files[name]=doc.getValue();
  const report=qualitaetBericht(files);
  alert('SD Code-Studio – Veröffentlichung vorbereiten\n\n'+report.lines.join('\n')+
    '\n\nDies ist eine statische Prüfung; ein echter Build oder externer Server-Test wird nicht ausgeführt.\n' +
    'Vor dem Veröffentlichen das Projekt als ZIP sichern.');
}
function onlineDialog() {
  if (!S.p) return; const code = gemerkterCode();
  if (!S.frei || !code) { sperre(); $('spTitel').textContent = '🔑 Online stellen braucht einen Zugangsschlüssel'; $('spText').innerHTML = 'Damit keine Betrugsseiten entstehen, können nur Menschen mit <b>Zugangsschlüssel vom KI-Agenten</b> Seiten veröffentlichen. Gib deinen Schlüssel ein – danach kannst du direkt online stellen.'; return; }
  if (!startSeite()) { alert('Zum Online-Stellen braucht das Projekt eine HTML-Datei (z. B. index.html).'); return; }
  const box = $('online'); box.hidden = false; $('onErg').innerHTML = ''; $('onLos').disabled = false;
  const showReport=()=>{
    const files={...S.p.dateien};
    for(const [name,doc] of Object.entries(S.docs))if(doc?.getValue)files[name]=doc.getValue();
    const report=qualitaetBericht(files);
    $('onVorpruefung').textContent=report.lines.join('\n')+'\nStatische Prüfung; Build/Server gesondert prüfen.';
    return report;
  };
  showReport();
  $('onZip').onclick=()=>{speichernJetzt().then(zipSichern, err=>{ if(speicherFehlerIstKonflikt(err)) zipSichern(); });};
  $('onName').value = (S.p.online && S.p.online.name) || slug(S.p.name).replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
  const vorschau = () => { $('onUrl').textContent = 'https://sd031988.github.io/sd-seiten/' + ($('onName').value.trim().toLowerCase() || '…') + '/'; }; $('onName').oninput = vorschau; vorschau();
  $('onRecht').checked = false; $('onZu').onclick = () => { box.hidden = true; }; box.onclick = e => { if (e.target === box) box.hidden = true; };
  $('onLos').onclick = async () => {
    if (!$('onRecht').checked) { $('onErg').innerHTML = '<p class="fehlerText">Bitte bestätige die Regeln (Häkchen).</p>'; return; }
    const name = $('onName').value.trim().toLowerCase(); await speichernJetzt();
    const preflight=showReport();
    if(preflight.fails.length){
      $('onErg').textContent='Veröffentlichung gestoppt: '+preflight.fails.length+' Fehler. Bitte oben prüfen und beheben.';
      return;
    }
    if(preflight.issues.length&&!confirm('Es gibt '+preflight.issues.length+' Hinweise in der Projektprüfung. Trotzdem veröffentlichen?'))return;
    $('onLos').disabled = true; const info = t => { $('onErg').innerHTML = '<p>' + esc(t) + '</p>'; }; info('⏳ Wird veröffentlicht …');
    const j = await hubPost('/hub/seite/veroeffentlichen', { code, name, dateien: S.p.dateien }, info); $('onLos').disabled = false;
    if (!j.ok) { $('onErg').innerHTML = '<p class="fehlerText">⨯ ' + esc(j.error || 'Fehler') + '</p>' + (j.gruende ? '<ul>' + j.gruende.map(g => '<li>' + esc(g) + '</li>').join('') + '</ul>' : ''); return; }
    S.p.online = { name, url: j.url, t: Date.now() }; await projSchreiben(S.p);
    $('onErg').innerHTML = '<p class="okText">✅ ' + (j.neu ? 'Veröffentlicht!' : 'Aktualisiert!') + '</p><div class="reihe"><input readonly id="onLink" style="flex:1"><button id="onKopie">📋 Kopieren</button><a class="knopfLink" target="_blank" rel="noopener" id="onOeffnen">↗ Öffnen</a></div><p class="hinweis" style="padding:0">' + esc(j.hinweis || '') + ' Änderungen später: einfach nochmal „Online stellen“ – die Adresse bleibt gleich.</p>';
    $('onLink').value = j.url; $('onOeffnen').href = j.url; $('onKopie').onclick = () => { navigator.clipboard.writeText(j.url).then(() => toast('📋 Link kopiert')); };
    konfetti(); S.konfettiGezeigt = null;
  };
  setTimeout(() => $('onName').focus(), 30);
}
async function meineSeiten() {
  const code = gemerkterCode(); if (!S.frei || !code) { onlineDialog(); return; }
  toast('⏳ Lade deine Seiten …'); const j = await hubPost('/hub/seite/meine', { code });
  if (j.error) { alert(j.error); return; }
  if (!j.seiten.length) { toast('Du hast noch keine Seite online.'); return; }
  palette(j.seiten.map(s => ({ label: '🌐 ' + s.name, info: new Date(s.t * 1000).toLocaleDateString('de-DE') + ' · öffnen', s })), 'Deine Seiten online – Enter öffnet', x => window.open(x.s.url, '_blank'));
}
async function seiteLoeschen() {
  const code = gemerkterCode(); if (!S.frei || !code) { onlineDialog(); return; }
  const name = (prompt('Welche Seite soll offline genommen werden? (Name, z. B. mein-cafe)', (S.p && S.p.online && S.p.online.name) || '') || '').trim().toLowerCase(); if (!name) return;
  if (!confirm('Seite „' + name + '“ wirklich aus dem Internet nehmen?')) return;
  const j = await hubPost('/hub/seite/loeschen', { code, name }); if (j.ok) { if (S.p && S.p.online && S.p.online.name === name) { delete S.p.online; projSchreiben(S.p); } toast('🗑 Offline genommen: ' + name); } else alert(j.error);
}

/* ---------------- Ganze Datei leeren / durch Zwischenablage ersetzen ---------------- */
function dateiLeeren() { if (!S.aktiv) { toast('Keine Datei offen.'); return; }
  if (S.cm) { if (!S.cm.getValue()) { S.cm.focus(); return; } S.cm.setValue(''); S.cm.focus(); } else if (S.ta) { S.ta.value = ''; S.ta.dispatchEvent(new Event('input')); S.ta.focus(); }
  if (S.cm) { S.p.dateien[S.aktiv] = ''; tabsZeigen(); speichernBald(); }
  toast('🧹 ' + S.aktiv.split('/').pop() + ' ist leer – jetzt neuen Code einfügen. ↶ holt den alten zurück.'); }
async function dateiErsetzen() { if (!S.aktiv) { toast('Keine Datei offen.'); return; }
  let t = null; try { t = await navigator.clipboard.readText(); } catch (e) { t = null; }
  if (t == null) { dateiLeeren(); toast('📋 Jetzt lange ins Code-Feld tippen → „Einfügen“ (dein Browser erlaubt kein direktes Einfügen).'); return; }
  if (!t.trim()) { toast('Die Zwischenablage ist leer – erst Code kopieren.'); return; }
  if (abIstAnleitung(t)) { einfuegenDialog(t); return; }
  if (S.cm) { S.cm.setValue(t); S.p.dateien[S.aktiv] = t; tabsZeigen(); speichernBald(); S.cm.focus(); } else if (S.ta) { S.ta.value = t; S.ta.dispatchEvent(new Event('input')); }
  toast('📥 Code eingefügt (' + t.split('\n').length + ' Zeilen) – ↶ holt den alten zurück.'); }
/* ---------------- Handy: eine Ansicht nach der anderen + Zeichen-Leiste ---------------- */
const istHandy = () => matchMedia('(max-width:819px)').matches;
function ansicht(n) { if (!istHandy()) return; const app = $('app');
  if (n === 'werkzeuge') unten('werkzeuge');
  if (n === 'mehr') { handyMehr(); return; }
  app.dataset.ansicht = n; document.querySelectorAll('#handyNav button').forEach(b => b.classList.toggle('an', b.dataset.a === n));
  if (n === 'dateien') { app.classList.remove('seiteZu'); if (!document.querySelector('#seite [data-panel]:not([hidden])')) seite('explorer'); }
  if (n === 'vorschau' && $('vorschau').hidden) { if (startSeite && S.p && startSeite()) vorschau(true); else { toast('Keine Webseite zum Anzeigen – ▶ startet Programme in der Ausgabe.'); } }
  if (n === 'ausgabe') { const sichtbar = document.querySelector('#unten [data-feld]:not([hidden])'); if (!sichtbar) unten('ausgabe'); $('haupt').classList.remove('untenZu'); }
  setTimeout(() => S.cm && S.cm.refresh(), 40); }
function handyMehr() { const B = [['▶ Ausführen', ausfuehren], ['＋ Neue Datei', () => neueDatei('')], ['＋ Neues Projekt (Vorlagen)', vorlagenWaehlen], ['📋 Anleitung/Code einfügen', () => einfuegenDialog('')], ['🤖 Google KI ohne Konto ausprobieren', () => window.SDKICodingUI?.openServices()], ['✨ Ändern mit KI (kopieren & einfügen)', () => window.SDKIAendern?.zeigen()], ['🖥 PC-Ordner öffnen (Unreal …)', () => window.SDPcOrdner && SDPcOrdner.oeffnen()], ['✦ Gemini (PC) im Hintergrund', () => { if (typeof ansicht === 'function') ansicht('ausgabe'); unten('gemini'); }], ['✏️ Projekt mit KI ändern', () => window.SDKICodingUI?.openChangeDialog()], ['✨ KI Coding', () => window.SDKICodingUI?.openDialog()], ['🩺 Projekt prüfen', diagnoseAnzeigen], ['🎨 Im Design-Studio gestalten', designOeffnen],
  [(S.frei ? '🌐' : '🔒') + ' Online stellen', onlineDialog], ['🔍 In allen Dateien suchen', () => { ansicht('dateien'); seite('suche'); }], ['🕘 Versionen', () => { ansicht('dateien'); seite('versionen'); }], ['⚙ Einstellungen', () => { ansicht('dateien'); seite('einst'); }],
  ['✨ Code formatieren', formatieren], ['💻 Auf meinem PC ausführen', aufPcAusfuehren], ['🖥 KI im Terminal (PC)', () => window.SDPcTerminal && SDPcTerminal.kiImTerminal()], ['🛡 Projekt auf Veröffentlichung prüfen', projektCheckAnzeigen], ['⬇ Als ZIP herunterladen', zipExport], ['⬆ Dateien hochladen', () => $('hochDatei').click()], ['⌘ Alle Befehle …', () => setTimeout(befehle, 30)]];
  palette(B.map(([l, fn]) => ({ label: l, fn })), 'Was möchtest du tun?', x => x.fn()); }
const TASTEN = ['⇥', '<', '>', '/', '=', '"', "'", '{', '}', '(', ')', '[', ']', ';', ':', '.', ',', '#', '-', '_', '+', '*', '!', '&', '|', '$', '`', '←', '→', '↶', '↷'];
function handyEinrichten() {
  const leiste = $('tasten'); leiste.innerHTML = '';
  TASTEN.forEach(t => { const b = document.createElement('button'); b.textContent = t; b.type = 'button';
    b.onmousedown = e => e.preventDefault(); b.onpointerdown = e => e.preventDefault();
    b.onclick = () => { const cm = S.cm; if (!cm) { if (S.ta) { const ta = S.ta; ta.setRangeText(t === '⇥' ? '  ' : t, ta.selectionStart, ta.selectionEnd, 'end'); ta.dispatchEvent(new Event('input')); ta.focus(); } return; }
      if (t === '⇥') cm.execCommand('indentMore'); else if (t === '←') cm.execCommand('goCharLeft'); else if (t === '→') cm.execCommand('goCharRight'); else if (t === '↶') cm.undo(); else if (t === '↷') cm.redo();
      else cm.replaceSelection(t); cm.focus(); };
    leiste.appendChild(b); });
  document.querySelectorAll('#handyNav button').forEach(b => b.onclick = () => ansicht(b.dataset.a));
  $('baum').addEventListener('click', e => { if (istHandy() && e.target.closest('.bz.datei') && e.target.tagName !== 'BUTTON') ansicht('code'); });
  $('suchErg').addEventListener('click', e => { if (istHandy() && e.target.closest('.sz')) ansicht('code'); });
  $('problemListe').addEventListener('click', e => { if (istHandy() && e.target.closest('.pr')) ansicht('code'); });
  const viewport = window.visualViewport, app = $('app');
  let viewportFrame = 0;
  const viewportAnpassen = () => {
    cancelAnimationFrame(viewportFrame);
    viewportFrame = requestAnimationFrame(() => {
      if (istHandy() && viewport && Math.abs(viewport.scale - 1) < 0.02) {
        app.style.top = viewport.offsetTop + 'px';
        app.style.bottom = 'auto';
        app.style.height = Math.floor(viewport.height) + 'px';
      } else {
        app.style.removeProperty('top');
        app.style.removeProperty('bottom');
        app.style.removeProperty('height');
      }
      if (S.cm) S.cm.refresh();
    });
  };
  if (viewport) {
    viewport.addEventListener('resize', viewportAnpassen);
    viewport.addEventListener('scroll', viewportAnpassen);
  }
  window.addEventListener('resize', viewportAnpassen);
  viewportAnpassen();
  const mq = matchMedia('(max-width:819px)'); const wechsel = () => { if (mq.matches) ansicht($('app').dataset.ansicht || 'code'); else { delete $('app').dataset.ansicht; } setTimeout(() => S.cm && S.cm.refresh(), 60); };
  mq.addEventListener ? mq.addEventListener('change', wechsel) : mq.addListener(wechsel); wechsel();
  // roter Punkt bei neuen Problemen
  const beob = new MutationObserver(() => { const n = +($('problemAnz').textContent || 0) + +($('konsoleAnz').textContent || 0); const k = document.querySelector('#handyNav [data-a="werkzeuge"]'); if (k) k.classList.toggle('punkt', n > 0 && $('app').dataset.ansicht !== 'werkzeuge'); });
  beob.observe($('app'), { attributes: true, attributeFilter: ['data-ansicht'] });
  beob.observe($('problemAnz'), { childList: true, characterData: true, subtree: true }); beob.observe($('konsoleAnz'), { childList: true, characterData: true, subtree: true });
}
/* ---------------- Zugang: Code-Studio kostenlos; Schlüssel nur für „Online stellen“ ---------------- */
async function schluesselOk(code) { try { const zug = await (await fetch('../agent/zugang.json?t=' + Date.now(), { cache: 'no-store' })).json(); return !!(await sdZugang.oeffnen(zug, code)); } catch (e) { return false; } }
function zaehlerZeigen() { if (window.SD_PC && $('kont')) { $('kont').innerHTML = '💻<span class="lang"> PC-Version</span>'; $('kont').title = 'Läuft im SD KI-Agenten auf deinem PC – ohne Limit'; } const ob = $('onlineBtn'); if (ob) { ob.firstChild.textContent = S.frei ? '🌐 ' : '🔒 '; ob.title = S.frei ? 'Online stellen – eigener Link für alle' : 'Online stellen geht nur mit Zugangsschlüssel – klicken zum Eingeben'; } const n = $('kont'); if (window.SD_PC) return; if (S.frei) { n.innerHTML = '🔓<span class="lang"> Unbegrenzt</span>'; n.title = 'Mit Zugangsschlüssel freigeschaltet'; return; } n.innerHTML = '✓<span class="lang"> Kostenlos</span>'; n.title = 'Das Code-Studio ist kostenlos und ohne Limit. Nur „Online stellen“ braucht einen Zugangsschlüssel (Schutz vor Betrugsseiten).'; }
async function zugangPruefen() {
  if (window.SD_PC) { S.frei = true; return true; }   // im SD KI-Agenten auf dem PC: ohne Limit (PC-Paket gibt es nur mit Schlüssel)
  const gemerkt = gemerkterCode();
  if (gemerkt && await schluesselOk(gemerkt)) { S.frei = true; return true; }
  return true;                                     // Code-Studio ist kostenlos und ohne Limit
}
function sperre() {
  const o = $('sperre'); o.hidden = false;
  $('spCode').value = ''; $('spFehler').textContent = '';
  $('spText').textContent = 'Das Code-Studio ist kostenlos und unbegrenzt. Nur für Online stellen wird ein Zugangsschlüssel benötigt.';
  $('spTitel').textContent = '🔑 Zugangsschlüssel eingeben';
  $('spZu').hidden = false; $('spZu').onclick = () => { $('spCode').value = ''; o.hidden = true; };
  $('spLos').onclick = async () => { const c = $('spCode').value.trim(); if (!c) { $('spFehler').textContent = 'Bitte den Schlüssel eingeben.'; return; }
    $('spLos').disabled = true; $('spLos').textContent = 'Prüfe …'; const ok = await schluesselOk(c); $('spLos').disabled = false; $('spLos').textContent = '🔓 Freischalten';
    if (!ok) { $('spFehler').textContent = 'Dieser Schlüssel ist nicht gültig.'; return; }
    try { sessionStorage.setItem('sdAgentZugang', c); } catch (e) { $('spFehler').textContent = 'Der Browser erlaubt keinen Sitzungsspeicher.'; return; }
    $('spCode').value = ''; S.frei = true; o.hidden = true; zaehlerZeigen(); if (!S.gestartet) starten(); else toast('🔓 Online stellen freigeschaltet'); };
  setTimeout(() => $('spCode').focus(), 30);
}

/* Surface organization. All actions delegate to the existing project/editor logic. */
function dateiDialog() { $('dateiDialog').hidden=false; katalogOnline(); $('dateiDialog').querySelector('button').focus(); }
function studioStartSchliessen() { $('studioStart').hidden=true; setTimeout(()=>S.cm&&S.cm.refresh(),30); }
async function studioStartZeigen() {
 const box=$('letzteProjekte');box.replaceChildren();
 const names=store.get('sdStudioRecent',[]);
 const recent=(await projAlle()).sort((a,b)=>{const ai=names.indexOf(a.name),bi=names.indexOf(b.name);return (ai<0?Infinity:ai)-(bi<0?Infinity:bi)||b.t-a.t}).slice(0,5);
 for(const p of recent){const b=document.createElement('button');b.textContent=p.name;b.onclick=async()=>{await projektOeffnen(p.name);studioStartSchliessen()};box.append(b)}
 if(!recent.length)box.textContent='Noch keine Projekte geöffnet.';
 $('startDirekt').checked=store.get('sdStudioDirekt',false)===true;
 $('studioStart').hidden=false;
}
function studioLayoutEinrichten() {
 const workspaceButton=document.querySelector('.sd-ws-launch');
 if(workspaceButton){workspaceButton.append(document.createTextNode('Alle SD Hub Bereiche'));$('mehrMenu').append(workspaceButton);}
 const menuPairs=[['projektMenuBtn','projektMenu'],['kopfMehr','mehrMenu']];
 const closeMenus=(restore=false)=>menuPairs.forEach(([bid,mid])=>{if(!$(mid).hidden&&restore)($(mid)._studioReturnFocus||$(bid)).focus();$(mid).hidden=true;$(bid).setAttribute('aria-expanded','false')});
 for(const [bid,mid] of menuPairs){const trigger=$(bid),menu=$(mid);trigger.setAttribute('aria-haspopup','menu');trigger.setAttribute('aria-expanded','false');trigger.setAttribute('aria-controls',mid);menu.setAttribute('role','menu');menu.querySelectorAll('button,a').forEach(b=>b.setAttribute('role','menuitem'));
  const open=()=>{const was=menu.hidden;menu._studioReturnFocus=trigger.getClientRects().length?trigger:document.activeElement;closeMenus();menu.hidden=!was;trigger.setAttribute('aria-expanded',String(was));if(was)menu.querySelector('button,a').focus()};trigger.onclick=open;
  trigger.onkeydown=e=>{if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(menu.hidden)open();const items=menu.querySelectorAll('button,a');items[e.key==='ArrowUp'?items.length-1:0].focus()}};
  menu.addEventListener('keydown',e=>{const items=[...menu.querySelectorAll('button,a')].filter(b=>!b.disabled),i=items.indexOf(document.activeElement);if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){e.preventDefault();items[e.key==='Home'?0:e.key==='End'?items.length-1:(i+(e.key==='ArrowDown'?1:-1)+items.length)%items.length].focus()}if(e.key==='Escape'){e.preventDefault();closeMenus(true)}if(e.key==='Tab')closeMenus()});
  menu.addEventListener('click',e=>{if(e.target.closest('button,a'))closeMenus()});
 }
 document.addEventListener('pointerdown',e=>{if(!menuPairs.some(([b,m])=>$(b).contains(e.target)||$(m).contains(e.target)))closeMenus()});
 const panel=$('studioPanelInhalt');document.querySelectorAll('#seite [data-panel]:not([data-panel="explorer"])').forEach(p=>panel.append(p));
 $('neuDatei').onclick=dateiDialog;$('baumNeu').onclick=dateiDialog;
 const actions={vorlagen:vorlagenWaehlen,ki:()=>window.SDKICodingUI?.openDialog(),weiter:studioStartSchliessen,oeffnen:()=>einfuegenDialog(''),start:studioStartZeigen,
  wechsel:async()=>{await projektListe();palette([...$('projektWahl').options].filter(o=>o.value!=='__neu').map(o=>({label:o.textContent,name:o.value})),'Projekt wechseln',x=>projektOeffnen(x.name))},umbenennen:projektUmbenennen,duplizieren:projektDuplizieren,ordner:()=>$('hochOrdner').click(),zip:()=>$('hochZip').click(),github:githubProjektImport,backup:cloudProjektBackup,online:onlineDialog,zipdownload:zipExport,seiten:meineSeiten,offline:seiteLoeschen,pc:aufPcAusfuehren,versionen:()=>seite('versionen'),loeschen:projektLoeschen,
  builder:einKlickAppBuilder,desktop:desktopExport,framework:frameworkProjektExport,export:projektAssistent,visuell:visuellerWebsiteDesigner,jxl:()=>window.open('./jpeg-xl.html','_blank','noopener'),lernen:programmierLernmodus,lernpruefen:lernaufgabePruefen,fortschritt:lernfortschrittAnzeigen,zertifikat:lernZertifikat,thema:()=>seite('einst'),groesser:()=>schrift(1),kleiner:()=>schrift(-1),umbruch:()=>$('eUmbruch').click(),fokus,tasten:()=>{ausgabe(KUERZEL);unten('ausgabe');ansicht('ausgabe')},einstellungen:()=>seite('einst'),leeredatei:()=>{$('dateiDialog').hidden=true;neueDatei('')},review:()=>{window.SDKICodingUI?.openDialog('check');$('agentReviewBtn').click()},fehlerfinder:async()=>{await automatischerFehlerfinder();if(!$('kiOverlay').hidden){unten('probleme');$('kiDiagnoseSlot').append(document.querySelector('[data-feld=probleme]'));$('diagnoseStand').textContent='Fehlerfinder: '+S.problemeProgramm.length+' Befunde (statische Prüfung)';}else ansicht('ausgabe')},suche:()=>seite('suche'),formatieren,json:editorDiagnoseAnzeigen,pcvorschau:()=>{if($('vorschau').hidden)vorschau(true);geraet('100%');ansicht('vorschau')},handyvorschau:()=>{if($('vorschau').hidden)vorschau(true);geraet('390px');ansicht('vorschau')},mehr:()=>$('kopfMehr').click()};
 document.querySelectorAll('[data-studio-action]').forEach(b=>b.onclick=()=>{if(b.closest('#studioStart')&&b.dataset.studioAction!=='weiter')studioStartSchliessen();actions[b.dataset.studioAction]?.()});
 document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>$(b.dataset.close).hidden=true);
 for(const id of ['dateiDialog','studioPanel'])$(id).addEventListener('click',e=>{if(e.target===$(id))$(id).hidden=true});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeMenus(true);for(const id of ['dateiDialog','studioPanel'])$(id).hidden=true}});
 $('suchErg').addEventListener('click',e=>{if(e.target.closest('.sz'))$('studioPanel').hidden=true});
 $('kiBtn').onclick=()=>window.SDKICodingUI?.openDialog();
 $('startDirekt').onchange=()=>store.set('sdStudioDirekt',$('startDirekt').checked);
}

/* ---------------- Start ---------------- */
async function starten() {
  S.gestartet = true; $('app').hidden = false; zaehlerZeigen();
  thema(einst().thema || 'Mitternacht');
  const [cm] = await Promise.all([editorLaden(), swStarten()]);
  editorBauen(cm); thema(einst().thema || 'Mitternacht');
  await journalEinspielen();
  const studioProjektParameter=new URLSearchParams(location.search).has('projekt');
  const studioDesignImport=await designUebernehmen();
  if (!studioDesignImport) { const l = (await projAlle()).sort((a, b) => b.t - a.t); const letztes = store.get('sdStudioLetztes', '');
    if (l.length) await projektOeffnen(l.find(p => p.name === letztes) ? letztes : l[0].name);
    else { await projSchreiben({ name: 'meine-webseite', dateien: JSON.parse(JSON.stringify(VORLAGEN[0].dateien)), haupt: 'index.html', versionen: [], erstellt: Date.now() }); await projektOeffnen('meine-webseite'); ausgabe('👋 Willkommen im SD Code-Studio! Das ist deine erste Webseite – ändere den Code, die Vorschau rechts aktualisiert sich sofort.\n\n＋ Projekt = neue Vorlage · 📋 Einfügen = Anleitung aus ChatGPT & Co. automatisch als Projekt · F5 = Ausführen'); } }
  await projektListe(); verdrahten(); studioLayoutEinrichten();
  if (!studioProjektParameter && !store.get('sdStudioDirekt',false) && !studioDesignImport) await studioStartZeigen();
  S.layoutBereit=true;
  setTimeout(() => S.cm && S.cm.refresh(), 300);
}
function verdrahten() {
  document.querySelectorAll('#akt button[data-s]').forEach(b => b.onclick = () => { const offen = !$('app').classList.contains('seiteZu') && b.classList.contains('an'); $('app').classList.toggle('seiteZu', offen); seite(b.dataset.s); setTimeout(() => S.cm && S.cm.refresh(), 50); });
  document.querySelectorAll('#untenTabs button[data-u]').forEach(b => b.onclick = () => unten(b.dataset.u)); $('untenZu').onclick = () => { $('haupt').classList.toggle('untenZu'); setTimeout(() => S.cm && S.cm.refresh(), 50); };
  $('projektWahl').onchange = () => { const v = $('projektWahl').value; if (v === '__neu') { projektListe(); vorlagenWaehlen(); } else projektOeffnen(v); };
  $('neuDatei').onclick = () => neueDatei(''); $('neuProjekt').onclick = vorlagenWaehlen; $('einfuegenBtn').onclick = () => einfuegenDialog(''); $('designBtn').onclick = designOeffnen; $('onlineBtn').onclick = onlineDialog;
  $('starten').onclick = ausfuehren; $('kopfMehr').onclick = handyMehr;
  $('diagnoseErneut').onclick = diagnoseAnzeigen; $('diagnoseKI').onclick = diagnoseKIStarten;
  $('befehleBtn').onclick = befehle; $('baumNeu').onclick = () => neueDatei(''); $('baumOrdner').onclick = () => { const o = sicherPfad(prompt('Name des neuen Ordners:')); if (o) { S.p.dateien[o + '/.gitkeep'] = ''; S.offen.add(o); projSchreiben(S.p); baum(); } };
  $('baumHoch').onclick = () => $('hochDatei').click(); $('zipBtn').onclick = zipExport; $('htmlBtn').onclick = einzelHtml;
  $('projektCheckBtn').onclick = projektCheckAnzeigen;
  ['hochDatei', 'hochOrdner', 'hochZip'].forEach(id => $(id).onchange = () => { hochladen([...$(id).files]); $(id).value = ''; });
  $('kont').onclick = () => { if (!S.frei) sperre(); };
  $('suchQ').oninput = sucheLaufen; $('suchGross').onchange = sucheLaufen; $('ersetzAlle').onclick = ersetzenAlle;
  $('versNeu').onclick = () => { versionNeu($('versText').value.trim() || 'Version vom ' + new Date().toLocaleString('de-DE')); $('versText').value = ''; };
  $('themaWahl').innerHTML = Object.keys(THEMEN).map(n => '<option>' + n + '</option>').join(''); $('themaWahl').value = einst().thema || 'Mitternacht'; $('themaWahl').onchange = () => thema($('themaWahl').value);
  $('grosser').onclick = () => schrift(1); $('kleiner').onclick = () => schrift(-1);
  const schalter = (id, k, def, fn) => { $(id).checked = einst()[k] == null ? def : !!einst()[k]; $(id).onchange = () => { einstSetzen(k, $(id).checked); if (fn) fn(); }; };
  schalter('eUmbruch', 'umbruch', false, () => S.cm && S.cm.setOption('lineWrapping', !!einst().umbruch)); schalter('eLive', 'live', true); schalter('eChips', 'chips', true, farbChips); schalter('eKonfetti', 'konfetti', true); schalter('eVorschlaege', 'vorschlaege', true);
  $('fokusBtn').onclick = fokus;
  document.querySelectorAll('#geraete button').forEach(b => b.onclick = () => geraet(b.dataset.w)); $('neuLaden').onclick = () => vorschau(false);
  $('visTextBtn').onclick = visuellenModusSchalten;
  $('visTextBtn').setAttribute('aria-pressed','false');
  $('neuTab').onclick = () => {
    const frame = $('frame');
    if (!frame.srcdoc || istIsoliert(S.p)) {
      toast('Sicherheitsmodus: Importierte oder KI-Projekte bleiben in der isolierten Vorschau. Zum Weitergeben bitte als ZIP exportieren.');
      return;
    }
    // Der neue Tab enthält nur eine Hülle mit isoliertem iframe, niemals direkt Projektcode.
    const pages = Object.create(null);
    for (const p of Object.keys(S.p.dateien)) {
      if (/\.html?$/i.test(p)) pages[p] = htmlZusammenbauen(p,true);
    }
    const start = S.vorschauSeite || startSeite();
    const wrapper = function(pages,start) {
      const f = document.querySelector('iframe');
      let fragment = '';
      f.addEventListener('load',()=>f.contentWindow.postMessage({sdFragment:fragment},'*'));
      window.addEventListener('message',e=>{
        const m=e.data;
        if(e.source!==f.contentWindow || e.origin!=='null' || !m || m.sdVorschau!==1 || m.typ!=='navigation' || typeof m.text!=='string' || !Object.prototype.hasOwnProperty.call(pages,m.text))return;
        fragment=typeof m.fragment==='string'?m.fragment:'';
        f.srcdoc=pages[m.text];
      });
      f.srcdoc=pages[start];
    };
    const code='('+wrapper.toString()+')('+JSON.stringify(pages).replace(/</g,'\\u003c')+','+JSON.stringify(start).replace(/</g,'\\u003c')+');';
    const html = '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>SD Studio – Vorschau</title><style>html,body{margin:0;height:100%}iframe{border:0;width:100%;height:100%}</style><iframe title="Isolierte Vorschau" sandbox="' + vorschauSandbox(S.p) + '"></iframe><script>'+code+'<\/script>';
    const url = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
    window.open(url, '_blank', 'noopener,noreferrer');
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  };
  $('vZu').onclick = () => { $('vorschau').hidden = true; setTimeout(() => S.cm && S.cm.refresh(), 50); };
  $('konsoleLeer').onclick = () => { S.konsole = []; konsoleZeigen(); };
  $('leerNeu').onclick = () => neueDatei(''); $('leerVorlage').onclick = vorlagenWaehlen; $('leerEinf').onclick = () => einfuegenDialog('');
  // Tastatur
  document.addEventListener('keydown', e => { const st = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
    if (!$('sperre').hidden) return;
    if (e.key === 'F5' || (st && e.key === 'Enter')) { e.preventDefault(); ausfuehren(); }
    else if (st && e.shiftKey && k === 'p') { e.preventDefault(); befehle(); }
    else if (st && !e.shiftKey && k === 'p') { e.preventDefault(); dateiSuchen(); }
    else if (st && e.shiftKey && k === 'f') { e.preventDefault(); $('app').classList.remove('seiteZu'); seite('suche'); }
    else if (st && k === 's') { e.preventDefault(); speichernJetzt().then(() => { toast('💾 Gespeichert'); if (istWebProjekt() && !$('vorschau').hidden) vorschau(false); }).catch(() => {}); }
    else if (st && k === 'w' && S.aktiv) { e.preventDefault(); tabZu(S.aktiv); }
    else if (st && k === 'b') { e.preventDefault(); $('app').classList.toggle('seiteZu'); setTimeout(() => S.cm && S.cm.refresh(), 50); }
    else if (st && k === 'j') { e.preventDefault(); $('haupt').classList.toggle('untenZu'); setTimeout(() => S.cm && S.cm.refresh(), 50); }
    else if (st && (k === '=' || k === '+')) { e.preventDefault(); schrift(1); } else if (st && k === '-') { e.preventDefault(); schrift(-1); }
    else if (e.altKey && k === 'z') { e.preventDefault(); einstSetzen('umbruch', !einst().umbruch); if (S.cm) S.cm.setOption('lineWrapping', !!einst().umbruch); }
    else if (e.key === 'Escape' && !$('palette').hidden) palZu(); }, true);
  $('palette').onclick = e => { if (e.target.id === 'palette') palZu(); };
  // Dateien hineinziehen
  $('app').addEventListener('dragover', e => { if ([...e.dataTransfer.types].includes('Files')) { e.preventDefault(); $('app').classList.add('ziehen'); } });
  $('app').addEventListener('dragleave', e => { if (e.target === $('app') || !$('app').contains(e.relatedTarget)) $('app').classList.remove('ziehen'); });
  $('app').addEventListener('drop', e => { $('app').classList.remove('ziehen'); if (e.dataTransfer.files.length) { e.preventDefault(); hochladen([...e.dataTransfer.files]); } });
  window.addEventListener('resize', () => { clearTimeout(S.rz); S.rz = setTimeout(() => S.cm && S.cm.refresh(), 120); });
  window.addEventListener('beforeunload', e => {
    if (S.geaendert) { speichernBeimVerlassen(); e.preventDefault(); e.returnValue = ''; }
  });
  // Beim Wechsel in einen anderen Tab sofort speichern, statt auf den
  // verzögerten Autosave-Timer zu warten. Fehler werden sichtbar gemeldet.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') speichernBeimVerlassen();
  });
  // Mobile Safari kann eine Seite ohne beforeunload verlassen.
  // Der Schreibauftrag startet noch in diesem Ereignis, damit IndexedDB
  // ihn vor dem Entladen abschließen kann.
  window.addEventListener('pagehide', speichernBeimVerlassen);
  // Handy: Seitenleiste zu Beginn zu
  handyEinrichten();
}
(async () => { await zugangPruefen(); starten(); })();
