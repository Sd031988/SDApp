'use strict';
(()=>{
const data=window.SD_GOETHE,key='sd-hub-goethe-b1-v1';
const panel=document.querySelector('#panel'), info=document.querySelector('#info'), mode=document.querySelector('#mode'), restart=document.querySelector('#restart'), tabs=document.querySelector('#tabs');
const names=['Lesen','Hören','Schreiben','Sprechen','Auswertung'];
const scenes=data.hear.flatMap(part=>part.scenes.map(s=>({...s,limit:part.limit})));
const answers={Lesen:data.read.flatMap(b=>b.qs),'Hören':scenes.flatMap(x=>x.qs)};
const fresh=()=>({mode:'exam',answers:{},plays:{},drafts:{}});
let state=fresh(),active=0,player=null,update=()=>{},stored=true,examBusy=false;
try{const old=JSON.parse(localStorage.getItem(key));if(old&&old.answers&&old.plays)state=old;localStorage.setItem(key,JSON.stringify(state));}catch(e){stored=false}
const n=(par,tag,t,cl)=>{const a=document.createElement(tag);if(t!==undefined)a.textContent=t;if(cl)a.className=cl;par.append(a);return a;};
const btn=(par,label,f,cl)=>{const b=n(par,'button',label,cl);b.type='button';b.addEventListener('click',f);return b;};
function notice(){info.textContent=(state.mode==='exam'?'Prüfungstraining: Hörteile 2× / 1× / 1× / 2× in Reihenfolge.':'Freies Üben: beliebig oft hören und Hörtexte öffnen.')+' '+(stored?'Deine Antworten bleiben nur in diesem Browser.':'Dein Browser speichert hier nicht dauerhaft.');}
function save(){try{localStorage.setItem(key,JSON.stringify(state));}catch(e){stored=false}notice();}
function lock(on){examBusy=on;mode.disabled=on;restart.disabled=on;tabs.querySelectorAll('button').forEach(b=>b.disabled=on);update();}
function stop(){if(player){player.pause();player=null}}
function question(parent,[i,text,, ,own],shared,section='L'){
 const answerID=section+i;const fp=n(parent,'fieldset');n(fp,'legend',i+'. '+text);const row=n(fp,'div',undefined,'choices');
 const options=own||shared; options.forEach(t=>{
  const id=t.split(' · ')[0];const l=n(row,'label',undefined,'choice'),inp=n(l,'input');inp.type='radio';inp.name='q'+answerID;inp.value=id;inp.checked=state.answers[answerID]===id;
  inp.addEventListener('change',()=>{state.answers[answerID]=id;save()});n(l,'span',t);
 });
}
function passages(blocks){
 n(panel,'p','Richtzeit Lesen: 65 Minuten.','helper');
 blocks.forEach(({title,text,qs,opts})=>{
  const a=n(panel,'article');n(a,'h3',title);n(a,'p',text,'source');
  if(opts&&opts.some(x=>x.includes(' · '))){
   const list=n(a,'ul',undefined,'options');opts.forEach(o=>n(list,'li',o));
  }
  const short=opts?.map(x=>x.split(' · ')[0]);qs.forEach(q=>question(a,q,short));
 });
}
function hearing(){
 const refs=[];
 const next=()=>scenes.find(s=>(state.plays[s.src]||0)<s.limit);
 update=()=>{
  const ready=next()?.src;
  refs.forEach(({s,b})=>{
   const used=state.plays[s.src]||0;b.disabled=examBusy||s.src!==ready;
   b.textContent=used>=s.limit?'Wiedergaben aufgebraucht':`Aufnahme abspielen (${used+1}/${s.limit})`;
  });
 };
 n(panel,'p','Die kurze Online-Fassung verwendet einzelne Aufnahmen statt der regulären 40-minütigen Hörprüfung.','helper');
 data.hear.forEach(part=>{
  n(panel,'h3',part.title);n(panel,'p',part.notes,'helper');
  part.scenes.forEach(sc=>{
   const s=scenes.find(v=>v.src===sc.src);
   const a=n(panel,'article');
   n(a,'h4',state.mode==='practice'?sc.title:`Aufgaben ${sc.qs.map(q=>q[0]).length===1?sc.qs[0][0]:sc.qs[0][0]+'–'+sc.qs.at(-1)[0]}`);
   const controls=n(a,'div',undefined,'listen-controls');
   if(state.mode==='practice'){
    const audio=n(controls,'audio'); audio.src=sc.src;audio.controls=true; audio.preload='none';audio.playsInline=true;
    audio.addEventListener('play',()=>{if(player&&player!==audio)player.pause();player=audio});
    const details=n(a,'details');n(details,'summary','Hörtext lesen');sc.turns.forEach(([role,t])=>n(details,'p',(({M:'Stimme M',F:'Stimme F',C:'Stimme C'})[role])+': '+t));
   }else{
    const live=n(controls,'span','', 'live');live.setAttribute('role','status');
    const b=btn(controls,'Aufnahme abspielen',async()=>{
     if(examBusy||state.mode!=='exam'||next()?.src!==s.src)return;
     const audio=new Audio(sc.src);audio.playsInline=true;player=audio;lock(true);
     live.textContent='Aufnahme wird geladen …';
     const finish=(message)=>{if(player!==audio)return; player=null;live.textContent=message; lock(false)};
     audio.addEventListener('playing',()=>{state.plays[s.src]=(state.plays[s.src]||0)+1;save();live.textContent='Aufnahme läuft.';},{once:true});
     audio.addEventListener('ended',()=>finish('Aufnahme beendet.'),{once:true});
     audio.addEventListener('error',()=>finish('Aufnahme konnte nicht geladen werden.'),{once:true});
     try{await audio.play()}catch(e){finish('Aufnahme konnte nicht gestartet werden.')}
    },'play');
    controls.prepend(b);refs.push({s,b});
   }
   sc.qs.forEach(q=>question(a,q,undefined,'H'));
  });
 });
 update();
}
function writing(){
 n(panel,'p','Richtzeit: 60 Minuten. Bearbeite alle drei Schreibaufgaben.','helper');
 data.write.forEach((v,idx)=>{
  const a=n(panel,'article');n(a,'h3',(idx+1)+'. '+v.title);n(a,'p',v.words,'helper');n(a,'p',v.text,'source');
  const id='draft-'+idx;const label=n(a,'label','Deine Antwort');label.htmlFor=id;
  const ta=n(a,'textarea');ta.id=id;ta.value=state.drafts[idx]||'';ta.addEventListener('input',()=>{state.drafts[idx]=ta.value;save()});
 });
}
function speaking(){
 n(panel,'p','Richtzeit: 15 Minuten Vorbereitung, etwa 15 Minuten für das Gespräch zu zweit.','helper');
 data.speak.forEach(([title,t,roles])=>{const a=n(panel,'article');n(a,'h3',title);n(a,'p',t);roles?.forEach(([role,text])=>{n(a,'h4',role);n(a,'p',text,'source')})});
}
function result(){
 n(panel,'p','Das sind Rohwerte zur Selbstkontrolle, keine offiziellen Goethe-Ergebnisse. Schreiben und Sprechen brauchen Rückmeldung einer Person.','helper');
 const feedback=n(panel,'article');n(feedback,'h3','So kontrollierst du dich');
 n(feedback,'p','Schreiben: Ist der Anlass klar? Hast du auf alle geforderten Punkte reagiert? Passen Betreff, Anrede und Gruß? Bitte jemanden um Rückmeldung zu Verständlichkeit, Wortwahl und Satzbau.');
 n(feedback,'p','Sprechen: Hast du nachgefragt, deine Meinung mit einem Beispiel erklärt und beim Planen auf den Vorschlag deines Gegenübers reagiert?');
 const b=btn(panel,'Punkte und Lösungen anzeigen',()=>{
  if(state.mode==='exam'&&!confirm('Die Lösungen jetzt anzeigen? Am besten erst nach deinem Übungsdurchlauf.'))return;
  b.remove();
  for(const [name,qs] of Object.entries(answers)){
   const section=name==='Lesen'?'L':'H';const a=n(panel,'article'),score=qs.filter(([i,,k])=>state.answers[section+i]===k).length;n(a,'h3',`${name}: ${score} von ${qs.length} richtig`);
   const list=n(a,'ol',undefined,'solution');list.start=qs[0][0];
   qs.forEach(([i,t,k,why])=>{const li=n(list,'li');n(li,'strong',k);n(li,'span',` · Deine Antwort: ${state.answers[section+i]||'offen'}. ${why}`);});
  }
 },'result-button');
}
function show(idx){
 if(examBusy)return;
 stop();active=idx;update=()=>{};tabs.replaceChildren();
 names.forEach((name,i)=>{const b=btn(tabs,name,()=>{show(i);tabs.querySelector('[aria-current=page]')?.focus();});if(i===idx)b.setAttribute('aria-current','page')});
 panel.replaceChildren();n(panel,'h2',names[idx]).id='section-title';
 [()=>passages(data.read),hearing,writing,speaking,result][idx]();
}
mode.value=state.mode;notice();
mode.addEventListener('change',()=>{if(examBusy)return;state.mode=mode.value;save();show(active)});
restart.addEventListener('click',()=>{if(examBusy||!confirm('Alle Antworten und Wiedergaben dieses Satzes zurücksetzen?'))return;state=fresh();state.mode=mode.value;save();show(0)});
show(0);
})();
