(() => {
  'use strict';
  const themeKey = 'sdhub.dienstplan.personal.appearance.v1';
  const dbName = 'sdhub-dienstplan-personal-appearance';
  const themes = [
    ['blue', 'Küstenblau', 'Coastal blue', '#2253b4', '#dceaff', '#f4f8ff'],
    ['sage', 'Salbeigrün', 'Sage green', '#246043', '#d7ecdf', '#f4faf5'],
    ['peach', 'Sonnenuntergang', 'Sunset', '#8e3924', '#f8dccc', '#fff9f4'],
    ['lilac', 'Lavendel', 'Lavender', '#6038a1', '#eadfff', '#fbf7ff'],
    ['night', 'Mitternacht', 'Midnight', '#a8c5ff', '#2a4268', '#17253a']
  ];
  const photoSignalKey = themeKey + '.photo-change';
  const fitKey = themeKey + '.photo-fit';
  const initialTheme = 'blue';
  let theme = initialTheme, photoFit = 'contain', photoURL = '', current, dbPromise;
  let photoBusy = false, photoAvailable = false, readVersion = 0;
  let channel;
  try { channel = new BroadcastChannel(dbName); } catch { /* storage events are the fallback */ }
  function loadTheme(){
    try {
      const saved = localStorage.getItem(themeKey);
      theme = themes.some(t => t[0] === saved) ? saved : initialTheme;
    } catch { /* the calendar still works without preferences */ }
  }
  function loadFit(){
    try { photoFit=localStorage.getItem(fitKey)==='cover'?'cover':'contain'; } catch { /* use the current value */ }
  }
  loadTheme();
  loadFit();
  function clearWallpaper(){
    delete document.body.dataset.calendarWallpaper;
    document.body.style.removeProperty('--sdc-wallpaper');
  }

  function database() {
    if (!dbPromise) dbPromise = new Promise((resolve,reject) => {
      const open = indexedDB.open(dbName, 1);
      open.onupgradeneeded = () => open.result.createObjectStore('appearance');
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
      open.onblocked = () => reject(new Error('IndexedDB blocked'));
    });
    return dbPromise;
  }
  async function photoStore(action,ticket,photo) {
    const db = await database();
    return new Promise((resolve,reject) => {
      const txn = db.transaction('appearance', action === 'get' ? 'readonly' : 'readwrite');
      const store = txn.objectStore('appearance');
      const request = store.get(action === 'get' ? 'background' : 'latest-action');
      let result;
      request.onsuccess = () => {
        if(action === 'get') { result=request.result; return; }
        const previous=request.result;
        if(action === 'reserve'){
          store.put(ticket,'latest-action');
          result=true;
          return;
        }
        if(previous?.id !== ticket.id) return;
        if(action === 'put') store.put(photo,'background');
        else store.delete('background');
        result=true;
      };
      txn.oncomplete = () => resolve(result);
      txn.onabort = txn.onerror = () => reject(txn.error || request.error || new Error('Storage unavailable'));
    });
  }
  function applyPhoto(blob) {
    if (photoURL) URL.revokeObjectURL(photoURL);
    photoURL = blob ? URL.createObjectURL(blob) : '';
  }
  function inspectPicture(buffer) {
    const view=new DataView(buffer);
    const u=(n)=>view.getUint8(n);
    const tag=(i)=>view.getUint32(i);
    const size=(type,width,height)=>{
      if(!width||!height||width>9000||height>9000||width*height>25000000) throw new Error('dimensions');
      return {type,width,height};
    };
    if(view.byteLength >= 24 && tag(0)===0x89504e47 && tag(4)===0x0d0a1a0a && tag(8)===13 && tag(12)===0x49484452) {
      return size('image/png',view.getUint32(16),view.getUint32(20));
    }
    if(view.byteLength >= 8 && view.getUint16(0)===0xffd8) {
      const frameCodes=new Set([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf]);
      for(let i=2;i+4<=view.byteLength;){
        if(u(i++)!==0xff) break;
        while(i<view.byteLength&&u(i)===0xff)i++;
        if(i+3>view.byteLength) break;
        const marker=u(i++);
        if(marker===0xda||marker===0xd9||marker===0)break;
        const n=view.getUint16(i);
        if(n<2||i+n>view.byteLength)break;
        if(frameCodes.has(marker)&&n>=8) return size('image/jpeg',view.getUint16(i+5),view.getUint16(i+3));
        i+=n;
      }
    }
    if(view.byteLength>=25 && tag(0)===0x52494646 && tag(8)===0x57454250) {
      const chunk=tag(12), len=view.getUint32(16,true);
      if(20+len>view.byteLength) throw new Error('truncated');
      if(chunk===0x5650384c && len>=5 && u(20)===0x2f){
        const bits=view.getUint32(21,true);
        return size('image/webp',(bits&0x3fff)+1,((bits>>>14)&0x3fff)+1);
      }
      if(chunk===0x56503820 && len>=10 && u(23)===0x9d&&u(24)===1&&u(25)===0x2a) {
        return size('image/webp',view.getUint16(26,true)&0x3fff,view.getUint16(28,true)&0x3fff);
      }
      // Extended WebP declares a canvas, which must also be bounded before decode.
      if(chunk===0x56503858 && len>=10 && !(u(20)&2)){
        const le24=(at)=>u(at)|(u(at+1)<<8)|(u(at+2)<<16);
        const outer=size('image/webp',le24(24)+1,le24(27)+1);
        for(let i=30;i+8<=view.byteLength;){
          const kind=tag(i), n=view.getUint32(i+4,true), at=i+8;
          if(at+n>view.byteLength||kind===0x414e494d||kind===0x414e4d46)break;
          if(kind===0x5650384c||kind===0x56503820){
            let inner;
            if(kind===0x5650384c&&n>=5&&u(at)===0x2f) {
              const bits=view.getUint32(at+1,true);
              inner=size('image/webp',(bits&0x3fff)+1,((bits>>>14)&0x3fff)+1);
            } else if(kind===0x56503820&&n>=10&&u(at+3)===0x9d&&u(at+4)===1&&u(at+5)===0x2a) {
              inner=size('image/webp',view.getUint16(at+6,true)&0x3fff,view.getUint16(at+8,true)&0x3fff);
            }
            if(inner?.width===outer.width&&inner.height===outer.height)return outer;
            break;
          }
          i=at+n+(n%2);
        }
      }
    }
    throw new Error('unsupported');
  }
  async function preparePicture(file) {
    if (!file?.size || file.size > 20 * 1024 * 1024) throw new Error('size');
    const buffer=await file.arrayBuffer();
    const inspected=inspectPicture(buffer);
    const src = URL.createObjectURL(new Blob([buffer],{type:inspected.type}));
    try {
      const img = new Image();
      await new Promise((resolve,reject) => {
        img.onload = resolve;
        img.onerror = reject;
        img.src = src;
      });
      const w = img.naturalWidth, h = img.naturalHeight;
      if (!w || !h || w*h > 25000000) throw new Error('dimensions');
      const scale = Math.min(1,1600/Math.max(w,h));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1,Math.round(w*scale)); canvas.height = Math.max(1,Math.round(h*scale));
      const ctx = canvas.getContext('2d',{alpha:false});
      if (!ctx) throw new Error('canvas');
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(img,0,0,canvas.width,canvas.height);
      return await new Promise((resolve,reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error('encode')),'image/jpeg',0.84));
    } finally { URL.revokeObjectURL(src); }
  }
  async function refreshPhoto(){
    const version=++readVersion;
    try {
      const blob=await photoStore('get');
      if(version===readVersion) { photoAvailable=true; applyPhoto(blob instanceof Blob ? blob : null); }
      return true;
    } catch { if(version===readVersion)photoAvailable=false; return false; }
    finally { current?.sync(); }
  }
  const photoReady=refreshPhoto();
  function signalPhoto(ticket){
    try { channel?.postMessage('photo'); } catch { /* use storage event */ }
    if(!channel)try { localStorage.setItem(photoSignalKey,ticket.id); } catch { /* visibility refresh */ }
  }
  if(channel) channel.onmessage=event=>{if(event.data==='photo')void refreshPhoto();};
  addEventListener('storage',event=>{
    if(event.key===themeKey||event.key===null){loadTheme();current?.sync();}
    if(event.key===fitKey||event.key===null){loadFit();current?.sync();}
    if(event.key===photoSignalKey||event.key===null)void refreshPhoto();
  });
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden){loadTheme();loadFit();void refreshPhoto();}
  });
  function newTicket(){return {id:crypto.randomUUID()};}
  function node(tag, name, classes) {
    const e = document.createElement(tag);
    if (name) e.textContent = name;
    if (classes) e.className = classes;
    return e;
  }
  function mount(slot, workspace, de) {
    const t = (a,b) => de ? a : b;
    const panel = node('details', '', 'sdc-appearance');
    const title = node('summary',t('Design & Hintergrund','Theme & background'));
    const controls = node('div','','sdc-controls');
    const choices = node('div','','sdc-theme-choices');
    choices.setAttribute('role','group');
    choices.setAttribute('aria-label',t('Kalenderdesign','Calendar theme'));
    const tiles = themes.map(([key,name,en,accent,soft,bg]) => {
      const button = node('button','','sdc-theme-tile');
      button.type = 'button';
      const swatch = node('span','','sdc-theme-swatch');
      swatch.setAttribute('aria-hidden','true');
      for(const [k,v] of [['accent',accent],['soft',soft],['bg',bg]]) swatch.style.setProperty('--swatch-'+k,v);
      button.append(swatch,node('strong',de ? name : en));
      button.onclick = () => {
        theme = key;
        try { localStorage.setItem(themeKey,key); }
        catch { status.textContent = t('Das Design gilt nur, solange der Kalender geöffnet ist.','This theme will only last while the calendar is open.'); }
        sync();
      };
      choices.append(button);
      return [key,button];
    });
    const preview = node('div','','sdc-theme-preview');
    preview.append(node('span',t('VORSCHAU','PREVIEW'),'sdc-preview-kicker'),
      node('strong',t('Mein Kalender','My calendar')),node('span',t('Frühdienst · 06:00–14:00','Early shift · 06:00–14:00'),'sdc-preview-shift'));
    const actions = node('div','','sdc-photo-actions');
    const picker = node('input');
    picker.type='file'; picker.tabIndex=-1; picker.id='calendar-photo-picker'; picker.className='sdc-photo-picker';
    picker.accept='image/jpeg,image/png,image/webp';
    picker.setAttribute('aria-label',t('Eigenes Hintergrundfoto','Your background picture'));
    const choose = node('button',t('Foto auswählen','Choose photo'),'btn');
    const remove = node('button',t('Foto entfernen','Remove photo'),'btn');
    choose.type=remove.type='button';
    choose.disabled=remove.disabled=true;
    choose.onclick=()=>picker.click();
    actions.append(choose,remove,picker);
    const fitField=node('label','','field sdc-fit-field');
    const fit=node('select');
    fit.setAttribute('aria-label',t('Bilddarstellung','Photo fit'));
    for(const [key,deLabel,enLabel] of [['contain','Ganzes Foto','Full photo'],['cover','Fläche füllen','Fill background']]){
      const option=node('option',t(deLabel,enLabel)); option.value=key; fit.append(option);
    }
    fitField.append(node('span',t('Bilddarstellung','Photo fit')),fit);
    fit.onchange=()=>{
      photoFit=fit.value==='cover'?'cover':'contain';
      try{localStorage.setItem(fitKey,photoFit);}catch{status.textContent=t('Die Bilddarstellung gilt nur, solange der Kalender geöffnet ist.','Photo fit is only saved while the calendar is open.');}
      sync();
    };
    const info = node('p',t('Das Foto bleibt auf diesem Gerät und erscheint nur im Kalender.','Your photo stays on this device and is only shown in the calendar.'),'muted small');
    const status = node('p','','sdc-photo-status small'); status.setAttribute('role','status');
    function sync(){
      for(const el of [panel,workspace]){
        el.dataset.calendarTheme=theme;
        if(photoURL) { el.dataset.calendarPhoto='yes'; el.style.setProperty('--sdc-photo','url("'+photoURL+'")'); }
        else { delete el.dataset.calendarPhoto; el.style.removeProperty('--sdc-photo'); }
      }
      for(const [key,button] of tiles) button.setAttribute('aria-pressed',String(theme===key));
      choose.disabled=picker.disabled=photoBusy||!photoAvailable;
      remove.disabled=photoBusy||!photoAvailable||!photoURL;
      remove.hidden=!photoURL;
      fitField.hidden=!photoURL;
      fit.value=photoFit;
      panel.dataset.calendarPhotoFit=photoFit;
      if(photoURL&&slot.isConnected){
        document.body.dataset.calendarWallpaper=photoFit;
        document.body.style.setProperty('--sdc-wallpaper','url("'+photoURL+'")');
      }else if(slot.isConnected)clearWallpaper();
    }
    picker.onchange=async()=>{
      if(photoBusy||!photoAvailable) return;
      const file=picker.files?.[0]; picker.value=''; if(!file)return;
      const ticket=newTicket();
      photoBusy=true; current?.sync();
      status.textContent=t('Foto wird vorbereitet …','Preparing photo …');
      try{
        const reserved=await photoStore('reserve',ticket);
        const saved=reserved&&await photoStore('put',ticket,await preparePicture(file));
        if(saved)signalPhoto(ticket);
        status.textContent=saved ? t('Hintergrundfoto gespeichert.','Background photo saved.') :
          t('Eine neuere Fotoänderung hat Vorrang.','A newer photo change took precedence.');
      }catch{status.textContent=t('Foto konnte nicht gespeichert werden. Wähle JPG, PNG oder WebP mit bis zu 20 MB und 25 Megapixeln.','Could not save the photo. Choose JPG, PNG or WebP up to 20 MB and 25 megapixels.');}
      finally{photoBusy=false;await refreshPhoto();}
    };
    remove.onclick=async()=>{
      if(photoBusy||!photoAvailable) return;
      const ticket=newTicket();
      photoBusy=true; current?.sync();
      try{
        const removed=await photoStore('reserve',ticket)&&await photoStore('delete',ticket);
        if(removed)signalPhoto(ticket);
        status.textContent=removed ? t('Hintergrundfoto entfernt.','Background photo removed.') :
          t('Eine neuere Fotoänderung hat Vorrang.','A newer photo change took precedence.');
      }catch{status.textContent=t('Das Foto konnte nicht entfernt werden.','The photo could not be removed.');}
      finally{photoBusy=false;await refreshPhoto();}
    };
    controls.append(choices,preview,actions,fitField,info,status);
    panel.append(title,controls);slot.replaceChildren(panel);
    current={slot,workspace,de,sync};
    sync();
    photoReady.then(ok=>{
      if(!ok)status.textContent=t('Fotospeicherung ist in diesem Browser nicht verfügbar.','Photo storage is unavailable in this browser.');
      sync();
    });
  }
  function update(){
    const slot=document.querySelector('[data-calendar-appearance]');
    const workspace=document.querySelector('.calendar-workspace');
    if(!slot||!workspace){current=undefined;clearWallpaper();return;}
    const de=slot.dataset.calendarAppearance!=='en';
    if(current?.slot===slot&&current.workspace===workspace&&current.de===de) return;
    mount(slot,workspace,de);
  }
  const root=document.querySelector('#root');
  if(root){new MutationObserver(update).observe(root,{childList:true,subtree:true,attributes:true,attributeFilter:['data-calendar-appearance']});update();}
})();
