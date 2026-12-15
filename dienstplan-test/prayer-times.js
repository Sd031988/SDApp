(() => {
  'use strict';
  const base = { lat: 49.3988, lon: 8.6724, zone: 'Europe/Berlin' };
  const names = { fajr:'Fajr', dhuhr:'Dhuhr', asr:'Asr', maghrib:'Maghrib', isha:'Ischa' };
  const methods = { MuslimWorldLeague:'Muslim World League', Turkey:'Diyanet (Türkei)', Karachi:'Karachi', MoonsightingCommittee:'Moonsighting Committee' };
  const key = 'sdhub-calendar-prayer-v1';
  const iso = (when, zone) => {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(when).map(x=>[x.type,x.value]));
    return p.year+'-'+p.month+'-'+p.day;
  };
  // Adhan expects the requested civil day in the Date's local fields,
  // not a timestamp in the location's zone. It emits UTC instants.
  const adhanDay = (key, step=0) => {
    const utc = new Date(key+'T12:00:00Z');
    utc.setUTCDate(utc.getUTCDate()+step);
    const y=utc.getUTCFullYear(),m=utc.getUTCMonth(),d=utc.getUTCDate();
    const local=new Date(y,m,d,12);
    if(local.getFullYear()===y&&local.getMonth()===m&&local.getDate()===d) return local;
    throw new RangeError('Civil day cannot be represented');
  };
  const displayDay = key => new Date(key+'T12:00:00Z');
  const deviceZone=()=>Intl.DateTimeFormat().resolvedOptions().timeZone || base.zone;
  const zoneOk=zone=>{
    if(typeof zone!=='string'||!zone||zone.length>100)return false;
    try{new Intl.DateTimeFormat('en',{timeZone:zone});return true;}catch{return false;}
  };
  const defaults={enabled:false,method:'MuslimWorldLeague',asr:'standard',position:null};
  const parsePrefs=raw=>{
    const value={...defaults,...JSON.parse(raw||'{}')};
    if(!Object.hasOwn(methods,value.method))value.method=defaults.method;
    if(value.asr!=='hanafi')value.asr='standard';
    return value;
  };
  const locOk = p => p && Number.isFinite(p.lat) && Number.isFinite(p.lon) && Math.abs(p.lat)<=90 && Math.abs(p.lon)<=180;
  const times = (p, day, method, asr, step=0) => {
    const a=window.adhan, params=a.CalculationMethod[method]();
    params.madhab = asr==='hanafi' ? a.Madhab.Hanafi : a.Madhab.Shafi;
    const t=new a.PrayerTimes(new a.Coordinates(p.lat,p.lon),adhanDay(day,step),params);
    return Object.keys(names).map(k=>({k,at:t[k]})).filter(x=>Number.isFinite(+x.at));
  };
  function elem(tag, value, attrs={}) {
    const out=document.createElement(tag);
    Object.entries(attrs).forEach(([k,v])=>out.setAttribute(k,v));
    if(value) out.textContent=value;
    return out;
  }
  class PrayerPanel extends HTMLElement {
    static observedAttributes=['day','view','lang'];
    connectedCallback() {
      if(this.body) return;
      this.prefs={...defaults};
      try { this.prefs=parsePrefs(localStorage.getItem(key)); } catch {}
      this.onStorage=event=>{
        if(event.key!==key&&event.key!==null)return;
        try { this.prefs=parsePrefs(localStorage.getItem(key)); }catch{return;}
        this.refreshControls();
      };
      window.addEventListener('storage',this.onStorage);
      this.build();
      this.update();
      this.timer=setInterval(()=>this.update(),15000);
      this.resume=()=>this.update();
      document.addEventListener('visibilitychange',this.resume);
    }
    disconnectedCallback() {
      window.removeEventListener('storage',this.onStorage);
      clearInterval(this.timer);
      document.removeEventListener('visibilitychange',this.resume);
      this.replaceChildren();
      this.body=null;
    }
    attributeChangedCallback(attr,old,value) {
      if(!this.body||old===value) return;
      if(attr==='lang') { const opened=this.body.open; this.build(); this.body.open=opened; }
      this.update();
    }
    get en(){ return this.getAttribute('lang')==='en'; }
    tr(de,en){ return this.en?en:de; }
    save(change) {
      let warning='';
      try {
        this.prefs={...parsePrefs(localStorage.getItem(key)),...change};
        localStorage.setItem(key,JSON.stringify(this.prefs));
      } catch {
        this.prefs={...this.prefs,...change};
        warning=this.tr('Einstellung konnte nicht dauerhaft gespeichert werden.','Setting could not be saved permanently.');
      }
      this.refreshControls();
      this.showNotice(warning);
    }
    refreshControls() {
      const open=this.body.open;
      this.build();
      this.body.open=open;
      this.update();
    }
    showNotice(msg){ this.notice.textContent=msg; }
    build() {
      this.body=elem('details',null,{class:'prayer-card'});
      const summary=elem('summary',null);
      summary.append(elem('strong',this.tr('Gebetszeiten','Prayer times')));
      this.next=elem('span',null,{class:'prayer-next'});
      summary.append(this.next);
      this.body.append(summary);
      const shell=elem('div',null,{class:'prayer-settings'});
      const enabled=elem('input',null,{type:'checkbox'});
      enabled.checked=!!this.prefs.enabled;
      enabled.onchange=()=>{this.save({enabled:enabled.checked});};
      const check=elem('label',null,{class:'checkbox'});
      check.append(enabled,document.createTextNode(this.tr('Gebetszeiten anzeigen','Show prayer times')));
      shell.append(check);
      this.controls=elem('div',null,{class:'prayer-controls'});
      const select=(title,choices,value,fn)=>{
        const label=elem('label',title);
        const select=elem('select',null,{'aria-label':title});
        for(const [key,name] of Object.entries(choices)) select.append(elem('option',name,{value:key}));
        select.value=value;
        select.onchange=()=>fn(select.value);
        label.append(select);
        return label;
      };
      this.controls.append(
        select(this.tr('Berechnung','Calculation method'),methods,this.prefs.method,v=>this.save({method:v})),
        select('Asr',{standard:this.tr('Standard','Standard'),hanafi:'Hanafi'},this.prefs.asr,v=>this.save({asr:v}))
      );
      const actions=elem('div',null,{class:'prayer-buttons'});
      const geo=elem('button',this.tr('Aktuellen Standort verwenden','Use current location'),{type:'button',class:'btn sm'});
      const reset=elem('button','Heidelberg',{type:'button',class:'btn sm'});
      reset.onclick=()=>{this.geoRequest=(this.geoRequest||0)+1;this.save({position:null});};
      geo.onclick=()=>{
        if(!navigator.geolocation){this.showNotice(this.tr('Standort ist nicht verfügbar.','Location is unavailable.'));return;}
        const request=this.geoRequest=(this.geoRequest||0)+1;
        this.showNotice(this.tr('Standort wird ermittelt …','Finding your location …'));
        navigator.geolocation.getCurrentPosition(r=>{
          if(!this.isConnected||request!==this.geoRequest) return;
          const p={lat:Number(r.coords.latitude.toFixed(2)),lon:Number(r.coords.longitude.toFixed(2)),zone:deviceZone()};
          if(!locOk(p)) return;
          this.save({position:p});
        },()=>{
          if(this.isConnected&&request===this.geoRequest) this.showNotice(this.tr('Standort nicht verfügbar. Der bisherige Ort bleibt eingestellt.','Location unavailable. The previous location is still selected.'));
        },{enableHighAccuracy:false,timeout:9000,maximumAge:0});
      };
      actions.append(geo,reset);
      this.controls.append(actions);
      if(locOk(this.prefs.position)) {
        const zoneLabel=elem('label',this.tr('Zeitzone am Standort','Time zone at location'));
        const options=typeof Intl.supportedValuesOf==='function'?Intl.supportedValuesOf('timeZone'):[];
        const zoneList=elem('datalist',null,{id:'prayer-zone-options'});
        for(const z of new Set([deviceZone(),'Europe/Berlin','Asia/Kabul','Asia/Tehran','Asia/Riyadh','UTC',...options]))zoneList.append(elem('option',null,{value:z}));
        const zoneInput=elem('input',null,{type:'text',list:zoneList.id,autocomplete:'off',spellcheck:'false'});
        zoneInput.value=zoneOk(this.prefs.position.zone)?this.prefs.position.zone:deviceZone();
        const apply=elem('button',this.tr('Zeitzone übernehmen','Apply time zone'),{type:'button',class:'btn sm'});
        apply.onclick=()=>{
          const zone=zoneInput.value.trim();
          if(!zoneOk(zone)){this.showNotice(this.tr('Wähle eine gültige Zeitzone, z. B. Asia/Kabul.','Choose a valid time zone, e.g. Asia/Kabul.'));return;}
          let current=this.prefs.position;
          try{current=parsePrefs(localStorage.getItem(key)).position??current;}catch{}
          if(!locOk(current)||current.lat!==this.prefs.position.lat||current.lon!==this.prefs.position.lon){
            this.showNotice(this.tr('Standort wurde in einem anderen Tab geändert.','The location changed in another tab.'));return;
          }
          this.save({position:{...current,zone}});
        };
        zoneLabel.append(zoneInput);
        this.controls.append(zoneLabel,zoneList,apply,elem('small',this.tr('Beim ersten Auswählen wird die Gerätezeitzone vorgeschlagen. Passe sie bei Bedarf an.','The device time zone is suggested initially. Adjust it if needed.')));
      }
      this.place=elem('p',null,{class:'muted small'});
      this.controls.append(this.place);
      this.notice=elem('p',null,{role:'status',class:'muted small'});
      this.controls.append(this.notice);
      this.preview=elem('div',null,{class:'prayer-preview'});
      shell.append(this.controls,this.preview);
      this.body.append(shell);
      this.replaceChildren(this.body);
    }
    update() {
      const active=!!this.prefs.enabled;
      this.controls.hidden=!active;
      this.preview.hidden=!active;
      if(!active){this.next.textContent='';return;}
      const p=locOk(this.prefs.position)?this.prefs.position:base;
      const zone=zoneOk(p.zone)?p.zone:base.zone;
      this.place.textContent=(p===base?'Heidelberg':this.tr('Letzter gewählter Standort','Last selected location'))+' · '+zone+' · '+this.tr('Zeiten lokal berechnet','Times calculated on this device');
      try {
        const now=new Date(),today=iso(now,zone);
        const earliest=[...times(p,today,this.prefs.method,this.prefs.asr),...times(p,today,this.prefs.method,this.prefs.asr,1)].find(x=>x.at>now);
        const format=(at)=>new Intl.DateTimeFormat(this.en?'en-GB':'de-DE',{timeZone:zone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(at);
        const name=k=>this.en&&k==='isha'?'Isha':names[k];
        this.next.textContent=earliest ? this.tr('Nächstes Gebet: ','Next prayer: ')+name(earliest.k)+' · '+(iso(earliest.at,zone)!==today ? this.tr('morgen ','tomorrow ') : '')+format(earliest.at):this.tr('Keine berechenbare Zeit','No calculated time');
        const day=this.getAttribute('view')==='day' && /^\d{4}-\d{2}-\d{2}$/.test(this.getAttribute('day')) ? this.getAttribute('day'):today;
        const table=elem('dl',null,{class:'prayer-times'});
        for(const row of times(p,day,this.prefs.method,this.prefs.asr)) {
          const cell=elem('div');
          cell.append(elem('dt',name(row.k)),elem('dd',format(row.at)));
          table.append(cell);
        }
        const label=displayDay(day).toLocaleDateString(this.en?'en-GB':'de-DE',{timeZone:'UTC',weekday:'long',day:'numeric',month:'long',year:'numeric'});
        this.preview.replaceChildren(elem('strong',label),table,elem('small',this.tr('Berechnete Zeiten können vom Plan deiner Moschee abweichen.','Calculated times may differ from your mosque’s timetable.')));
      } catch {
        this.next.textContent=this.tr('Zeiten nicht verfügbar','Times unavailable');
        this.preview.replaceChildren();
      }
    }
  }
  if(!customElements.get('sd-prayer-times')) customElements.define('sd-prayer-times',PrayerPanel);
})();
