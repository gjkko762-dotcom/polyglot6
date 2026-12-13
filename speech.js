/**
 * Polyglot6 — Modulo Audio & Speaking (Fase 2 · Web Speech API)
 * - TTS (window.speechSynthesis) con codici lingua precisi e velocità 1.0x / 0.75x
 * - STT (SpeechRecognition / webkitSpeechRecognition) con confronto trascrizione
 *   e calcolo percentuale di accuratezza, più fallback sicuro se non supportato.
 */

import { stripNiqqud, stripRubyMarkup, levenshteinDistance } from './srs.js';

export const SPEECH_LANG_MAP = {
  en: 'en-US',
  de: 'de-DE',
  es: 'es-ES',
  fr: 'fr-FR',
  ja: 'ja-JP',
  he: 'he-IL'
};

const TTS_RATE_STORAGE_KEY = 'polyglot6_tts_rate_v1';

// ============================================================================
// 1. TTS (WINDOW.SPEECHSYNTHESIS) + VELOCITÀ 1.0x / 0.75x
// ============================================================================

export function loadTtsRate() {
  try {
    const val = parseFloat(localStorage.getItem(TTS_RATE_STORAGE_KEY));
    return val === 0.75 ? 0.75 : 1.0;
  } catch {
    return 1.0;
  }
}

export function saveTtsRate(rate) {
  const safe = Number(rate) === 0.75 ? 0.75 : 1.0;
  try {
    localStorage.setItem(TTS_RATE_STORAGE_KEY, String(safe));
  } catch {
    // ignora errori storage
  }
  return safe;
}

export function isTtsSupported() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
}

/**
 * Rileva le voci disponibili sul dispositivo mappandole sui 6 codici lingua.
 */
export function detectVoicesByLang() {
  const map = {};
  for (const code of Object.keys(SPEECH_LANG_MAP)) {
    map[code] = null;
  }

  if (!isTtsSupported()) return map;

  const voices = window.speechSynthesis.getVoices() || [];
  if (voices.length === 0) return map;

  for (const [code, bcp47] of Object.entries(SPEECH_LANG_MAP)) {
    const target = bcp47.toLowerCase();
    const prefix = target.split('-')[0];
    const altPrefix = code === 'he' ? 'iw' : null;
    map[code] =
      voices.find((v) => v.lang.toLowerCase() === target) ||
      voices.find((v) => v.lang.toLowerCase().startsWith(prefix)) ||
      (altPrefix ? voices.find((v) => v.lang.toLowerCase().startsWith(altPrefix)) : null) ||
      null;
  }
  return map;
}

/**
 * Riproduce un testo nella lingua target alla velocità scelta (1.0x o 0.75x).
 */
export function speakText(rawText, langCode, voiceMap, rate = 1.0) {
  if (!isTtsSupported() || !rawText) return false;

  const bcp47 = SPEECH_LANG_MAP[langCode] || 'en-US';
  const voice = voiceMap?.[langCode] || null;
  const cleanText = stripRubyMarkup(rawText).trim();
  if (!cleanText) return false;

  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(cleanText);
    if (voice) {
      utter.voice = voice;
      utter.lang = voice.lang || bcp47;
    } else {
      utter.lang = bcp47;
    }
    utter.rate = Number(rate) === 0.75 ? 0.75 : 1.0;
    window.speechSynthesis.speak(utter);
    return true;
  } catch {
    return false;
  }
}

// ============================================================================
// 2. STT (SPEECHRECOGNITION / WEBKITSPEECHRECOGNITION) + CONFRONTO ACCURATEZZA
// ============================================================================

function getRecognitionConstructor() {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

export function isSpeechRecognitionSupported() {
  return Boolean(getRecognitionConstructor());
}

/**
 * Normalizza testo per confronto pronuncia (ignora punteggiatura, maiuscole,
 * spazi doppi, Furigana markup e vocali Niqqud).
 */
export function normalizeForSpeechCompare(text, langCode) {
  let clean = stripRubyMarkup(String(text || ''));
  if (langCode === 'he') {
    clean = stripNiqqud(clean);
  }
  // Rimuove punteggiatura latina, giapponese, ebraica e simboli non alfabetici/numerici
  clean = clean
    .toLowerCase()
    .replace(/[\p{P}\p{S}]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // Per il giapponese, gli spazi spesso variano tra trascrizione STT e testo target
  if (langCode === 'ja') {
    clean = clean.replace(/\s+/g, '');
  }
  return clean;
}

/**
 * Calcola la percentuale di accuratezza (0-100) confrontando la trascrizione
 * vocale con il testo atteso (supporta anche candidati separati da "/").
 */
export function computePronunciationAccuracy(transcript, expectedText, langCode) {
  const spokenNorm = normalizeForSpeechCompare(transcript, langCode);
  if (!spokenNorm) {
    return { accuracy: 0, spokenNorm: '', expectedNorm: '', tier: 'danger', label: 'Nessun parlato rilevato' };
  }

  const rawCandidates = [
    expectedText,
    ...String(expectedText || '').split('/').map((s) => s.trim())
  ].filter(Boolean);

  let bestAccuracy = 0;
  let bestExpectedNorm = normalizeForSpeechCompare(expectedText, langCode);

  for (const candidate of rawCandidates) {
    const expNorm = normalizeForSpeechCompare(candidate, langCode);
    if (!expNorm) continue;
    if (spokenNorm === expNorm) {
      bestAccuracy = 100;
      bestExpectedNorm = expNorm;
      break;
    }
    const dist = levenshteinDistance(spokenNorm, expNorm);
    const maxLen = Math.max(spokenNorm.length, expNorm.length);
    const acc = maxLen > 0 ? Math.max(0, Math.round((1 - dist / maxLen) * 100)) : 0;
    if (acc > bestAccuracy) {
      bestAccuracy = acc;
      bestExpectedNorm = expNorm;
    }
  }

  let tier = 'danger';
  let label = 'Riprova più lentamente';
  if (bestAccuracy >= 85) {
    tier = 'success';
    label = 'Ottima pronuncia!';
  } else if (bestAccuracy >= 65) {
    tier = 'warning';
    label = 'Buona, affina qualche suono';
  }

  return {
    accuracy: bestAccuracy,
    spokenNorm,
    expectedNorm: bestExpectedNorm,
    tier,
    label
  };
}

let activeRecognition = null;

export function stopSpeechRecognition() {
  if (activeRecognition) {
    try {
      activeRecognition.abort();
    } catch {
      // ignora
    }
    activeRecognition = null;
  }
}

/**
 * Avvia una singola sessione di ascolto microfono per la lingua target.
 * Gestisce tutti gli errori senza generare eccezioni in console.
 */
export function startSpeechRecognition({ langCode, expectedText, onStart, onResult, onError, onEnd }) {
  const RecognitionCtor = getRecognitionConstructor();
  if (!RecognitionCtor) {
    onError?.('Riconoscimento vocale non supportato su questo browser.');
    onEnd?.();
    return false;
  }

  stopSpeechRecognition();

  try {
    const recognition = new RecognitionCtor();
    activeRecognition = recognition;
    recognition.lang = SPEECH_LANG_MAP[langCode] || 'en-US';
    recognition.interimResults = false;
    recognition.maxAlternatives = 3;
    recognition.continuous = false;

    let handledResult = false;

    recognition.onstart = () => {
      onStart?.();
    };

    recognition.onresult = (event) => {
      handledResult = true;
      const resultList = event.results?.[0];
      if (!resultList || resultList.length === 0) {
        onError?.('Nessuna parola riconosciuta. Riprova parlando chiaramente.');
        return;
      }

      // Valuta fino a 3 alternative STT e prende quella con accuratezza migliore
      let bestTranscript = resultList[0].transcript || '';
      let bestEval = computePronunciationAccuracy(bestTranscript, expectedText, langCode);

      for (let i = 1; i < resultList.length; i++) {
        const altText = resultList[i].transcript || '';
        const altEval = computePronunciationAccuracy(altText, expectedText, langCode);
        if (altEval.accuracy > bestEval.accuracy) {
          bestTranscript = altText;
          bestEval = altEval;
        }
      }

      onResult?.({
        transcript: bestTranscript,
        ...bestEval
      });
    };

    recognition.onerror = (event) => {
      const code = event?.error || 'unknown';
      const messages = {
        'not-allowed': 'Permesso microfono negato. Abilitalo nelle impostazioni del browser.',
        'service-not-allowed': 'Servizio vocale non consentito dal browser.',
        'no-speech': 'Nessun audio rilevato. Avvicinati al microfono e riprova.',
        'audio-capture': 'Nessun microfono rilevato sul dispositivo.',
        'network': 'Errore di rete del servizio di riconoscimento vocale.',
        'language-not-supported': `Riconoscimento vocale non disponibile per ${SPEECH_LANG_MAP[langCode] || langCode}.`,
        'aborted': ''
      };
      const msg = messages[code] ?? 'Impossibile completare il riconoscimento vocale.';
      if (msg) onError?.(msg);
    };

    recognition.onend = () => {
      if (activeRecognition === recognition) {
        activeRecognition = null;
      }
      if (!handledResult) {
        // Fine naturale senza risultato (gestito già da onerror o stop manuale)
      }
      onEnd?.();
    };

    recognition.start();
    return true;
  } catch {
    activeRecognition = null;
    onError?.('Impossibile avviare il microfono su questo browser.');
    onEnd?.();
    return false;
  }
}
