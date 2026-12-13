/* SD Lotze: local provider foundation. No automatic network calls or tool execution.
 * The protected agent must explicitly integrate this module before release. */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = factory;
  else root.SDLotzeLocal = factory(root);
})(typeof window !== 'undefined' ? window : globalThis, function (env) {
  'use strict';
  const PC_URL = 'http://localhost:8765/';
  let busy = false;

  function libraries() {
    const ki = env.sdKi;
    const lm = env.SDLotseModelle;
    if (!ki || !lm) throw new Error('Lokale KI-Bibliothek fehlt. Bitte die Seite neu laden.');
    return { ki, lm };
  }

  async function browserStatus() {
    const { ki, lm } = libraries();
    const gpu = await ki.pruefeGeraet();
    const usable = gpu.ok ? lm.NACH_GROESSE.filter(key => lm.erlaubt(key, gpu)) : [];
    const recommendation = usable.length ? lm.empfehlung(gpu) : null;
    return {
      available: usable.length > 0,
      reason: gpu.ok ? (usable.length ? null : 'Kein geeignetes Modell verfügbar.') : gpu.grund,
      recommendation: usable.includes(recommendation) ? recommendation : null,
      selected: usable.length ? lm.variante(lm.gewaehlteEinstellung(), gpu) : null,
      models: usable.map(key => ({
        key, name: lm.KATALOG[key].name, id: lm.modellId(key, gpu),
        estimatedMB: lm.speicherBedarf(key, gpu)
      }))
    };
  }

  // This is a read-only connectivity check, invoked by the UI on request.
  // Never transmit prompts, credentials, or project data to this endpoint.
  async function pcStatus() {
    const controller = new env.AbortController();
    const timer = env.setTimeout(() => controller.abort(), 2500);
    try {
      const response = await env.fetch(PC_URL + '__vom_hub', {
        method: 'POST', credentials: 'omit', redirect: 'error',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ aktion: 'ping' }), signal: controller.signal
      });
      const data = response.ok ? await response.json() : null;
      return { reachable: !!(data && data.ok === true), url: PC_URL };
    } catch (_) {
      return { reachable: false, url: PC_URL };
    } finally {
      env.clearTimeout(timer);
    }
  }

  // User starts setup once; existing SD Lotse handles download confirmation,
  // progress and persistence. No silent download or fallback to online AI.
  async function prepare() {
    if (busy) throw new Error('Die lokale KI bearbeitet bereits einen Auftrag.');
    const { ki, lm } = libraries();
    busy = true;
    try {
      const status = await browserStatus();
      if (!status.available) throw new Error(status.reason || 'Lokale KI nicht verfügbar.');
      const engine = await ki.bereitmachen();
      const id = ki.modellIdFuerEngine(engine);
      const model = lm.keyVonId(id);
      if (!model) throw new Error('Das geladene lokale Modell konnte nicht bestätigt werden.');
      return { ready: true, model, provider: 'browser-local' };
    } finally {
      busy = false;
    }
  }

  // Text/plan generation only. Tool use must remain in the protected
  // agent's permission-checked executor; never evaluate returned text.
  async function plan(task, options = {}) {
    if (typeof task !== 'string' || !task.trim() || task.length > 4000) {
      throw new Error('Bitte einen Auftrag mit 1 bis 4000 Zeichen eingeben.');
    }
    if (busy) throw new Error('Die lokale KI bearbeitet bereits einen Auftrag.');
    const { ki } = libraries();
    busy = true;
    try {
      const status = await browserStatus();
      if (!status.available) throw new Error(status.reason || 'Lokale KI nicht verfügbar.');
      const text = await ki.lotseSchreibe(task.trim(), {
        system: 'Erstelle einen kurzen, konkreten Arbeitsplan auf Deutsch. Nenne benötigte Werkzeuge und Freigaben nur als Vorschläge. Behaupte nicht, dass Schritte schon ausgeführt wurden. Führe keine Werkzeuge aus.',
        maxTokens: 700,
        onToken: typeof options.onToken === 'function' ? options.onToken : undefined
      });
      if (typeof text !== 'string' || !text.trim()) throw new Error('Keine lokale Antwort erhalten.');
      return { provider: 'browser-local', text: text.trim(), executed: false };
    } finally {
      busy = false;
    }
  }

  return Object.freeze({ browserStatus, pcStatus, prepare, plan, PC_URL });
});
