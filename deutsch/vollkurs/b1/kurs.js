'use strict';
for (const form of document.querySelectorAll('.lerncheck')) {
  const feld = [...form.querySelectorAll('fieldset[data-loesung]')];
  const ergebnis = form.querySelector('.ergebnis');
  form.addEventListener('submit', event => {
    event.preventDefault();
    let richtig = 0, offen = 0;
    for (const f of feld) {
      const wahl = f.querySelector('input:checked');
      const feedback = f.querySelector('.feedback');
      if (!wahl) { offen++; feedback.textContent = 'Wähle eine Antwort.'; continue; }
      if (wahl.value === f.dataset.loesung) { richtig++; feedback.textContent = 'Richtig. ' + f.dataset.hinweis; }
      else feedback.textContent = (f.querySelector('audio') || form.dataset.hoeren ? 'Höre noch einmal. ' : 'Lies noch einmal. ') + f.dataset.hinweis;
    }
    ergebnis.textContent = `${richtig} von ${feld.length} richtig.` + (offen ? ` Noch offen: ${offen}.` : '');
  });
  form.addEventListener('reset', () => {
    for (const f of feld) f.querySelector('.feedback').textContent = '';
    ergebnis.textContent = '';
  });
}
for (const b of document.querySelectorAll('.druck')) b.addEventListener('click', () => {
  const papier = [...document.querySelectorAll('details')].filter(el => !el.open);
  papier.forEach(el => { el.open = true; });
  try { window.print(); } finally { papier.forEach(el => { el.open = false; }); }
});
document.addEventListener('play', e => {
  if (e.target.tagName !== 'AUDIO') return;
  for (const a of document.querySelectorAll('audio')) if (a !== e.target) a.pause();
}, true);
const startwahl = document.querySelector('#startwahl');
if (startwahl) {
  const fehler = startwahl.querySelector('#start-fehlt');
  const zweitschrift = startwahl.querySelector('[data-zweitschrift]');
  const routen = [...startwahl.querySelectorAll('[data-route]')];
  startwahl.addEventListener('submit', e => {
    e.preventDefault();
    const wahl = new FormData(startwahl);
    const route = wahl.get('schrift');
    routen.forEach(el => { el.hidden = el.dataset.route !== route; });
    zweitschrift.hidden = !route || !wahl.has('zweitschrift');
    fehler.textContent = route ? '' : 'Wähle eine Antwort bei „Zeichen und Schreiben“.';
  });
  startwahl.addEventListener('reset', () => {
    routen.forEach(el => { el.hidden = true; });
    zweitschrift.hidden = true;
    fehler.textContent = '';
  });
}

const digital = document.querySelector('#digital-training');
if (digital) {
  digital.dataset.ready = "1";
  const name = digital.querySelector('#ueb-name');
  const raum = digital.querySelector('#ueb-raum');
  const tag = digital.querySelector('#ueb-tag');
  const feedback = digital.querySelector('#ueb-feedback');
  digital.addEventListener('input', () => { feedback.textContent = ''; });
  digital.addEventListener('change', () => { feedback.textContent = ''; });
  digital.querySelector('#ueb-check').addEventListener('click', () => {
    const offen = [name, raum, tag].filter(feld => !feld.value.trim());
    if (offen.length) {
      feedback.textContent = 'Noch nicht fertig. Fülle alle drei Felder aus.';
      offen[0].focus();
      return;
    }
    const falsch = [];
    if (name.value.trim().toLowerCase() !== (digital.dataset.name || 'Mila').toLowerCase()) falsch.push('Übungsname');
    if (raum.value !== (digital.dataset.raum || '07')) falsch.push('Raum');
    if (tag.value !== (digital.dataset.tag || 'Dienstag')) falsch.push('Tag');
    feedback.textContent = falsch.length
      ? 'Vergleiche mit der Übungskarte: ' + falsch.join(', ') + '.'
      : 'Alle drei Angaben stimmen. Es wurde nichts gesendet.';
  });
  const leeren = () => { name.value = ''; raum.value = ''; tag.value = ''; };
  digital.querySelector('#ueb-reset').addEventListener('click', () => {
    leeren();
    feedback.textContent = 'Die Felder sind leer.';
    name.focus();
  });
  window.addEventListener('pageshow', () => { leeren(); feedback.textContent = ''; });
}
const a2Formular=document.querySelector('#a2-formular');
if(a2Formular){
 const expected={vorname:['lina','Vorname'],nachname:['berg','Nachname'],code:['t-14','Veranstaltungscode'],tag:['freitag','Wunschtag']};
 const feedback=a2Formular.querySelector('[role=status]');
 a2Formular.addEventListener('submit',e=>{
  e.preventDefault();
  const data=new FormData(a2Formular);
  const fields=Object.entries(expected).filter(([k,[v]])=>String(data.get(k)).trim().toLowerCase()!==v).map(([,row])=>row[1]);
  feedback.textContent=fields.length?'Vergleiche mit der Übungskarte: '+fields.join(', ')+'.':'Alle Pflichtangaben stimmen. Nichts wurde gesendet.';
 });
 a2Formular.addEventListener('reset',()=>{feedback.textContent='';});
}
