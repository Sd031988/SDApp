/* Local, atomic Academy agent progress; no network or private exports. */
(function(root){
"use strict";
const D=root.SDPersonalData||(typeof module!=="undefined"?require("./data.js"):null);
if(!D)return;
// A single atomic snapshot, guarded across updated tabs. Legacy tabs may only
// write v1; after an explicit replacement, omitted IDs are blocked from legacy re-import.
const storageKey=D.storageKey,agentKey=storageKey+".agenten.v2",agentIds=D.academyLessonIds["ki-agenten"];
const sanitizeState=D.sanitizeState;
function uniqueAllowed(v,valid,max){return Array.isArray(v)?Array.from(new Set(v.filter(x=>typeof x==="string"&&valid.includes(x)))).slice(0,max):[]}
function agentAusLegacy(raw){if(!raw)return [];try{return sanitizeState(JSON.parse(raw)).completedLessons.filter(id=>agentIds.includes(id))}catch(e){return []}}
function validBelege(ids,raw){
 const result={};for(const id of ids){const b=raw?.[id];if(b&&Number.isInteger(b.tag)&&b.tag>=0&&b.tag<=1000000&&[50,100].includes(b.xp))result[id]={tag:b.tag,xp:b.xp}}
 return result;
}
function agentSnapshot(storage){
 const raw=storage.getItem(agentKey);if(raw===null)return null;
 const v=JSON.parse(raw);
 if(!v||typeof v.epoch!=="string"||!Array.isArray(v.ids)||!Array.isArray(v.blockiert))throw Error("Ungültiger Agenten-Fortschritt");
 if(v.ersatz!=null&&(typeof v.ersatz!=="object"||Array.isArray(v.ersatz)||!["completedLessons","completedSteps","favorites","recent"].every(k=>Array.isArray(v.ersatz[k]))||typeof v.ersatz.nickname!=="string"||typeof v.ersatz.updatedAt!=="string"))throw Error("Ungültiger persönlicher Lernstand");
 const ids=uniqueAllowed(v.ids,agentIds,agentIds.length),belege=validBelege(ids,v.belege);
 return {epoch:v.epoch,ids,blockiert:uniqueAllowed(v.blockiert,agentIds,agentIds.length),belege,ersatz:v.ersatz?sanitizeState(v.ersatz):null,loeschEpoch:typeof v.loeschEpoch==="string"?v.loeschEpoch:""};
}
function agentAnwenden(stand,aufnahme){return [...stand.filter(id=>!agentIds.includes(id)),...aufnahme.ids]}
function agentLegacy(storage,snapshot){
 // An explicit replacement is authoritative even if a legacy mirror write failed.
 if(snapshot?.ersatz)return sanitizeState(snapshot.ersatz);
 const raw=storage.getItem(storageKey);let v=null;try{v=JSON.parse(raw||"null")}catch(e){}
 return sanitizeState(v);
}
function agentLesenState(storage){
 const snapshot=agentSnapshot(storage);
 const state=agentLegacy(storage,snapshot);
 if(snapshot)state.completedLessons=agentAnwenden(state.completedLessons,snapshot);
 return state;
}
function agentAktuell(storage){
 const snapshot=agentSnapshot(storage),legacy=agentLegacy(storage,snapshot).completedLessons.filter(id=>agentIds.includes(id));
 if(!snapshot)return {epoch:"",ids:legacy,blockiert:[],belege:{},ersatz:null,loeschEpoch:""};
 return {...snapshot,ids:agentIds.filter(id=>snapshot.ids.includes(id)||(legacy.includes(id)&&!snapshot.blockiert.includes(id)))};
}
function zustandAenderungen(aktuell,vorher,danach){
 const a=sanitizeState(aktuell),v=sanitizeState(vorher),n=sanitizeState(danach);
 for(const key of ["completedSteps","favorites"]){
  const hinzu=n[key].filter(x=>!v[key].includes(x)),weg=v[key].filter(x=>!n[key].includes(x));
  a[key]=[...hinzu,...a[key].filter(x=>!weg.includes(x)&&!hinzu.includes(x))];
 }
 a.completedLessons=[...new Set([...a.completedLessons,...n.completedLessons.filter(id=>!v.completedLessons.includes(id)&&!agentIds.includes(id))])];
 if(n.nickname!==v.nickname)a.nickname=n.nickname;
 if(n.recent.join("|")!==v.recent.join("|"))a.recent=[...new Set([...n.recent,...a.recent])].slice(0,8);
 a.updatedAt=n.updatedAt;
 return sanitizeState(a);
}
async function agentAktion(storage,locks,aktion="lesen",options={}){
 if(!locks||typeof locks.request!=="function")throw Error("Tabübergreifendes Speichern nicht verfügbar");
 return locks.request(agentKey,()=>{
  let neu;
  if(aktion==="browser-clear"){
   // Preserve only an explicit newer import/reset, never a v1-derived migration.
   let vorhandenerStand;try{vorhandenerStand=agentSnapshot(storage)}catch(e){}
   if(vorhandenerStand?.ersatz)return agentAktuell(storage);
  }
  if(aktion==="ersetzen"||aktion==="browser-clear"){
   // Explicit reset/import must also recover from a corrupted prior snapshot.
   const ersatz=sanitizeState(aktion==="browser-clear"?D.initial():options.state||{completedLessons:options.ids});
   const ids=ersatz.completedLessons.filter(id=>agentIds.includes(id));
   const epoch=String(Date.now())+"-"+Math.random();let loeschEpoch="";try{loeschEpoch=agentSnapshot(storage)?.loeschEpoch||""}catch(e){}
   neu={epoch,ids,blockiert:agentIds.filter(id=>!ids.includes(id)),belege:validBelege(ids,options.belege),ersatz,loeschEpoch:options.reset||aktion==="browser-clear"?epoch:loeschEpoch};
  }else{
   const alte=agentSnapshot(storage),aktuell=agentAktuell(storage);
   neu={...aktuell,epoch:aktuell.epoch||String(Date.now())+"-"+Math.random()};
   if(aktion==="fertig"){
    if(!alte||options.epoch!==alte.epoch||!agentIds.includes(options.id)||options.gueltig?.()===false)throw Error("Lernfortschritt verändert; bitte erneut prüfen");
    if(!neu.ids.includes(options.id)&&Number.isInteger(options.tag)&&options.tag>=0&&options.tag<=1000000&&[50,100].includes(options.xp)){
     neu.belege={...neu.belege,[options.id]:{tag:options.tag,xp:options.xp}};
    }
    neu.ids=agentIds.filter(id=>neu.ids.includes(id)||id===options.id);
   }else if(aktion==="speichern"){
    if(!alte||options.epoch!==alte.epoch)throw Error("Lernstand wurde ersetzt");
    const merged=zustandAenderungen(agentLegacy(storage,alte),options.vorher,options.state);
    if(alte.ersatz)neu.ersatz=merged;
    else{
     // During legacy coexistence the profile remains v1. Merge field deltas,
     // not a stale full profile, under the same mutex. Only one write here.
     merged.completedLessons=agentAnwenden(merged.completedLessons,neu);
     storage.setItem(storageKey,JSON.stringify(merged));return neu;
    }
   }else if(aktion==="lesen"){
    if(!neu.ersatz)neu.ids=agentIds.filter(id=>neu.ids.includes(id)||((options.legacy||[]).includes(id)&&!neu.blockiert.includes(id)));
   }else throw Error("Unbekannte Aktion");
  }
  const wert=JSON.stringify(neu);
  if(storage.getItem(agentKey)!==wert)storage.setItem(agentKey,wert); // single atomic authoritative write
  return neu;
 });
}
// One coordination backend on every updated tab, including browsers without Web Locks.
// The readwrite transaction is a mutex only; the actual snapshot stays atomic in localStorage.
function agentKoordination(indexedDB){
 return {request(_name,fn){return new Promise((resolve,reject)=>{
  if(!indexedDB){reject(Error("Tabübergreifendes Speichern nicht verfügbar"));return}
  const req=indexedDB.open("sdhub-academy-coordination",1);
  req.onupgradeneeded=()=>{req.result.createObjectStore("mutex")};
  let abgebrochen=false;req.onerror=()=>reject(req.error);req.onblocked=()=>{abgebrochen=true;reject(Error("Tabübergreifender Speicher blockiert"))};
  req.onsuccess=()=>{
   const db=req.result;if(abgebrochen){db.close();return}let tx,wert,fehler,ausgefuehrt=false;
   try{tx=db.transaction("mutex","readwrite");const r=tx.objectStore("mutex").get("agent");
    r.onsuccess=()=>{try{wert=fn();ausgefuehrt=true}catch(e){fehler=e;tx.abort()}};
    tx.oncomplete=()=>{db.close();resolve(wert)};
    tx.onabort=()=>{db.close();if(ausgefuehrt)resolve(wert);else reject(fehler||tx.error||Error("Speichertransaktion abgebrochen"))};
   }catch(e){db.close();reject(e)}
  };
 })}};
}
// Do not use independent fallback locks: a tab with inaccessible IndexedDB
// cannot prove that other tabs are not using its transaction mutex. Fail closed.
// Explicit reset, including when no dashboard tab is open. The old key alone
// is only a legacy mirror and removing it must not erase the new snapshot.
async function agentReset(storage,locks){
 const result=await agentAktion(storage,locks,"ersetzen",{state:D.initial(),reset:true});
 storage.removeItem(storageKey);return result;
}
// Read the current completion IDs and receipts together under the same mutex.
function agentSicherungLesen(storage,optionen={}){
 const stand=agentAktuell(storage);let state=agentLegacy(storage,stand);
 if(optionen.ungespeichert){
  if(optionen.epoch!==stand.epoch)throw Error("Lernstand wurde ersetzt");
  state=zustandAenderungen(state,optionen.vorher,optionen.state);
 }
 state.completedLessons=agentAnwenden(state.completedLessons,stand);
 return {...state,version:1,agentenBelege:stand.belege};
}
async function agentSicherung(storage,locks,optionen={}){
 return locks.request(agentKey,()=>agentSicherungLesen(storage,optionen));
}
const api={agentSicherungLesen,agentSicherung,agentReset,agentKey,agentSnapshot,agentAusLegacy,agentAnwenden,agentAktuell,agentAktion,agentLesenState,agentKoordination};
root.SDAgentSpeicher=api;
if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof window!=="undefined"?window:globalThis);
