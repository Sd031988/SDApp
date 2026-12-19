'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require('node:path').join(__dirname, '../sd-sync.js'), 'utf8');
function boot(local, session, initial) {
    class Store {
        constructor(map) { this.map = map; }
        getItem(k) { return this.map.get(k) ?? null; }
        setItem(k, v) { this.map.set(k, String(v)); }
        removeItem(k) { this.map.delete(k); }
    }
    const localStorage = new Store(local), sessionStorage = new Store(session);
    let change, reloads = 0;
    const writes = [];
    const auth = {
        user: initial, onChange(fn) { change = fn; fn(null, false); },
        loadJSON: async () => null, saveJSON: async (k, v) => { writes.push([auth.user.uid, k, v.json]); }
    };
    const document = { readyState: 'loading', addEventListener() {}, documentElement: {lang:'de',appendChild(){}},
        getElementById() { return null; }, createElement() { return {remove(){}}; } };
    const window = { SD_AUTH: auth, addEventListener() {} };
    vm.runInNewContext(source, {Storage:Store,localStorage,sessionStorage,document,window,location:{reload(){reloads++;}},
        setTimeout(){return 1;},clearTimeout(){}});
    return { storage: localStorage, writes, reloads: () => reloads, login: (u) => { auth.user = u; change(u,true); }, sync: window.SDSync };
}
test('Gastprofil, Konto A und Konto B laden jeweils nur ihre eigenen lokalen Testdaten', async () => {
    const local = new Map([['sdHaushalt', 'Gast-Test']]), ses = new Map();
    const guest = boot(local, ses, null);
    assert.equal(guest.storage.getItem('sdHaushalt'), 'Gast-Test');
    guest.login({uid:'A'}); assert.equal(guest.reloads(),1);
    const a=boot(local,ses,{uid:'A'}); a.login({uid:'A'});
    assert.equal(a.storage.getItem('sdHaushalt'), null);
    await a.sync.abgleichen();
    a.storage.setItem('sdHaushalt','A-Test'); await a.sync.jetzt();
    assert.ok(a.writes.some(w=>w[0]==='A'&&w[2]==='A-Test'));
    a.login({uid:'B'});
    const b=boot(local,ses,{uid:'B'}); b.login({uid:'B'});
    assert.equal(b.storage.getItem('sdHaushalt'), null);
    await b.sync.abgleichen();
    assert.deepEqual(b.writes, []);
    b.login(null);
    const after=boot(local,ses,null); after.login(null);
    assert.equal(after.storage.getItem('sdHaushalt'), 'Gast-Test');
});
test('historische Daten mit alter Kontomarkierung bleiben erhalten und werden nicht neu zugeordnet', async ()=>{
    const local = new Map([['sdHaushalt','Altdaten-Test'], ['sdSyncMeta','{"uid":"alt","k":{}}']]), ses = new Map();
    const guest=boot(local,ses,null);
    assert.equal(guest.storage.getItem('sdHaushalt'), null);
    guest.login({uid:'neu'});
    const account=boot(local,ses,{uid:'neu'}); account.login({uid:'neu'});
    await account.sync.abgleichen();
    assert.equal(local.get('sdHaushalt'),'Altdaten-Test');
    assert.deepEqual(account.writes,[]);
});
