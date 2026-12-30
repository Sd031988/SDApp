"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),path=require("path");
const mem={};global.localStorage={getItem:k=>mem[k]??null,setItem:(k,v)=>{mem[k]=String(v)}};
global.window=globalThis;require(path.join(__dirname,"..","mein-sd-hub","akademie-lernen.js"));
const L=window.SDAkLernen,T=L._test,heute=T.tag();
const lek={id:"ps-1",quiz:[{frage:"a",antworten:["x","y"],richtig:0},{frage:"b",antworten:["x","y"],richtig:1}]};
test("Lektion geschafft: Fragen kommen morgen, XP nur beim ersten Mal",()=>{T.setzen({});
 assert.deepEqual(L.geschafft("python-start",lek),{neu:true,xp:100});
 assert.equal(L.anzahlFaellig(),0);assert.equal(L.naechste(),heute+1);assert.equal(L.heuteXp(),100);
 assert.deepEqual(L.geschafft("python-start",lek),{neu:false,xp:0});assert.equal(L.stufe("ps-1",true),1);assert.equal(L.stufe("ps-1",false),0)});
test("Abstände wachsen 1 → 3 → 7 → 21 Tage, falsch setzt zurück; Stufen sicher und gemeistert",()=>{
 const r=T.roh();for(const c of Object.values(r.k))c.d=heute;
 assert.equal(L.antwort("ps-1:0",true),10);assert.equal(r.k["ps-1:0"].d,heute+3);
 r.k["ps-1:0"].d=heute;L.antwort("ps-1:0",true);assert.equal(r.k["ps-1:0"].d,heute+7);
 L.antwort("ps-1:1",true);r.k["ps-1:1"].d=heute;L.antwort("ps-1:1",true);assert.equal(L.stufe("ps-1",true),2);
 r.k["ps-1:0"].d=heute;L.antwort("ps-1:0",true);assert.equal(r.k["ps-1:0"].d,heute+21);
 r.k["ps-1:1"].d=heute;L.antwort("ps-1:1",true);assert.equal(L.stufe("ps-1",true),3);
 r.k["ps-1:1"].d=heute;assert.equal(L.antwort("ps-1:1",false),0);assert.equal(r.k["ps-1:1"].b,0);assert.equal(r.k["ps-1:1"].d,heute+1);assert.equal(L.stufe("ps-1",true),1)});
test("Auswahl mischt höchstens fünf fällige Fragen",()=>{const k={};for(let i=0;i<9;i++)k["l"+i+":0"]={k:"code",b:0,d:heute};T.setzen({k});const w=L.auswahl(5);assert.equal(w.length,5);assert.equal(new Set(w.map(x=>x.lektion)).size,5)});
test("Lernserie: heute zählt noch nicht als verpasst, ein Schutztag pro Woche",()=>{
 const t={};t[heute-1]=10;t[heute-2]=10;T.setzen({t});assert.deepEqual(L.serie(),{tage:2,heute:false,schutz:false});
 t[heute]=10;delete t[heute-1];t[heute-3]=10;T.setzen({t});const s=L.serie();assert.equal(s.tage,3);assert.equal(s.schutz,true);
 const u={};u[heute]=10;u[heute-3]=10;T.setzen({t:u});assert.equal(L.serie().tage,1)});
test("Lösung angesehen: nur halbe XP; alte Lektionen werden nachgetragen; kaputte Daten werden verworfen",()=>{
 T.setzen({});L.hilfe("ps-2",3);assert.equal(L.geschafft("python-start",{id:"ps-2",quiz:[]}).xp,50);
 T.setzen({});L.abgleichen(["ps-1"],()=>"python-start");assert.equal(L.wartet("python-start"),true);
 L.ausklappen("python-start",[lek]);assert.equal(L.anzahlFaellig(),2);assert.equal(L.wartet("python-start"),false);
 T.setzen({k:{"<x>:1":{k:"a",b:1,d:1},"ok:1":{k:"python-start",b:99,d:1}},t:{"abc":5},z:{kurs:"<b>",lektion:"x"}});assert.deepEqual(T.roh().k,{});assert.equal(T.roh().z,null)});
test("Zusätzliche Wiederholungsfragen: gültig, zu echten Lektionen, je zwei pro Akademie-Lektion",()=>{
 const fs=require("fs"),hub=path.join(__dirname,"..","mein-sd-hub");
 for(const f of fs.readdirSync(path.join(hub,"kurse")))require(path.join(hub,"kurse",f));
 require(path.join(hub,"akademie-wiederholung.js"));const W=window.SDAkWiederholung,K=window.SDAkademieKurse;
 const ids=new Map();for(const [k,ls] of Object.entries(K))for(const l of ls)ids.set(l.id,k);
 for(const [id,fs2] of Object.entries(W)){assert.ok(ids.has(id),"unbekannte Lektion "+id);
  for(const q of fs2){assert.ok(q.frage.length>8&&q.erklaerung.length>8,id);assert.equal(q.antworten.length,3,id);assert.equal(new Set(q.antworten).size,3,id+" doppelte Antwort");
   assert.ok(Number.isInteger(q.richtig)&&q.richtig>=0&&q.richtig<3,id);assert.equal((q.frage.match(/`/g)||[]).length%2,0,id+" Backticks")}}
 for(const [id,k] of ids)if(!/^(german|deutsch-)/.test(k))assert.equal((W[id]||[]).length,2,"zwei Zusatzfragen fehlen bei "+id);
 // geschafft legt auch Zusatzkarten an
 T.setzen({});L.geschafft("python-start",{id:"ps-1",quiz:[{},{}]});const keys=Object.keys(T.roh().k).sort();
 assert.deepEqual(keys,["ps-1:0","ps-1:1","ps-1:w0","ps-1:w1"]);
 T.setzen({l:{"ps-2":{h:0,g:1}}});L.abgleichen(["ps-2"],()=>"python-start");assert.ok(T.roh().k["ps-2:w1"],"Zusatzkarten für alte Lektion");
});
test("Entfernte Kurse: ihre Fragen sind nicht mehr fällig, andere bleiben",()=>{
 T.setzen({k:{"c-1:0":{k:"career",b:1,d:heute},"g-1:0":{k:"german",b:1,d:heute}},p:{"c-2":"career","g-2":"german"}});
 assert.equal(L.anzahlFaellig(),2);assert.equal(L.bereinigen(["german","code"]),true);
 assert.deepEqual(Object.keys(T.roh().k),["g-1:0"]);assert.deepEqual(T.roh().p,{"g-2":"german"});assert.equal(L.anzahlFaellig(),1);
 assert.equal(L.bereinigen(["german","code"]),false)});
test("Agenten-XP ist aus mehreren atomaren Belegen wiederherstellbar und wird nicht doppelt gezählt",()=>{
 T.setzen({});
 const belege={"agent-1":{tag:heute,xp:100},"agent-2":{tag:heute,xp:50}};
 L.agentBelege(belege);assert.equal(L.heuteXp(),150);assert.equal(L.serie().heute,true);
 L.agentBelege(belege);assert.equal(L.heuteXp(),150);
 L.abgleichen(["agent-1","agent-2"],()=>"ki-agenten");assert.equal(L.wartet("ki-agenten"),true);
 L.ausklappen("ki-agenten",["agent-1","agent-2"].map(id=>({id,quiz:[{},{},{}]})));
 assert.equal(T.roh().k["agent-1:0"].d,heute+1);assert.equal(T.roh().k["agent-2:2"].d,heute+1);
 // interrupted or stale learning data: cards can be repaired from the receipt, XP remains unchanged
 T.setzen({l:{"agent-1":{h:0,g:1}}});L.agentBelege(belege);L.abgleichen(["agent-1","agent-2"],()=>"ki-agenten");
 assert.equal(L.wartet("ki-agenten"),true);assert.equal(L.heuteXp(),150);
 L.agentBelege({},"new-reset",[]);assert.equal(L.heuteXp(),0);assert.deepEqual(T.roh().k,{});
});
