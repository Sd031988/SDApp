'use strict';
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const test=require('node:test');
const src=file=>readFileSync(join(__dirname,'..',file),'utf8');
const storage=(values={})=>({getItem:k=>values[k]??null,setItem:(k,v)=>{values[k]=v;},removeItem:k=>{delete values[k];}});
const isolatedKey='dummy-only-session';
const oldKey='dummy-legacy-only';
for(const file of ['Lebenslauf_app.html','schreibstudio/index.html']){
 test(file+' does not read or reinsert legacy keys and saves only explicitly',()=>{
  const text=src(file), from=text.indexOf('        function ladeGeminiKey()'), to=text.indexOf('        function zeigeKiKeyStatus',from);
  assert.ok(from>=0&&to>from);
  const el={value:''}, sessionStorage=storage(),localStorage=storage({biGeminiApiKey:oldKey});
  const ctx=vm.createContext({document:{getElementById:()=>el,documentElement:{lang:'de'}},sessionStorage,localStorage,
      GEMINI_KEY_STORAGE:'biGeminiApiKey',t:k=>k,zeigeKiKeyStatus(){}});
  vm.runInContext(text.slice(from,to),ctx);
  ctx.ladeGeminiKey(); assert.equal(el.value,'');
  assert.equal(localStorage.getItem('biGeminiApiKey'),oldKey);
  el.value=isolatedKey; ctx.speichereGeminiKey();assert.equal(el.value,'');
  assert.equal(localStorage.getItem('biGeminiApiKey'),null);
  assert.equal(sessionStorage.getItem('biGeminiApiKey'),isolatedKey);
  ctx.ladeGeminiKey(); assert.equal(el.value,'');
  ctx.speichereGeminiKey(true); assert.equal(sessionStorage.getItem('biGeminiApiKey'),null);
 });
}
test('assistent keeps provider keys in session storage and never exposes them in inputs',()=>{
 const text=src('assistent/index.html'),from=text.indexOf('        function keyStorage()'),to=text.indexOf('        const HUB_SETUP_STORAGE',from);
 assert.ok(from>=0&&to>from);
 const apiKey={value:''}, keyStatus={}, localStorage=storage({sdOpenAiApiKey:oldKey}),sessionStorage=storage();
 const ctx=vm.createContext({ANBIETER:{openai:{keyStorage:'sdOpenAiApiKey'}},anbieter:()=> 'openai',
  speicherLesen:(s,k)=>s.getItem(k),$:(id)=>id==='apiKey'?apiKey:keyStatus,localStorage,sessionStorage,t:k=>k,aktualisiereKeyHinweis(){}});
 vm.runInContext(text.slice(from,to),ctx);
 assert.equal(ctx.aktuellerKey(),'');
 assert.equal(localStorage.getItem('sdOpenAiApiKey'),oldKey);
 apiKey.value=isolatedKey;ctx.speichereKey();ctx.ladeKeyFeld();
 assert.equal(apiKey.value,'');assert.equal(ctx.aktuellerKey(),isolatedKey);
 assert.equal(localStorage.getItem('sdOpenAiApiKey'),null);
 ctx.speichereKey(true);assert.equal(ctx.aktuellerKey(),'');
});
test('all legacy inline scripts still parse and no longer read persistent provider keys',()=>{
 for(const path of ['Lebenslauf_app.html','schreibstudio/index.html','assistent/index.html']){
  const text=src(path);
  for(const [,attrs,script] of text.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)){
   if(!/\bsrc\s*=|type\s*=\s*["'](?:module|application\/ld\+json)/i.test(attrs))new vm.Script(script,{filename:path});
  }
 }
 const text=src('deutsch/lern-api.js');
 assert.doesNotMatch(text,/localStorage\.getItem\([^\n]*(?:biGeminiApiKey|sdOpenAiApiKey|sdClaudeApiKey)/);
});
test('document snapshots and imports exclude auth and key fields in both studios',()=>{
 for (const file of ['Lebenslauf_app.html','schreibstudio/index.html']){
  const text=src(file), from=text.indexOf('        const DOKUMENTFELDER'),to=text.indexOf('        function speichereDaten',from);
  assert.ok(from>=0&&to>from);
  const fields={vorname:{value:'Testname',type:'text'},sdAuthPassword:{value:'dummy_pass',type:'password'},
     'gemini-api-key':{value:'dummy_key',type:'password'}};
  const ctx=vm.createContext({document:{getElementById:id=>fields[id]??null}});
  vm.runInContext(text.slice(from,to),ctx);
  const normalized=JSON.parse(JSON.stringify(ctx.dokumentfelderLesen()));
  assert.deepEqual(normalized,{vorname:'Testname'});
  ctx.dokumentfelderSetzen({vorname:'Neuer Testname',sdAuthPassword:'never', 'gemini-api-key':'never'});
  assert.equal(fields.vorname.value,'Neuer Testname');
  assert.equal(fields.sdAuthPassword.value,'dummy_pass');
  assert.equal(fields['gemini-api-key'].value,'dummy_key');
 }
});
