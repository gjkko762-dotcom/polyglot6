/**
 * Polyglot6 — Motore Didattico Locale (SM-2, Mastery-Gating, Curricolo a Spirale, Fase 0)
 * Funziona al 100% offline su localStorage e serializza il database polyglot6_db.json.
 */

export const DB_STORAGE_KEY = 'polyglot6_db_v1';

export const LANGUAGES = {
  de: {
    code: 'de',
    dayOfWeek: 1,
    dayName: 'Lunedì',
    dayShort: 'Lun',
    name: 'Tedesco',
    short: 'DE',
    initialLevel: 'Livello 0',
    accent: '#D97706',
    accentSoft: '#FEF3C7',
    accentInk: '#92400E',
    speechLang: 'de-DE',
    rtl: false,
    hasPhase0: false,
    focus: 'Articoli e generi (der/die/das) sempre abbinati al sostantivo, ordine del verbo (V2 e finale).'
  },
  ja: {
    code: 'ja',
    dayOfWeek: 2,
    dayName: 'Martedì',
    dayShort: 'Mar',
    name: 'Giapponese',
    short: 'JP',
    initialLevel: 'Livello 0 — Fase 0 Alfabeti',
    accent: '#DC2626',
    accentSoft: '#FEE2E2',
    accentInk: '#991B1B',
    speechLang: 'ja-JP',
    rtl: false,
    hasPhase0: true,
    focus: 'Fase 0: Hiragana e Katakana prima della grammatica; poi struttura SOV e particelle.'
  },
  es: {
    code: 'es',
    dayOfWeek: 3,
    dayName: 'Mercoledì',
    dayShort: 'Mer',
    name: 'Spagnolo',
    short: 'ES',
    initialLevel: 'A1 passivo',
    accent: '#EA580C',
    accentSoft: '#FFEDD5',
    accentInk: '#9A3412',
    speechLang: 'es-ES',
    rtl: false,
    hasPhase0: false,
    focus: 'Approccio contrastivo con l’italiano: falsi amici, preposizioni (por/para, a), verbi irregolari.'
  },
  en: {
    code: 'en',
    dayOfWeek: 4,
    dayName: 'Giovedì',
    dayShort: 'Gio',
    name: 'Inglese',
    short: 'EN',
    initialLevel: 'B1 (focus B2)',
    accent: '#2563EB',
    accentSoft: '#DBEAFE',
    accentInk: '#1E40AF',
    speechLang: 'en-GB',
    rtl: false,
    hasPhase0: false,
    focus: 'Focus B2: phrasal verbs, collocazioni naturali, sfumature sintattiche e registro.'
  },
  he: {
    code: 'he',
    dayOfWeek: 5,
    dayName: 'Venerdì',
    dayShort: 'Ven',
    name: 'Ebraico',
    short: 'HE',
    initialLevel: 'Livello 0 — Fase 0 Alfabeti',
    accent: '#0284C7',
    accentSoft: '#E0F2FE',
    accentInk: '#075985',
    speechLang: 'he-IL',
    rtl: true,
    hasPhase0: true,
    focus: 'Fase 0: Alef-Bet + Niqqud (RTL) prima della grammatica; poi radici e costrutti base.'
  },
  fr: {
    code: 'fr',
    dayOfWeek: 6,
    dayName: 'Sabato',
    dayShort: 'Sab',
    name: 'Francese',
    short: 'FR',
    initialLevel: 'A1 latente',
    accent: '#4F46E5',
    accentSoft: '#E0E7FF',
    accentInk: '#3730A3',
    speechLang: 'fr-FR',
    rtl: false,
    hasPhase0: false,
    focus: 'Riattivazione rapida ortografia/pronuncia, marcando esplicitamente le differenze dallo spagnolo.'
  }
};

export const WEEK_SCHEDULE = [
  { dayOfWeek: 1, dayName: 'Lunedì', dayShort: 'Lun', langCode: 'de' },
  { dayOfWeek: 2, dayName: 'Martedì', dayShort: 'Mar', langCode: 'ja' },
  { dayOfWeek: 3, dayName: 'Mercoledì', dayShort: 'Mer', langCode: 'es' },
  { dayOfWeek: 4, dayName: 'Giovedì', dayShort: 'Gio', langCode: 'en' },
  { dayOfWeek: 5, dayName: 'Venerdì', dayShort: 'Ven', langCode: 'he' },
  { dayOfWeek: 6, dayName: 'Sabato', dayShort: 'Sab', langCode: 'fr' },
  { dayOfWeek: 0, dayName: 'Domenica', dayShort: 'Dom', langCode: null, isBuffer: true }
];

export const LANGUAGE_ORDER = ['de', 'ja', 'es', 'en', 'he', 'fr'];

export const BUFFER_THEME = {
  name: 'Buffer SRS',
  short: 'SRS',
  accent: '#475569',
  accentSoft: '#F1F5F9',
  accentInk: '#1E293B',
  focus: 'Zero teoria nuova: smaltimento arretrati ed errori ricorrenti della settimana.'
};

export const TIER_INFO = {
  1: {
    tier: 1,
    name: 'Nuovo',
    range: '0–2 gg',
    modeLabel: 'Scelta multipla',
    aids: 'on'
  },
  2: {
    tier: 2,
    name: 'Riconoscimento',
    range: '3–13 gg',
    modeLabel: 'Traduzione passiva (L2 → IT)',
    aids: 'toggle'
  },
  3: {
    tier: 3,
    name: 'Produzione',
    range: '14–29 gg',
    modeLabel: 'Produzione attiva (IT → L2)',
    aids: 'off'
  },
  4: {
    tier: 4,
    name: 'Sintesi',
    range: '30+ gg',
    modeLabel: 'Frase combinata (Regola + Lessico)',
    aids: 'off'
  }
};

// ============================================================================
// FASE 0 — ALFABETI INTEGRATI (GIAPPONESE: Hiragana + Katakana; EBRAICO: Alef-Bet + Niqqud)
// ============================================================================

export const PHASE0_ALPHABETS = {
  ja: [
    // Hiragana — vocali e serie base (46)
    { char: 'あ', romaji: 'a', script: 'Hiragana', hint: 'Vocale "a" (come in "casa")', ex: 'あめ (ame = pioggia)' },
    { char: 'い', romaji: 'i', script: 'Hiragana', hint: 'Vocale "i" (come in "vini")', ex: 'いぬ (inu = cane)' },
    { char: 'う', romaji: 'u', script: 'Hiragana', hint: 'Vocale "u" con labbra poco arrotondate', ex: 'うみ (umi = mare)' },
    { char: 'え', romaji: 'e', script: 'Hiragana', hint: 'Vocale "e" aperta', ex: 'えき (eki = stazione)' },
    { char: 'お', romaji: 'o', script: 'Hiragana', hint: 'Vocale "o"', ex: 'おちゃ (ocha = tè)' },
    { char: 'か', romaji: 'ka', script: 'Hiragana', hint: 'Serie K + a', ex: 'かさ (kasa = ombrello)' },
    { char: 'き', romaji: 'ki', script: 'Hiragana', hint: 'Serie K + i', ex: 'き (ki = albero)' },
    { char: 'く', romaji: 'ku', script: 'Hiragana', hint: 'Serie K + u (forma di becco)', ex: 'くち (kuchi = bocca)' },
    { char: 'け', romaji: 'ke', script: 'Hiragana', hint: 'Serie K + e', ex: 'けさ (kesa = stamattina)' },
    { char: 'こ', romaji: 'ko', script: 'Hiragana', hint: 'Serie K + o (due tratti orizzontali)', ex: 'ここ (koko = qui)' },
    { char: 'さ', romaji: 'sa', script: 'Hiragana', hint: 'Serie S + a', ex: 'さかな (sakana = pesce)' },
    { char: 'し', romaji: 'shi', script: 'Hiragana', hint: 'Suono "sci" come in "scivolo"', ex: 'しろ (shiro = bianco)' },
    { char: 'す', romaji: 'su', script: 'Hiragana', hint: 'Serie S + u', ex: 'すし (sushi)' },
    { char: 'せ', romaji: 'se', script: 'Hiragana', hint: 'Serie S + e', ex: 'せかい (sekai = mondo)' },
    { char: 'そ', romaji: 'so', script: 'Hiragana', hint: 'Serie S + o', ex: 'そら (sora = cielo)' },
    { char: 'た', romaji: 'ta', script: 'Hiragana', hint: 'Serie T + a', ex: 'たべる (taberu = mangiare)' },
    { char: 'ち', romaji: 'chi', script: 'Hiragana', hint: 'Suono "ci" come in "ciao"', ex: 'ちず (chizu = mappa)' },
    { char: 'つ', romaji: 'tsu', script: 'Hiragana', hint: 'Suono "zu" sordo (tsunami)', ex: 'つき (tsuki = luna)' },
    { char: 'て', romaji: 'te', script: 'Hiragana', hint: 'Serie T + e', ex: 'て (te = mano)' },
    { char: 'と', romaji: 'to', script: 'Hiragana', hint: 'Serie T + o', ex: 'とり (tori = uccello)' },
    { char: 'な', romaji: 'na', script: 'Hiragana', hint: 'Serie N + a', ex: 'なつ (natsu = estate)' },
    { char: 'に', romaji: 'ni', script: 'Hiragana', hint: 'Serie N + i', ex: 'にほん (nihon = Giappone)' },
    { char: 'ぬ', romaji: 'nu', script: 'Hiragana', hint: 'Serie N + u (con ricciolo finale)', ex: 'いぬ (inu = cane)' },
    { char: 'ね', romaji: 'ne', script: 'Hiragana', hint: 'Serie N + e', ex: 'ねこ (neko = gatto)' },
    { char: 'の', romaji: 'no', script: 'Hiragana', hint: 'Serie N + o (particella di possesso)', ex: 'のむ (nomu = bere)' },
    { char: 'は', romaji: 'ha', script: 'Hiragana', hint: 'H aspirata (come particella si legge "wa")', ex: 'はな (hana = fiore)' },
    { char: 'ひ', romaji: 'hi', script: 'Hiragana', hint: 'Serie H + i', ex: 'ひと (hito = persona)' },
    { char: 'ふ', romaji: 'fu', script: 'Hiragana', hint: 'Suono bilabiale fra f e h', ex: 'ふゆ (fuyu = inverno)' },
    { char: 'へ', romaji: 'he', script: 'Hiragana', hint: 'Serie H + e (particella moto: "e")', ex: 'へや (heya = stanza)' },
    { char: 'ほ', romaji: 'ho', script: 'Hiragana', hint: 'Serie H + o', ex: 'ほん (hon = libro)' },
    { char: 'ま', romaji: 'ma', script: 'Hiragana', hint: 'Serie M + a', ex: 'まど (mado = finestra)' },
    { char: 'み', romaji: 'mi', script: 'Hiragana', hint: 'Serie M + i', ex: 'みず (mizu = acqua)' },
    { char: 'む', romaji: 'mu', script: 'Hiragana', hint: 'Serie M + u', ex: 'むし (mushi = insetto)' },
    { char: 'め', romaji: 'me', script: 'Hiragana', hint: 'Serie M + e', ex: 'め (me = occhio)' },
    { char: 'も', romaji: 'mo', script: 'Hiragana', hint: 'Serie M + o (anche)', ex: 'もり (mori = foresta)' },
    { char: 'や', romaji: 'ya', script: 'Hiragana', hint: 'Serie Y + a', ex: 'やま (yama = montagna)' },
    { char: 'ゆ', romaji: 'yu', script: 'Hiragana', hint: 'Serie Y + u', ex: 'ゆき (yuki = neve)' },
    { char: 'よ', romaji: 'yo', script: 'Hiragana', hint: 'Serie Y + o', ex: 'よる (yoru = notte)' },
    { char: 'ら', romaji: 'ra', script: 'Hiragana', hint: 'R monovibrante leggera (tra r e l)', ex: 'らいねん (rainen = anno prossimo)' },
    { char: 'り', romaji: 'ri', script: 'Hiragana', hint: 'Serie R + i', ex: 'りんご (ringo = mela)' },
    { char: 'る', romaji: 'ru', script: 'Hiragana', hint: 'Serie R + u (ricciolo chiuso)', ex: 'くるま (kuruma = auto)' },
    { char: 'れ', romaji: 're', script: 'Hiragana', hint: 'Serie R + e', ex: 'れきし (rekishi = storia)' },
    { char: 'ろ', romaji: 'ro', script: 'Hiragana', hint: 'Serie R + o (senza ricciolo)', ex: 'ろく (roku = sei)' },
    { char: 'わ', romaji: 'wa', script: 'Hiragana', hint: 'Serie W + a', ex: 'わたし (watashi = io)' },
    { char: 'を', romaji: 'wo', script: 'Hiragana', hint: 'Particella oggetto diretto (si legge "o")', ex: 'みずをのむ (bere acqua)' },
    { char: 'ん', romaji: 'n', script: 'Hiragana', hint: 'Unica consonante sillabica finale', ex: 'にほん (nihon = Giappone)' },
    // Katakana — primi 15 essenziali per prestiti
    { char: 'ア', romaji: 'a', script: 'Katakana', hint: 'Katakana per "a" (prestiti esteri)', ex: 'アイス (aisu = gelato)' },
    { char: 'イ', romaji: 'i', script: 'Katakana', hint: 'Katakana per "i"', ex: 'イタリア (Itaria = Italia)' },
    { char: 'ウ', romaji: 'u', script: 'Katakana', hint: 'Katakana per "u"', ex: 'ウイルス (uirusu = virus)' },
    { char: 'エ', romaji: 'e', script: 'Katakana', hint: 'Katakana per "e"', ex: 'エアコン (eakon = aria cond.)' },
    { char: 'オ', romaji: 'o', script: 'Katakana', hint: 'Katakana per "o"', ex: 'オレンジ (orenji = arancia)' },
    { char: 'カ', romaji: 'ka', script: 'Katakana', hint: 'Katakana per "ka"', ex: 'カメラ (kamera = fotocamera)' },
    { char: 'キ', romaji: 'ki', script: 'Katakana', hint: 'Katakana per "ki"', ex: 'キロ (kiro = chilo)' },
    { char: 'ク', romaji: 'ku', script: 'Katakana', hint: 'Katakana per "ku"', ex: 'クラス (kurasu = classe)' },
    { char: 'ケ', romaji: 'ke', script: 'Katakana', hint: 'Katakana per "ke"', ex: 'ケーキ (kēki = torta)' },
    { char: 'コ', romaji: 'ko', script: 'Katakana', hint: 'Katakana per "ko"', ex: 'コーヒー (kōhī = caffè)' }
  ],
  he: [
    // Alef-Bet (22) + 5 Sofit + 7 Niqqud base
    { char: 'א', plain: 'א', romaji: 'Alef (muta / colpo di glottide)', script: 'Alef-Bet', hint: 'Prima lettera: assume il suono della vocale Niqqud', ex: 'אַבָּא (Abba = papà)' },
    { char: 'בּ / ב', plain: 'ב', romaji: 'Bet (b) / Vet (v)', script: 'Alef-Bet', hint: 'Con puntino centrale (Dagesh) = b; senza = v', ex: 'בַּיִת (Bayit = casa)' },
    { char: 'ג', plain: 'ג', romaji: 'Gimel (g dura)', script: 'Alef-Bet', hint: 'Come la "g" di "gatto"', ex: 'גַּן (Gan = giardino)' },
    { char: 'ד', plain: 'ד', romaji: 'Dalet (d)', script: 'Alef-Bet', hint: 'Angolo retto in alto a destra (diversa da Resh)', ex: 'דֶּלֶת (Delet = porta)' },
    { char: 'ה', plain: 'ה', romaji: 'He (h aspirata / muta finale)', script: 'Alef-Bet', hint: 'Apertura in alto a sinistra; prefisso articolo "il/la"', ex: 'הַר (Har = monte)' },
    { char: 'ו', plain: 'ו', romaji: 'Vav (v / vocale o, u)', script: 'Alef-Bet', hint: 'Asta verticale; prefisso congiunzione "e"', ex: 'וֶרֶד (Vered = rosa)' },
    { char: 'ז', plain: 'ז', romaji: 'Zayin (z sonora)', script: 'Alef-Bet', hint: 'Come "z" in "zanzara"', ex: 'זְמַן (Zman = tempo)' },
    { char: 'ח', plain: 'ח', romaji: 'Chet (kh gutturale)', script: 'Alef-Bet', hint: 'Chiusa in alto a sinistra; suono aspirato forte', ex: 'חָבֵר (Chaver = amico)' },
    { char: 'ט', plain: 'ט', romaji: 'Tet (t)', script: 'Alef-Bet', hint: 'Suono "t" come in "tavolo"', ex: 'טוֹב (Tov = buono)' },
    { char: 'י', plain: 'י', romaji: 'Yod (y / vocale i)', script: 'Alef-Bet', hint: 'La lettera più piccola, sospesa in alto', ex: 'יָד (Yad = mano)' },
    { char: 'כּ / כ', plain: 'כ', romaji: 'Kaf (k) / Khaf (kh)', script: 'Alef-Bet', hint: 'Con Dagesh = k; senza = kh (forma finale ך)', ex: 'כֶּלֶב (Kelev = cane)' },
    { char: 'ל', plain: 'ל', romaji: 'Lamed (l)', script: 'Alef-Bet', hint: 'Unica lettera che sale sopra la riga', ex: 'לֶחֶם (Lechem = pane)' },
    { char: 'מ', plain: 'מ', romaji: 'Mem (m)', script: 'Alef-Bet', hint: 'Suono "m" (forma finale chiusa ם)', ex: 'מַיִם (Mayim = acqua)' },
    { char: 'נ', plain: 'נ', romaji: 'Nun (n)', script: 'Alef-Bet', hint: 'Suono "n" (forma finale lunga ן)', ex: 'נֵר (Ner = candela)' },
    { char: 'ס', plain: 'ס', romaji: 'Samekh (s sorda)', script: 'Alef-Bet', hint: 'Forma tondeggiante; come "s" in "sole"', ex: 'סֵפֶר (Sefer = libro)' },
    { char: 'ע', plain: 'ע', romaji: 'Ayin (muta / faringale)', script: 'Alef-Bet', hint: 'Nell’ebraico moderno quasi muta, prende la vocale', ex: 'עִיר (Ir = città)' },
    { char: 'פּ / פ', plain: 'פ', romaji: 'Pe (p) / Fe (f)', script: 'Alef-Bet', hint: 'Con Dagesh = p; senza = f (forma finale ף)', ex: 'פֶּה (Pe = bocca)' },
    { char: 'צ', plain: 'צ', romaji: 'Tzadi (ts)', script: 'Alef-Bet', hint: 'Come "z" in "pizza" (forma finale ץ)', ex: 'צֵל (Tzel = ombra)' },
    { char: 'ק', plain: 'ק', romaji: 'Qof (k)', script: 'Alef-Bet', hint: 'Scende sotto la riga; suono "k"', ex: 'קָפֶה (Kafe = caffè)' },
    { char: 'ר', plain: 'ר', romaji: 'Resh (r uvulare)', script: 'Alef-Bet', hint: 'Curva morbida in alto a destra (diversa da Dalet)', ex: 'רֹאשׁ (Rosh = testa)' },
    { char: 'שׁ / שׂ', plain: 'ש', romaji: 'Shin (sh) / Sin (s)', script: 'Alef-Bet', hint: 'Puntino a destra = sh ("sci"); a sinistra = s', ex: 'שָׁלוֹם (Shalom = pace/ciao)' },
    { char: 'ת', plain: 'ת', romaji: 'Tav (t)', script: 'Alef-Bet', hint: 'Ultima lettera dell’alfabeto, piedino a sinistra', ex: 'תּוֹדָה (Toda = grazie)' },
    // 5 Lettere Sofit (finali)
    { char: 'ך', plain: 'ך', romaji: 'Khaf Sofit (kh finale)', script: 'Sofit', hint: 'Forma finale di כ', ex: 'מֶלֶךְ (Melekh = re)' },
    { char: 'ם', plain: 'ם', romaji: 'Mem Sofit (m finale)', script: 'Sofit', hint: 'Forma finale quadrata di מ', ex: 'שָׁלוֹם (Shalom = pace)' },
    { char: 'ן', plain: 'ן', romaji: 'Nun Sofit (n finale)', script: 'Sofit', hint: 'Forma finale lunga di נ', ex: 'גַּן (Gan = giardino)' },
    { char: 'ף', plain: 'ף', romaji: 'Fe Sofit (f finale)', script: 'Sofit', hint: 'Forma finale di פ', ex: 'כֶּסֶף (Kesef = denaro)' },
    { char: 'ץ', plain: 'ץ', romaji: 'Tzadi Sofit (ts finale)', script: 'Sofit', hint: 'Forma finale di צ', ex: 'עֵץ (Etz = albero)' },
    // Niqqud (segni vocalici fondamentali)
    { char: 'אָ / אַ', plain: 'א', romaji: 'Kamatz / Patach (vocale "a")', script: 'Niqqud', hint: 'Piccola T o trattino sotto la lettera = "a"', ex: 'שָׁלוֹם (Sha-lom)' },
    { char: 'אֵ / אֶ', plain: 'א', romaji: 'Tzere / Segol (vocale "e")', script: 'Niqqud', hint: '2 o 3 puntini sotto la lettera = "e"', ex: 'סֵפֶר (Se-fer = libro)' },
    { char: 'אִ', plain: 'א', romaji: 'Chirik (vocale "i")', script: 'Niqqud', hint: '1 puntino sotto la lettera = "i"', ex: 'עִיר (Ir = città)' },
    { char: 'אוֹ / אֹ', plain: 'או', romaji: 'Cholam (vocale "o")', script: 'Niqqud', hint: 'Puntino in alto a sinistra o sopra Vav = "o"', ex: 'טוֹב (Tov = buono)' },
    { char: 'אוּ / אֻ', plain: 'או', romaji: 'Shuruk / Kubutz (vocale "u")', script: 'Niqqud', hint: 'Vav con puntino al centro o 3 puntini obliqui = "u"', ex: 'שׁוּק (Shuk = mercato)' }
  ]
};

// ============================================================================
// STARTER ITEMS (per poter usare subito i quiz SRS 100% offline al primo avvio)
// ============================================================================

function makeStarterItem(langCode, idx, data, todayStr) {
  return {
    id: `starter_${langCode}_${idx}`,
    type: data.type || 'vocab',
    prompt_l2: data.prompt_l2,
    prompt_l2_annotated: data.prompt_l2_annotated || data.prompt_l2,
    prompt_it: data.prompt_it,
    phonetic: data.phonetic || '',
    hint: data.hint || '',
    example_l2: data.example_l2 || '',
    example_it: data.example_it || '',
    concept_tag: data.concept_tag || 'base',
    distractors: data.distractors || [],
    repetitions: 0,
    interval: 0,
    ease_factor: 2.5,
    difficulty_tier: 1,
    next_review: todayStr,
    last_review: null,
    lapses: 0,
    correct_count: 0,
    total_count: 0
  };
}

function getStarterItemsForLang(langCode, todayStr) {
  const starters = {
    de: [
      {
        type: 'vocab',
        prompt_l2: 'der Tisch',
        prompt_it: 'il tavolo',
        phonetic: 'deːɐ̯ tɪʃ',
        hint: 'Maschile (der) — impara sempre l’articolo col sostantivo',
        example_l2: 'Der Tisch ist groß.',
        example_it: 'Il tavolo è grande.',
        concept_tag: 'articoli_genere',
        distractors: ['la sedia', 'la porta', 'il libro']
      },
      {
        type: 'vocab',
        prompt_l2: 'die Tür',
        prompt_it: 'la porta',
        phonetic: 'diː tyːɐ̯',
        hint: 'Femminile (die) — attenzione alla ü arrotondata',
        example_l2: 'Die Tür ist offen.',
        example_it: 'La porta è aperta.',
        concept_tag: 'articoli_genere',
        distractors: ['la finestra', 'il tavolo', 'la casa']
      },
      {
        type: 'vocab',
        prompt_l2: 'das Buch',
        prompt_it: 'il libro',
        phonetic: 'das buːx',
        hint: 'Neutro (das) — "ch" dopo u è velare gutturale',
        example_l2: 'Ich lese das Buch.',
        example_it: 'Leggo il libro.',
        concept_tag: 'articoli_genere',
        distractors: ['il quaderno', 'la penna', 'la tavola']
      },
      {
        type: 'grammar',
        prompt_l2: 'Verbo in 2ª posizione (regola V2)',
        prompt_it: 'Nella frase principale tedesca il verbo coniugato occupa sempre la seconda posizione',
        phonetic: 'Heute gehe ich… (NON "Heute ich gehe")',
        hint: 'Se un avverbio apre la frase, soggetto e verbo si invertono',
        example_l2: 'Heute lerne ich Deutsch.',
        example_it: 'Oggi studio tedesco.',
        concept_tag: 'ordine_verbo_v2',
        distractors: [
          'Il verbo va sempre alla fine della frase principale',
          'Il soggetto precede sempre obbligatoriamente il verbo',
          'Gli articoli non cambiano mai caso'
        ]
      }
    ],
    es: [
      {
        type: 'vocab',
        prompt_l2: 'embarazada',
        prompt_it: 'incinta (falso amico!)',
        phonetic: 'em-ba-ra-ˈθa-ða / -ˈsa-ða',
        hint: 'Falso amico: "imbarazzato" si dice "avergonzado"',
        example_l2: 'Mi hermana está embarazada.',
        example_it: 'Mia sorella è incinta.',
        concept_tag: 'falsi_amici_it_es',
        distractors: ['imbarazzata', 'arrabbiata', 'stanca']
      },
      {
        type: 'vocab',
        prompt_l2: 'salir',
        prompt_it: 'uscire (falso amico!)',
        phonetic: 'sa-ˈliɾ',
        hint: 'Falso amico: "salire" in spagnolo è "subir"',
        example_l2: 'Salgo de casa a las ocho.',
        example_it: 'Esco di casa alle otto.',
        concept_tag: 'falsi_amici_it_es',
        distractors: ['salire le scale', 'saltare', 'salutare']
      },
      {
        type: 'grammar',
        prompt_l2: 'Preposizione "a" prima del complemento oggetto di persona',
        prompt_it: 'In spagnolo si usa "a" davanti a un oggetto diretto riferito a persona determinata',
        phonetic: 'Veo a María (NON "Veo María")',
        hint: 'Differenza chiave rispetto all’italiano standard',
        example_l2: 'Llamo a mi amigo esta tarde.',
        example_it: 'Chiamo il mio amico questo pomeriggio.',
        concept_tag: 'preposizione_a_personale',
        distractors: [
          'Si usa "de" davanti a ogni oggetto diretto',
          'Non si mette mai alcuna preposizione prima di una persona',
          'Si usa "por" solo con i verbi di movimento'
        ]
      }
    ],
    en: [
      {
        type: 'vocab',
        prompt_l2: 'to put up with',
        prompt_it: 'sopportare / tollerare',
        phonetic: '/pʊt ʌp wɪð/',
        hint: 'Phrasal verb inseparabile a 3 parole (registro B2)',
        example_l2: 'I cannot put up with this noise anymore.',
        example_it: 'Non riesco più a sopportare questo rumore.',
        concept_tag: 'phrasal_verbs_b2',
        distractors: ['rimandare a dopo', 'inventare una scusa', 'rinunciare a qualcosa']
      },
      {
        type: 'vocab',
        prompt_l2: 'to bring about',
        prompt_it: 'provocare / determinare (un cambiamento)',
        phonetic: '/brɪŋ əˈbaʊt/',
        hint: 'Collocazione tipica B2: bring about change / reform',
        example_l2: 'The new policy brought about major improvements.',
        example_it: 'La nuova politica ha determinato grandi miglioramenti.',
        concept_tag: 'phrasal_verbs_b2',
        distractors: ['allevare un figlio', 'riportare indietro', 'menzionare un argomento']
      },
      {
        type: 'grammar',
        prompt_l2: 'Inversione enfatica con avverbi negativi (Never / Rarely)',
        prompt_it: 'A inizio frase, avverbi negativi richiedono l’inversione ausiliare + soggetto',
        phonetic: 'Rarely have I seen…',
        hint: 'Struttura formale/scritta tipica del livello B2',
        example_l2: 'Never have I heard such a clear explanation.',
        example_it: 'Non ho mai sentito una spiegazione così chiara.',
        concept_tag: 'inversione_b2',
        distractors: [
          'Si elimina sempre l’ausiliare nelle frasi negative',
          'L’avverbio negativo si mette sempre alla fine',
          'Si usa il gerundio al posto del participio passato'
        ]
      }
    ],
    fr: [
      {
        type: 'vocab',
        prompt_l2: 'beaucoup',
        prompt_it: 'molto / tanto',
        phonetic: '/bo.ku/',
        hint: 'Trigramma "eau" = /o/, "ou" = /u/, "p" finale muta (diverso da ES "mucho")',
        example_l2: 'Merci beaucoup pour ton aide.',
        example_it: 'Grazie mille per il tuo aiuto.',
        concept_tag: 'ortografia_pronuncia_fr',
        distractors: ['poco', 'troppo', 'abbastanza']
      },
      {
        type: 'vocab',
        prompt_l2: 'bientôt',
        prompt_it: 'presto / fra poco',
        phonetic: '/bjɛ̃.to/',
        hint: '"ien" nasale /jɛ̃/, "t" finale muta (non confondere con ES "pronto")',
        example_l2: 'À bientôt, bonne journée !',
        example_it: 'A presto, buona giornata!',
        concept_tag: 'differenze_fr_es',
        distractors: ['tardi', 'sempre', 'subito ieri']
      },
      {
        type: 'grammar',
        prompt_l2: 'Consonanti finali mute e Liaison',
        prompt_it: 'Le consonanti finali (s, t, d, p, x) sono di norma mute, tranne in liaison davanti a vocale',
        phonetic: 'les amis → /le.z‿a.mi/',
        hint: 'Contrasto con lo spagnolo, dove la -s finale si pronuncia quasi sempre',
        example_l2: 'Nous avons trois amis à Paris.',
        example_it: 'Abbiamo tre amici a Parigi.',
        concept_tag: 'ortografia_pronuncia_fr',
        distractors: [
          'Tutte le consonanti finali si pronunciano marcate come in spagnolo',
          'La liaison si fa solo davanti a consonante',
          'Le vocali finali sono sempre accentate'
        ]
      }
    ]
  };

  return (starters[langCode] || []).map((item, i) => makeStarterItem(langCode, i + 1, item, todayStr));
}

// ============================================================================
// DATE & TEXT HELPERS
// ============================================================================

export function getTodayISO(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysISO(isoDate, days) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return getTodayISO(dt);
}

export function daysBetweenISO(fromISO, toISO) {
  if (!fromISO || !toISO) return 0;
  const [y1, m1, d1] = fromISO.split('-').map(Number);
  const [y2, m2, d2] = toISO.split('-').map(Number);
  const t1 = Date.UTC(y1, m1 - 1, d1);
  const t2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((t2 - t1) / 86400000);
}

export function stripNiqqud(text) {
  if (!text) return '';
  return String(text).replace(/[\u0591-\u05C7]/g, '');
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Converte la sintassi sicura [漢字|かんじ] (o tag <ruby>...</ruby> semplici)
 * in HTML <ruby>漢字<rt>かんじ</rt></ruby> sanitizzato.
 */
export function renderRubyHtml(rawText) {
  if (!rawText) return '';
  // Normalizza eventuali tag <ruby>base<rt>reading</rt></ruby> in [base|reading] prima di fare l'escape
  const normalized = String(rawText).replace(
    /<ruby>\s*([^<]+?)\s*<rt>\s*([^<]+?)\s*<\/rt>\s*<\/ruby>/gi,
    '[$1|$2]'
  );
  const escaped = escapeHtml(normalized);
  return escaped.replace(/\[([^\]|]+)\|([^\]]+)\]/g, '<ruby>$1<rt>$2</rt></ruby>');
}

export function stripRubyMarkup(rawText) {
  if (!rawText) return '';
  return String(rawText)
    .replace(/<ruby>\s*([^<]+?)\s*<rt>[^<]*<\/rt>\s*<\/ruby>/gi, '$1')
    .replace(/\[([^\]|]+)\|([^\]]+)\]/g, '$1');
}

export function normalizeAnswer(str, langCode) {
  let s = String(str ?? '').trim().toLowerCase();
  if (langCode === 'he') {
    s = stripNiqqud(s);
  }
  return s
    .replace(/[.,!?;:¡¿"'«»()\-—]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function levenshteinDistance(a, b) {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

export function checkProductionAnswer(userInput, expected, langCode) {
  const u = normalizeAnswer(userInput, langCode);
  const target = normalizeAnswer(stripRubyMarkup(expected), langCode);
  if (!u || !target) return { match: false, closeness: 0 };
  if (u === target) return { match: true, closeness: 1 };

  // Permetti piccole tolleranze (~15% di distanza di editing)
  const dist = levenshteinDistance(u, target);
  const maxLen = Math.max(u.length, target.length);
  const ratio = 1 - dist / maxLen;
  return {
    match: ratio >= 0.85,
    almost: ratio >= 0.7 && ratio < 0.85,
    closeness: ratio
  };
}

// ============================================================================
// DATABASE INITIALIZATION & PERSISTENCE
// ============================================================================

export function createInitialDB(todayStr = getTodayISO()) {
  const languages = {};
  for (const code of LANGUAGE_ORDER) {
    const meta = LANGUAGES[code];
    languages[code] = {
      profile: {
        level: meta.initialLevel,
        phase0_completed: !meta.hasPhase0,
        active: true,
        mastery_score: 85, // Parte sopra 80 per consentire la prima teoria; si aggiorna con i quiz
        recent_results: [],
        recent_topics: [],
        phase0_introduced_count: 0,
        last_phase0_intro_date: null
      },
      items: getStarterItemsForLang(code, todayStr),
      error_log: [],
      daily_cache: {}
    };
  }

  const db = {
    version: 1,
    last_updated: new Date().toISOString(),
    languages
  };

  // Fase 0: introduci subito i primi 2 caratteri per JP e HE
  ensurePhase0DailyIntro(db, 'ja', todayStr);
  ensurePhase0DailyIntro(db, 'he', todayStr);

  return db;
}

export function normalizeDB(raw) {
  const todayStr = getTodayISO();
  const base = createInitialDB(todayStr);
  if (!raw || typeof raw !== 'object' || !raw.languages) {
    return base;
  }

  const merged = {
    version: raw.version || 1,
    last_updated: raw.last_updated || new Date().toISOString(),
    languages: {}
  };

  for (const code of LANGUAGE_ORDER) {
    const incoming = raw.languages[code];
    const fallback = base.languages[code];
    if (!incoming) {
      merged.languages[code] = fallback;
      continue;
    }
    merged.languages[code] = {
      profile: {
        ...fallback.profile,
        ...(incoming.profile || {})
      },
      items: Array.isArray(incoming.items) ? incoming.items : fallback.items,
      error_log: Array.isArray(incoming.error_log) ? incoming.error_log.slice(0, 10) : [],
      daily_cache: incoming.daily_cache && typeof incoming.daily_cache === 'object' ? incoming.daily_cache : {}
    };
  }

  return merged;
}

export function loadLocalDB() {
  try {
    const raw = localStorage.getItem(DB_STORAGE_KEY);
    if (!raw) {
      const fresh = createInitialDB();
      saveLocalDB(fresh);
      return fresh;
    }
    const parsed = JSON.parse(raw);
    return normalizeDB(parsed);
  } catch (err) {
    console.warn('Errore lettura DB locale, rigenero:', err);
    const fresh = createInitialDB();
    saveLocalDB(fresh);
    return fresh;
  }
}

export function saveLocalDB(db, touchTimestamp = true) {
  if (touchTimestamp) {
    db.last_updated = new Date().toISOString();
  }
  localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(db));
  return db;
}

// ============================================================================
// FASE 0 — AUTO-INTRODUZIONE 2 CARATTERI/GIORNO E SBLOCCO AL 90%
// ============================================================================

export function ensurePhase0DailyIntro(db, langCode, todayStr = getTodayISO(), force = false) {
  const meta = LANGUAGES[langCode];
  const langState = db.languages[langCode];
  if (!meta?.hasPhase0 || !langState || !langState.profile.active || langState.profile.phase0_completed) {
    return { introduced: [] };
  }

  if (!force && langState.profile.last_phase0_intro_date === todayStr) {
    return { introduced: [] };
  }

  const alphabet = PHASE0_ALPHABETS[langCode] || [];
  const existingChars = new Set(
    langState.items
      .filter((it) => it.type === 'character')
      .map((it) => it.prompt_l2)
  );

  const remaining = alphabet.filter((entry) => !existingChars.has(entry.char));
  const toIntroduce = remaining.slice(0, 2);

  const created = toIntroduce.map((entry, idx) => {
    const id = `phase0_${langCode}_${langState.profile.phase0_introduced_count + idx + 1}_${Date.now()}`;
    return {
      id,
      type: 'character',
      script: entry.script,
      prompt_l2: entry.char,
      prompt_l2_annotated: entry.char,
      prompt_it: entry.romaji,
      phonetic: entry.romaji,
      hint: `${entry.script} · ${entry.hint}`,
      example_l2: entry.ex || '',
      example_it: '',
      concept_tag: `phase0_${entry.script.toLowerCase()}`,
      distractors: [],
      repetitions: 0,
      interval: 0,
      ease_factor: 2.5,
      difficulty_tier: 1,
      next_review: todayStr,
      last_review: null,
      lapses: 0,
      correct_count: 0,
      total_count: 0
    };
  });

  if (created.length > 0) {
    langState.items.push(...created);
    langState.profile.phase0_introduced_count = existingChars.size + created.length;
    langState.profile.last_phase0_intro_date = todayStr;
  }

  return { introduced: created };
}

export function getPhase0Status(langState, langCode) {
  const alphabet = PHASE0_ALPHABETS[langCode] || [];
  const charItems = (langState.items || []).filter((it) => it.type === 'character');
  const totalReviews = charItems.reduce((acc, it) => acc + (it.total_count || 0), 0);
  const totalCorrect = charItems.reduce((acc, it) => acc + (it.correct_count || 0), 0);
  const accuracy = totalReviews > 0 ? Math.round((totalCorrect / totalReviews) * 100) : 0;
  const minReviewsToUnlock = 10;

  return {
    completed: Boolean(langState.profile.phase0_completed),
    introduced: charItems.length,
    total: alphabet.length,
    totalReviews,
    accuracy,
    minReviewsToUnlock,
    readyToUnlock: totalReviews >= minReviewsToUnlock && accuracy >= 90
  };
}

// ============================================================================
// ALGORITMO SM-2 A 4 LIVELLI + MASTERY-GATING + CURRICOLO A SPIRALE
// ============================================================================

export function computeDifficultyTier(interval, repetitions) {
  if (repetitions < 1 || interval < 3) return 1;
  if (interval < 14) return 2;
  if (interval < 30) return 3;
  return 4;
}

export function getMasteryGateStatus(masteryScore) {
  if (masteryScore < 70) {
    return {
      mode: 'remediation',
      badge: 'Recupero (< 70%)',
      tone: 'danger',
      canAdvance: false,
      description: 'Mastery sotto il 70%: nuova teoria sospesa, lezione mirata sugli errori recenti.'
    };
  }
  if (masteryScore < 80) {
    return {
      mode: 'consolidation',
      badge: 'Consolidamento (70–79%)',
      tone: 'warning',
      canAdvance: false,
      description: 'Tra 70% e 79%: consolida gli item SRS per superare l’80% e sbloccare nuova teoria.'
    };
  }
  return {
    mode: 'advance',
    badge: 'Avanzamento (≥ 80%)',
    tone: 'success',
    canAdvance: true,
    description: 'Mastery solida: pronto per un nuovo modulo del curricolo a spirale.'
  };
}

export function recomputeMasteryScore(langState) {
  const recent = langState.profile.recent_results || [];
  if (recent.length === 0) {
    return langState.profile.mastery_score ?? 85;
  }
  const recentCorrect = recent.filter(Boolean).length;
  const recentAcc = (recentCorrect / recent.length) * 100;

  const reviewedItems = (langState.items || []).filter((it) => (it.total_count || 0) > 0);
  if (reviewedItems.length === 0) {
    return Math.round(recentAcc);
  }
  const totalCorrect = reviewedItems.reduce((s, it) => s + (it.correct_count || 0), 0);
  const totalCount = reviewedItems.reduce((s, it) => s + (it.total_count || 0), 0);
  const overallAcc = totalCount > 0 ? (totalCorrect / totalCount) * 100 : recentAcc;

  // Peso 70% finestra recente (ultime 20 risposte) + 30% storico complessivo
  const score = Math.round(recentAcc * 0.7 + overallAcc * 0.3);
  return Math.max(0, Math.min(100, score));
}

/**
 * Aggiorna un item SRS secondo SM-2 e ritorna il riepilogo della revisione.
 * @param {object} db
 * @param {string} langCode
 * @param {string} itemId
 * @param {number} quality - 1 (Non ricordo), 3 (Difficile), 4 (Bene), 5 (Facile)
 * @param {string} todayStr
 */
export function reviewItem(db, langCode, itemId, quality, todayStr = getTodayISO()) {
  const langState = db.languages[langCode];
  if (!langState) return null;

  const item = langState.items.find((it) => it.id === itemId);
  if (!item) return null;

  const prevTier = item.difficulty_tier || 1;
  const isSuccess = quality >= 3;

  item.total_count = (item.total_count || 0) + 1;
  if (isSuccess) {
    item.correct_count = (item.correct_count || 0) + 1;
  }

  let ef = typeof item.ease_factor === 'number' ? item.ease_factor : 2.5;
  let reps = item.repetitions || 0;
  let interval = item.interval || 0;

  if (!isSuccess) {
    reps = 0;
    interval = 1;
    item.lapses = (item.lapses || 0) + 1;

    // Registra nell'error_log (max 10 ultimi errori)
    langState.error_log = langState.error_log || [];
    langState.error_log.unshift({
      item_id: item.id,
      prompt_l2: stripRubyMarkup(item.prompt_l2),
      prompt_it: item.prompt_it,
      concept_tag: item.concept_tag || item.type || 'generale',
      date: todayStr,
      timestamp: new Date().toISOString()
    });
    if (langState.error_log.length > 10) {
      langState.error_log = langState.error_log.slice(0, 10);
    }
  } else {
    if (reps === 0) {
      interval = quality === 5 ? 3 : 1;
    } else if (reps === 1) {
      interval = quality === 3 ? 4 : quality === 5 ? 8 : 6;
    } else {
      const modifier = quality === 3 ? 0.8 : quality === 5 ? 1.3 : 1.0;
      interval = Math.max(interval + 1, Math.round(interval * ef * modifier));
    }
    reps += 1;
  }

  ef = Math.max(1.3, Number((ef + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02))).toFixed(2)));

  item.repetitions = reps;
  item.interval = interval;
  item.ease_factor = ef;
  item.last_review = todayStr;
  item.next_review = addDaysISO(todayStr, interval);
  item.difficulty_tier = computeDifficultyTier(interval, reps);

  // Aggiorna finestra risultati recenti e Mastery Score
  langState.profile.recent_results = langState.profile.recent_results || [];
  langState.profile.recent_results.push(isSuccess);
  if (langState.profile.recent_results.length > 20) {
    langState.profile.recent_results = langState.profile.recent_results.slice(-20);
  }
  langState.profile.mastery_score = recomputeMasteryScore(langState);

  // Controllo sblocco automatico Fase 0 (JP / HE) al 90% di accuratezza
  let phase0JustUnlocked = false;
  if (LANGUAGES[langCode]?.hasPhase0 && !langState.profile.phase0_completed) {
    const p0 = getPhase0Status(langState, langCode);
    if (p0.readyToUnlock) {
      langState.profile.phase0_completed = true;
      langState.profile.level = 'Livello 0 — Grammatica sbloccata';
      phase0JustUnlocked = true;
    }
  }

  saveLocalDB(db);

  return {
    item,
    prevTier,
    newTier: item.difficulty_tier,
    interval,
    masteryScore: langState.profile.mastery_score,
    phase0JustUnlocked
  };
}

/**
 * Estrae i top 3 errori/concetti ricorrenti dall'error_log per il Curricolo a Spirale.
 */
export function getTopWeakConcepts(langState, limit = 3) {
  const log = langState?.error_log || [];
  if (log.length === 0) return [];

  const freq = new Map();
  for (const entry of log) {
    const key = entry.concept_tag || entry.prompt_l2;
    const label = entry.prompt_l2 ? `${entry.concept_tag}: ${entry.prompt_l2}` : key;
    const prev = freq.get(key) || { key, label, count: 0 };
    prev.count += 1;
    freq.set(key, prev);
  }

  return Array.from(freq.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, limit)
    .map((entry) => entry.label);
}

// ============================================================================
// COSTRUZIONE CODE QUIZ SRS (RAGGRUPPATE PER LINGUA, MAI MESCOLATE)
// ============================================================================

export function getDueItemsForLang(langState, todayStr = getTodayISO(), includeErrorLog = false) {
  if (!langState || !langState.profile.active) return [];

  const errorIds = new Set((langState.error_log || []).map((e) => e.item_id));
  const due = (langState.items || []).filter((item) => {
    const isDue = !item.next_review || item.next_review <= todayStr;
    if (isDue) return true;
    if (includeErrorLog && errorIds.has(item.id)) return true;
    return false;
  });

  // Priorità: errori recenti > più scaduti > tier più basso
  return due.sort((a, b) => {
    const errA = errorIds.has(a.id) ? 1 : 0;
    const errB = errorIds.has(b.id) ? 1 : 0;
    if (errA !== errB) return errB - errA;

    const overA = daysBetweenISO(a.next_review || todayStr, todayStr);
    const overB = daysBetweenISO(b.next_review || todayStr, todayStr);
    if (overA !== overB) return overB - overA;

    return (a.difficulty_tier || 1) - (b.difficulty_tier || 1);
  });
}

/**
 * Restituisce i gruppi di quiz divisi rigorosamente per lingua (mai mescolati).
 * @param {object} db
 * @param {'lampo'|'standard'|'deep'} studyMode
 * @param {object} options - { focusLang, isSundayBuffer, todayStr, singleLangOnly }
 */
export function buildQuizGroups(db, studyMode, options = {}) {
  const {
    focusLang = null,
    isSundayBuffer = false,
    todayStr = getTodayISO(),
    singleLangOnly = false
  } = options;

  const limitPerLang = studyMode === 'lampo' ? 2 : isSundayBuffer ? 6 : 5;

  // Ordine delle lingue: se c'è focusLang, mettila per prima; poi le altre attive in ordine settimanale
  let langList = LANGUAGE_ORDER.filter((code) => db.languages[code]?.profile?.active);
  if (singleLangOnly && focusLang) {
    langList = langList.filter((code) => code === focusLang);
  } else if (focusLang && langList.includes(focusLang)) {
    langList = [focusLang, ...langList.filter((c) => c !== focusLang)];
  }

  const groups = [];
  for (const code of langList) {
    // Assicura introduzione Fase 0 se dovuta
    ensurePhase0DailyIntro(db, code, todayStr);
    const due = getDueItemsForLang(db.languages[code], todayStr, isSundayBuffer);
    if (due.length > 0) {
      groups.push({
        langCode: code,
        items: due.slice(0, limitPerLang)
      });
    }
  }

  return groups;
}

/**
 * Genera 4 opzioni (1 corretta + 3 distrattori) per gli esercizi Livello 1 (Scelta multipla).
 */
export function buildMultipleChoiceOptions(langState, item, langCode) {
  const correct = item.prompt_it;
  const pool = new Set();

  // 1. Distrattori salvati sull'item (es. generati da Gemini o starter)
  if (Array.isArray(item.distractors)) {
    for (const d of item.distractors) {
      if (d && d !== correct) pool.add(d);
    }
  }

  // 2. Altri item dello stesso tipo nella stessa lingua
  for (const other of langState.items || []) {
    if (pool.size >= 3) break;
    if (other.id !== item.id && other.type === item.type && other.prompt_it && other.prompt_it !== correct) {
      pool.add(other.prompt_it);
    }
  }

  // 3. Se carattere di Fase 0, pesca dal dataset alfabeto completo
  if (item.type === 'character' && PHASE0_ALPHABETS[langCode]) {
    const alphabet = PHASE0_ALPHABETS[langCode];
    const shuffledAlpha = [...alphabet].sort(() => Math.random() - 0.5);
    for (const entry of shuffledAlpha) {
      if (pool.size >= 3) break;
      if (entry.romaji !== correct) pool.add(entry.romaji);
    }
  }

  // 4. Fallback da qualsiasi altro item della lingua
  for (const other of langState.items || []) {
    if (pool.size >= 3) break;
    if (other.id !== item.id && other.prompt_it && other.prompt_it !== correct) {
      pool.add(other.prompt_it);
    }
  }

  // 5. Fallback generici se la lingua ha pochissimi item
  const genericFallback = ['non presente nel glossario', 'espressione temporale', 'termine astratto'];
  for (const fb of genericFallback) {
    if (pool.size >= 3) break;
    if (fb !== correct) pool.add(fb);
  }

  const options = [correct, ...Array.from(pool).slice(0, 3)];
  // Fisher-Yates shuffle
  for (let i = options.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [options[i], options[j]] = [options[j], options[i]];
  }
  return options;
}

/**
 * Per il Livello 4 (30+ gg): abbina una regola grammaticale e un vocabolo della stessa lingua
 * per formare un esercizio di frase combinata.
 */
export function buildTier4Combination(langState, currentItem) {
  const items = langState?.items || [];
  if (currentItem.type === 'grammar') {
    const vocabPartner = items.find((it) => it.id !== currentItem.id && it.type === 'vocab');
    return {
      ruleItem: currentItem,
      vocabItem: vocabPartner || null
    };
  }
  const grammarPartner = items.find((it) => it.id !== currentItem.id && it.type === 'grammar');
  return {
    ruleItem: grammarPartner || null,
    vocabItem: currentItem
  };
}

/**
 * Integra i nuovi item (1 regola grammaticale + 5-7 vocaboli) generati da Gemini
 * nel database locale evitando duplicati.
 */
export function ingestLessonIntoDB(db, langCode, lesson, todayStr = getTodayISO()) {
  const langState = db.languages[langCode];
  if (!langState || !lesson) return { addedCount: 0 };

  // Salva nella cache giornaliera per la data odierna
  langState.daily_cache = langState.daily_cache || {};
  langState.daily_cache[todayStr] = {
    ...lesson,
    generated_at: new Date().toISOString()
  };

  // Mantieni al massimo le ultime 14 lezioni in cache per tenere leggero il Gist JSON
  const cacheKeys = Object.keys(langState.daily_cache).sort();
  if (cacheKeys.length > 14) {
    for (const oldKey of cacheKeys.slice(0, cacheKeys.length - 14)) {
      delete langState.daily_cache[oldKey];
    }
  }

  // Aggiorna ultimi argomenti per il contesto minimale
  if (lesson.topic_title) {
    langState.profile.recent_topics = langState.profile.recent_topics || [];
    if (!langState.profile.recent_topics.includes(lesson.topic_title)) {
      langState.profile.recent_topics.push(lesson.topic_title);
      if (langState.profile.recent_topics.length > 10) {
        langState.profile.recent_topics = langState.profile.recent_topics.slice(-10);
      }
    }
  }

  const existingNormalized = new Set(
    langState.items.map((it) => normalizeAnswer(stripRubyMarkup(it.prompt_l2), langCode))
  );

  let addedCount = 0;

  // 1. Aggiungi la regola grammaticale come item SRS (Curricolo a Spirale)
  if (lesson.grammar_rule && lesson.grammar_rule.title) {
    const ruleKey = normalizeAnswer(lesson.grammar_rule.prompt_l2 || lesson.grammar_rule.title, langCode);
    if (!existingNormalized.has(ruleKey)) {
      langState.items.push({
        id: `gram_${langCode}_${Date.now()}_${addedCount}`,
        type: 'grammar',
        prompt_l2: lesson.grammar_rule.prompt_l2 || lesson.grammar_rule.title,
        prompt_l2_annotated: lesson.grammar_rule.prompt_l2 || lesson.grammar_rule.title,
        prompt_it: lesson.grammar_rule.prompt_it || lesson.grammar_rule.explanation,
        phonetic: lesson.grammar_rule.phonetic || '',
        hint: lesson.grammar_rule.contrastive_tip || lesson.grammar_rule.title,
        example_l2: lesson.grammar_rule.example_l2 || '',
        example_it: lesson.grammar_rule.example_it || '',
        concept_tag: lesson.grammar_rule.concept_tag || lesson.topic_title || 'grammatica',
        distractors: Array.isArray(lesson.grammar_rule.distractors) ? lesson.grammar_rule.distractors : [],
        repetitions: 0,
        interval: 0,
        ease_factor: 2.5,
        difficulty_tier: 1,
        next_review: todayStr,
        last_review: null,
        lapses: 0,
        correct_count: 0,
        total_count: 0
      });
      existingNormalized.add(ruleKey);
      addedCount += 1;
    }
  }

  // 2. Aggiungi i 5-7 vocaboli/item SRS
  if (Array.isArray(lesson.vocab_items)) {
    for (const v of lesson.vocab_items) {
      if (!v || !v.prompt_l2 || !v.prompt_it) continue;
      const key = normalizeAnswer(stripRubyMarkup(v.prompt_l2), langCode);
      if (existingNormalized.has(key)) continue;

      langState.items.push({
        id: `voc_${langCode}_${Date.now()}_${addedCount}`,
        type: v.type === 'character' ? 'character' : 'vocab',
        prompt_l2: v.prompt_l2,
        prompt_l2_annotated: v.prompt_l2_annotated || v.prompt_l2,
        prompt_it: v.prompt_it,
        phonetic: v.phonetic || '',
        hint: v.hint || '',
        example_l2: v.example_l2 || '',
        example_it: v.example_it || '',
        concept_tag: v.concept_tag || lesson.topic_title || 'lessico',
        distractors: Array.isArray(v.distractors) ? v.distractors : [],
        repetitions: 0,
        interval: 0,
        ease_factor: 2.5,
        difficulty_tier: 1,
        next_review: todayStr,
        last_review: null,
        lapses: 0,
        correct_count: 0,
        total_count: 0
      });
      existingNormalized.add(key);
      addedCount += 1;
    }
  }

  saveLocalDB(db);
  return { addedCount };
}
