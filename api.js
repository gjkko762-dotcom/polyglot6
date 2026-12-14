/**
 * Polyglot6 — Client Gemini API (Strict JSON Mode + Ottimizzazione Token)
 * Invia SOLO contesto minimale (lingua, livello, ultimi 3 argomenti, top 3 errori)
 * per generare 1 modulo atomico al giorno salvato in daily_cache.
 */

import { LANGUAGES, getMasteryGateStatus, getTopWeakConcepts } from './srs.js';

const LESSON_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    topic_title: { type: 'STRING' },
    mode: { type: 'STRING' },
    summary: { type: 'STRING' },
    grammar_rule: {
      type: 'OBJECT',
      properties: {
        title: { type: 'STRING' },
        explanation: { type: 'STRING' },
        contrastive_tip: { type: 'STRING' },
        prompt_l2: { type: 'STRING' },
        prompt_it: { type: 'STRING' },
        phonetic: { type: 'STRING' },
        example_l2: { type: 'STRING' },
        example_it: { type: 'STRING' },
        concept_tag: { type: 'STRING' },
        distractors: {
          type: 'ARRAY',
          items: { type: 'STRING' }
        }
      },
      required: [
        'title',
        'explanation',
        'contrastive_tip',
        'prompt_l2',
        'prompt_it',
        'phonetic',
        'example_l2',
        'example_it',
        'concept_tag',
        'distractors'
      ]
    },
    examples: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          l2: { type: 'STRING' },
          l2_annotated: { type: 'STRING' },
          phonetic: { type: 'STRING' },
          it: { type: 'STRING' },
          note: { type: 'STRING' }
        },
        required: ['l2', 'l2_annotated', 'phonetic', 'it', 'note']
      }
    },
    vocab_items: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          prompt_l2: { type: 'STRING' },
          prompt_l2_annotated: { type: 'STRING' },
          prompt_it: { type: 'STRING' },
          phonetic: { type: 'STRING' },
          hint: { type: 'STRING' },
          example_l2: { type: 'STRING' },
          example_it: { type: 'STRING' },
          concept_tag: { type: 'STRING' },
          distractors: {
            type: 'ARRAY',
            items: { type: 'STRING' }
          }
        },
        required: [
          'prompt_l2',
          'prompt_l2_annotated',
          'prompt_it',
          'phonetic',
          'hint',
          'example_l2',
          'example_it',
          'concept_tag',
          'distractors'
        ]
      }
    }
  },
  required: ['topic_title', 'mode', 'summary', 'grammar_rule', 'examples', 'vocab_items']
};

const DIALOGUE_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    scenario: { type: 'STRING' },
    turns: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          speaker: { type: 'STRING' },
          l2: { type: 'STRING' },
          l2_annotated: { type: 'STRING' },
          phonetic: { type: 'STRING' },
          it: { type: 'STRING' }
        },
        required: ['speaker', 'l2', 'l2_annotated', 'phonetic', 'it']
      }
    },
    comprehension_question: { type: 'STRING' },
    model_answer: { type: 'STRING' }
  },
  required: ['scenario', 'turns', 'comprehension_question', 'model_answer']
};

function getLanguageSpecificInstruction(langCode, phase0Completed) {
  switch (langCode) {
    case 'de':
      return 'Tedesco (Livello 0): abbina SEMPRE ogni sostantivo al suo articolo determinativo (der/die/das) e segnala genere e posizione del verbo (V2/finale).';
    case 'ja':
      if (!phase0Completed) {
        return 'Giapponese (FASE 0 ALFABETI): NON introdurre grammatica complessa né kanji senza lettura. Concentrati su lettura di sillabe Hiragana/Katakana e parole semplicissime in kana. Se usi eventuali kanji, annotali rigorosamente come [漢字|かんじ] in prompt_l2_annotated e l2_annotated. Includi sempre romaji in phonetic.';
      }
      return 'Giapponese: per ogni kanji usa la notazione [漢字|かんじ] in prompt_l2_annotated e l2_annotated (per renderizzare i Furigana con <ruby>), e inserisci sempre la trascrizione romaji in phonetic.';
    case 'es':
      return 'Spagnolo (A1 passivo per madrelingua italiano): usa un approccio contrastivo mirato con l’italiano (falsi amici, preposizioni por/para/a, irregolari e pronuncia).';
    case 'en':
      return 'Inglese (B1 → focus B2): evita nozioni elementari; concentrati su phrasal verbs, collocazioni autentiche, sfumature sintattiche e registro B2.';
    case 'he':
      if (!phase0Completed) {
        return 'Ebraico (FASE 0 ALFABETI): NON introdurre coniugazioni complesse. Concentrati sulla lettura di sillabe/parole brevi con Alef-Bet e vocali Niqqud complete. Inserisci SEMPRE le vocali Niqqud in prompt_l2_annotated e l2_annotated, e una trascrizione fonetica latina chiarissima in phonetic.';
      }
      return 'Ebraico moderno (RTL): inserisci SEMPRE le vocali Niqqud in prompt_l2_annotated e l2_annotated (e la forma senza Niqqud in prompt_l2/l2), con trascrizione fonetica chiara in phonetic.';
    case 'fr':
      return 'Francese (A1 latente): riattivazione rapida di ortografia, consonanti mute, vocali nasali e pronuncia, marcando esplicitamente le differenze dallo spagnolo per evitare interferenze.';
    default:
      return '';
  }
}

function buildMinimalContextPayload(langCode, langState) {
  const meta = LANGUAGES[langCode];
  const gate = getMasteryGateStatus(langState.profile.mastery_score ?? 85);
  const weakConcepts = getTopWeakConcepts(langState, 3);
  const recentTopics = (langState.profile.recent_topics || []).slice(-3);

  let lessonMode = 'theory';
  if (meta.hasPhase0 && !langState.profile.phase0_completed) {
    lessonMode = 'phase0_alphabet';
  } else if (gate.mode === 'remediation') {
    lessonMode = 'remediation';
  } else if (gate.mode === 'consolidation') {
    lessonMode = 'consolidation';
  }

  return {
    lingua: `${meta.name} (${meta.short})`,
    livello: langState.profile.level || meta.initialLevel,
    mastery_score: langState.profile.mastery_score ?? 85,
    fase0_completata: Boolean(langState.profile.phase0_completed),
    modalita_lezione: lessonMode,
    ultimi_3_argomenti: recentTopics,
    top_3_errori_ricorrenti: weakConcepts
  };
}

const PRIMARY_GEMINI_MODEL = 'gemini-3.5-flash-lite';
const FALLBACK_GEMINI_MODEL = 'gemini-3.8-flash';
const FALLBACK_STATUSES = new Set([404, 429, 503]);
const RETRY_503_DELAY_MS = 2000;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function resolvePrimaryModel(model) {
  const trimmed = (model || '').trim();
  if (!trimmed || trimmed === 'gemini-2.5-flash-lite' || trimmed === 'gemini-2.5-flash') {
    return PRIMARY_GEMINI_MODEL;
  }
  return trimmed;
}

async function postGeminiModel({ apiKey, modelName, payload }) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelName)}:generateContent?key=${encodeURIComponent(apiKey.trim())}`;
  return fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
}

async function callGeminiStrictJSON({ apiKey, model, systemPrompt, userPrompt, schema }) {
  if (!apiKey || !apiKey.trim()) {
    throw new Error('Chiave Gemini API mancante. Configurala nelle Impostazioni.');
  }
  if (!navigator.onLine) {
    throw new Error('Sei offline: la generazione AI richiede connessione (i quiz SRS restano disponibili offline).');
  }

  const payload = {
    system_instruction: {
      parts: [{ text: systemPrompt }]
    },
    contents: [
      {
        role: 'user',
        parts: [{ text: userPrompt }]
      }
    ],
    generationConfig: {
      temperature: 0.65,
      responseMimeType: 'application/json',
      responseSchema: schema
    }
  };

  let activeModel = resolvePrimaryModel(model);
  let response = await postGeminiModel({ apiKey, modelName: activeModel, payload });
  const primaryStatus = response.status;

  // Fallback automatico su gemini-3.8-flash se gemini-3.5-flash-lite risponde 404, 429 o 503
  if (!response.ok && activeModel === PRIMARY_GEMINI_MODEL && FALLBACK_STATUSES.has(primaryStatus)) {
    console.warn(`Gemini ${PRIMARY_GEMINI_MODEL} ha risposto HTTP ${primaryStatus}: fallback automatico su ${FALLBACK_GEMINI_MODEL}.`);
    activeModel = FALLBACK_GEMINI_MODEL;
    response = await postGeminiModel({ apiKey, modelName: activeModel, payload });

    // Se entrambi i modelli restituiscono 503, esegue 1 retry automatico dopo 2 secondi
    if (primaryStatus === 503 && !response.ok && response.status === 503) {
      console.warn(`Entrambi i modelli Gemini hanno risposto HTTP 503: nuovo tentativo tra ${RETRY_503_DELAY_MS / 1000}s.`);
      await sleep(RETRY_503_DELAY_MS);
      response = await postGeminiModel({ apiKey, modelName: activeModel, payload });
    }
  }

  if (!response.ok) {
    let detail = `HTTP ${response.status}`;
    try {
      const errJson = await response.json();
      if (errJson?.error?.message) {
        detail = errJson.error.message;
      }
    } catch {
      // ignora parse error
    }
    throw new Error(`Errore Gemini API (${response.status}): ${detail}`);
  }

  const data = await response.json();
  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) {
    throw new Error('Risposta vuota da Gemini API. Riprova con "Rigenera".');
  }

  try {
    return JSON.parse(rawText);
  } catch {
    // Fallback se il modello avvolge comunque in code fence
    const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    return JSON.parse(cleaned);
  }
}

/**
 * Genera 1 modulo atomico di teoria giornaliera (1 regola + 3 esempi + 5–7 item SRS).
 */
export async function generateDailyTheory({ langCode, langState, settings }) {
  const meta = LANGUAGES[langCode];
  if (!meta) throw new Error(`Lingua non supportata: ${langCode}`);

  const minimalContext = buildMinimalContextPayload(langCode, langState);
  const langRules = getLanguageSpecificInstruction(langCode, langState.profile.phase0_completed);

  const systemPrompt = [
    'Sei un tutor linguistico d’élite per uno studente madrelingua italiano.',
    'Genera SEMPRE contenuti sintetici, ad alta densità didattica e 100% conformi allo schema JSON richiesto.',
    'Scrivi spiegazioni, note e prompt_it in italiano chiaro e conciso.',
    'Regola del Curricolo a Spirale: se top_3_errori_ricorrenti non è vuoto, integra FORZATAMENTE quei concetti deboli negli esempi.',
    'Regola Mastery-Gating: se modalita_lezione è "remediation", sospendi nuovi argomenti e crea una lezione di recupero mirata sugli errori; se è "consolidation", consolida l’ultimo argomento senza avanzare troppo.',
    'Produci esattamente 3 esempi e tra 5 e 7 vocab_items, ciascuno con 3 distractors plausibili in italiano (diversi dalla risposta corretta).',
    langRules
  ].join('\n');

  const userPrompt = `Genera il modulo di studio giornaliero atomico usando SOLO questo contesto minimale:\n${JSON.stringify(minimalContext, null, 2)}`;

  const lesson = await callGeminiStrictJSON({
    apiKey: settings.gemini_api_key,
    model: settings.gemini_model,
    systemPrompt,
    userPrompt,
    schema: LESSON_RESPONSE_SCHEMA
  });

  // Validazione minima della risposta
  if (!lesson || !lesson.grammar_rule || !Array.isArray(lesson.vocab_items) || lesson.vocab_items.length === 0) {
    throw new Error('Struttura JSON incompleta ricevuta da Gemini. Clicca "Rigenera".');
  }

  lesson.mode = minimalContext.modalita_lezione;
  return lesson;
}

/**
 * Modalità Deep (30 min): genera un breve mini-dialogo contestuale basato sulla teoria del giorno.
 */
export async function generateDeepMiniDialogue({ langCode, langState, todayTopic, settings }) {
  const meta = LANGUAGES[langCode];
  const langRules = getLanguageSpecificInstruction(langCode, langState.profile.phase0_completed);
  const minimalContext = {
    lingua: `${meta.name} (${meta.short})`,
    livello: langState.profile.level || meta.initialLevel,
    argomento_oggi: todayTopic || 'conversazione quotidiana',
    top_3_errori: getTopWeakConcepts(langState, 3)
  };

  const systemPrompt = [
    'Crea un mini-dialogo realistico di 4–6 battute nella lingua target per la modalità Deep Study (30 min).',
    'Usa un registro naturale adatto al livello indicato, integrando l’argomento di oggi ed eventuali errori ricorrenti.',
    'Aggiungi 1 domanda finale di comprensione/produzione in italiano con risposta modello in L2.',
    langRules
  ].join('\n');

  const userPrompt = `Genera un mini-dialogo dal contesto:\n${JSON.stringify(minimalContext, null, 2)}`;

  return callGeminiStrictJSON({
    apiKey: settings.gemini_api_key,
    model: settings.gemini_model,
    systemPrompt,
    userPrompt,
    schema: DIALOGUE_RESPONSE_SCHEMA
  });
}

const EVALUATION_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    is_correct: { type: 'BOOLEAN' },
    verdict: { type: 'STRING' },
    feedback: { type: 'STRING' },
    corrected_l2: { type: 'STRING' }
  },
  required: ['is_correct', 'verdict', 'feedback', 'corrected_l2']
};

/**
 * Modalità Deep — Valutazione opzionale con Gemini di una risposta di produzione attiva.
 * Riutilizza callGeminiStrictJSON (gemini-3.5-flash-lite + fallback gemini-3.8-flash + retry 503).
 */
export async function evaluateDeepAnswer({ langCode, item, userAnswer, settings }) {
  const meta = LANGUAGES[langCode];
  if (!meta) throw new Error(`Lingua non supportata: ${langCode}`);
  if (!userAnswer || !userAnswer.trim()) {
    throw new Error('Scrivi prima una risposta da far valutare.');
  }

  const context = {
    lingua: `${meta.name} (${meta.short})`,
    tipo_carta: item.type || 'vocab',
    target_l2: item.prompt_l2,
    significato_it: item.prompt_it,
    contesto_esempio: item.example_l2 || '',
    risposta_utente: userAnswer.trim()
  };

  const systemPrompt = [
    'Sei un correttore linguistico sintetico per uno studente madrelingua italiano.',
    'Valuta la risposta scritta in L2 confrontandola con target_l2 e significato_it (accetta anche frasi complete corrette che usano la parola o la regola richiesta).',
    'Imposta verdict su "Corretto", "Quasi corretto" o "Errato".',
    'Scrivi feedback in italiano in MASSIMO 2 righe brevi (spiega subito l’eventuale errore grammaticale/ortografico o conferma la bontà della frase).',
    'In corrected_l2 inserisci la versione naturale/corretta in L2.'
  ].join('\n');

  const userPrompt = `Valuta questa risposta di produzione attiva:\n${JSON.stringify(context, null, 2)}`;

  return callGeminiStrictJSON({
    apiKey: settings.gemini_api_key,
    model: settings.gemini_model,
    systemPrompt,
    userPrompt,
    schema: EVALUATION_RESPONSE_SCHEMA
  });
}
