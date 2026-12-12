'use strict';
(() => {
const APP_VERSION = 'Version 25, 9 décembre 2026';
const APP_BUILD = '25';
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
// Version anglaise des 20 phrases de départ : [traduction, contexte, note, sens des mots-clés, nuances des alternatives]
const SEED_EN = {
  'Kamu udah makan belum?': ['Have you eaten yet?', 'Friendly greeting, very common', '“udah” is the spoken form of “sudah”. “…belum?” at the end means “or not yet?”.', ['already', 'not yet'], ['Shorter, very common between close friends', 'Standard form, a bit more polished']],
  'Aku nggak bisa datang besok, ada urusan kantor.': ['I can’t come tomorrow, I’ve got something to sort out at the office.', 'You apologise, a little sorry', '“ada urusan” (I have something to deal with) is the most common vague excuse.', ['not', 'something to sort out', 'office'], ['“dateng” and “kerjaan”: more colloquial', '“ikut” = to come along, to join']],
  'Tolong dibungkus ya, aku makan di rumah aja.': ['Wrap it up please, I’ll just eat at home.', 'At the warung, ordering to take away', '“dibungkus” is the passive of “bungkus” (to wrap): you ask for it to be wrapped. “aja” = just.', ['please (request)', 'wrapped, to take away', 'just, simply'], ['Very short, typical at a warung', 'Direct, speaking to the seller']],
  'Berapa lama dari sini ke bandara?': ['How long does it take from here to the airport?', 'You ask the driver', '“berapa lama” = how long; “berapa jauh” = how far.', ['long (time)', 'airport'], ['Reversed word order, just as natural', '“kira-kira” = roughly']],
  'Kalau hujan, kita naik taksi aja ya.': ['If it rains, we’ll just take a taxi, OK?', 'You’re planning an outing', '“naik” = to get on, to take (transport). “ya” at the end asks for agreement.', ['if', 'rain, to rain', 'to take (transport)'], ['Without “kita”, more elliptical', '“pesan” = to order, through an app']],
  'Aku lagi capek banget, kita ketemu besok aja, ya?': ['I’m really tired, shall we meet tomorrow instead?', 'Tired, but kind', '“lagi” + adjective or verb = right now. “banget” goes after the adjective.', ['right now', 'tired', 'to meet up'], ['With “nih” and “ketemunya”: very colloquial', 'As a suggestion']],
  'Kamu tinggal di mana sekarang?': ['Where do you live now?', 'You run into an acquaintance', 'The question word often stays at the end of the sentence, as in casual speech.', ['to live (somewhere)', 'now'], ['Reversed word order, just as common', 'Literally: where is your house now?']],
  'Harganya bisa kurang sedikit nggak?': ['Can you lower the price a little?', 'At the market, haggling with a smile', '“harganya” = its price (-nya = the, its). “bisa … nggak?” = is it possible to…?', ['price', 'less, to lower', 'a little'], ['Very short, typical at the market', '“boleh”: more polite']],
  'Aduh, dompetku ketinggalan di hotel!': ['Oh no, I left my wallet at the hotel!', 'Panicking', '“-ku” = my. “ketinggalan” (ke-…-an) describes something that happens unintentionally: left behind.', ['ouch, oh no', 'wallet', 'forgotten, left behind'], ['“dompet aku” instead of “dompetku”: very common in speech', '“waduh”: a variant of “aduh”']],
  'Makasih banyak ya, kamu baik banget.': ['Thanks a lot, you’re really kind.', 'Grateful, warm', '“makasih” is the spoken form of “terima kasih”.', ['thank you', 'kind, good'], ['Reversed word order, more expressive', 'More polished']],
  'Boleh minta nomor WA kamu?': ['Can I have your WhatsApp number?', 'You’ve just met someone', '“boleh minta” = may I have. “WA” is pronounced “weh-ah”.', ['may (permission)', 'to ask for'], ['With “-nya”: more indirect and polite', '“dong”: friendly, relaxed request']],
  'Aku baru sampai, kamu udah di dalam?': ['I’ve just arrived, are you already inside?', 'Meeting in front of a café', '“baru” + verb = to have just (done).', ['to have just', 'to arrive', 'inside'], ['You announce your arrival', '“nyampe” = spoken “sampai”; “masuk” = to go in']],
  'Jangan lupa bawa payung, katanya mau hujan.': ['Don’t forget your umbrella, apparently it’s going to rain.', 'Friendly advice', '“jangan” = don’t (prohibition). “katanya” = apparently. “mau” = going to (near future).', ['don’t (command)', 'to bring, to take along', 'apparently'], ['Direct advice, without a negative', '“kayaknya” = it looks like']],
  'Sambalnya pedas banget, tapi enak!': ['The sambal is super spicy, but it’s good!', 'At the table, surprised', '“-nya” on a noun = “the” (the one being talked about).', ['spicy', 'but', 'good, tasty'], ['“pedes”: spoken pronunciation, reversed order', 'More neutral']],
  'Kamu kerja di mana? Jauh nggak dari sini?': ['Where do you work? Is it far from here?', 'Relaxed conversation', '“… nggak?” at the end of a question = “or not?”.', ['to work', 'far'], ['Asking where the office is', 'With “-nya”: more indirect']],
  'Tunggu sebentar ya, aku cari parkir dulu.': ['Hang on a sec, I’ll find somewhere to park first.', 'On the phone, in the car', '“dulu” at the end of a sentence = first, before anything else.', ['to wait', 'a moment', 'to look for', 'first'], ['“bentar” = sebentar; “parkiran” = parking spot', 'Simpler: I’ll park first']],
  'Kemarin aku nonton film sama teman-teman.': ['Yesterday I watched a film with friends.', 'Telling someone about your day', 'No conjugation: “kemarin” gives the past. Doubling “teman-teman” marks the plural.', ['yesterday', 'to watch (film, match)', 'with'], ['“bareng” = together', '“temen”: spoken pronunciation of “teman”']],
  'Gimana kalau kita makan di luar malam ini?': ['How about we eat out tonight?', 'Suggesting an outing', '“gimana kalau…” = how about…? It’s the natural way to make a suggestion.', ['how', 'outside', 'evening, night'], ['“yuk” = come on, let’s go', 'Relaxed suggestion']],
  'Aku belum ngerti, bisa diulang pelan-pelan?': ['I don’t get it yet, can you say it again slowly?', 'Polite, a little embarrassed', '“ngerti” = mengerti (to understand). “diulang” = to be repeated (passive of ulang).', ['to understand', 'repeated', 'slowly'], ['With an apology, active form “ulangi”', '“kurang ngerti” = didn’t quite understand']],
  'Udah lama nggak ketemu, apa kabar?': ['Long time no see, how are you?', 'Reunion, happy', '“udah lama nggak…” = it’s been a long time since… not…', ['a long time', 'news'], ['Very common, more upbeat', 'With “banget” and “ya”: warmer']]
};
// Les phrases de départ s’affichent dans la langue de l’interface
function applySeedLang() {
  const fr = new Map(SEED.map(x => [x.id, x]));
  const changed = [];
  st.sentences.forEach(s => {
    if (s.source !== 'base' || !fr.has(s.id)) return;
    const F = fr.get(s.id), E = SEED_EN[s.id];
    const v = LANG === 'en' && E ? { fr: E[0], contexte: E[1], note: E[2], mots: F.mots.map((m, i) => ({ w: m.w, fr: E[3][i] || m.fr })), nu: E[4] }
      : { fr: F.fr, contexte: F.contexte, note: F.note, mots: F.mots, nu: (SEED_ALTS[s.id] || []).map(a => a[1]) };
    if (s.fr === v.fr) return;
    s.fr = v.fr; s.contexte = v.contexte; s.note = v.note; s.mots = v.mots;
    if (Array.isArray(s.alternatives)) s.alternatives = s.alternatives.map((a, i) => ({ ...a, nuance: v.nu[i] || a.nuance }));
    changed.push(s);
  });
  if (changed.length) DB.putMany('sentences', changed).catch(() => {});
}


/* ================= Interface en anglais ================= */
// Les textes français de l’interface sont traduits à l’affichage ; l’indonésien (lang="id") n’est jamais touché
const I18N_EN = {
"Dictionnaire": "Dictionary",
"Réglages": "Settings",
"Navigation": "Navigation",
"Réviser": "Review",
"Discuter": "Chat",
"Phrases": "Sentences",
"Révisions": "Reviews",
"Que réviser ?": "What to review?",
"Mots du jour": "Today’s words",
"Raccourcis clavier : Espace pour voir la réponse, 1 à 4 pour noter.": "Keyboard shortcuts: Space to show the answer, 1 to 4 to rate.",
"Mes phrases": "My sentences",
"Ajouter des phrases": "Add sentences",
"Thème": "Topic",
"Générer 5 phrases": "Generate 5 sentences",
"À partir de ta phrase, en français ou en indonésien": "From your own sentence, in English or Indonesian",
"Ex. : Je cherche une pharmacie ouverte": "E.g. I’m looking for an open pharmacy",
"Préparer la carte": "Prepare the card",
"Phrases ou mots": "Sentences or words",
"Mots": "Words",
"Rechercher une phrase": "Search for a sentence",
"Rechercher un mot, en indonésien ou en français": "Search for a word, in Indonesian or English",
"Mes mots": "My words",
"Ajoute un mot depuis le dictionnaire avec « Apprendre ce mot », ou reprends ceux que tu as déjà consultés.": "Add a word from the dictionary with “Learn this word”, or pick up the ones you’ve already looked up.",
"Ajouter des mots déjà consultés": "Add words I’ve looked up",
"Rechercher un mot": "Search for a word",
"Mode de conversation": "Conversation mode",
"Écrit": "Written",
"Oral": "Spoken",
"Situation": "Situation",
"Nouvelle conversation": "New conversation",
"Ton message": "Your message",
"Réponds en indonésien (ou en français si tu bloques)": "Reply in Indonesian (or in English if you get stuck)",
"Envoyer": "Send",
"Commencer la conversation orale": "Start the spoken conversation",
"Commencer": "Start",
"Touche le micro pour commencer.": "Tap the microphone to start.",
"Sans écouteurs, ton micro se met en pause pendant que ton ami parle. Avec des écouteurs, coche l’option dans les réglages pour pouvoir lui couper la parole.": "Without headphones, your microphone pauses while your friend is talking. With headphones, tick the option in the settings so you can interrupt.",
"Couper mon micro": "Mute my microphone",
"Arrêter la conversation": "Stop the conversation",
"Partie des réglages": "Settings section",
"Utilisation": "General",
"Technique": "Technical",
"Pour commencer, indique ta clé API Gemini dans la partie « Technique ».": "To get started, enter your Gemini API key in the “Technical” section.",
"Voix": "Voices",
"Vitesse": "Speed",
"Normale": "Normal",
"Ralentie (0,85×)": "Slower (0.85×)",
"Lire automatiquement les réponses dans « Discuter »": "Read replies aloud automatically in “Chat”",
"J’utilise des écouteurs pendant la conversation orale (je peux couper la parole)": "I use headphones during spoken conversations (I can interrupt)",
"Lire automatiquement la phrase au verso des cartes (consomme plus de quota)": "Read the sentence aloud automatically on the back of cards (uses more quota)",
"Voix de secours": "Backup voice",
"Utilisée quand aucune voix naturelle n’est disponible. Le choix et la vitesse ci-dessous ne concernent que cette voix.": "Used when no natural voice is available. The choice and speed below only apply to this voice.",
"Voix du navigateur": "Browser voice",
"Tester": "Test",
"Vitesse de la voix de secours :": "Backup voice speed:",
"Phrases à découvrir par jour (maximum)": "New sentences per day (maximum)",
"Mots à découvrir par jour (maximum)": "New words per day (maximum)",
"Tableau « Mots du jour » : traductions": "“Today’s words” table: translations",
"Affichées à côté de chaque mot": "Shown next to each word",
"Cachées (je touche l’œil pour les voir)": "Hidden (I tap the eye to see them)",
"Les phrases et les mots que tu ajoutes attendent dans une file. Chaque jour, au maximum ce nombre entre dans tes révisions : rien n’est créé automatiquement. Le choix des types de cartes (sens de traduction, écoute, mots) se fait en haut de l’onglet Réviser.": "The sentences and words you add wait in a queue. Each day, at most this number enters your reviews: nothing is created automatically. The choice of card types (translation direction, listening, words) is made at the top of the Review tab.",
"Apparence": "Appearance",
"Couleur dominante (l’accent curcuma reste le même)": "Main colour (the turmeric accent stays the same)",
"Couleur dominante": "Main colour",
"Thème clair ou sombre": "Light or dark theme",
"Clair": "Light",
"Suivre l’appareil (sombre le soir si ton appareil l’est)": "Follow the device (dark in the evening if your device is)",
"Sauvegarde": "Backup",
"Tes phrases et ta progression restent sur cet appareil. Exporte-les régulièrement, et importe le fichier sur un autre appareil pour y reprendre où tu en étais. La clé API n’est pas incluse dans le fichier.": "Your sentences and progress stay on this device. Export them regularly, and import the file on another device to pick up where you left off. The API key is not included in the file.",
"Exporter": "Export",
"Importer": "Import",
"Connexion à Gemini": "Gemini connection",
"Clé API": "API key",
"Vérifier": "Check",
"La clé reste sur cet appareil et n’est envoyée qu’à Google.": "The key stays on this device and is only sent to Google.",
"Comment obtenir une clé gratuite ?": "How do I get a free key?",
"Modèle pour le texte": "Model for text",
"Modèle rapide (dictionnaire, vérifications, prof)": "Fast model (dictionary, checks, teacher)",
"Mesurer la vitesse des modèles": "Measure model speed",
"Modèle pour la conversation orale": "Model for spoken conversation",
"Modèle pour la voix": "Model for voices",
"Voix naturelles : Google Cloud (facultatif)": "Natural voices: Google Cloud (optional)",
"Les mêmes voix que Gemini, avec un quota gratuit d’un million de caractères par mois au lieu d’une dizaine de phrases par jour. Utilisées en priorité si une clé est indiquée.": "The same voices as Gemini, with a free quota of one million characters a month instead of about ten sentences a day. Used first if a key is entered.",
"Clé API Google Cloud": "Google Cloud API key",
"Synchronisation entre appareils": "Sync between devices",
"Tes phrases et ta progression sont gardées dans un Gist privé de ton compte GitHub, et fusionnées automatiquement entre ton ordinateur et ton téléphone. Indique le même jeton sur chaque appareil.": "Your sentences and progress are kept in a private Gist on your GitHub account, and merged automatically between your computer and your phone. Enter the same token on each device.",
"Jeton GitHub (droit « gist » uniquement)": "GitHub token (“gist” permission only)",
"Activer et synchroniser": "Enable and sync",
"Désactiver": "Disable",
"Maintenance": "Maintenance",
"Les sons déjà générés sont gardés sur l’appareil pour être rejoués sans délai ni quota. Tu peux les effacer si tu manques de place.": "Sounds already generated are kept on the device so they replay instantly without using quota. You can delete them if you’re short of space.",
"Vider le cache audio": "Clear the audio cache",
"Retour": "Back",
"Fermer": "Close",
"Langue": "Language",
"Langue de l’interface": "Interface language",
"féminine": "female",
"masculine": "male",
"Alterner": "Alternate",
"une des quatre voix selon la phrase": "one of the four voices, depending on the sentence",
"Vie quotidienne": "Daily life",
"Au warung et au restaurant": "At the warung and restaurant",
"Transports (ojek, Grab, train)": "Transport (ojek, Grab, train)",
"Entre amis": "Among friends",
"Au travail, entre collègues": "At work, with colleagues",
"Voyage et hôtel": "Travel and hotels",
"Famille et voisins": "Family and neighbours",
"Courses et marché": "Shopping and markets",
"Santé et pharmacie": "Health and pharmacy",
"Sentiments et réactions": "Feelings and reactions",
"Météo et nature": "Weather and nature",
"Thème libre": "Any topic",
"Conversation libre": "Free conversation",
"Au warung, je commande": "At the warung, ordering",
"Retrouvailles avec un ami": "Meeting up with a friend",
"En ojek ou en Grab": "On an ojek or in a Grab",
"Préparer un week-end ensemble": "Planning a weekend together",
"Au bureau, pause café": "At the office, coffee break",
"Au marché, je négocie": "At the market, haggling",
"Chez les voisins": "At the neighbours’",
"Je cherche mon chemin": "Asking for directions",
"Raconter sa journée": "Talking about your day",
"Parler de la Belgique": "Talking about Belgium",
"Bleu": "Blue",
"Net et lisible": "Crisp and readable",
"Bleu-vert lagon": "Lagoon blue-green",
"Vert feuille": "Leaf green",
"Indigo profond": "Deep indigo",
"Rose hibiscus": "Hibiscus pink",
"Mise à jour incomplète : vérifie que index.html, app.js et sw.js ont bien été remplacés sur GitHub, puis recharge la page.": "Incomplete update: check that index.html, app.js and sw.js were all replaced on GitHub, then reload the page.",
"Le stockage est indisponible dans ce navigateur : tes données seront perdues à la fermeture.": "Storage is unavailable in this browser: your data will be lost when you close it.",
"Impossible d’enregistrer sur cet appareil.": "Unable to save on this device.",
"Impossible d’enregistrer ta progression sur cet appareil.": "Unable to save your progress on this device.",
"Contenu": "Content",
"Sens": "Direction",
"Écoute des phrases, sans le texte": "Listening to sentences, without the text",
"Non": "No",
"Avec": "With",
"Seulement": "Only",
"Les deux": "Both",
"Phrases et mots": "Sentences and words",
"dans les deux sens": "both directions",
"avec écoute": "with listening",
"écoute seulement": "listening only",
"FR → ID": "EN → ID",
"ID → FR": "ID → EN",
"Phrases FR → ID": "Sentences EN → ID",
"Phrases ID → FR": "Sentences ID → EN",
"Écoute": "Listening",
"Mots ID → FR": "Words ID → EN",
"Mots FR → ID": "Words EN → ID",
"à revoir": "to review",
"nouvelles": "new",
"Révision en avance": "Reviewing ahead",
"Entraînement libre : ta progression n’est pas modifiée": "Free practice: your progress is not affected",
"Arrêter": "Stop",
"Terminé pour aujourd’hui": "Done for today",
"Aucune carte en attente.": "No cards waiting.",
"Tu veux continuer ?": "Want to keep going?",
"10 nouvelles cartes de plus": "10 more new cards",
"Réviser en avance": "Review ahead",
"Entraînement libre": "Free practice",
"Le résumé des mots vus aujourd’hui": "A summary of the words you saw today",
"Ajouter des phrases ou des mots": "Add sentences or words",
"Réviser en avance fonctionne, mais une carte revue trop tôt s’ancre un peu moins : les intervalles suivants grandiront moins vite.": "Reviewing ahead works, but a card reviewed too early sticks a little less: the next intervals will grow more slowly.",
"Ta réponse": "Your answer",
"Ta réponse, écrite ou dictée (facultatif)": "Your answer, typed or spoken (optional)",
"Dicter ma réponse": "Dictate my answer",
"Arrêter la dictée": "Stop dictation",
"Je t’écoute… parle en indonésien": "I’m listening… speak Indonesian",
"Transcription en cours…": "Transcribing…",
"Dis-le en indonésien": "Say it in Indonesian",
"Traduis en français": "Translate into English",
"▶ Écouter": "▶ Listen",
"Écouter la phrase": "Listen to the sentence",
"Écoute et comprends": "Listen and understand",
"Que veut dire ce mot ?": "What does this word mean?",
"Comment dit-on en indonésien ?": "How do you say this in Indonesian?",
"Voir la réponse": "Show the answer",
"Carte suivante": "Next card",
"À revoir": "Again",
"Difficile": "Hard",
"Bien": "Good",
"Facile": "Easy",
"1 jour": "1 day",
"1 mois": "1 month",
"✓ Exact": "✓ Correct",
"Racine :": "Root:",
"▶ Écouter l’exemple": "▶ Listen to the example",
"Recherche d’autres façons de le dire…": "Looking for other ways to say it…",
"Autres façons de le dire": "Other ways to say it",
"Écouter": "Listen",
"Poser une question au prof": "Ask the teacher",
"✓ Ta réponse correspond à une formulation courante.": "✓ Your answer matches a common way of saying it.",
"Vérification de ta réponse…": "Checking your answer…",
"Je n’ai rien entendu. Réessaie en parlant un peu plus près du micro.": "I didn’t hear anything. Try again a little closer to the microphone.",
"Ce navigateur ne donne pas accès au micro.": "This browser doesn’t give access to the microphone.",
"Je n’ai rien entendu. Touche le micro, parle, puis touche-le à nouveau.": "I didn’t hear anything. Tap the microphone, speak, then tap it again.",
"Gemini n’a rien transcrit. Réessaie.": "Gemini didn’t transcribe anything. Try again.",
"Sur Mac : Réglages Système, puis Confidentialité et sécurité, puis Micro, et coche Google Chrome. Quitte ensuite complètement Chrome et rouvre-le.": "On a Mac: System Settings, then Privacy & Security, then Microphone, and tick Google Chrome. Then quit Chrome completely and reopen it.",
"Sur Windows : Paramètres, puis Confidentialité et sécurité, puis Microphone. Active « Accès au microphone » et « Autoriser les applications de bureau à accéder au microphone ». Redémarre ensuite Chrome.": "On Windows: Settings, then Privacy & security, then Microphone. Turn on “Microphone access” and “Let desktop apps access your microphone”. Then restart Chrome.",
"Vérifie dans les réglages de l’appareil que Chrome a le droit d’utiliser le micro, puis redémarre Chrome.": "Check in your device settings that Chrome is allowed to use the microphone, then restart Chrome.",
"Le micro est autorisé, mais le traitement du son n’a pas pu démarrer dans ce navigateur. Recharge la page et réessaie.": "The microphone is allowed, but audio processing couldn’t start in this browser. Reload the page and try again.",
"Aucun micro n’a été trouvé. Branche ou active un micro, puis réessaie.": "No microphone was found. Plug in or turn on a microphone, then try again.",
"Le micro est déjà utilisé par une autre application (Teams, Zoom, WhatsApp…) ou ne répond pas. Ferme-la, puis réessaie.": "The microphone is already in use by another app (Teams, Zoom, WhatsApp…) or isn’t responding. Close it, then try again.",
"Le micro n’est accessible que depuis l’adresse https de l’app.": "The microphone is only available from the app’s https address.",
"Le micro n’a pas pu démarrer.": "The microphone couldn’t start.",
"Quota gratuit de Gemini atteint pour l’instant. Réessaie dans une minute ou demain.": "Gemini’s free quota is used up for now. Try again in a minute or tomorrow.",
"Modèle introuvable pour ta clé. Touche « Vérifier » dans les réglages.": "Model not found for your key. Tap “Check” in the settings.",
"Requête refusée par Google : vérifie ta clé API.": "Request refused by Google: check your API key.",
"Ajoute ta clé API Gemini dans les réglages.": "Add your Gemini API key in the settings.",
"Gemini ne répond pas (délai dépassé). Réessaie, ou choisis un autre modèle dans les réglages.": "Gemini isn’t responding (timed out). Try again, or choose another model in the settings.",
"Pas de connexion à Google. Vérifie ta connexion internet.": "No connection to Google. Check your internet connection.",
"Aucune demande à Gemini depuis 9 h.": "No Gemini requests since 9 am.",
"La réponse de Gemini était incomplète. Réessaie.": "Gemini’s answer was incomplete. Try again.",
"Quota gratuit du jour atteint pour tous tes modèles Gemini. Tout refonctionnera demain à 9 h. Ce que tu as fait est conservé : tu pourras relancer la demande.": "Today’s free quota is used up for all your Gemini models. Everything will work again tomorrow at 9 am (Belgian time). Your work is saved: you can try again then.",
"Gemini est très sollicité en ce moment. Réessaie dans une minute.": "Gemini is very busy right now. Try again in a minute.",
"Gemini n’a pas renvoyé d’audio. Essaie un autre modèle de voix dans les réglages.": "Gemini didn’t return any audio. Try another voice model in the settings.",
"Gemini n’a pas renvoyé d’audio.": "Gemini didn’t return any audio.",
"Google Cloud n’a pas renvoyé d’audio.": "Google Cloud didn’t return any audio.",
"Touche à nouveau ▶ pour lancer le son.": "Tap ▶ again to play the sound.",
"Aucune voix indonésienne disponible sur cet appareil.": "No Indonesian voice available on this device.",
"Apprendre ce mot": "Learn this word",
"Dans tes mots ✓": "In your words ✓",
"Ajouter l’exemple à mes révisions": "Add the example to my reviews",
"Ajouté à tes révisions ✓": "Added to your reviews ✓",
"Déjà dans tes révisions": "Already in your reviews",
"Gemini est un peu lent, encore un instant…": "Gemini is a bit slow, just a moment…",
"Réessayer": "Try again",
"Mot à chercher": "Word to look up",
"Mot indonésien ou français": "Indonesian or English word",
"Chercher": "Search",
"Mots consultés": "Words looked up",
"Les mots que tu consultes apparaîtront ici, et resteront disponibles hors ligne.": "The words you look up will appear here, and stay available offline.",
"Mot": "Word",
"Phrase": "Sentence",
"Question au prof": "Ask the teacher",
"Pourquoi ?": "Why?",
"Donne-moi d’autres exemples": "Give me more examples",
"Ma réponse est-elle vraiment fausse ?": "Is my answer really wrong?",
"Prof": "Teacher",
"Ajouté ✓": "Added ✓",
"+ Révisions": "+ Reviews",
"Le prof réfléchit…": "The teacher is thinking…",
"Ta question": "Your question",
"Pose ta question, en français ou en indonésien": "Ask your question, in English or Indonesian",
"Explique-moi le vocabulaire": "Explain the vocabulary",
"Décompose la phrase mot à mot": "Break the sentence down word by word",
"Comment l’utiliser ?": "How do I use it?",
"Quels mots de la même famille ?": "Which words are in the same family?",
"Période": "Period",
"Aujourd’hui": "Today",
"Hier": "Yesterday",
"7 jours": "7 days",
"Quels mots": "Which words",
"Tous les mots vus": "All words seen",
"Mes mots à réviser": "My words to review",
"1 mot": "1 word",
"Tout masquer": "Hide all",
"Tout afficher": "Show all",
"Indonésien": "Indonesian",
"Français": "English",
"consulté": "looked up",
"ajouté aux révisions": "added to reviews",
"révisé": "reviewed",
"dans une phrase": "in a sentence",
"Masquer": "Hide",
"Aucun de tes mots à réviser pour cette période. Ajoute des mots depuis le dictionnaire avec « Apprendre ce mot ».": "None of your words to review for this period. Add words from the dictionary with “Learn this word”.",
"Aucun mot pour cette période. Les mots apparaissent ici quand tu les consultes dans le dictionnaire, quand tu révises tes mots, ou quand tu révises une phrase qui a des mots-clés.": "No words for this period. Words appear here when you look them up in the dictionary, review your words, or review a sentence with keywords.",
"Nouvelle": "New",
"Nouveau": "New",
"Nouvelle.": "New.",
"Nouveau.": "New.",
"À revoir aujourd’hui": "Due today",
"À revoir aujourd’hui.": "Due today.",
"Prochaine révision demain": "Next review tomorrow",
"Prochaine révision demain.": "Next review tomorrow.",
"Demain": "Tomorrow",
"Aucun mot ne correspond.": "No matching word.",
"Aucun mot pour l’instant. Dans le dictionnaire, touche « Apprendre ce mot », ou ajoute ci-dessus des mots que tu as déjà consultés.": "No words yet. In the dictionary, tap “Learn this word”, or add words you’ve already looked up above.",
"Retirer de mes mots": "Remove from my words",
"Coche les mots que tu veux apprendre.": "Tick the words you want to learn.",
"Ajouter à mes mots": "Add to my words",
"Tous les mots que tu as consultés sont déjà dans ta liste.": "All the words you looked up are already in your list.",
"Commencer une nouvelle conversation ? L’actuelle sera effacée.": "Start a new conversation? The current one will be erased.",
"Aucune phrase ne correspond.": "No matching sentence.",
"Supprimer": "Delete",
"Gemini n’a proposé aucune phrase. Réessaie.": "Gemini didn’t suggest any sentences. Try again.",
"Cette phrase était déjà dans tes révisions.": "This sentence was already in your reviews.",
"Gemini prépare…": "Gemini is preparing…",
"En attente…": "Waiting…",
"Tu peux continuer ailleurs ou fermer l’app : la demande reprendra à la prochaine ouverture.": "You can carry on elsewhere or close the app: the request will resume next time you open it.",
"Ajouter la sélection": "Add the selection",
"Ignorer": "Ignore",
"Demande envoyée. Tu peux continuer pendant que Gemini prépare les phrases.": "Request sent. You can carry on while Gemini prepares the sentences.",
"Écris d’abord une phrase.": "Write a sentence first.",
"Demande envoyée. La carte sera ajoutée à tes révisions dès qu’elle sera prête.": "Request sent. The card will be added to your reviews as soon as it’s ready.",
"À corriger": "Needs correcting",
"Correct, mais peu naturel": "Correct, but not very natural",
"En indonésien, ça donne": "In Indonesian, that’s",
"Remarque": "Note",
"Autre façon de le dire": "Another way to say it",
"Plus naturel": "More natural",
"✓ Parfait": "✓ Perfect",
"Poser une question": "Ask a question",
"Discuter en indonésien": "Chat in Indonesian",
"Choisis une situation puis touche « Nouvelle conversation ». Ton ami ou ton amie te répond, corrige tes messages et te montre comment le dire plus naturellement.": "Choose a situation, then tap “New conversation”. Your friend replies, corrects your messages and shows you how to say things more naturally.",
"Si tu bloques, écris en français : tu recevras la version indonésienne.": "If you get stuck, write in English: you’ll get the Indonesian version.",
"Masquer la traduction": "Hide translation",
"Traduction": "Translation",
"Ajouté à tes révisions.": "Added to your reviews.",
"Cette phrase est déjà dans tes révisions.": "This sentence is already in your reviews.",
"La session arrive à sa limite de durée et va bientôt se terminer.": "The session is reaching its time limit and will end soon.",
"Ce navigateur ne donne pas accès au micro. Ouvre l’app depuis son adresse https.": "This browser doesn’t give access to the microphone. Open the app from its https address.",
"Quota gratuit de la conversation orale atteint pour l’instant. Réessaie plus tard.": "The free quota for spoken conversation is used up for now. Try again later.",
"Ce modèle ne permet pas la conversation orale. Touche « Vérifier » dans les réglages pour détecter les modèles.": "This model doesn’t support spoken conversation. Tap “Check” in the settings to detect the models.",
"La conversation s’est interrompue.": "The conversation was interrupted.",
"Ton ami": "Your friend",
"Ton micro est coupé.": "Your microphone is muted.",
"Je t’écoute… parle quand tu veux.": "I’m listening… speak whenever you like.",
"Fin de la conversation…": "Ending the conversation…",
"Terminer la conversation": "End the conversation",
"Terminer": "End",
"Réactiver mon micro": "Unmute my microphone",
"▶ Réécouter": "▶ Replay",
"Bilan de la conversation": "Conversation review",
"Tu as dit": "You said",
"Corrigé": "Corrected",
"Voir les corrections de ce que j’ai dit": "See corrections of what I said",
"Analyse de ce que tu as dit…": "Analysing what you said…",
"Jeton GitHub refusé : vérifie-le ou crée-en un nouveau.": "GitHub token refused: check it or create a new one.",
"Le jeton GitHub n’a pas le droit d’accéder aux Gists (coche « gist » en le créant).": "The GitHub token isn’t allowed to access Gists (tick “gist” when creating it).",
"Synchronisation…": "Syncing…",
"Pas de connexion : la synchronisation reprendra plus tard.": "No connection: syncing will resume later.",
"Synchronisation désactivée.": "Sync disabled.",
"En attente de la première synchronisation.": "Waiting for the first sync.",
"Colle d’abord ton jeton GitHub.": "Paste your GitHub token first.",
"Touche « Vérifier » pour détecter": "Tap “Check” to detect",
"Touche d’abord « Vérifier » pour détecter les modèles.": "Tap “Check” first to detect the models.",
"Aucune voix indonésienne sur cet appareil": "No Indonesian voice on this device",
"Une seule voix indonésienne sur cet appareil. D’autres peuvent s’installer dans les réglages de synthèse vocale du téléphone ou de l’ordinateur.": "Only one Indonesian voice on this device. Others can be installed in the text-to-speech settings of your phone or computer.",
"normale": "normal",
"Sauvegarde exportée.": "Backup exported.",
"Ce fichier n’est pas une sauvegarde lisible.": "This file isn’t a readable backup.",
"Ce fichier n’est pas une sauvegarde de Sedikit-sedikit.": "This file isn’t a Sedikit-sedikit backup.",
"Sauvegarde importée.": "Backup imported.",
"Vérification…": "Checking…",
"Colle d’abord la clé Google Cloud.": "Paste the Google Cloud key first.",
"Test en cours…": "Testing…",
"Clé valide : les voix Google Cloud seront utilisées en priorité.": "Valid key: Google Cloud voices will be used first.",
"Aucune voix indonésienne n’est installée sur cet appareil.": "No Indonesian voice is installed on this device.",
"Cache audio vidé.": "Audio cache cleared.",
"Niveau": "Level",
"Registre": "Register",
"Longueur des phrases": "Sentence length",
"Vocabulaire": "Vocabulary",
"Exigence des corrections": "Strictness of corrections",
"Grammaire": "Grammar",
"Longueur des répliques en conversation": "Length of replies in conversations",
"A2 · faux débutant": "A2 · false beginner",
"B1 · intermédiaire": "B1 · intermediate",
"B2 · avancé": "B2 · advanced",
"Soigné": "Polished",
"Courant": "Everyday",
"Familier": "Casual",
"Courtes": "Short",
"Moyennes": "Medium",
"Longues": "Long",
"Très courant": "Very common",
"Riche": "Rich",
"Indulgente": "Lenient",
"Stricte": "Strict",
"Simple": "Simple",
"Intermédiaire": "Intermediate",
"Avancée": "Advanced",
"Normales": "Normal",
"Libres": "Free",
"Plus de réglages": "More settings",
"Ces réglages s’appliquent au contenu créé ensuite : nouvelles phrases, dictionnaire, chat, prof et vérifications. Choisir un niveau règle aussi la longueur, le vocabulaire, la grammaire, l’exigence et les répliques ; le registre reste à part.": "These settings apply to content created from now on: new sentences, dictionary, chat, teacher and checks. Choosing a level also sets length, vocabulary, grammar, strictness and replies; the register stays separate.",
"Bienvenue": "Welcome",
"Sedikit-sedikit t’aide à apprendre l’indonésien de tous les jours : révisions espacées, dictionnaire, conversations écrites et orales.": "Sedikit-sedikit helps you learn everyday Indonesian: spaced reviews, a dictionary, and written and spoken conversations.",
"Obtenir ta clé Gemini (gratuite, environ 3 minutes)": "Get your Gemini key (free, about 3 minutes)",
"Ouvre": "Open",
"et connecte-toi avec ton compte Google.": "and sign in with your Google account.",
"Touche « Create API key » (« Créer une clé API »), puis choisis un projet ou laisse Google en créer un.": "Tap “Create API key”, then choose a project or let Google create one.",
"Copie la clé : elle commence par « AIza ».": "Copy the key: it starts with “AIza”.",
"Colle-la ci-dessous, puis touche « Vérifier ».": "Paste it below, then tap “Check”.",
"La clé reste sur cet appareil et n’est envoyée qu’à Google. Le niveau gratuit suffit pour un usage personnel ; Google peut toutefois utiliser ces échanges pour améliorer ses produits.": "The key stays on this device and is only sent to Google. The free tier is enough for personal use; Google may however use these exchanges to improve its products.",
"Plus tard": "Later",
"Colle d’abord ta clé API.": "Paste your API key first.",
"Clé valide. Tout est prêt !": "Valid key. You’re all set!",
"Phrases à trous": "Gap-fill sentences",
"avec trous": "with gaps",
"Complète la phrase": "Fill in the gap",
"mot manquant": "missing word",
"Indice": "Hint",
". Ta réponse :": ". Your answer:",
"Prononcer": "Pronounce",
"Progression": "Progress",
"Ma progression": "My progress",
"Série de jours, réussite, mémoire": "Streak, success rate, memory",
"jours de suite": "days in a row",
"jour de suite": "day in a row",
"cartes aujourd’hui": "cards today",
"réussite sur 7 jours": "success over 7 days",
"minutes aujourd’hui": "minutes today",
"Objectif du jour atteint ✓": "Daily goal reached ✓",
"14 derniers jours": "Last 14 days",
"Nouvelles cartes": "New cards",
"12 dernières semaines": "Last 12 weeks",
"Mémoire": "Memory",
"Ancrées : la prochaine révision est dans 3 semaines ou plus.": "Anchored: the next review is 3 weeks away or more.",
"7 prochains jours": "Next 7 days",
"Cartes prévues chaque jour, selon tes choix actuels dans « Que réviser ? ».": "Cards due each day, based on your current choices in “What to review?”.",
"Objectif quotidien (cartes)": "Daily goal (cards)",
"Prononciation": "Pronunciation",
"Dis à voix haute": "Say it out loud",
"▶ Écouter le modèle": "▶ Listen to the model",
"▶ Mon enregistrement": "▶ My recording",
"Arrêter l’enregistrement": "Stop recording",
"M’enregistrer": "Record myself",
"Analyse de ta prononciation…": "Analysing your pronunciation…",
"Je t’écoute… touche à nouveau pour terminer.": "I’m listening… tap again to finish.",
"Touche le micro pour réessayer.": "Tap the microphone to try again.",
"Écoute le modèle, puis touche le micro et dis la phrase.": "Listen to the model, then tap the microphone and say the sentence.",
"Excellent": "Excellent",
"Très bien": "Very good",
"Bien, quelques détails à soigner": "Good, a few details to polish",
"À travailler": "Needs work",
"Difficile à comprendre": "Hard to understand",
"J’ai entendu :": "I heard:",
"bien": "good",
"approximatif": "approximate",
"à travailler": "needs work",
"C’est une indication de l’IA pour progresser, pas une note de phonéticien.": "This is an AI indication to help you progress, not a phonetician’s grade.",
"Écoute – phrase masquée": "Listening – hidden sentence",
"Oui": "Yes",
"Exercices": "Exercises",
"Une série de 10 phrases : trouve le mot qui manque. Sans effet sur tes révisions, sauf si tu choisis d’y ajouter une phrase ou un mot.": "A series of 10 sentences: find the missing word. No effect on your reviews, unless you choose to add a sentence or a word to them.",
"Source": "Source",
"Nouvelles phrases": "New sentences",
"Réponse": "Answer",
"Écrire ou dicter": "Type or dictate",
"4 choix": "4 choices",
"Il te faut au moins 4 phrases dans ta liste. Choisis « Nouvelles phrases » ou ajoute des phrases.": "You need at least 4 sentences in your list. Choose “New sentences” or add some sentences.",
"Commencer une série": "Start a series",
"Gemini prépare 10 phrases…": "Gemini is preparing 10 sentences…",
"Annuler": "Cancel",
"Série terminée": "Series complete",
"Nouvelle série": "New series",
"Changer les réglages": "Change the settings",
"Gemini n’a pas proposé assez de phrases. Réessaie.": "Gemini didn’t suggest enough sentences. Try again.",
"Le mot manquant": "The missing word",
"Pourquoi ce mot ?": "Why this word?",
"Ma réponse était-elle possible ?": "Could my answer work too?",
"+ Phrase aux révisions": "+ Sentence to reviews",
"+ Mot à mes mots": "+ Word to my words",
"Phrase suivante": "Next sentence",
"Voir le résultat": "See the result",
"Touche un mot pour voir sa traduction.": "Tap a word to see its translation.",
"Ajouté à tes mots.": "Added to your words."
};


const I18N_RX = [
  [/^Phrase (\d+) \/ (\d+)$/, 'Sentence $1 / $2'],
  [/^✗ C’était « (.+?) »(?: \(ta réponse : (.+)\))?$/, (m, a, b) => `✗ It was “${a}”` + (b ? ` (your answer: ${b})` : '')],
  [/^Objectif du jour : (\d+) \/ (\d+) cartes$/, 'Daily goal: $1 / $2 cards'],
  [/^Nouvelles (\d+)$/, 'New $1'], [/^En apprentissage (\d+)$/, 'Learning $1'], [/^Jeunes (\d+)$/, 'Young $1'], [/^Ancrées (\d+)$/, 'Anchored $1'],
  [/^Version (\d+), (\d+) décembre (\d+)$/, 'Version $1, $2 December $3'],
  [/^Prochaine révision prévue : (.+)\.$/, 'Next review: $1.'],
  [/^(\d+) cartes pas encore vues$/, '$1 cards not seen yet'],
  [/^1 carte pas encore vue$/, '1 card not seen yet'],
  [/^1 carte prévue dans les (\d+) prochains jours$/, '1 card due in the next $1 days'],
  [/^(\d+) cartes prévues dans les (\d+) prochains jours$/, '$1 cards due in the next $2 days'],
  [/^1 carte déjà vue, sans effet sur ta progression$/, '1 card already seen, no effect on your progress'],
  [/^(\d+) cartes déjà vues, sans effet sur ta progression$/, '$1 cards already seen, no effect on your progress'],
  [/^(\d+) jours$/, '$1 days'], [/^(\d+) mois$/, '$1 months'], [/^([\d,]+) an$/, (m, a) => a.replace(',', '.') + ' yr'],
  [/^Ta réponse : (.*)$/, 'Your answer: $1'], [/^Attendu :$/, 'Expected:'], [/^Ta réponse :$/, 'Your answer:'],
  [/^Ton message :$/, 'Your message:'], [/^Corrigé :$/, 'Corrected:'], [/^Plus naturel :$/, 'More natural:'],
  [/^✓ Correct \((\d+) s\)$/, '✓ Correct ($1 s)'], [/^≈ Acceptable \((\d+) s\)$/, '≈ Acceptable ($1 s)'], [/^✗ À revoir \((\d+) s\)$/, '✗ Needs work ($1 s)'],
  [/^Requête refusée par Google : (.*)$/, 'Request refused by Google: $1'],
  [/^Gemini est surchargé ou indisponible \((.*)\)\. Réessaie dans un instant\.$/, 'Gemini is overloaded or unavailable ($1). Try again in a moment.'],
  [/^Erreur (\d+)(.*)$/, 'Error $1$2'],
  [/^Demandes à Gemini depuis 9 h : (.*), dont (\d+) préparées à l’avance\. Quota épuisé pour l’instant : (.*)\.$/, 'Gemini requests since 9 am: $1, of which $2 prepared in advance. Quota used up for now: $3.'],
  [/^Demandes à Gemini depuis 9 h : (.*), dont (\d+) préparées à l’avance\.$/, 'Gemini requests since 9 am: $1, of which $2 prepared in advance.'],
  [/^Aucune demande à Gemini depuis 9 h\. Quota épuisé pour l’instant : (.*)\.$/, 'No Gemini requests since 9 am. Quota used up for now: $1.'],
  [/^Quota de (.+) épuisé : réponse fournie par (.+)\.$/, 'Quota for $1 used up: answer provided by $2.'],
  [/^Gemini est très sollicité : nouvel essai dans (\d+) s…$/, 'Gemini is very busy: retrying in $1 s…'],
  [/^Recherche de « (.+) »…$/, 'Looking up “$1”…'],
  [/^Afficher la traduction de (.+)$/, 'Show the translation of $1'],
  [/^Écouter (.+)$/, 'Listen to $1'],
  [/^Retenir (.+)$/, 'Keep $1'],
  [/^Tester (.+)$/, 'Test $1'],
  [/^(\d+) mots$/, '$1 words'],
  [/^Prochaine révision dans (\d+) jours\.?$/, (m, a) => `Next review in ${a} days` + (m.endsWith('.') ? '.' : '')],
  [/^Dans (\d+) j$/, 'In $1 d'], [/^Dans (\d+) sem\.$/, 'In $1 wk'], [/^Dans (\d+) mois$/, 'In $1 mo'],
  [/^Touche un mot pour voir sa traduction, sa racine et un exemple\. (.+)\.$/, (m, a) => `Tap a word to see its translation, root and an example. ${tx(a)}.`],
  [/^Retirer « (.+) » de tes mots et sa progression \?$/, 'Remove “$1” and its progress from your words?'],
  [/^Supprimer « (.+) » et sa progression \?$/, 'Delete “$1” and its progress?'],
  [/^Remplacer les phrases et la progression de cet appareil par celles du fichier \((\d+) phrases\) \?$/, 'Replace the sentences and progress on this device with those in the file ($1 sentences)?'],
  [/^1 mot ajouté\.$/, '1 word added.'], [/^(\d+) mots ajoutés\.$/, '$1 words added.'],
  [/^Ajoutée à tes révisions : (.+)$/, 'Added to your reviews: $1'],
  [/^(\d+) phrases prêtes à valider dans « Mes phrases »\.$/, '$1 sentences ready to check in “My sentences”.'],
  [/^Préparé en (\d+) s\.$/, 'Prepared in $1 s.'],
  [/^(\d+) phrases? ajoutées?(?:, (\d+) déjà présentes?)?\.$/, (m, a, b) => `${a} sentence${a === '1' ? '' : 's'} added` + (b ? `, ${b} already there.` : '.')],
  [/^Gemini prépare… (\d+) s$/, 'Gemini is preparing… $1 s'],
  [/^5 phrases : (.+)$/, (m, a) => `5 sentences: ${tx(a)}`],
  [/^Ma phrase : « (.+) »$/, 'My sentence: “$1”'],
  [/^(.+) prépare la situation…$/, '$1 is setting the scene…'], [/^(.+) écrit…$/, '$1 is typing…'], [/^(.+) parle…$/, '$1 is speaking…'],
  [/^(.*) \(Détail technique : (.*)\)$/, (m, a, b) => `${tx(a)} (Technical detail: ${b})`],
  [/^Chrome a l’autorisation du site, mais c’est ton ordinateur qui bloque le micro pour Chrome\. (.*)$/, (m, a) => `Chrome has permission for this site, but your computer is blocking the microphone for Chrome. ${tx(a)}`],
  [/^Le micro est bloqué pour ce site\. Clique sur l’icône à gauche de l’adresse, mets Micro sur « Autoriser », puis recharge la page\.\s*$/, 'The microphone is blocked for this site. Click the icon to the left of the address, set Microphone to “Allow”, then reload the page.'],
  [/^La conversation s’est interrompue : (.*)$/, 'The conversation was interrupted: $1'],
  [/^GitHub : (.*)$/, 'GitHub: $1'],
  [/^1 phrase récupérée depuis ton autre appareil\.$/, '1 sentence retrieved from your other device.'],
  [/^(\d+) phrases récupérées depuis ton autre appareil\.$/, '$1 sentences retrieved from your other device.'],
  [/^Synchronisé (.+)\.$/, 'Synced $1.'],
  [/^(.+) : mesure…$/, '$1: measuring…'], [/^(.+) : ([\d,]+) s$/, (m, a, b) => `${a}: ${b.replace(',', '.')} s`], [/^(.+) : indisponible \((.*)\)$/, '$1: unavailable ($2)'],
  [/^Le plus rapide, (.+), est maintenant utilisé pour le dictionnaire, les vérifications et le prof\.$/, 'The fastest, $1, is now used for the dictionary, checks and the teacher.'],
  [/^(\d+) voix indonésiennes trouvées sur cet appareil\.$/, '$1 Indonesian voices found on this device.'],
  [/^Phrases : (\d+)\. Déjà vues : (\d+)\. Bien ancrées \(révision espacée de 3 semaines ou plus\) : (\d+)\. Mots à apprendre : (\d+)\. Mots dans ton dictionnaire : (\d+)\.$/, 'Sentences: $1. Seen: $2. Well anchored (spaced 3 weeks or more): $3. Words to learn: $4. Words in your dictionary: $5.'],
  [/^Clé valide\. Modèles disponibles : (\d+) pour le texte, (\d+) pour la voix\.$/, 'Valid key. Available models: $1 for text, $2 for voice.'],
  [/^(.*) Vérifie que l’API Text-to-Speech est activée et que la facturation est liée au projet\.$/, (m, a) => `${tx(a)} Check that the Text-to-Speech API is enabled and billing is linked to the project.`],
  [/^Démarrage impossible : (.*)$/, 'Unable to start: $1'],
  [/^Vitesse de la voix de secours : (.*)$/, (m, a) => `Backup voice speed: ${tx(a)}`]
];

const hasKey = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
function txCore(t) {
  if (hasKey(I18N_EN, t)) return I18N_EN[t];
  for (const [re, rep] of I18N_RX) if (re.test(t)) return t.replace(re, rep);
  if (t.includes(', ')) { const parts = t.split(', ').map(p => hasKey(I18N_EN, p) ? I18N_EN[p] : null); if (parts.every(x => x != null)) return parts.join(', '); }
  return null;
}
function tx(s) {
  if (LANG !== 'en' || s == null) return s;
  const str = String(s), t = str.trim(); if (!t) return str;
  const r = txCore(t); return r == null ? str : str.replace(t, () => r);
}
function skipNode(el) {
  if (!el) return true;
  if (el.closest('script, style, textarea, [data-noi18n]')) return true;
  const l = el.closest('[lang]'); return !!(l && l.getAttribute('lang') === 'id');
}
function trNode(n) { const p = n.parentElement; if (skipNode(p)) return; const v = n.nodeValue, r = tx(v); if (r !== v) n.nodeValue = r; }
function trAttrs(el) {
  if (!el.getAttribute || (el.closest && el.closest('[data-noi18n]'))) return;
  for (const a of ['placeholder', 'aria-label', 'title']) { const v = el.getAttribute(a); if (v) { const r = tx(v); if (r !== v) el.setAttribute(a, r); } }
}
function trTree(root) {
  if (root.nodeType === 3) { trNode(root); return; }
  if (root.nodeType !== 1) return;
  trAttrs(root); root.querySelectorAll('[placeholder],[aria-label],[title]').forEach(trAttrs);
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) trNode(n);
}
function startTranslator() {
  trTree(document.body);
  new MutationObserver(ms => {
    for (const m of ms) {
      if (m.type === 'characterData') trNode(m.target);
      else if (m.type === 'attributes') trAttrs(m.target);
      else m.addedNodes.forEach(trTree);
    }
  }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['placeholder', 'aria-label', 'title'] });
}

/* ================= Petites aides ================= */
function confirm(msg) { return window.confirm(tx(msg)); }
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

const st = { stats: {}, tomb: {}, settings: { ...DEFAULTS, thinkVariant: {}, ttsVariant: {} }, sentences: new Map(), cards: new Map(), dict: new Map(), daily: { day: '', newCount: 0 }, jobs: [] };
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
  const fix = [...st.sentences.values()].filter(x => x.source === 'base' && !x.alternatives && SEED_ALTS[x.id]);
  fix.forEach(x => { x.alternatives = seedAlts(x.id); });
  if (fix.length) await DB.putMany('sentences', fix);
  if (!st.settings.revTypes) { st.settings.revTypes = { prod: true, lect: true, ecoute: st.settings.listening !== false, wlect: true, wprod: true }; saveSettings(); }
  if (!st.settings.rev) { st.settings.rev = revFromTypes(st.settings.revTypes); st.settings.revTypes = revTypesFrom(st.settings.rev); saveSettings(); }
  if (st.settings.rev && st.settings.rev.listen === 'only') { st.settings.rev.listen = 'on'; st.settings.revTypes = revTypesFrom(st.settings.rev); saveSettings(); }
  if (st.settings.rev && st.settings.rev.cloze === undefined) { st.settings.rev.cloze = 'on'; st.settings.revTypes = revTypesFrom(st.settings.rev); saveSettings(); }
  if (!st.settings.deviceId) { st.settings.deviceId = uid(); saveSettings(); }
  const lects = [...st.sentences.values()].filter(x => x.kind !== 'mot').flatMap(x => ['lect', 'trou'].filter(t => !st.cards.has(x.sid + ':' + t))
    .map(t => ({ cid: x.sid + ':' + t, sid: x.sid, type: t, state: 'new', due: 0, S: 0, D: 0, last: 0, reps: 0, lapses: 0, created: x.created || 0, upd: x.created || 0 })));
  lects.forEach(c => st.cards.set(c.cid, c)); if (lects.length) await DB.putMany('cards', lects);
  if (st.settings.modelList && st.settings.modelsV !== 2) { pickModelDefaults(st.settings.modelList.text, true); saveSettings(); }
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

const PHR_TYPES = ['prod', 'lect', 'trou', 'ecoute'], WORD_TYPES = ['wlect', 'wprod'];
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
const TYPE_LABEL = { prod: 'Phrases FR → ID', lect: 'Phrases ID → FR', trou: 'Phrases à trous', ecoute: 'Écoute', wlect: 'Mots ID → FR', wprod: 'Mots FR → ID' };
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
function revTypesFrom(r) {
  const phr = r.content !== 'mot', mot = r.content !== 'phr', fi = r.dir !== 'id-fr', if_ = r.dir !== 'fr-id', only = r.listen === 'only';
  return { prod: phr && fi && !only, lect: phr && if_ && !only, trou: phr && !only && r.cloze !== 'off', ecoute: phr && r.listen !== 'off', wprod: mot && fi && !only, wlect: mot && if_ && !only };
}
function revFromTypes(t) {
  const phr = t.prod || t.lect || t.ecoute, mot = t.wprod || t.wlect, fi = t.prod || t.wprod, if_ = t.lect || t.wlect;
  return { content: phr && mot ? 'both' : mot ? 'mot' : 'phr', dir: fi && if_ ? 'both' : if_ ? 'id-fr' : 'fr-id',
    listen: t.ecoute ? (fi || if_ ? 'on' : 'only') : 'off', cloze: t.trou === false ? 'off' : 'on' };
}
function renderRevFilter() {
  const r = st.settings.rev;
  const summary = [{ phr: 'Phrases', mot: 'Mots', both: 'Phrases et mots' }[r.content],
    r.listen === 'only' ? 'écoute seulement' : { 'fr-id': 'FR → ID', 'id-fr': 'ID → FR', both: 'dans les deux sens' }[r.dir] + (r.listen === 'on' && r.content !== 'mot' ? ', avec écoute' : '') + (r.cloze !== 'off' && r.content !== 'mot' ? ', avec trous' : '')];
  $('#revSummary').textContent = summary.join(', ');
  $('#revCtl').innerHTML = Object.entries(REV_OPTS).map(([k, g]) => {
    const off = ((k === 'listen' || k === 'cloze') && r.content === 'mot') || ((k === 'dir' || k === 'cloze') && r.listen === 'only');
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
  const toks = String(s.id).split(/\s+/).filter(Boolean);
  const core = t => (t.match(/[\p{L}\d'’-]*[\p{L}\d]/u) || [''])[0];
  const keys = new Set((s.mots || []).map(m => norm(m.w)));
  let idx = toks.findIndex(t => keys.has(norm(core(t))));
  if (idx < 0) {
    const cands = toks.map((t, i) => [i, core(t)]).filter(([, c]) => c.length >= 4 && !PARTICLES.has(norm(c)));
    let h = 0; for (const ch of s.sid) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    idx = cands.length ? cands[h % cands.length][0] : 0;
  }
  const word = core(toks[idx] || '');
  const gloss = ((s.mots || []).find(m => norm(m.w) === norm(word)) || {}).fr || '';
  const html = mode => toks.map((t, i) => {
    if (i !== idx) return `<span>${esc(t)}</span>`;
    const c = core(t), [pre, post] = t.split(c);
    return `<span>${esc(pre || '')}${mode === 'blank' ? '<span class="blank" aria-label="mot manquant">______</span>' : `<mark>${esc(c)}</mark>`}${esc(post || '')}</span>`;
  }).join(' ');
  return { word, gloss, html };
}
let shownAt = 0;
// Phrase à trous à partir d’un texte et du mot à masquer
function clozeHtml(text, word) {
  const toks = String(text).split(/\s+/).filter(Boolean);
  const core = t => (t.match(/[\p{L}\d'’-]*[\p{L}\d]/u) || [''])[0];
  const idx = toks.findIndex(t => norm(core(t)) === norm(word));
  if (idx < 0) return null;
  return mode => toks.map((t, i) => {
    if (i !== idx) return `<span>${esc(t)}</span>`;
    const c = core(t), k = t.indexOf(c), pre = t.slice(0, k), post = t.slice(k + c.length);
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
    dict: [...st.dict.values()].filter(e => e.key === norm(e.mot) || !st.dict.has(norm(e.mot))) };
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

init().catch(e => { console.error(e); toast('Démarrage impossible : ' + (e && e.message), true); });
})();
