'use strict';
// Sedikit-sedikit · core.js — Socle : version, réglages par défaut, consignes de niveau pour Gemini, aides, stockage, état, données.
(window.SEDIKIT_PARTS = window.SEDIKIT_PARTS || {}).core = '26';

// Les fichiers sont chargés dans cet ordre (voir index.html) : core, data, i18n, ai, review, content, chat, app.
// Ils partagent la même portée globale ; seul app.js exécute du code au chargement (init).
const APP_VERSION = 'Version 26, 9 décembre 2026';
const APP_BUILD = '26';
const APP_PARTS = ['core', 'data', 'i18n', 'ai', 'review', 'content', 'chat', 'app'];
let LANG = 'fr';
const LOCALE = () => (LANG === 'en' ? 'en-GB' : 'fr-BE');
const dk = k => (LANG === 'en' ? 'en:' : '') + k; // les fiches du dictionnaire sont gardées par langue
const dictOfLang = e => (LANG === 'en') === String(e.key || '').startsWith('en:');

/* ================= Constantes ================= */
const API = 'https://generativelanguage.googleapis.com/v1beta/';
const MIN = 60000, DAY = 86400000;
const VOICES = [
  { n: 'Zephyr', g: 'féminine' }, { n: 'Leda', g: 'féminine' },
  { n: 'Charon', g: 'masculine' }, { n: 'Achird', g: 'masculine' }
];
// Consignes de ton envoyées à part (speechMetadata), jamais dans le texte lu
const STYLE = {
  phrase: 'relaxed, warm and friendly, like a native Indonesian chatting with a close friend, natural Indonesian accent and intonation',
  mot: 'clear and natural, careful native Indonesian pronunciation'
};
const AUDIO_VERSION = 2;
const SAMPLE = 'Halo! Kamu lagi ngapain? Yuk, kita ngobrol sebentar.';
const DEFAULTS = { exo: null, goal: 20, deviceId: '', lang: '', welcomed: false, lvl: null, palette: 'bleu', mdFilter: 'all', mdMode: 'visible', revTypes: null, newWordsPerDay: 10, ghToken: '', gistId: '', lastSync: 0, liveModel: '', headphones: false, chatMode: 'ecrit', browserRate: 0.85, theme: 'light', cloudKey: '', browserVoice: '', autoBack: false, quotaHit: {}, autoplay: false, modelsV: 0, apiKey: '', textModel: '', dictModel: '', ttsModel: 'models/gemini-3.8-flash-tts', voice: 'Zephyr', speed: 1, newPerDay: 10, listening: true, modelList: null, thinkVariant: {}, ttsVariant: {} };
const THEMES = ['Vie quotidienne', 'Au warung et au restaurant', 'Transports (ojek, Grab, train)', 'Entre amis', 'Au travail, entre collègues',
  'Voyage et hôtel', 'Famille et voisins', 'Courses et marché', 'Santé et pharmacie', 'Sentiments et réactions', 'Météo et nature', 'Thème libre'];

// ----- Niveau et registre, réglables -----
const LEVEL_PRESETS = {
  A2: { length: 'short', vocab: 'tres', grammar: 'simple', strict: 'indulgent', reply: 'short' },
  B1: { length: 'medium', vocab: 'courant', grammar: 'inter', strict: 'normal', reply: 'normal' },
  B2: { length: 'long', vocab: 'riche', grammar: 'avance', strict: 'strict', reply: 'free' }
};
const LVL_DEFAULT = { level: 'B1', register: 'courant', ...LEVEL_PRESETS.B1 };
const lvl = () => ({ ...LVL_DEFAULT, ...(st.settings.lvl || {}) });
const LEVEL_TXT = { A2: 'faux débutant (A1-A2)', B1: 'intermédiaire (A2-B1)', B2: 'avancé (B1-B2)' };
const LENGTH_TXT = { short: '3 à 8 mots', medium: '4 à 12 mots', long: '8 à 18 mots' };
const VOCAB_TXT = { tres: 'Vocabulaire très courant uniquement : les mots du quotidien.', courant: 'Vocabulaire courant du quotidien.',
  riche: 'Vocabulaire riche : tu peux utiliser des mots moins fréquents, des expressions imagées et des proverbes simples.' };
const GRAMMAR_TXT = { simple: 'Structures simples : surtout des phrases actives, peu d’affixes (évite -kan / -i, ke-…-an, pe-…-an).',
  inter: 'Varie les structures : questions, négation (nggak, belum, jangan), aspect (udah, lagi, baru, mau), passif en di-, verbes en me-/ber-, suffixes -nya, -in ou -kan quand c’est naturel.',
  avance: 'Structures variées et plus complexes : -kan / -i, ke-…-an, pe-…-an, passifs, phrases subordonnées (karena, kalau, walaupun, supaya, sambil).' };
const STRICT_TXT = { indulgent: 'Sois indulgent : accepte une réponse compréhensible même un peu maladroite, et ne relève que les vraies fautes.',
  normal: 'Sois juste : relève les fautes et les tournures nettement peu naturelles.',
  strict: 'Sois exigeant : relève aussi les petites maladresses et les tournures un peu moins naturelles.' };
const REPLY_TXT = { short: '1 ou 2 phrases courtes', normal: '1 à 3 phrases courtes', free: '2 à 4 phrases, comme dans une vraie discussion' };
function register() {
  const L = lvl();
  const reg = {
    soigne: `Registre cible : un indonésien soigné mais vivant, poli, sans être administratif.
- Pronoms : saya / Anda avec les inconnus, aku / kamu entre proches. Jamais gue, lo, kau.
- Formes plutôt standard : tidak, sudah, saja, bagaimana ; quelques particules douces (ya) restent possibles.
- Pas d’argot.`,
    courant: `Registre cible : l’indonésien parlé courant, entre amis et connaissances, ni formel ni argotique.
- Pronoms : aku / kamu (et kita, dia, mereka). Jamais gue, gw, lo, lu, anda, kau, engkau, saya (sauf si le contexte l’exige vraiment).
- Formes parlées courantes autorisées et bienvenues : nggak, udah, aja, gimana, kenapa, emang, banget, makasih, ngerti, nonton, ketemu, pengen, bilang, sama (= avec), et les particules ya, sih, kok, dong, kan, deh, nih, lho.
- Pas d’argot jakartanais ni de bahasa gaul (pas de gue/lo, bokap, nyokap, mager, baper, kepo, anjay, dll.), pas de langue administrative.`,
    familier: `Registre cible : l’indonésien familier et détendu des jeunes adultes, entre amis.
- Pronoms : aku / kamu. Jamais gue / lo, ni Anda.
- Formes parlées et particules très fréquentes : nggak, udah, aja, gimana, emang, banget, sih, kok, dong, deh, nih, tuh, kan, lho, yuk.
- Quelques expressions populaires très répandues sont bienvenues (santai, mager, baper, kepo, gabut), sans tomber dans l’argot difficile.`
  }[L.register] || '';
  return `Niveau de l’apprenant : ${LEVEL_TXT[L.level] || LEVEL_TXT.B1}.
${reg}
Règles strictes :
- Phrases de ${LENGTH_TXT[L.length]}, naturelles, telles qu’un Indonésien les dirait vraiment.
- ${VOCAB_TXT[L.vocab]}
- Explications en français, brèves et concrètes, avec tutoiement.`;
}
const systemText = () => `Tu es un professeur d’indonésien natif, chaleureux, qui aide un francophone de niveau ${LEVEL_TXT[lvl().level]}.
${register()}
Réponds uniquement avec le JSON demandé.${langOverride()}`;
// En anglais, tout ce qui s’adresse à l’apprenant doit être rédigé en anglais
function langOverride() {
  return LANG === 'en' ? `

IMPORTANT – LANGUE DE L’APPRENANT : l’apprenant est anglophone. Tout ce qui lui est destiné (traductions, explications, notes, contextes, nuances, commentaires, natures grammaticales, situations, questions du prof) doit être rédigé en ANGLAIS, jamais en français, même si les consignes ci-dessus disent « en français », « traduction française » ou « francophone ». Les champs nommés « fr », « *_fr » ou « traductions » contiennent alors de l’anglais. S’il écrit ou parle en anglais, traite-le comme le cas « francais » (il a utilisé sa propre langue).` : '';
}
const PERSONA = { Zephyr: { name: 'Sari', g: 'f' }, Leda: { name: 'Putri', g: 'f' }, Charon: { name: 'Budi', g: 'm' }, Achird: { name: 'Dimas', g: 'm' } };
const SCENARIOS = ['Conversation libre', 'Au warung, je commande', 'Retrouvailles avec un ami', 'En ojek ou en Grab', 'Préparer un week-end ensemble',
  'Au bureau, pause café', 'Au marché, je négocie', 'Chez les voisins', 'Je cherche mon chemin', 'Raconter sa journée', 'Parler de la Belgique'];
const ALT_ITEMS = { type: 'ARRAY', items: { type: 'OBJECT', properties: { id: { type: 'STRING' }, nuance: { type: 'STRING' } }, required: ['id', 'nuance'] } };
const ALT_SCHEMA = { type: 'OBJECT', properties: { alternatives: ALT_ITEMS }, required: ['alternatives'] };
const CHECK_SCHEMA = { type: 'OBJECT', properties: { statut: { type: 'STRING' }, commentaire: { type: 'STRING' }, corrige: { type: 'STRING' } }, required: ['statut', 'commentaire', 'corrige'] };
const CORR = { type: 'OBJECT', properties: { statut: { type: 'STRING' }, corrige: { type: 'STRING' }, explication: { type: 'STRING' }, naturel: { type: 'STRING' }, naturel_fr: { type: 'STRING' } }, required: ['statut', 'corrige', 'explication', 'naturel', 'naturel_fr'] };
const CHAT_SCHEMA = { type: 'OBJECT', properties: { correction: CORR, reponse_id: { type: 'STRING' }, reponse_fr: { type: 'STRING' } }, required: ['correction', 'reponse_id', 'reponse_fr'] };
const OPEN_SCHEMA = { type: 'OBJECT', properties: { situation_fr: { type: 'STRING' }, reponse_id: { type: 'STRING' }, reponse_fr: { type: 'STRING' } }, required: ['situation_fr', 'reponse_id', 'reponse_fr'] };

const SENT_SCHEMA = {
  type: 'OBJECT',
  properties: {
    phrases: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          id: { type: 'STRING' }, fr: { type: 'STRING' }, contexte: { type: 'STRING' }, note: { type: 'STRING' },
          mots: { type: 'ARRAY', items: { type: 'OBJECT', properties: { w: { type: 'STRING' }, fr: { type: 'STRING' } }, required: ['w', 'fr'] } },
          alternatives: ALT_ITEMS
        },
        required: ['id', 'fr', 'contexte', 'note', 'mots', 'alternatives']
      }
    }
  },
  required: ['phrases']
};
const DICT_SCHEMA = {
  type: 'OBJECT',
  properties: {
    mot: { type: 'STRING' }, kata_dasar: { type: 'STRING' }, nature: { type: 'STRING' },
    traductions: { type: 'ARRAY', items: { type: 'STRING' } },
    explication: { type: 'STRING' }, exemple_id: { type: 'STRING' }, exemple_fr: { type: 'STRING' }
  },
  required: ['mot', 'kata_dasar', 'nature', 'traductions', 'explication', 'exemple_id', 'exemple_fr']
};


/* ================= Petites aides ================= */
function ask(msg) { return window.confirm(tx(msg)); } // confirmation traduite
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const norm = w => String(w).toLowerCase().replace(/[^\p{L}\d'’-]/gu, '').replace(/^-+|-+$/g, '');
const sameText = s => String(s).toLowerCase().replace(/[^\p{L}\d]+/gu, ' ').trim();
const coreWord = t => (String(t).match(/[\p{L}\d'’-]*[\p{L}\d]/u) || [''])[0]; // le mot sans sa ponctuation
const hashStr = str => { let h = 0; for (const ch of String(str)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
let toastTimer = null;
function toast(msg, bad) {
  const t = $('#toast'); t.textContent = msg; t.className = 'toast show' + (bad ? ' bad' : '');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.className = 'toast'; }, bad ? 6000 : 3500);
}


/* ================= Stockage (IndexedDB) ================= */
const KEYS = { sentences: 'sid', cards: 'cid', dict: 'key', audio: 'key', meta: 'k' };
const DB = {
  db: null, mem: null,
  async open() {
    try {
      this.db = await new Promise((res, rej) => {
        const r = indexedDB.open('sedikit-sedikit', 1);
        r.onupgradeneeded = () => { const d = r.result; Object.entries(KEYS).forEach(([n, k]) => { if (!d.objectStoreNames.contains(n)) d.createObjectStore(n, { keyPath: k }); }); };
        r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
      });
    } catch (e) {
      this.mem = {}; Object.keys(KEYS).forEach(n => { this.mem[n] = new Map(); });
    }
  },
  run(store, mode, fn) {
    return new Promise((res, rej) => {
      const t = this.db.transaction(store, mode); const q = fn(t.objectStore(store));
      t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error);
    });
  },
  all(s) { return this.mem ? Promise.resolve([...this.mem[s].values()]) : this.run(s, 'readonly', st => st.getAll()); },
  get(s, k) { return this.mem ? Promise.resolve(this.mem[s].get(k)) : this.run(s, 'readonly', st => st.get(k)); },
  put(s, v) { if (this.mem) { this.mem[s].set(v[KEYS[s]], v); return Promise.resolve(); } return this.run(s, 'readwrite', st => { st.put(v); }); },
  putMulti(pairs) {
    if (this.mem) { pairs.forEach(([s, arr]) => arr.forEach(v => this.mem[s].set(v[KEYS[s]], v))); return Promise.resolve(); }
    return new Promise((res, rej) => {
      const t = this.db.transaction(pairs.map(p => p[0]), 'readwrite');
      pairs.forEach(([s, arr]) => { const o = t.objectStore(s); arr.forEach(v => o.put(v)); });
      t.oncomplete = () => res(); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error);
    });
  },
  putMany(s, arr) { if (this.mem) { arr.forEach(v => this.mem[s].set(v[KEYS[s]], v)); return Promise.resolve(); } return this.run(s, 'readwrite', st => { arr.forEach(v => st.put(v)); }); },
  del(s, k) { if (this.mem) { this.mem[s].delete(k); return Promise.resolve(); } return this.run(s, 'readwrite', st => { st.delete(k); }); },
  clear(s) { if (this.mem) { this.mem[s].clear(); return Promise.resolve(); } return this.run(s, 'readwrite', st => { st.clear(); }); }
};

const st = { stats: {}, tomb: {}, settings: { ...DEFAULTS, thinkVariant: {}, ttsVariant: {} }, sentences: new Map(), cards: new Map(), dict: new Map(), daily: { day: '', newCount: 0 }, jobs: [] };
const saveSettings = () => DB.put('meta', { k: 'settings', v: st.settings }).catch(() => {});




/* ================= Données : phrases, mots et cartes ================= */

const PHR_TYPES = ['prod', 'lect', 'trou', 'ecoute'], WORD_TYPES = ['wlect', 'wprod'];
const isWordType = t => t === 'wlect' || t === 'wprod';
const newCard = (sid, type, created) => ({ cid: sid + ':' + type, sid, type, state: 'new', due: 0, S: 0, D: 0, last: 0, reps: 0, lapses: 0, created, upd: created });
const itemKey = x => (x.kind === 'mot' ? 'mot|' : 'phr|') + sameText(x.id);
function addSentences(list) {
  const now = Date.now(), ss = [], cs = [];
  const known = new Set([...st.sentences.values()].map(itemKey));
  let skipped = 0;
  list.forEach((x, i) => {
    if (!x || !x.id || !x.fr) return;
    if (known.has(itemKey(x))) { skipped++; return; }
    known.add(itemKey(x));
    const sid = uid() + i;
    const sen = { sid, id: x.id.trim(), fr: x.fr.trim(), contexte: x.contexte || '', note: x.note || '', mots: Array.isArray(x.mots) ? x.mots : [], source: x.source || 'ia', created: now + i, upd: now + i };
    if (x.kind === 'mot') Object.assign(sen, { kind: 'mot', trads: x.trads || [sen.fr], nature: x.nature || '', racine: x.racine || '', exId: x.exId || '', exFr: x.exFr || '' });
    else if (Array.isArray(x.alternatives)) sen.alternatives = x.alternatives.filter(a => a && a.id && sameText(a.id) !== sameText(sen.id));
    ss.push(sen);
    (x.kind === 'mot' ? WORD_TYPES : PHR_TYPES).forEach(t => cs.push(newCard(sid, t, now + i)));
  });
  ss.forEach(x => st.sentences.set(x.sid, x)); cs.forEach(c => st.cards.set(c.cid, c));
  const saved = ss.length ? DB.putMulti([['sentences', ss], ['cards', cs]]).catch(() => toast('Impossible d’enregistrer sur cet appareil.', true)) : Promise.resolve();
  if (ss.length) scheduleSync();
  return { added: ss.length, skipped, saved };
}
function entryToWord(e) {
  return { kind: 'mot', id: e.mot, fr: (e.traductions || [])[0] || '', trads: e.traductions || [], nature: e.nature || '', racine: e.kata_dasar || '',
    note: e.explication || '', exId: e.exemple_id || '', exFr: e.exemple_fr || '', source: 'dico' };
}
const wordItem = mot => [...st.sentences.values()].find(x => x.kind === 'mot' && sameText(x.id) === sameText(mot));

