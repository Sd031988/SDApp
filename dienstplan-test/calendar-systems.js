(() => {
  'use strict';
  const storage = 'sdhub-calendar-system-v1';
  const definitions = {
    af: { locale:'fa-AF', calendar:'persian', names:'حمل ثور جوزا سرطان اسد سنبله میزان عقرب قوس جدی دلو حوت' },
    ps: { locale:'ps-AF', calendar:'persian', names:'وری غویی غبرګولی چنګاښ زمری وږی تله لړم لیندۍ مرغومی سلواغه کب' },
    ir: { locale:'fa-IR', calendar:'persian', names:'فروردین اردیبهشت خرداد تیر مرداد شهریور مهر آبان آذر دی بهمن اسفند' },
    hijri: { locale:'ar-SA', calendar:'islamic-umalqura', names:'محرّم صفر|ربيع الأول|ربيع الآخر|جمادى الأولى|جمادى الآخرة|رجب|شعبان|رمضان|شوّال|ذو القعدة|ذو الحجة' }
  };
  definitions.hijri.names=definitions.hijri.names.replace('محرّم صفر','محرّم|صفر');
  const converters = new Map();
  function formatter(mode) {
    const def=definitions[mode];
    if(!def)return null;
    if(!converters.has(def.calendar)) {
      const fmt=new Intl.DateTimeFormat('en',{calendar:def.calendar,numberingSystem:'latn',timeZone:'UTC',year:'numeric',month:'numeric',day:'numeric'});
      if(fmt.resolvedOptions().calendar!==def.calendar)return null;
      converters.set(def.calendar,fmt);
    }
    return converters.get(def.calendar);
  }
  function supported(mode) { try{return !!formatter(mode);}catch{return false;} }
  function parts(mode, iso) {
    const fmt=formatter(mode);
    if(!fmt)return null;
    const d=new Date(iso+'T12:00:00Z');
    const p=Object.fromEntries(fmt.formatToParts(d).map(x=>[x.type,x.value]));
    return { day:+p.day, month:+p.month, year:+p.year };
  }
  const numbers=new Intl.NumberFormat('fa-u-nu-arabext',{useGrouping:false});
  const arabic=new Intl.NumberFormat('ar-u-nu-arab',{useGrouping:false});
  const n=(mode,value)=>(mode==='hijri'?arabic:numbers).format(value);
  function label(mode, iso, style='full') {
    const p=parts(mode,iso);
    if(!p)return '';
    const def=definitions[mode],name=def.names.split(mode==='hijri'?'|':' ')[p.month-1];
    if(style==='day')return n(mode,p.day);
    return (style==='full'?n(mode,p.day)+' ':'')+name+' '+n(mode,p.year);
  }
  function add(iso,k) {
    const d=new Date(iso+'T12:00:00Z');
    d.setUTCDate(d.getUTCDate()+k);
    return d.toISOString().slice(0,10);
  }
  function dates(mode, iso) {
    const p=parts(mode,iso),first=add(iso,1-p.day);
    const list=[];
    for(let i=0;i<31;i++){
      const d=add(first,i),q=parts(mode,d);
      if(q.month!==p.month||q.year!==p.year)break;
      list.push(d);
    }
    return list;
  }
  function move(mode,iso,direction) {
    const current=dates(mode,iso);
    const adjacent=dates(mode,add(direction<0?current[0]:current.at(-1),direction<0?-1:1));
    return adjacent[Math.min(parts(mode,iso).day,adjacent.length)-1];
  }
  const options = Object.keys(definitions).filter(supported);
  const read=()=>{try{const mode=localStorage.getItem(storage);return options.includes(mode)?mode:'greg';}catch{return 'greg';}};
  const write=mode=>{try{localStorage.setItem(storage,mode);return true;}catch{return false;}};
  window.sdCalendarSystems=Object.freeze({options,parts,label,dates,move,read,write});
})();
