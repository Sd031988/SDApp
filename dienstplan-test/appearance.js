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
  let theme = 'blue', photoURL = '', current, dbPromise;
  try {
    const saved = localStorage.getItem(themeKey);
    if (themes.some(t => t[0] === saved)) theme = saved;
  } catch { /* the calendar still works without preferences */ }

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
  async function photoStore(action, value) {
    const db = await database();
    return new Promise((resolve,reject) => {
      const txn = db.transaction('appearance', action === 'get' ? 'readonly' : 'readwrite');
      const store = txn.objectStore('appearance');
      const request = action === 'get' ? store.get('background') : action === 'put' ? store.put(value,'background') : store.delete('background');
      txn.oncomplete = () => resolve(request.result);
      txn.onabort = txn.onerror = () => reject(txn.error || request.error || new Error('Storage unavailable'));
    });
  }
  function applyPhoto(blob) {
    if (photoURL) URL.revokeObjectURL(photoURL);
    photoURL = blob ? URL.createObjectURL(blob) : '';
  }
  async function preparePicture(file) {
    if (!file || file.size > 20 * 1024 * 1024 ||
        !(file.type === '' || /^image\/(jpeg|png|webp|heic|heif|avif)$/i.test(file.type))) throw new Error('unsupported');
    const src = URL.createObjectURL(file);
    try {
      const img = new Image();
      await new Promise((resolve,reject) => {
        img.onload = resolve;
        img.onerror = reject;
        img.src = src;
      });
      const w = img.naturalWidth, h = img.naturalHeight;
      if (!w || !h || w*h > 65000000) throw new Error('dimensions');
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
  const photoReady = photoStore('get').then(blob => { if(blob instanceof Blob) applyPhoto(blob); return true; },() => false);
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
    picker.accept='image/jpeg,image/png,image/webp,image/heic,image/heif,image/avif';
    picker.setAttribute('aria-label',t('Eigenes Hintergrundfoto','Your background picture'));
    const choose = node('button',t('Foto auswählen','Choose photo'),'btn');
    const remove = node('button',t('Foto entfernen','Remove photo'),'btn');
    choose.type=remove.type='button';
    choose.disabled=remove.disabled=true;
    choose.onclick=()=>picker.click();
    actions.append(choose,remove,picker);
    const info = node('p',t('Das Foto bleibt auf diesem Gerät und erscheint nur im Kalender.','Your photo stays on this device and is only shown in the calendar.'),'muted small');
    const status = node('p','','sdc-photo-status small'); status.setAttribute('role','status');
    let ready=false,busy=false;
    function sync(){
      for(const el of [panel,workspace]){
        el.dataset.calendarTheme=theme;
        if(photoURL) { el.dataset.calendarPhoto='yes'; el.style.setProperty('--sdc-photo','url("'+photoURL+'")'); }
        else { delete el.dataset.calendarPhoto; el.style.removeProperty('--sdc-photo'); }
      }
      for(const [key,button] of tiles) button.setAttribute('aria-pressed',String(theme===key));
      choose.disabled=picker.disabled=busy||!ready;
      remove.disabled=busy||!ready||!photoURL;
      remove.hidden=!photoURL;
    }
    picker.onchange=async()=>{
      if(busy||!ready) return;
      const file=picker.files?.[0]; picker.value=''; if(!file)return;
      busy=true; sync();
      status.textContent=t('Foto wird vorbereitet …','Preparing photo …');
      try{
        const blob=await preparePicture(file);
        await photoStore('put',blob);
        applyPhoto(blob);
        status.textContent=t('Hintergrundfoto gespeichert.','Background photo saved.');
      }catch{status.textContent=t('Foto konnte nicht gespeichert werden. Versuche ein JPG oder PNG bis 20 MB.','Could not save the photo. Try a JPG or PNG up to 20 MB.');}
      finally{busy=false;document.dispatchEvent(new Event('sdc-appearance-change'));}
    };
    remove.onclick=async()=>{
      if(busy||!ready) return;
      busy=true; sync();
      try{
        await photoStore('delete'); applyPhoto(null);
        status.textContent=t('Hintergrundfoto entfernt.','Background photo removed.');
      }catch{status.textContent=t('Das Foto konnte nicht entfernt werden.','The photo could not be removed.');}
      finally{busy=false;document.dispatchEvent(new Event('sdc-appearance-change'));}
    };
    controls.append(choices,preview,actions,info,status);
    panel.append(title,controls);slot.replaceChildren(panel);
    current={slot,workspace,de,sync};
    sync();
    photoReady.then(ok=>{
      ready=ok;
      if(!ok)status.textContent=t('Fotospeicherung ist in diesem Browser nicht verfügbar.','Photo storage is unavailable in this browser.');
      sync();
    });
  }
  function update(){
    const slot=document.querySelector('[data-calendar-appearance]');
    const workspace=document.querySelector('.calendar-workspace');
    if(!slot||!workspace){current=undefined;return;}
    const de=slot.dataset.calendarAppearance!=='en';
    if(current?.slot===slot&&current.workspace===workspace&&current.de===de) return;
    mount(slot,workspace,de);
  }
  document.addEventListener('sdc-appearance-change',()=>current?.sync());
  const root=document.querySelector('#root');
  if(root){new MutationObserver(update).observe(root,{childList:true,subtree:true,attributes:true,attributeFilter:['data-calendar-appearance']});update();}
})();
