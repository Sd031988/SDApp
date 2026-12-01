const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const html = fs.readFileSync(path.join(__dirname, '../assistent/index.html'), 'utf8');
const start = html.indexOf('        async function* lotseAntwortStream(');
const end = html.indexOf('        async function antworteMitLlama(', start);
assert.ok(start >= 0 && end > start, 'Recovery helper must exist');
const makeStream = new Function('llama', 'LM', 'modellImSpeicher', 'llamaModellId', 'starteLlama', 't', html.slice(start, end) + '\nreturn lotseAntwortStream;');
const missing = () => new Error('ModelNotLoadedError: Model not loaded before trying to complete');
const chunk = { choices: [{ delta: { content: 'OK' } }] };
const engine = mode => ({ chat: { completions: { create: async () => {
    if (mode === 'create-error') throw missing();
    if (mode === 'unrelated') throw new Error('unrelated');
    return (async function* () {
        if (mode === 'stream-error') throw missing();
        yield chunk;
        if (mode === 'partial-error') throw missing();
    })();
} } } });
const cases = [
    ['creation failure', 'create-error', true, 'ok', 1, false, 'OK'],
    ['stream failure before output', 'stream-error', true, 'ok', 1, false, 'OK'],
    ['partial answer is not duplicated', 'partial-error', true, 'ok', 0, true, 'OK'],
    ['cache missing means no new download', 'create-error', false, 'ok', 0, true, ''],
    ['repeated failure is bounded', 'create-error', true, 'create-error', 1, true, ''],
    ['healthy model needs no restart', 'ok', true, 'ok', 0, false, 'OK'],
    ['unrelated failure is not retried', 'unrelated', true, 'ok', 0, true, '']
];
for (const [name, mode, cached, replacement, expectedRestarts, expectedError, expectedText] of cases) {
    test(name, async () => {
        const llama = { engine: engine(mode), modellId: 'cached' };
        let restarts = 0;
        const stream = makeStream(llama, { anfrageZusatz: () => ({}) }, async () => cached, () => 'cached', async (auto, fresh) => {
            assert.equal(auto, false);
            assert.equal(fresh, true);
            restarts++;
            llama.engine = engine(replacement);
        }, key => key);
        let text = '', failure;
        try {
            for await (const part of stream({ messages: [] })) text += part.choices[0].delta.content;
        } catch (error) { failure = error; }
        assert.equal(Boolean(failure), expectedError);
        assert.equal(restarts, expectedRestarts);
        assert.equal(text, expectedText);
    });
}
