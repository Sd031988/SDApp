const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');
const src = fs.readFileSync(path.join(__dirname, '../sd-ki.js'), 'utf8');
const storage = () => {
    const m = new Map();
    return {getItem: k => m.get(k) ?? null, setItem: (k,v) => m.set(k,v), removeItem: k => m.delete(k)};
};
function fixture(fetch) {
    const window = {};
    const localStorage = storage(), sessionStorage = storage();
    vm.runInNewContext(src.replace(/\}\)\(\);\s*$/, 'window.testKeys={onlineKey,schluesselBoxHtml,verbindeSchluesselBox};})();'),
        {window, URL, setTimeout:()=>0, location:{href:'https://example.test/'}, localStorage, sessionStorage, document: {documentElement: {lang:'de'}}, fetch});
    return {window, localStorage, sessionStorage};
}
test('legacy keys are ignored; new keys stay in the tab session and out of rendered HTML', () => {
    const {window,localStorage,sessionStorage} = fixture();
    for (const [provider,name] of [['openai','sdOpenAiApiKey'],['claude','sdClaudeApiKey'],['gemini','biGeminiApiKey']]) {
        const {onlineKey,schluesselBoxHtml,verbindeSchluesselBox} = window.testKeys;
        localStorage.setItem(name, 'synthetic-legacy-key');
        assert.equal(onlineKey(provider), '');
        const field={value:'synthetic-tab-key'}, button={}, status={};
        const controls = {'[data-status]':status,'[data-speichern]':button,['#sdki-key-'+provider]:field};
        verbindeSchluesselBox({querySelector: k => controls[k]},provider);
        button.onclick();
        assert.equal(localStorage.getItem(name), null);
        assert.equal(sessionStorage.getItem(name), 'synthetic-tab-key');
        assert.equal(field.value,'');
        assert.doesNotMatch(schluesselBoxHtml(provider), /synthetic|data-dauerhaft/);
        button.onclick();
        assert.equal(onlineKey(provider),'');
    }
});
test('provider failures cannot expose a key echoed in an error; request rejects redirects', async () => {
    const {window,sessionStorage} = fixture(async (url, opts) => {
        assert.equal(url,'https://api.openai.com/v1/responses');
        assert.equal(opts.redirect,'error');
        assert.equal(opts.headers.Authorization,'Bearer synthetic-tab-key');
        return {ok:false,status:500,json:async()=>({error:{message:'failure synthetic-tab-key'}})};
    });
    sessionStorage.setItem('sdOpenAiApiKey','synthetic-tab-key');
    await assert.rejects(window.sdKi.onlineSchreibe('dummy', {}, 'openai'), err => /500/.test(err.message) && !err.message.includes('synthetic'));
});
