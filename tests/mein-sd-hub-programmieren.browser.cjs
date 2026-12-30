"use strict";
// Akademie: Python-/C++-Lektionen im Browser – Code schreiben, Python wirklich ausführen (Pyodide vom CDN), prüfen, Quiz, Code-Studio.
// Lokal ohne Internet: SD_OFFLINE=1 überspringt nur den echten Python-Lauf.
const assert=require("node:assert/strict"),http=require("node:http"),fs=require("node:fs"),path=require("node:path");
const {chromium}=require("playwright");
const root=path.resolve(__dirname,"..");
const mime={".html":"text/html;charset=utf-8",".js":"application/javascript;charset=utf-8",".css":"text/css;charset=utf-8",".json":"application/json",".svg":"image/svg+xml"};
const server=http.createServer((req,res)=>{const url=new URL(req.url,"http://localhost");let rel=decodeURIComponent(url.pathname).replace(/^\/+/,"");if(!rel||rel.endsWith("/"))rel+="index.html";
 const p=path.resolve(root,rel);if(!p.startsWith(root)){res.writeHead(403);return res.end()}
 fs.readFile(p,(e,b)=>{if(e){res.writeHead(404);return res.end()}res.writeHead(200,{"Content-Type":mime[path.extname(p)]||"application/octet-stream"});res.end(b)})});
async function zuSeite(page,name){for(let i=0;i<40;i++){if(await page.evaluate(n=>document.querySelector('.ak-step-balken button[aria-current="step"]')?.dataset.akTitle===n,name))return;await page.locator(".ak-step-nav .ak-weiter").click()}throw new Error("Seite nicht erreicht: "+name)}
async function quizLoesen(page,kurs,index){const quiz=await page.evaluate(([k,i])=>window.SDAkademieKurse[k][i].quiz.map(q=>q.antworten[q.richtig]),[kurs,index]);const boxen=page.locator(".ak-seite:not([hidden]) .code-quiz");for(let i=0;i<quiz.length;i++)await boxen.nth(i).locator("button",{hasText:quiz[i]}).first().click()}
async function raumZu(page){if(await page.evaluate(()=>document.body.classList.contains("ak-raum")))await page.locator("#kursZurueck").click()}
(async()=>{
 await new Promise(r=>server.listen(0,"127.0.0.1",r));const base="http://127.0.0.1:"+server.address().port;
 const browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
 try{
  const page=await browser.newPage({locale:"de-DE",viewport:{width:1250,height:900}});const errors=[];page.on("pageerror",e=>errors.push(e.message));page.on("console",m=>{if(m.type()==="error")console.error("Konsole:",m.text())});
  page.on("dialog",d=>d.accept());
  await page.goto(base+"/mein-sd-hub/#akademie",{waitUntil:"load"});
  await page.locator('[data-tab="akademie"]').click();
  // Eingang: nur Lernplatz und Fakultäten, keine gemischte Kurs- oder Uni-Liste
  assert.deepEqual(await page.locator("#akBereiche .ak-fak b").allInnerTexts(),["Deutsch","Computer & Internet","Programmieren","Python & KI","C++ & Rust","Cybersecurity"]);
  assert.equal(await page.locator("#courses button.course").count(),0,"Eingang ohne Kursliste");
  assert.equal(await page.locator("#akUni").isVisible(),false,"Eingang ohne Uni-Liste");
  await page.locator('[data-ak-ziel="agenten"]').click();
  assert.equal(await page.locator("#akEinstiegKurs").innerText(),"Python für Einsteiger");
  assert.deepEqual(await page.locator("#akEinstiegPfad li").allInnerTexts(),["Python für Einsteiger","Python Aufbau","KI-Agenten selbst bauen","KI mit Python"]);
  await page.locator("#akEinstiegStart").click();
  await page.locator("#courseHeading",{hasText:"Python für Einsteiger"}).waitFor();
  await page.goto(base+"/mein-sd-hub/#kurs=ki-agenten",{waitUntil:"load"});
  await page.locator("#courseHeading",{hasText:"KI-Agenten selbst bauen"}).waitFor();
  assert.equal(await page.locator('a[download="mini-agent.py"]').getAttribute("href"),"./agenten-labor/mini-agent.py");
  await page.goto(base+"/mein-sd-hub/?review=1#akademie",{waitUntil:"load"});
  await page.locator('[data-ak-ziel="programmieren"]').click();

  // Profi-Katalog: Kennzahlen, Suche, Universitätskurse mit Kostenhinweis
  assert.equal(await page.locator("#akStats .ak-stat").count(),5);
  await page.locator("#akSuche").fill("Ownership");
  assert.equal(await page.locator("#courses button.course").count(),1);
  await page.locator("#akSuche").fill("");
  // Fakultät: eigene Seite mit Kursen, Videos und passenden Uni-Kursen; zurück zum Eingang
  await page.locator('#akBereiche [data-wert="Python & KI"]').click();
  assert.equal(await page.locator("#akFakKopf h3").innerText(),"Python & KI");
  assert.equal(await page.locator("#courses button.course").count(),4);
  assert.ok(await page.locator("#akFakVideos .kv-start").count()>=3,"Videos der Fakultät");
  assert.equal(await page.locator("#akFakVideos iframe").count(),0,"kein YouTube vor dem Klick");
  const uniPy=await page.evaluate(()=>window.SDUniKatalog.filter(k=>k.bereich==="Python & KI").length);
  assert.equal(await page.locator("#akUniGrid .ak-uni-karte").count(),uniPy);
  for(const provider of ["Microsoft Learn / GitHub","Hugging Face Learn","OpenAI Academy"]){
   const card=page.locator("#akUniGrid .ak-uni-karte").filter({hasText:provider});
   assert.equal(await card.count(),1,provider);assert.match(await card.locator("a").getAttribute("href"),/^https:\/\//);
   assert.equal(await card.locator("a").getAttribute("rel"),"noopener noreferrer");
   assert.ok(await card.locator(".ak-kosten").isVisible());
  }
  assert.equal(await page.locator("#akUniGrid iframe").count(),0);
  assert.equal(await page.locator('button.course[data-kurs="ki-agenten"]').count(),1);

  assert.ok(await page.locator("#akUniGrid .ak-kosten").count()>=1,"Coursera-Kostenhinweis fehlt");
  await page.locator("#akUniFilter button",{hasText:"Kursmaterial kostenlos"}).click();
  assert.equal(await page.locator("#akUniGrid .ak-vorschau").count(),0);
  await page.locator("#akFakKopf button",{hasText:"Alle Fakultäten"}).click();
  assert.equal(await page.locator("#akBereiche").isVisible(),true,"zurück am Eingang");
  await page.locator('#akBereiche [data-wert="Python & KI"]').click();
  await raumZu(page);await page.locator(".course").filter({has:page.locator("b",{hasText:/^Python für Einsteiger$/})}).click();
  await page.locator(".code-lesson h4",{hasText:"Dein erstes Python-Programm"}).waitFor();
  // Kursraum: Kurs füllt den ganzen Bildschirm, Seitenleiste und Katalog sind verdeckt
  const raum=await page.evaluate(()=>{const r=document.getElementById("coursePanel").getBoundingClientRect();return {klasse:document.body.classList.contains("ak-raum"),voll:r.top<=0&&r.left<=0&&r.right>=innerWidth&&r.bottom>=innerHeight,oben:document.elementFromPoint(innerWidth/2,innerHeight-5)?.closest("#coursePanel")!==null}});
  assert.deepEqual(raum,{klasse:true,voll:true,oben:true},"Kursraum nicht im Vollbild");
  // Schritt für Schritt: Fortschrittsbalken, erste Seite ist die Übersicht, Aufgabe und Quiz sind gesperrt
  assert.ok(await page.locator(".ak-step-balken button").count()>=8);
  // Video zur Lektion auf der Übersicht: YouTube erst nach Klick
  assert.equal(await page.locator(".ak-seite:not([hidden]) .kv-box .kv-start").count(),2,"Videos zur ersten Python-Lektion");
  assert.equal(await page.locator(".ak-seite:not([hidden]) .kv-box iframe").count(),0,"kein YouTube vor dem Klick");
  await page.locator(".ak-seite:not([hidden]) .kv-start").first().click();
  assert.match(await page.locator(".ak-seite:not([hidden]) .kv-rahmen iframe").getAttribute("src"),/^https:\/\/www\.youtube-nocookie\.com\/embed\/[\w-]{11}\?/);
  assert.equal(await page.locator(".ak-step-nav .ak-zurueck").isDisabled(),true);
  await page.locator(".ak-step-nav .ak-weiter").click();
  assert.equal(await page.locator(".ak-seite:not([hidden]) .code-step").count(),1,"Eine Erklärung pro Seite");
  await zuSeite(page,"Jetzt selbst schreiben");
  assert.equal(await page.locator(".ak-step-nav .ak-weiter").isDisabled(),true,"Aufgabe muss gesperrt sein");
  const ta=page.locator(".code-lesson textarea.code-textarea").first();
  await ta.fill('print("Hallo Welt")\nprint("Amina")\n');
  {
   await page.locator(".code-lesson .ak-seite:not([hidden]) button",{hasText:"Ausführen"}).click();
   try{await page.waitForFunction(()=>/Ausgeführt|LAUFZEITFEHLER|nicht laden|nicht im Browser|Gestoppt|beendet/.test(document.querySelector(".ak-seite:not([hidden]) .prog-ausgabe")?.textContent||""),null,{timeout:180000})}
   catch(e){console.error("Ausgabe bis jetzt:",await page.locator(".prog-ausgabe").textContent(),"Fehler:",errors);throw e}
   const out=await page.locator(".ak-seite:not([hidden]) .prog-ausgabe").textContent();console.log("Python-Ausgabe:",out.replace(/\n/g," | "));
   if(!process.env.SD_OFFLINE)assert.match(out,/Hallo Welt/);
  }
  await page.locator(".code-lesson .code-pruefen").click();
  const fehler=await page.locator(".code-checks .code-error").allInnerTexts();
  assert.deepEqual(fehler,[],"Prüfung meldet Fehler");
  await page.locator(".ak-step-nav .ak-weiter:not([disabled])").click();
  // Quiz: richtige Antwort per Datenbestand wählen, danach Abschlussseite mit XP
  await quizLoesen(page,"python-start",0);
  await zuSeite(page,"Das merkst du dir");
  await page.locator(".ak-xp").waitFor();
  assert.equal(await page.locator(".ak-lektion-nav").isVisible(),true,"Nächste Lektion erst am Ende");
  // C++-Lektion: Lösung zeigen, prüfen, ins Code-Studio übernehmen
  await page.locator("#kursZurueck").click();
  await page.locator("#akFakKopf button",{hasText:"Alle Fakultäten"}).click();await page.locator('#akBereiche [data-wert="C++ & Rust"]').click();
  await raumZu(page);await page.locator(".course").filter({has:page.locator("b",{hasText:/^C\+\+ für Einsteiger$/})}).click();
  await page.locator(".code-lesson h4",{hasText:"Hallo Welt in C++"}).waitFor();
  await zuSeite(page,"Jetzt selbst schreiben");
  await page.locator(".code-lesson .code-pruefen").click();await page.locator(".code-lesson .code-pruefen").click();
  await page.locator(".code-lesson button",{hasText:"Lösung zeigen"}).click();
  await page.locator(".code-lesson .code-pruefen").click();
  assert.equal(await page.locator(".code-checks .code-error").count(),0);
  await page.locator(".ak-step-nav .ak-weiter:not([disabled])").click();
  await quizLoesen(page,"cpp-start",0);
  await zuSeite(page,"Das merkst du dir");
  await Promise.all([page.waitForURL(/studio\/index\.html\?projekt=/,{timeout:20000}),page.locator(".code-lesson button",{hasText:"Im Code-Studio öffnen"}).click()]);
  const projekt=await page.evaluate(()=>new Promise(r=>{const q=indexedDB.open("sdCodeStudio",1);q.onsuccess=()=>{const g=q.result.transaction("projekte").objectStore("projekte").getAll();g.onsuccess=()=>r(g.result.map(p=>({name:p.name,haupt:p.haupt})))}}));
  assert.ok(projekt.some(p=>/Hallo Welt in C\+\+/.test(p.name)&&p.haupt==="main.cpp"),JSON.stringify(projekt));
  // Eigener Agentenkurs: echter Python-Lauf, alte Ausgabe darf geänderten Code nicht freischalten.
  if(!process.env.SD_OFFLINE){
   await page.goto(base+"/mein-sd-hub/#kurs=ki-agenten",{waitUntil:"load"});
   await page.locator(".code-lesson h4",{hasText:"Was macht einen Agenten aus?"}).waitFor();
   assert.equal(await page.locator("#lessonList button").count(),8);
   await zuSeite(page,"Jetzt selbst schreiben");
   const agentInput=page.locator(".ak-seite:not([hidden]) textarea.code-textarea");
   await page.locator(".ak-seite:not([hidden]) .code-pruefen").click();
   assert.ok(await page.locator(".ak-seite:not([hidden]) .code-error").count()>0);
   const answer=await page.evaluate(()=>window.SDAkademieKurse["ki-agenten"][0].aufgabe.loesung);
   await agentInput.fill(answer);
   await page.locator(".ak-seite:not([hidden]) button",{hasText:"Ausführen"}).click();
   await page.waitForFunction(()=>/Ausgeführt/.test(document.querySelector(".ak-seite:not([hidden]) .prog-ausgabe")?.textContent||""),null,{timeout:180000});
   await agentInput.fill(answer.replace("7, 5","7, 6"));
   await page.locator(".ak-seite:not([hidden]) .code-pruefen").click();
   assert.ok(await page.locator(".ak-seite:not([hidden]) .code-error").count()>0,"Alte Ausgabe darf nicht genügen");
   await agentInput.fill(answer);
   await page.locator(".ak-seite:not([hidden]) button",{hasText:"Ausführen"}).click();
   await page.waitForFunction(()=>/Ausgeführt/.test(document.querySelector(".ak-seite:not([hidden]) .prog-ausgabe")?.textContent||""),null,{timeout:180000});
   await page.locator(".ak-seite:not([hidden]) .code-pruefen").click();
   assert.equal(await page.locator(".ak-seite:not([hidden]) .code-error").count(),0);
   await page.locator(".ak-step-nav .ak-weiter:not([disabled])").click();
   await quizLoesen(page,"ki-agenten",0);await zuSeite(page,"Das merkst du dir");
   await page.locator(".ak-xp").waitFor();
   // Vorher abgeschlossene Lektion: neue Bearbeitung verlangt erneut einen Test.
   await page.locator('.ak-step-balken button[data-ak-title="Jetzt selbst schreiben"]').click();
   await page.locator(".ak-seite:not([hidden]) textarea.code-textarea").fill('print(12)');
   assert.equal(await page.locator(".ak-step-nav .ak-weiter").isDisabled(),true);
   await page.locator(".ak-seite:not([hidden]) textarea.code-textarea").fill(answer);
   await page.locator(".ak-seite:not([hidden]) button",{hasText:"Ausführen"}).click();
   await page.locator(".ak-seite:not([hidden]) button",{hasText:"Ausführen"}).waitFor();
   await page.waitForFunction(()=>/SD-AGENT-TESTS: OK/.test(document.querySelector(".ak-seite:not([hidden]) .prog-ausgabe")?.textContent||""),null,{timeout:180000});
   await page.locator(".ak-seite:not([hidden]) .code-pruefen").click();
   await page.locator(".ak-step-nav .ak-weiter:not([disabled])").click();
   await zuSeite(page,"Das merkst du dir");
   await Promise.all([page.waitForURL(/studio\/index\.html\?projekt=/,{timeout:20000}),page.locator(".code-lesson button",{hasText:"Im Code-Studio öffnen"}).click()]);
   const agentProjekt=await page.evaluate(()=>new Promise(r=>{const q=indexedDB.open("sdCodeStudio",1);q.onsuccess=()=>{const g=q.result.transaction("projekte").objectStore("projekte").getAll();g.onsuccess=()=>r(g.result.find(p=>p.name.includes("Was macht einen Agenten aus?")))}}));
   assert.ok(agentProjekt&&agentProjekt.haupt==="main.py");assert.equal(agentProjekt.dateien["main.py"],answer);
  }
  const offline=await browser.newPage({locale:"de-DE"});
  await offline.addInitScript(()=>{window.SDPython={starten:async()=>"fallback"}});
  await offline.goto(base+"/mein-sd-hub/#kurs=ki-agenten",{waitUntil:"load"});
  await offline.locator(".code-lesson h4",{hasText:"Was macht einen Agenten aus?"}).waitFor();
  await zuSeite(offline,"Jetzt selbst schreiben");
  await offline.locator(".ak-seite:not([hidden]) button",{hasText:"Ausführen"}).click();
  await offline.waitForFunction(()=>/nicht im Browser starten/.test(document.querySelector(".ak-seite:not([hidden]) .prog-ausgabe")?.textContent||""));
  await offline.locator(".ak-seite:not([hidden]) .code-pruefen").click();
  await offline.locator("button",{hasText:"Ohne Programmprüfung weiterlernen"}).click();
  await offline.locator(".ak-step-nav .ak-weiter:not([disabled])").click();
  await quizLoesen(offline,"ki-agenten",0);await zuSeite(offline,"Das merkst du dir");
  assert.equal(await offline.locator(".ak-xp").count(),0);
  assert.ok(!(await offline.evaluate(()=>JSON.parse(localStorage.getItem("sdhub.personal.v1.agenten.v2")||"{\"ids\":[]}"))).ids.includes("agent-1"));
  await offline.close();
  const workerFehler=await browser.newPage({locale:"de-DE"});
  await workerFehler.addInitScript(()=>{window.SDPython={starten:async()=>{throw Error("Worker nicht verfügbar")}}});
  await workerFehler.goto(base+"/mein-sd-hub/#kurs=ki-agenten",{waitUntil:"load"});await workerFehler.locator(".code-lesson h4").first().waitFor();
  await zuSeite(workerFehler,"Jetzt selbst schreiben");await workerFehler.locator(".ak-seite:not([hidden]) button",{hasText:"Ausführen"}).click();
  await workerFehler.waitForFunction(()=>document.querySelector(".ak-seite:not([hidden]) .prog-ausgabe")?.textContent.includes("Worker nicht verfügbar"));
  await workerFehler.locator(".ak-seite:not([hidden]) .code-pruefen").click();await workerFehler.locator("button",{hasText:"Ohne Programmprüfung weiterlernen"}).click();
  await workerFehler.locator(".ak-step-nav .ak-weiter:not([disabled])").click();await quizLoesen(workerFehler,"ki-agenten",0);await zuSeite(workerFehler,"Das merkst du dir");
  assert.equal(await workerFehler.locator(".ak-xp").count(),0);
  assert.ok(!(await workerFehler.evaluate(()=>SDAgentSpeicher.agentLesenState(localStorage))).completedLessons.includes("agent-1"));
  await workerFehler.close();
  // Zwei Lektionen teilen sich einen Python-Worker. Ein zweiter Start wartet auf den ersten.
  const concurrent=await browser.newPage({locale:"de-DE"});
  await concurrent.addInitScript(()=>{
   window.testRuns=[];
   window.SDPython={starten:()=>new Promise(resolve=>{
    window.testRuns.push(text=>{window.ausgabe("✅ Ausgeführt\n\n"+text+"\nSD-AGENT-TESTS: OK");resolve("ok")});
   })};
  });
  await concurrent.goto(base+"/mein-sd-hub/#kurs=ki-agenten",{waitUntil:"load"});
  await concurrent.locator(".code-lesson h4",{hasText:"Was macht einen Agenten aus?"}).waitFor();
  await zuSeite(concurrent,"Jetzt selbst schreiben");
  await concurrent.locator(".ak-seite:not([hidden]) button",{hasText:"Ausführen"}).click();
  await concurrent.waitForFunction(()=>window.testRuns.length===1);
  await concurrent.locator("#lessonList button").nth(1).click();
  await zuSeite(concurrent,"Jetzt selbst schreiben");
  await concurrent.locator(".ak-seite:not([hidden]) button",{hasText:"Ausführen"}).click();
  assert.equal(await concurrent.evaluate(()=>window.testRuns.length),1);
  await concurrent.evaluate(()=>window.testRuns[0]("12"));
  await concurrent.waitForFunction(()=>window.testRuns.length===2);
  await concurrent.evaluate(()=>window.testRuns[1]("7"));
  await concurrent.waitForFunction(()=>document.querySelector(".ak-seite:not([hidden]) .prog-ausgabe")?.textContent.includes("\n7\n"));
  assert.ok(!(await concurrent.locator(".ak-seite:not([hidden]) .prog-ausgabe").textContent()).includes("\n12\n"));
  await concurrent.close();
  // Real browser tabs: legacy completion, stale overwrite, explicit clearing.
  const share=await browser.newContext({locale:"de-DE"});
  await share.addInitScript(()=>Object.defineProperty(navigator,"locks",{value:undefined}));
  const aktuell=await share.newPage(),alt=await share.newPage();
  await aktuell.goto(base+"/mein-sd-hub/#akademie",{waitUntil:"load"});
  await aktuell.locator('#akBereiche [data-wert="Python & KI"]').click();
  await alt.goto(base+"/mein-sd-hub/agenten-pruefung.js",{waitUntil:"load"});
  await alt.evaluate(()=>localStorage.setItem("sdhub.personal.v1",JSON.stringify({completedLessons:["agent-1"]})));
  await aktuell.waitForFunction(()=>document.querySelector('[data-kurs="ki-agenten"] .progress-label')?.textContent.includes("1 / 8"));
  const watchLegacy=()=>aktuell.evaluate(()=>{window.legacySync=false;const f=e=>{if(e.detail.key==="sdhub.personal.v1"){window.legacySync=true;window.removeEventListener("sdhub:storage-synced",f)}};window.addEventListener("sdhub:storage-synced",f)});
  await watchLegacy();
  await alt.evaluate(()=>localStorage.setItem("sdhub.personal.v1",JSON.stringify({completedLessons:[]})));
  await aktuell.waitForFunction(()=>window.legacySync);
  await aktuell.waitForFunction(()=>JSON.parse(localStorage.getItem("sdhub.personal.v1.agenten.v2")||"{}").ids?.includes("agent-1"));
  // Legacy-mode progress would be reset by a misclassified sessionStorage event.
  await aktuell.evaluate(()=>window.dispatchEvent(new StorageEvent("storage",{key:null,storageArea:sessionStorage})));
  const afterSession=await aktuell.evaluate(()=>SDAgentSpeicher.agentSicherung(localStorage,SDAgentSpeicher.agentKoordination(indexedDB)));
  assert.ok(afterSession.completedLessons.includes("agent-1"));
  await alt.evaluate(()=>localStorage.clear());
  await aktuell.waitForFunction(()=>document.querySelector('[data-kurs="ki-agenten"] .progress-label')?.textContent.includes("0 / 8"));
  await aktuell.reload();await aktuell.locator('#akBereiche [data-wert="Python & KI"]').click();
  assert.match(await aktuell.locator('[data-kurs="ki-agenten"] .progress-label').innerText(),/0 \/ 8/);
  // Competing writes use the real production IndexedDB mutex in two tabs.
  await alt.goto(base+"/mein-sd-hub/#akademie",{waitUntil:"load"});
  const epoch=await aktuell.evaluate(()=>SDAgentSpeicher.agentSnapshot(localStorage).epoch);
  await Promise.all([[aktuell,"agent-2"],[alt,"agent-3"]].map(([tab,id])=>tab.evaluate(({id,epoch})=>SDAgentSpeicher.agentAktion(localStorage,SDAgentSpeicher.agentKoordination(indexedDB),"fertig",{id,epoch,tag:20000,xp:100}),{id,epoch})));
  assert.deepEqual(await aktuell.evaluate(()=>SDAgentSpeicher.agentSnapshot(localStorage).ids),["agent-2","agent-3"]);
  // Make key removal observable even if full browser clear removed v1 earlier.
  await watchLegacy();await alt.evaluate(()=>localStorage.setItem("sdhub.personal.v1",JSON.stringify({completedLessons:[]})));
  await aktuell.waitForFunction(()=>window.legacySync);
  await watchLegacy();await alt.evaluate(()=>localStorage.removeItem("sdhub.personal.v1"));
  await aktuell.waitForFunction(()=>window.legacySync);
  assert.deepEqual(await aktuell.evaluate(()=>SDAgentSpeicher.agentSnapshot(localStorage).ids),["agent-2","agent-3"]);
  // A queued clear event must not overwrite an import committed in the meantime.
  await alt.evaluate(()=>SDAgentSpeicher.agentAktion(localStorage,SDAgentSpeicher.agentKoordination(indexedDB),"ersetzen",{state:{nickname:"Import",completedLessons:["agent-4"]}}));
  await aktuell.evaluate(()=>window.dispatchEvent(new StorageEvent("storage",{key:null,storageArea:localStorage})));
  await aktuell.waitForFunction(()=>document.querySelector("#greeting")?.textContent.includes("Import"));
  assert.deepEqual(await aktuell.evaluate(()=>SDAgentSpeicher.agentSnapshot(localStorage).ids),["agent-4"]);
  // A sessionStorage clear is not a request to delete persistent progress.
  await aktuell.evaluate(()=>window.dispatchEvent(new StorageEvent("storage",{key:null,storageArea:sessionStorage})));
  assert.deepEqual(await aktuell.evaluate(()=>SDAgentSpeicher.agentSnapshot(localStorage).ids),["agent-4"]);
  await aktuell.locator('[data-tab="uebersicht"]').click();
  await aktuell.evaluate(()=>{window.realSet=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==="sdhub.personal.v1.agenten.v2")throw Error("Quota");return window.realSet.call(this,k,v)}});
  await aktuell.locator("#nickname").fill("Nicht verloren");
  await aktuell.waitForFunction(()=>document.querySelector("#storageStatus")?.textContent.includes("nicht sicher gespeichert"));
  assert.match(await aktuell.locator("#greeting").innerText(),/Nicht verloren/);
  await aktuell.evaluate(()=>{Storage.prototype.setItem=window.realSet});
  // A later unrelated action retries the failed nickname edit as well.
  await aktuell.locator('[data-tab="wegweiser"]').click();
  await aktuell.locator("#wayResults .star").first().click();
  await aktuell.waitForFunction(()=>SDAgentSpeicher.agentLesenState(localStorage).nickname==="Nicht verloren");
  assert.ok(await aktuell.evaluate(()=>SDAgentSpeicher.agentLesenState(localStorage).favorites.length>0));
  // Two changes are queued synchronously: second one must undo first after it commits.
  await aktuell.locator('[data-tab="uebersicht"]').click();
  await aktuell.evaluate(()=>{
   const real=SDAgentSpeicher.agentAktion;window.doneSaves=0;
   SDAgentSpeicher.agentAktion=async(...args)=>{const res=await real(...args);if(args[2]==="speichern")window.doneSaves++;return res};
   const input=document.querySelector("#nickname");
   for(const name of ["Zwischenwert","Nicht verloren"]){input.value=name;input.dispatchEvent(new Event("input",{bubbles:true}))}
  });
  await aktuell.waitForFunction(()=>window.doneSaves===2);
  assert.equal(await aktuell.evaluate(()=>SDAgentSpeicher.agentLesenState(localStorage).nickname),"Nicht verloren");
  await share.close();
  // Clearing in-memory progress must still work when a storage write fails.
  const failClear=await browser.newPage({locale:"de-DE"});
  await failClear.addInitScript(()=>localStorage.setItem("sdhub.personal.v1",JSON.stringify({version:1,completedLessons:["g-1"],nickname:"Test"})));
  await failClear.goto(base+"/mein-sd-hub/",{waitUntil:"load"});
  await failClear.locator('[data-tab="uebersicht"]').click();
  await failClear.waitForFunction(()=>document.querySelector("#statLessons")?.textContent==="1");
  await failClear.evaluate(()=>{const set=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==="sdhub.personal.v1.agenten.v2")throw Error("Quota");return set.call(this,k,v)}});
  failClear.once("dialog",d=>d.accept());await failClear.locator("#clearState").click();
  await failClear.waitForFunction(()=>document.querySelector("#storageStatus")?.textContent.includes("konnte nicht vollständig"));
  assert.equal(await failClear.locator("#statLessons").innerText(),"0");
  assert.equal(await failClear.evaluate(()=>JSON.parse(localStorage.getItem("sdhub.personal.v1")).completedLessons[0]),"g-1");
  await failClear.close();
  // Corrupt authoritative data must not erase the existing repetition cards.
  const corrupt=await browser.newPage({locale:"de-DE"});
  await corrupt.addInitScript(()=>{
   localStorage.setItem("sdhub.personal.v1.agenten.v2","defekt");
   const learning={v:1,k:{"agent-1:0":{k:"ki-agenten",b:1,d:20000}},p:{},l:{"agent-1":{h:0,g:1}},t:{},z:null,epoch:""};
   window.oldLearning=JSON.stringify(learning);localStorage.setItem("sdhub.akademie.lernen.v1",window.oldLearning);
  });
  await corrupt.goto(base+"/mein-sd-hub/#akademie",{waitUntil:"load"});
  await corrupt.waitForFunction(()=>document.querySelector("#akLernplatz")?.textContent.includes("vorübergehend nicht verfügbar"));
  assert.equal(await corrupt.evaluate(()=>localStorage.getItem("sdhub.akademie.lernen.v1")),await corrupt.evaluate(()=>window.oldLearning));
  await corrupt.close();
  // The new script can be missing on an older offline cached page.
  const fehlend=await browser.newPage({locale:"de-DE"});
  await fehlend.route("**/agenten-pruefung.js*",route=>route.abort());
  await fehlend.goto(base+"/mein-sd-hub/#kurs=ki-agenten",{waitUntil:"load"});
  await fehlend.locator(".code-lesson h4",{hasText:"Was macht einen Agenten aus?"}).waitFor();
  await zuSeite(fehlend,"Jetzt selbst schreiben");
  await fehlend.locator(".ak-seite:not([hidden]) .code-pruefen").click();
  await fehlend.locator("button",{hasText:"Ohne Programmprüfung weiterlernen"}).click();
  assert.equal(await fehlend.locator(".ak-step-nav .ak-weiter").isDisabled(),false);
  await fehlend.locator(".ak-step-nav .ak-weiter:not([disabled])").click();
  await quizLoesen(fehlend,"ki-agenten",0);await zuSeite(fehlend,"Das merkst du dir");
  assert.equal(await fehlend.locator(".ak-xp").count(),0);
  assert.ok(!(await fehlend.evaluate(()=>SDAgentSpeicher.agentLesenState(localStorage))).completedLessons.includes("agent-1"));
  await fehlend.close();
  assert.deepEqual(errors.filter(e=>!/ResizeObserver/.test(e)),[]);
  console.log("Akademie Programmieren: OK"+(process.env.SD_OFFLINE?" (ohne echten Python-Lauf)":""));
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exit(1)});
