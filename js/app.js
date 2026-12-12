'use strict';
// Sedikit-sedikit · app.js — Application : démarrage, synchronisation, bienvenue, réglages, liaisons avec l’interface.
(window.SEDIKIT_PARTS = window.SEDIKIT_PARTS || {}).app = '26';

/* ================= Initialisation ================= */
async function init() {
  // index.html et tous les fichiers js/ doivent venir de la même mise à jour ; sinon on recharge une fois
  const build = (document.querySelector('meta[name="sedikit-build"]') || {}).content;
  if (build !== APP_BUILD) {
    let tried = false; try { tried = sessionStorage.getItem('sedikit-reload') === APP_BUILD + '|' + build; } catch (e) {}
    if (!tried) { try { sessionStorage.setItem('sedikit-reload', APP_BUILD + '|' + build); } catch (e) {} location.reload(); return; }
    setTimeout(() => toast('Mise à jour incomplète : vérifie que index.html, sw.js et le dossier js ont bien été remplacés sur GitHub, puis recharge la page.', true), 500);
  }
  await DB.open();
  const metas = await DB.all('meta');
  metas.forEach(m => { if (m.k === 'settings') Object.assign(st.settings, m.v); if (m.k === 'daily') st.daily = m.v; });
  if (!st.settings.lang) { st.settings.lang = /^fr/i.test(navigator.language || '') ? 'fr' : 'en'; saveSettings(); }
  LANG = st.settings.lang === 'en' ? 'en' : 'fr';
  document.documentElement.lang = LANG;
  if (LANG === 'en') startTranslator();
  document.documentElement.dataset.theme = st.settings.theme || 'light';
  document.documentElement.dataset.palette = st.settings.palette || 'bleu';
  st.settings.thinkVariant = st.settings.thinkVariant || {}; st.settings.ttsVariant = st.settings.ttsVariant || {}; st.settings.quotaHit = st.settings.quotaHit || {};
  (await DB.all('sentences')).forEach(s => st.sentences.set(s.sid, s));
  (await DB.all('cards')).forEach(c => st.cards.set(c.cid, c));
  (await DB.all('dict')).forEach(d => st.dict.set(d.key, d));
  if (!metas.some(m => m.k === 'audioV' && m.v === AUDIO_VERSION)) {
    await DB.clear('audio').catch(() => {}); await DB.put('meta', { k: 'audioV', v: AUDIO_VERSION });
  }
  metas.forEach(m => { if (m.k === 'stats') st.stats = m.v || {}; if (m.k === 'usage') st.usage = m.v; if (m.k === 'tomb') st.tomb = m.v || {}; if (m.k === 'jobs') st.jobs = m.v || []; if (m.k === 'chat') chat = m.v || null;
    if (m.k === 'oral' && m.v) { live.log = m.v.log || []; live.persona = m.v.persona; live.scenario = m.v.scenario; live.review = m.v.review; } });
  await migrate(metas);
  if (!metas.some(m => m.k === 'seeded')) {
    await addSentences(SEED.map(x => ({ ...x, alternatives: seedAlts(x.id), source: 'base' }))).saved;
    await DB.put('meta', { k: 'seeded', v: true });
  }
  applySeedLang();
  bindUI(); renderSettings(); renderPhrases(); renderJobs(); renderRevFilter(); showNext(); updateBadge(); renderChat();
  if (st.jobs.some(j => j.status === 'pending')) runJobs();
  if (!st.settings.apiKey && !st.settings.welcomed) setTimeout(openWelcome, 300);
  if (chat && chat.starting) startChat(chat);
  else if (chat && chat.waiting) replyChat();
  setInterval(() => { updateBadge(); if (!cur) showNext(); }, 60000);
  if (DB.mem) toast('Le stockage est indisponible dans ce navigateur : tes données seront perdues à la fermeture.', true);
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
  if (st.settings.ghToken) syncNow();
  document.addEventListener('visibilitychange', () => {
    if (!st.settings.ghToken) return;
    if (document.visibilityState === 'visible' && Date.now() - st.settings.lastSync > 30000) syncNow();
    if (document.visibilityState === 'hidden' && syncDirty) syncNow();
  });
  window.addEventListener('online', () => { if (st.settings.ghToken) syncNow(); });
}


// Mises à niveau des données et réglages créés par des versions précédentes
async function migrate(metas) {
  const fix = [...st.sentences.values()].filter(x => x.source === 'base' && !x.alternatives && SEED_ALTS[x.id]);
  fix.forEach(x => { x.alternatives = seedAlts(x.id); });
  if (fix.length) await DB.putMany('sentences', fix);
  if (!st.settings.revTypes) { st.settings.revTypes = { prod: true, lect: true, ecoute: st.settings.listening !== false, wlect: true, wprod: true }; saveSettings(); }
  if (!st.settings.rev) { st.settings.rev = revFromTypes(st.settings.revTypes); st.settings.revTypes = revTypesFrom(st.settings.rev); saveSettings(); }
  if (st.settings.rev && st.settings.rev.listen === 'only') { st.settings.rev.listen = 'on'; st.settings.revTypes = revTypesFrom(st.settings.rev); saveSettings(); }
  if (st.settings.rev && st.settings.rev.cloze === undefined) { st.settings.rev.cloze = 'on'; st.settings.revTypes = revTypesFrom(st.settings.rev); saveSettings(); }
  if (!st.settings.deviceId) { st.settings.deviceId = uid(); saveSettings(); }
  // Cartes ajoutées par les versions récentes (ID → FR, phrases à trous) pour les phrases plus anciennes
  const added = [...st.sentences.values()].filter(x => x.kind !== 'mot')
    .flatMap(x => ['lect', 'trou'].filter(t => !st.cards.has(x.sid + ':' + t)).map(t => newCard(x.sid, t, x.created || 0)));
  added.forEach(c => st.cards.set(c.cid, c)); if (added.length) await DB.putMany('cards', added);
  if (st.settings.modelList && st.settings.modelsV !== 2) { pickModelDefaults(st.settings.modelList.text, true); saveSettings(); }
}

/* ================= Synchronisation entre appareils (Gist GitHub privé) ================= */
const GH = 'https://api.github.com', SYNC_FILE = 'sedikit-sync.json';
let syncing = false, syncAgain = false, syncDirty = false, syncTimer = null, syncErr = '';
function scheduleSync() {
  syncDirty = true;
  if (!st.settings.ghToken) return;
  clearTimeout(syncTimer); syncTimer = setTimeout(syncNow, 15000);
}
async function gh(path, opts = {}) {
  const r = await fetch(GH + path, { ...opts, cache: 'no-store', headers: { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + st.settings.ghToken, ...(opts.body ? { 'Content-Type': 'application/json' } : {}) } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const e = new Error(r.status === 401 ? 'Jeton GitHub refusé : vérifie-le ou crée-en un nouveau.' : r.status === 403 || r.status === 404 && /gists\?/.test(path) ? 'Le jeton GitHub n’a pas le droit d’accéder aux Gists (coche « gist » en le créant).' : 'GitHub : ' + (j.message || 'erreur ' + r.status));
    e.status = r.status; throw e;
  }
  return j;
}
const ver = x => x.upd || x.last || x.created || x.at || 0;
function syncDoc() {
  return { app: 'sedikit-sync', v: 1, at: Date.now(), daily: st.daily, tomb: st.tomb, stats: st.stats,
    sentences: [...st.sentences.values()], cards: [...st.cards.values()],
    dict: [...st.dict.values()] };
}
function syncSig(d) {
  const part = (arr, k) => (arr || []).map(x => x[k] + ':' + ver(x)).sort().join(',');
  const stat = Object.entries(d.stats || {}).map(([dev, days]) => dev + Object.entries(days).map(([k, v]) => k + v.n).sort().join('')).sort().join(',');
  return [part(d.sentences, 'sid'), part(d.cards, 'cid'), part(d.dict, 'key'), Object.keys(d.tomb || {}).sort().map(k => k + ':' + d.tomb[k]).join(','), stat].join('|');
}
// Fusion : pour chaque élément, la version la plus récente gagne ; une suppression gagne sur une version plus ancienne
async function mergeRemote(rem) {
  let changed = 0, gained = 0;
  const putS = [], putC = [], putD = [];
  const localTexts = new Set([...st.sentences.values()].map(x => sameText(x.id)));
  Object.entries(rem.tomb || {}).forEach(([sid, t]) => {
    if ((st.tomb[sid] || 0) >= t) return;
    const loc = st.sentences.get(sid);
    if (loc && ver(loc) > t) { st.tomb[sid] = t; return; }
    if (loc) changed++;
    removeSentence(sid, t);
  });
  (rem.sentences || []).forEach(x => {
    if ((st.tomb[x.sid] || 0) >= ver(x)) return;
    const loc = st.sentences.get(x.sid);
    if (!loc || ver(x) > ver(loc)) { if (!loc && !localTexts.has(sameText(x.id))) gained++; st.sentences.set(x.sid, x); putS.push(x); changed++; }
  });
  (rem.cards || []).forEach(x => {
    if (!st.sentences.has(x.sid)) return;
    const loc = st.cards.get(x.cid);
    if (!loc || ver(x) > ver(loc)) { st.cards.set(x.cid, x); putC.push(x); changed++; }
  });
  (rem.dict || []).forEach(x => {
    const loc = st.dict.get(x.key);
    if (!loc || ver(x) > ver(loc)) { st.dict.set(x.key, x); putD.push(x); }
  });
  Object.entries(rem.stats || {}).forEach(([dev, days]) => {
    const mine = st.stats[dev] || (st.stats[dev] = {});
    Object.entries(days).forEach(([k, d]) => { if (!mine[k] || (d.n || 0) > (mine[k].n || 0)) mine[k] = d; });
  });
  DB.put('meta', { k: 'stats', v: st.stats }).catch(() => {});
  if (rem.daily && rem.daily.day === daily().day) { st.daily.newCount = Math.max(st.daily.newCount || 0, rem.daily.newCount || 0); st.daily.newWords = Math.max(st.daily.newWords || 0, rem.daily.newWords || 0); }
  dedupe(putC);
  const okS = putS.filter(x => st.sentences.get(x.sid) === x), okC = [...new Set(putC)].filter(x => st.sentences.has(x.sid) && st.cards.get(x.cid) === x);
  await DB.putMulti([['sentences', okS], ['cards', okC], ['dict', putD]]).catch(() => {});
  DB.put('meta', { k: 'daily', v: st.daily }).catch(() => {});
  DB.put('meta', { k: 'tomb', v: st.tomb }).catch(() => {});
  return { changed, gained };
}
// Même phrase créée sur deux appareils (par exemple les 20 phrases de départ) : on n’en garde qu’une, avec la meilleure progression
function dedupe(putC) {
  const seen = new Map();
  [...st.sentences.values()].sort((a, b) => (a.sid < b.sid ? -1 : 1)).forEach(x => {
    const k = itemKey(x);
    if (!seen.has(k)) { seen.set(k, x); return; }
    const keep = seen.get(k);
    ['prod', 'ecoute'].forEach(t => {
      const kc = st.cards.get(keep.sid + ':' + t), dc = st.cards.get(x.sid + ':' + t);
      if (kc && dc && (dc.reps || 0) > (kc.reps || 0)) {
        ['state', 'due', 'S', 'D', 'last', 'reps', 'lapses'].forEach(f => { kc[f] = dc[f]; });
        kc.upd = Date.now(); putC.push(kc);
      }
    });
    removeSentence(x.sid, Date.now());
  });
}
async function findGist() {
  if (st.settings.gistId) {
    try { return await gh('/gists/' + st.settings.gistId); }
    catch (e) { if (e.status !== 404) throw e; st.settings.gistId = ''; }
  }
  for (let page = 1; page <= 5; page++) {
    const list = await gh('/gists?per_page=100&page=' + page);
    const g = list.find(x => x.files && x.files[SYNC_FILE]);
    if (g) { st.settings.gistId = g.id; saveSettings(); return await gh('/gists/' + g.id); }
    if (list.length < 100) break;
  }
  return null;
}
async function syncNow() {
  if (!st.settings.ghToken) return;
  if (syncing) { syncAgain = true; return; }
  syncing = true; syncDirty = false; clearTimeout(syncTimer); renderSyncStatus('Synchronisation…');
  try {
    const g = await findGist();
    let report = null;
    if (g) {
      const f = g.files[SYNC_FILE];
      const txt = f.truncated ? await (await fetch(f.raw_url, { cache: 'no-store' })).text() : f.content;
      let rem = null; try { rem = JSON.parse(txt); } catch (e) {}
      if (rem && rem.app === 'sedikit-sync') {
        report = await mergeRemote(rem);
        const doc = syncDoc();
        if (syncSig(doc) !== syncSig(rem)) await gh('/gists/' + g.id, { method: 'PATCH', body: JSON.stringify({ files: { [SYNC_FILE]: { content: JSON.stringify(doc) } } }) });
      } else {
        await gh('/gists/' + g.id, { method: 'PATCH', body: JSON.stringify({ files: { [SYNC_FILE]: { content: JSON.stringify(syncDoc()) } } }) });
      }
    } else {
      const created = await gh('/gists', { method: 'POST', body: JSON.stringify({ description: 'Sedikit-sedikit : synchronisation de mes révisions', public: false, files: { [SYNC_FILE]: { content: JSON.stringify(syncDoc()) } } }) });
      st.settings.gistId = created.id;
    }
    st.settings.lastSync = Date.now(); syncErr = ''; saveSettings();
    if (report && report.changed) {
      renderPhrases(); updateBadge(); if (!cur) showNext();
      if (report.gained) toast(`${report.gained} phrase${report.gained > 1 ? 's' : ''} récupérée${report.gained > 1 ? 's' : ''} depuis ton autre appareil.`);
    }
  } catch (e) {
    syncErr = e.name === 'TypeError' ? 'Pas de connexion : la synchronisation reprendra plus tard.' : e.message;
    syncDirty = true;
  } finally {
    syncing = false; renderSyncStatus();
    if (syncAgain) { syncAgain = false; syncNow(); }
  }
}
function renderSyncStatus(msg) {
  const el = $('#syncStatus'); if (!el) return;
  if (msg) { el.textContent = msg; el.className = 'note'; return; }
  if (!st.settings.ghToken) { el.textContent = 'Synchronisation désactivée.'; el.className = 'note'; return; }
  if (syncErr) { el.textContent = syncErr; el.className = 'note err'; return; }
  const t = st.settings.lastSync;
  el.textContent = t ? `Synchronisé ${new Date(t).toLocaleString(LOCALE(), { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}.` : 'En attente de la première synchronisation.';
  el.className = 'note';
}


/* ================= Bienvenue : langue et clé API ================= */
function openWelcome() {
  openSheet('Bienvenue', `<p>Sedikit-sedikit t’aide à apprendre l’indonésien de tous les jours : révisions espacées, dictionnaire, conversations écrites et orales.</p>
    <p class="lab">Langue de l’interface</p>
    <div class="seg" id="wLang" data-noi18n role="group" aria-label="Langue"><button data-lang="fr" aria-pressed="${LANG === 'fr'}">Français</button><button data-lang="en" aria-pressed="${LANG === 'en'}">English</button></div>
    <h3>Obtenir ta clé Gemini (gratuite, environ 3 minutes)</h3>
    <ol class="steps">
      <li>Ouvre <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">Google AI Studio</a> et connecte-toi avec ton compte Google.</li>
      <li>Touche « Create API key » (« Créer une clé API »), puis choisis un projet ou laisse Google en créer un.</li>
      <li>Copie la clé : elle commence par « AIza ».</li>
      <li>Colle-la ci-dessous, puis touche « Vérifier ».</li>
    </ol>
    <div class="row"><input type="password" id="wKey" autocomplete="off" placeholder="AIza…"><button class="btn primary" id="wCheck">Vérifier</button></div>
    <p class="note" id="wStatus">La clé reste sur cet appareil et n’est envoyée qu’à Google. Le niveau gratuit suffit pour un usage personnel ; Google peut toutefois utiliser ces échanges pour améliorer ses produits.</p>
    <div class="row" style="margin-top:.6rem"><button class="btn" id="wLater">Plus tard</button></div>`, body => {
    body.querySelectorAll('#wLang button').forEach(b => b.addEventListener('click', () => setLang(b.dataset.lang, true)));
    body.querySelector('#wLater').addEventListener('click', () => { st.settings.welcomed = true; saveSettings(); closeSheet(); });
    body.querySelector('#wCheck').addEventListener('click', async e => {
      const k = body.querySelector('#wKey').value.trim(), out = body.querySelector('#wStatus'), b = e.currentTarget;
      if (!k) { out.textContent = 'Colle d’abord ta clé API.'; out.className = 'note err'; return; }
      st.settings.apiKey = k; saveSettings(); b.disabled = true; out.textContent = 'Vérification…'; out.className = 'note';
      try {
        await detectModels(false);
        st.settings.welcomed = true; saveSettings(); renderSettings();
        out.textContent = 'Clé valide. Tout est prêt !'; out.className = 'note good';
        setTimeout(closeSheet, 1200);
      } catch (err) { out.textContent = errMsg(err); out.className = 'note err'; }
      finally { b.disabled = false; }
    });
  });
}
function setLang(l, reopenWelcome) {
  if (l === LANG) return;
  st.settings.lang = l;
  if (reopenWelcome) st.settings.welcomed = false;
  Promise.resolve(saveSettings()).then(() => location.reload());
}
// ----- Réglages de niveau -----
const LVL_OPTS = {
  level: { label: 'Niveau', opts: [['A2', 'A2 · faux débutant'], ['B1', 'B1 · intermédiaire'], ['B2', 'B2 · avancé']] },
  register: { label: 'Registre', opts: [['soigne', 'Soigné'], ['courant', 'Courant'], ['familier', 'Familier']] },
  length: { label: 'Longueur des phrases', opts: [['short', 'Courtes'], ['medium', 'Moyennes'], ['long', 'Longues']] },
  vocab: { label: 'Vocabulaire', opts: [['tres', 'Très courant'], ['courant', 'Courant'], ['riche', 'Riche']] },
  strict: { label: 'Exigence des corrections', opts: [['indulgent', 'Indulgente'], ['normal', 'Normale'], ['strict', 'Stricte']] },
  grammar: { label: 'Grammaire', opts: [['simple', 'Simple'], ['inter', 'Intermédiaire'], ['avance', 'Avancée']], more: true },
  reply: { label: 'Longueur des répliques en conversation', opts: [['short', 'Courtes'], ['normal', 'Normales'], ['free', 'Libres']], more: true }
};
function renderLevel() {
  const L = lvl(), box = $('#lvlBox'); if (!box) return;
  const grp = k => { const g = LVL_OPTS[k]; return `<div class="revgroup"><p class="revlab">${g.label}</p><div class="revseg" role="group" aria-label="${esc(g.label)}">
    ${g.opts.map(([v, l]) => `<button data-lk="${k}" data-lv="${v}" aria-pressed="${L[k] === v}">${esc(l)}</button>`).join('')}</div></div>`; };
  const keys = Object.keys(LVL_OPTS);
  box.innerHTML = `<div class="revctl">${keys.filter(k => !LVL_OPTS[k].more).map(grp).join('')}</div>
    <details class="lvlmore"><summary>Plus de réglages</summary><div class="revctl">${keys.filter(k => LVL_OPTS[k].more).map(grp).join('')}</div></details>
    <p class="note">Ces réglages s’appliquent au contenu créé ensuite : nouvelles phrases, dictionnaire, chat, prof et vérifications. Choisir un niveau règle aussi la longueur, le vocabulaire, la grammaire, l’exigence et les répliques ; le registre reste à part.</p>`;
}
function setLevel(k, v) {
  const L = lvl();
  const next = k === 'level' ? { ...L, level: v, ...LEVEL_PRESETS[v] } : { ...L, [k]: v };
  st.settings.lvl = next; saveSettings(); renderLevel();
}



/* ================= Réglages ================= */
function fillModelSelects() {
  const fill = (sel, list, val) => {
    const items = list && list.length ? list : (val ? [val] : []);
    sel.innerHTML = items.length ? items.map(n => `<option value="${esc(n)}">${esc(n.replace('models/', ''))}</option>`).join('') : '<option value="">Touche « Vérifier » pour détecter</option>';
    if (val) sel.value = val;
  };
  const ml = st.settings.modelList;
  fill($('#textModel'), ml && ml.text, st.settings.textModel);
  fill($('#dictModel'), ml && ml.text, st.settings.dictModel);
  fill($('#ttsModel'), ml && ml.tts, st.settings.ttsModel);
  fill($('#liveModel'), ml && ml.live, st.settings.liveModel || 'models/gemini-3.8-live');
}
function renderSettings() {
  $('#apiKey').value = st.settings.apiKey;
  fillModelSelects();
  $('#speed').value = String(st.settings.speed);
  $('#newPerDay').value = st.settings.newPerDay;
  $('#newWordsPerDay').value = st.settings.newWordsPerDay ?? 10;
  $('#goal').value = st.settings.goal || 20;
  $('#mdMode').value = st.settings.mdMode || 'visible';
  $('#autoplay').checked = !!st.settings.autoplay;
  $('#autoBack').checked = !!st.settings.autoBack;
  $('#headphones').checked = !!st.settings.headphones;
  $('#ghToken').value = st.settings.ghToken; renderSyncStatus();
  $('#themeSel').value = st.settings.theme || 'light';
  $('#techHint').hidden = !!st.settings.apiKey;
  renderLevel();
  document.querySelectorAll('#langSeg button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === LANG)));
  renderPalettes();
  showBrowserRate();
  $('#cloudKey').value = st.settings.cloudKey;
  fillBrowserVoices();
  const opts = VOICES.map(v => ({ val: v.n, name: v.n, sub: v.g })).concat([{ val: 'alterner', name: 'Alterner', sub: 'une des quatre voix selon la phrase' }]);
  $('#voiceList').innerHTML = opts.map(o => `<li><label><input type="radio" name="voice" value="${o.val}" ${st.settings.voice === o.val ? 'checked' : ''}>
      <span><b>${o.name}</b> <small>${o.sub}</small></span></label>
      ${o.val !== 'alterner' ? `<button class="icon" data-test="${o.val}" aria-label="Tester ${o.name}">▶</button>` : ''}</li>`).join('');
  renderStats();
}
async function speedTest(btn) {
  const out = $('#speedRes'), models = ((st.settings.modelList && st.settings.modelList.text) || []).filter(m => !/pro/.test(m)).slice(0, 6);
  if (!st.settings.apiKey || !models.length) { out.innerHTML = '<li class="err">Touche d’abord « Vérifier » pour détecter les modèles.</li>'; return; }
  btn.disabled = true; out.innerHTML = '';
  const res = [];
  for (const m of models) {
    const li = document.createElement('li'); li.textContent = short(m) + ' : mesure…'; out.appendChild(li);
    const t0 = Date.now();
    try {
      await aiCall(m, 'Réponds avec {"ok":"ya"}.', { type: 'OBJECT', properties: { ok: { type: 'STRING' } }, required: ['ok'] });
      const dt = (Date.now() - t0) / 1000; res.push([m, dt]);
      li.textContent = `${short(m)} : ${dt.toFixed(1).replace('.', ',')} s`;
    } catch (e) { li.textContent = `${short(m)} : indisponible (${errMsg(e)})`; }
  }
  btn.disabled = false;
  if (res.length) {
    const best = res.sort((a, b) => a[1] - b[1])[0][0];
    st.settings.dictModel = best; saveSettings(); fillModelSelects();
    const li = document.createElement('li'); li.className = 'good'; li.textContent = `Le plus rapide, ${short(best)}, est maintenant utilisé pour le dictionnaire, les vérifications et le prof.`;
    out.appendChild(li);
  }
}
const PALETTES = [['bleu', 'Bleu', '#2F5BEA', 'Net et lisible'], ['laut', 'Laut', '#0E8486', 'Bleu-vert lagon'], ['pandan', 'Pandan', '#3A8A4E', 'Vert feuille'],
  ['batik', 'Batik', '#5146C9', 'Indigo profond'], ['kembang', 'Kembang', '#B8325F', 'Rose hibiscus']];
function renderPalettes() {
  const cur = st.settings.palette || 'bleu';
  $('#palettes').innerHTML = PALETTES.map(([k, n, c, d]) => `<button role="radio" data-pal="${k}" aria-checked="${k === cur}">
    <span class="sw" style="background:${c}"></span><span><b>${n}</b><small>${d}</small></span></button>`).join('');
}
function setSetMode(m) {
  document.querySelectorAll('#setSeg button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.s === m)));
  $('#setUse').hidden = m !== 'use'; $('#setTech').hidden = m !== 'tech';
}
function fillBrowserVoices() {
  const sel = $('#browserVoice'); if (!sel) return;
  const v = browserVoices(), best = bestBrowserVoice();
  sel.innerHTML = v.length ? v.map(x => `<option value="${esc(x.name)}">${esc(x.name)}</option>`).join('') : '<option value="">Aucune voix indonésienne sur cet appareil</option>';
  if (best) sel.value = best.name;
  $('#browserCount').textContent = v.length > 1 ? `${v.length} voix indonésiennes trouvées sur cet appareil.`
    : v.length === 1 ? 'Une seule voix indonésienne sur cet appareil. D’autres peuvent s’installer dans les réglages de synthèse vocale du téléphone ou de l’ordinateur.'
    : '';
}
function showBrowserRate() {
  const r = +st.settings.browserRate || 0.85;
  $('#browserRate').value = r;
  $('#browserRateVal').textContent = r === 1 ? 'normale' : `${String(Math.round(r * 100))} %`;
}
function renderStats() {
  const cards = [...st.cards.values()].filter(c => c.type === 'prod');
  const learned = cards.filter(c => c.state === 'review').length;
  const solid = cards.filter(c => c.state === 'review' && c.S >= 21).length;
  const nPhr = [...st.sentences.values()].filter(x => x.kind !== 'mot').length, nMot = st.sentences.size - nPhr;
  const words = new Set([...st.dict.values()].map(e => norm(e.mot))).size;
  $('#stats').textContent = `Phrases : ${nPhr}. Déjà vues : ${learned}. Bien ancrées (révision espacée de 3 semaines ou plus) : ${solid}. Mots à apprendre : ${nMot}. Mots dans ton dictionnaire : ${words}.`;
  $('#appVersion').textContent = APP_VERSION;
  renderUsage();
}
async function doExport() {
  const data = { app: 'sedikit-sedikit', version: 1, exported: new Date().toISOString(),
    sentences: [...st.sentences.values()], cards: [...st.cards.values()], dict: [...st.dict.values()], daily: st.daily };
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
  a.download = 'sedikit-sauvegarde-' + new Date().toISOString().slice(0, 10) + '.json';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  toast('Sauvegarde exportée.');
}
async function doImport(file) {
  let data;
  try { data = JSON.parse(await file.text()); } catch (e) { toast('Ce fichier n’est pas une sauvegarde lisible.', true); return; }
  if (!data || data.app !== 'sedikit-sedikit' || !Array.isArray(data.sentences) || !Array.isArray(data.cards)) { toast('Ce fichier n’est pas une sauvegarde de Sedikit-sedikit.', true); return; }
  if (!ask(`Remplacer les phrases et la progression de cet appareil par celles du fichier (${data.sentences.length} phrases) ?`)) return;
  await Promise.all(['sentences', 'cards', 'dict'].map(s => DB.clear(s)));
  st.sentences.clear(); st.cards.clear(); st.dict.clear();
  data.sentences.forEach(s => st.sentences.set(s.sid, s));
  data.cards.forEach(c => st.cards.set(c.cid, c));
  (data.dict || []).forEach(d => st.dict.set(d.key, d));
  if (data.daily) st.daily = data.daily;
  await DB.putMany('sentences', data.sentences); await DB.putMany('cards', data.cards); await DB.putMany('dict', data.dict || []);
  await DB.put('meta', { k: 'daily', v: st.daily }); await DB.put('meta', { k: 'seeded', v: true });
  renderPhrases(); renderStats(); showNext();
  toast('Sauvegarde importée.');
}


/* ================= Liaisons ================= */
// Si un élément manque (fichiers de versions différentes), on continue au lieu de tout bloquer
function on(sel, ev, fn) { const el = $(sel); if (el) el.addEventListener(ev, fn); else console.warn('Élément absent :', sel); }
function go(v) {
  document.querySelectorAll('.view').forEach(x => x.classList.toggle('active', x.id === 'view-' + v));
  document.querySelectorAll('.tabgrid button').forEach(b => b.toggleAttribute('aria-current', b.dataset.v === v));
  document.querySelectorAll('.tabgrid button[aria-current]').forEach(b => b.setAttribute('aria-current', 'page'));
  $('#openSet').setAttribute('aria-pressed', String(v === 'set'));
  updateOralControls();
  if (v === 'set') renderStats();
  if (v === 'phr') renderPhrases();
  if (v === 'rev' && !revealed) showNext();
  if (v === 'chat') { setChatMode(st.settings.chatMode || 'ecrit'); return; }
  if (v === 'ex') renderExo();
  window.scrollTo(0, 0);
}
function bindUI() {
  document.querySelectorAll('.tabgrid button').forEach(b => b.addEventListener('click', () => go(b.dataset.v)));
  on('#openSet', 'click', () => go('set'));
  on('#lvlBox', 'click', e => { const b = e.target.closest('[data-lk]'); if (b) setLevel(b.dataset.lk, b.dataset.lv); });
  document.querySelectorAll('#langSeg button').forEach(b => b.addEventListener('click', () => setLang(b.dataset.lang)));
  on('#keyGuide', 'click', e => { e.preventDefault(); openWelcome(); });
  document.querySelectorAll('#setSeg button').forEach(b => b.addEventListener('click', () => setSetMode(b.dataset.s)));
  on('#palettes', 'click', e => {
    const b = e.target.closest('[data-pal]'); if (!b) return;
    st.settings.palette = b.dataset.pal; document.documentElement.dataset.palette = b.dataset.pal; saveSettings(); renderPalettes();
  });
  on('#cardArea', 'click', e => {
    const g = e.target.closest('[data-go]'); if (g) go(g.dataset.go);
    const ss = e.target.closest('[data-sess]'); if (!ss) return;
    if (ss.dataset.sess === 'new') moreNew();
    if (ss.dataset.sess === 'ahead') { sessionMode = 'ahead'; showNext(); }
    if (ss.dataset.sess === 'practice') startPractice();
    if (ss.dataset.sess === 'day') openDayWords();
    if (ss.dataset.sess === 'prog') openProgress();
  });
  on('#sessionBar', 'click', e => { if (e.target.closest('[data-sess="stop"]')) stopSession(); });
  on('#openDict', 'click', openDict);
  on('#sheetClose', 'click', closeSheet);
  on('#sheetBack', 'click', sheetGoBack);
  on('#sheet', 'click', e => { if (e.target.id === 'sheet') closeSheet(); });

  $('#theme').innerHTML = THEMES.map(t => `<option value="${esc(t)}">${esc(t)}</option>`).join('');
  on('#genBtn', 'click', e => {
    const theme = $('#theme').value;
    const known = [...st.sentences.values()].filter(x => x.kind !== 'mot').slice(-80).map(x => x.id).join(' | ');
    addJob('gen', `5 phrases : ${theme}`, `Génère 5 nouvelles phrases ${theme === 'Thème libre' ? 'sur des situations variées de la vie en Indonésie' : `sur le thème « ${theme} »`}.
${GRAMMAR_TXT[lvl().grammar]}
- id : la phrase en indonésien, dans le registre cible.
- fr : sa traduction française naturelle, avec tutoiement.
- contexte : la situation et le ton en quelques mots (ex. : « Au warung, pressé »).
- note : une explication en une phrase de la structure ou du mot clé.
- mots : 2 à 4 mots clés de la phrase avec leur sens dans cette phrase.
- alternatives : 0 à 2 autres façons courantes de dire la même chose dans le registre cible, avec la nuance en quelques mots (liste vide s’il n’y en a pas de naturelle).
Évite ces phrases déjà connues et leurs variantes trop proches : ${known}`);
    toast('Demande envoyée. Tu peux continuer pendant que Gemini prépare les phrases.');
  });
  on('#ownBtn', 'click', e => {
    const t = $('#ownInput').value.trim();
    if (!t) { toast('Écris d’abord une phrase.'); $('#ownInput').focus(); return; }
    $('#ownInput').value = '';
    addJob('own', `Ma phrase : « ${t} »`, `L’utilisateur veut une carte de révision à partir de ceci : « ${t} ».
Si c’est du français, traduis-le de façon naturelle dans le registre cible.
Si c’est de l’indonésien, corrige-le et rends-le naturel dans le registre cible, en gardant le sens ; si tu as corrigé quelque chose, explique la correction dans « note ».
Renvoie exactement une phrase dans « phrases », avec id, fr, contexte, note, 2 à 4 mots clés et 0 à 2 alternatives courantes.`);
    toast('Demande envoyée. La carte sera ajoutée à tes révisions dès qu’elle sera prête.');
  });
  on('#jobs', 'click', jobsClick);
  $('#scenario').innerHTML = SCENARIOS.map(t => `<option value="${esc(t)}">${esc(t)}</option>`).join('');
  on('#newChat', 'click', () => {
    if (chat && chat.msgs.length > 1 && !ask('Commencer une nouvelle conversation ? L’actuelle sera effacée.')) return;
    newChat();
  });
  on('#chatForm', 'submit', e => { e.preventDefault(); sendChat(); });
  on('#chatInput', 'keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey && !matchMedia('(hover: none)').matches) { e.preventDefault(); sendChat(); }
  });
  on('#msgs', 'click', chatClick);
  on('#phrSearch', 'input', renderPhrases);
  on('#phrList', 'click', async e => {
    const p = e.target.closest('[data-play]'), d = e.target.closest('[data-del]'), o = e.target.closest('[data-open]');
    if (p) { const s = st.sentences.get(p.dataset.play); if (s) speak(s.id, 'phrase', p); }
    if (d) deleteSentence(d.dataset.del);
    if (o) openPhrase(o.dataset.open);
  });

  on('#apiKey', 'change', () => { st.settings.apiKey = $('#apiKey').value.trim(); saveSettings(); });
  on('#checkKey', 'click', async e => {
    st.settings.apiKey = $('#apiKey').value.trim(); saveSettings();
    const b = e.currentTarget, ks = $('#keyStatus'); b.disabled = true; ks.textContent = 'Vérification…'; ks.className = 'note';
    try {
      const r = await detectModels(false);
      ks.textContent = `Clé valide. Modèles disponibles : ${r.text} pour le texte, ${r.tts} pour la voix.`;
    } catch (err) { ks.textContent = errMsg(err); ks.className = 'note err'; }
    finally { b.disabled = false; }
  });
  on('#textModel', 'change', e => { st.settings.textModel = e.target.value; saveSettings(); });
  on('#dictModel', 'change', e => { st.settings.dictModel = e.target.value; saveSettings(); });
  on('#speedTest', 'click', e => speedTest(e.currentTarget));
  on('#ttsModel', 'change', e => { st.settings.ttsModel = e.target.value; saveSettings(); DB.clear('audio').catch(() => {}); });
  on('#voiceList', 'change', e => { if (e.target.name === 'voice') { st.settings.voice = e.target.value; saveSettings(); } });
  on('#voiceList', 'click', e => { const t = e.target.closest('[data-test]'); if (t) speak(SAMPLE, 'phrase', t, t.dataset.test); });
  on('#speed', 'change', e => { st.settings.speed = +e.target.value; saveSettings(); });
  on('#newPerDay', 'change', e => { st.settings.newPerDay = Math.max(0, Math.min(60, parseInt(e.target.value, 10) || 0)); e.target.value = st.settings.newPerDay; saveSettings(); updateBadge(); });
  on('#mdMode', 'change', e => { st.settings.mdMode = e.target.value; saveSettings(); });
  on('#openDay', 'click', openDayWords);
  on('#openProg', 'click', openProgress);
  on('#exArea', 'click', exoClick);
  on('#goal', 'change', e => { st.settings.goal = Math.max(1, Math.min(500, parseInt(e.target.value, 10) || 20)); e.target.value = st.settings.goal; saveSettings(); });
  on('#newWordsPerDay', 'change', e => { st.settings.newWordsPerDay = Math.max(0, Math.min(60, parseInt(e.target.value, 10) || 0)); e.target.value = st.settings.newWordsPerDay; saveSettings(); updateBadge(); });
  on('#revCtl', 'click', e => {
    const b = e.target.closest('[data-g]'); if (!b || b.disabled) return;
    const rev = { ...st.settings.rev, [b.dataset.g]: b.dataset.v };
    if (rev.content === 'mot' && rev.listen === 'only') rev.listen = 'on';
    st.settings.rev = rev; st.settings.revTypes = revTypesFrom(rev); saveSettings(); renderRevFilter();
    if (!revealed || (cur && !typeOn(cur.type))) showNext(); else updateBadge();
  });
  document.querySelectorAll('#phrSeg button').forEach(b => b.addEventListener('click', () => setPhrMode(b.dataset.pm)));
  on('#wordSearch', 'input', renderWords);
  on('#addConsulted', 'click', openAddConsulted);
  on('#wordList', 'click', e => {
    const o = e.target.closest('[data-wopen]'), pl = e.target.closest('[data-wplay]');
    if (o) openWordItem(o.dataset.wopen);
    if (pl) { const x = st.sentences.get(pl.dataset.wplay); if (x) speak(x.id, 'mot', pl); }
  });
  on('#autoplay', 'change', e => { st.settings.autoplay = e.target.checked; saveSettings(); });
  on('#syncOn', 'click', () => {
    st.settings.ghToken = $('#ghToken').value.trim(); saveSettings();
    if (!st.settings.ghToken) { toast('Colle d’abord ton jeton GitHub.'); return; }
    syncNow();
  });
  on('#syncOff', 'click', () => { st.settings.ghToken = ''; st.settings.gistId = ''; $('#ghToken').value = ''; saveSettings(); syncErr = ''; renderSyncStatus(); });
  on('#headphones', 'change', e => { st.settings.headphones = e.target.checked; saveSettings(); });
  on('#liveModel', 'change', e => { st.settings.liveModel = e.target.value; saveSettings(); });
  document.querySelectorAll('#chatSeg button').forEach(b => b.addEventListener('click', () => setChatMode(b.dataset.mode)));
  on('#micBtn', 'click', () => { if (live.state === 'idle') liveStart(); else liveStop(); });
  on('#muteBtn', 'click', () => { live.muted = !live.muted; renderOralStatus(); });
  on('#endBtn', 'click', liveStop);
  on('#oralLog', 'click', oralClick);
  on('#oralReview', 'click', oralClick);
  on('#themeSel', 'change', e => { st.settings.theme = e.target.value; document.documentElement.dataset.theme = e.target.value; saveSettings(); });
  on('#autoBack', 'change', e => { st.settings.autoBack = e.target.checked; saveSettings(); });
  on('#cloudKey', 'change', e => { st.settings.cloudKey = e.target.value.trim(); delete st.settings.quotaHit.cloud; saveSettings(); });
  on('#testCloud', 'click', async e => {
    st.settings.cloudKey = $('#cloudKey').value.trim(); saveSettings();
    const ks = $('#cloudStatus'), b = e.currentTarget;
    if (!st.settings.cloudKey) { ks.textContent = 'Colle d’abord la clé Google Cloud.'; ks.className = 'note err'; return; }
    b.disabled = true; ks.textContent = 'Test en cours…'; ks.className = 'note';
    try {
      const v = PERSONA[st.settings.voice] ? st.settings.voice : 'Zephyr';
      const out = await cloudTts(SAMPLE, v);
      ks.textContent = 'Clé valide : les voix Google Cloud seront utilisées en priorité.'; ks.className = 'note';
      delete st.settings.quotaHit.cloud; saveSettings();
      await playBuf(out).catch(() => {});
    } catch (err) {
      ks.textContent = errMsg(err) + (err.status === 403 ? ' Vérifie que l’API Text-to-Speech est activée et que la facturation est liée au projet.' : '');
      ks.className = 'note err';
    } finally { b.disabled = false; }
  });
  on('#browserVoice', 'change', e => { st.settings.browserVoice = e.target.value; saveSettings(); });
  on('#browserRate', 'input', e => { st.settings.browserRate = +e.target.value; showBrowserRate(); });
  on('#browserRate', 'change', () => { saveSettings(); speakBrowser('Kamu udah makan belum?'); });
  on('#testBrowser', 'click', () => { if (!speakBrowser(SAMPLE)) toast('Aucune voix indonésienne n’est installée sur cet appareil.', true); });
  try { speechSynthesis.addEventListener('voiceschanged', fillBrowserVoices); } catch (e) {}
  on('#exportBtn', 'click', doExport);
  on('#importBtn', 'click', () => $('#importFile').click());
  on('#importFile', 'change', e => { const f = e.target.files[0]; if (f) doImport(f); e.target.value = ''; });
  on('#clearAudio', 'click', async () => { await DB.clear('audio'); toast('Cache audio vidé.'); });

  if (matchMedia('(hover: none)').matches) $('#keysHint').hidden = true;
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !$('#sheet').hidden) { closeSheet(); return; }
    if (!$('#sheet').hidden || !$('#view-rev').classList.contains('active') || !cur) return;
    const inField = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
    if (!revealed && ((e.key === 'Enter' && !e.shiftKey && e.target.id === 'answer') || (!inField && (e.key === ' ' || e.key === 'Enter')))) { e.preventDefault(); reveal(); return; }
    if (revealed && !inField && /^[1-4]$/.test(e.key)) { e.preventDefault(); rate(+e.key); }
  });
  try { speechSynthesis.getVoices(); } catch (e) {}
}

// Démarrage, après avoir vérifié que tous les fichiers de la même version sont bien là
(function start() {
  const parts = window.SEDIKIT_PARTS || {};
  const missing = APP_PARTS.filter(p => parts[p] !== APP_BUILD);
  if (missing.length) {
    document.body.insertAdjacentHTML('afterbegin', `<p class="bootmsg">Fichiers manquants ou d’une autre version : ${missing.map(p => 'js/' + p + '.js').join(', ')}. Mets-les à jour sur GitHub, puis recharge la page.<br>Missing or outdated files: ${missing.map(p => 'js/' + p + '.js').join(', ')}.</p>`);
    return;
  }
  init().then(() => { window.SEDIKIT_STARTED = true; })
    .catch(e => { console.error(e); window.SEDIKIT_STARTED = true; toast('Démarrage impossible : ' + (e && e.message), true); });
})();
