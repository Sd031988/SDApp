'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {isExpired,DEFAULT_RETENTION_DAYS}=require('../feedback-server/domain.cjs');
const {makeService}=require('../feedback-server/service.cjs');
const now=new Date('2026-12-01T00:00:00Z'),tage=n=>new Date(now.getTime()-n*864e5).toISOString();
test('Speicherfrist: nur nicht veröffentlichte Rückmeldungen laufen ab',()=>{
 assert.equal(DEFAULT_RETENTION_DAYS,90);
 assert.equal(isExpired({status:'pending',createdAt:tage(91)},now),true);
 assert.equal(isExpired({status:'pending',createdAt:tage(89)},now),false);
 assert.equal(isExpired({status:'pending',createdAt:'kaputt'},now),true,'unklares Datum wird nicht ewig behalten');
 assert.equal(isExpired({status:'published',createdAt:tage(400)},now),false);
});
test('purgeExpired löscht nur abgelaufene Dokumente',async()=>{
 const docs=[{id:'a',data:{status:'pending',createdAt:tage(120)}},{id:'b',data:{status:'published',createdAt:tage(120)}},{id:'c',data:{status:'pending',createdAt:tage(120),permission:'none'}}];
 const geloescht=[], filters=[];
 const byStatus={where:(...args)=>{filters.push(args);return {orderBy:(...order)=>{filters.push(order);return {limit:()=>({get:async()=>({docs:docs.filter(d=>d.data.status==='pending').map(d=>({data:()=>d.data,ref:d}))})})};}};}};
 const db={collection:()=>({where:(...args)=>{filters.push(args);return byStatus;},doc:()=>({})}),runTransaction:async fn=>fn({get:async d=>({exists:true,data:()=>d.data}),delete:d=>geloescht.push(d.id)})};
 const r=await makeService(db,{enabled:false}).purgeExpired(now);
 assert.deepEqual(r,{deleted:2});assert.deepEqual(geloescht,['a','c']);assert.deepEqual(filters,[['status','==','pending'],['createdAt','<',tage(90)],['createdAt','asc']]);
});

test('Zwischenzeitlich freigegebene Rückmeldung bleibt bei der Ablaufbereinigung erhalten', async () => {
 const ref={}; let deleted=false;
 const db={
   collection:()=>({where:()=>({where:()=>({orderBy:()=>({limit:()=>({get:async()=>({docs:[{ref,data:()=>({status:'pending',createdAt:tage(120)})}]})})})})})}),
   runTransaction:async fn=>fn({get:async()=>({exists:true,data:()=>({status:'published',createdAt:tage(120)})}),delete:()=>{deleted=true;}})
 };
 assert.deepEqual(await makeService(db,{enabled:false}).purgeExpired(now),{deleted:0});
 assert.equal(deleted,false);
});
