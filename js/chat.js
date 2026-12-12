'use strict';
// Sedikit-sedikit · chat.js — Discuter : conversation écrite et conversation orale (Gemini Live).
(window.SEDIKIT_PARTS = window.SEDIKIT_PARTS || {}).chat = '26';

let chat = null; // conversation écrite en cours

/* ================= Discuter (chat écrit) ================= */
const saveChat = () => DB.put('meta', { k: 'chat', v: chat }).catch(() => {});
function chatSystem(c) {
  return `Tu joues ${c.name}, ${c.g === 'f' ? 'une Indonésienne' : 'un Indonésien'} d’une trentaine d’années, ${c.g === 'f' ? 'amie' : 'ami'} de l’apprenant : un francophone de Belgique, de niveau intermédiaire (A2-B1), qui apprend l’indonésien. Vous discutez par écrit.
${register()}
Ta réplique (reponse_id) : ${REPLY_TXT[lvl().reply]}, uniquement en indonésien, naturelles, chaleureuses et un peu taquines. Fais avancer la conversation et pose souvent une question. Reste dans le scénario. N’écris jamais de français, de traduction ni de correction dans ta réplique. Adapte ton vocabulaire au niveau de l’apprenant.
reponse_fr : traduction française fidèle de ta réplique.
correction, sur le dernier message de l’apprenant :
- statut : « parfait » s’il est correct et naturel ; « a_corriger » s’il contient des fautes (grammaire, vocabulaire, orthographe) ; « peu_naturel » s’il est correct mais qu’un Indonésien ne le dirait pas ainsi ; « francais » s’il est écrit, même en partie, en français. ${STRICT_TXT[lvl().strict]}
- corrige : son message corrigé en restant au plus près de ses mots (vide si « parfait » ou « francais »).
- explication : 1 ou 2 phrases en français, au tutoiement, qui expliquent concrètement les fautes ou le manque de naturel (vide si « parfait »).
- naturel : comment un Indonésien le dirait naturellement dans ce registre (pour « francais » : la traduction indonésienne de ce qu’il voulait dire).
- naturel_fr : traduction française de « naturel ».
Réponds uniquement avec le JSON demandé.`;
}
function newChat() {
  let v = st.settings.voice;
  if (!PERSONA[v]) v = VOICES[Math.floor(Math.random() * VOICES.length)].n;
  chat = { id: uid(), scenario: $('#scenario').value, voice: v, name: PERSONA[v].name, g: PERSONA[v].g, situation: '', msgs: [], created: Date.now(), starting: true };
  saveChat(); renderChat(); startChat(chat);
}
async function startChat(c) {
  c.starting = true; c.startError = null; renderChat();
  try {
    const r = await aiJSON(`Commence une conversation. Scénario : « ${c.scenario} ».${c.scenario === 'Conversation libre' ? ' Choisis toi-même un sujet du quotidien.' : ''}
- situation_fr : en 1 ou 2 phrases, en français et au tutoiement, décris la situation à l’apprenant (où vous êtes, qui tu es pour lui).
- reponse_id : ta première réplique (1 ou 2 phrases) pour lancer la conversation.
- reponse_fr : sa traduction.`, OPEN_SCHEMA, false, chatSystem(c));
    if (chat !== c) return;
    c.situation = r.situation_fr; c.msgs.push({ role: 'ai', id: r.reponse_id, fr: r.reponse_fr });
    prefetch(r.reponse_id, c.voice);
  } catch (e) { if (chat !== c) return; c.startError = errMsg(e); }
  c.starting = false; saveChat(); renderChat();
  if (!c.startError) autoplayLast();
}
function chatPrompt(c, lastText) {
  const hist = c.msgs.slice(-20).map(m => m.role === 'ai' ? `${c.name} : ${m.id}` : `Apprenant : ${m.text}`).join('\n');
  return `Scénario : ${c.scenario}
Situation : ${c.situation}
Conversation jusqu’ici :
${hist}

Analyse le dernier message de l’apprenant (« ${lastText} ») dans « correction », puis réponds-lui dans « reponse_id » pour continuer la conversation.`;
}
async function replyChat() {
  const c = chat; if (!c) return;
  const last = [...c.msgs].reverse().find(m => m.role === 'me'); if (!last) return;
  c.waiting = true; c.replyError = null; saveChat(); renderChat();
  try {
    const r = await aiJSON(chatPrompt(c, last.text), CHAT_SCHEMA, false, chatSystem(c));
    if (chat !== c) return;
    last.corr = r.correction; c.msgs.push({ role: 'ai', id: r.reponse_id, fr: r.reponse_fr });
    prefetch(r.reponse_id, c.voice); if (r.correction && r.correction.naturel) prefetch(r.correction.naturel, c.voice);
    prefetchWords(r.reponse_id);
  } catch (e) { if (chat !== c) return; c.replyError = errMsg(e); }
  c.waiting = false; saveChat(); renderChat();
  if (!c.replyError) autoplayLast();
}
function sendChat() {
  const t = $('#chatInput').value.trim();
  if (!t || !chat || chat.starting || chat.waiting) return;
  if (!st.settings.apiKey) { toast(errMsg(new Error('NOKEY')), true); return; }
  chat.msgs.push({ role: 'me', text: t }); $('#chatInput').value = '';
  replyChat();
}
function autoplayLast() {
  if (!st.settings.autoplay || !chat || !$('#view-chat').classList.contains('active')) return;
  const i = chat.msgs.length - 1, m = chat.msgs[i];
  if (m && m.role === 'ai') speak(m.id, 'phrase', document.querySelector(`[data-act="play"][data-i="${i}"]`), chat.voice, true);
}
const FB_LABEL = { a_corriger: 'À corriger', peu_naturel: 'Correct, mais peu naturel', francais: 'En indonésien, ça donne' };
function feedbackHTML(m, i) {
  const c = m.corr; if (!c) return '';
  const nat = c.naturel ? `<div class="nat"><p class="lab">${c.statut === 'parfait' ? 'Autre façon de le dire' : c.statut === 'francais' ? '' : 'Plus naturel'}</p>
      <p lang="id" class="nattxt">${sentenceHTML(c.naturel)}</p><p class="note">${esc(c.naturel_fr)}</p>
      <div class="acts"><button class="say" data-act="playnat" data-i="${i}">▶ Écouter</button>
      <button class="say" data-act="savenat" data-i="${i}" ${m.savedNat ? 'disabled' : ''}>${m.savedNat ? 'Ajouté ✓' : '+ Révisions'}</button></div></div>` : '';
  if (c.statut === 'parfait') {
    const same = !c.naturel || sameText(c.naturel) === sameText(m.text);
    return `<div class="fb"><p class="good">✓ Parfait</p>${same ? '' : nat}<div class="acts"><button class="say" data-act="ask" data-i="${i}">Poser une question</button></div></div>`;
  }
  return `<div class="fb"><p class="fbt">${esc(FB_LABEL[c.statut] || 'Remarque')}</p>
    ${c.corrige ? `<p lang="id" class="corr">${esc(c.corrige)}</p>` : ''}
    ${c.explication ? `<p>${esc(c.explication)}</p>` : ''}${nat}<div class="acts"><button class="say" data-act="ask" data-i="${i}">Poser une question</button></div></div>`;
}
function renderChat() {
  const box = $('#msgs'), sit = $('#situation'), input = $('#chatInput'), send = $('#chatSend');
  if (!chat) {
    sit.textContent = '';
    box.innerHTML = `<div class="card done"><h2 style="margin:0">Discuter en indonésien</h2>
      <p>Choisis une situation puis touche « Nouvelle conversation ». Ton ami ou ton amie te répond, corrige tes messages et te montre comment le dire plus naturellement.</p>
      <p class="note">Si tu bloques, écris en français : tu recevras la version indonésienne.</p></div>`;
    input.disabled = send.disabled = true; return;
  }
  sit.textContent = chat.situation || '';
  let html = chat.msgs.map((m, i) => m.role === 'ai'
    ? `<div class="msg ai"><p class="who">${esc(chat.name)}</p><p class="txt" lang="id">${sentenceHTML(m.id)}</p>
        <p class="tr" ${m.showFr ? '' : 'hidden'}>${esc(m.fr)}</p>
        <div class="acts"><button class="say" data-act="play" data-i="${i}">▶ Écouter</button>
        <button class="say" data-act="tr" data-i="${i}">${m.showFr ? 'Masquer la traduction' : 'Traduction'}</button>
        <button class="say" data-act="save" data-i="${i}" ${m.saved ? 'disabled' : ''}>${m.saved ? 'Ajouté ✓' : '+ Révisions'}</button></div></div>`
    : `<div class="msg me"><p class="txt">${esc(m.text)}</p></div>${feedbackHTML(m, i)}`).join('');
  if (chat.starting) html += `<p class="typing">${esc(chat.name)} prépare la situation…</p>`;
  if (chat.startError) html += `<div class="fb"><p class="err">${esc(chat.startError)}</p><button class="btn" data-act="restart">Réessayer</button></div>`;
  if (chat.waiting) html += `<p class="typing">${esc(chat.name)} écrit…</p>`;
  if (chat.replyError) html += `<div class="fb"><p class="err">${esc(chat.replyError)}</p><button class="btn" data-act="retry">Réessayer</button></div>`;
  box.innerHTML = html;
  input.disabled = send.disabled = !!(chat.starting || chat.waiting || chat.startError);
  if ($('#view-chat').classList.contains('active')) requestAnimationFrame(() => window.scrollTo(0, document.body.scrollHeight));
}
async function chatClick(e) {
  const w = e.target.closest('.w');
  if (w) { openWord(w.dataset.w, { id: w.closest('p').textContent, mots: [] }); return; }
  const b = e.target.closest('[data-act]'); if (!b || !chat) return;
  const act = b.dataset.act, m = chat.msgs[+b.dataset.i];
  if (act === 'restart') return startChat(chat);
  if (act === 'ask') {
    const c = m.corr;
    return openTutor('chat:' + chat.id + ':' + b.dataset.i,
      `Conversation écrite avec ${chat.name} (scénario : ${chat.scenario}).
Message de l’apprenant : « ${m.text} »
Correction donnée : statut ${c.statut}${c.corrige ? `, version corrigée « ${c.corrige} »` : ''}${c.explication ? `, explication : ${c.explication}` : ''}${c.naturel ? `, version naturelle « ${c.naturel} » (${c.naturel_fr})` : ''}`,
      `<p>Ton message : <span lang="id">${esc(m.text)}</span></p>${c.corrige ? `<p>Corrigé : <span lang="id">${esc(c.corrige)}</span></p>` : ''}${c.naturel ? `<p>Plus naturel : <span lang="id">${esc(c.naturel)}</span></p>` : ''}`);
  }
  if (act === 'retry') return replyChat();
  if (act === 'play') return speak(m.id, 'phrase', b, chat.voice);
  if (act === 'tr') { m.showFr = !m.showFr; saveChat(); return renderChat(); }
  if (act === 'playnat') return speak(m.corr.naturel, 'phrase', b, chat.voice);
  if (act === 'save' || act === 'savenat') {
    const item = act === 'save'
      ? { id: m.id, fr: m.fr, contexte: chat.scenario, note: '', mots: [], source: 'chat' }
      : { id: m.corr.naturel, fr: m.corr.naturel_fr, contexte: chat.scenario, note: m.corr.explication || '', mots: [], source: 'chat' };
    const r = await addSentences([item]);
    if (act === 'save') m.saved = true; else m.savedNat = true;
    saveChat(); renderChat(); updateBadge(); renderPhrases();
    toast(r.added ? 'Ajouté à tes révisions.' : 'Cette phrase est déjà dans tes révisions.');
  }
}


/* ================= Discuter à l’oral (Gemini Live) ================= */
const live = { ws: null, state: 'idle', persona: null, scenario: '', variant: 0, setupDone: false, ctxIn: null, stream: null, node: null, src: null,
  muted: false, inQ: [], inLen: 0, playNext: 0, sources: [], log: [], curAi: null, curMe: null, err: '', aiTalkingUntil: 0 };
const LIVE_URL = 'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=';
const TR_SCHEMA = { type: 'OBJECT', properties: { fr: { type: 'STRING' } }, required: ['fr'] };
const REVIEW_SCHEMA = { type: 'OBJECT', properties: { phrases: { type: 'ARRAY', items: CORR_ITEM() } }, required: ['phrases'] };
function CORR_ITEM() { return { type: 'OBJECT', properties: { dit: { type: 'STRING' }, statut: { type: 'STRING' }, corrige: { type: 'STRING' }, explication: { type: 'STRING' }, naturel: { type: 'STRING' }, naturel_fr: { type: 'STRING' } }, required: ['dit', 'statut', 'corrige', 'explication', 'naturel', 'naturel_fr'] }; }
const saveOral = () => DB.put('meta', { k: 'oral', v: { scenario: live.scenario, persona: live.persona, log: live.log.map(l => ({ role: l.role, text: l.text, fr: l.fr, saved: l.saved })), review: live.review || null } }).catch(() => {});

function setChatMode(mode) {
  st.settings.chatMode = mode; saveSettings();
  document.querySelectorAll('#chatSeg button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
  $('#chatEcrit').hidden = mode !== 'ecrit'; $('#chatOral').hidden = mode !== 'oral';
  if (mode === 'ecrit') renderChat(); else renderOral();
  updateOralControls();
}
// Barre fixe en bas de l’écran pendant une conversation orale
// Icônes « couper le micro » et « arrêter », sous la dernière phrase de la conversation
function updateOralControls() {
  const ctl = $('#oralCtl'); if (!ctl) return;
  ctl.hidden = live.state === 'idle';
}
let oralLines = 0;
function followOral(force) {
  if (!$('#view-chat').classList.contains('active') || st.settings.chatMode !== 'oral' || live.state === 'idle') return;
  const nearBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 260;
  if (force || nearBottom) window.scrollTo({ top: document.documentElement.scrollHeight, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}
function liveSystem() {
  const p = live.persona, slow = (+st.settings.speed || 1) < 1;
  return `Tu es ${p.name}, ${p.g === 'f' ? 'une Indonésienne' : 'un Indonésien'} d’une trentaine d’années, ${p.g === 'f' ? 'amie' : 'ami'} de l’apprenant : un francophone de Belgique, de niveau intermédiaire (A2-B1), qui apprend l’indonésien. Vous parlez à voix haute, en temps réel.
${register()}
Règles pour l’oral :
- Parle uniquement en indonésien, avec un accent et une intonation naturels d’Indonésie, sur un ton chaleureux et un peu taquin.
- Répliques : ${REPLY_TXT[lvl().reply]}, puis laisse-lui la parole. Pose souvent une question.
- Parle ${slow ? 'un peu lentement et très clairement' : 'à un rythme naturel, en articulant bien'}.
- Ne corrige pas ses fautes pendant la conversation : un bilan est fait après. Tu peux simplement reprendre la bonne formulation dans ta réponse, naturellement.
- S’il parle français ou semble bloqué, propose-lui une phrase indonésienne simple qu’il pourrait dire, puis continue.
Scénario : ${live.scenario}.${langOverride()}`;
}
function liveSetup(v) {
  const voice = live.persona.voice, sys = { parts: [{ text: liveSystem() }] };
  const model = st.settings.liveModel || 'models/gemini-3.8-live';
  const base = { model, systemInstruction: sys, inputAudioTranscription: {}, outputAudioTranscription: {} };
  const variants = [
    { ...base, generationConfig: { responseModalities: ['AUDIO'], speechConfig: { languageCode: 'id-ID', voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } } },
    { ...base, generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } } },
    { model, responseModalities: ['AUDIO'], systemInstruction: sys }
  ];
  return { setup: variants[v] };
}
function bytesToB64(u8) { let x = ''; for (let i = 0; i < u8.length; i += 0x8000) x += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(x); }
async function startMic() {
  try {
    live.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  } catch (e) {
    if (e.name === 'NotAllowedError' || e.name === 'SecurityError') throw Object.assign(e, { stage: 'gum' });
    // Réglages audio refusés par le matériel : on réessaie avec la demande la plus simple
    try { live.stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
    catch (e2) { throw Object.assign(e2, { stage: 'gum' }); }
  }
  const ctx = live.ctxIn = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') await ctx.resume();
  live.src = ctx.createMediaStreamSource(live.stream);
  const sink = ctx.createGain(); sink.gain.value = 0; sink.connect(ctx.destination);
  const onFrame = f32 => pushMic(f32, ctx.sampleRate);
  let worklet = false;
  if (ctx.audioWorklet && window.AudioWorkletNode) {
    try {
      const code = "class P extends AudioWorkletProcessor{process(i){const c=i[0]&&i[0][0];if(c)this.port.postMessage(c.slice(0));return true}}registerProcessor('sedikit-mic',P);";
      const url = URL.createObjectURL(new Blob([code], { type: 'application/javascript' }));
      await ctx.audioWorklet.addModule(url);
      live.node = new AudioWorkletNode(ctx, 'sedikit-mic');
      live.node.port.onmessage = e => onFrame(e.data);
      worklet = true;
    } catch (e) { worklet = false; }
  }
  if (!worklet) {
    live.node = ctx.createScriptProcessor(4096, 1, 1);
    live.node.onaudioprocess = e => onFrame(e.inputBuffer.getChannelData(0).slice(0));
  }
  live.src.connect(live.node); live.node.connect(sink);
}
// Message précis selon la vraie cause : site, système, micro occupé ou absent
async function micErrorText(e) {
  let perm = '';
  try { perm = (await navigator.permissions.query({ name: 'microphone' })).state; } catch (x) {}
  const detail = ` (Détail technique : ${e.name || 'Erreur'}${e.message ? ' – ' + e.message : ''})`;
  const mac = /Mac/i.test(navigator.platform || navigator.userAgent), win = /Win/i.test(navigator.platform || navigator.userAgent);
  const system = mac ? 'Sur Mac : Réglages Système, puis Confidentialité et sécurité, puis Micro, et coche Google Chrome. Quitte ensuite complètement Chrome et rouvre-le.'
    : win ? 'Sur Windows : Paramètres, puis Confidentialité et sécurité, puis Microphone. Active « Accès au microphone » et « Autoriser les applications de bureau à accéder au microphone ». Redémarre ensuite Chrome.'
    : 'Vérifie dans les réglages de l’appareil que Chrome a le droit d’utiliser le micro, puis redémarre Chrome.';
  if (e.stage !== 'gum') return 'Le micro est autorisé, mais le traitement du son n’a pas pu démarrer dans ce navigateur. Recharge la page et réessaie.' + detail;
  if (e.name === 'NotAllowedError' && (perm === 'granted' || /system/i.test(e.message || '')))
    return 'Chrome a l’autorisation du site, mais c’est ton ordinateur qui bloque le micro pour Chrome. ' + system + detail;
  if (e.name === 'NotAllowedError')
    return 'Le micro est bloqué pour ce site. Clique sur l’icône à gauche de l’adresse, mets Micro sur « Autoriser », puis recharge la page. ' + detail;
  if (e.name === 'NotFoundError' || e.name === 'OverconstrainedError') return 'Aucun micro n’a été trouvé. Branche ou active un micro, puis réessaie.' + detail;
  if (e.name === 'NotReadableError' || e.name === 'AbortError')
    return 'Le micro est déjà utilisé par une autre application (Teams, Zoom, WhatsApp…) ou ne répond pas. Ferme-la, puis réessaie.' + detail;
  if (e.name === 'SecurityError') return 'Le micro n’est accessible que depuis l’adresse https de l’app.' + detail;
  return 'Le micro n’a pas pu démarrer.' + detail;
}
function stopMic() {
  try { live.src && live.src.disconnect(); live.node && live.node.disconnect(); } catch (e) {}
  if (live.stream) live.stream.getTracks().forEach(t => t.stop());
  if (live.ctxIn) live.ctxIn.close().catch(() => {});
  live.stream = live.ctxIn = live.node = live.src = null; live.inQ = []; live.inLen = 0;
}
// Micro → 16 kHz, 16 bits, par paquets de 100 ms
function pushMic(f32, inRate) {
  if (!live.setupDone || !live.ws || live.ws.readyState !== 1) return;
  const half = !st.settings.headphones && (live.sources.length || Date.now() < live.aiTalkingUntil);
  if (live.muted || half) { live.inQ = []; live.inLen = 0; return; }
  live.inQ.push(f32); live.inLen += f32.length;
  const need = Math.round(inRate * 0.1);
  if (live.inLen < need) return;
  const all = new Float32Array(live.inLen); let o = 0; live.inQ.forEach(c => { all.set(c, o); o += c.length; });
  const ratio = inRate / 16000, n = Math.floor(all.length / ratio), pcm = new Int16Array(n);
  for (let i = 0; i < n; i++) {
    const a = Math.floor(i * ratio), b = Math.max(a + 1, Math.floor((i + 1) * ratio));
    let sum = 0; for (let k = a; k < b; k++) sum += all[k];
    const v = Math.max(-1, Math.min(1, sum / (b - a))); pcm[i] = v < 0 ? v * 0x8000 : v * 0x7fff;
  }
  const used = Math.floor(n * ratio), rest = all.subarray(used);
  live.inQ = rest.length ? [rest.slice(0)] : []; live.inLen = rest.length;
  live.ws.send(JSON.stringify({ realtimeInput: { audio: { data: bytesToB64(new Uint8Array(pcm.buffer)), mimeType: 'audio/pcm;rate=16000' } } }));
}
function playLivePcm(bytes, rate) {
  const ctx = ensureCtx(); if (!ctx) return;
  const n = Math.floor(bytes.length / 2); if (!n) return;
  const dv = new DataView(bytes.buffer, bytes.byteOffset, n * 2), ab = ctx.createBuffer(1, n, rate), ch = ab.getChannelData(0);
  for (let i = 0; i < n; i++) ch[i] = dv.getInt16(i * 2, true) / 32768;
  const src = ctx.createBufferSource(); src.buffer = ab; src.connect(ctx.destination);
  const at = Math.max(ctx.currentTime + 0.03, live.playNext); src.start(at); live.playNext = at + ab.duration;
  live.aiTalkingUntil = Date.now() + (live.playNext - ctx.currentTime) * 1000 + 400;
  live.sources.push(src);
  src.onended = () => { live.sources = live.sources.filter(x => x !== src); if (!live.sources.length && live.state === 'speaking') { live.state = 'listening'; renderOralStatus(); } };
}
function stopLivePlayback() { live.sources.forEach(x => { try { x.stop(); } catch (e) {} }); live.sources = []; live.playNext = 0; live.aiTalkingUntil = 0; }
function closeLine(kind) {
  const l = kind === 'ai' ? live.curAi : live.curMe; if (!l) return;
  if (kind === 'ai') {
    if (l.chunks && l.chunks.length) {
      const total = l.chunks.reduce((t, c) => t + c.length, 0), all = new Uint8Array(total); let o = 0;
      l.chunks.forEach(c => { all.set(c, o); o += c.length; });
      l.audio = { buf: pcmToWav(all, l.rate || 24000), type: 'audio/wav', native: true };
    }
    delete l.chunks; live.curAi = null;
  } else live.curMe = null;
  if (!l.text.trim()) live.log = live.log.filter(x => x !== l);
}
let oralRaf = 0;
const renderOralSoon = () => { if (!oralRaf) oralRaf = requestAnimationFrame(() => { oralRaf = 0; renderOralLog(); }); };
function onLiveMsg(msg) {
  if (msg.setupComplete) {
    live.setupDone = true; live.state = 'listening'; renderOralStatus();
    live.ws.send(JSON.stringify({ realtimeInput: { text: '[Consigne : commence maintenant la conversation selon le scénario, en une ou deux phrases.]' } }));
    return;
  }
  if (msg.goAway) { live.err = 'La session arrive à sa limite de durée et va bientôt se terminer.'; renderOralStatus(); }
  const sc = msg.serverContent; if (!sc) return;
  if (sc.interrupted) { stopLivePlayback(); closeLine('ai'); live.state = 'listening'; renderOralStatus(); }
  const inT = sc.inputTranscription && sc.inputTranscription.text;
  if (inT) {
    if (!live.curMe) { live.curMe = { role: 'me', text: '' }; live.log.push(live.curMe); }
    live.curMe.text += inT; renderOralSoon();
  }
  const parts = (sc.modelTurn && sc.modelTurn.parts) || [];
  const outT = sc.outputTranscription && sc.outputTranscription.text;
  if (parts.some(p => p.inlineData) || outT) {
    closeLine('me');
    if (!live.curAi) { live.curAi = { role: 'ai', text: '', chunks: [] }; live.log.push(live.curAi); }
  }
  parts.forEach(p => {
    if (!p.inlineData) return;
    const rm = /rate=(\d+)/.exec(p.inlineData.mimeType || ''), rate = rm ? +rm[1] : 24000;
    const bytes = stripWav(b64bytes(p.inlineData.data));
    live.curAi.chunks.push(bytes); live.curAi.rate = rate;
    playLivePcm(bytes, rate);
    if (live.state !== 'speaking') { live.state = 'speaking'; renderOralStatus(); }
  });
  if (outT) { live.curAi.text += outT; renderOralSoon(); }
  if (sc.turnComplete) { closeLine('ai'); renderOralSoon(); saveOral(); }
}
async function liveStart() {
  if (!st.settings.apiKey) { toast(errMsg(new Error('NOKEY')), true); return; }
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { live.err = 'Ce navigateur ne donne pas accès au micro. Ouvre l’app depuis son adresse https.'; renderOral(); return; }
  ensureCtx(); stopAudio();
  let v = st.settings.voice; if (!PERSONA[v]) v = VOICES[Math.floor(Math.random() * VOICES.length)].n;
  live.persona = { voice: v, ...PERSONA[v] }; live.scenario = $('#oralScenario').value;
  live.log = []; live.review = null; live.curAi = live.curMe = null; live.err = ''; live.muted = false;
  live.state = 'connecting'; renderOral();
  try { await startMic(); }
  catch (e) { stopMic(); live.state = 'idle'; live.err = await micErrorText(e); renderOral(); return; }
  liveConnect(0);
}
function liveConnect(v) {
  const ws = new WebSocket(LIVE_URL + encodeURIComponent(st.settings.apiKey));
  live.ws = ws; live.setupDone = false; live.variant = v;
  ws.onopen = () => ws.send(JSON.stringify(liveSetup(v)));
  ws.onmessage = async ev => {
    if (live.ws !== ws) return;
    try { const txt = typeof ev.data === 'string' ? ev.data : await ev.data.text(); onLiveMsg(JSON.parse(txt)); } catch (e) {}
  };
  ws.onclose = ev => {
    if (live.ws !== ws) return;
    if (!live.setupDone && live.state === 'connecting' && v < 2 && !/quota|exhaust|api key|permission|not found/i.test(ev.reason || '')) { liveConnect(v + 1); return; }
    liveEnded(ev);
  };
}
function liveEnded(ev) {
  const wasActive = live.state !== 'idle';
  if (live.state !== 'stopping' && ev && ev.code !== 1000) {
    const r = ev.reason || '';
    live.err = /quota|exhaust/i.test(r) ? 'Quota gratuit de la conversation orale atteint pour l’instant. Réessaie plus tard.'
      : /not found|not supported/i.test(r) ? 'Ce modèle ne permet pas la conversation orale. Touche « Vérifier » dans les réglages pour détecter les modèles.'
      : 'La conversation s’est interrompue' + (r ? ' : ' + r : '.');
  }
  stopMic(); closeLine('me'); closeLine('ai');
  live.ws = null; live.setupDone = false; live.state = 'idle';
  if (wasActive) saveOral();
  renderOral();
}
function liveStop() {
  if (!live.ws) { live.state = 'idle'; renderOral(); return; }
  live.state = 'stopping';
  try { live.ws.send(JSON.stringify({ realtimeInput: { audioStreamEnd: true } })); } catch (e) {}
  try { live.ws.close(1000); } catch (e) {}
  stopLivePlayback(); liveEnded(null);
}
function renderOralStatus() {
  const st_ = $('#oralStatus'), mic = $('#micBtn'); if (!st_) return;
  const name = live.persona ? live.persona.name : 'Ton ami';
  const txt = { idle: 'Touche le micro pour commencer.', connecting: 'Connexion…', listening: live.muted ? 'Ton micro est coupé.' : 'Je t’écoute… parle quand tu veux.', speaking: `${name} parle…`, stopping: 'Fin de la conversation…' }[live.state] || '';
  st_.textContent = txt;
  mic.dataset.state = live.state;
  mic.setAttribute('aria-label', live.state === 'idle' ? 'Commencer la conversation orale' : 'Terminer la conversation');
  $('#micLabel').textContent = live.state === 'idle' ? 'Commencer' : 'Terminer';
  $('#muteBtn').disabled = !(live.state === 'listening' || live.state === 'speaking');
  $('#muteBtn').setAttribute('aria-label', live.muted ? 'Réactiver mon micro' : 'Couper mon micro');
  $('#muteBtn').title = live.muted ? 'Réactiver mon micro' : 'Couper mon micro';
  $('#muteBtn').setAttribute('aria-pressed', String(live.muted));
  $('#ctlStatus').textContent = txt;
  updateOralControls();
  $('#oralErr').textContent = live.err || '';
}
function renderOralLog() {
  const box = $('#oralLog'); if (!box) return;
  const wasNear = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 260;
  const grew = live.log.length !== oralLines; oralLines = live.log.length;
  requestAnimationFrame(() => followOral(grew || wasNear));
  const name = live.persona ? live.persona.name : '';
  box.innerHTML = live.log.map((l, i) => l.role === 'ai'
    ? `<div class="msg ai"><p class="who">${esc(name)}</p><p class="txt" lang="id">${l === live.curAi ? esc(l.text) : sentenceHTML(l.text)}</p>
        ${l.fr && l.showFr ? `<p class="tr">${esc(l.fr)}</p>` : ''}
        ${l === live.curAi ? '' : `<div class="acts">${l.audio ? `<button class="say" data-o="play" data-i="${i}">▶ Réécouter</button>` : ''}
          <button class="say" data-o="tr" data-i="${i}">${l.showFr ? 'Masquer la traduction' : 'Traduction'}</button>
          <button class="say" data-o="save" data-i="${i}" ${l.saved ? 'disabled' : ''}>${l.saved ? 'Ajouté ✓' : '+ Révisions'}</button></div>`}</div>`
    : `<div class="msg me"><p class="txt">${esc(l.text)}</p></div>`).join('');
  const hasMe = live.log.some(l => l.role === 'me');
  const rv = $('#oralReview');
  if (live.state !== 'idle' || !hasMe) { rv.innerHTML = ''; }
  else if (live.review === 'loading') rv.innerHTML = '<p class="typing">Analyse de ce que tu as dit…</p>';
  else if (live.review && live.review.err) rv.innerHTML = `<div class="fb"><p class="err">${esc(live.review.err)}</p><button class="btn" data-o="review">Réessayer</button></div>`;
  else if (live.review && live.review.items) {
    rv.innerHTML = `<h2>Bilan de la conversation</h2>` + live.review.items.map((c, j) => `<div class="fb rv">
        <p class="lab">Tu as dit</p><p>${esc(c.dit)}</p>
        ${c.statut === 'parfait' ? '<p class="good">✓ Parfait</p>' : `${c.corrige ? `<p class="lab">Corrigé</p><p lang="id" class="corr">${esc(c.corrige)}</p>` : ''}${c.explication ? `<p>${esc(c.explication)}</p>` : ''}`}
        ${c.naturel && c.statut !== 'parfait' ? `<div class="nat"><p class="lab">Plus naturel</p><p lang="id" class="nattxt">${esc(c.naturel)}</p><p class="note">${esc(c.naturel_fr)}</p>
        <div class="acts"><button class="say" data-o="rplay" data-j="${j}">▶ Écouter</button><button class="say" data-o="rsave" data-j="${j}" ${c.saved ? 'disabled' : ''}>${c.saved ? 'Ajouté ✓' : '+ Révisions'}</button></div></div>` : ''}</div>`).join('');
  } else rv.innerHTML = '<button class="btn primary" data-o="review">Voir les corrections de ce que j’ai dit</button>';
}
function renderOral() {
  if (!$('#oralScenario').options.length) $('#oralScenario').innerHTML = SCENARIOS.map(t => `<option value="${esc(t)}">${esc(t)}</option>`).join('');
  renderOralStatus(); renderOralLog();
}
async function oralReview() {
  const mine = live.log.filter(l => l.role === 'me').map(l => l.text.trim()).filter(Boolean);
  if (!mine.length) return;
  live.review = 'loading'; renderOralLog();
  const hist = live.log.map(l => (l.role === 'ai' ? live.persona.name : 'Apprenant') + ' : ' + l.text.trim()).join('\n');
  try {
    const r = await aiJSON(`Voici la transcription automatique d’une conversation orale (scénario : ${live.scenario}). La reconnaissance vocale peut avoir déformé quelques mots : ne compte pas ces erreurs de transcription comme des fautes.
${hist}

Pour chaque réplique de l’apprenant (dans l’ordre, au maximum 12), remplis :
- dit : ce qu’il a dit ;
- statut : « parfait », « a_corriger », « peu_naturel » ou « francais » ;
- corrige : sa phrase corrigée au plus près de ses mots (vide si parfait) ;
- explication : 1 phrase en français, au tutoiement (vide si parfait) ;
- naturel : comment un Indonésien le dirait naturellement dans le registre cible ;
- naturel_fr : sa traduction française.`, REVIEW_SCHEMA);
    live.review = { items: (r.phrases || []).slice(0, 12) };
    live.review.items.forEach(c => { if (c.naturel) prefetch(c.naturel, live.persona.voice); });
  } catch (e) { live.review = { err: errMsg(e) }; }
  saveOral(); renderOralLog();
}
async function oralClick(e) {
  const w = e.target.closest('.w');
  if (w) { openWord(w.dataset.w, { id: w.closest('p').textContent, mots: [] }); return; }
  const b = e.target.closest('[data-o]'); if (!b) return;
  const act = b.dataset.o, l = live.log[+b.dataset.i];
  if (act === 'review') return oralReview();
  if (act === 'play') { stopAudio(); return playBuf(l.audio).catch(() => {}); }
  if (act === 'rplay' || act === 'rsave') {
    const c = live.review.items[+b.dataset.j];
    if (act === 'rplay') return speak(c.naturel, 'phrase', b, live.persona.voice);
    const r = addSentences([{ id: c.naturel, fr: c.naturel_fr, contexte: 'Conversation orale : ' + live.scenario, note: c.explication || '', mots: [], source: 'oral' }]);
    c.saved = true; saveOral(); renderOralLog(); setTimeout(() => { renderPhrases(); updateBadge(); }, 0);
    if (!r.added) toast('Cette phrase est déjà dans tes révisions.');
    return;
  }
  if (act === 'tr' || act === 'save') {
    if (!l.fr) {
      b.disabled = true; b.textContent = '…';
      try { l.fr = (await aiJSON(`Traduis en français naturel, au tutoiement : « ${l.text.trim()} »`, TR_SCHEMA, true)).fr; }
      catch (err) { toast(errMsg(err), true); renderOralLog(); return; }
    }
    if (act === 'tr') l.showFr = !l.showFr;
    else {
      const r = addSentences([{ id: l.text.trim(), fr: l.fr, contexte: 'Conversation orale : ' + live.scenario, note: '', mots: [], source: 'oral' }]);
      l.saved = true; setTimeout(() => { renderPhrases(); updateBadge(); }, 0);
      if (!r.added) toast('Cette phrase est déjà dans tes révisions.');
    }
    saveOral(); renderOralLog();
  }
}


