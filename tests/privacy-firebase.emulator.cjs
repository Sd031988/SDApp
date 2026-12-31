'use strict';
// Run separately against Firebase emulators; never connects to a real project.
const { readFileSync }=require('node:fs');
const { join }=require('node:path');
const assert=require('node:assert/strict');
const { initializeTestEnvironment, assertFails, assertSucceeds }=require('@firebase/rules-unit-testing');
const { doc, getDoc, setDoc }=require('firebase/firestore');
const { ref, getMetadata, uploadBytes }=require('firebase/storage');
const root=join(__dirname,'..');
function localhost(variable) {
 if(!/^127\.0\.0\.1:[0-9]{2,5}$/.test(process.env[variable]||'')) throw new Error('Loopback emulator required: '+variable);
}
(async()=>{
 localhost('FIRESTORE_EMULATOR_HOST'); localhost('FIREBASE_STORAGE_EMULATOR_HOST');
 const env=await initializeTestEnvironment({
  projectId:'demo-sdhub-audit',
  firestore:{rules:readFileSync(join(root,'firebase/firestore.rules'),'utf8')},
  storage:{rules:readFileSync(join(root,'firebase/storage.rules'),'utf8')}
 });
 try {
  const a=env.authenticatedContext('test-a'), b=env.authenticatedContext('test-b'), guest=env.unauthenticatedContext();
  const path='users/test-a/bereiche/sdHaushalt';
  await assertSucceeds(setDoc(doc(a.firestore(),path),{json:'Testdaten',ts:1}));
  assert.equal((await assertSucceeds(getDoc(doc(a.firestore(),path)))).data().json,'Testdaten');
  await assertFails(getDoc(doc(b.firestore(),path)));
  await assertFails(setDoc(doc(b.firestore(),path),{json:'Andere Testdaten',ts:2}));
  await assertFails(getDoc(doc(guest.firestore(),path)));
  await assertFails(setDoc(doc(a.firestore(),'feedbackPrivate/test'),{state:'Testdaten'}));
  const filename='users/test-a/backup-test.json';
  await assertSucceeds(uploadBytes(ref(a.storage(),filename),new Uint8Array([123,125]),{contentType:'application/json'}));
  await assertSucceeds(getMetadata(ref(a.storage(),filename)));
  await assertFails(getMetadata(ref(b.storage(),filename)));
  await assertFails(uploadBytes(ref(b.storage(),filename),new Uint8Array([123,125]),{contentType:'application/json'}));
  await assertFails(uploadBytes(ref(a.storage(),'users/test-a/text-test.txt'),new Uint8Array([65]),{contentType:'text/plain'}));
  await assertFails(uploadBytes(ref(a.storage(),filename),new Uint8Array(10*1024*1024),{contentType:'application/json'}));
  console.log('12 Zugriffs- und Typ-/Größenprüfungen in Firestore und Storage bestanden.');
 } finally { await env.cleanup(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
