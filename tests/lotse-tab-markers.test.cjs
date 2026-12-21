'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const src = fs.readFileSync(path.join(__dirname,'..','sd-lotse-modelle.js'),'utf8');
function storage(initial={}) {
  const values=new Map(Object.entries(initial));
  return {getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,String(v)),removeItem:k=>values.delete(k)};
}
function tab(localStorage,sessionStorage,nav='navigate') {
  const window={addEventListener(){}};
  const document={addEventListener(){},visibilityState:'visible'};
  const navigator={userAgent:'Windows',deviceMemory:8};
  const performance={getEntriesByType:()=>[{type:nav}]};
  return new Function('window','document','navigator','localStorage','sessionStorage','performance',src+'\nreturn window.SDLotseModelle;')(window,document,navigator,localStorage,sessionStorage,performance);
}
test('starting in a second tab cannot blacklist a healthy in-progress model',()=>{
  const local=storage(),aSession=storage(),bSession=storage();
  const a=tab(local,aSession),id=a.KATALOG.qwen3.f16;
  a.startBeginnt(id);
  const b=tab(local,bSession);
  assert.deepEqual(b.zuGrossListe(),[]);
  assert.equal(aSession.getItem('sdLotseStartLaeuftTabV2'),id);
  a.startFertig(id,true);
  assert.ok(b.okListe().includes(id));
});
test('a newly duplicated tab discards inherited in-progress marker',()=>{
  const local=storage(),a=tab(local,storage());
  const cloned=storage({sdLotseStartLaeuftTabV2:a.KATALOG.qwen3.f16});
  const b=tab(local,cloned);
  assert.deepEqual(b.zuGrossListe(),[]);
  assert.equal(cloned.getItem('sdLotseStartLaeuftTabV2'),null);
});
test('unfinished marker on an actual same-tab reload remains crash protection',()=>{
  const local=storage(),session=storage(),a=tab(local,session);
  a.startBeginnt(a.KATALOG.qwen3.f16);
  const b=tab(local,session,'reload');
  assert.ok(b.zuGrossListe().includes('qwen3'));
  assert.equal(session.getItem('sdLotseStartLaeuftTabV2'),null);
});
test('legacy origin-wide marker is ignored',()=>{
  const local=storage({sdLotseStartLaeuft:'Qwen3-1.7B-q4f16_1-MLC'});
  const a=tab(local,storage(),'reload');
  assert.deepEqual(a.zuGrossListe(),[]);
});
