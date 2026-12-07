document.querySelectorAll('[data-uebungsformular]').forEach((panel) => {
  const fields = [...panel.querySelectorAll('input[data-expected]')];
  const status = panel.querySelector('[role="status"]');
  const label = (field) => field.labels[0].textContent.trim();
  const normalized = (value) => value.normalize('NFC').trim().replace(/\s+/gu, ' ').toLocaleLowerCase('de');
  const reset = () => {
    fields.forEach((f) => { f.value = ''; f.removeAttribute('aria-invalid'); });
    status.textContent = '';
  };
  panel.addEventListener('input', (e) => {
    e.target.removeAttribute('aria-invalid');
    status.textContent = '';
  });
  panel.querySelector('[data-pruefen]').addEventListener('click', () => {
    const bad = fields.filter(f => normalized(f.value) !== normalized(f.dataset.expected));
    fields.forEach(f => f.setAttribute('aria-invalid', bad.includes(f) ? 'true' : 'false'));
    if (!bad.length) {
      status.textContent = 'Alle vier Angaben stimmen. Es wurde nichts gesendet.';
    } else {
      status.textContent = 'Vergleiche mit der Übungskarte: ' + bad.map(label).join(', ') + '.';
      bad[0].focus();
    }
  });
  panel.querySelector('[data-leeren]').addEventListener('click', () => {
    reset();
    status.textContent = 'Die Felder sind leer.';
    fields[0].focus();
  });
  window.addEventListener('pageshow', reset);
  panel.dataset.ready = '1';
});
