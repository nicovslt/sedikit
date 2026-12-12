'use strict';
// Sedikit-sedikit · content.js — Contenus : dictionnaire, prof, mots du jour, listes de phrases et de mots, génération.
(window.SEDIKIT_PARTS = window.SEDIKIT_PARTS || {}).content = '26';

/* ================= Dictionnaire ================= */
let lastFocus = null;
// Fiches empilées : un mot ouvert depuis une phrase permet de revenir à la phrase
let sheetStack = [], sheetCur = null;
function showSheet(title, render) {
  if ($('#sheet').hidden) { lastFocus = document.activeElement; sheetStack = []; }
  else if (sheetCur) sheetStack.push(sheetCur);
  sheetCur = { title, render }; drawSheet();
}
function drawSheet() {
  $('#sheetTitle').textContent = sheetCur.title;
  $('#sheetBack').hidden = !sheetStack.length;
  const body = $('#sheetBody'); body.innerHTML = '';
  $('#sheet').hidden = false;
  $('.panel-sheet').scrollTop = 0;
  $('#sheetClose').focus();
  sheetCur.render(body);
}
function sheetGoBack() { if (!sheetStack.length) { closeSheet(); return; } sheetCur = sheetStack.pop(); drawSheet(); }
function openSheet(title, html, after) { showSheet(title, body => { body.innerHTML = html; if (after) after(body); }); }
function closeSheet() {
  if (typeof pron !== 'undefined' && pron.rec) { pron.rec.stop(); pron.rec = null; }
  sheetStack = []; sheetCur = null;
  $('#sheet').hidden = true; $('#sheetBody').innerHTML = '';
  if (lastFocus && lastFocus.focus) lastFocus.focus();
}
function dictPrompt(q, ctx) {
  return `Entrée de dictionnaire pour « ${q} »${ctx ? ` tel qu’utilisé dans la phrase « ${ctx} »` : ''}.
Si c’est un mot ou une expression en français, choisis le mot indonésien courant le plus naturel dans le registre cible et remplis l’entrée pour ce mot indonésien.
Si le mot est mal orthographié ou écrit à la néerlandaise (ex. : « kantoor » pour « kantor », « oe » pour « u », « dj » pour « j »), identifie le mot indonésien voulu, remplis l’entrée pour celui-ci et commence l’explication par la bonne orthographe.
- mot : le mot indonésien.
- kata_dasar : le mot racine (identique au mot s’il n’a pas d’affixe).
- nature : nature grammaticale, en français (ex. : verbe, nom, adjectif, particule, expression).
- traductions : 1 à 4 sens en français, le plus courant d’abord${ctx ? ', en commençant par le sens dans la phrase donnée' : ''}.
- explication : 1 ou 2 phrases en français : affixes, nuance, registre (si c’est une forme parlée, donne sa forme standard), piège éventuel.
- exemple_id : une phrase simple et naturelle dans le registre cible${ctx ? ', différente de la phrase donnée' : ''}.
- exemple_fr : sa traduction française naturelle.`;
}
const BATCH_SCHEMA = { type: 'OBJECT', properties: { entrees: { type: 'ARRAY', items: { type: 'OBJECT',
  properties: { forme: { type: 'STRING' }, ...DICT_SCHEMA.properties }, required: ['forme'].concat(DICT_SCHEMA.required) } } }, required: ['entrees'] };
const wordInflight = new Map(); let prefetchLog = [];
// Prépare d’un coup les fiches de tous les mots d’une phrase, pendant que tu la lis
function prefetchWords(text) {
  if (!st.settings.apiKey || !text) return;
  const now = Date.now(); prefetchLog = prefetchLog.filter(x => now - x < 60000);
  if (prefetchLog.length >= 3) return;
  const forms = [...new Set(String(text).match(/[\p{L}\d'’-]*[\p{L}\d]/gu) || [])]
    .filter(w => { const k = norm(w); return k && !/^\d+$/.test(k) && !st.dict.has(dk(k)) && !wordInflight.has(dk(k)); }).slice(0, 12);
  if (!forms.length) return;
  prefetchLog.push(now);
  const p = aiJSON(`Phrase : « ${text} ».
Pour chacun de ces mots, tels qu’ils apparaissent dans la phrase : ${forms.map(f => '« ' + f + ' »').join(', ')}, donne une entrée de dictionnaire concise.
- forme : le mot exactement comme je te l’ai donné.
- mot : le mot indonésien.
- kata_dasar : sa racine (identique s’il n’a pas d’affixe).
- nature : nature grammaticale, en français.
- traductions : 1 à 3 sens en français, en commençant par le sens qu’il a dans cette phrase.
- explication : 1 phrase courte en français (affixe, forme parlée et forme standard, nuance).
- exemple_id : une autre phrase simple et naturelle dans le registre cible.
- exemple_fr : sa traduction.`, BATCH_SCHEMA, true, undefined, { bg: true }).then(r => {
    (r.entrees || []).forEach(x => {
      const { forme, ...e } = x, k = dk(norm(forme || x.mot)); if (k === dk('')) return;
      const rec = { key: k, ...e, at: 0, upd: Date.now() };
      if (!st.dict.has(k)) { st.dict.set(k, rec); DB.put('dict', rec).catch(() => {}); }
      const k2 = dk(norm(e.mot)); if (k2 !== dk('') && !st.dict.has(k2)) st.dict.set(k2, { ...rec, key: k2 });
    });
    scheduleSync();
  }).catch(() => {}).finally(() => forms.forEach(f => wordInflight.delete(dk(norm(f)))));
  forms.forEach(f => wordInflight.set(dk(norm(f)), p));
}
async function singleLookup(q, ctx, key) {
  const r = await aiJSON(dictPrompt(q, ctx), DICT_SCHEMA, true);
  const e = { key, ...r, at: Date.now(), upd: Date.now() }; scheduleSync();
  st.dict.set(key, e);
  const k2 = dk(norm(r.mot));
  if (k2 !== dk('') && k2 !== key && !st.dict.has(k2)) st.dict.set(k2, { ...e, key: k2 });
  DB.put('dict', e).catch(() => {});
  return e;
}
async function lookup(q, ctx) {
  const key = dk(norm(q) || q.toLowerCase().trim());
  let e = st.dict.get(key);
  if (!e) {
    // Une préparation groupée est en cours : on lui laisse un court instant, puis on lance aussi une recherche directe
    const pend = wordInflight.get(key);
    if (pend) e = await Promise.race([pend.then(() => st.dict.get(key)), sleep(1200).then(() => null)]);
    if (!e) {
      const single = singleLookup(q, ctx, key);
      e = pend ? await Promise.race([single, pend.then(() => st.dict.get(key) || single)]) : await single;
    }
    e.at = Date.now(); DB.put('dict', e).catch(() => {});
    return e;
  }
  e.at = Date.now(); DB.put('dict', e).catch(() => {});
  return e;
}
function entryHTML(e) {
  const root = e.kata_dasar && norm(e.kata_dasar) !== norm(e.mot)
    ? `<p class="gram">Racine : <button class="root" data-root="${esc(e.kata_dasar)}">${esc(e.kata_dasar)}</button></p>` : '';
  return `<p class="lemma"><span lang="id">${esc(e.mot)}</span> <button class="say" data-say-word="${esc(e.mot)}">▶ Écouter</button></p>
    <p class="gram">${esc(e.nature)}</p>${root}
    <ol class="senses">${(e.traductions || []).map(t => `<li>${esc(t)}</li>`).join('')}</ol>
    <p>${esc(e.explication)}</p>
    <div class="example"><p lang="id">${sentenceHTML(e.exemple_id)}</p><p class="fr">${esc(e.exemple_fr)}</p>
      <button class="say" data-say-ex="1">▶ Écouter l’exemple</button></div>
    <div class="row" style="margin-top:.4rem"><button class="btn primary" data-learn="1" ${wordItem(e.mot) ? 'disabled' : ''}>${wordItem(e.mot) ? 'Dans tes mots ✓' : 'Apprendre ce mot'}</button>
    <button class="btn" data-addex="1">Ajouter l’exemple à mes révisions</button></div>`;
}
function wireEntry(box, e) {
  const sw = box.querySelector('[data-say-word]'); if (sw) sw.addEventListener('click', ev => speak(e.mot, 'mot', ev.currentTarget));
  const sx = box.querySelector('[data-say-ex]'); if (sx) sx.addEventListener('click', ev => speak(e.exemple_id, 'phrase', ev.currentTarget));
  const rt = box.querySelector('[data-root]'); if (rt) rt.addEventListener('click', () => showEntry(box, rt.dataset.root));
  box.querySelectorAll('.example [data-w]').forEach(b => b.addEventListener('click', () => showEntry(box, b.dataset.w, e.exemple_id)));
  const learn = box.querySelector('[data-learn]');
  if (learn) learn.addEventListener('click', () => {
    learn.disabled = true; learn.textContent = 'Dans tes mots ✓';
    addSentences([entryToWord(e)]);
    setTimeout(() => { renderWords(); updateBadge(); if (!cur && $('#view-rev').classList.contains('active')) showNext(); }, 0);
  });
  const add = box.querySelector('[data-addex]');
  if (add) add.addEventListener('click', () => {
    add.disabled = true; add.textContent = 'Ajouté à tes révisions ✓';
    const res = addSentences([{ id: e.exemple_id, fr: e.exemple_fr, contexte: '', note: `${e.mot} : ${(e.traductions || [])[0] || ''}. ${e.explication || ''}`.trim(), mots: [{ w: e.mot, fr: (e.traductions || [])[0] || '' }], source: 'dico' }]);
    if (!res.added) add.textContent = 'Déjà dans tes révisions';
    setTimeout(() => { renderPhrases(); updateBadge(); if (!cur && $('#view-rev').classList.contains('active')) showNext(); }, 0);
  });
}
async function showEntry(box, q, ctx, fallbackGloss) {
  box.innerHTML = `<p class="loading">Recherche de « ${esc(q)} »…</p>`;
  const slow = setTimeout(() => { const l = box.querySelector('.loading'); if (l) l.textContent = `Gemini est un peu lent, encore un instant…`; }, 6000);
  try {
    const e = await lookup(q, ctx);
    if (!box.isConnected) return;
    box.innerHTML = entryHTML(e); wireEntry(box, e);
    prefetch(e.exemple_id);
  } catch (err) {
    if (!box.isConnected) return;
    box.innerHTML = (fallbackGloss ? `<p class="lemma" lang="id">${esc(q)}</p><p>${esc(fallbackGloss)}</p>` : '') +
      `<p class="err">${esc(errMsg(err))}</p><button class="btn" data-retry="1">Réessayer</button>`;
    box.querySelector('[data-retry]').addEventListener('click', () => showEntry(box, q, ctx, fallbackGloss));
  } finally { clearTimeout(slow); }
}
function openWord(word, s) {
  const gloss = s && (s.mots || []).find(m => norm(m.w) === norm(word));
  openSheet('Mot', '<div class="wordBox"></div>', body => showEntry(body.firstElementChild, word, s && s.id, gloss ? gloss.fr : ''));
}
function openDict() {
  openSheet('Dictionnaire', `<form id="dictForm" class="row" autocomplete="off">
      <label class="sr" for="dictQ">Mot à chercher</label>
      <input type="search" id="dictQ" placeholder="Mot indonésien ou français" autocapitalize="off" spellcheck="false">
      <button class="btn primary">Chercher</button></form>
    <div id="dictRes" style="margin-top:1rem"></div>
    <h3>Mots consultés</h3><ul class="hist" id="dictHist"></ul>`, wireDict);
}
function wireDict() {
  const res = $('#dictRes');
  $('#dictForm').addEventListener('submit', ev => { ev.preventDefault(); const q = $('#dictQ').value.trim(); if (q) { showEntry(res, q); } });
  const seen = new Set(), hist = [...st.dict.values()].filter(e => e.at && dictOfLang(e)).sort((a, b) => b.at - a.at).filter(e => { const k = norm(e.mot); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 60);
  $('#dictHist').innerHTML = hist.length ? hist.map(e => `<li><button data-k="${esc(e.key)}" lang="id">${esc(e.mot)}</button></li>`).join('') : '<li class="note">Les mots que tu consultes apparaîtront ici, et resteront disponibles hors ligne.</li>';
  $('#dictHist').querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
    const e = st.dict.get(b.dataset.k); if (e) { res.innerHTML = entryHTML(e); wireEntry(res, e); res.scrollIntoView({ block: 'start' }); }
  }));
  setTimeout(() => $('#dictQ').focus(), 50);
}

/* ================= Question au prof ================= */
const TUTOR_SCHEMA = { type: 'OBJECT', properties: { reponse: { type: 'STRING' },
  exemples: { type: 'ARRAY', items: { type: 'OBJECT', properties: { id: { type: 'STRING' }, fr: { type: 'STRING' } }, required: ['id', 'fr'] } } }, required: ['reponse', 'exemples'] };
const tutorSystem = () => `Tu es un professeur d’indonésien natif, patient et clair, qui répond aux questions d’un francophone de niveau ${LEVEL_TXT[lvl().level]} à propos d’un exercice ou d’une correction.
${register()}
- reponse : ta réponse en français, au tutoiement, directe et concrète (2 à 6 phrases). Mets les mots indonésiens entre « ». Si l’apprenant conteste une correction et qu’il a raison, dis-le franchement.
- exemples : 0 à 3 phrases indonésiennes courtes, dans le registre cible, qui illustrent ta réponse, avec leur traduction (liste vide si ce n’est pas utile).
Réponds uniquement avec le JSON demandé.`;
const tutorThreads = new Map();
let currentTutor = null;
function openTutor(key, ctx, summary, chips) {
  let th = tutorThreads.get(key);
  if (!th) { th = { ctx, summary, chips, msgs: [], waiting: false, error: null }; tutorThreads.set(key, th); }
  showSheet('Question au prof', () => { currentTutor = th; renderTutor(th, true); });
}
function renderTutor(th, focus) {
  if (currentTutor !== th || $('#sheet').hidden || !sheetCur || sheetCur.title !== 'Question au prof') return;
  const body = $('#sheetBody'), old = $('#tInput'), draft = old ? old.value : '';
  const chips = th.chips || ['Pourquoi ?', 'Donne-moi d’autres exemples', 'Ma réponse est-elle vraiment fausse ?'];
  body.innerHTML = `<div class="tctx">${th.summary}</div>
    <div class="tmsgs">${th.msgs.map((m, i) => m.role === 'me'
      ? `<div class="msg me"><p class="txt">${esc(m.text)}</p></div>`
      : `<div class="msg ai"><p class="who">Prof</p><p>${esc(m.text)}</p>${(m.ex || []).map((e, j) => `<div class="tex">
          <p lang="id"><b>${esc(e.id)}</b></p><p class="note">${esc(e.fr)}</p>
          <div class="acts"><button class="say" data-tplay="${i}:${j}">▶ Écouter</button><button class="say" data-tadd="${i}:${j}" ${e.saved ? 'disabled' : ''}>${e.saved ? 'Ajouté ✓' : '+ Révisions'}</button></div></div>`).join('')}</div>`).join('')}
      ${th.waiting ? '<p class="typing">Le prof réfléchit…</p>' : ''}
      ${th.error ? `<div class="fb"><p class="err">${esc(th.error)}</p><button class="btn" data-tretry="1">Réessayer</button></div>` : ''}</div>
    ${th.msgs.length ? '' : `<div class="kw tchips">${chips.map(c => `<button data-q="${esc(c)}">${esc(c)}</button>`).join('')}</div>`}
    <form class="tcomposer" id="tForm" autocomplete="off">
      <label for="tInput" class="sr">Ta question</label>
      <textarea id="tInput" rows="2" placeholder="Pose ta question, en français ou en indonésien"></textarea>
      <button class="btn primary" ${th.waiting ? 'disabled' : ''}>Envoyer</button></form>`;
  const input = $('#tInput'); input.value = draft;
  const send = q => { q = (q || '').trim(); if (!q || th.waiting) return; input.value = ''; th.msgs.push({ role: 'me', text: q }); runTutor(th); };
  $('#tForm').addEventListener('submit', e => { e.preventDefault(); send(input.value); });
  input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !matchMedia('(hover: none)').matches) { e.preventDefault(); send(input.value); } });
  body.querySelectorAll('[data-q]').forEach(b => b.addEventListener('click', () => send(b.dataset.q)));
  const rt = body.querySelector('[data-tretry]'); if (rt) rt.addEventListener('click', () => runTutor(th));
  body.querySelectorAll('[data-tplay]').forEach(b => b.addEventListener('click', ev => { const [i, j] = b.dataset.tplay.split(':').map(Number); speak(th.msgs[i].ex[j].id, 'phrase', ev.currentTarget); }));
  body.querySelectorAll('[data-tadd]').forEach(b => b.addEventListener('click', () => {
    const [i, j] = b.dataset.tadd.split(':').map(Number), e = th.msgs[i].ex[j];
    const r = addSentences([{ id: e.id, fr: e.fr, contexte: 'Question au prof', note: '', mots: [], source: 'prof' }]);
    e.saved = true; b.disabled = true; b.textContent = r.added ? 'Ajouté ✓' : 'Déjà dans tes révisions';
    setTimeout(() => { renderPhrases(); updateBadge(); }, 0);
  }));
  const panel = $('.panel-sheet'); panel.scrollTop = panel.scrollHeight;
  if (focus && !matchMedia('(hover: none)').matches) input.focus();
}
async function runTutor(th) {
  th.waiting = true; th.error = null; renderTutor(th);
  const hist = th.msgs.slice(-12).map(m => m.role === 'me' ? `Apprenant : ${m.text}` : `Prof : ${m.text}${m.ex && m.ex.length ? ' (exemples : ' + m.ex.map(e => e.id).join(' / ') + ')' : ''}`).join('\n');
  try {
    const r = await aiJSON(`Contexte :\n${th.ctx}\n\nÉchange jusqu’ici :\n${hist}\n\nRéponds à la dernière question de l’apprenant.`, TUTOR_SCHEMA, true, tutorSystem());
    th.msgs.push({ role: 'prof', text: r.reponse, ex: (r.exemples || []).filter(e => e.id).slice(0, 3) });
    (r.exemples || []).slice(0, 3).forEach(e => prefetch(e.id));
  } catch (e) { th.error = errMsg(e); }
  th.waiting = false; renderTutor(th);
}

/* ================= Mots du jour ================= */
const EYE = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="3" fill="currentColor"/></svg>';
const md = { period: 'today', shown: new Set(), all: null };
// Mots consultés dans le dictionnaire, mots révisés et mots-clés des phrases révisées pendant la période
function wordsOfPeriod(from, to) {
  const map = new Map();
  const add = (w, fr, src, t) => {
    const k = norm(w); if (!k || !fr) return;
    const e = map.get(k);
    if (e) { e.src.add(src); if (!e.fr) e.fr = fr; } else map.set(k, { k, w, fr, src: new Set([src]), t });
  };
  st.dict.forEach(e => { if (dictOfLang(e) && e.at >= from && e.at < to && e.mot) add(e.mot, (e.traductions || []).slice(0, 2).join(', '), 'consulté', e.at); });
  st.sentences.forEach(x => { if (x.kind === 'mot' && x.created >= from && x.created < to) add(x.id, (x.trads && x.trads.length ? x.trads : [x.fr]).slice(0, 2).join(', '), 'ajouté aux révisions', x.created); });
  st.cards.forEach(c => {
    if (!c.last || c.last < from || c.last >= to) return;
    const x = st.sentences.get(c.sid); if (!x) return;
    if (x.kind === 'mot') add(x.id, (x.trads && x.trads.length ? x.trads : [x.fr]).slice(0, 2).join(', '), 'révisé', c.last);
    else (x.mots || []).forEach(m => add(m.w, m.fr, 'dans une phrase', c.last));
  });
  return [...map.values()].sort((a, b) => a.w.localeCompare(b.w, 'id'));
}
function periodRange(p) {
  const start = dayStart(Date.now());
  if (p === 'yest') return [start - DAY, start];
  if (p === 'week') return [start - 6 * DAY, Infinity];
  return [start, Infinity];
}
function openDayWords() {
  md.period = 'today'; md.all = st.settings.mdMode !== 'hidden'; md.shown = new Set();
  showSheet('Mots du jour', renderDayWords);
}
function renderDayWords(body) {
  const mine = st.settings.mdFilter === 'mine';
  const learning = new Set([...st.sentences.values()].filter(x => x.kind === 'mot').map(x => norm(x.id)));
  const list = wordsOfPeriod(...periodRange(md.period)).filter(r => !mine || learning.has(r.k));
  const vis = r => md.all ? !md.shown.has(r.k) : md.shown.has(r.k); // en mode visible, « shown » sert à masquer une ligne
  body.innerHTML = `<div class="seg" id="mdPeriod" role="group" aria-label="Période">
      ${[['today', 'Aujourd’hui'], ['yest', 'Hier'], ['week', '7 jours']].map(([k, l]) => `<button data-p="${k}" aria-pressed="${md.period === k}">${l}</button>`).join('')}</div>
    <div class="seg mdfilter" id="mdFilter" role="group" aria-label="Quels mots">
      <button data-f="all" aria-pressed="${!mine}">Tous les mots vus</button><button data-f="mine" aria-pressed="${mine}">Mes mots à réviser</button></div>
    <div class="mdtools"><span class="note">${list.length} mot${list.length > 1 ? 's' : ''}</span>
      ${list.length ? `<button class="btn" id="mdAll">${md.all ? 'Tout masquer' : 'Tout afficher'}</button>` : ''}</div>
    ${list.length ? `<table class="mdtable"><thead><tr><th scope="col">Indonésien</th><th scope="col">Français</th></tr></thead><tbody>
      ${list.map(r => `<tr><td><span class="mdw"><button class="mdword" data-w="${esc(r.w)}" lang="id">${esc(r.w)}</button>
          <button class="say mini" data-mplay="${esc(r.w)}" aria-label="Écouter ${esc(r.w)}">▶</button></span>
          <small>${esc([...r.src].join(', '))}</small></td>
        <td>${vis(r) ? `<button class="mdfr" data-k="${esc(r.k)}" title="Masquer">${esc(r.fr)}</button>`
          : `<button class="eye" data-k="${esc(r.k)}" aria-label="Afficher la traduction de ${esc(r.w)}">${EYE}</button>`}</td></tr>`).join('')}
      </tbody></table>`
    : mine ? `<p class="note">Aucun de tes mots à réviser pour cette période. Ajoute des mots depuis le dictionnaire avec « Apprendre ce mot ».</p>`
    : `<p class="note">Aucun mot pour cette période. Les mots apparaissent ici quand tu les consultes dans le dictionnaire, quand tu révises tes mots, ou quand tu révises une phrase qui a des mots-clés.</p>`}`;
  body.querySelectorAll('#mdFilter button').forEach(b => b.addEventListener('click', () => { st.settings.mdFilter = b.dataset.f; saveSettings(); md.shown = new Set(); renderDayWords(body); }));
  body.querySelectorAll('#mdPeriod button').forEach(b => b.addEventListener('click', () => { md.period = b.dataset.p; md.shown = new Set(); renderDayWords(body); }));
  const all = body.querySelector('#mdAll'); if (all) all.addEventListener('click', () => { md.all = !md.all; md.shown = new Set(); renderDayWords(body); });
  body.querySelectorAll('[data-k]').forEach(b => b.addEventListener('click', () => {
    md.shown.has(b.dataset.k) ? md.shown.delete(b.dataset.k) : md.shown.add(b.dataset.k); renderDayWords(body);
  }));
  body.querySelectorAll('[data-mplay]').forEach(b => b.addEventListener('click', ev => speak(b.dataset.mplay, 'mot', ev.currentTarget)));
  body.querySelectorAll('.mdword').forEach(b => b.addEventListener('click', () => openWord(b.dataset.w)));
}

/* ================= Mes phrases ================= */
function whenLabel(sid) {
  const x = st.sentences.get(sid);
  const cs = (x && x.kind === 'mot' ? WORD_TYPES : PHR_TYPES).map(t => st.cards.get(sid + ':' + t)).filter(c => c && c.state !== 'new');
  if (!cs.length) return x && x.kind === 'mot' ? 'Nouveau' : 'Nouvelle';
  const c = cs.sort((a, b) => a.due - b.due)[0];
  const days = Math.round((dayStart(c.due) - dayStart(Date.now())) / DAY);
  if (days <= 0) return 'À revoir aujourd’hui';
  if (days === 1) return 'Prochaine révision demain';
  return `Prochaine révision dans ${days} jours`;
}
function openPhrase(sid) {
  const s = st.sentences.get(sid); if (!s) return;
  showSheet('Phrase', body => {
    body.innerHTML = `<p class="big" lang="id">${sentenceHTML(s.id)}</p>
      <button class="say" data-ps="play">▶ Écouter</button>
      <p class="pfr">${esc(s.fr)}</p>
      ${s.contexte ? `<p class="ctx">${esc(s.contexte)}</p>` : ''}
      ${s.note ? `<p>${esc(s.note)}</p>` : ''}
      ${s.mots && s.mots.length ? `<div class="kw">${s.mots.map(m => `<button data-w="${esc(m.w)}">${esc(m.w)} <i>${esc(m.fr)}</i></button>`).join('')}</div>` : ''}
      <div class="alts palts"></div>
      <p class="note">Touche un mot pour voir sa traduction, sa racine et un exemple. ${esc(whenLabel(s.sid))}.</p>
      <div class="row" style="margin-top:.8rem"><button class="btn" data-ps="pron">${MIC_SM} Prononcer</button><button class="btn primary" data-ps="ask">Poser une question au prof</button>
      <button class="btn danger" data-ps="del">Supprimer</button></div>`;
    body.querySelector('[data-ps="play"]').addEventListener('click', ev => speak(s.id, 'phrase', ev.currentTarget));
    body.querySelector('[data-ps="pron"]').addEventListener('click', () => openPron(s.id, 'phrase'));
    body.querySelectorAll('.big [data-w], .kw [data-w]').forEach(b => b.addEventListener('click', () => openWord(b.dataset.w, s)));
    body.querySelector('[data-ps="ask"]').addEventListener('click', () => openTutor('phr:' + s.sid,
      `Phrase étudiée : « ${s.id} »\nSens : « ${s.fr} »${s.contexte ? `\nContexte : ${s.contexte}` : ''}${s.note ? `\nNote : ${s.note}` : ''}`,
      `<p lang="id"><b>${esc(s.id)}</b></p><p>${esc(s.fr)}</p>`,
      ['Explique-moi le vocabulaire', 'Décompose la phrase mot à mot', 'Donne-moi d’autres exemples']));
    body.querySelector('[data-ps="del"]').addEventListener('click', async () => { if (await deleteSentence(s.sid)) closeSheet(); });
    renderAlts(s, body.querySelector('.palts'));
    prefetch(s.id); prefetchWords(s.id);
  });
}
async function deleteSentence(sid) {
  const s = st.sentences.get(sid);
  if (!s || !ask(`Supprimer « ${s.id} » et sa progression ?`)) return false;
  removeSentence(sid, Date.now());
  renderPhrases(); updateBadge(); scheduleSync();
  return true;
}
// Suppression mémorisée (« pierre tombale ») pour qu’elle se propage aux autres appareils
function removeSentence(sid, when) {
  st.tomb[sid] = Math.max(st.tomb[sid] || 0, when);
  st.sentences.delete(sid);
  ['prod', 'ecoute'].forEach(t => st.cards.delete(sid + ':' + t));
  if (cur && cur.sid === sid) cur = null;
  DB.del('sentences', sid).catch(() => {}); ['prod', 'ecoute'].forEach(t => DB.del('cards', sid + ':' + t).catch(() => {}));
  DB.put('meta', { k: 'tomb', v: st.tomb }).catch(() => {});
}
function whenPill(sid) {
  const x = st.sentences.get(sid), types = x && x.kind === 'mot' ? WORD_TYPES : PHR_TYPES;
  const cs = types.map(t => st.cards.get(sid + ':' + t)).filter(c => c && c.state !== 'new');
  if (!cs.length) return `<span class="spill new">${x && x.kind === 'mot' ? 'Nouveau' : 'Nouvelle'}</span>`;
  const c = cs.sort((a, b) => a.due - b.due)[0], d = Math.round((dayStart(c.due) - dayStart(Date.now())) / DAY);
  if (d <= 0) return '<span class="spill today">Aujourd’hui</span>';
  const txt = d === 1 ? 'Demain' : d < 14 ? `Dans ${d} j` : d < 60 ? `Dans ${Math.round(d / 7)} sem.` : `Dans ${Math.round(d / 30)} mois`;
  return `<span class="spill${d >= 14 ? ' far' : ''}">${txt}</span>`;
}
function renderWords() {
  const box = $('#wordList'); if (!box) return;
  const q = sameText($('#wordSearch').value || '');
  const all = [...st.sentences.values()].filter(x => x.kind === 'mot');
  const list = all.sort((a, b) => a.id.localeCompare(b.id, 'id')).filter(x => !q || sameText(x.id).includes(q) || sameText((x.trads || []).join(' ')).includes(q));
  $('#wordCount').textContent = `(${all.length})`;
  box.innerHTML = list.length ? list.map(x => `<li>
      <button class="popen" data-wopen="${x.sid}"><span class="id" lang="id">${esc(x.id)}</span><span class="fr">${esc((x.trads && x.trads.length ? x.trads : [x.fr]).slice(0, 3).join(', '))}</span></button>
      <div class="rcol">${whenPill(x.sid)}<div class="acts"><button class="icon" data-wplay="${x.sid}" aria-label="Écouter">▶</button></div></div></li>`).join('')
    : `<li><span class="note">${all.length ? 'Aucun mot ne correspond.' : 'Aucun mot pour l’instant. Dans le dictionnaire, touche « Apprendre ce mot », ou ajoute ci-dessus des mots que tu as déjà consultés.'}</span></li>`;
}
function openWordItem(sid) {
  const x = st.sentences.get(sid); if (!x) return;
  const e = { mot: x.id, kata_dasar: x.racine, nature: x.nature, traductions: x.trads && x.trads.length ? x.trads : [x.fr], explication: x.note, exemple_id: x.exId, exemple_fr: x.exFr };
  showSheet('Mot', body => {
    body.innerHTML = `<div class="wordBox">${entryHTML(e)}</div><p class="note">${esc(whenLabel(sid))}.</p>
      <div class="row"><button class="btn" data-wask="1">Poser une question au prof</button><button class="btn danger" data-wdel="1">Retirer de mes mots</button></div>`;
    wireEntry(body.querySelector('.wordBox'), e);
    body.querySelector('[data-wask]').addEventListener('click', () => openTutor('mot:' + sid, `Mot étudié : « ${x.id} » (${x.nature}) : ${(e.traductions || []).join(', ')}. Exemple : « ${x.exId} » (${x.exFr}).`,
      `<p lang="id"><b>${esc(x.id)}</b></p><p>${esc(e.traductions.join(', '))}</p>`, ['Comment l’utiliser ?', 'Donne-moi d’autres exemples', 'Quels mots de la même famille ?']));
    body.querySelector('[data-wdel]').addEventListener('click', () => {
      if (!ask(`Retirer « ${x.id} » de tes mots et sa progression ?`)) return;
      removeSentence(sid, Date.now()); scheduleSync(); renderWords(); updateBadge(); closeSheet();
    });
  });
}
function openAddConsulted() {
  const items = [...st.dict.values()].filter(e => e.at && e.mot && dictOfLang(e) && !wordItem(e.mot)).sort((a, b) => b.at - a.at);
  const seenW = new Set(), list = items.filter(e => { const k = sameText(e.mot); if (seenW.has(k)) return false; seenW.add(k); return true; }).slice(0, 80);
  openSheet('Mots consultés', list.length ? `<p class="note">Coche les mots que tu veux apprendre.</p>
    <ul class="plist preview">${list.map((e, i) => `<li><input type="checkbox" id="cw${i}" checked><label for="cw${i}" style="margin:0;font-weight:400"><b lang="id">${esc(e.mot)}</b> <span class="fr">${esc((e.traductions || []).slice(0, 2).join(', '))}</span></label></li>`).join('')}</ul>
    <button class="btn primary wide" id="cwAdd">Ajouter à mes mots</button>` : '<p>Tous les mots que tu as consultés sont déjà dans ta liste.</p>', body => {
    const b = body.querySelector('#cwAdd'); if (!b) return;
    b.addEventListener('click', () => {
      const r = addSentences(list.filter((e, i) => body.querySelector('#cw' + i).checked).map(entryToWord));
      toast(`${r.added} mot${r.added > 1 ? 's' : ''} ajouté${r.added > 1 ? 's' : ''}.`);
      closeSheet(); renderWords(); updateBadge();
    });
  });
}
function setPhrMode(mode) {
  document.querySelectorAll('#phrSeg button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.pm === mode)));
  $('#phrPhrases').hidden = mode !== 'phr'; $('#phrMots').hidden = mode !== 'mot';
  if (mode === 'mot') renderWords(); else renderPhrases();
}
function renderPhrases() {
  const q = sameText($('#phrSearch').value || '');
  const phr = [...st.sentences.values()].filter(x => x.kind !== 'mot');
  const list = phr.sort((a, b) => b.created - a.created)
    .filter(s => !q || sameText(s.id).includes(q) || sameText(s.fr).includes(q));
  $('#phrCount').textContent = `(${phr.length})`;
  $('#phrList').innerHTML = list.length ? list.map(s => `<li>
      <button class="popen" data-open="${s.sid}"><span class="id" lang="id">${esc(s.id)}</span><span class="fr">${esc(s.fr)}</span></button>
      <div class="rcol">${whenPill(s.sid)}<div class="acts"><button class="icon" data-play="${s.sid}" aria-label="Écouter">▶</button>
      <button class="icon" data-del="${s.sid}" aria-label="Supprimer">✕</button></div></div></li>`).join('')
    : '<li><span class="note">Aucune phrase ne correspond.</span></li>';
}
const saveJobs = () => DB.put('meta', { k: 'jobs', v: st.jobs }).catch(() => {});
let jobRunning = false;
function addJob(kind, label, prompt) {
  st.jobs.push({ jid: uid(), kind, label, prompt, status: 'pending', created: Date.now() });
  saveJobs(); renderJobs(); runJobs();
}
async function runJobs() {
  if (jobRunning) return;
  jobRunning = true;
  try {
    let j;
    while ((j = st.jobs.find(x => x.status === 'pending'))) {
      j.started = Date.now(); renderJobs();
      try {
        const r = await aiJSON(j.prompt, SENT_SCHEMA);
        const phrases = (r.phrases || []).filter(p => p.id && p.fr);
        if (!phrases.length) throw new Error('Gemini n’a proposé aucune phrase. Réessaie.');
        j.secs = Math.round((Date.now() - j.started) / 1000);
        if (j.kind === 'own') {
          const res = await addSentences([{ ...phrases[0], source: 'perso' }]);
          st.jobs = st.jobs.filter(x => x !== j);
          toast(res.added ? `Ajoutée à tes révisions : ${phrases[0].id}` : 'Cette phrase était déjà dans tes révisions.');
          renderPhrases(); updateBadge(); if (!cur) showNext();
        } else {
          j.status = 'done'; j.result = phrases;
          toast(`${phrases.length} phrases prêtes à valider dans « Mes phrases ».`);
        }
      } catch (e) { j.status = 'error'; j.error = errMsg(e); }
      saveJobs(); renderJobs();
    }
  } finally { jobRunning = false; }
}
function renderJobs() {
  const box = $('#jobs');
  const ready = st.jobs.filter(j => j.status === 'done').length;
  $('#badgePhr').textContent = ready ? String(ready) : '';
  if (!st.jobs.length) { box.innerHTML = ''; return; }
  box.innerHTML = st.jobs.map(j => {
    if (j.status === 'pending') return `<div class="panel job"><p><b>${esc(j.label)}</b></p>
      <p class="note" data-timer="${j.jid}">${j.started ? 'Gemini prépare…' : 'En attente…'}</p>
      <p class="note">Tu peux continuer ailleurs ou fermer l’app : la demande reprendra à la prochaine ouverture.</p></div>`;
    if (j.status === 'error') return `<div class="panel job"><p><b>${esc(j.label)}</b></p><p class="err">${esc(j.error)}</p>
      <div class="row"><button class="btn" data-retry="${j.jid}">Réessayer</button><button class="btn" data-drop="${j.jid}">Supprimer</button></div></div>`;
    return `<div class="panel job"><h3 style="margin-top:.8rem">${esc(j.label)}</h3>
      <ul class="plist preview">${j.result.map((p, i) => `<li><input type="checkbox" id="pv${j.jid}_${i}" checked>
        <label for="pv${j.jid}_${i}" style="margin:0;font-weight:400"><span lang="id" style="font-weight:700">${esc(p.id)}</span><br><span class="fr">${esc(p.fr)}</span>
        ${p.note ? `<br><span class="note">${esc(p.note)}</span>` : ''}</label></li>`).join('')}</ul>
      <div class="row" style="margin-top:.8rem"><button class="btn primary" data-addsel="${j.jid}">Ajouter la sélection</button><button class="btn" data-drop="${j.jid}">Ignorer</button></div>
      ${j.secs ? `<p class="note">Préparé en ${j.secs} s.</p>` : ''}</div>`;
  }).join('');
}
async function jobsClick(e) {
  const b = e.target.closest('[data-retry],[data-drop],[data-addsel]'); if (!b) return;
  const j = st.jobs.find(x => x.jid === (b.dataset.retry || b.dataset.drop || b.dataset.addsel)); if (!j) return;
  if (b.dataset.retry) { j.status = 'pending'; j.error = null; saveJobs(); renderJobs(); runJobs(); return; }
  if (b.dataset.addsel) {
    const chosen = j.result.filter((p, i) => { const c = document.getElementById(`pv${j.jid}_${i}`); return c && c.checked; });
    const r = await addSentences(chosen);
    toast(`${r.added} phrase${r.added > 1 ? 's' : ''} ajoutée${r.added > 1 ? 's' : ''}` + (r.skipped ? `, ${r.skipped} déjà présente${r.skipped > 1 ? 's' : ''}.` : '.'));
    renderPhrases(); updateBadge(); if (!cur) showNext();
  }
  st.jobs = st.jobs.filter(x => x !== j); saveJobs(); renderJobs();
}
setInterval(() => {
  st.jobs.forEach(j => {
    if (j.status !== 'pending' || !j.started) return;
    const el = document.querySelector(`[data-timer="${j.jid}"]`);
    if (el) el.textContent = `Gemini prépare… ${Math.round((Date.now() - j.started) / 1000)} s`;
  });
}, 1000);

