'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const src = fs.readFileSync(path.join(__dirname,'..','sd-ki.js'),'utf8');
function setup() {
  const part = src.slice(src.indexOf('  const lotse ='),src.indexOf('  // Tatsaechlich benutztes Modell'));
  return new Function('sprache',part+'\nreturn {lotse,engineAbsichern,lokalerFehlertyp,engineVerwerfen,lokalerFehler};')(()=> 'de');
}
function engine(create) {
  return {chat:{completions:{create}},unload:async()=>{}};
}
test('disposed completion clears the engine and terminates its worker',async()=>{
  const api=setup();let terminated=0;
  const e=engine(async()=>{throw new Error('Object has already been disposed')});
  api.lotse.engine=e;api.lotse.modellId='id';api.lotse.worker={terminate:()=>terminated++};
  assert.equal(api.engineAbsichern(e),e);
  await assert.rejects(e.chat.completions.create({}),{name:'ModelNotLoadedError'});
  assert.equal(api.lotse.engine,null);assert.equal(api.lotse.modellId,null);assert.equal(terminated,1);
});
test('GPU device loss stops local loading, not a model retry',async()=>{
  const api=setup();
  const e=engine(async()=>{throw new Error("Failed to execute requestDevice: D3D12 create command queue failed with DXGI_ERROR_DEVICE_REMOVED (0x887A0005)")});
  api.lotse.engine=e;api.lotse.gpu={ok:true};api.engineAbsichern(e);
  await assert.rejects(e.chat.completions.create({}),{name:'SDLotseGPUError'});
  assert.equal(api.lotse.gpu.ok,false);assert.equal(api.lotse.engine,null);
  assert.match(api.lotse.gpu.grund,/Kein automatischer Wechsel zur Cloud/);
});
test('stream failure after a partial answer invalidates the engine',async()=>{
  const api=setup(), e=engine(async()=> (async function*(){yield 'partial';throw new Error('Object has already been disposed')})());
  api.lotse.engine=e;api.engineAbsichern(e);
  const stream=await e.chat.completions.create({});const i=stream[Symbol.asyncIterator]();
  assert.equal((await i.next()).value,'partial');
  await assert.rejects(i.next(),{name:'ModelNotLoadedError'});
  assert.equal(api.lotse.engine,null);
});
test('successful nonstream and stream responses remain unchanged',async()=>{
  const api=setup(),result={choices:[{message:{content:'ok'}}]};
  const e=engine(async req=>req.stream?(async function*(){yield 'a';yield 'b'})():result);
  api.lotse.engine=e;api.engineAbsichern(e);
  const f=e.chat.completions.create;api.engineAbsichern(e);
  assert.equal(e.chat.completions.create,f);assert.equal(await f({}),result);
  const out=[];for await(const x of await f({stream:true}))out.push(x);
  assert.deepEqual(out,['a','b']);
});
test('an unrelated exception leaves the current model intact',async()=>{
  const api=setup(),error=new Error('invalid request'),e=engine(async()=>{throw error});
  api.lotse.engine=e;api.engineAbsichern(e);
  await assert.rejects(e.chat.completions.create({}),x=>x===error);
  assert.equal(api.lotse.engine,e);
});
test('late error from old engine cannot invalidate replacement GPU',async()=>{
  const api=setup(),e=engine(async()=>{throw new Error('GPU device lost')}),next=engine(async()=>({}));
  api.lotse.engine=next;api.lotse.gpu={ok:true};api.engineAbsichern(e);
  await assert.rejects(e.chat.completions.create({}),{name:'SDLotseGPUError'});
  assert.equal(api.lotse.engine,next);assert.equal(api.lotse.gpu.ok,true);
});
// Execute the real loader with fake dependencies, rather than matching strings.
function loader({workerError, holdCache, cleanup} = {}) {
  const part = src.slice(src.indexOf('  const lotse ='),src.indexOf('  const LOTSE_SYSTEM'));
  const calls = {worker:0, fallback:0, terminated:0};
  const fake = engine(async()=>({ok:true}));
  const lib = {
    hasModelInCache: async()=> holdCache ? holdCache() : true,
    CreateWebWorkerMLCEngine: async()=>{calls.worker++;if(workerError)throw workerError;return fake;},
    CreateMLCEngine: async()=>{calls.fallback++;return fake;}
  };
  const LM={variante:()=> 'small',gewaehlteEinstellung:()=> 'auto',modellId:()=> 'id',alleIds:()=>['id'],keyVonId:id=>id==='id'?'small':null,erlaubt:()=>true,startBeginnt(){},startFertig(){}};
  const window={SDLotseModelle:LM};
  const navigator={gpu:{requestAdapter:async()=>({features:{has:()=>true}})},storage:{persist:async()=>true}};
  const document={createElement:()=>({querySelector:()=>({style:{}}),remove(){}}),body:{appendChild(){}}};
  class Worker{terminate(){calls.terminated++;}}
  const api = new Function('sprache','window','navigator','document','Worker','modelleBereit','WORKER_URL','stylesEinfuegen','esc','tx',part+'\nreturn {lotse,bereitmachen,lokalerFehler,engineVerwerfen,engineAbsichern,aufLokaleInvalidierung,verworfeneEngines};')(()=> 'de',window,navigator,document,Worker,Promise.resolve(),'fake-worker',()=>{},x=>x,x=>x);
  api.lotse.lib=lib;
  if(cleanup)api.lotse.bereinigung=cleanup;
  return {api,calls,fake};
}
test('real loader stops GPU fallback and terminates failed worker',async()=>{
  const {api,calls}=loader({workerError:new Error('DXGI_ERROR_DEVICE_REMOVED')});
  await assert.rejects(api.bereitmachen(),{name:'SDLotseGPUError'});
  assert.equal(calls.worker,1);assert.equal(calls.fallback,0);assert.equal(calls.terminated,1);
  await assert.rejects(api.bereitmachen(),{name:'SDLotseGPUError'});
  assert.equal(calls.worker,1);
});
test('real loader uses fallback only for non-GPU worker errors',async()=>{
  const {api,calls,fake}=loader({workerError:new Error('worker unsupported')});
  assert.equal(await api.bereitmachen(),fake);
  assert.equal(calls.worker,1);assert.equal(calls.fallback,1);assert.equal(calls.terminated,1);
});
test('real loader shares concurrent setup',async()=>{
  const {api,calls,fake}=loader();
  assert.deepEqual(await Promise.all([api.bereitmachen(),api.bereitmachen()]),[fake,fake]);
  assert.equal(calls.worker,1);
});
test('GPU loss while checking cache blocks pending initialization',async()=>{
  let finish, entered;
  const gate = new Promise(r=>{finish=r;});
  const ready = new Promise(r=>{entered=r;});
  const {api,calls}=loader({holdCache:()=>{entered();return gate;}});
  const pending=api.bereitmachen();await ready;
  api.lokalerFehler(new Error('GPU device lost'),null);
  finish(true);
  await assert.rejects(pending,{name:'SDLotseGPUError'});
  assert.equal(calls.worker,0);assert.equal(calls.fallback,0);
});
test('replacement waits for cleanup and late GPU loss prevents it',async()=>{
  let release;
  const {api,calls}=loader({cleanup:new Promise(r=>{release=r;})});
  const old=engine(async()=>({}));
  const pending=api.bereitmachen();
  api.lokalerFehler(new Error('GPU device lost'),old);
  release();
  await assert.rejects(pending,{name:'SDLotseGPUError'});
  assert.equal(calls.worker,0);
});
test('owner gets invalidation before worker shutdown; rejected engine never runs again',async()=>{
  const {api}=loader();const old=await api.bereitmachen();let invalidated;
  api.aufLokaleInvalidierung(e=>{invalidated=e;});
  await api.engineVerwerfen(old);
  assert.equal(invalidated,old);assert.equal(api.verworfeneEngines.has(old),true);
  await assert.rejects(old.chat.completions.create({}),{name:'ModelNotLoadedError'});
});
test('shared generation rejects overlap and releases stream ownership',async()=>{
  const api=setup();const e=engine(async()=> (async function*(){yield 'a';yield 'b';})());
  api.lotse.engine=e;api.engineAbsichern(e);
  const a=await e.chat.completions.create({});const i=a[Symbol.asyncIterator]();
  assert.equal((await i.next()).value,'a');
  await assert.rejects(e.chat.completions.create({}),/bereits/);
  assert.equal(api.lotse.aktuellerStream,e);
  await i.return();assert.equal(api.lotse.aktuellerStream,null);
  const out=[];for await(const x of await e.chat.completions.create({}))out.push(x);
  assert.deepEqual(out,['a','b']);
});

test('cancel before first token releases the generation lock',async()=>{
  const api=setup(), e=engine(async()=> (async function*(){yield 'a';})());
  api.lotse.engine=e;api.engineAbsichern(e);
  const a=await e.chat.completions.create({});
  await a.return();
  assert.equal(api.lotse.aktuellerStream,null);
  const out=[];for await(const x of await e.chat.completions.create({}))out.push(x);
  assert.deepEqual(out,['a']);
});
