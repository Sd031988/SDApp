const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium,devices}=require('playwright');
(async()=>{
const browser=await chromium.launch({args:['--no-sandbox']});
try {
 const script=fs.readFileSync(require('node:path').join(__dirname,'../sd-sync.js'),'utf8');
 for(const [name,opts] of [['Desktop',{}],['iPhone-Profil',devices['iPhone 13']],['Android-Profil',devices['Pixel 7']]]) {
  const ctx=await browser.newContext(opts);
  await ctx.route('**/*',async r=>{
    const u=new URL(r.request().url());
    if(u.hostname!=='profile.test') return r.abort();
    if(u.pathname==='/sd-sync.js')return r.fulfill({contentType:'application/javascript',body:script});
    if(u.pathname==='/sd-auth.js')return r.fulfill({contentType:'application/javascript',body:''});
    return r.fulfill({contentType:'text/html',body:`<!doctype html><meta charset="utf-8"><script>
    const callbacks=[]; window.SD_AUTH={user:null,onChange(cb){callbacks.push(cb);cb(null,false)},async loadJSON(){return null},async saveJSON(){window.written=(window.written||0)+1;},async signOutNow(){window.demo(null);}};
    window.demo=(id)=>{sessionStorage.setItem('test-id',id||'');SD_AUTH.user=id?{uid:id}:null;callbacks.forEach(c=>c(SD_AUTH.user,true));};
    </script><script src="/sd-sync.js"></script><p id="marker"></p><script>
    demo(sessionStorage.getItem('test-id'));
    document.getElementById('marker').textContent=localStorage.getItem('sdHaushalt')||'leer';
    </script>`});
  });
  const pg=await ctx.newPage(); await pg.goto('https://profile.test/');
  await pg.evaluate(()=>localStorage.setItem('sdHaushalt','Gast-Test'));
  await Promise.all([pg.waitForNavigation(),pg.evaluate(()=>demo('A'))]);
  assert.equal(await pg.locator('#marker').innerText(),'leer');
  await pg.evaluate(()=>localStorage.setItem('sdHaushalt','Konto-A-Test'));
  await Promise.all([pg.waitForNavigation(),pg.evaluate(()=>demo('B'))]);
  assert.equal(await pg.locator('#marker').innerText(),'leer');
  await Promise.all([pg.waitForNavigation(),pg.evaluate(()=>demo(null))]);
  assert.equal(await pg.locator('#marker').innerText(),'Gast-Test');
  await ctx.route('https://profile.test/offline',r=>r.fulfill({contentType:'text/html',body:`<!doctype html><meta charset="utf-8"><script src="/sd-sync.js"></script><p id="marker">Gast</p>`}));
  await pg.evaluate(()=>sessionStorage.setItem('sdSyncAktivesProfilV2','konto:A'));
  await pg.goto('https://profile.test/offline');
  await pg.getByRole('button',{name:'Nur als Gast öffnen'}).waitFor();
  assert.equal(await pg.locator('#marker').isVisible(),false);
  await Promise.all([pg.waitForNavigation(),pg.getByRole('button',{name:'Nur als Gast öffnen'}).click()]);
  assert.equal(await pg.locator('#marker').isVisible(),true);
  assert.equal(await pg.evaluate(()=>localStorage.getItem('sdHaushalt')),'Gast-Test');
  await pg.evaluate(()=>{sessionStorage.removeItem('sdSyncNurGastV2');localStorage.setItem('sdSyncMeta',JSON.stringify({uid:'A'}));localStorage.setItem('sdHaushalt','Alt-Test');sessionStorage.setItem('test-id','B');});
  await pg.goto('https://profile.test/');
  await pg.locator('#sdSyncStatus').click();
  assert.equal(await pg.getByRole('button',{name:'Lokale Arbeitskopie öffnen'}).count(),0);
  await Promise.all([pg.waitForNavigation(),pg.evaluate(()=>demo('A'))]);
  await pg.locator('#sdSyncStatus').click();
  pg.once('dialog',d=>d.accept());
  await Promise.all([pg.waitForNavigation(),pg.getByRole('button',{name:'Lokale Arbeitskopie öffnen'}).click()]);
  assert.equal(await pg.locator('#marker').innerText(),'Alt-Test');
  await pg.evaluate(async()=>{localStorage.setItem('sdHaushalt','Arbeitskopie-Test'); await SDSync.jetzt();});
  assert.equal(await pg.evaluate(()=>window.written||0),0);
  await Promise.all([pg.waitForNavigation(),pg.locator('#sdSyncStatus').click()]);
  assert.equal(await pg.locator('#marker').innerText(),'Konto-A-Test');
  assert.equal(await pg.evaluate(()=>Object.getOwnPropertyDescriptor(Storage.prototype,'getItem')&&localStorage.getItem('sdSyncMeta')).then(JSON.parse).then(x=>x.uid),'A');
  await pg.locator('#sdSyncStatus').click();
  pg.once('dialog',d=>d.accept());
  await Promise.all([pg.waitForNavigation(),pg.getByRole('button',{name:'Lokale Arbeitskopie öffnen'}).click()]);
  assert.equal(await pg.locator('#marker').innerText(),'Arbeitskopie-Test');
  await Promise.all([pg.waitForNavigation(),pg.evaluate(()=>demo('B'))]);
  assert.equal(await pg.locator('#marker').innerText(),'leer');
  await Promise.all([pg.waitForNavigation(),pg.evaluate(()=>demo('A'))]);
  assert.equal(await pg.locator('#marker').innerText(),'Konto-A-Test');
  await pg.locator('#sdSyncStatus').click();
  pg.once('dialog',d=>d.accept());
  await Promise.all([pg.waitForNavigation(),pg.getByRole('button',{name:'Abmelden und lokale Kontokopie entfernen'}).click()]);
  assert.equal(await pg.evaluate(()=>localStorage.getItem('sdSyncV2:konto%3AA:data:sdHaushalt')),null);
  assert.equal(await pg.evaluate(()=>localStorage.getItem('sdSyncV2:konto%3AA:wiederherstellung:data:sdHaushalt')),'Arbeitskopie-Test');
  console.log(name + ': Gast, Kontowechsel, Altdaten-Arbeitskopie und lokale Bereinigung geprüft'); await ctx.close();
 }
} finally { await browser.close(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
