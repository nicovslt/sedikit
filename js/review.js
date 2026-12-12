'use strict';
// Sedikit-sedikit · review.js — Révisions : répétition espacée (FSRS), cartes, séances, progression, exercices.
(window.SEDIKIT_PARTS = window.SEDIKIT_PARTS || {}).review = '26';

/* ================= Répétition espacée (FSRS-5) ================= */
// FSRS-START
const W = [0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575, 0.1192, 1.01925, 1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898, 0.51655, 0.6621];
const DECAY = -0.5, FACTOR = 19 / 81, RETENTION = 0.9;
const clampD = d => Math.min(10, Math.max(1, d));
const clampS = s => Math.max(0.1, s);
const FSRS = {
  R: (t, s) => Math.pow(1 + FACTOR * t / s, DECAY),
  interval: s => Math.max(1, Math.round(s / FACTOR * (Math.pow(RETENTION, 1 / DECAY) - 1))),
  S0: g => clampS(W[g - 1]),
  D0: g => clampD(W[4] - Math.exp(W[5] * (g - 1)) + 1),
  nextD(d, g) { const dp = d + (-W[6] * (g - 3)) * (10 - d) / 9; return clampD(W[7] * this.D0(4) + (1 - W[7]) * dp); },
  sRecall(d, s, r, g) {
    const hard = g === 2 ? W[15] : 1, easy = g === 4 ? W[16] : 1;
    return clampS(s * (1 + Math.exp(W[8]) * (11 - d) * Math.pow(s, -W[9]) * (Math.exp(W[10] * (1 - r)) - 1) * hard * easy));
  },
  sForget(d, s, r) {
    const sf = W[11] * Math.pow(d, -W[12]) * (Math.pow(s + 1, W[13]) - 1) * Math.exp(W[14] * (1 - r));
    return clampS(Math.min(sf, s / Math.exp(W[17] * W[18])));
  },
  sShort: (s, g) => clampS(s * Math.exp(W[17] * (g - 3 + W[18])))
};
// Une « journée » commence à 4 h du matin
function dayStart(t) { const d = new Date(t); d.setHours(4, 0, 0, 0); if (t < d.getTime()) d.setDate(d.getDate() - 1); return d.getTime(); }
function dueInDays(now, days) { const d = new Date(dayStart(now)); d.setDate(d.getDate() + days); return d.getTime(); }
function schedule(c, g, now) {
  const n = { ...c, reps: (c.reps || 0) + 1, last: now };
  const toDays = days => { n._ivl = days; n.due = dueInDays(now, days); };
  if (c.state === 'new') {
    n.D = FSRS.D0(g); n.S = FSRS.S0(g);
    if (g === 1) { n.state = 'learning'; n.due = now + MIN; } else { n.state = 'review'; toDays(Math.max(1, Math.round(n.S))); }
  } else if (c.state === 'learning' || c.state === 'relearning') {
    n.S = FSRS.sShort(c.S, g); n.D = FSRS.nextD(c.D, g);
    if (g === 1) { n.due = now + MIN; } else { n.state = 'review'; toDays(Math.max(1, Math.round(n.S))); }
  } else {
    const r = FSRS.R(Math.max(0, (now - c.last) / DAY), c.S);
    n.D = FSRS.nextD(c.D, g);
    if (g === 1) { n.S = FSRS.sForget(c.D, c.S, r); n.lapses = (c.lapses || 0) + 1; n.state = 'relearning'; n.due = now + MIN; }
    else { n.S = FSRS.sRecall(c.D, c.S, r, g); toDays(FSRS.interval(n.S)); }
  }
  return n;
}
function scheduleAll(c, now) {
  const r = [1, 2, 3, 4].map(g => schedule(c, g, now));
  if (c.state === 'review') {
    const h = Math.min(r[1]._ivl, r[2]._ivl), g = Math.max(r[2]._ivl, h + 1), e = Math.max(r[3]._ivl, g + 1);
    [h, g, e].forEach((v, i) => { r[i + 1]._ivl = v; r[i + 1].due = dueInDays(now, v); });
  }
  return r;
}
// FSRS-END
function fmtNext(n, now) {
  if (n._ivl === undefined) { return Math.max(1, Math.round((n.due - now) / MIN)) + ' min'; }
  const d = n._ivl;
  if (d === 1) return '1 jour';
  if (d < 30) return d + ' jours';
  if (d < 365) return Math.round(d / 30) + ' mois';
  return (d / 365).toFixed(1).replace('.', ',') + ' an';
}


/* ================= File de révision ================= */
function daily() {
  const k = new Date(dayStart(Date.now())).toDateString();
  if (st.daily.day !== k) st.daily = { day: k, newCount: 0, newWords: 0 };
  return st.daily;
}
const typeOn = t => !!(st.settings.revTypes || {})[t];
const active = c => st.sentences.has(c.sid) && typeOn(c.type);
function dueCards(limit) {
  return [...st.cards.values()].filter(c => c.state !== 'new' && active(c) && c.due <= limit).sort((a, b) => a.due - b.due);
}
// La première carte d’un élément (par ordre de difficulté) ouvre la voie aux autres, le lendemain
function leadType(sid) {
  const x = st.sentences.get(sid); if (!x) return null;
  return (x.kind === 'mot' ? WORD_TYPES : PHR_TYPES).find(t => typeOn(t) && st.cards.has(sid + ':' + t));
}
function eligibleNew(unlimited) {
  const d = daily(), today = dayStart(Date.now());
  const leftP = unlimited ? 1e9 : Math.max(0, st.settings.newPerDay + (d.extraP || 0) - (d.newCount || 0));
  const leftW = unlimited ? 1e9 : Math.max(0, (st.settings.newWordsPerDay ?? 10) + (d.extraW || 0) - (d.newWords || 0));
  if (!leftP && !leftW) return [];
  const ok = c => {
    const lead = leadType(c.sid); if (c.type === lead) return true;
    const lc = st.cards.get(c.sid + ':' + lead); return lc && lc.state !== 'new' && lc.last < today;
  };
  const cand = [...st.cards.values()].filter(c => c.state === 'new' && active(c) && ok(c))
    .sort((a, b) => ((a.type === leadType(a.sid)) - (b.type === leadType(b.sid))) || a.created - b.created);
  const out = [], seen = new Set(); let p = 0, w = 0;
  for (const c of cand) {
    if (seen.has(c.sid)) continue;
    if (isWordType(c.type)) { if (w >= leftW) continue; w++; } else { if (p >= leftP) continue; p++; }
    seen.add(c.sid); out.push(c);
  }
  return out;
}
let cur = null, revealed = false, lastCid = null;
// Après « Terminé » : réviser en avance, ou s’entraîner librement sans toucher au calendrier
let sessionMode = null, practiceQ = [];
const AHEAD_DAYS = 7;
const aheadCards = () => dueCards(Date.now() + AHEAD_DAYS * DAY);
const practicePool = () => [...st.cards.values()].filter(c => c.state !== 'new' && active(c));
function pickCard() {
  const now = Date.now();
  if (sessionMode === 'practice') {
    practiceQ = practiceQ.filter(c => st.cards.has(c.cid) && active(c));
    if (!practiceQ.length) { sessionMode = null; return null; }
    return practiceQ.shift();
  }
  let list = dueCards(now).concat(eligibleNew());
  if (!list.length) list = dueCards(now + 20 * MIN);
  if (!list.length && sessionMode === 'ahead') { list = aheadCards(); if (!list.length) sessionMode = null; }
  if (!list.length) return null;
  return list.find(c => c.cid !== lastCid) || list[0];
}
function startPractice() {
  // Les cartes les plus fragiles d’abord, avec un peu de hasard
  practiceQ = practicePool().map(c => ({ c, k: (c.S || 1) * (0.6 + Math.random() * 0.8) })).sort((a, b) => a.k - b.k).slice(0, 20).map(x => x.c);
  sessionMode = 'practice'; showNext();
}
function moreNew() {
  const d = daily(), all = eligibleNew(true);
  const p = all.some(c => !isWordType(c.type)), w = all.some(c => isWordType(c.type));
  if (p) d.extraP = (d.extraP || 0) + (w ? 5 : 10);
  if (w) d.extraW = (d.extraW || 0) + (p ? 5 : 10);
  DB.put('meta', { k: 'daily', v: st.daily }).catch(() => {});
  showNext();
}
function stopSession() { sessionMode = null; practiceQ = []; showNext(); }
function updateBadge() {
  const due = dueCards(Date.now()).length, nw = eligibleNew().length;
  $('#badge').textContent = due + nw ? String(due + nw) : '';
  $('#counts').innerHTML = `<span><b>${due}</b>à revoir</span><span><b>${nw}</b>nouvelles</span>`;
}
// Trois choix indépendants : contenu, sens de traduction, écoute
const REV_OPTS = {
  content: { label: 'Contenu', opts: [['phr', 'Phrases'], ['mot', 'Mots'], ['both', 'Les deux']] },
  dir: { label: 'Sens', opts: [['fr-id', 'FR → ID'], ['id-fr', 'ID → FR'], ['both', 'Les deux']] },
  listen: { label: 'Écoute – phrase masquée', opts: [['on', 'Oui'], ['off', 'Non']] },
  cloze: { label: 'Phrases à trous', opts: [['on', 'Oui'], ['off', 'Non']] }
};
// rev = les choix de l’utilisateur ; revTypes = les types de cartes actifs qui en découlent
function revTypesFrom(r) {
  const phr = r.content !== 'mot', mot = r.content !== 'phr', fi = r.dir !== 'id-fr', if_ = r.dir !== 'fr-id';
  return { prod: phr && fi, lect: phr && if_, trou: phr && r.cloze !== 'off', ecoute: phr && r.listen !== 'off', wprod: mot && fi, wlect: mot && if_ };
}
function revFromTypes(t) {
  const phr = t.prod || t.lect || t.ecoute, mot = t.wprod || t.wlect, fi = t.prod || t.wprod, if_ = t.lect || t.wlect;
  return { content: phr && mot ? 'both' : mot ? 'mot' : 'phr', dir: fi && if_ ? 'both' : if_ ? 'id-fr' : 'fr-id',
    listen: t.ecoute ? 'on' : 'off', cloze: t.trou === false ? 'off' : 'on' };
}
function renderRevFilter() {
  const r = st.settings.rev;
  const summary = [{ phr: 'Phrases', mot: 'Mots', both: 'Phrases et mots' }[r.content],
    { 'fr-id': 'FR → ID', 'id-fr': 'ID → FR', both: 'dans les deux sens' }[r.dir] + (r.listen === 'on' && r.content !== 'mot' ? ', avec écoute' : '') + (r.cloze !== 'off' && r.content !== 'mot' ? ', avec trous' : '')];
  $('#revSummary').textContent = summary.join(', ');
  $('#revCtl').innerHTML = Object.entries(REV_OPTS).map(([k, g]) => {
    const off = (k === 'listen' || k === 'cloze') && r.content === 'mot';
    return `<div class="revgroup${off ? ' off' : ''}"><p class="revlab">${g.label}</p><div class="revseg" role="group" aria-label="${esc(g.label)}">
      ${g.opts.map(([v, l]) => `<button data-g="${k}" data-v="${v}" aria-pressed="${r[k] === v}" ${off ? 'disabled' : ''}>${esc(l)}</button>`).join('')}</div></div>`;
  }).join('');
}

/* ================= Affichage des cartes ================= */
function sentenceHTML(text) {
  return '<span class="sentence">' + String(text).split(/\s+/).filter(Boolean).map(tok => {
    const m = tok.match(/^([^\p{L}\d]*)([\p{L}\d'’-]*[\p{L}\d])([^\p{L}\d]*)$/u);
    if (!m) return `<span class="p">${esc(tok)}</span>`;
    return `<span>${esc(m[1])}<button class="w" data-w="${esc(m[2])}">${esc(m[2])}</button>${esc(m[3])}</span>`;
  }).join(' ') + '</span>';
}
const PARTICLES = new Set(['ya', 'sih', 'kok', 'dong', 'deh', 'nih', 'tuh', 'lho', 'kan', 'yuk', 'aja', 'di', 'ke', 'ini', 'itu', 'yang', 'dan']);
function clozeOf(s) {
  const words = String(s.id).split(/\s+/).filter(Boolean).map(coreWord);
  const keys = new Set((s.mots || []).map(m => norm(m.w)));
  let word = words.find(w => keys.has(norm(w)));
  if (!word) {
    const cands = words.filter(w => w.length >= 4 && !PARTICLES.has(norm(w)));
    word = cands.length ? cands[hashStr(s.sid) % cands.length] : words[0] || '';
  }
  const gloss = ((s.mots || []).find(m => norm(m.w) === norm(word)) || {}).fr || '';
  return { word, gloss, html: clozeHtml(s.id, word) || (() => esc(s.id)) };
}
let shownAt = 0;
// Phrase à trous à partir d’un texte et du mot à masquer
function clozeHtml(text, word) {
  const toks = String(text).split(/\s+/).filter(Boolean);
  const idx = toks.findIndex(t => norm(coreWord(t)) === norm(word));
  if (idx < 0) return null;
  return mode => toks.map((t, i) => {
    if (i !== idx) return `<span>${esc(t)}</span>`;
    const c = coreWord(t), k = t.indexOf(c), pre = t.slice(0, k), post = t.slice(k + c.length);
    return `<span>${esc(pre)}${mode === 'blank' ? '<span class="blank" aria-label="mot manquant">______</span>' : `<mark>${esc(c)}</mark>`}${esc(post)}</span>`;
  }).join(' ');
}
function showNext() {
  stopDictation();
  const area = $('#cardArea');
  cur = pickCard(); revealed = false;
  updateBadge();
  $('#sessionBar').innerHTML = sessionMode ? `<p>${sessionMode === 'ahead' ? 'Révision en avance' : 'Entraînement libre : ta progression n’est pas modifiée'}</p><button class="btn" data-sess="stop">Arrêter</button>` : '';
  if (!cur) {
    const next = [...st.cards.values()].filter(c => c.state !== 'new' && active(c)).sort((a, b) => a.due - b.due)[0];
    const when = next ? new Date(next.due).toLocaleDateString(LOCALE(), { weekday: 'long', day: 'numeric', month: 'long' }) : null;
    const nNew = eligibleNew(true).length, nAhead = aheadCards().length, nPool = practicePool().length;
    area.innerHTML = `<div class="card done"><h2 style="margin:0">Terminé pour aujourd’hui</h2>
      <p>${when ? 'Prochaine révision prévue : ' + esc(when) + '.' : 'Aucune carte en attente.'}</p>
      <p class="note">Tu veux continuer ?</p>
      <div class="donebtns">
        ${nNew ? `<button class="btn primary" data-sess="new"><b>10 nouvelles cartes de plus</b><span>${nNew} cartes pas encore vues</span></button>` : ''}
        ${nAhead ? `<button class="btn" data-sess="ahead"><b>Réviser en avance</b><span>${nAhead} carte${nAhead > 1 ? 's' : ''} prévue${nAhead > 1 ? 's' : ''} dans les ${AHEAD_DAYS} prochains jours</span></button>` : ''}
        ${nPool ? `<button class="btn" data-sess="practice"><b>Entraînement libre</b><span>${Math.min(20, nPool)} carte${nPool > 1 ? 's' : ''} déjà vue${nPool > 1 ? 's' : ''}, sans effet sur ta progression</span></button>` : ''}
        <button class="btn" data-sess="day"><b>Mots du jour</b><span>Le résumé des mots vus aujourd’hui</span></button>
        <button class="btn" data-sess="prog"><b>Ma progression</b><span>Série de jours, réussite, mémoire</span></button>
        <button class="btn" data-go="phr"><b>Ajouter des phrases ou des mots</b></button>
      </div>
      ${nAhead ? '<p class="note">Réviser en avance fonctionne, mais une carte revue trop tôt s’ancre un peu moins : les intervalles suivants grandiront moins vite.</p>' : ''}</div>`;
    return;
  }
  const s = st.sentences.get(cur.sid), t = cur.type;
  const answerBox = `<label class="sr" for="answer">Ta réponse</label>
      <div class="ansrow"><textarea id="answer" rows="2" placeholder="Ta réponse, écrite ou dictée (facultatif)" autocapitalize="off" autocomplete="off" spellcheck="false"></textarea>
      <button class="dictmic" id="dictBtn" aria-pressed="false" aria-label="Dicter ma réponse" title="Dicter ma réponse"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button></div>`;
  const front = {
    prod: `<p class="task">Dis-le en indonésien</p><p class="big">${esc(s.fr)}</p>${s.contexte ? `<p class="ctx">${esc(s.contexte)}</p>` : ''}${answerBox}`,
    lect: `<p class="task">Traduis en français</p><p class="big" lang="id">${sentenceHTML(s.id)}</p>
      <button class="say" id="sayFront">▶ Écouter</button>${s.contexte ? `<p class="ctx">${esc(s.contexte)}</p>` : ''}`,
    ecoute: `<p class="task">Écoute et comprends</p><button class="bigplay" id="bigplay" aria-label="Écouter la phrase">▶</button>
      ${s.contexte ? `<p class="ctx" style="text-align:center">${esc(s.contexte)}</p>` : ''}`,
    wlect: `<p class="task">Que veut dire ce mot ?</p><p class="big word" lang="id">${esc(s.id)}</p><button class="say" id="sayFront">▶ Écouter</button>`,
    wprod: `<p class="task">Comment dit-on en indonésien ?</p><p class="big word">${esc(s.fr)}</p>${s.nature ? `<p class="ctx">${esc(s.nature)}</p>` : ''}${answerBox}`,
    trou: t === 'trou' ? (() => { const z = clozeOf(s); return `<p class="task">Complète la phrase</p><p class="big cloze" lang="id">${z.html('blank')}</p>
      <p class="ctx">${esc(s.fr)}</p>${z.gloss ? `<p class="hintrow"><button class="say" id="hintBtn">Indice</button> <span id="hintTxt" hidden>${esc(z.word.charAt(0))}… : ${esc(z.gloss)}</span></p>` : ''}${answerBox}`; })() : ''
  }[t];
  area.innerHTML = `<article class="card"><div class="front">${front}<button class="btn primary wide" id="reveal">Voir la réponse</button></div></article>`;
  if (t === 'ecoute') {
    $('#bigplay').addEventListener('click', e => speak(s.id, 'phrase', e.currentTarget));
    speak(s.id, 'phrase', $('#bigplay'), null, true);
  }
  const sf = $('#sayFront'); if (sf) sf.addEventListener('click', e => speak(s.id, t === 'wlect' ? 'mot' : 'phrase', e.currentTarget));
  area.querySelectorAll('.front [data-w]').forEach(b => b.addEventListener('click', () => openWord(b.dataset.w, s)));
  $('#reveal').addEventListener('click', reveal);
  shownAt = Date.now();
  const hb = $('#hintBtn'); if (hb) hb.addEventListener('click', () => { $('#hintTxt').hidden = false; hb.remove(); });
  const db = $('#dictBtn'); if (db) db.addEventListener('click', () => startDictation(db, $('#answer')));
  if (t === 'prod') prefetch(s.id);
  if (t === 'wprod') prefetch(s.id);
  if (t === 'lect') prefetchWords(s.id);
}
function reveal() {
  if (!cur || revealed) return;
  stopDictation();
  revealed = true;
  const s = st.sentences.get(cur.sid), t = cur.type;
  const typed = $('#answer') ? $('#answer').value.trim() : '';
  const now = Date.now(), opts = scheduleAll(cur, now);
  const card = $('#cardArea .card');
  $('#reveal').remove();
  const ans = $('#answer'); if (ans) ans.readOnly = true;
  const pronBtn = `<button class="say" id="pronBtn">${MIC_SM} Prononcer</button>`;
  let back;
  if (isWordType(t)) {
    const ok = typed && sameText(typed) === sameText(s.id);
    back = `${t === 'wprod' ? `<p class="big word" lang="id">${esc(s.id)}</p>` : ''}<div class="row backbtns">${t === 'wprod' ? '<button class="say" id="sayBack">▶ Écouter</button>' : ''}${pronBtn}</div>
      ${typed ? (ok ? '<p class="good" style="margin-top:.6rem">✓ Exact</p>' : `<p class="yours">Ta réponse : ${esc(typed)}</p>`) : ''}
      <ol class="senses bigsenses">${(s.trads && s.trads.length ? s.trads : [s.fr]).map(x => `<li>${esc(x)}</li>`).join('')}</ol>
      ${s.nature ? `<p class="gram">${esc(s.nature)}</p>` : ''}
      ${s.racine && norm(s.racine) !== norm(s.id) ? `<p class="gram">Racine : <button class="root" data-w="${esc(s.racine)}">${esc(s.racine)}</button></p>` : ''}
      ${s.exId ? `<div class="example"><p lang="id">${sentenceHTML(s.exId)}</p><p class="fr">${esc(s.exFr)}</p>
        <button class="say" id="sayEx">▶ Écouter l’exemple</button></div>` : ''}
      ${s.note ? `<p class="expl">${esc(s.note)}</p>` : ''}`;
  } else if (t === 'trou') {
    const z = clozeOf(s), ok = typed && sameText(typed) === sameText(z.word);
    back = `<p class="big cloze" lang="id">${z.html('mark')}</p><div class="row backbtns"><button class="say" id="sayBack">▶ Écouter</button>${pronBtn}</div>
      ${typed ? (ok ? '<p class="good" style="margin-top:.6rem">✓ Exact</p>' : `<p class="yours">Attendu : <b lang="id">${esc(z.word)}</b>. Ta réponse : <span lang="id">${esc(typed)}</span></p>`) : ''}
      ${s.note ? `<p class="expl">${esc(s.note)}</p>` : ''}
      ${s.mots && s.mots.length ? `<div class="kw">${s.mots.map(m => `<button data-w="${esc(m.w)}">${esc(m.w)} <i>${esc(m.fr)}</i></button>`).join('')}</div>` : ''}`;
  } else {
    back = `${t === 'lect' ? `<p class="big">${esc(s.fr)}</p><div class="row backbtns">${pronBtn}</div>` : `<p class="big" lang="id">${sentenceHTML(s.id)}</p><div class="row backbtns"><button class="say" id="sayBack">▶ Écouter</button>${pronBtn}</div>`}
      ${t === 'ecoute' ? `<p class="fr">${esc(s.fr)}</p>` : ''}
      ${s.note ? `<p class="expl">${esc(s.note)}</p>` : ''}
      ${s.mots && s.mots.length ? `<div class="kw">${s.mots.map(m => `<button data-w="${esc(m.w)}">${esc(m.w)} <i>${esc(m.fr)}</i></button>`).join('')}</div>` : ''}
      ${typed && t === 'prod' ? '<div class="checkres" id="checkBox"></div>' : ''}
      <div class="alts" id="alts"></div>`;
  }
  card.insertAdjacentHTML('beforeend', `<div class="back">${back}</div>
    ${sessionMode === 'practice' ? '<div class="rate practice"><button class="btn primary" data-next="1">Carte suivante</button></div>' : `<div class="rate">
      ${['À revoir', 'Difficile', 'Bien', 'Facile'].map((l, i) => `<button class="g${i + 1}" data-g="${i + 1}"><b>${l}</b><span>${fmtNext(opts[i], now)}</span></button>`).join('')}
    </div>`}`);
  const nx = card.querySelector('[data-next]'); if (nx) nx.addEventListener('click', () => { stopAudio(); lastCid = cur.cid; showNext(); });
  const sb = $('#sayBack'); if (sb) sb.addEventListener('click', e => speak(s.id, isWordType(t) ? 'mot' : 'phrase', e.currentTarget));
  const sx = $('#sayEx'); if (sx) sx.addEventListener('click', e => speak(s.exId, 'phrase', e.currentTarget));
  card.querySelectorAll('.back [data-w]').forEach(b => b.addEventListener('click', () => openWord(b.dataset.w, isWordType(t) ? { id: s.exId, mots: [] } : s)));
  card.querySelectorAll('.rate button').forEach(b => b.addEventListener('click', () => rate(+b.dataset.g)));
  const pb = $('#pronBtn'); if (pb) pb.addEventListener('click', () => openPron(s.id, isWordType(t) ? 'mot' : 'phrase'));
  if (isWordType(t)) { prefetchWords(s.exId); return; }
  if (t === 'trou') { prefetchWords(s.id); return; }
  renderAlts(s);
  prefetchWords(s.id);
  if (typed && t === 'prod') renderCheck(s, typed);
  if (t === 'prod' && st.settings.autoBack) speak(s.id, 'phrase', $('#sayBack'), null, true);
}
function renderAlts(s, box = $('#alts')) {
  if (!box) return;
  if (!s.alternatives) {
    box.innerHTML = '<p class="note-in">Recherche d’autres façons de le dire…</p>';
    fetchAlts(s).then(() => { if (box.isConnected) renderAlts(s, box); });
    return;
  }
  if (!s.alternatives.length) { box.innerHTML = ''; return; }
  box.innerHTML = '<h3>Autres façons de le dire</h3>' + s.alternatives.map((a, i) => `<div class="alt">
      <span lang="id">${sentenceHTML(a.id)}</span> <button class="say mini" data-alt="${i}" aria-label="Écouter">▶</button>
      <small>${esc(a.nuance)}</small></div>`).join('');
  box.querySelectorAll('[data-alt]').forEach(b => b.addEventListener('click', ev => speak(s.alternatives[+b.dataset.alt].id, 'phrase', ev.currentTarget)));
  box.querySelectorAll('[data-w]').forEach(b => b.addEventListener('click', () => openWord(b.dataset.w, { id: b.closest('.alt').textContent, mots: [] })));
}
const altPending = new Set();
async function fetchAlts(s) {
  if (altPending.has(s.sid) || !st.settings.apiKey) { if (!st.settings.apiKey) s.alternatives = []; return; }
  altPending.add(s.sid);
  try {
    const r = await aiJSON(`Pour la phrase « ${s.id} » (sens : « ${s.fr} »), donne 0 à 3 autres façons courantes de dire la même chose dans le registre cible, avec pour chacune la nuance en quelques mots, en français. N’invente pas de variante artificielle : si la phrase n’a pas d’autre formulation naturelle, renvoie une liste vide.`, ALT_SCHEMA, true, undefined, { bg: true });
    s.alternatives = (r.alternatives || []).filter(a => a.id && sameText(a.id) !== sameText(s.id)).slice(0, 3);
    s.upd = Date.now(); DB.put('sentences', s).catch(() => {}); scheduleSync();
  } catch (e) { /* on réessaiera à la prochaine révision */ }
  finally { altPending.delete(s.sid); }
}
function renderCheck(s, typed) {
  const box = $('#checkBox'); if (!box) return;
  const forms = [s.id].concat((s.alternatives || []).map(a => a.id)).map(sameText);
  const ctx = `Exercice de traduction.
Phrase française : « ${s.fr} »
Réponse attendue : « ${s.id} »${(s.alternatives || []).length ? `\nVariantes acceptées : ${s.alternatives.map(a => '« ' + a.id + ' »').join(', ')}` : ''}
Réponse de l’apprenant : « ${typed} »`;
  const summary = `<p><b>${esc(s.fr)}</b></p><p>Attendu : <span lang="id">${esc(s.id)}</span></p><p>Ta réponse : <span lang="id">${esc(typed)}</span></p>`;
  const askBtn = '<button class="say" id="askBtn">Poser une question au prof</button>';
  const wireAsk = verdict => { const b = $('#askBtn'); if (b) b.addEventListener('click', () => openTutor('chk:' + s.sid + ':' + typed, ctx + (verdict ? '\n' + verdict : ''), summary)); };
  if (forms.includes(sameText(typed))) { box.innerHTML = '<p class="good">✓ Ta réponse correspond à une formulation courante.</p>' + askBtn; wireAsk('Verdict : correct (formulation courante).'); return; }
  (async () => {
    box.innerHTML = '<p class="note-in">Vérification de ta réponse…</p>';
    const t0 = Date.now();
    try {
      const r = await aiJSON(`Exercice de traduction. Phrase française : « ${s.fr} ». Réponse attendue : « ${s.id} »${(s.alternatives || []).length ? ` (variantes acceptées : ${s.alternatives.map(a => '« ' + a.id + ' »').join(', ')})` : ''}.
Réponse de l’apprenant : « ${typed} ».
- statut : « correct » si sa réponse est correcte et naturelle (même si elle diffère de la réponse attendue), « acceptable » si elle est compréhensible et correcte mais peu naturelle ou un peu trop formelle, « incorrect » si elle contient des fautes ou change le sens. ${STRICT_TXT[lvl().strict]}
- commentaire : 1 ou 2 phrases en français, au tutoiement, concrètes et encourageantes.
- corrige : sa réponse corrigée en gardant ses mots au maximum (vide si correct).`, CHECK_SCHEMA, true);
      if (!box.isConnected) return;
      const lab = ({ correct: '✓ Correct', acceptable: '≈ Acceptable', incorrect: '✗ À revoir' }[r.statut] || r.statut) + ` (${Math.round((Date.now() - t0) / 1000)} s)`;
      box.innerHTML = `<p class="${r.statut === 'correct' ? 'good' : 'fbt'}">${esc(lab)}</p><p>${esc(r.commentaire)}</p>
        ${r.corrige && sameText(r.corrige) !== sameText(typed) ? `<p lang="id"><b>${esc(r.corrige)}</b> <button class="say mini" id="playCorr" aria-label="Écouter">▶</button></p>` : ''}` + askBtn;
      const pc = $('#playCorr'); if (pc) pc.addEventListener('click', ev => speak(r.corrige, 'phrase', ev.currentTarget));
      wireAsk(`Verdict donné : ${r.statut}. Commentaire : ${r.commentaire}${r.corrige ? ` Correction proposée : « ${r.corrige} »` : ''}`);
    } catch (e) {
      if (!box.isConnected) return;
      box.innerHTML = `<p class="err-in">${esc(errMsg(e))}</p>`;
    }
  })();
}
async function rate(g) {
  if (!cur || !revealed) return;
  if (sessionMode === 'practice') { stopAudio(); lastCid = cur.cid; showNext(); return; }
  const now = Date.now(), n = scheduleAll(cur, now)[g - 1];
  delete n._ivl;
  if (cur.state === 'new') { const d = daily(); if (isWordType(cur.type)) d.newWords = (d.newWords || 0) + 1; else d.newCount = (d.newCount || 0) + 1; DB.put('meta', { k: 'daily', v: st.daily }).catch(() => {}); }
  n.upd = now; st.cards.set(n.cid, n); lastCid = n.cid; scheduleSync();
  recordReview(g, cur.state === 'new', Math.min(60000, Math.max(0, now - shownAt)));
  DB.put('cards', n).catch(() => toast('Impossible d’enregistrer ta progression sur cet appareil.', true));
  stopAudio();
  showNext();
}


/* ================= Progression ================= */
// Compteurs par jour et par appareil (fusionnés entre appareils par la synchronisation)
function dayKey(t) { const d = new Date(dayStart(t)); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
function recordReview(g, wasNew, ms) {
  const dev = st.settings.deviceId || 'local', k = dayKey(Date.now());
  const mine = st.stats[dev] || (st.stats[dev] = {}), d = mine[k] || (mine[k] = { n: 0, ok: 0, nw: 0, rv: 0, ms: 0 });
  d.n++; d.ms += ms; if (wasNew) d.nw++; else { d.rv++; if (g >= 2) d.ok++; }
  DB.put('meta', { k: 'stats', v: st.stats }).catch(() => {});
}
function statsByDay() {
  const out = {};
  Object.values(st.stats || {}).forEach(dev => Object.entries(dev).forEach(([k, d]) => {
    const o = out[k] || (out[k] = { n: 0, ok: 0, nw: 0, rv: 0, ms: 0 });
    ['n', 'ok', 'nw', 'rv', 'ms'].forEach(f => { o[f] += d[f] || 0; });
  }));
  return out;
}
function shiftDay(k, delta) { const [y, m, d] = k.split('-').map(Number); const x = new Date(y, m - 1, d + delta, 12); return dayKey(x.getTime()); }
function streakOf(days) {
  let k = dayKey(Date.now()), n = 0;
  if (!(days[k] && days[k].n)) k = shiftDay(k, -1);
  while (days[k] && days[k].n) { n++; k = shiftDay(k, -1); }
  return n;
}
function maturity(kind) {
  const c = { nouv: 0, appr: 0, jeune: 0, anc: 0 };
  st.sentences.forEach(x => {
    if ((x.kind === 'mot') !== (kind === 'mot')) return;
    const card = st.cards.get(x.sid + ':' + (kind === 'mot' ? 'wlect' : 'prod'));
    if (!card || card.state === 'new') c.nouv++;
    else if (card.state !== 'review' || card.S < 7) c.appr++;
    else if (card.S < 21) c.jeune++; else c.anc++;
  });
  return c;
}
function openProgress() {
  showSheet('Progression', body => {
    const days = statsByDay(), today = dayKey(Date.now()), td = days[today] || { n: 0, ms: 0 };
    const goal = Math.max(1, +st.settings.goal || 20), streak = streakOf(days);
    const last = n => Array.from({ length: n }, (_, i) => shiftDay(today, i - n + 1));
    const w7 = last(7).map(k => days[k] || {}), rv7 = w7.reduce((a, d) => a + (d.rv || 0), 0), ok7 = w7.reduce((a, d) => a + (d.ok || 0), 0);
    const d14 = last(14), max14 = Math.max(1, ...d14.map(k => (days[k] || {}).n || 0));
    const weeks = 12, start = shiftDay(today, -(weeks * 7 - 1)), cells = Array.from({ length: weeks * 7 }, (_, i) => shiftDay(start, i));
    const maxH = Math.max(1, ...cells.map(k => (days[k] || {}).n || 0));
    const lvl = n => !n ? 0 : n < maxH * .25 ? 1 : n < maxH * .5 ? 2 : n < maxH * .75 ? 3 : 4;
    const fc = Array.from({ length: 7 }, (_, i) => { const lim = dueInDays(Date.now(), i + 1); const from = i ? dueInDays(Date.now(), i) : 0;
      return [...st.cards.values()].filter(c => c.state !== 'new' && active(c) && c.due >= from && c.due < lim).length; });
    const maxF = Math.max(1, ...fc);
    const dayLbl = k => new Date(k + 'T12:00').toLocaleDateString(LOCALE(), { weekday: 'narrow' });
    const matBar = (c, label) => { const tot = Math.max(1, c.nouv + c.appr + c.jeune + c.anc);
      return `<div class="mat"><p class="lab">${label}</p><div class="matbar">${[['nouv', c.nouv], ['appr', c.appr], ['jeune', c.jeune], ['anc', c.anc]].map(([k, v]) => v ? `<span class="m-${k}" style="flex:${v / tot}"></span>` : '').join('')}</div>
        <p class="matleg"><span><i class="m-nouv"></i>Nouvelles ${c.nouv}</span><span><i class="m-appr"></i>En apprentissage ${c.appr}</span><span><i class="m-jeune"></i>Jeunes ${c.jeune}</span><span><i class="m-anc"></i>Ancrées ${c.anc}</span></p></div>`; };
    body.innerHTML = `<div class="kpis">
        <div><b>${streak}</b><span>${streak > 1 ? 'jours de suite' : 'jour de suite'}</span></div>
        <div><b>${td.n}</b><span>cartes aujourd’hui</span></div>
        <div><b>${rv7 ? Math.round(ok7 / rv7 * 100) + ' %' : '–'}</b><span>réussite sur 7 jours</span></div>
        <div><b>${Math.round((td.ms || 0) / 60000)}</b><span>minutes aujourd’hui</span></div></div>
      <div class="goal"><div class="goalbar"><span style="width:${Math.min(100, td.n / goal * 100)}%"></span></div>
        <p class="note">${td.n >= goal ? 'Objectif du jour atteint ✓' : `Objectif du jour : ${td.n} / ${goal} cartes`}</p></div>
      <h3>14 derniers jours</h3>
      <div class="bars">${d14.map(k => { const d = days[k] || {}; const h = (d.n || 0) / max14 * 100, hn = (d.nw || 0) / max14 * 100;
        return `<div class="bar" title="${k} : ${d.n || 0}"><div class="bcol"><span class="brv" style="height:${h - hn}%"></span><span class="bnw" style="height:${hn}%"></span></div><small>${dayLbl(k)}</small></div>`; }).join('')}</div>
      <p class="matleg"><span><i class="m-rv"></i>Révisions</span><span><i class="m-nw"></i>Nouvelles cartes</span></p>
      <h3>12 dernières semaines</h3>
      <div class="heat">${cells.map(k => `<span class="h${lvl((days[k] || {}).n || 0)}${k === today ? ' today' : ''}" title="${k} : ${(days[k] || {}).n || 0}"></span>`).join('')}</div>
      <h3>Mémoire</h3>${matBar(maturity('phr'), 'Phrases')}${matBar(maturity('mot'), 'Mots')}
      <p class="note">Ancrées : la prochaine révision est dans 3 semaines ou plus.</p>
      <h3>7 prochains jours</h3>
      <div class="bars fc">${fc.map((n, i) => `<div class="bar" title="${n}"><div class="bcol"><span class="bfc" style="height:${n / maxF * 100}%"></span></div><small>${n}</small></div>`).join('')}</div>
      <p class="note">Cartes prévues chaque jour, selon tes choix actuels dans « Que réviser ? ».</p>`;
  });
}


/* ================= Exercices : phrases à trous ================= */
const EXO_SCHEMA = { type: 'OBJECT', properties: { items: { type: 'ARRAY', items: { type: 'OBJECT', properties: {
  id: { type: 'STRING' }, fr: { type: 'STRING' }, mot: { type: 'STRING' }, sens: { type: 'STRING' },
  distracteurs: { type: 'ARRAY', items: { type: 'STRING' } }, note: { type: 'STRING' } }, required: ['id', 'fr', 'mot', 'sens', 'distracteurs', 'note'] } } }, required: ['items'] };
const exo = { phase: 'setup', items: [], i: 0, err: '' };
const exoOpts = () => ({ src: 'mine', mode: 'type', theme: THEMES[0], ...(st.settings.exo || {}) });
const shuffle = a => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
function exoFromMine() {
  const phr = shuffle([...st.sentences.values()].filter(x => x.kind !== 'mot'));
  const pool = [...new Set(phr.flatMap(x => (String(x.id).match(/[\p{L}'’-]*\p{L}/gu) || [])).filter(w => w.length >= 3 && !PARTICLES.has(norm(w))))];
  return phr.slice(0, 10).map(x => {
    const z = clozeOf(x);
    const dis = shuffle(pool.filter(w => norm(w) !== norm(z.word))).slice(0, 3);
    return { id: x.id, fr: x.fr, mot: z.word, sens: z.gloss, distracteurs: dis, note: x.note, sid: x.sid };
  }).filter(it => it.mot && clozeHtml(it.id, it.mot));
}
async function exoStart() {
  const o = exoOpts();
  exo.err = '';
  if (o.src === 'mine') {
    const items = exoFromMine();
    if (items.length < 4) { exo.err = 'Il te faut au moins 4 phrases dans ta liste. Choisis « Nouvelles phrases » ou ajoute des phrases.'; renderExo(); return; }
    exo.items = items; exo.i = 0; exo.phase = 'item'; renderExo(); return;
  }
  exo.phase = 'loading'; renderExo();
  try {
    const known = [...st.sentences.values()].filter(x => x.kind !== 'mot').slice(-60).map(x => x.id).join(' | ');
    const r = await aiJSON(`Génère 10 phrases pour un exercice de phrases à trous ${o.theme === 'Thème libre' ? 'sur des situations variées de la vie en Indonésie' : `sur le thème « ${o.theme} »`}.
- id : la phrase complète en indonésien, dans le registre cible.
- fr : sa traduction française naturelle, avec tutoiement.
- mot : UN mot de la phrase à faire deviner, recopié exactement comme il apparaît dans la phrase, sans ponctuation. Choisis un mot utile (verbe, nom, adjectif, adverbe, mot de liaison), jamais une particule (ya, sih, kok, dong, deh, nih, lho, kan) ni un nom propre.
- sens : le sens de ce mot dans la phrase, en français, en quelques mots.
- distracteurs : 3 autres mots indonésiens de même nature, plausibles mais incorrects dans cette phrase (jamais un synonyme acceptable).
- note : une explication en une phrase sur le mot ou la structure.
Varie les mots à trouver d’une phrase à l’autre. ${GRAMMAR_TXT[lvl().grammar]}
Évite ces phrases déjà connues : ${known}`, EXO_SCHEMA);
    if (exo.phase !== 'loading') return;
    exo.items = (r.items || []).filter(it => it.id && it.mot && clozeHtml(it.id, it.mot)).slice(0, 10)
      .map(it => ({ ...it, distracteurs: (it.distracteurs || []).filter(d => norm(d) !== norm(it.mot)).slice(0, 3), theme: o.theme }));
    if (exo.items.length < 3) throw new Error('Gemini n’a pas proposé assez de phrases. Réessaie.');
    exo.items.forEach(it => prefetch(it.id));
    exo.i = 0; exo.phase = 'item';
  } catch (e) { exo.phase = 'setup'; exo.err = errMsg(e); }
  renderExo();
}
function exoAnswer(val) {
  const it = exo.items[exo.i]; if (!it || it.done) return;
  it.answer = (val || '').trim(); it.ok = !!it.answer && sameText(it.answer) === sameText(it.mot); it.done = true;
  renderExo();
}
function renderExo() {
  const box = $('#exArea'); if (!box) return;
  const o = exoOpts();
  if (exo.phase === 'setup') {
    box.innerHTML = `<h2 style="margin-top:.6rem">Phrases à trous</h2>
      <p class="note">Une série de 10 phrases : trouve le mot qui manque. Sans effet sur tes révisions, sauf si tu choisis d’y ajouter une phrase ou un mot.</p>
      <div class="revctl">
        <div class="revgroup"><p class="revlab">Source</p><div class="revseg" role="group" aria-label="Source">
          <button data-xo="src" data-xv="mine" aria-pressed="${o.src === 'mine'}">Mes phrases</button><button data-xo="src" data-xv="new" aria-pressed="${o.src === 'new'}">Nouvelles phrases</button></div></div>
        ${o.src === 'new' ? `<div class="revgroup"><label class="revlab" for="exTheme" style="margin:0 0 .3rem">Thème</label>
          <select id="exTheme">${THEMES.map(t => `<option value="${esc(t)}" ${t === o.theme ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></div>` : ''}
        <div class="revgroup"><p class="revlab">Réponse</p><div class="revseg" role="group" aria-label="Réponse">
          <button data-xo="mode" data-xv="type" aria-pressed="${o.mode === 'type'}">Écrire ou dicter</button><button data-xo="mode" data-xv="choice" aria-pressed="${o.mode === 'choice'}">4 choix</button></div></div>
      </div>
      ${exo.err ? `<p class="err">${esc(exo.err)}</p>` : ''}
      <button class="btn primary wide" data-x="start">Commencer une série</button>`;
    return;
  }
  if (exo.phase === 'loading') {
    box.innerHTML = `<div class="card done"><p class="typing">Gemini prépare 10 phrases…</p><button class="btn" data-x="cancel">Annuler</button></div>`;
    return;
  }
  if (exo.phase === 'done') {
    const score = exo.items.filter(it => it.ok).length;
    box.innerHTML = `<div class="card done"><h2 style="margin:0">Série terminée</h2><p class="exscore">${score} / ${exo.items.length}</p>
      <div class="row" style="justify-content:center"><button class="btn primary" data-x="again">Nouvelle série</button><button class="btn" data-x="setup">Changer les réglages</button></div></div>
      <h3>Corrigé</h3><ul class="exlist">${exo.items.map((it, k) => `<li><span class="${it.ok ? 'good' : 'err'}">${it.ok ? '✓' : '✗'}</span>
        <div><p lang="id">${clozeHtml(it.id, it.mot)('mark')}</p><p class="note">${esc(it.fr)}</p>
        ${!it.ok && it.answer ? `<p class="note">Ta réponse : <span lang="id">${esc(it.answer)}</span></p>` : ''}</div>
        ${it.sid ? '' : `<button class="say mini2" data-x="addphr" data-k="${k}" ${it.savedPhr ? 'disabled' : ''}>${it.savedPhr ? 'Ajouté ✓' : '+ Révisions'}</button>`}</li>`).join('')}</ul>`;
    return;
  }
  const it = exo.items[exo.i], n = exo.items.length, score = exo.items.filter(x => x.ok).length;
  const html = clozeHtml(it.id, it.mot);
  const choices = it.choices || (it.choices = shuffle([it.mot, ...it.distracteurs]));
  box.innerHTML = `<div class="exhead"><span>Phrase ${exo.i + 1} / ${n}</span><span class="good">${score} ✓</span><button class="btn" data-x="quit">Arrêter</button></div>
    <div class="exprog"><span style="width:${(exo.i + (it.done ? 1 : 0)) / n * 100}%"></span></div>
    <article class="card"><div class="front">
      <p class="task">Complète la phrase</p>
      <p class="big cloze" lang="id">${html(it.done ? 'mark' : 'blank')}</p>
      <p class="ctx">${esc(it.fr)}</p>
      ${!it.done && it.sens ? `<p class="hintrow">${it.hint ? `<span>${esc(it.mot.charAt(0))}… : ${esc(it.sens)}</span>` : '<button class="say" data-x="hint">Indice</button>'}</p>` : ''}
      ${it.done ? '' : o.mode === 'choice'
        ? `<div class="choices">${choices.map(c => `<button class="btn" data-x="pick" data-v="${esc(c)}" lang="id">${esc(c)}</button>`).join('')}</div>`
        : `<div class="ansrow"><textarea id="exAns" rows="1" placeholder="Le mot manquant" autocapitalize="off" autocomplete="off" spellcheck="false"></textarea>
           <button class="dictmic" id="exDict" aria-pressed="false" aria-label="Dicter ma réponse" title="Dicter ma réponse">${MIC_SM.replace(/14/g, '22')}</button></div>
           <button class="btn primary wide" data-x="check">Vérifier</button>`}
    </div>
    ${it.done ? `<div class="back">
      <p class="${it.ok ? 'good' : 'err'}" style="margin:0">${it.ok ? '✓ Exact' : `✗ C’était « ${esc(it.mot)} »`}${!it.ok && it.answer ? ` (ta réponse : ${esc(it.answer)})` : ''}</p>
      <p class="big" lang="id" style="margin-top:.5rem">${sentenceHTML(it.id)}</p>
      <div class="row backbtns"><button class="say" data-x="play">▶ Écouter</button><button class="say" data-x="pron">${MIC_SM} Prononcer</button>
        <button class="say" data-x="ask">Poser une question au prof</button></div>
      ${it.sens ? `<p class="expl"><b lang="id">${esc(it.mot)}</b> : ${esc(it.sens)}</p>` : ''}
      ${it.note ? `<p class="expl">${esc(it.note)}</p>` : ''}
      <div class="row backbtns">
        ${it.sid ? '<span class="note">Cette phrase est déjà dans tes révisions.</span>' : `<button class="btn" data-x="addphr" data-k="${exo.i}" ${it.savedPhr ? 'disabled' : ''}>${it.savedPhr ? 'Ajouté ✓' : '+ Phrase aux révisions'}</button>`}
        <button class="btn" data-x="addword" ${wordItem(it.mot) ? 'disabled' : ''}>${wordItem(it.mot) ? 'Dans tes mots ✓' : '+ Mot à mes mots'}</button>
      </div>
      <p class="note">Touche un mot pour voir sa traduction.</p>
    </div>
    <div class="rate practice"><button class="btn primary" data-x="next">${exo.i + 1 < n ? 'Phrase suivante' : 'Voir le résultat'}</button></div>` : ''}
    </article>`;
  const ans = $('#exAns');
  if (ans) {
    ans.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); exoAnswer(ans.value); } });
    if (!matchMedia('(hover: none)').matches) ans.focus();
    const d = $('#exDict'); if (d) d.addEventListener('click', () => startDictation(d, ans));
  }
}
async function exoClick(e) {
  const w = e.target.closest('.w');
  if (w) { const it = exo.items[exo.i]; openWord(w.dataset.w, { id: it.id, mots: it.sens ? [{ w: it.mot, fr: it.sens }] : [] }); return; }
  const b = e.target.closest('[data-x],[data-xo]'); if (!b) return;
  if (b.dataset.xo) { st.settings.exo = { ...exoOpts(), [b.dataset.xo]: b.dataset.xv }; saveSettings(); renderExo(); return; }
  const it = exo.items[exo.i], x = b.dataset.x;
  if (x === 'start' || x === 'again') { const th = $('#exTheme'); if (th) st.settings.exo = { ...exoOpts(), theme: th.value }; saveSettings(); exoStart(); return; }
  if (x === 'setup' || x === 'cancel') { exo.phase = 'setup'; renderExo(); return; }
  if (x === 'quit') { exo.phase = exo.items.some(i => i.done) ? 'done' : 'setup'; exo.items = exo.items.filter(i => i.done); renderExo(); return; }
  if (x === 'hint') { it.hint = true; renderExo(); return; }
  if (x === 'pick') { exoAnswer(b.dataset.v); return; }
  if (x === 'check') { stopDictation(); exoAnswer(($('#exAns') || {}).value); return; }
  if (x === 'next') { stopAudio(); if (exo.i + 1 < exo.items.length) exo.i++; else exo.phase = 'done'; renderExo(); window.scrollTo(0, 0); return; }
  if (x === 'play') { speak(it.id, 'phrase', b); return; }
  if (x === 'pron') { openPron(it.id, 'phrase'); return; }
  if (x === 'ask') {
    openTutor('exo:' + it.id, `Exercice de phrase à trous.\nPhrase : « ${it.id} »\nSens : « ${it.fr} »\nMot à trouver : « ${it.mot} » (${it.sens})\nRéponse de l’apprenant : « ${it.answer || ''} » (${it.ok ? 'correcte' : 'incorrecte'})`,
      `<p><b lang="id">${esc(it.id)}</b></p><p>${esc(it.fr)}</p>`, ['Pourquoi ce mot ?', 'Donne-moi d’autres exemples', 'Ma réponse était-elle possible ?']);
    return;
  }
  if (x === 'addphr') {
    const t = exo.items[+b.dataset.k];
    const r = addSentences([{ id: t.id, fr: t.fr, contexte: t.theme ? 'Exercice : ' + t.theme : 'Exercice', note: t.note || '', mots: t.sens ? [{ w: t.mot, fr: t.sens }] : [], source: 'exo' }]);
    t.savedPhr = true; renderExo(); setTimeout(() => { renderPhrases(); updateBadge(); }, 0);
    if (!r.added) toast('Cette phrase est déjà dans tes révisions.');
    return;
  }
  if (x === 'addword') {
    b.disabled = true; b.textContent = '…';
    try { const e2 = await lookup(it.mot, it.id); addSentences([entryToWord(e2)]); toast('Ajouté à tes mots.'); }
    catch (err) { toast(errMsg(err), true); }
    renderExo(); setTimeout(() => { renderWords(); updateBadge(); }, 0);
  }
}

