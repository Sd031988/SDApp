/* SD Code-Studio: offline, read-only web-project checks. */
(function (root) {
'use strict';
const SKIP = /^(?:https?:|\/\/|data:|blob:|mailto:|tel:|#|javascript:)/i;
function lineAt(s, i) {return (s.slice(0,i).match(/\n/g)||[]).length+1;}
function resolvePath(owner, ref) {
  if(typeof ref!=='string')return null;
  ref=ref.trim().replace(/&amp;/gi,'&').replace(/[?#].*$/,'');
  if(!ref||SKIP.test(ref)||/[\u0000-\u001f<>*{}]/.test(ref))return null;
  try{ref=decodeURIComponent(ref)}catch(_){}
  if(ref.startsWith('//')||/^[a-z][a-z0-9+.-]*:/i.test(ref))return null;
  const parts=ref.startsWith('/')?[]:owner.split('/').slice(0,-1);
  for(const p of ref.replace(/^\/+/,'').split('/')){
    if(!p||p==='.')continue;
    if(p==='..'){if(!parts.length)return null;parts.pop()}else parts.push(p);
  }
  return parts.join('/')||null;
}
function attr(tag,name){
  const m=new RegExp('(?:^|\\s)'+name+'\\s*=\\s*(?:"([^"]*)"|\\x27([^\\x27]*)\\x27|([^\\s>]+))','i').exec(tag);
  return m?(m[1]??m[2]??m[3]):null;
}
// Conservative lexical CSS checks; not a full CSS grammar validator.
function cssSyntax(source){
 source=source.replace(/\r\n|\r|\f/g,'\n');
 const findings=[],stack=[];let quote='',quoteAt=null,comment=null,url=null,escaped=false,line=1,col=1,truncated=false;
 const add=(at,text)=>{if(findings.length<100)findings.push({line:at.line,col:at.col,severity:'error',text});else truncated=true;};
 for(let i=0;i<source.length;i++){
  const c=source[i],n=source[i+1],at={line,col};
  if(c==='\n'){line++;col=1;}else col++;
  if(comment){if(c==='*'&&n==='/'){comment=null;i++;col++;}continue;}
  if(escaped){escaped=false;continue;}
  if(c==='\\'){escaped=true;continue;}
  if(url){if(c===')')url=null;continue;}
  if(quote){
   if(c===quote)quote='';
   else if(c==='\n'){add(at,'Nicht erlaubter Zeilenumbruch in CSS-Zeichenkette.');quote='';}
   continue;
  }
  if(c==='/'&&n==='*'){comment=at;i++;col++;continue;}
  if(c==='"'||c==="'"){quote=c;quoteAt=at;continue;}
  if(c==='('&&/url$/i.test(source.slice(Math.max(0,i-3),i))&&
     (i<4||!/[\w\u0080-\uffff\\-]/.test(source[i-4]))){
   let j=i+1;while(/[\t\n ]/.test(source[j]||''))j++;
   if(source[j]!=='"'&&source[j]!=="'"){url=at;continue;}
  }
  if(c==='{'||c==='('||c==='[')stack.push({c,...at});
  else if(c==='}'||c===')'||c===']'){
   const expected={'}':'{',')':'(',']':'['}[c];
   if(stack.at(-1)?.c===expected)stack.pop();
   else add(at,'Unerwartete schließende CSS-Klammer: '+c);
  }
 }
 if(comment)add(comment,'CSS-Kommentar nicht geschlossen.');
 if(quote)add(quoteAt,'CSS-Zeichenkette nicht geschlossen.');
 if(url)add(url,'CSS-URL nicht geschlossen.');
 for(const item of stack)add(item,'CSS-Klammer nicht geschlossen: '+item.c);
 return {findings,truncated};
}
// Text-only HTML subset: no DOM creation, resource loads or script execution.
function htmlSyntax(source){
 source=source.replace(/\r\n|\r/g,'\n');
 const findings=[];let truncated=false,i=0;
 const starts=[0];for(let j=0;j<source.length;j++)if(source[j]==='\n'||source[j]==='\f')starts.push(j+1);
 function loc(at){let lo=0,hi=starts.length;while(lo+1<hi){const mid=(lo+hi)>>1;if(starts[mid]<=at)lo=mid;else hi=mid;}return {line:lo+1,col:at-starts[lo]+1};}
 function add(at,text){if(findings.length<100)findings.push({...loc(at),severity:'error',text});else truncated=true;}
 const raw=new Set(['style','script','textarea','title','xmp','iframe','noembed','noframes','noscript']);
 while(i<source.length){
  const at=source.indexOf('<',i);if(at<0)break;i=at+1;
  if(source.startsWith('<!--',at)){
   const end=/--!?>/g;end.lastIndex=at+4;const close=end.exec(source);if(!close){add(at,'HTML-Kommentar nicht geschlossen.');break;}i=end.lastIndex;continue;
  }
  const m=/^<(\/?)([a-z][a-z0-9:_-]*)(?=[\t\n\f />]|$)/i.exec(source.slice(at,at+256));
  if(!m)continue;
  let j=at+m[0].length,q='';
  for(;j<source.length;j++){
   const c=source[j];if(q){if(c===q)q='';continue;}
   if(c==='"'||c==="'"){q=c;continue;}
   if(c==='>')break;
  }
  if(j===source.length){add(at,q?'HTML-Attributzeichenkette nicht geschlossen.':'HTML-Tag nicht geschlossen.');break;}
  i=j+1;
  const name=m[2].toLowerCase();
  if(!m[1]&&name==='plaintext')break;
  if(m[1]||!raw.has(name))continue;
  const end=new RegExp('</'+name+'(?=[\\t\\n\\f />])','ig');end.lastIndex=i;
  const close=end.exec(source),stop=close?close.index:source.length;
  if(name==='style'){
   const css=cssSyntax(source.slice(i,stop));
   const base=loc(i);
   for(const d of css.findings){
    if(findings.length<100)findings.push({...d,line:base.line+d.line-1,col:d.line===1?base.col+d.col-1:d.col,text:'Eingebettetes CSS: '+d.text});else truncated=true;
   }
   if(css.truncated)truncated=true;
  }
  if(!close){add(at,'HTML-Rohtextbereich <'+name+'> nicht geschlossen.');break;}
  i=stop;
 }
 return {findings,truncated};
}
function inspect(input){
 let limited=false;
 const issues=[],files=input&&typeof input==='object'?input:{};
 const has=p=>Object.prototype.hasOwnProperty.call(files,p);
 function add(file,source,at,kind,text,suggestion,severity='error'){
   if(issues.length<99)issues.push({file,line:lineAt(source,at),kind,text,suggestion,severity});else limited=true;
 }
 function reference(file,source,at,ref,kind){
   if(!ref||SKIP.test(ref))return;
   const path=resolvePath(file,ref);
   if(!path||has(path))return;
   if(kind==='import'&&!/\.[a-z\d]+$/i.test(path))return; // bundler can resolve extensionless imports
   add(file,source,at,kind,'Verknüpfte Datei fehlt: '+ref,
     'Datei "'+path+'" importieren oder den Pfad in "'+file+'" korrigieren.');
 }
 for(const [file,source] of Object.entries(files)){
   if(issues.length>=99){limited=true;break;}
   if(!/\.(?:html?|css|m?js|cjs|json)$/i.test(file)||typeof source!=='string'||source.startsWith('data:'))continue;
   if(source.length>500000){add(file,'',0,'limit','Datei zu groß für automatische Prüfung.','Einzeln prüfen.','warning');continue;}
   if(/\.html?$/i.test(file)){
     const structural=htmlSyntax(source);
     for(const finding of structural.findings){
       if(issues.length>=99){limited=true;break;}
       issues.push({file,...finding,kind:'html-structure',suggestion:'HTML- oder CSS-Struktur an der angegebenen Position prüfen.'});
     }
     if(structural.truncated)limited=true;
     for(const m of source.matchAll(/<(script|link|img|source|video|audio)\b[^>]*>/gi)){
       const tag=m[0],name=m[1].toLowerCase();
       if(name==='link'&&!/\b(?:stylesheet|icon|preload|modulepreload)\b/i.test(attr(tag,'rel')||''))continue;
       const ref=attr(tag,name==='link'?'href':'src');
       if(ref)reference(file,source,m.index,ref,'asset');
     }
     for(const m of source.matchAll(/<base\b[^>]*>/gi)){
       const href=attr(m[0],'href');
       if(href&&href.startsWith('/'))add(file,source,m.index,'base','Absoluter <base>-Pfad kann die Studio-Vorschau umgehen: '+href,'Relative Pfade verwenden oder <base> entfernen.','warning');
     }
   }else if(/\.css$/i.test(file)){
     const structural=cssSyntax(source);
     for(const finding of structural.findings){
       if(issues.length>=99){limited=true;break;}
       issues.push({file,...finding,kind:'css-structure',suggestion:'CSS-Struktur an der angegebenen Position prüfen.'});
     }
     if(structural.truncated)limited=true;
     for(const m of source.matchAll(/@import\s+(?:url\(\s*)?["']([^"']+)["']/gi))reference(file,source,m.index,m[1],'asset');
     for(const m of source.matchAll(/url\(\s*(?:"([^"]+)"|'([^']+)'|([^'")\s]+))\s*\)/gi))reference(file,source,m.index,m[1]||m[2]||m[3],'asset');
   }else if(/\.json$/i.test(file)){
     try{JSON.parse(source)}catch(e){
       const detail=String(e.message||'Ungültiges JSON'),m=/position\s+(\d+)/i.exec(detail);
       add(file,source,m?Math.min(source.length,+m[1]):0,'json','JSON-Syntaxfehler: '+detail,'Kommas, Anführungszeichen und Klammern prüfen.');
     }
   }else if(/\.(?:js|mjs|cjs)$/i.test(file)){
     for(const m of source.matchAll(/\b(?:import\s*(?:[^'";]*?\s+from\s*)?|export\s+[^'";]*?\s+from\s*|require\s*\(\s*)["'](\.{1,2}\/[^"']+)["']/g))
       reference(file,source,m.index,m[1],'import');
     // Syntax-only compile; never run imported code. ES modules need a module parser.
     if(/\.(?:js|cjs)$/i.test(file)&&!/^\s*(?:import|export)\b/m.test(source)&&typeof Function==='function'){
       try{new Function(source)}catch(e){if(e instanceof SyntaxError)add(file,source,0,'javascript','JavaScript-Syntaxfehler: '+e.message,'Klammern, Strings und Kommas prüfen.');}
     }
   }
 }
 if(limited)issues.push({file:'Projekt',line:1,kind:'limit',severity:'warning',text:'Diagnose unvollständig: Meldungslimit erreicht; weitere Befunde oder Dateien können fehlen.',suggestion:'Fehler schrittweise beheben und Diagnose erneut starten.'});
 return issues;
}
function fixPrompt(issues,projectName){
 const fence=String.fromCharCode(96).repeat(3);
 return ['Prüfe und repariere mein Webprojekt im SD Code-Studio.',
  'Projekt: '+String(projectName||'mein-projekt').slice(0,100),
  'Erkannte Probleme (nur Meldungen und Dateinamen, keine privaten Datei-Inhalte):',
  ...(Array.isArray(issues)?issues:[]).slice(0,40).map((i,n)=>(n+1)+'. '+i.file+':'+i.line+' - '+i.text+' Vorschlag: '+i.suggestion),
  'Erkläre kurz die Ursachen. Liefere anschließend jede tatsächlich zu ändernde Datei vollständig:',
  '### Datei: pfad/datei.ext',fence+'javascript','(vollständiger Inhalt mit passender Sprachkennung)',fence,
  'Keine geheimen Zugangsdaten anfordern. Bestehende Dateien möglichst unverändert lassen.',
  'Wenn Informationen fehlen, benötigte Datei nennen statt sie zu erfinden.'].join('\n');
}
const api={inspect,resolvePath,fixPrompt,cssSyntax,htmlSyntax};
root.SDKIDiagnose=api;
if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
