"use strict";
// Normaler B1-Prüfungsweg: feste MP3 ohne TTS-Aufruf, vorgeschriebene Wiederholung und freies Üben.
const assert=require("node:assert/strict"),http=require("node:http"),fs=require("node:fs"),path=require("node:path");
const {chromium}=require("playwright");
const root=path.resolve(__dirname,"..");
const mime={".html":"text/html;charset=utf-8",".js":"application/javascript;charset=utf-8",".css":"text/css;charset=utf-8",".json":"application/json",".svg":"image/svg+xml",".mp3":"audio/mpeg"};
const server=http.createServer((req,res)=>{const url=new URL(req.url,"http://localhost");let rel=decodeURIComponent(url.pathname).replace(/^\/+/,"");if(!rel||rel.endsWith("/"))rel+="index.html";
 const p=path.resolve(root,rel);if(!p.startsWith(root)){res.writeHead(403);return res.end()}
 fs.readFile(p,(e,b)=>{if(e){res.writeHead(404);return res.end()}res.writeHead(200,{"Content-Type":mime[path.extname(p)]||"application/octet-stream"});res.end(b)})});
(async()=>{
 await new Promise(r=>server.listen(0,"127.0.0.1",r));const base="http://127.0.0.1:"+server.address().port;
 const browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
 try{
  const page=await browser.newPage({locale:"de-DE",viewport:{width:390,height:844}});const errors=[];page.on("pageerror",e=>errors.push(e.message));page.on("dialog",d=>d.accept());
  const paths=["dtz-1","dtz-2","telc-1","telc-2","goethe-1","goethe-2"];
  const requests=[];
  await page.route("**/*",route=>{const url=route.request().url();requests.push(url);return url.startsWith(base+"/")?route.continue():route.abort();});
  await page.addInitScript(()=>{
    window.__plays=[];
    const original=HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play=function(){
      this.addEventListener("playing",()=>window.__plays.push(this),{once:true});
      return original.call(this);
    };
  });
  await page.goto(base+"/deutsch/");await page.locator('input[placeholder="Name"]').fill("Test");await page.getByRole("button",{name:/Profil anlegen/}).click();
  // Der Prüfungsbereich bleibt aus der ersten Niveauwahl ohne Fortschrittsänderung erreichbar.
  await page.locator("#lB1PruefCard").click();await page.locator("#lB1Muster").click();
  await page.waitForURL(/\/deutsch\/b1-pruefung[.]html$/);
  assert.deepEqual(await page.locator('main section a').evaluateAll(as=>as.map(a=>a.getAttribute("href"))),paths.map(p=>"pruefungssaetze/"+p+"/"));
  for(const [i,set] of paths.entries()){
    if(i>0)await page.goto(base+"/deutsch/b1-pruefung.html");
    await page.locator("main section a").nth(i).click();
    await page.waitForURL(base+"/deutsch/pruefungssaetze/"+set+"/");
    await page.getByRole("button",{name:/^Hören/}).click();
    for(let n=0;n<(set.startsWith("goethe")?2:1);n++){
      await page.getByRole("button",{name:/Hörszene einmal abspielen|Aufnahme abspielen/}).first().click();
      await page.waitForFunction(count=>window.__plays.length===count,n+1);
      const played=await page.evaluate(()=>window.__plays.at(-1).currentSrc);
      assert.equal(played,base+"/deutsch/pruefungssaetze/"+set+"/audio/h1-01.mp3");
      // Echten Start prüfen; für die Wiederholungslogik das Ende abkürzen, damit CI nicht die ganze Aufnahme abwartet.
      await page.evaluate(()=>{const audio=window.__plays.at(-1);audio.pause();audio.dispatchEvent(new Event("ended"));});
      if(n===0&&set.startsWith("goethe"))await page.getByRole("button",{name:"Aufnahme abspielen (2/2)"}).waitFor();
    }
    const playedOut=page.locator("main article").first().getByRole("button",{name:/Bereits abgespielt|Bereits vollständig gezählt|Wiedergaben aufgebraucht/});
    await playedOut.waitFor();
    assert.equal(await playedOut.isDisabled(),true);
    await page.locator("select").first().selectOption("practice");
    await page.getByRole("button",{name:/^Hören/}).click();
    assert.equal(await page.locator("main audio[controls]").count(),set.startsWith("dtz")?16:set.startsWith("telc")?11:8);
    await page.getByRole("link",{name:/Zurück zur B1/}).click();
    await page.waitForURL(/b1-pruefung[.]html/);
  }
  assert(!requests.some(url=>/\/hub\/tts|b1-musterpruefungen[.]js/.test(url)),"Prüfungsweg verwendet keine Server-Synthese");
  assert.deepEqual(errors,[]);
  console.log("B1 Hören: OK");
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exit(1)});
