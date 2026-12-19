const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const src = fs.readFileSync(require('node:path').join(__dirname, '../sd-auth.js'), 'utf8');
function setup({ driveEmail='same@example.test', onResponse, expires=300 }={}) {
  const calls = [];
  const ctx = vm.createContext({
    AbortController, Date, DRIVE_SCOPE: 'drive.file-fixture', GOOGLE_CLIENT_ID:'test',
    auth:{ currentUser:{ uid:'uid-a',email:'same@example.test' } },
    GoogleAuthProvider:class {},
    signInWithPopup(...args) { calls.push(['login',args.length]);return {user:ctx.auth.currentUser}; },
    loadGis:async()=>{},
    window:{google:{accounts:{oauth2:{initTokenClient(config) {
      calls.push(['scope',config.scope, config.include_granted_scopes]);
      return {requestAccessToken() {onResponse?.(ctx);config.callback({access_token:'test-only',expires_in:expires});}};
    }}}}},
    fetch:async(url, options) => {
      calls.push(['fetch',url, options.signal]);
      return {ok:true,json:async()=>({user:{emailAddress:driveEmail}})};
    },
  });
  vm.runInContext(src.slice(src.indexOf('let driveConnection'), src.indexOf('async function findOrCreateAppFolder')) + '\nthis.api={connectDrive,signInWithGoogle,clearDrive,checkDrive,driveFetch,status:()=>driveConnection};',ctx);
  return {ctx,calls,api:ctx.api};
}
test('ordinary Google sign-in does not initialize Drive', async()=> {
  const {api,calls}=setup();
  await api.signInWithGoogle();
  assert.deepEqual(calls,[['login',2]]);
});
test('Drive opt-in requests only drive.file and verifies provider account first', async()=> {
  const {api,calls}=setup();
  assert.throws(()=>api.checkDrive(api.status()),/verbinden/);
  await api.connectDrive();
  assert.deepEqual(calls[0],['scope','drive.file-fixture',false]);
  assert.match(calls[1][1],/\/about\?/);
  const old=api.status();
  api.clearDrive();
  assert.equal(old.controller.signal.aborted,true);
  await assert.rejects(api.driveFetch(old,'https://example.test/fixture'),/verbinden/);
  assert.equal(calls.length,2);
});
test('different Drive identity is not enabled', async()=> {
  const {api,calls}=setup({driveEmail:'other@example.test'});
  await assert.rejects(api.connectDrive(),/dasselbe Google-Konto/);
  assert.equal(api.status(),null);
  assert.equal(calls.length,2);
});
test('a stale authorization after account switch cannot access files', async()=> {
  const {api,calls}=setup({onResponse(ctx){ctx.auth.currentUser={uid:'uid-b',email:'b@example.test'};}});
  await assert.rejects(api.connectDrive(),/gewechselt/);
  assert.equal(api.status(),null);
  assert.equal(calls.length,1);
});
test('expired authorization will not silently renew or route to Drive', async()=> {
  const {api,calls}=setup({expires:20});
  await api.connectDrive();
  await assert.rejects(api.driveFetch(api.status(),'https://example.test/fixture'),/verbinden/);
  assert.equal(calls.length,2);
});
test('a started cloud operation uses the same session and ends after sign-out even with same UID', async()=>{
 const a=src.indexOf('  beginCloudOperation()'),b=src.indexOf('  async signUp',a);
 let finish;
 const pending=new Promise(resolve=>{finish=resolve;});
 const ctx=vm.createContext({currentUser:{uid:'A'},auth:{currentUser:{uid:'A'}},authGeneration:1,driveConnection:null,
  checkDrive(){},calls:[],pending});
 vm.runInContext('const SD_AUTH={'+src.slice(a,b)+'saveJSON(){calls.push("save");return pending;},saveFile(){calls.push("file");}}; this.api=SD_AUTH;',ctx);
 const op=ctx.api.beginCloudOperation();
 const first=op.saveJSON('fixture',{});
 ctx.authGeneration++;
 finish();
 await assert.rejects(first,/gewechselt/);
 await assert.rejects(op.saveFile('fixture','test-only'),/gewechselt/);
 assert.deepEqual(ctx.calls,['save']);
});
test('a started operation never uses a newly selected storage backend', async()=>{
 const a=src.indexOf('  beginCloudOperation()'),b=src.indexOf('  async signUp',a);
 const ctx=vm.createContext({currentUser:{uid:'A'},auth:{currentUser:{uid:'A'}},authGeneration:1,driveConnection:null,checkDrive(){},calls:[]});
 vm.runInContext('const SD_AUTH={'+src.slice(a,b)+'loadFileAsDataUrl(){calls.push("read");}}; this.api=SD_AUTH;',ctx);
 const op=ctx.api.beginCloudOperation();
 ctx.driveConnection={};
 await assert.rejects(op.loadFileAsDataUrl('fixture'),/gewechselt/);
 assert.deepEqual(ctx.calls,[]);
});
