const test = require('node:test');
const assert = require('node:assert/strict');
const factory = require('../agent/local-ki.js');
function setup({ gpu = { ok: true, f16: true }, write = async () => '1. Projekt prüfen', fetch, loaded = 'small' } = {}) {
  const calls = [];
  let prepares = 0;
  const env = {
    sdKi: { bereitmachen: async () => { prepares++; return { id: loaded + '-MLC' }; }, modellIdFuerEngine: e => e.id, pruefeGeraet: async () => gpu, lotseSchreibe: async (...args) => { calls.push(args); return write(...args); } },
    SDLotseModelle: {
      NACH_GROESSE: ['small', 'big'], KATALOG: { small: { name: 'Small' }, big: { name: 'Big' } },
      erlaubt: key => key === 'small', empfehlung: () => 'small', variante: () => 'small',
      gewaehlteEinstellung: () => 'auto', modellId: key => key + '-MLC', keyVonId: id => id.replace('-MLC', ''), speicherBedarf: () => 800
    },
    AbortController, setTimeout, clearTimeout,
    fetch: fetch || (() => { throw Error('unexpected network call'); })
  };
  return { api: factory(env), calls, prepares: () => prepares };
}
test('only suitable local models, no network', async () => {
  const { api } = setup();
  const status = await api.browserStatus();
  assert.equal(status.available, true);
  assert.equal(status.recommendation, 'small');
  assert.deepEqual(status.models.map(m => m.key), ['small']);
});
test('unsupported WebGPU blocks generation', async () => {
  const { api, calls } = setup({ gpu: { ok: false, grund: 'WebGPU fehlt' } });
  assert.equal((await api.browserStatus()).available, false);
  await assert.rejects(api.plan('Test'), /WebGPU fehlt/);
  assert.equal(calls.length, 0);
});
test('plan uses only local writer and never claims execution', async () => {
  const { api, calls } = setup();
  const result = await api.plan('  Programm bauen  ');
  assert.deepEqual(result, { provider: 'browser-local', text: '1. Projekt prüfen', executed: false });
  assert.equal(calls[0][0], 'Programm bauen');
  assert.match(calls[0][1].system, /Führe keine Werkzeuge aus/);
});
test('invalid inputs rejected', async () => {
  const { api, calls } = setup();
  await assert.rejects(api.plan('  '));
  await assert.rejects(api.plan('x'.repeat(4001)));
  assert.equal(calls.length, 0);
});
test('concurrent generation is rejected and error releases lock', async () => {
  let fail;
  const { api } = setup({ write: () => new Promise((_, reject) => { fail = reject; }) });
  const first = api.plan('first');
  await assert.rejects(api.plan('second'), /bereits/);
  await Promise.resolve();
  fail(new Error('model failure'));
  await assert.rejects(first, /model failure/);
  const third = api.plan('third');
  await Promise.resolve();
  await Promise.resolve();
  fail(new Error('next failure'));
  await assert.rejects(third, /next failure/);
});
test('PC ping is fixed loopback, read-only and sends no credentials', async () => {
  const { api } = setup({ fetch: async (url, opts) => {
    assert.equal(url, 'http://localhost:8765/__vom_hub');
    assert.equal(opts.credentials, 'omit');
    assert.equal(opts.redirect, 'error');
    assert.deepEqual(JSON.parse(opts.body), { aktion: 'ping' });
    return { ok: true, json: async () => ({ ok: true }) };
  } });
  assert.equal((await api.pcStatus()).reachable, true);
});
test('failed connection is not treated as installed Ollama', async () => {
  const { api } = setup({ fetch: async () => { throw Error('offline'); } });
  assert.deepEqual(await api.pcStatus(), { reachable: false, url: 'http://localhost:8765/' });
});

test('setup only on explicit call and local model ready', async () => {
  const { api, prepares } = setup();
  await api.browserStatus();
  assert.equal(prepares(), 0);
  assert.deepEqual(await api.prepare(), { ready: true, model: 'small', provider: 'browser-local' });
  assert.equal(prepares(), 1);
});
test('setup does not run on unsupported hardware', async () => {
  const { api, prepares } = setup({ gpu: { ok: false, grund: 'WebGPU fehlt' } });
  await assert.rejects(api.prepare(), /WebGPU fehlt/);
  assert.equal(prepares(), 0);
});

test('setup reports actual loaded model even if preference changed', async () => {
  const { api } = setup({ loaded: 'big' });
  assert.equal((await api.browserStatus()).selected, 'small');
  assert.equal((await api.prepare()).model, 'big');
});
