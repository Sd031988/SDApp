(() => {
  'use strict';
  const low=Date.UTC(1800,0,1)/86400000, high=Date.UTC(2199,11,31)/86400000;
  const iso=n=>new Date(n*86400000).toISOString().slice(0,10);
  const normalize=s=>s.trim().replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)-(c<='٩'?0x660:0x6f0)));
  const elt=(tag,text)=>{const e=document.createElement(tag);if(text)e.textContent=text;return e;};
  const formPart=(name,pattern,size)=>{
    const l=elt('label',name), input=elt('input');
    input.type='text';input.inputMode='numeric';input.pattern=pattern;input.maxLength=size;input.required=true;
    l.append(input);return {l,input};
  };
  const lookup=(mode,year,month,day)=>{
    const api=window.sdCalendarSystems;
    if(!Number.isInteger(year)||month<1||month>12||day<1||day>31)return null;
    if(mode==='greg') {
      if(year<1800||year>2199)return null;
      const s=[year,String(month).padStart(2,'0'),String(day).padStart(2,'0')].join('-');
      const d=new Date(s+'T00:00:00Z');
      return Number.isFinite(+d)&&d.toISOString().slice(0,10)===s?s:null;
    }
    const key=(y,m,d)=>y*10000+m*100+d, target=key(year,month,day);
    let lo=low,hi=high;
    while(lo<=hi) {
      const mid=Math.floor((lo+hi)/2),s=iso(mid),p=api.parts(mode,s);
      if(!p)return null;
      const k=key(p.year,p.month,p.day);
      if(k===target)return s;
      if(k<target)lo=mid+1;else hi=mid-1;
    }
    return null;
  };
  class DateConverter extends HTMLElement {
    connectedCallback() {
      if(this.firstChild)return;
      const api=window.sdCalendarSystems, en=this.getAttribute('lang')==='en';
      if(!api)return;
      const tr=(de,english)=>en?english:de;
      const names={greg:tr('Gregorianisch','Gregorian'),af:'Afghanistan · Dari',ps:'Afghanistan · پښتو',ir:tr('Iran · Persisch','Iran · Persian'),hijri:'Hijri · Umm al-Qura'};
      const modes=['greg',...api.options];
      const details=elt('details');details.className='prayer-card date-converter';
      details.append(elt('summary',tr('Datum umrechnen','Convert date')));
      const form=elt('form');form.className='date-converter-form';
      const source=elt('label',tr('Eingabekalender','Input calendar')),select=elt('select');
      for(const m of modes){ const o=elt('option',names[m]);o.value=m;select.append(o); }
      source.append(select);
      const date=elt('div');date.className='date-converter-date';
      const year=formPart(tr('Jahr','Year'),'[0-9٠-٩۰-۹]{1,4}',4), month=formPart(tr('Monat','Month'),'[0-9٠-٩۰-۹]{1,2}',2), day=formPart(tr('Tag','Day'),'[0-9٠-٩۰-۹]{1,2}',2);
      date.append(day.l,month.l,year.l);
      const help=elt('small',tr('Unterstützter Zeitraum: 1800 bis 2199 (gregorianisch). Historische Mondbeobachtungen können von berechneten Hijri-Daten abweichen.','Supported range: 1800 to 2199 (Gregorian). Historical moon sightings may differ from computed Hijri dates.'));
      const convert=elt('button',tr('Umrechnen','Convert'));convert.type='submit';convert.className='btn primary';
      const result=elt('div');result.className='date-converter-result';result.setAttribute('aria-live','polite');
      form.append(source,date,convert,help,result);
      form.oninput=()=>result.replaceChildren();
      select.onchange=()=>{ for(const {input} of [year,month,day]) input.value=''; result.replaceChildren();day.input.focus(); };
      form.onsubmit=e=>{
        e.preventDefault();
        const value=lookup(select.value,...[year,month,day].map(({input})=>Number(normalize(input.value))));
        if(!value) {
          result.replaceChildren(elt('p',tr('Dieses Datum ist ungültig oder liegt außerhalb des unterstützten Zeitraums.','This date is invalid or outside the supported range.')));
          return;
        }
        const when=new Date(value+'T12:00:00Z');
        const weekday=new Intl.DateTimeFormat(en?'en-GB':'de-DE',{timeZone:'UTC',weekday:'long'}).format(when);
        const greg=new Intl.DateTimeFormat(en?'en-GB':'de-DE',{timeZone:'UTC',day:'numeric',month:'long',year:'numeric'}).format(when);
        const list=elt('dl');
        for(const m of modes) {
          const label=elt('dt',names[m]),valueLabel=elt('dd',m==='greg'?greg:api.label(m,value));
          valueLabel.dir='auto';list.append(label,valueLabel);
        }
        result.replaceChildren(elt('strong',weekday),list);
      };
      details.append(form);this.append(details);
    }
  }
  customElements.define('sd-date-converter',DateConverter);
})();
