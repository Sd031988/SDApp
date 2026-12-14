if('serviceWorker' in navigator){window.addEventListener('load',()=>{navigator.serviceWorker.register('./sw.js').catch(()=>{});});}if (window.matchMedia('(max-width:600px)').matches) {
 const preferList = () => {
    const group = document.querySelector('[aria-label="Kalenderansicht"],[aria-label="Calendar view"]');
    if (!group || group.dataset.mobileLayout) return;
    group.dataset.mobileLayout='set';
    const list=Array.from(group.querySelectorAll('button')).find(b=>['Liste','List'].includes(b.textContent.trim()));
    if(list&&list.getAttribute('aria-pressed')!=='true') list.click();
 };
 const start=()=>{new MutationObserver(preferList).observe(document.querySelector('#root'),{childList:true,subtree:true});preferList();};
 if(document.readyState==='loading')window.addEventListener('DOMContentLoaded',start,{once:true});else start();
}

;(() => {
 let offer
 const diagnostics=new URLSearchParams(location.search).has('install-check')
 let pane, action, output, report
 function boot(){
   if(pane)return
   pane=document.createElement('aside');pane.className='pilot-install';pane.setAttribute('aria-label','App-Installation')
   action=document.createElement('button');action.type='button';action.textContent='App installieren';action.disabled=!offer
   output=document.createElement('span');output.setAttribute('role','status')
   report=text=>{output.textContent=text;pane.hidden=!diagnostics&&!offer&&!matchMedia('(display-mode:standalone)').matches}
   action.onclick=async()=>{
      if(!offer)return
      const available=offer;offer=null;action.disabled=true
      report('Chrome-Installationsdialog angefragt')
      try{await available.prompt();const choice=await available.userChoice;report(choice.outcome==='accepted'?'Installation bestätigt':'Installation abgebrochen')}
      catch{report('Installationsdialog konnte nicht geöffnet werden')}
   }
   pane.append(action,output);document.body.append(pane)
   report(matchMedia('(display-mode:standalone)').matches?'Als App geöffnet':offer?'Chrome bietet die Installation an':'Warte auf das Installationssignal des Browsers')
 }
 addEventListener('beforeinstallprompt',event=>{
    event.preventDefault();offer=event;boot();action.disabled=false;report('Chrome bietet die Installation an')
 })
 addEventListener('appinstalled',()=>{boot();action.disabled=true;report('Installation von Chrome bestätigt')})
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot()
})()
