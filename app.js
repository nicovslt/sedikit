'use strict';
(() => {
const APP_VERSION = 'Version 22, 9 décembre 2026';
const APP_BUILD = '22';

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
const DEFAULTS = { palette: 'bleu', mdFilter: 'all', mdMode: 'visible', revTypes: null, newWordsPerDay: 10, ghToken: '', gistId: '', lastSync: 0, liveModel: '', headphones: false, chatMode: 'ecrit', browserRate: 0.85, theme: 'light', cloudKey: '', browserVoice: '', autoBack: false, quotaHit: {}, autoplay: false, modelsV: 0, apiKey: '', textModel: '', dictModel: '', ttsModel: 'models/gemini-3.8-flash-tts', voice: 'Zephyr', speed: 1, newPerDay: 10, listening: true, modelList: null, thinkVariant: {}, ttsVariant: {} };
const THEMES = ['Vie quotidienne', 'Au warung et au restaurant', 'Transports (ojek, Grab, train)', 'Entre amis', 'Au travail, entre collègues',
  'Voyage et hôtel', 'Famille et voisins', 'Courses et marché', 'Santé et pharmacie', 'Sentiments et réactions', 'Météo et nature', 'Thème libre'];

const REGISTER = `Registre cible : l’indonésien parlé courant, entre amis et connaissances, ni formel ni argotique.
Règles strictes :
- Pronoms : aku / kamu (et kita, dia, mereka). Jamais gue, gw, lo, lu, anda, kau, engkau, saya (sauf si le contexte l’exige vraiment).
- Formes parlées courantes autorisées et bienvenues : nggak, udah, aja, gimana, kenapa, emang, banget, makasih, ngerti, nonton, ketemu, pengen, bilang, sama (= avec), et les particules ya, sih, kok, dong, kan, deh, nih, lho.
- Pas d’argot jakartanais ni de bahasa gaul (pas de gue/lo, bokap, nyokap, mager, baper, kepo, anjay, dll.), pas de langue administrative.
- Phrases courtes (4 à 12 mots), naturelles, telles qu’un Indonésien les dirait vraiment.
- Explications en français, brèves et concrètes, avec tutoiement.`;
const SYSTEM = `Tu es un professeur d’indonésien natif, chaleureux, qui aide un francophone de niveau intermédiaire (A2-B1).
${REGISTER}
Réponds uniquement avec le JSON demandé.`;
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

const SEED = [
  { id: 'Kamu udah makan belum?', fr: 'Tu as déjà mangé ?', contexte: 'Salutation amicale, très courante', note: '« udah » est la forme parlée de « sudah ». « …belum? » en fin de phrase veut dire « ou pas encore ? ».', mots: [{ w: 'udah', fr: 'déjà' }, { w: 'belum', fr: 'pas encore' }] },
  { id: 'Aku nggak bisa datang besok, ada urusan kantor.', fr: 'Je ne peux pas venir demain, j’ai un truc à régler au bureau.', contexte: 'Tu t’excuses, un peu navré', note: '« ada urusan » (j’ai une affaire à régler) est l’excuse vague la plus courante.', mots: [{ w: 'nggak', fr: 'ne… pas' }, { w: 'urusan', fr: 'affaire à régler' }, { w: 'kantor', fr: 'bureau' }] },
  { id: 'Tolong dibungkus ya, aku makan di rumah aja.', fr: 'Emballe-le s’il te plaît, je vais juste manger à la maison.', contexte: 'Au warung, tu commandes à emporter', note: '« dibungkus » est le passif de « bungkus » (emballer) : on demande que ce soit emballé. « aja » = simplement.', mots: [{ w: 'tolong', fr: 's’il te plaît (demande)' }, { w: 'dibungkus', fr: 'emballé, à emporter' }, { w: 'aja', fr: 'juste, simplement' }] },
  { id: 'Berapa lama dari sini ke bandara?', fr: 'Il faut combien de temps d’ici à l’aéroport ?', contexte: 'Tu demandes au chauffeur', note: '« berapa lama » = combien de temps ; « berapa jauh » = à quelle distance.', mots: [{ w: 'lama', fr: 'long (durée)' }, { w: 'bandara', fr: 'aéroport' }] },
  { id: 'Kalau hujan, kita naik taksi aja ya.', fr: 'S’il pleut, on prend juste un taxi, d’accord ?', contexte: 'Tu organises une sortie', note: '« naik » = monter dans, prendre un transport. « ya » en fin de phrase demande l’accord.', mots: [{ w: 'kalau', fr: 'si' }, { w: 'hujan', fr: 'pluie, pleuvoir' }, { w: 'naik', fr: 'prendre (un transport)' }] },
  { id: 'Aku lagi capek banget, kita ketemu besok aja, ya?', fr: 'Je suis vraiment crevé, on se voit plutôt demain ?', contexte: 'Fatigué, mais gentil', note: '« lagi » + adjectif ou verbe = en ce moment. « banget » se place après l’adjectif.', mots: [{ w: 'lagi', fr: 'en ce moment' }, { w: 'capek', fr: 'fatigué' }, { w: 'ketemu', fr: 'se voir, se retrouver' }] },
  { id: 'Kamu tinggal di mana sekarang?', fr: 'Tu habites où maintenant ?', contexte: 'Tu retrouves une connaissance', note: 'Le mot interrogatif reste souvent en fin de phrase, comme en français parlé.', mots: [{ w: 'tinggal', fr: 'habiter' }, { w: 'sekarang', fr: 'maintenant' }] },
  { id: 'Harganya bisa kurang sedikit nggak?', fr: 'Tu peux baisser un peu le prix ?', contexte: 'Au marché, tu marchandes en souriant', note: '« harganya » = son prix (-nya = le, son). « bisa … nggak? » = est-ce possible de… ?', mots: [{ w: 'harga', fr: 'prix' }, { w: 'kurang', fr: 'moins, baisser' }, { w: 'sedikit', fr: 'un peu' }] },
  { id: 'Aduh, dompetku ketinggalan di hotel!', fr: 'Oh non, j’ai oublié mon portefeuille à l’hôtel !', contexte: 'Paniqué', note: '« -ku » = mon. « ketinggalan » (ke-…-an) exprime ce qui arrive sans le vouloir : laissé derrière.', mots: [{ w: 'aduh', fr: 'aïe, oh non' }, { w: 'dompet', fr: 'portefeuille' }, { w: 'ketinggalan', fr: 'oublié, laissé derrière' }] },
  { id: 'Makasih banyak ya, kamu baik banget.', fr: 'Merci beaucoup, t’es vraiment gentil.', contexte: 'Reconnaissant, chaleureux', note: '« makasih » est la forme parlée de « terima kasih ».', mots: [{ w: 'makasih', fr: 'merci' }, { w: 'baik', fr: 'gentil, bien' }] },
  { id: 'Boleh minta nomor WA kamu?', fr: 'Je peux avoir ton numéro WhatsApp ?', contexte: 'Tu viens de rencontrer quelqu’un', note: '« boleh minta » = est-ce que je peux avoir. « WA » se prononce « wé-a ».', mots: [{ w: 'boleh', fr: 'pouvoir (permission)' }, { w: 'minta', fr: 'demander' }] },
  { id: 'Aku baru sampai, kamu udah di dalam?', fr: 'Je viens d’arriver, t’es déjà à l’intérieur ?', contexte: 'Rendez-vous devant un café', note: '« baru » + verbe = venir de (faire).', mots: [{ w: 'baru', fr: 'venir de' }, { w: 'sampai', fr: 'arriver' }, { w: 'dalam', fr: 'dedans' }] },
  { id: 'Jangan lupa bawa payung, katanya mau hujan.', fr: 'N’oublie pas ton parapluie, il paraît qu’il va pleuvoir.', contexte: 'Conseil amical', note: '« jangan » = ne… pas (interdiction). « katanya » = il paraît que. « mau » = aller (futur proche).', mots: [{ w: 'jangan', fr: 'ne… pas (ordre)' }, { w: 'bawa', fr: 'apporter, emporter' }, { w: 'katanya', fr: 'il paraît que' }] },
  { id: 'Sambalnya pedas banget, tapi enak!', fr: 'Le sambal est hyper piquant, mais c’est bon !', contexte: 'À table, surpris', note: '« -nya » sur un nom = « le » (celui dont on parle).', mots: [{ w: 'pedas', fr: 'piquant' }, { w: 'tapi', fr: 'mais' }, { w: 'enak', fr: 'bon, délicieux' }] },
  { id: 'Kamu kerja di mana? Jauh nggak dari sini?', fr: 'Tu bosses où ? C’est loin d’ici ?', contexte: 'Conversation détendue', note: '« … nggak? » en fin de question = « ou pas ? ».', mots: [{ w: 'kerja', fr: 'travailler' }, { w: 'jauh', fr: 'loin' }] },
  { id: 'Tunggu sebentar ya, aku cari parkir dulu.', fr: 'Attends deux secondes, je cherche d’abord à me garer.', contexte: 'Au téléphone, en voiture', note: '« dulu » en fin de phrase = d’abord, avant le reste.', mots: [{ w: 'tunggu', fr: 'attendre' }, { w: 'sebentar', fr: 'un instant' }, { w: 'cari', fr: 'chercher' }, { w: 'dulu', fr: 'd’abord' }] },
  { id: 'Kemarin aku nonton film sama teman-teman.', fr: 'Hier, j’ai regardé un film avec des amis.', contexte: 'Tu racontes ta journée', note: 'Pas de conjugaison : c’est « kemarin » qui donne le passé. Le redoublement « teman-teman » marque le pluriel.', mots: [{ w: 'kemarin', fr: 'hier' }, { w: 'nonton', fr: 'regarder (film, match)' }, { w: 'sama', fr: 'avec' }] },
  { id: 'Gimana kalau kita makan di luar malam ini?', fr: 'Et si on mangeait dehors ce soir ?', contexte: 'Tu proposes une sortie', note: '« gimana kalau… » = et si… ? C’est la façon naturelle de faire une proposition.', mots: [{ w: 'gimana', fr: 'comment' }, { w: 'luar', fr: 'dehors' }, { w: 'malam', fr: 'soir, nuit' }] },
  { id: 'Aku belum ngerti, bisa diulang pelan-pelan?', fr: 'Je n’ai pas encore compris, tu peux répéter lentement ?', contexte: 'Poli, un peu gêné', note: '« ngerti » = mengerti (comprendre). « diulang » = être répété (passif de ulang).', mots: [{ w: 'ngerti', fr: 'comprendre' }, { w: 'diulang', fr: 'répété' }, { w: 'pelan-pelan', fr: 'lentement' }] },
  { id: 'Udah lama nggak ketemu, apa kabar?', fr: 'Ça fait longtemps qu’on ne s’est pas vus, comment ça va ?', contexte: 'Retrouvailles, content', note: '« udah lama nggak… » = ça fait longtemps que… ne… pas.', mots: [{ w: 'lama', fr: 'longtemps' }, { w: 'kabar', fr: 'nouvelles' }] }
];


const SEED_ALTS = {
  'Kamu udah makan belum?': [['Udah makan?', 'Plus court, très courant entre proches'], ['Kamu sudah makan?', 'Forme standard, un peu plus soignée']],
  'Aku nggak bisa datang besok, ada urusan kantor.': [['Besok aku nggak bisa dateng, ada kerjaan di kantor.', '« dateng » et « kerjaan » : plus parlé'], ['Maaf, besok aku nggak bisa ikut, ada urusan kerja.', '« ikut » = venir avec, participer']],
  'Tolong dibungkus ya, aku makan di rumah aja.': [['Dibungkus aja ya.', 'Très court, typique au warung'], ['Bungkus ya, Mas.', 'Direct, en s’adressant au vendeur']],
  'Berapa lama dari sini ke bandara?': [['Ke bandara dari sini berapa lama?', 'Ordre inversé, tout aussi naturel'], ['Kira-kira berapa lama ke bandara?', '« kira-kira » = à peu près']],
  'Kalau hujan, kita naik taksi aja ya.': [['Kalau hujan, naik taksi aja ya.', 'Sans « kita », plus elliptique'], ['Nanti kalau hujan, kita pesan taksi aja.', '« pesan » = commander, via une appli']],
  'Aku lagi capek banget, kita ketemu besok aja, ya?': [['Aku capek banget nih, besok aja ya ketemunya?', 'Avec « nih » et « ketemunya » : très parlé'], ['Aku lagi capek, gimana kalau besok aja?', 'Sous forme de proposition']],
  'Kamu tinggal di mana sekarang?': [['Sekarang kamu tinggal di mana?', 'Ordre inversé, tout aussi courant'], ['Rumah kamu sekarang di mana?', 'Littéralement : ta maison est où maintenant ?']],
  'Harganya bisa kurang sedikit nggak?': [['Bisa kurang nggak?', 'Très court, typique au marché'], ['Boleh kurang sedikit?', '« boleh » : plus poli']],
  'Aduh, dompetku ketinggalan di hotel!': [['Aduh, dompet aku ketinggalan di hotel!', '« dompet aku » au lieu de « dompetku » : très fréquent à l’oral'], ['Waduh, aku lupa bawa dompet, ketinggalan di hotel!', '« waduh » : variante de « aduh »']],
  'Makasih banyak ya, kamu baik banget.': [['Makasih ya, baik banget kamu.', 'Ordre inversé, plus expressif'], ['Terima kasih banyak, kamu baik sekali.', 'Plus soigné']],
  'Boleh minta nomor WA kamu?': [['Boleh minta nomor WA-nya?', 'Avec « -nya » : plus indirect et poli'], ['Minta nomor WA kamu dong.', '« dong » : demande amicale et décontractée']],
  'Aku baru sampai, kamu udah di dalam?': [['Aku udah sampai nih, kamu di mana?', 'Tu annonces ton arrivée'], ['Aku baru nyampe, kamu udah masuk?', '« nyampe » = sampai à l’oral ; « masuk » = entrer']],
  'Jangan lupa bawa payung, katanya mau hujan.': [['Bawa payung ya, katanya mau hujan.', 'Conseil direct, sans négation'], ['Jangan lupa payung, kayaknya mau hujan.', '« kayaknya » = on dirait que']],
  'Sambalnya pedas banget, tapi enak!': [['Pedes banget sambalnya, tapi enak!', '« pedes » : prononciation parlée, ordre inversé'], ['Sambalnya pedas sekali, tapi enak.', 'Plus neutre']],
  'Kamu kerja di mana? Jauh nggak dari sini?': [['Kantor kamu di mana? Jauh nggak?', 'On demande où est le bureau'], ['Kerjanya di mana? Jauh dari sini?', 'Avec « -nya » : plus indirect']],
  'Tunggu sebentar ya, aku cari parkir dulu.': [['Bentar ya, aku cari parkiran dulu.', '« bentar » = sebentar ; « parkiran » = place de parking'], ['Tunggu ya, aku parkir dulu.', 'Plus simple : je me gare d’abord']],
  'Kemarin aku nonton film sama teman-teman.': [['Kemarin aku nonton bareng teman-teman.', '« bareng » = ensemble'], ['Aku kemarin nonton film sama temen-temen.', '« temen » : prononciation parlée de « teman »']],
  'Gimana kalau kita makan di luar malam ini?': [['Malam ini makan di luar yuk!', '« yuk » = allez, on y va'], ['Kita makan di luar aja yuk malam ini?', 'Proposition décontractée']],
  'Aku belum ngerti, bisa diulang pelan-pelan?': [['Maaf, aku belum ngerti. Bisa ulangi pelan-pelan?', 'Avec une excuse, forme active « ulangi »'], ['Bisa diulang lagi? Aku kurang ngerti.', '« kurang ngerti » = pas bien compris']],
  'Udah lama nggak ketemu, apa kabar?': [['Lama nggak ketemu! Gimana kabarnya?', 'Très courant, plus enjoué'], ['Apa kabar? Udah lama banget ya nggak ketemu.', 'Avec « banget » et « ya » : plus chaleureux']]
};
const seedAlts = id => (SEED_ALTS[id] || []).map(([a, n]) => ({ id: a, nuance: n }));

/* ================= Petites aides ================= */
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const norm = w => String(w).toLowerCase().replace(/[^\p{L}\d'’-]/gu, '').replace(/^-+|-+$/g, '');
const sameText = s => String(s).toLowerCase().replace(/[^\p{L}\d]+/gu, ' ').trim();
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

const st = { tomb: {}, settings: { ...DEFAULTS, thinkVariant: {}, ttsVariant: {} }, sentences: new Map(), cards: new Map(), dict: new Map(), daily: { day: '', newCount: 0 }, jobs: [] };
let chat = null;
const saveSettings = () => DB.put('meta', { k: 'settings', v: st.settings }).catch(() => {});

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

/* ================= Initialisation ================= */
async function init() {
  // index.html et app.js doivent venir de la même mise à jour ; sinon on recharge une fois pour récupérer les bons fichiers
  const build = (document.querySelector('meta[name="sedikit-build"]') || {}).content;
  if (build !== APP_BUILD) {
    let tried = false; try { tried = sessionStorage.getItem('sedikit-reload') === APP_BUILD + '|' + build; } catch (e) {}
    if (!tried) { try { sessionStorage.setItem('sedikit-reload', APP_BUILD + '|' + build); } catch (e) {} location.reload(); return; }
    setTimeout(() => toast('Mise à jour incomplète : vérifie que index.html, app.js et sw.js ont bien été remplacés sur GitHub, puis recharge la page.', true), 500);
  }
  await DB.open();
  const metas = await DB.all('meta');
  metas.forEach(m => { if (m.k === 'settings') Object.assign(st.settings, m.v); if (m.k === 'daily') st.daily = m.v; });
  document.documentElement.dataset.theme = st.settings.theme || 'light';
  document.documentElement.dataset.palette = st.settings.palette || 'bleu';
  st.settings.thinkVariant = st.settings.thinkVariant || {}; st.settings.ttsVariant = st.settings.ttsVariant || {}; st.settings.quotaHit = st.settings.quotaHit || {};
  (await DB.all('sentences')).forEach(s => st.sentences.set(s.sid, s));
  (await DB.all('cards')).forEach(c => st.cards.set(c.cid, c));
  (await DB.all('dict')).forEach(d => st.dict.set(d.key, d));
  if (!metas.some(m => m.k === 'audioV' && m.v === AUDIO_VERSION)) {
    await DB.clear('audio').catch(() => {}); await DB.put('meta', { k: 'audioV', v: AUDIO_VERSION });
  }
  metas.forEach(m => { if (m.k === 'usage') st.usage = m.v; if (m.k === 'tomb') st.tomb = m.v || {}; if (m.k === 'jobs') st.jobs = m.v || []; if (m.k === 'chat') chat = m.v || null;
    if (m.k === 'oral' && m.v) { live.log = m.v.log || []; live.persona = m.v.persona; live.scenario = m.v.scenario; live.review = m.v.review; } });
  const fix = [...st.sentences.values()].filter(x => x.source === 'base' && !x.alternatives && SEED_ALTS[x.id]);
  fix.forEach(x => { x.alternatives = seedAlts(x.id); });
  if (fix.length) await DB.putMany('sentences', fix);
  if (!st.settings.revTypes) { st.settings.revTypes = { prod: true, lect: true, ecoute: st.settings.listening !== false, wlect: true, wprod: true }; saveSettings(); }
  if (!st.settings.rev) { st.settings.rev = revFromTypes(st.settings.revTypes); st.settings.revTypes = revTypesFrom(st.settings.rev); saveSettings(); }
  const lects = [...st.sentences.values()].filter(x => x.kind !== 'mot' && !st.cards.has(x.sid + ':lect'))
    .map(x => ({ cid: x.sid + ':lect', sid: x.sid, type: 'lect', state: 'new', due: 0, S: 0, D: 0, last: 0, reps: 0, lapses: 0, created: x.created || 0, upd: x.created || 0 }));
  lects.forEach(c => st.cards.set(c.cid, c)); if (lects.length) await DB.putMany('cards', lects);
  if (st.settings.modelList && st.settings.modelsV !== 2) { pickModelDefaults(st.settings.modelList.text, true); saveSettings(); }
  if (!metas.some(m => m.k === 'seeded')) {
    await addSentences(SEED.map(x => ({ ...x, alternatives: seedAlts(x.id), source: 'base' }))).saved;
    await DB.put('meta', { k: 'seeded', v: true });
  }
  bindUI(); renderSettings(); renderPhrases(); renderJobs(); renderRevFilter(); showNext(); updateBadge(); renderChat();
  if (st.jobs.some(j => j.status === 'pending')) runJobs();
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

const PHR_TYPES = ['prod', 'lect', 'ecoute'], WORD_TYPES = ['wlect', 'wprod'];
const isWordType = t => t === 'wlect' || t === 'wprod';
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
    (x.kind === 'mot' ? WORD_TYPES : PHR_TYPES).forEach(t => cs.push({ cid: sid + ':' + t, sid, type: t, state: 'new', due: 0, S: 0, D: 0, last: 0, reps: 0, lapses: 0, created: now + i, upd: now + i }));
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

/* ================= File de révision ================= */
function daily() {
  const k = new Date(dayStart(Date.now())).toDateString();
  if (st.daily.day !== k) st.daily = { day: k, newCount: 0, newWords: 0 };
  return st.daily;
}
const TYPE_LABEL = { prod: 'Phrases FR → ID', lect: 'Phrases ID → FR', ecoute: 'Écoute', wlect: 'Mots ID → FR', wprod: 'Mots FR → ID' };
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
  listen: { label: 'Écoute des phrases, sans le texte', opts: [['off', 'Non'], ['on', 'Avec'], ['only', 'Seulement']] }
};
function revTypesFrom(r) {
  const phr = r.content !== 'mot', mot = r.content !== 'phr', fi = r.dir !== 'id-fr', if_ = r.dir !== 'fr-id', only = r.listen === 'only';
  return { prod: phr && fi && !only, lect: phr && if_ && !only, ecoute: phr && r.listen !== 'off', wprod: mot && fi && !only, wlect: mot && if_ && !only };
}
function revFromTypes(t) {
  const phr = t.prod || t.lect || t.ecoute, mot = t.wprod || t.wlect, fi = t.prod || t.wprod, if_ = t.lect || t.wlect;
  return { content: phr && mot ? 'both' : mot ? 'mot' : 'phr', dir: fi && if_ ? 'both' : if_ ? 'id-fr' : 'fr-id',
    listen: t.ecoute ? (fi || if_ ? 'on' : 'only') : 'off' };
}
function renderRevFilter() {
  const r = st.settings.rev;
  const summary = [{ phr: 'Phrases', mot: 'Mots', both: 'Phrases et mots' }[r.content],
    r.listen === 'only' ? 'écoute seulement' : { 'fr-id': 'FR → ID', 'id-fr': 'ID → FR', both: 'dans les deux sens' }[r.dir] + (r.listen === 'on' && r.content !== 'mot' ? ', avec écoute' : '')];
  $('#revSummary').textContent = summary.join(', ');
  $('#revCtl').innerHTML = Object.entries(REV_OPTS).map(([k, g]) => {
    const off = (k === 'listen' && r.content === 'mot') || (k === 'dir' && r.listen === 'only');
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
function showNext() {
  stopDictation();
  const area = $('#cardArea');
  cur = pickCard(); revealed = false;
  updateBadge();
  $('#sessionBar').innerHTML = sessionMode ? `<p>${sessionMode === 'ahead' ? 'Révision en avance' : 'Entraînement libre : ta progression n’est pas modifiée'}</p><button class="btn" data-sess="stop">Arrêter</button>` : '';
  if (!cur) {
    const next = [...st.cards.values()].filter(c => c.state !== 'new' && active(c)).sort((a, b) => a.due - b.due)[0];
    const when = next ? new Date(next.due).toLocaleDateString('fr-BE', { weekday: 'long', day: 'numeric', month: 'long' }) : null;
    const nNew = eligibleNew(true).length, nAhead = aheadCards().length, nPool = practicePool().length;
    area.innerHTML = `<div class="card done"><h2 style="margin:0">Terminé pour aujourd’hui</h2>
      <p>${when ? 'Prochaine révision prévue : ' + esc(when) + '.' : 'Aucune carte en attente.'}</p>
      <p class="note">Tu veux continuer ?</p>
      <div class="donebtns">
        ${nNew ? `<button class="btn primary" data-sess="new"><b>10 nouvelles cartes de plus</b><span>${nNew} cartes pas encore vues</span></button>` : ''}
        ${nAhead ? `<button class="btn" data-sess="ahead"><b>Réviser en avance</b><span>${nAhead} carte${nAhead > 1 ? 's' : ''} prévue${nAhead > 1 ? 's' : ''} dans les ${AHEAD_DAYS} prochains jours</span></button>` : ''}
        ${nPool ? `<button class="btn" data-sess="practice"><b>Entraînement libre</b><span>${Math.min(20, nPool)} carte${nPool > 1 ? 's' : ''} déjà vue${nPool > 1 ? 's' : ''}, sans effet sur ta progression</span></button>` : ''}
        <button class="btn" data-sess="day"><b>Mots du jour</b><span>Le résumé des mots vus aujourd’hui</span></button>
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
    wprod: `<p class="task">Comment dit-on en indonésien ?</p><p class="big word">${esc(s.fr)}</p>${s.nature ? `<p class="ctx">${esc(s.nature)}</p>` : ''}${answerBox}`
  }[t];
  area.innerHTML = `<article class="card"><div class="front">${front}<button class="btn primary wide" id="reveal">Voir la réponse</button></div></article>`;
  if (t === 'ecoute') {
    $('#bigplay').addEventListener('click', e => speak(s.id, 'phrase', e.currentTarget));
    speak(s.id, 'phrase', $('#bigplay'), null, true);
  }
  const sf = $('#sayFront'); if (sf) sf.addEventListener('click', e => speak(s.id, t === 'wlect' ? 'mot' : 'phrase', e.currentTarget));
  area.querySelectorAll('.front [data-w]').forEach(b => b.addEventListener('click', () => openWord(b.dataset.w, s)));
  $('#reveal').addEventListener('click', reveal);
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
  let back;
  if (isWordType(t)) {
    const ok = typed && sameText(typed) === sameText(s.id);
    back = `${t === 'wprod' ? `<p class="big word" lang="id">${esc(s.id)}</p><button class="say" id="sayBack">▶ Écouter</button>` : ''}
      ${typed ? (ok ? '<p class="good" style="margin-top:.6rem">✓ Exact</p>' : `<p class="yours">Ta réponse : ${esc(typed)}</p>`) : ''}
      <ol class="senses bigsenses">${(s.trads && s.trads.length ? s.trads : [s.fr]).map(x => `<li>${esc(x)}</li>`).join('')}</ol>
      ${s.nature ? `<p class="gram">${esc(s.nature)}</p>` : ''}
      ${s.racine && norm(s.racine) !== norm(s.id) ? `<p class="gram">Racine : <button class="root" data-w="${esc(s.racine)}">${esc(s.racine)}</button></p>` : ''}
      ${s.exId ? `<div class="example"><p lang="id">${sentenceHTML(s.exId)}</p><p class="fr">${esc(s.exFr)}</p>
        <button class="say" id="sayEx">▶ Écouter l’exemple</button></div>` : ''}
      ${s.note ? `<p class="expl">${esc(s.note)}</p>` : ''}`;
  } else {
    back = `${t === 'lect' ? `<p class="big">${esc(s.fr)}</p>` : `<p class="big" lang="id">${sentenceHTML(s.id)}</p><button class="say" id="sayBack">▶ Écouter</button>`}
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
  if (isWordType(t)) { prefetchWords(s.exId); return; }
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
  const summary = `<p><b>${esc(s.fr)}</b></p><p lang="id">Attendu : ${esc(s.id)}</p><p lang="id">Ta réponse : ${esc(typed)}</p>`;
  const askBtn = '<button class="say" id="askBtn">Poser une question au prof</button>';
  const wireAsk = verdict => { const b = $('#askBtn'); if (b) b.addEventListener('click', () => openTutor('chk:' + s.sid + ':' + typed, ctx + (verdict ? '\n' + verdict : ''), summary)); };
  if (forms.includes(sameText(typed))) { box.innerHTML = '<p class="good">✓ Ta réponse correspond à une formulation courante.</p>' + askBtn; wireAsk('Verdict : correct (formulation courante).'); return; }
  (async () => {
    box.innerHTML = '<p class="note-in">Vérification de ta réponse…</p>';
    const t0 = Date.now();
    try {
      const r = await aiJSON(`Exercice de traduction. Phrase française : « ${s.fr} ». Réponse attendue : « ${s.id} »${(s.alternatives || []).length ? ` (variantes acceptées : ${s.alternatives.map(a => '« ' + a.id + ' »').join(', ')})` : ''}.
Réponse de l’apprenant : « ${typed} ».
- statut : « correct » si sa réponse est correcte et naturelle (même si elle diffère de la réponse attendue), « acceptable » si elle est compréhensible et correcte mais peu naturelle ou un peu trop formelle, « incorrect » si elle contient des fautes ou change le sens.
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
  DB.put('cards', n).catch(() => toast('Impossible d’enregistrer ta progression sur cet appareil.', true));
  stopAudio();
  showNext();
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
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); }
  catch (e) { toast(await micErrorText(Object.assign(e, { stage: 'gum' })), true); return; }
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') await ctx.resume();
  const src = ctx.createMediaStreamSource(stream), node = ctx.createScriptProcessor(4096, 1, 1), sink = ctx.createGain();
  sink.gain.value = 0; const chunks = [];
  node.onaudioprocess = e => chunks.push(e.inputBuffer.getChannelData(0).slice(0));
  src.connect(node); node.connect(sink); sink.connect(ctx.destination);
  setState(true);
  let done = false;
  const finish = async () => {
    if (done) return; done = true; clearTimeout(timer);
    try { node.disconnect(); src.disconnect(); } catch (e) {}
    stream.getTracks().forEach(x => x.stop());
    const rate = ctx.sampleRate; ctx.close().catch(() => {});
    setState(false); dictation = null;
    const total = chunks.reduce((t, c) => t + c.length, 0);
    if (total < rate * 0.4) { toast('Je n’ai rien entendu. Touche le micro, parle, puis touche-le à nouveau.'); return; }
    const all = new Float32Array(total); let o = 0; chunks.forEach(c => { all.set(c, o); o += c.length; });
    const wav = new Uint8Array(pcmToWav(toPcm16k(all, rate), 16000));
    btn.classList.add('loading'); area.placeholder = 'Transcription en cours…';
    try {
      const txt = await transcribeAudio(bytesToB64(wav));
      if (area.isConnected) area.value = ((base ? base + ' ' : '') + txt).trim();
    } catch (e) { toast(errMsg(e), true); }
    finally { btn.classList.remove('loading'); area.placeholder = 'Ta réponse, écrite ou dictée (facultatif)'; }
  };
  const timer = setTimeout(finish, 15000);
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
const sleep = ms => new Promise(r => setTimeout(r, ms));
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
      const j = await gemini(model, { systemInstruction: { parts: [{ text: system || SYSTEM }] }, contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: gc });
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
  let h = 0; for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return VOICES[h % VOICES.length].n;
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
    .filter(w => { const k = norm(w); return k && !/^\d+$/.test(k) && !st.dict.has(k) && !wordInflight.has(k); }).slice(0, 12);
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
      const { forme, ...e } = x, k = norm(forme || x.mot); if (!k) return;
      const rec = { key: k, ...e, at: 0, upd: Date.now() };
      if (!st.dict.has(k)) { st.dict.set(k, rec); DB.put('dict', rec).catch(() => {}); }
      const k2 = norm(e.mot); if (k2 && !st.dict.has(k2)) st.dict.set(k2, { ...rec, key: k2 });
    });
    scheduleSync();
  }).catch(() => {}).finally(() => forms.forEach(f => wordInflight.delete(norm(f))));
  forms.forEach(f => wordInflight.set(norm(f), p));
}
async function singleLookup(q, ctx, key) {
  const r = await aiJSON(dictPrompt(q, ctx), DICT_SCHEMA, true);
  const e = { key, ...r, at: Date.now(), upd: Date.now() }; scheduleSync();
  st.dict.set(key, e);
  const k2 = norm(r.mot);
  if (k2 && k2 !== key && !st.dict.has(k2)) st.dict.set(k2, { ...e, key: k2 });
  DB.put('dict', e).catch(() => {});
  return e;
}
async function lookup(q, ctx) {
  const key = norm(q) || q.toLowerCase().trim();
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
  return `<p class="lemma" lang="id">${esc(e.mot)} <button class="say" data-say-word="${esc(e.mot)}">▶ Écouter</button></p>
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
  const seen = new Set(), hist = [...st.dict.values()].filter(e => e.at).sort((a, b) => b.at - a.at).filter(e => { const k = norm(e.mot); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 60);
  $('#dictHist').innerHTML = hist.length ? hist.map(e => `<li><button data-k="${esc(e.key)}" lang="id">${esc(e.mot)}</button></li>`).join('') : '<li class="note">Les mots que tu consultes apparaîtront ici, et resteront disponibles hors ligne.</li>';
  $('#dictHist').querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
    const e = st.dict.get(b.dataset.k); if (e) { res.innerHTML = entryHTML(e); wireEntry(res, e); res.scrollIntoView({ block: 'start' }); }
  }));
  setTimeout(() => $('#dictQ').focus(), 50);
}

/* ================= Question au prof ================= */
const TUTOR_SCHEMA = { type: 'OBJECT', properties: { reponse: { type: 'STRING' },
  exemples: { type: 'ARRAY', items: { type: 'OBJECT', properties: { id: { type: 'STRING' }, fr: { type: 'STRING' } }, required: ['id', 'fr'] } } }, required: ['reponse', 'exemples'] };
const TUTOR_SYSTEM = `Tu es un professeur d’indonésien natif, patient et clair, qui répond aux questions d’un francophone de niveau intermédiaire (A2-B1) à propos d’un exercice ou d’une correction.
${REGISTER}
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
  if (currentTutor !== th || $('#sheet').hidden || $('#sheetTitle').textContent !== 'Question au prof') return;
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
    const r = await aiJSON(`Contexte :\n${th.ctx}\n\nÉchange jusqu’ici :\n${hist}\n\nRéponds à la dernière question de l’apprenant.`, TUTOR_SCHEMA, true, TUTOR_SYSTEM);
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
  st.dict.forEach(e => { if (e.at >= from && e.at < to && e.mot) add(e.mot, (e.traductions || []).slice(0, 2).join(', '), 'consulté', e.at); });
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
      <div class="row" style="margin-top:.8rem"><button class="btn primary" data-ps="ask">Poser une question au prof</button>
      <button class="btn danger" data-ps="del">Supprimer</button></div>`;
    body.querySelector('[data-ps="play"]').addEventListener('click', ev => speak(s.id, 'phrase', ev.currentTarget));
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
  if (!s || !confirm(`Supprimer « ${s.id} » et sa progression ?`)) return false;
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
      if (!confirm(`Retirer « ${x.id} » de tes mots et sa progression ?`)) return;
      removeSentence(sid, Date.now()); scheduleSync(); renderWords(); updateBadge(); closeSheet();
    });
  });
}
function openAddConsulted() {
  const items = [...st.dict.values()].filter(e => e.at && e.mot && !wordItem(e.mot)).sort((a, b) => b.at - a.at);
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

/* ================= Discuter (chat écrit) ================= */
const saveChat = () => DB.put('meta', { k: 'chat', v: chat }).catch(() => {});
function chatSystem(c) {
  return `Tu joues ${c.name}, ${c.g === 'f' ? 'une Indonésienne' : 'un Indonésien'} d’une trentaine d’années, ${c.g === 'f' ? 'amie' : 'ami'} de l’apprenant : un francophone de Belgique, de niveau intermédiaire (A2-B1), qui apprend l’indonésien. Vous discutez par écrit.
${REGISTER}
Ta réplique (reponse_id) : 1 à 3 phrases courtes, uniquement en indonésien, naturelles, chaleureuses et un peu taquines. Fais avancer la conversation et pose souvent une question. Reste dans le scénario. N’écris jamais de français, de traduction ni de correction dans ta réplique. Adapte ton vocabulaire au niveau de l’apprenant.
reponse_fr : traduction française fidèle de ta réplique.
correction, sur le dernier message de l’apprenant :
- statut : « parfait » s’il est correct et naturel ; « a_corriger » s’il contient des fautes (grammaire, vocabulaire, orthographe) ; « peu_naturel » s’il est correct mais qu’un Indonésien ne le dirait pas ainsi ; « francais » s’il est écrit, même en partie, en français.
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
      `<p lang="id">Ton message : ${esc(m.text)}</p>${c.corrige ? `<p lang="id">Corrigé : ${esc(c.corrige)}</p>` : ''}${c.naturel ? `<p lang="id">Plus naturel : ${esc(c.naturel)}</p>` : ''}`);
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
  updateOralBar();
}
// Barre fixe en bas de l’écran pendant une conversation orale
// Commandes « couper le micro » et « arrêter » sous la dernière phrase de la conversation
function updateOralBar() {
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
${REGISTER}
Règles pour l’oral :
- Parle uniquement en indonésien, avec un accent et une intonation naturels d’Indonésie, sur un ton chaleureux et un peu taquin.
- Répliques courtes : 1 ou 2 phrases, puis laisse-lui la parole. Pose souvent une question.
- Parle ${slow ? 'un peu lentement et très clairement' : 'à un rythme naturel, en articulant bien'}.
- Ne corrige pas ses fautes pendant la conversation : un bilan est fait après. Tu peux simplement reprendre la bonne formulation dans ta réponse, naturellement.
- S’il parle français ou semble bloqué, propose-lui une phrase indonésienne simple qu’il pourrait dire, puis continue.
Scénario : ${live.scenario}.`;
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
  updateOralBar();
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
  if (!$('#oralScenario').options.length) $('#oralScenario').innerHTML = SCENARIOS.map(t => `<option>${esc(t)}</option>`).join('');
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
  return { app: 'sedikit-sync', v: 1, at: Date.now(), daily: st.daily, tomb: st.tomb,
    sentences: [...st.sentences.values()], cards: [...st.cards.values()],
    dict: [...st.dict.values()].filter(e => e.key === norm(e.mot) || !st.dict.has(norm(e.mot))) };
}
function syncSig(d) {
  const part = (arr, k) => (arr || []).map(x => x[k] + ':' + ver(x)).sort().join(',');
  return [part(d.sentences, 'sid'), part(d.cards, 'cid'), part(d.dict, 'key'), Object.keys(d.tomb || {}).sort().map(k => k + ':' + d.tomb[k]).join(',')].join('|');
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
  el.textContent = t ? `Synchronisé ${new Date(t).toLocaleString('fr-BE', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}.` : 'En attente de la première synchronisation.';
  el.className = 'note';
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
  $('#mdMode').value = st.settings.mdMode || 'visible';
  $('#autoplay').checked = !!st.settings.autoplay;
  $('#autoBack').checked = !!st.settings.autoBack;
  $('#headphones').checked = !!st.settings.headphones;
  $('#ghToken').value = st.settings.ghToken; renderSyncStatus();
  $('#themeSel').value = st.settings.theme || 'light';
  $('#techHint').hidden = !!st.settings.apiKey;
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
  if (!confirm(`Remplacer les phrases et la progression de cet appareil par celles du fichier (${data.sentences.length} phrases) ?`)) return;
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
  updateOralBar();
  if (v === 'set') renderStats();
  if (v === 'phr') renderPhrases();
  if (v === 'rev' && !revealed) showNext();
  if (v === 'chat') { setChatMode(st.settings.chatMode || 'ecrit'); return; }
  window.scrollTo(0, 0);
}
function bindUI() {
  document.querySelectorAll('.tabgrid button').forEach(b => b.addEventListener('click', () => go(b.dataset.v)));
  on('#openSet', 'click', () => go('set'));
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
  });
  on('#sessionBar', 'click', e => { if (e.target.closest('[data-sess="stop"]')) stopSession(); });
  on('#openDict', 'click', openDict);
  on('#sheetClose', 'click', closeSheet);
  on('#sheetBack', 'click', sheetGoBack);
  on('#sheet', 'click', e => { if (e.target.id === 'sheet') closeSheet(); });

  $('#theme').innerHTML = THEMES.map(t => `<option>${esc(t)}</option>`).join('');
  on('#genBtn', 'click', e => {
    const theme = $('#theme').value;
    const known = [...st.sentences.values()].filter(x => x.kind !== 'mot').slice(-80).map(x => x.id).join(' | ');
    addJob('gen', `5 phrases : ${theme}`, `Génère 5 nouvelles phrases ${theme === 'Thème libre' ? 'sur des situations variées de la vie en Indonésie' : `sur le thème « ${theme} »`}.
Varie les structures : questions, négation (nggak, belum, jangan), aspect (udah, lagi, baru, mau), passif en di-, verbes en me-/ber-, suffixes -nya, -in ou -kan quand c’est naturel.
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
  $('#scenario').innerHTML = SCENARIOS.map(t => `<option>${esc(t)}</option>`).join('');
  on('#newChat', 'click', () => {
    if (chat && chat.msgs.length > 1 && !confirm('Commencer une nouvelle conversation ? L’actuelle sera effacée.')) return;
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

init().catch(e => { console.error(e); toast('Démarrage impossible : ' + (e && e.message), true); });
})();
