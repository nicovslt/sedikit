'use strict';
// Sedikit-sedikit · ai.js — Gemini (texte), voix (Gemini, Google Cloud, navigateur), micro : dictée et prononciation.
(window.SEDIKIT_PARTS = window.SEDIKIT_PARTS || {}).ai = '26';

/* ================= Gemini : texte ================= */
function httpErr(status, j) {
  const m = (j && j.error && j.error.message) || '';
  let e;
  if (status === 429) e = new Error('Quota gratuit de Gemini atteint pour l’instant. Réessaie dans une minute ou demain.');
  else if (status === 404) e = new Error('Modèle introuvable pour ta clé. Touche « Vérifier » dans les réglages.');
  else if (status === 400 || status === 403) e = new Error('Requête refusée par Google : ' + (m || 'vérifie ta clé API.'));
  else if (status >= 500) e = new Error('Gemini est surchargé ou indisponible (' + status + (m ? ' : ' + m : '') + '). Réessaie dans un instant.');
  else e = new Error('Erreur ' + status + (m ? ' : ' + m : ''));
  e.status = status;
  if (status === 429) {
    const raw = JSON.stringify(j || {});
    e.daily = /per_?day|perday/i.test(raw);
    const rd = /"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/.exec(raw); if (rd) e.retryMs = Math.ceil(+rd[1] * 1000);
  }
  return e;
}
const short = m => String(m).replace('models/', '');
function errMsg(e) {
  if (!e) return 'Erreur inconnue.';
  if (e.message === 'NOKEY') return 'Ajoute ta clé API Gemini dans les réglages.';
  if (e.name === 'AbortError') return 'Gemini ne répond pas (délai dépassé). Réessaie, ou choisis un autre modèle dans les réglages.';
  if (e.name === 'TypeError') return 'Pas de connexion à Google. Vérifie ta connexion internet.';
  return e.message;
}
async function gemini(model, body, timeoutMs = 25000) {
  const ctrl = new AbortController(), timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    countUse(model);
    const r = await fetch(API + model + ':generateContent', {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': st.settings.apiKey }, body: JSON.stringify(body), signal: ctrl.signal
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw httpErr(r.status, j);
    return j;
  } finally { clearTimeout(timer); }
}
// Réflexion réduite au minimum : c’est elle qui rendait les réponses lentes
function thinkVariants(model) {
  if (/gemini-2\.5/.test(model)) return [{ thinkingBudget: /pro/.test(model) ? 128 : 0 }, null];
  if (/gemini-([3-9]|\d\d)/.test(model)) return [{ thinkingLevel: 'minimal' }, { thinkingLevel: 'low' }, null];
  return [null];
}
async function aiCall(model, prompt, schema, system) {
  const vars = thinkVariants(model);
  for (let i = st.settings.thinkVariant[model] || 0; i < vars.length; i++) {
    const gc = { responseMimeType: 'application/json', responseSchema: schema, temperature: 0.9 };
    if (vars[i]) gc.thinkingConfig = vars[i];
    try {
      const j = await gemini(model, { systemInstruction: { parts: [{ text: (system || systemText()) + (system ? langOverride() : '') }] }, contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: gc });
      if ((st.settings.thinkVariant[model] || 0) !== i) { st.settings.thinkVariant[model] = i; saveSettings(); }
      return j;
    } catch (e) {
      if (e.status === 400 && vars[i] && i < vars.length - 1) continue;
      throw e;
    }
  }
}
// Essaie le modèle choisi, puis bascule sur un autre si Google est surchargé
// Suivi local de la consommation (le quota gratuit repart à zéro à 9 h, heure belge)
function usage() {
  if (!st.usage || st.usage.day !== quotaDay()) st.usage = { day: quotaDay(), n: {}, bg: 0 };
  return st.usage;
}
function countUse(model, bg) {
  const u = usage(); u.n[model] = (u.n[model] || 0) + 1; if (bg) u.bg++;
  DB.put('meta', { k: 'usage', v: u }).catch(() => {}); renderUsage();
}
function renderUsage() {
  const el = $('#usageLine'); if (!el) return;
  const u = usage(), parts = Object.entries(u.n).sort((a, b) => b[1] - a[1]).map(([m, n]) => `${short(m)} : ${n}`);
  const blocked = Object.keys(st.settings.quotaHit || {}).filter(k => !quotaOk(k)).map(k => short(k.replace(/^txt:/, '')));
  el.textContent = (parts.length ? `Demandes à Gemini depuis 9 h : ${parts.join(', ')}, dont ${u.bg} préparées à l’avance.` : 'Aucune demande à Gemini depuis 9 h.')
    + (blocked.length ? ` Quota épuisé pour l’instant : ${blocked.join(', ')}.` : '');
}
const BG_CAP = 30; // préparations à l’avance par jour, pour garder le quota pour ce que tu demandes toi-même
// opts.bg : tâche de fond (traductions préparées à l’avance, alternatives) : un seul modèle, aucune attente, plafond quotidien
async function aiJSON(prompt, schema, fast, system, opts = {}) {
  if (!st.settings.apiKey) throw new Error('NOKEY');
  if (!st.settings.textModel) await detectModels(true);
  const first = (fast && st.settings.dictModel) || st.settings.textModel;
  const others = ((st.settings.modelList && st.settings.modelList.text) || []).filter(m => m !== first && !/pro/.test(m));
  const tryList = opts.bg ? [first] : [first].concat(others);
  if (opts.bg && usage().bg >= BG_CAP) throw Object.assign(new Error('Plafond des préparations atteint.'), { status: 429, daily: true });
  let lastErr = null, allDaily = true;
  for (const m of tryList) {
    if (!quotaOk('txt:' + m)) { lastErr = lastErr || Object.assign(new Error('quota'), { status: 429, daily: st.settings.quotaHit['txt:' + m] === quotaDay() }); allDaily = allDaily && lastErr.daily; continue; }
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        if (opts.bg) usage().bg++;
        const j = await aiCall(m, prompt, schema, system);
        const txt = ((j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || []).filter(p => !p.thought).map(p => p.text || '').join('');
        let out;
        try { out = JSON.parse(txt.replace(/```json|```/g, '').trim()); }
        catch (e) { const err = new Error('La réponse de Gemini était incomplète. Réessaie.'); err.status = 502; throw err; }
        if (m !== first && !opts.bg) toast(`Quota de ${short(first)} épuisé : réponse fournie par ${short(m)}.`);
        return out;
      } catch (e) {
        lastErr = e;
        if (e.status === 429 && !e.daily && !opts.bg && attempt < 2 && (e.retryMs || 0) <= 30000) {
          const wait = Math.max(3000, e.retryMs || 12000);
          toast(`Gemini est très sollicité : nouvel essai dans ${Math.round(wait / 1000)} s…`);
          await sleep(wait); continue;
        }
        if (e.status === 429) { markQuota('txt:' + m, e); allDaily = allDaily && !!e.daily; renderUsage(); break; }
        if (e.status >= 500 && attempt === 0 && !opts.bg) { await sleep(1200); continue; }
        allDaily = false; break;
      }
    }
    if (!(lastErr.status >= 500 || lastErr.status === 429 || lastErr.name === 'AbortError')) throw lastErr;
  }
  if (lastErr && lastErr.status === 429) {
    throw Object.assign(new Error(allDaily
      ? 'Quota gratuit du jour atteint pour tous tes modèles Gemini. Tout refonctionnera demain à 9 h. Ce que tu as fait est conservé : tu pourras relancer la demande.'
      : 'Gemini est très sollicité en ce moment. Réessaie dans une minute.'), { status: 429, daily: allDaily });
  }
  throw lastErr;
}
// Par défaut, le modèle « lite » partout : bien plus rapide, largement suffisant ici
function pickModelDefaults(text, force) {
  const lite = text.find(n => /flash-lite/.test(n) && !/preview|exp/.test(n)) || text.find(n => /flash-lite/.test(n)) || text[0] || '';
  if (force || !text.includes(st.settings.textModel)) st.settings.textModel = lite;
  if (force || !text.includes(st.settings.dictModel)) st.settings.dictModel = lite;
  st.settings.modelsV = 2;
}
function textScore(n) {
  const v = parseFloat((n.match(/gemini-(\d+(?:\.\d+)?)/) || [0, 0])[1]);
  return v * 10 + (/flash/.test(n) ? 5 : 0) - (/lite/.test(n) ? 3 : 0) - (/preview|exp/.test(n) ? 8 : 0) - (/pro/.test(n) ? 12 : 0);
}
async function detectModels(silent) {
  if (!st.settings.apiKey) throw new Error('NOKEY');
  const r = await fetch(API + 'models?pageSize=1000', { headers: { 'x-goog-api-key': st.settings.apiKey } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw httpErr(r.status, j);
  const all = (j.models || []).filter(m => (m.supportedGenerationMethods || []).includes('generateContent')).map(m => m.name);
  const tts = all.filter(n => /tts/i.test(n));
  const text = all.filter(n => /gemini/i.test(n) && !/tts|image|live|audio|embed|vision|learnlm|robotics|computer|thinking-exp/i.test(n))
    .sort((a, b) => textScore(b) - textScore(a));
  const liveScore = n => parseFloat((n.match(/gemini-(\d+(?:\.\d+)?)/) || [0, 0])[1]) * 10 + (/live/.test(n) ? 5 : 0) - (/preview|exp/.test(n) ? 3 : 0);
  const live = (j.models || []).filter(m => (m.supportedGenerationMethods || []).includes('bidiGenerateContent') && !/translat|music|lyria/i.test(m.name))
    .map(m => m.name).sort((a, b) => liveScore(b) - liveScore(a));
  st.settings.modelList = { text, tts, live };
  if (live.length && !live.includes(st.settings.liveModel)) st.settings.liveModel = live[0];
  pickModelDefaults(text, st.settings.modelsV !== 2);
  if (tts.length && !tts.includes(st.settings.ttsModel)) st.settings.ttsModel = tts.find(n => /3\.8-flash-tts$/.test(n)) || tts[0];
  saveSettings(); fillModelSelects();
  if (!silent) return { text: text.length, tts: tts.length };
}


/* ================= Gemini : voix ================= */
const audioEl = new Audio();
let audioUrl = null, playingBtn = null;
let audioCtx = null, streamSources = [], streamToken = 0;
function ensureCtx() {
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
  } catch (e) { audioCtx = null; }
  return audioCtx;
}
function stopStream() { streamToken++; streamSources.forEach(x => { try { x.stop(); } catch (e) {} }); streamSources = []; }
// Joue les morceaux d’audio au fur et à mesure qu’ils arrivent
function makeStreamPlayer(token) {
  const ctx = ensureCtx(); if (!ctx) return null;
  let next = 0, carry = null;
  return {
    played: false,
    push(bytes, rate) {
      if (token !== streamToken) return;
      let b = bytes;
      if (carry) { const m = new Uint8Array(carry.length + b.length); m.set(carry); m.set(b, carry.length); b = m; carry = null; }
      if (b.length % 2) { carry = b.slice(b.length - 1); b = b.slice(0, b.length - 1); }
      const n = b.length / 2; if (!n) return;
      const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
      const ab = ctx.createBuffer(1, n, rate), ch = ab.getChannelData(0);
      for (let i = 0; i < n; i++) ch[i] = dv.getInt16(i * 2, true) / 32768;
      const src = ctx.createBufferSource(); src.buffer = ab; src.connect(ctx.destination);
      const at = Math.max(ctx.currentTime + 0.04, next); src.start(at); next = at + ab.duration;
      streamSources.push(src); this.played = true;
    }
  };
}
function stopAudio() {
  audioEl.pause(); stopStream();
  try { if (speechSynthesis.speaking || speechSynthesis.pending) speechSynthesis.cancel(); } catch (e) {}
  if (playingBtn) { playingBtn.classList.remove('loading'); playingBtn = null; }
}
function voiceFor(text) {
  if (st.settings.voice !== 'alterner') return st.settings.voice;
  return VOICES[hashStr(text) % VOICES.length].n;
}
function pcmToWav(bytes, rate) {
  const buf = new ArrayBuffer(44 + bytes.length), v = new DataView(buf);
  const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); v.setUint32(4, 36 + bytes.length, true); w(8, 'WAVE'); w(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  w(36, 'data'); v.setUint32(40, bytes.length, true);
  new Uint8Array(buf, 44).set(bytes);
  return buf;
}
function ttsBodies(text, voice, style) {
  const gen = sc => ({ responseModalities: ['AUDIO'], speechConfig: sc });
  return [
    { contents: [{ role: 'user', parts: [{ text, speechMetadata: { style } }] }], generationConfig: gen({ languageCode: 'id-ID', voiceConfig: { voice } }) },
    { contents: [{ role: 'user', parts: [{ text }] }], generationConfig: gen({ languageCode: 'id-ID', voiceConfig: { voice } }) },
    { contents: [{ role: 'user', parts: [{ text }] }], generationConfig: gen({ languageCode: 'id-ID', voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } }) },
    { contents: [{ role: 'user', parts: [{ text }] }], generationConfig: gen({ voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } }) }
  ];
}
async function ttsFetch(text, voice, style, model) {
  const bodies = ttsBodies(text, voice, style);
  let j;
  for (let i = st.settings.ttsVariant[model] || 0; i < bodies.length; i++) {
    try {
      j = await gemini(model, bodies[i], 10000);
      if (st.settings.ttsVariant[model] !== i) { st.settings.ttsVariant[model] = i; saveSettings(); }
      break;
    } catch (e) { if (e.status === 400 && i < bodies.length - 1) continue; throw e; }
  }
  const parts = (j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || [];
  const p = parts.find(x => x.inlineData);
  if (!p) throw new Error('Gemini n’a pas renvoyé d’audio. Essaie un autre modèle de voix dans les réglages.');
  const bin = atob(p.inlineData.data), bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const mime = p.inlineData.mimeType || '';
  if (/wav|mpeg|mp3|ogg/i.test(mime)) return { buf: bytes.buffer, type: mime };
  const rm = /rate=(\d+)/.exec(mime);
  return { buf: pcmToWav(bytes, rm ? +rm[1] : 24000), type: 'audio/wav' };
}
function b64bytes(b64) { const bin = atob(b64 || ''), out = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i); return out; }
function stripWav(b) {
  if (b.length > 12 && b[0] === 82 && b[1] === 73 && b[2] === 70 && b[3] === 70) {
    for (let i = 12; i < Math.min(b.length - 8, 200); i++) if (b[i] === 100 && b[i + 1] === 97 && b[i + 2] === 116 && b[i + 3] === 97) return b.subarray(i + 8);
  }
  return b;
}
async function ttsStream(text, voice, style, model, onPcm) {
  if (!window.ReadableStream || !('body' in Response.prototype)) { const e = new Error('stream'); e.noStream = true; throw e; }
  const bodies = ttsBodies(text, voice, style);
  const known = st.settings.ttsVariant[model] !== undefined; // format déjà validé : un refus vient alors du mode continu
  for (let i = st.settings.ttsVariant[model] || 0; i < bodies.length; i++) {
    const ctrl = new AbortController(); let timer = setTimeout(() => ctrl.abort(), 8000);
    try {
      countUse(model);
      const r = await fetch(API + model + ':streamGenerateContent?alt=sse', {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': st.settings.apiKey }, body: JSON.stringify(bodies[i]), signal: ctrl.signal
      });
      if (!r.ok) { let j = await r.json().catch(() => ({})); if (Array.isArray(j)) j = j[0] || {}; throw httpErr(r.status, j); }
      if (st.settings.ttsVariant[model] !== i) { st.settings.ttsVariant[model] = i; saveSettings(); }
      const reader = r.body.getReader(), dec = new TextDecoder();
      let buf = '', rate = 24000, total = 0; const chunks = [];
      const handle = ev => {
        const data = ev.split('\n').filter(l => l.startsWith('data:')).map(l => l.slice(5).trim()).join('');
        if (!data) return;
        let j; try { j = JSON.parse(data); } catch (e) { return; }
        if (j.error) throw httpErr(j.error.code || 500, j);
        const parts = (j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || [];
        parts.forEach(p => {
          if (!p.inlineData) return;
          const rm = /rate=(\d+)/.exec(p.inlineData.mimeType || ''); if (rm) rate = +rm[1];
          const bytes = stripWav(b64bytes(p.inlineData.data)); if (!bytes.length) return;
          if (!total) { clearTimeout(timer); timer = setTimeout(() => ctrl.abort(), 30000); }
          chunks.push(bytes); total += bytes.length; onPcm(bytes, rate);
        });
      };
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true }).replace(/\r/g, '');
        let k; while ((k = buf.indexOf('\n\n')) >= 0) { handle(buf.slice(0, k)); buf = buf.slice(k + 2); }
      }
      if (buf.trim()) handle(buf);
      if (!total) throw new Error('Gemini n’a pas renvoyé d’audio.');
      const all = new Uint8Array(total); let o = 0; chunks.forEach(c => { all.set(c, o); o += c.length; });
      return { bytes: all, rate };
    } catch (e) {
      if (e.status === 400 && !known && i < bodies.length - 1) continue;
      throw e;
    } finally { clearTimeout(timer); }
  }
}
function playBuf(rec) {
  if (audioUrl) URL.revokeObjectURL(audioUrl);
  audioUrl = URL.createObjectURL(new Blob([rec.buf], { type: rec.type }));
  audioEl.src = audioUrl;
  audioEl.defaultPlaybackRate = audioEl.playbackRate = rec.native ? 1 : (+st.settings.speed || 1);
  try { audioEl.preservesPitch = true; } catch (e) {}
  return audioEl.play();
}
// Voix du navigateur : on choisit la plus naturelle disponible, un peu ralentie
function browserVoices() {
  try { return speechSynthesis.getVoices().filter(x => /^id/i.test(x.lang)); } catch (e) { return []; }
}
function bestBrowserVoice() {
  const v = browserVoices(); if (!v.length) return null;
  return v.find(x => x.name === st.settings.browserVoice) || v.find(x => /natural|online|neural|premium|enhanced/i.test(x.name)) || v.find(x => /google/i.test(x.name)) || v[0];
}
function speakBrowser(text) {
  if (!('speechSynthesis' in window)) return false;
  const v = bestBrowserVoice(); if (!v) return false;
  if (speechSynthesis.speaking || speechSynthesis.pending) speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text); u.lang = 'id-ID'; u.voice = v; u.rate = +st.settings.browserRate || 0.85;
  speechSynthesis.speak(u);
  return true;
}
// Google Cloud Text-to-Speech : mêmes voix (Chirp 3 HD), 1 million de caractères gratuits par mois
async function cloudTts(text, voice) {
  const ctrl = new AbortController(), timer = setTimeout(() => ctrl.abort(), 20000);
  try {
    const r = await fetch('https://texttospeech.googleapis.com/v1/text:synthesize?key=' + encodeURIComponent(st.settings.cloudKey), {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ctrl.signal,
      body: JSON.stringify({ input: { text }, voice: { languageCode: 'id-ID', name: 'id-ID-Chirp3-HD-' + voice }, audioConfig: { audioEncoding: 'MP3' } })
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw httpErr(r.status, j);
    const bin = atob(j.audioContent || ''), bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    if (!bytes.length) throw new Error('Google Cloud n’a pas renvoyé d’audio.');
    return { buf: bytes.buffer, type: 'audio/mpeg' };
  } finally { clearTimeout(timer); }
}
// Quota épuisé : on mémorise jusqu’à la remise à zéro (minuit heure du Pacifique, soit 9 h en Belgique)
function quotaDay() { return new Date(Date.now() - 8 * 3600000).toISOString().slice(0, 10); }
// Voix indisponible : jusqu’à la remise à zéro du quota journalier, ou quelques minutes pour une limite passagère
const quotaOk = id => { const v = st.settings.quotaHit[id]; return !(v === quotaDay() || (typeof v === 'number' && Date.now() < v)); };
function markQuota(id, e) {
  st.settings.quotaHit[id] = e && e.status === 429 && e.daily !== false ? quotaDay() : Date.now() + (e && e.status === 429 ? 60000 : 180000);
  saveSettings();
}
const unavailable = e => e && (e.status === 429 || e.status >= 500 || e.name === 'AbortError' || e.name === 'TypeError');
function ttsModels() {
  const list = (st.settings.modelList && st.settings.modelList.tts) || [];
  const order = [st.settings.ttsModel].concat(list.filter(m => m !== st.settings.ttsModel && /3\.\d+-flash(-lite)?-tts/.test(m)));
  return [...new Set(order.filter(Boolean))];
}
// Préchargement (uniquement avec Google Cloud, dont le quota est large) : le son est prêt avant qu’on touche ▶
const inflight = new Map();
function cloudFetchCached(text, voice) {
  const key = ['cloud', voice, text].join('|');
  if (inflight.has(key)) return inflight.get(key);
  const p = (async () => {
    const old = await DB.get('audio', key).catch(() => null);
    if (old) return old;
    const out = await cloudTts(text, voice);
    const rec = { key, buf: out.buf, type: out.type, at: Date.now() };
    DB.put('audio', rec).catch(() => {});
    return rec;
  })();
  inflight.set(key, p);
  p.catch(e => { if (unavailable(e)) markQuota('cloud', e); }).finally(() => setTimeout(() => inflight.delete(key), 1000));
  return p;
}
function prefetch(text, voiceOverride) {
  if (!text || !st.settings.cloudKey || !quotaOk('cloud')) return;
  cloudFetchCached(text, voiceOverride || voiceFor(text)).catch(() => {});
}
async function speak(text, kind, btn, voiceOverride, auto) {
  if (!text) return;
  stopAudio(); ensureCtx();
  const token = streamToken;
  const voice = voiceOverride || voiceFor(text), slow = (+st.settings.speed || 1) < 1;
  const gKey = ['v' + AUDIO_VERSION, voice, kind, text].join('|'), sKey = ['v' + AUDIO_VERSION + 's', voice, kind, text].join('|'), cKey = ['cloud', voice, text].join('|');
  if (btn) { btn.classList.add('loading'); playingBtn = btn; }
  const stillMine = () => playingBtn === btn && token === streamToken;
  let lastErr = null;
  try {
    // 1. Déjà enregistré sur l’appareil : lecture immédiate
    let rec = (slow && await DB.get('audio', sKey).catch(() => null)) || await DB.get('audio', gKey).catch(() => null) || await DB.get('audio', cKey).catch(() => null);
    // 2. Google Cloud (si configuré)
    if (!rec && st.settings.cloudKey && quotaOk('cloud')) {
      try { rec = await cloudFetchCached(text, voice); } catch (e) { lastErr = e; }
    }
    if (rec) {
      if (!stillMine()) return;
      await playBuf(rec).catch(() => { if (!auto) toast('Touche à nouveau ▶ pour lancer le son.'); });
      return;
    }
    // 3. Gemini, lu au fur et à mesure qu’il arrive
    if (st.settings.apiKey) {
      const style = STYLE[kind] + (slow ? ', speaking at a slightly slower, very clear pace' : '');
      for (const m of ttsModels()) {
        if (!quotaOk(m)) continue;
        const player = makeStreamPlayer(token);
        try {
          let out;
          const noStream = st.settings.noStream || (st.settings.noStream = {});
          try {
            if (noStream[m]) throw Object.assign(new Error('stream'), { noStream: true });
            out = await ttsStream(text, voice, style, m, (b, r) => { if (player && stillMine()) { player.push(b, r); if (btn) btn.classList.remove('loading'); } });
            out = { buf: pcmToWav(out.bytes, out.rate), type: 'audio/wav' };
          } catch (e) {
            if (player && player.played) throw e;
            if (!(e.noStream || e.status === 404 || e.status === 400)) throw e;
            if (!e.noStream) { noStream[m] = true; saveSettings(); } // ce modèle ne sait pas diffuser : requête classique
            out = await ttsFetch(text, voice, style, m);
          }
          rec = { key: slow ? sKey : gKey, buf: out.buf, type: out.type, native: slow, at: Date.now() };
          DB.put('audio', rec).catch(() => {});
          if (!(player && player.played) && stillMine()) await playBuf(rec).catch(() => { if (!auto) toast('Touche à nouveau ▶ pour lancer le son.'); });
          return;
        } catch (e) {
          lastErr = e;
          if (player && player.played) return; // le son a déjà commencé : pas de seconde voix par-dessus
          if (unavailable(e)) { markQuota(m, e); continue; }
          break;
        }
      }
    }
    // 4. Voix du navigateur, sans message
    if (auto && !st.settings.apiKey && !st.settings.cloudKey) return;
    if (!stillMine()) return;
    if (!speakBrowser(text)) toast(lastErr ? errMsg(lastErr) : 'Aucune voix indonésienne disponible sur cet appareil.', true);
  } finally {
    if (btn) btn.classList.remove('loading');
  }
}


/* ================= Dicter la réponse ================= */
// Reconnaissance vocale du navigateur (gratuite) si elle existe, sinon enregistrement transcrit par Gemini
const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
let dictation = null;
function stopDictation() { if (dictation && dictation.stop) dictation.stop(); }
function startDictation(btn, area) {
  if (!btn || !area) return;
  if (dictation) { stopDictation(); return; }
  stopAudio();
  const base = area.value.trim();
  const setState = on => {
    btn.classList.toggle('rec', on); btn.setAttribute('aria-pressed', String(on));
    btn.setAttribute('aria-label', on ? 'Arrêter la dictée' : 'Dicter ma réponse'); btn.title = btn.getAttribute('aria-label');
    area.placeholder = on ? 'Je t’écoute… parle en indonésien' : 'Ta réponse, écrite ou dictée (facultatif)';
  };
  if (SpeechRec && !st.settings.noWebSpeech) {
    const r = new SpeechRec(); r.lang = 'id-ID'; r.interimResults = true; r.continuous = false; r.maxAlternatives = 1;
    let finalTxt = '', fallback = false;
    r.onresult = e => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) { const tx = e.results[i][0].transcript; if (e.results[i].isFinal) finalTxt += tx; else interim += tx; }
      area.value = ((base ? base + ' ' : '') + (finalTxt + interim)).trim();
    };
    r.onerror = async e => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') toast(await micErrorText(Object.assign(new Error(e.error), { name: 'NotAllowedError', stage: 'gum' })), true);
      else if (e.error === 'no-speech') toast('Je n’ai rien entendu. Réessaie en parlant un peu plus près du micro.');
      else if (e.error === 'network' || e.error === 'language-not-supported') { fallback = true; st.settings.noWebSpeech = true; saveSettings(); }
    };
    r.onend = () => { setState(false); dictation = null; if (fallback) startDictation(btn, area); };
    dictation = { stop: () => { try { r.stop(); } catch (e) {} } };
    setState(true);
    try { r.start(); } catch (e) { setState(false); dictation = null; }
    return;
  }
  recordAndTranscribe(btn, area, base, setState);
}
function toPcm16k(f32, inRate) {
  const ratio = inRate / 16000, n = Math.floor(f32.length / ratio), pcm = new Int16Array(n);
  for (let i = 0; i < n; i++) {
    const a = Math.floor(i * ratio), b = Math.max(a + 1, Math.floor((i + 1) * ratio));
    let sum = 0; for (let k = a; k < b; k++) sum += f32[k];
    const v = Math.max(-1, Math.min(1, sum / (b - a))); pcm[i] = v < 0 ? v * 0x8000 : v * 0x7fff;
  }
  return new Uint8Array(pcm.buffer);
}
async function recordAndTranscribe(btn, area, base, setState) {
  if (!st.settings.apiKey) { toast(errMsg(new Error('NOKEY')), true); return; }
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { toast('Ce navigateur ne donne pas accès au micro.', true); return; }
  let rec = null, done = false;
  const finish = async () => {
    if (done) return; done = true;
    const wav = rec && rec.stop();
    setState(false); dictation = null;
    if (!wav) { toast('Je n’ai rien entendu. Touche le micro, parle, puis touche-le à nouveau.'); return; }
    btn.classList.add('loading'); area.placeholder = 'Transcription en cours…';
    try {
      const txt = await transcribeAudio(bytesToB64(wav));
      if (area.isConnected) area.value = ((base ? base + ' ' : '') + txt).trim();
    } catch (e) { toast(errMsg(e), true); }
    finally { btn.classList.remove('loading'); area.placeholder = 'Ta réponse, écrite ou dictée (facultatif)'; }
  };
  try { rec = await micRecorder(15000, finish); }
  catch (e) { toast(await micErrorText(Object.assign(e, { stage: 'gum' })), true); return; }
  setState(true);
  dictation = { stop: finish };
}
async function transcribeAudio(b64) {
  const model = st.settings.dictModel || st.settings.textModel;
  if (!model) await detectModels(true);
  const m = st.settings.dictModel || st.settings.textModel;
  const vars = thinkVariants(m), v = vars[st.settings.thinkVariant[m] || 0];
  const body = { contents: [{ role: 'user', parts: [{ inlineData: { mimeType: 'audio/wav', data: b64 } },
    { text: 'Transcris mot pour mot ce que dit cette personne, en indonésien. Elle apprend la langue : ne corrige pas ses fautes. Réponds uniquement par la transcription, sans guillemets ni commentaire.' }] }],
    generationConfig: v ? { temperature: 0, thinkingConfig: v } : { temperature: 0 } };
  let j;
  try { j = await gemini(m, body); }
  catch (e) { if (e.status === 400 && v) { delete body.generationConfig.thinkingConfig; j = await gemini(m, body); } else throw e; }
  const txt = ((j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || []).filter(p => !p.thought).map(p => p.text || '').join('').trim();
  if (!txt) throw new Error('Gemini n’a rien transcrit. Réessaie.');
  return txt.replace(/^["«“\s]+|["»”\s]+$/g, '');
}


/* ================= Prononciation ================= */
const MIC_SM = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" style="vertical-align:-2px"><rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
const PRON_SCHEMA = { type: 'OBJECT', properties: { score: { type: 'INTEGER' }, entendu: { type: 'STRING' },
  mots: { type: 'ARRAY', items: { type: 'OBJECT', properties: { mot: { type: 'STRING' }, statut: { type: 'STRING' }, conseil: { type: 'STRING' } }, required: ['mot', 'statut', 'conseil'] } },
  conseil: { type: 'STRING' } }, required: ['score', 'entendu', 'mots', 'conseil'] };
async function micRecorder(maxMs, onAuto) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') await ctx.resume();
  const src = ctx.createMediaStreamSource(stream), node = ctx.createScriptProcessor(4096, 1, 1), sink = ctx.createGain();
  sink.gain.value = 0; const chunks = [];
  node.onaudioprocess = e => chunks.push(e.inputBuffer.getChannelData(0).slice(0));
  src.connect(node); node.connect(sink); sink.connect(ctx.destination);
  let done = false; const timer = setTimeout(() => { if (!done && onAuto) onAuto(); }, maxMs);
  return {
    stop() {
      if (done) return null; done = true; clearTimeout(timer);
      try { node.disconnect(); src.disconnect(); } catch (e) {}
      stream.getTracks().forEach(x => x.stop());
      const rate = ctx.sampleRate; ctx.close().catch(() => {});
      const total = chunks.reduce((a, c) => a + c.length, 0);
      if (total < rate * 0.4) return null;
      const all = new Float32Array(total); let o = 0; chunks.forEach(c => { all.set(c, o); o += c.length; });
      return new Uint8Array(pcmToWav(toPcm16k(all, rate), 16000));
    }
  };
}
async function analysePron(wav, target) {
  if (!st.settings.apiKey) throw new Error('NOKEY');
  if (!st.settings.textModel) await detectModels(true);
  const native = LANG === 'en' ? 'anglophone' : 'francophone';
  const tips = LANG === 'en' ? 'pas de « r » anglais (il est roulé), pas de diphtongues, voyelles courtes et pures'
    : 'pas de voyelles nasales à la française, le « u » se dit « ou », le « e » est souvent muet ou « é »';
  const prompt = `Voici l’enregistrement d’un apprenant ${native} qui essaie de dire ce texte indonésien : « ${target} ».
Évalue sa prononciation comme un professeur natif, de façon bienveillante mais honnête. Ce n’est pas un examen : l’objectif est qu’il soit compris naturellement.
- score : de 1 (incompréhensible) à 5 (très naturel).
- entendu : ce que tu as réellement entendu, écrit en indonésien.
- mots : pour chaque mot du texte, dans l’ordre : mot, statut (« bien », « approximatif » ou « a_travailler »), conseil (une indication courte et concrète sur le son à corriger, vide si « bien »).
- conseil : 1 ou 2 phrases en français, au tutoiement : le point le plus utile à travailler (son, accent, rythme ou intonation).
Repères de prononciation indonésienne : « r » roulé, « c » se dit « tch », « j » se dit « dj », « ng » et « ny » sont des sons simples, accent léger sur l’avant-dernière syllabe ; ${tips}.
Si l’enregistrement est vide, inaudible ou dans une autre langue, mets score 1 et explique-le dans « conseil ».`;
  const models = [st.settings.textModel].concat(((st.settings.modelList && st.settings.modelList.text) || []).filter(m => m !== st.settings.textModel && !/pro/.test(m))).slice(0, 3);
  let lastErr;
  for (const m of models) {
    if (!quotaOk('txt:' + m)) continue;
    const v = thinkVariants(m)[st.settings.thinkVariant[m] || 0];
    const body = { systemInstruction: { parts: [{ text: systemText() }] },
      contents: [{ role: 'user', parts: [{ inlineData: { mimeType: 'audio/wav', data: bytesToB64(wav) } }, { text: prompt }] }],
      generationConfig: { responseMimeType: 'application/json', responseSchema: PRON_SCHEMA, temperature: 0.2, ...(v ? { thinkingConfig: v } : {}) } };
    try {
      let j;
      try { j = await gemini(m, body, 30000); }
      catch (e) { if (e.status === 400 && v) { delete body.generationConfig.thinkingConfig; j = await gemini(m, body, 30000); } else throw e; }
      const txt = ((j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || []).filter(x => !x.thought).map(x => x.text || '').join('');
      return JSON.parse(txt.replace(/```json|```/g, '').trim());
    } catch (e) { lastErr = e; if (e.status === 429) { markQuota('txt:' + m, e); continue; } if (e.status >= 500) continue; throw e; }
  }
  throw lastErr || new Error('Gemini est très sollicité en ce moment. Réessaie dans une minute.');
}
const pron = { rec: null, wav: null, url: null, res: null, busy: false, target: '' };
function openPron(target, kind) {
  if (pron.target !== target) { pron.wav = null; pron.res = null; pron.target = target; }
  pron.kind = kind;
  showSheet('Prononciation', renderPron);
}
const PRON_LABEL = { 5: 'Excellent', 4: 'Très bien', 3: 'Bien, quelques détails à soigner', 2: 'À travailler', 1: 'Difficile à comprendre' };
function renderPron(body) {
  const r = pron.res, recording = !!pron.rec;
  const words = r && Array.isArray(r.mots) && r.mots.length ? r.mots : null;
  body.innerHTML = `<p class="lab">Dis à voix haute</p>
    <p class="big" lang="id">${words ? words.map(w => `<span class="pw p-${esc(w.statut)}">${esc(w.mot)}</span>`).join(' ') : esc(pron.target)}</p>
    <div class="row backbtns"><button class="say" id="pModel">▶ Écouter le modèle</button>${pron.wav ? '<button class="say" id="pMine">▶ Mon enregistrement</button>' : ''}</div>
    <div class="pronrec"><button class="mic${recording ? ' rec' : ''}" id="pRec" aria-pressed="${recording}" aria-label="${recording ? 'Arrêter l’enregistrement' : 'M’enregistrer'}" ${pron.busy ? 'disabled' : ''}>
      <svg viewBox="0 0 24 24" width="36" height="36" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button>
      <p class="note">${pron.busy ? 'Analyse de ta prononciation…' : recording ? 'Je t’écoute… touche à nouveau pour terminer.' : pron.wav ? 'Touche le micro pour réessayer.' : 'Écoute le modèle, puis touche le micro et dis la phrase.'}</p></div>
    ${r ? `<div class="pronres">
      <p class="pscore">${'●'.repeat(Math.max(1, Math.min(5, r.score)))}${'○'.repeat(5 - Math.max(1, Math.min(5, r.score)))} <b>${esc(PRON_LABEL[Math.max(1, Math.min(5, r.score))])}</b></p>
      ${r.entendu ? `<p>J’ai entendu : <span lang="id">${esc(r.entendu)}</span></p>` : ''}
      ${r.conseil ? `<p class="expl">${esc(r.conseil)}</p>` : ''}
      ${words && words.some(w => w.statut !== 'bien' && w.conseil) ? `<ul class="ptips">${words.filter(w => w.statut !== 'bien' && w.conseil).map(w => `<li><b lang="id" class="p-${esc(w.statut)}">${esc(w.mot)}</b> ${esc(w.conseil)}</li>`).join('')}</ul>` : ''}
      <p class="matleg"><span><i class="m-ok"></i>bien</span><span><i class="m-approx"></i>approximatif</span><span><i class="m-bad"></i>à travailler</span></p>
      <p class="note">C’est une indication de l’IA pour progresser, pas une note de phonéticien.</p></div>` : ''}`;
  body.querySelector('#pModel').addEventListener('click', ev => speak(pron.target, pron.kind || 'phrase', ev.currentTarget));
  const mine = body.querySelector('#pMine');
  if (mine) mine.addEventListener('click', () => { stopAudio(); playBuf({ buf: pron.wav.buffer, type: 'audio/wav', native: true }).catch(() => {}); });
  body.querySelector('#pRec').addEventListener('click', () => pronToggle(body));
}
async function pronToggle(body) {
  if (pron.busy) return;
  if (!pron.rec) {
    stopAudio();
    try { pron.rec = await micRecorder(12000, () => pronToggle(body)); }
    catch (e) { toast(await micErrorText(Object.assign(e, { stage: 'gum' })), true); return; }
    renderPron(body); return;
  }
  const wav = pron.rec.stop(); pron.rec = null;
  if (!wav) { renderPron(body); toast('Je n’ai rien entendu. Touche le micro, parle, puis touche-le à nouveau.'); return; }
  pron.wav = wav; pron.busy = true; renderPron(body);
  try { pron.res = await analysePron(wav, pron.target); }
  catch (e) { toast(errMsg(e), true); }
  finally { pron.busy = false; if (body.isConnected) renderPron(body); }
}

