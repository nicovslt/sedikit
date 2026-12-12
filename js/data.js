'use strict';
// Sedikit-sedikit · data.js — Les 20 phrases de départ, leurs alternatives et leur version anglaise.
(window.SEDIKIT_PARTS = window.SEDIKIT_PARTS || {}).data = '26';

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


