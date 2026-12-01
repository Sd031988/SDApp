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
test('loader checks GPU error before creating a second device',()=>{
  const index=src.indexOf("if (lokalerFehlertyp(workerFehler) === 'gpu') throw workerFehler;");
  assert.ok(index>=0);assert.ok(src.indexOf('engine = await lib.CreateMLCEngine',index)>index);
});
