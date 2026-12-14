/**
 * Polyglot6 — Applicazione Principale (Fase 1 Core + Fase 2 Input & Speaking)
 * Mantiene intatti polyglot6_db.json, srs.js, api.js e sync.js.
 * Aggiunge: WanaKana (JP), Tastiera virtuale ebraica RTL (HE), TTS 1.0x/0.75x e STT con accuratezza.
 */

import {
  LANGUAGES,
  LANGUAGE_ORDER,
  WEEK_SCHEDULE,
  BUFFER_THEME,
  TIER_INFO,
  loadLocalDB,
  saveLocalDB,
  getTodayISO,
  ensurePhase0DailyIntro,
  getPhase0Status,
  getMasteryGateStatus,
  getTopWeakConcepts,
  getDueItemsForLang,
  buildQuizGroups,
  buildMultipleChoiceOptions,
  buildTier4Combination,
  reviewItem,
  ingestLessonIntoDB,
  stripNiqqud,
  renderRubyHtml,
  stripRubyMarkup,
  escapeHtml,
  checkProductionAnswer
} from './srs.js';

import { generateDailyTheory, generateDeepMiniDialogue, evaluateDeepAnswer } from './api.js';

import {
  loadSettings,
  saveSettings,
  hasPendingSync,
  pullFromGist,
  pushToGist
} from './sync.js';

import {
  isWanaKanaLoaded,
  syncWanaKanaBinding,
  renderHebrewKeyboardHtml,
  configureHebrewInputMode,
  applyHebrewKeyToInput
} from './input.js';

import {
  SPEECH_LANG_MAP,
  loadTtsRate,
  saveTtsRate,
  isTtsSupported,
  detectVoicesByLang,
  speakText as ttsSpeakText,
  isSpeechRecognitionSupported,
  startSpeechRecognition,
  stopSpeechRecognition
} from './speech.js';

import {
  recordDailyReview,
  renderStatsViewHtml,
  exportBackupJson,
  importBackupJsonFile
} from './stats.js';

const THEME_STORAGE_KEY = 'polyglot6_theme_v1';

function loadSavedTheme() {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // ignora errori storage
  }
  return 'light';
}

// ============================================================================
// STATO GLOBALE APPLICAZIONE
// ============================================================================

const state = {
  db: loadLocalDB(),
  settings: loadSettings(),
  todayISO: getTodayISO(),
  realDayOfWeek: new Date().getDay(),
  selectedDayOfWeek: new Date().getDay(),
  activeView: 'studio', // 'studio' | 'stats'
  theme: loadSavedTheme(), // 'light' | 'dark'
  studyMode: 'standard', // 'lampo' | 'standard' | 'deep'
  deepTab: 'dialogue', // 'dialogue' | 'speaking'
  showFurigana: true, // Toggle globale Furigana (<ruby>) per lezioni e quiz
  showNiqqud: true,
  // Stato Fase 2 — Input & Speaking (solo UI, non altera polyglot6_db.json)
  wanakanaEnabled: true,
  heKeyboardOpen: false,
  jpPracticeDraft: '',
  hePracticeDraft: '',
  ttsRate: loadTtsRate(), // 1.0 | 0.75
  voicesLoaded: false,
  availableVoices: {},
  sttSupported: isSpeechRecognitionSupported(),
  sttListeningKey: null,
  sttResults: {}, // { [key]: { transcript, accuracy, tier, label, error? } }
  speakingDrillIdx: 0,
  // Teoria, Dialogo, Quiz, Sync
  theoryLoading: false,
  theoryError: null,
  dialogueCache: {},
  dialogueLoading: false,
  dialogueError: null,
  dialogueShowModel: false,
  quizSession: null,
  syncState: 'idle',
  syncMessage: 'Solo locale'
};

// ============================================================================
// DOM REFERENCES
// ============================================================================

const dom = {
  ttsRateToggle: document.getElementById('tts-rate-toggle'),
  themeToggleBtn: document.getElementById('btn-theme-toggle'),
  syncBtn: document.getElementById('btn-sync-status'),
  syncDot: document.getElementById('sync-dot'),
  syncLabel: document.getElementById('sync-label'),
  openSettingsBtn: document.getElementById('btn-open-settings'),
  closeSettingsBtn: document.getElementById('btn-close-settings'),
  skipSettingsBtn: document.getElementById('btn-skip-settings'),
  settingsModal: document.getElementById('settings-modal'),
  settingsForm: document.getElementById('settings-form'),
  settingsLangSwitches: document.getElementById('settings-lang-switches'),
  inputGeminiKey: document.getElementById('input-gemini-key'),
  inputGeminiModel: document.getElementById('input-gemini-model'),
  inputGithubPat: document.getElementById('input-github-pat'),
  inputGistId: document.getElementById('input-gist-id'),
  manualSyncBtn: document.getElementById('btn-manual-sync'),
  exportBtn: document.getElementById('btn-export-json'),
  importInput: document.getElementById('input-import-json'),

  viewStudio: document.getElementById('view-studio'),
  viewStats: document.getElementById('view-stats'),

  weekStrip: document.getElementById('week-strip'),
  heroLangDot: document.getElementById('hero-lang-dot'),
  heroDayLabel: document.getElementById('hero-day-label'),
  heroLevelLabel: document.getElementById('hero-level-label'),
  heroTitle: document.getElementById('hero-title'),
  heroFocus: document.getElementById('hero-focus'),
  heroMetrics: document.getElementById('hero-metrics'),
  modeSegmented: document.getElementById('mode-segmented'),
  modeHint: document.getElementById('mode-hint'),

  theorySubtitle: document.getElementById('theory-subtitle'),
  theoryControls: document.getElementById('theory-controls'),
  theoryBody: document.getElementById('theory-body'),

  quizSubtitle: document.getElementById('quiz-subtitle'),
  quizControls: document.getElementById('quiz-controls'),
  quizBody: document.getElementById('quiz-body'),

  panelDeep: document.getElementById('panel-deep'),
  deepBody: document.getElementById('deep-body'),
  toastRegion: document.getElementById('toast-region')
};

// ============================================================================
// UTILITY: TOAST, TTS (1.0x/0.75x), STT (PARLA + ACCURATEZZA), SCRIPT HELPERS
// ============================================================================

function showToast(message, type = 'info') {
  const el = document.createElement('div');
  el.className = `toast ${type === 'error' ? 'is-error' : type === 'success' ? 'is-success' : ''}`;
  el.textContent = message;
  dom.toastRegion.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 200ms ease';
    setTimeout(() => el.remove(), 220);
  }, 3400);
}

function refreshVoices() {
  state.availableVoices = detectVoicesByLang();
  if (isTtsSupported()) {
    const rawVoices = window.speechSynthesis.getVoices() || [];
    state.voicesLoaded = rawVoices.length > 0;
  } else {
    state.voicesLoaded = false;
  }
}

function isVoiceAvailableFor(langCode) {
  if (!isTtsSupported()) return false;
  // Se l'elenco voci è stato caricato dal browser e manca la lingua, disabilita in modo pulito
  if (state.voicesLoaded) {
    return Boolean(state.availableVoices[langCode]);
  }
  return true;
}

function speakText(rawText, langCode) {
  if (!isVoiceAvailableFor(langCode)) return;
  ttsSpeakText(rawText, langCode, state.availableVoices, state.ttsRate);
}

function renderTtsRateControl() {
  if (!dom.ttsRateToggle) return;
  dom.ttsRateToggle.querySelectorAll('[data-tts-rate]').forEach((btn) => {
    const active = Number(btn.dataset.ttsRate) === state.ttsRate;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
}

function renderTtsButtonHtml(text, langCode) {
  const bcp47 = SPEECH_LANG_MAP[langCode] || LANGUAGES[langCode]?.speechLang || 'en-US';
  const available = isVoiceAvailableFor(langCode);
  const safeText = escapeHtml(stripRubyMarkup(text));
  const speedLabel = state.ttsRate === 0.75 ? '0.75x' : '1.0x';
  const title = available
    ? `Ascolta pronuncia (${bcp47} · ${speedLabel})`
    : `Voce ${bcp47} non disponibile sul dispositivo`;
  return `
    <button
      type="button"
      class="tts-btn"
      data-action="speak"
      data-lang="${langCode}"
      data-text="${safeText}"
      title="${escapeHtml(title)}"
      aria-label="${escapeHtml(title)}"
      ${available ? '' : 'disabled'}
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
        ${available ? '<path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path><path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path>' : '<line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line>'}
      </svg>
      <span>${available ? 'Ascolta' : 'No audio'}</span>
    </button>
  `;
}

/**
 * Pulsante microfono ("Parla") per modalità Standard e Deep con fallback sicuro
 * se SpeechRecognition non è supportato dal browser.
 */
function renderMicButtonHtml(expectedText, langCode, sttKey, showUnsupportedNotice = false) {
  const isListening = state.sttListeningKey === sttKey;
  const safeExpected = escapeHtml(stripRubyMarkup(expectedText));

  if (!state.sttSupported) {
    return `
      <button
        type="button"
        class="mic-btn"
        disabled
        title="Riconoscimento vocale non supportato da questo browser"
        aria-label="Microfono non supportato su questo browser"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <line x1="1" y1="1" x2="23" y2="23"></line>
          <path d="M9 9v3a3 3 0 0 0 5.12 2.12M15 9.34V4a3 3 0 0 0-5.94-.6"></path>
          <path d="M17 16.95A7 7 0 0 1 5 12v-2m14 0v2a7 7 0 0 1-.11 1.23"></path>
          <line x1="12" y1="19" x2="12" y2="23"></line>
          <line x1="8" y1="23" x2="16" y2="23"></line>
        </svg>
        <span>Parla</span>
      </button>
      ${showUnsupportedNotice ? '<span class="stt-unsupported-note">Microfono non supportato su questo browser</span>' : ''}
    `;
  }

  return `
    <button
      type="button"
      class="mic-btn ${isListening ? 'is-listening' : ''}"
      data-action="stt-listen"
      data-lang="${langCode}"
      data-expected="${safeExpected}"
      data-stt-key="${escapeHtml(sttKey)}"
      title="${isListening ? 'Ferma ascolto' : `Ripeti ad alta voce (${SPEECH_LANG_MAP[langCode] || langCode})`}"
      aria-pressed="${isListening ? 'true' : 'false'}"
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"></path>
        <path d="M19 10v2a7 7 0 0 1-14 0v-2"></path>
        <line x1="12" y1="19" x2="12" y2="23"></line>
        <line x1="8" y1="23" x2="16" y2="23"></line>
      </svg>
      <span>${isListening ? 'Ascolto…' : 'Parla'}</span>
    </button>
  `;
}

function renderSpeechFeedbackHtml(sttKey, langCode) {
  const res = state.sttResults[sttKey];
  if (!res) return '';

  if (res.error) {
    return `
      <div class="speech-result-box tone-danger" role="status">
        <div class="speech-result-head">
          <span>${escapeHtml(res.error)}</span>
        </div>
      </div>
    `;
  }

  return `
    <div class="speech-result-box tone-${res.tier}" role="status">
      <div class="speech-result-head">
        <span>${escapeHtml(res.label)}</span>
        <span class="speech-accuracy-pill">Accuratezza: ${res.accuracy}%</span>
      </div>
      <div class="speech-transcript">
        Rilevato: <strong ${langCode === 'he' ? 'dir="rtl" class="script-he"' : langCode === 'ja' ? 'class="script-ja"' : ''}>${escapeHtml(res.transcript)}</strong>
      </div>
    </div>
  `;
}

function handleStartStt({ langCode, expectedText, sttKey }) {
  if (!state.sttSupported) {
    showToast('Riconoscimento vocale non supportato su questo browser.', 'error');
    return;
  }

  // Se stava già ascoltando sullo stesso bottone, ferma
  if (state.sttListeningKey === sttKey) {
    stopSpeechRecognition();
    state.sttListeningKey = null;
    renderSpeechAffectedPanels();
    return;
  }

  state.sttListeningKey = sttKey;
  delete state.sttResults[sttKey];
  renderSpeechAffectedPanels();

  startSpeechRecognition({
    langCode,
    expectedText,
    onResult: (evaluation) => {
      state.sttResults[sttKey] = evaluation;
      renderSpeechAffectedPanels();
    },
    onError: (msg) => {
      state.sttResults[sttKey] = { error: msg };
      renderSpeechAffectedPanels();
    },
    onEnd: () => {
      if (state.sttListeningKey === sttKey) {
        state.sttListeningKey = null;
      }
      renderSpeechAffectedPanels();
    }
  });
}

function renderSpeechAffectedPanels() {
  renderTheoryPanel();
  renderQuizPanel();
  renderDeepPanel();
}

/**
 * Formatta un testo nella lingua target rispettando:
 * - Giapponese: <ruby> per Furigana + classe hide-furigana se aidsOff
 * - Ebraico: dir="rtl" + rimozione Niqqud se aidsOff
 */
function renderTargetTextHtml(annotatedText, plainText, langCode, showAids = true, extraClass = '') {
  const source = annotatedText || plainText || '';
  if (langCode === 'ja') {
    const rubyClass = `script-ja ${showAids ? '' : 'hide-furigana'} ${extraClass}`.trim();
    return `<span class="${rubyClass}" lang="ja">${renderRubyHtml(source)}</span>`;
  }
  if (langCode === 'he') {
    const displayed = showAids ? source : stripNiqqud(plainText || source);
    const heClass = `script-he ${extraClass}`.trim();
    return `<span class="${heClass}" dir="rtl" lang="he">${escapeHtml(displayed)}</span>`;
  }
  return `<span class="${extraClass}" lang="${langCode}">${escapeHtml(plainText || source)}</span>`;
}

/**
 * Collega WanaKana (JP) e configura inputmode RTL (HE) su tutti gli input attivi
 * appena renderizzati nel DOM.
 */
function bindPhase2Inputs() {
  document.querySelectorAll('[data-wanakana-input]').forEach((inputEl) => {
    syncWanaKanaBinding(inputEl, state.wanakanaEnabled);
  });

  document.querySelectorAll('[data-he-input]').forEach((inputEl) => {
    configureHebrewInputMode(inputEl, state.heKeyboardOpen);
  });
}

function getSelectedScheduleEntry() {
  return WEEK_SCHEDULE.find((s) => s.dayOfWeek === state.selectedDayOfWeek) || WEEK_SCHEDULE[0];
}

function getSelectedLangCode() {
  return getSelectedScheduleEntry().langCode;
}

function applyTheme(theme) {
  const safeTheme = theme === 'dark' ? 'dark' : 'light';
  state.theme = safeTheme;
  document.documentElement.dataset.theme = safeTheme;

  try {
    localStorage.setItem(THEME_STORAGE_KEY, safeTheme);
  } catch {
    // ignora errori storage
  }

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', safeTheme === 'dark' ? '#0F1115' : '#18181B');
  }

  if (dom.themeToggleBtn) {
    const isDark = safeTheme === 'dark';
    dom.themeToggleBtn.setAttribute('aria-label', isDark ? 'Attiva tema chiaro' : 'Attiva tema scuro');
    dom.themeToggleBtn.querySelector('.icon-moon')?.classList.toggle('is-hidden', isDark);
    dom.themeToggleBtn.querySelector('.icon-sun')?.classList.toggle('is-hidden', !isDark);
  }

  applyThemeAccent();
}

function applyThemeAccent() {
  const langCode = getSelectedLangCode();
  const theme = langCode ? LANGUAGES[langCode] : BUFFER_THEME;
  const root = document.documentElement;
  root.style.setProperty('--accent', theme.accent);

  if (state.theme === 'dark') {
    root.style.setProperty('--accent-soft', `color-mix(in srgb, ${theme.accent} 22%, #171B22)`);
    root.style.setProperty('--accent-ink', '#F4F5F7');
  } else {
    root.style.setProperty('--accent-soft', theme.accentSoft);
    root.style.setProperty('--accent-ink', theme.accentInk);
  }
}

function renderStatsPanel() {
  if (!dom.viewStats) return;
  dom.viewStats.innerHTML = renderStatsViewHtml(state.db, state.todayISO);
}

function setActiveView(viewName) {
  const next = viewName === 'stats' ? 'stats' : 'studio';
  if (state.activeView !== next) {
    stopSpeechRecognition();
    state.sttListeningKey = null;
  }
  state.activeView = next;

  dom.viewStudio?.classList.toggle('is-hidden', next !== 'studio');
  dom.viewStats?.classList.toggle('is-hidden', next !== 'stats');

  document.querySelectorAll('[data-view]').forEach((btn) => {
    const active = btn.dataset.view === next;
    btn.classList.toggle('is-active', active);
    if (active) btn.setAttribute('aria-current', 'page');
    else btn.removeAttribute('aria-current');
  });

  if (next === 'stats') {
    renderStatsPanel();
  }
}

// ============================================================================
// SYNC STATUS & GITHUB GIST ORCHESTRATION
// ============================================================================

function updateSyncIndicator(syncState, message) {
  state.syncState = syncState;
  state.syncMessage = message;
  dom.syncLabel.textContent = message;
  dom.syncDot.className = 'sync-dot';
  if (syncState === 'synced') dom.syncDot.classList.add('is-synced');
  else if (syncState === 'syncing') dom.syncDot.classList.add('is-syncing');
  else if (syncState === 'queued') dom.syncDot.classList.add('is-queued');
  else if (syncState === 'error') dom.syncDot.classList.add('is-error');
}

async function runStartupPull() {
  const settings = loadSettings();
  if (!settings.github_pat) {
    updateSyncIndicator('idle', 'Solo locale');
    return;
  }
  if (!navigator.onLine) {
    updateSyncIndicator('queued', hasPendingSync() ? 'Offline - Sync in coda' : 'Offline');
    return;
  }

  updateSyncIndicator('syncing', 'Sincronizzazione…');
  try {
    const res = await pullFromGist(state.db);
    if (res.status === 'pulled' && res.db) {
      state.db = res.db;
      ensureAllPhase0Daily();
      renderAll();
      showToast('Database aggiornato dal GitHub Gist privato.', 'success');
    }
    if (res.status === 'unconfigured') {
      updateSyncIndicator('idle', 'Solo locale');
    } else if (res.status === 'offline_queued' || res.status === 'offline') {
      updateSyncIndicator('queued', res.message);
    } else {
      updateSyncIndicator('synced', res.message || 'Sincronizzato');
    }
  } catch (err) {
    console.error('Sync startup error:', err);
    updateSyncIndicator('error', 'Errore Sync');
    showToast(err.message, 'error');
  }
}

async function runPushSync(silentIfUnconfigured = true) {
  const settings = loadSettings();
  if (!settings.github_pat) {
    updateSyncIndicator('idle', 'Solo locale');
    if (!silentIfUnconfigured) {
      showToast('Configura un GitHub PAT con permesso "gist" nelle Impostazioni per sincronizzare.');
    }
    return;
  }

  if (!navigator.onLine) {
    updateSyncIndicator('queued', 'Offline - Sync in coda');
    return;
  }

  updateSyncIndicator('syncing', 'Sincronizzazione…');
  try {
    const res = await pushToGist(state.db);
    if (res.status === 'offline_queued') {
      updateSyncIndicator('queued', res.message);
    } else if (res.status === 'created') {
      state.settings = loadSettings();
      updateSyncIndicator('synced', 'Sincronizzato');
      showToast(`Sincronizzato su Gist (nuovo ID: ${res.gistId.slice(0, 8)}…)`, 'success');
    } else if (res.status === 'pushed') {
      updateSyncIndicator('synced', 'Sincronizzato');
      showToast('Sincronizzato su Gist.', 'success');
    }
  } catch (err) {
    console.error('Sync push error:', err);
    updateSyncIndicator('error', 'Errore Sync');
    showToast(err.message, 'error');
  }
}

function ensureAllPhase0Daily() {
  const introMessages = [];
  for (const code of ['ja', 'he']) {
    const res = ensurePhase0DailyIntro(state.db, code, state.todayISO);
    if (res.introduced.length > 0) {
      introMessages.push(`${LANGUAGES[code].name}: +${res.introduced.length} nuovi caratteri Fase 0`);
    }
  }
  if (introMessages.length > 0) {
    saveLocalDB(state.db);
    showToast(introMessages.join(' · '));
  }
}

// ============================================================================
// RENDER: CALENDARIO SETTIMANALE & HERO
// ============================================================================

function renderWeekStrip() {
  const html = WEEK_SCHEDULE.map((slot) => {
    const isSelected = slot.dayOfWeek === state.selectedDayOfWeek;
    const isToday = slot.dayOfWeek === state.realDayOfWeek;
    const lang = slot.langCode ? LANGUAGES[slot.langCode] : null;
    const langState = slot.langCode ? state.db.languages[slot.langCode] : null;
    const isPaused = Boolean(langState && !langState.profile.active);

    const accent = lang ? lang.accent : BUFFER_THEME.accent;
    const accentSoft = lang ? lang.accentSoft : BUFFER_THEME.accentSoft;
    const accentInk = lang ? lang.accentInk : BUFFER_THEME.accentInk;

    let metaText = 'Ripasso';
    if (slot.isBuffer) {
      const totalErrors = LANGUAGE_ORDER.reduce((sum, c) => {
        const ls = state.db.languages[c];
        return sum + (ls?.profile?.active ? (ls.error_log?.length || 0) : 0);
      }, 0);
      metaText = totalErrors > 0 ? `${totalErrors} errori` : 'Buffer SRS';
    } else if (isPaused) {
      metaText = 'In pausa';
    } else {
      const dueCount = getDueItemsForLang(langState, state.todayISO).length;
      metaText = dueCount > 0 ? `${dueCount} da fare` : 'In pari';
    }

    return `
      <button
        type="button"
        class="day-card ${isSelected ? 'is-selected' : ''} ${isPaused ? 'is-paused' : ''}"
        role="tab"
        aria-selected="${isSelected ? 'true' : 'false'}"
        data-day="${slot.dayOfWeek}"
        style="--card-accent:${accent};--card-accent-soft:${accentSoft};--card-accent-ink:${accentInk};"
      >
        <div class="day-card-top">
          <span class="day-short">${slot.dayShort}</span>
          ${isToday ? '<span class="today-dot">Oggi</span>' : ''}
        </div>
        <div class="day-lang-row">
          <span class="lang-dot" aria-hidden="true"></span>
          <span class="day-lang-code">${lang ? lang.short : BUFFER_THEME.short}</span>
        </div>
        <span class="day-card-meta">${escapeHtml(metaText)}</span>
      </button>
    `;
  }).join('');

  dom.weekStrip.innerHTML = html;
}

function renderHero() {
  const slot = getSelectedScheduleEntry();
  const langCode = slot.langCode;

  if (!langCode) {
    dom.heroDayLabel.textContent = slot.dayName;
    dom.heroLevelLabel.textContent = 'Smaltimento settimanale';
    dom.heroTitle.textContent = BUFFER_THEME.name;
    dom.heroFocus.textContent = BUFFER_THEME.focus;

    const totalDue = LANGUAGE_ORDER.reduce((sum, c) => {
      const ls = state.db.languages[c];
      return sum + (ls?.profile?.active ? getDueItemsForLang(ls, state.todayISO, true).length : 0);
    }, 0);
    const totalErrors = LANGUAGE_ORDER.reduce((sum, c) => {
      const ls = state.db.languages[c];
      return sum + (ls?.profile?.active ? (ls.error_log?.length || 0) : 0);
    }, 0);

    dom.heroMetrics.innerHTML = `
      <span class="metric-chip tone-accent">Zero teoria nuova</span>
      <span class="metric-chip">${totalDue} item prioritari in coda</span>
      <span class="metric-chip ${totalErrors > 0 ? 'tone-warning' : 'tone-success'}">${totalErrors} errori in log settimanale</span>
    `;
  } else {
    const meta = LANGUAGES[langCode];
    const langState = state.db.languages[langCode];
    const mastery = langState.profile.mastery_score ?? 85;
    const gate = getMasteryGateStatus(mastery);
    const dueCount = getDueItemsForLang(langState, state.todayISO).length;
    const totalItems = langState.items.length;

    dom.heroDayLabel.textContent = slot.dayName;
    dom.heroLevelLabel.textContent = langState.profile.level || meta.initialLevel;
    dom.heroTitle.textContent = meta.name;
    dom.heroFocus.textContent = meta.focus;

    let phase0Chip = '';
    if (meta.hasPhase0) {
      const p0 = getPhase0Status(langState, langCode);
      phase0Chip = p0.completed
        ? '<span class="metric-chip tone-success">Fase 0 completata · Grammatica attiva</span>'
        : `<span class="metric-chip tone-accent">Fase 0 Alfabeto: ${p0.introduced}/${p0.total} · Acc. ${p0.accuracy}%</span>`;
    }

    const pausedChip = !langState.profile.active
      ? '<span class="metric-chip tone-warning">Lingua in pausa</span>'
      : '';

    dom.heroMetrics.innerHTML = `
      <span class="metric-chip tone-${gate.tone}">Mastery ${mastery}% · ${gate.badge}</span>
      <span class="metric-chip">${totalItems} item in DB · ${dueCount} in scadenza</span>
      ${phase0Chip}
      ${pausedChip}
    `;
  }

  dom.modeSegmented.querySelectorAll('.mode-btn').forEach((btn) => {
    const active = btn.dataset.mode === state.studyMode;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-checked', active ? 'true' : 'false');
  });

  const hints = {
    lampo: 'Solo Quiz SRS prioritario (max 2 item/lingua attiva). Zero chiamate API.',
    standard: '1 modulo teoria atomica + Quiz SRS raggruppati + ascolto/pronuncia.',
    deep: 'Stessa teoria di Standard + esercizi di produzione attiva (IT → L2) e valutazione Gemini opzionale.'
  };
  dom.modeHint.textContent = hints[state.studyMode];
}

// ============================================================================
// RENDER: PANNELLO TEORIA DEL GIORNO (+ PALESTRA INPUT JP / HE FASE 2)
// ============================================================================

function renderPhase0Banner(langCode, langState) {
  const meta = LANGUAGES[langCode];
  if (!meta?.hasPhase0 || langState.profile.phase0_completed) return '';

  const p0 = getPhase0Status(langState, langCode);
  const charItems = langState.items.filter((it) => it.type === 'character');
  const recentChars = charItems.slice(-6);
  const pct = Math.min(100, Math.round((p0.accuracy / 90) * 100));

  return `
    <div class="phase0-banner">
      <div class="phase0-top">
        <span class="phase0-title">
          Fase 0 Alfabeti (${langCode === 'ja' ? 'Hiragana / Katakana' : 'Alef-Bet + Niqqud'}) — 2 nuovi caratteri/giorno
        </span>
        <button type="button" class="chip-btn" data-action="intro-phase0-extra" data-lang="${langCode}">
          +2 caratteri ora
        </button>
      </div>
      <div class="progress-track" aria-label="Progresso verso il 90% di accuratezza Fase 0">
        <div class="progress-fill" style="width:${pct}%"></div>
      </div>
      <small>
        Introdotti: <strong>${p0.introduced}/${p0.total}</strong> ·
        Risposte alfabeto: <strong>${p0.totalReviews}/${p0.minReviewsToUnlock}</strong> minime ·
        Accuratezza: <strong>${p0.accuracy}%</strong> (grammatica sbloccata automaticamente al <strong>90%</strong>).
      </small>
      <div class="phase0-chars">
        ${recentChars.map((c) => `
          <span class="char-tile">
            <strong ${langCode === 'he' ? 'dir="rtl" class="script-he"' : 'class="script-ja"'}>${escapeHtml(c.prompt_l2)}</strong>
            <span>${escapeHtml(c.phonetic)}</span>
          </span>
        `).join('')}
      </div>
    </div>
  `;
}

/**
 * Palestra di scrittura rapida per Giapponese (WanaKana) ed Ebraico (Tastiera RTL),
 * così sono utilizzabili subito anche durante Fase 0 / Livello 1 oltre che nei quiz Tier 3-4.
 */
function renderScriptPracticeBox(langCode) {
  if (langCode === 'ja') {
    const wkReady = isWanaKanaLoaded();
    return `
      <div class="script-practice-box">
        <div class="script-practice-head">
          <span class="script-practice-title">Pratica scrittura Kana (Romaji → Hiragana/Katakana)</span>
          <button
            type="button"
            class="chip-btn ${state.wanakanaEnabled ? 'is-active' : ''}"
            id="btn-toggle-wanakana-theory"
            data-action="toggle-wanakana"
            ${wkReady ? '' : 'title="WanaKana non caricato (offline senza cache)"'}
          >
            WanaKana: ${state.wanakanaEnabled ? 'ON' : 'OFF'}
          </button>
        </div>
        <div class="input-with-tool">
          <input
            type="text"
            id="jp-practice-input"
            class="prod-input script-ja"
            data-wanakana-input="true"
            data-draft-key="jpPracticeDraft"
            value="${escapeHtml(state.jpPracticeDraft)}"
            placeholder="${state.wanakanaEnabled ? 'Digita in romaji (es. nihongo / KATAKANA)…' : 'WanaKana disattivo — scrittura libera…'}"
            autocomplete="off"
            autocapitalize="off"
            spellcheck="false"
          />
          ${renderTtsButtonHtml(state.jpPracticeDraft || 'にほんご', 'ja')}
        </div>
      </div>
    `;
  }

  if (langCode === 'he') {
    return `
      <div class="script-practice-box">
        <div class="script-practice-head">
          <span class="script-practice-title">Pratica scrittura Ebraico (RTL)</span>
          <button
            type="button"
            class="chip-btn ${state.heKeyboardOpen ? 'is-active' : ''}"
            id="btn-toggle-he-kb-theory"
            data-action="toggle-he-keyboard"
            aria-expanded="${state.heKeyboardOpen ? 'true' : 'false'}"
          >
            Tastiera עברית
          </button>
        </div>
        <div class="input-with-tool">
          <input
            type="text"
            id="he-practice-input"
            class="prod-input script-he"
            dir="rtl"
            lang="he"
            data-he-input="true"
            data-draft-key="hePracticeDraft"
            value="${escapeHtml(state.hePracticeDraft)}"
            placeholder="כתוב בעברית…"
            autocomplete="off"
            autocapitalize="off"
            spellcheck="false"
          />
        </div>
        ${state.heKeyboardOpen ? renderHebrewKeyboardHtml('he-practice-input') : ''}
      </div>
    `;
  }

  return '';
}

function renderTheoryPanel() {
  const slot = getSelectedScheduleEntry();
  const langCode = slot.langCode;

  const controls = [];

  if (langCode === 'ja') {
    controls.push(`
      <button type="button" id="btn-global-furigana" class="chip-btn ${state.showFurigana ? 'is-active' : ''}" data-action="toggle-furigana" title="Mostra/nascondi Furigana nelle lezioni e nei quiz">
        Furigana: ${state.showFurigana ? 'ON' : 'OFF'}
      </button>
    `);
  } else if (langCode === 'he') {
    controls.push(`
      <button type="button" id="btn-global-niqqud" class="chip-btn ${state.showNiqqud ? 'is-active' : ''}" data-action="toggle-niqqud">
        Niqqud: ${state.showNiqqud ? 'ON' : 'OFF'}
      </button>
    `);
  }

  // Caso 1: Domenica Buffer SRS
  if (slot.isBuffer || !langCode) {
    dom.theorySubtitle.textContent = 'Domenica — Zero teoria nuova';
    dom.theoryControls.innerHTML = '';

    const allErrors = [];
    for (const code of LANGUAGE_ORDER) {
      const ls = state.db.languages[code];
      if (!ls?.profile?.active) continue;
      for (const err of ls.error_log || []) {
        allErrors.push({ langCode: code, ...err });
      }
    }

    dom.theoryBody.innerHTML = `
      <div class="empty-state">
        <h3>Giornata Buffer SRS</h3>
        <p>Nessun nuovo argomento grammaticale oggi: dedica la sessione allo smaltimento degli arretrati e degli errori accumulati durante la settimana nel pannello Quiz SRS.</p>
      </div>
      ${allErrors.length > 0 ? `
        <h3 class="section-label">Errori recenti della settimana (${allErrors.length})</h3>
        <div class="vocab-list">
          ${allErrors.slice(0, 10).map((e) => `
            <div class="vocab-row">
              <div class="vocab-row-top">
                <span class="vocab-l2">${renderTargetTextHtml(e.prompt_l2, e.prompt_l2, e.langCode, true)}</span>
                <div class="speech-actions">
                  ${renderTtsButtonHtml(e.prompt_l2, e.langCode)}
                  <span class="tier-badge">${LANGUAGES[e.langCode].short}</span>
                </div>
              </div>
              <span class="vocab-it">${escapeHtml(e.prompt_it)}</span>
              <span class="vocab-phonetic">Concetto: ${escapeHtml(e.concept_tag)}</span>
            </div>
          `).join('')}
        </div>
      ` : '<p class="panel-subtitle" style="margin-top:14px;">Ottimo lavoro: nessun errore recente nel registro settimanale.</p>'}
    `;
    return;
  }

  const meta = LANGUAGES[langCode];
  const langState = state.db.languages[langCode];
  const cachedLesson = langState.daily_cache?.[state.todayISO] || null;
  const gate = getMasteryGateStatus(langState.profile.mastery_score ?? 85);
  const allowStt = state.studyMode === 'standard' || state.studyMode === 'deep';

  dom.theorySubtitle.textContent = `${meta.name} · ${state.todayISO} · ${cachedLesson ? 'In cache locale' : '1 chiamata API/giorno'}`;

  // Caso 2: Modalità Lampo (5 min -> zero API)
  if (state.studyMode === 'lampo') {
    dom.theoryControls.innerHTML = controls.join('');
    dom.theoryBody.innerHTML = `
      ${renderPhase0Banner(langCode, langState)}
      ${renderScriptPracticeBox(langCode)}
      <div class="empty-state">
        <h3>Modalità Lampo attiva (5 min)</h3>
        <p>Per massimizzare la velocità, la modalità Lampo disattiva la generazione AI e concentra tutto sul Quiz SRS urgente (max 2 item per lingua attiva).</p>
        <div>
          <button type="button" class="btn-secondary" data-action="switch-mode" data-mode="standard">
            Passa a Standard (15 min) per la teoria
          </button>
        </div>
      </div>
    `;
    bindPhase2Inputs();
    return;
  }

  // Caso 3: Lingua in pausa
  if (!langState.profile.active) {
    dom.theoryControls.innerHTML = '';
    dom.theoryBody.innerHTML = `
      <div class="empty-state">
        <h3>${meta.name} è attualmente in pausa</h3>
        <p>Riattiva questa lingua nelle Impostazioni per generare lezioni giornaliere e includerla nei quiz SRS.</p>
        <div>
          <button type="button" class="btn-secondary" data-action="open-settings">Apri Impostazioni</button>
        </div>
      </div>
    `;
    return;
  }

  if (cachedLesson) {
    controls.push(`
      <button type="button" class="chip-btn" id="btn-regenerate-theory" data-action="generate-theory" data-force="true" ${state.theoryLoading ? 'disabled' : ''}>
        ${state.theoryLoading ? '<span class="spinner"></span>' : ''} Rigenera
      </button>
    `);
  }
  dom.theoryControls.innerHTML = controls.join('');

  const errorBanner = state.theoryError
    ? `
      <div class="error-box" role="alert" style="margin-bottom:14px;">
        <strong>Impossibile generare la lezione:</strong>
        <span>${escapeHtml(state.theoryError)}</span>
        <div>
          <button type="button" class="btn-secondary btn-sm" data-action="generate-theory" data-force="true">Rigenera</button>
          <button type="button" class="btn-ghost btn-sm" data-action="open-settings">Verifica chiavi API</button>
        </div>
      </div>
    `
    : '';

  // Caso 4: Nessuna lezione ancora generata oggi
  if (!cachedLesson) {
    const weak = getTopWeakConcepts(langState, 3);
    const recent = (langState.profile.recent_topics || []).slice(-3);

    dom.theoryBody.innerHTML = `
      ${renderPhase0Banner(langCode, langState)}
      ${renderScriptPracticeBox(langCode)}
      ${errorBanner}
      <div class="empty-state">
        <h3>${gate.mode === 'remediation' ? 'Lezione di Recupero consigliata' : `Modulo atomico di oggi — ${meta.name}`}</h3>
        <p>${escapeHtml(gate.description)}</p>
        <div class="context-preview">
          <span class="metric-chip">Contesto minimale inviato</span>
          <span class="metric-chip">Livello: ${escapeHtml(langState.profile.level)}</span>
          <span class="metric-chip">Argomenti recenti: ${recent.length > 0 ? escapeHtml(recent.join(', ')) : 'nessuno'}</span>
          <span class="metric-chip">Weak concepts: ${weak.length > 0 ? escapeHtml(weak.join(' · ')) : 'nessun errore'}</span>
        </div>
        <div>
          <button type="button" class="btn-primary" id="btn-generate-theory" data-action="generate-theory" ${state.theoryLoading ? 'disabled' : ''}>
            ${state.theoryLoading ? '<span class="spinner"></span> Generazione con Gemini…' : 'Genera teoria di oggi (1 chiamata API)'}
          </button>
        </div>
      </div>
    `;
    bindPhase2Inputs();
    return;
  }

  // Caso 5: Lezione del giorno presente in daily_cache
  const showAids = langCode === 'ja' ? state.showFurigana : langCode === 'he' ? state.showNiqqud : true;
  const modeLabelMap = {
    theory: 'Nuova Teoria',
    remediation: 'Lezione di Recupero',
    consolidation: 'Consolidamento',
    phase0_alphabet: 'Fase 0 Alfabeto'
  };
  const modeBadge = modeLabelMap[cachedLesson.mode] || 'Teoria';

  dom.theoryBody.innerHTML = `
    ${renderPhase0Banner(langCode, langState)}
    ${renderScriptPracticeBox(langCode)}
    ${errorBanner}
    <div class="lesson-header-row">
      <h3 class="lesson-topic">${escapeHtml(cachedLesson.topic_title)}</h3>
      <span class="metric-chip tone-accent">${escapeHtml(modeBadge)}</span>
    </div>
    ${cachedLesson.summary ? `<p class="lesson-summary">${escapeHtml(cachedLesson.summary)}</p>` : ''}

    <div class="rule-block">
      <h4>${escapeHtml(cachedLesson.grammar_rule?.title || 'Regola del giorno')}</h4>
      <p>${escapeHtml(cachedLesson.grammar_rule?.explanation || '')}</p>
      ${cachedLesson.grammar_rule?.contrastive_tip ? `<p class="rule-tip"><strong>Focus pratico:</strong> ${escapeHtml(cachedLesson.grammar_rule.contrastive_tip)}</p>` : ''}
    </div>

    <h4 class="section-label">Esempi in contesto (Curricolo a Spirale)</h4>
    <div class="example-list">
      ${(cachedLesson.examples || []).map((ex, idx) => {
        const sttKey = `theory_${langCode}_ex_${idx}`;
        return `
          <div class="example-item">
            <div class="example-top">
              <div class="example-l2">
                ${renderTargetTextHtml(ex.l2_annotated || ex.l2, ex.l2, langCode, showAids)}
              </div>
              <div class="speech-actions">
                ${renderTtsButtonHtml(ex.l2, langCode)}
                ${allowStt ? renderMicButtonHtml(ex.l2, langCode, sttKey, idx === 0 && !state.sttSupported) : ''}
              </div>
            </div>
            <div class="example-phonetic">${escapeHtml(ex.phonetic || '')}</div>
            <div class="example-it">${escapeHtml(ex.it || '')}</div>
            ${ex.note ? `<div class="example-note">${escapeHtml(ex.note)}</div>` : ''}
            ${allowStt ? renderSpeechFeedbackHtml(sttKey, langCode) : ''}
          </div>
        `;
      }).join('')}
    </div>

    <h4 class="section-label">Item salvati nel DB SRS (${(cachedLesson.vocab_items || []).length} vocaboli + 1 regola)</h4>
    <div class="vocab-list">
      ${(cachedLesson.vocab_items || []).map((v) => `
        <div class="vocab-row">
          <div class="vocab-row-top">
            <span class="vocab-l2">${renderTargetTextHtml(v.prompt_l2_annotated || v.prompt_l2, v.prompt_l2, langCode, showAids)}</span>
            ${renderTtsButtonHtml(v.prompt_l2, langCode)}
          </div>
          <span class="vocab-phonetic">${escapeHtml(v.phonetic || '')}</span>
          <span class="vocab-it">${escapeHtml(v.prompt_it || '')}</span>
        </div>
      `).join('')}
    </div>
  `;
  bindPhase2Inputs();
}

// ============================================================================
// RENDER: PANNELLO QUIZ SRS LOCALE (100% OFFLINE + FASE 2 INPUT & SPEAKING)
// ============================================================================

function predictNextIntervalLabel(item, quality) {
  const reps = item.repetitions || 0;
  const interval = item.interval || 0;
  const ef = typeof item.ease_factor === 'number' ? item.ease_factor : 2.5;
  if (quality < 3) return '1g';
  if (reps === 0) return quality === 5 ? '3g' : '1g';
  if (reps === 1) return quality === 3 ? '4g' : quality === 5 ? '8g' : '6g';
  const mod = quality === 3 ? 0.8 : quality === 5 ? 1.3 : 1.0;
  return `${Math.max(interval + 1, Math.round(interval * ef * mod))}g`;
}

function renderQuizPanel() {
  const slot = getSelectedScheduleEntry();
  const focusLang = slot.langCode;

  if (state.quizSession) {
    renderActiveQuizStage();
    return;
  }

  dom.quizControls.innerHTML = '<span class="metric-chip tone-success">100% Offline</span>';

  const groups = buildQuizGroups(state.db, state.studyMode, {
    focusLang,
    isSundayBuffer: Boolean(slot.isBuffer),
    todayStr: state.todayISO
  });

  const totalDueCards = groups.reduce((acc, g) => acc + g.items.length, 0);
  const focusGroup = focusLang ? groups.find((g) => g.langCode === focusLang) : null;
  const isDeep = state.studyMode === 'deep';

  if (totalDueCards === 0 || (isDeep && focusLang && !focusGroup)) {
    const emptyTitle = isDeep
      ? 'Nessuna scadenza oggi per la modalità Deep'
      : 'Tutti gli item SRS sono in pari';
    const emptyDesc = isDeep
      ? `Hai già completato le carte in scadenza oggi (${state.todayISO}). Puoi avviare subito una Pratica libera Deep (5 carte prioritarie in produzione attiva).`
      : `Hai completato tutte le revisioni in scadenza per oggi (${state.todayISO}). Puoi generare una nuova lezione di teoria oppure fare un ripasso extra.`;
    dom.quizBody.innerHTML = `
      <div class="empty-state">
        <h3>${emptyTitle}</h3>
        <p>${emptyDesc}</p>
        <div class="queue-actions">
          ${isDeep
            ? '<button type="button" class="btn-primary" id="btn-start-deep-free" data-action="start-deep-free">Avvia Pratica libera Deep (5 carte)</button>'
            : '<button type="button" class="btn-secondary" data-action="start-free-review">Ripasso libero (senza scadenza)</button>'}
        </div>
      </div>
    `;
    return;
  }

  dom.quizBody.innerHTML = `
    <div class="queue-overview">
      <p class="panel-subtitle" style="margin:0;">
        ${isDeep
          ? 'Modalità <strong>DEEP</strong>: produzione attiva scritta (IT → L2) senza scelta multipla né aiuti automatici, con valutazione Gemini opzionale.'
          : `Coda di oggi in modalità <strong>${state.studyMode.toUpperCase()}</strong>: gli item sono divisi in blocchi sequenziali per lingua (mai mescolati tra loro).`}
      </p>

      <div class="queue-lang-list">
        ${groups.map((g) => {
          const meta = LANGUAGES[g.langCode];
          const ls = state.db.languages[g.langCode];
          const tiers = isDeep
            ? 'Produzione attiva'
            : `Livelli: ${[...new Set(g.items.map((it) => `L${it.difficulty_tier || 1}`))].join(', ')}`;
          return `
            <div class="queue-lang-row">
              <div class="queue-lang-left">
                <span class="lang-dot" style="background:${meta.accent}"></span>
                <div>
                  <div class="queue-lang-name">${meta.name} (${meta.short})</div>
                  <div class="queue-lang-meta">Mastery ${ls.profile.mastery_score}% · ${tiers}</div>
                </div>
              </div>
              <span class="queue-count">${g.items.length} ${g.items.length === 1 ? 'carta' : 'carte'}</span>
            </div>
          `;
        }).join('')}
      </div>

      <div class="queue-actions">
        <button type="button" class="btn-primary" id="btn-start-quiz-all" data-action="start-quiz" data-scope="all">
          ${isDeep ? `Inizia Pratica Deep (${totalDueCards} carte)` : `Inizia Quiz SRS (${totalDueCards} carte)`}
        </button>
        ${focusGroup && groups.length > 1 ? `
          <button type="button" class="btn-secondary" id="btn-start-quiz-focus" data-action="start-quiz" data-scope="focus">
            Solo ${LANGUAGES[focusLang].name} (${focusGroup.items.length})
          </button>
        ` : ''}
      </div>
    </div>
  `;
}

function renderActiveQuizStage() {
  const session = state.quizSession;
  if (!session) return;

  if (session.finished) {
    dom.quizControls.innerHTML = '';
    const acc = session.reviewedCount > 0 ? Math.round((session.correctCount / session.reviewedCount) * 100) : 100;
    dom.quizBody.innerHTML = `
      <div class="empty-state">
        <h3>${session.isFreePractice ? 'Pratica libera Deep completata' : 'Sessione Quiz completata'}</h3>
        <p>Hai revisionato <strong>${session.reviewedCount}</strong> item con un’accuratezza del <strong>${acc}%</strong>. Le prossime scadenze SM-2 sono state salvate in locale.</p>
        ${session.unlockedPhase0Langs.length > 0 ? `
          <div class="metric-chip tone-success">
            Traguardo: Fase 0 completata (≥90%) per ${session.unlockedPhase0Langs.map((c) => LANGUAGES[c].name).join(', ')} — Grammatica sbloccata!
          </div>
        ` : ''}
        <div class="queue-actions">
          <button type="button" class="btn-primary" data-action="close-quiz">Torna alla panoramica</button>
          ${session.isDeepMode ? '<button type="button" class="btn-secondary" data-action="start-deep-free">Nuova Pratica libera Deep</button>' : ''}
        </div>
      </div>
    `;
    return;
  }

  const group = session.groups[session.groupIdx];
  const item = group.items[session.itemIdx];
  const langCode = group.langCode;
  const meta = LANGUAGES[langCode];
  const langState = state.db.languages[langCode];
  const tier = item.difficulty_tier || 1;
  const tierMeta = TIER_INFO[tier] || TIER_INFO[1];
  const isDeepQuiz = Boolean(session.isDeepMode || state.studyMode === 'deep');
  const allowStt = isDeepQuiz || state.studyMode === 'standard';
  const cardSttKey = `quiz_${langCode}_${item.id}`;

  // Regole aiuti visivi:
  // In modalità Deep, Furigana (JP) e Niqqud (HE) sono DISATTIVATI di default, attivabili solo con toggle manuale.
  const showVisualAids = isDeepQuiz
    ? (langCode === 'ja' ? Boolean(session.showDeepFurigana) : langCode === 'he' ? Boolean(session.showDeepNiqqud) : false)
    : langCode === 'ja'
      ? tier <= 2 && state.showFurigana && (tier === 1 || Boolean(session.showTier2Aid))
      : tier === 1
        ? true
        : tier === 2
          ? Boolean(session.showTier2Aid)
          : false;
  const canToggleAids = !isDeepQuiz && tier === 2 && (langCode === 'ja' || langCode === 'he');
  const aidLabel = langCode === 'ja' ? 'Furigana' : 'Niqqud';

  const quizHeaderControls = [];
  if (isDeepQuiz && langCode === 'ja') {
    quizHeaderControls.push(`
      <button type="button" id="btn-deep-furigana" class="chip-btn ${session.showDeepFurigana ? 'is-active' : ''}" data-action="toggle-deep-furigana" title="Attiva manualmente i Furigana in Deep">
        Furigana: ${session.showDeepFurigana ? 'ON' : 'OFF'}
      </button>
    `);
  } else if (isDeepQuiz && langCode === 'he') {
    quizHeaderControls.push(`
      <button type="button" id="btn-deep-niqqud" class="chip-btn ${session.showDeepNiqqud ? 'is-active' : ''}" data-action="toggle-deep-niqqud" title="Attiva manualmente i Niqqud in Deep">
        Niqqud: ${session.showDeepNiqqud ? 'ON' : 'OFF'}
      </button>
    `);
  } else if (langCode === 'ja') {
    quizHeaderControls.push(`
      <button type="button" class="chip-btn ${state.showFurigana ? 'is-active' : ''}" data-action="toggle-furigana" title="Toggle globale Furigana">
        Furigana: ${state.showFurigana ? 'ON' : 'OFF'}
      </button>
    `);
  }
  quizHeaderControls.push('<button type="button" class="btn-ghost btn-sm" data-action="close-quiz">Esci</button>');
  dom.quizControls.innerHTML = quizHeaderControls.join('');

  const typeLabels = {
    vocab: 'Vocabolo',
    grammar: 'Regola grammaticale',
    character: `Carattere · ${item.script || 'Fase 0'}`
  };

  let promptAreaHtml = '';
  let interactionHtml = '';

  const buildProductionInputHtml = (formAction, placeholderText, submitLabel, includeGeminiEval = false) => {
    const isJa = langCode === 'ja';
    const isHe = langCode === 'he';
    const draftVal = escapeHtml(session.prodDraft || '');
    const hasDraft = Boolean((session.prodDraft || '').trim());

    const inlineToolBtn = isJa
      ? `
        <button
          type="button"
          class="input-tool-btn ${state.wanakanaEnabled ? 'is-active' : ''}"
          id="btn-toggle-wanakana-quiz"
          data-action="toggle-wanakana"
          title="Attiva o disattiva conversione live Romaji → Kana"
        >
          WanaKana: ${state.wanakanaEnabled ? 'ON' : 'OFF'}
        </button>
      `
      : isHe
        ? `
          <button
            type="button"
            class="input-tool-btn ${state.heKeyboardOpen ? 'is-active' : ''}"
            id="btn-toggle-he-kb-quiz"
            data-action="toggle-he-keyboard"
            aria-expanded="${state.heKeyboardOpen ? 'true' : 'false'}"
          >
            Tastiera עברית
          </button>
        `
        : '';

    return `
      <form class="prod-form" data-action="${formAction}">
        <div class="input-with-tool">
          <input
            type="text"
            id="quiz-prod-input"
            class="prod-input ${isHe ? 'script-he' : isJa ? 'script-ja' : ''}"
            ${isHe ? 'dir="rtl" lang="he" data-he-input="true"' : ''}
            ${isJa ? 'data-wanakana-input="true"' : ''}
            data-draft-key="quizProdDraft"
            value="${draftVal}"
            placeholder="${escapeHtml(placeholderText)}"
            autocomplete="off"
            autocapitalize="off"
            spellcheck="false"
          />
          ${inlineToolBtn}
        </div>
        ${isHe && state.heKeyboardOpen ? renderHebrewKeyboardHtml('quiz-prod-input') : ''}
        <div class="queue-actions">
          <button type="submit" class="btn-primary">${escapeHtml(submitLabel)}</button>
          ${includeGeminiEval ? `
            <button
              type="button"
              id="btn-evaluate-gemini"
              class="btn-secondary"
              data-action="evaluate-gemini"
              ${(!hasDraft || session.geminiEvalLoading) ? 'disabled' : ''}
            >
              ${session.geminiEvalLoading ? '<span class="spinner"></span> Valutazione…' : 'Valuta con Gemini'}
            </button>
          ` : ''}
          ${formAction === 'submit-production' ? '<button type="button" class="btn-ghost" data-action="reveal-answer">Mostra soluzione</button>' : ''}
        </div>
      </form>
    `;
  };

  if (isDeepQuiz) {
    // MODALITÀ DEEP: SEMPRE PRODUZIONE ATTIVA SCRITTA (ZERO SCELTA MULTIPLA, ZERO AIUTI AUTOMATICI)
    const isGrammarCard = item.type === 'grammar' || tier === 4;
    const combo = isGrammarCard ? buildTier4Combination(langState, item) : null;
    const promptInstruction = isGrammarCard
      ? `Produzione attiva Deep — Scrivi una frase completa in ${meta.name} applicando questa regola:`
      : `Produzione attiva Deep (IT → ${meta.name}) — Traduci o scrivi una frase completa:`;

    promptAreaHtml = `
      <div class="quiz-prompt-box">
        <span class="quiz-prompt-hint">${escapeHtml(promptInstruction)}</span>
        <div class="quiz-prompt-main">${escapeHtml(item.prompt_it)}</div>
        ${combo?.vocabItem && combo.vocabItem.id !== item.id
          ? `<div class="quiz-prompt-hint">Integra anche: <strong>${escapeHtml(combo.vocabItem.prompt_it)}</strong></div>`
          : ''}
        <div class="speech-actions" style="justify-content:center;margin-top:6px;">
          ${renderMicButtonHtml(item.prompt_l2, langCode, cardSttKey, !state.sttSupported)}
          ${session.answered ? renderTtsButtonHtml(item.prompt_l2, langCode) : ''}
        </div>
        ${renderSpeechFeedbackHtml(cardSttKey, langCode)}
      </div>
    `;

    if (!session.answered) {
      const ph = langCode === 'ja' && state.wanakanaEnabled
        ? 'Digita in romaji → kana (o frase completa)…'
        : langCode === 'he'
          ? 'כתוב בעברית (parola o frase completa)…'
          : `Scrivi la traduzione o una frase completa in ${meta.name}…`;
      interactionHtml = buildProductionInputHtml('submit-production', ph, 'Verifica risposta', true);
    }
  } else if (tier === 1) {
    // LIVELLO 1 (Standard/Lampo): Scelta Multipla
    if (!session.currentOptions) {
      session.currentOptions = buildMultipleChoiceOptions(langState, item, langCode);
    }
    promptAreaHtml = `
      <div class="quiz-prompt-box">
        <div class="quiz-prompt-main">
          ${renderTargetTextHtml(item.prompt_l2_annotated || item.prompt_l2, item.prompt_l2, langCode, showVisualAids)}
        </div>
        ${item.phonetic ? `<div class="quiz-prompt-phonetic">${escapeHtml(item.phonetic)}</div>` : ''}
        <div class="speech-actions" style="justify-content:center;margin-top:4px;">
          ${renderTtsButtonHtml(item.prompt_l2, langCode)}
          ${allowStt ? renderMicButtonHtml(item.prompt_l2, langCode, cardSttKey, !state.sttSupported) : ''}
        </div>
        ${allowStt ? renderSpeechFeedbackHtml(cardSttKey, langCode) : ''}
      </div>
    `;

    interactionHtml = `
      <div class="mcq-grid">
        ${session.currentOptions.map((opt, idx) => {
          let cls = 'mcq-option';
          if (session.answered) {
            if (opt === item.prompt_it) cls += ' is-correct';
            else if (opt === session.selectedOption) cls += ' is-wrong';
          }
          return `
            <button
              type="button"
              class="${cls}"
              data-action="select-mcq"
              data-index="${idx}"
              ${session.answered ? 'disabled' : ''}
            >
              ${escapeHtml(opt)}
            </button>
          `;
        }).join('')}
      </div>
    `;
  } else if (tier === 2) {
    // LIVELLO 2: Traduzione passiva L2 → IT
    promptAreaHtml = `
      <div class="quiz-prompt-box">
        <div class="quiz-prompt-main">
          ${renderTargetTextHtml(item.prompt_l2_annotated || item.prompt_l2, item.prompt_l2, langCode, showVisualAids)}
        </div>
        ${item.phonetic ? `<div class="quiz-prompt-phonetic">${escapeHtml(item.phonetic)}</div>` : ''}
        <div class="speech-actions" style="justify-content:center;margin-top:4px;">
          ${renderTtsButtonHtml(item.prompt_l2, langCode)}
          ${allowStt ? renderMicButtonHtml(item.prompt_l2, langCode, cardSttKey, !state.sttSupported) : ''}
          ${canToggleAids ? `
            <button type="button" class="chip-btn ${showVisualAids ? 'is-active' : ''}" data-action="toggle-tier2-aid">
              ${showVisualAids ? `Nascondi ${aidLabel}` : `Mostra ${aidLabel}`}
            </button>
          ` : ''}
        </div>
        ${allowStt ? renderSpeechFeedbackHtml(cardSttKey, langCode) : ''}
      </div>
    `;

    if (!session.answered) {
      interactionHtml = `
        <button type="button" class="btn-primary" data-action="reveal-answer">
          Mostra traduzione in italiano <span class="kbd-hint">Spazio</span>
        </button>
      `;
    }
  } else if (tier === 3) {
    // LIVELLO 3: Produzione attiva IT → L2 (con WanaKana / Tastiera Ebraica RTL)
    promptAreaHtml = `
      <div class="quiz-prompt-box">
        <span class="quiz-prompt-hint">Traduci / produci in ${meta.name}:</span>
        <div class="quiz-prompt-main">${escapeHtml(item.prompt_it)}</div>
        ${item.hint ? `<div class="quiz-prompt-hint">Indizio: ${escapeHtml(item.hint)}</div>` : ''}
        <div class="speech-actions" style="justify-content:center;margin-top:4px;">
          ${renderTtsButtonHtml(item.prompt_l2, langCode)}
          ${allowStt ? renderMicButtonHtml(item.prompt_l2, langCode, cardSttKey, !state.sttSupported) : ''}
        </div>
        ${allowStt ? renderSpeechFeedbackHtml(cardSttKey, langCode) : ''}
      </div>
    `;

    if (!session.answered) {
      const ph = langCode === 'ja' && state.wanakanaEnabled
        ? 'Digita in romaji → kana automatico…'
        : `Scrivi in ${meta.name}…`;
      interactionHtml = buildProductionInputHtml('submit-production', ph, 'Verifica risposta', false);
    }
  } else {
    // LIVELLO 4: Frase combinata (vecchia regola + nuovo lessico)
    const combo = buildTier4Combination(langState, item);
    promptAreaHtml = `
      <div class="quiz-prompt-box">
        <span class="quiz-prompt-hint">Livello 4 — Componi una frase in ${meta.name} combinando:</span>
        <div class="tier4-combo">
          ${combo.ruleItem ? `<div><strong>Regola:</strong> ${escapeHtml(combo.ruleItem.prompt_l2)} (${escapeHtml(combo.ruleItem.prompt_it)})</div>` : ''}
          ${combo.vocabItem ? `<div><strong>Lessico:</strong> ${escapeHtml(combo.vocabItem.prompt_it)}</div>` : ''}
        </div>
        <div class="speech-actions" style="justify-content:center;margin-top:4px;">
          ${renderTtsButtonHtml(item.example_l2 || item.prompt_l2, langCode)}
          ${allowStt ? renderMicButtonHtml(item.example_l2 || item.prompt_l2, langCode, cardSttKey, !state.sttSupported) : ''}
        </div>
        ${allowStt ? renderSpeechFeedbackHtml(cardSttKey, langCode) : ''}
      </div>
    `;

    if (!session.answered) {
      interactionHtml = buildProductionInputHtml(
        'submit-tier4',
        `Scrivi la tua frase combinata in ${meta.name}…`,
        'Confronta e autovaluta',
        false
      );
    }
  }

  let answerBlockHtml = '';
  if (session.answered) {
    const feedbackBanner = session.prodFeedback
      ? `<div class="metric-chip tone-${session.prodFeedback.tone}">${escapeHtml(session.prodFeedback.text)}</div>`
      : '';

    const revealAids = isDeepQuiz
      ? showVisualAids
      : langCode === 'ja'
        ? state.showFurigana
        : true;

    const geminiEvalHtml = session.geminiEval
      ? `
        <div class="gemini-eval-box tone-${session.geminiEval.is_correct ? 'success' : 'warning'}" role="status">
          <div class="gemini-eval-head">
            <span>Feedback Gemini · ${escapeHtml(session.geminiEval.verdict || (session.geminiEval.is_correct ? 'Corretto' : 'Da migliorare'))}</span>
          </div>
          <p class="gemini-eval-text">${escapeHtml(session.geminiEval.feedback || '')}</p>
          ${session.geminiEval.corrected_l2 ? `
            <div class="gemini-eval-corrected">
              <strong>Forma naturale:</strong> ${renderTargetTextHtml(session.geminiEval.corrected_l2, session.geminiEval.corrected_l2, langCode, revealAids)}
            </div>
          ` : ''}
        </div>
      `
      : (isDeepQuiz && (session.prodDraft || '').trim())
        ? `
          <div style="margin-top:4px;">
            <button type="button" id="btn-evaluate-gemini" class="btn-secondary btn-sm" data-action="evaluate-gemini" ${session.geminiEvalLoading ? 'disabled' : ''}>
              ${session.geminiEvalLoading ? '<span class="spinner"></span> Valutazione Gemini…' : 'Valuta con Gemini'}
            </button>
          </div>
        `
        : '';

    answerBlockHtml = `
      <div class="answer-reveal">
        ${feedbackBanner}
        ${geminiEvalHtml}
        <div class="answer-main">
          ${(isDeepQuiz || tier >= 3)
            ? renderTargetTextHtml(item.prompt_l2_annotated || item.prompt_l2, item.prompt_l2, langCode, revealAids)
            : escapeHtml(item.prompt_it)}
        </div>
        ${item.phonetic ? `<div class="quiz-prompt-phonetic">${escapeHtml(item.phonetic)}</div>` : ''}
        ${item.hint ? `<div class="quiz-prompt-hint">${escapeHtml(item.hint)}</div>` : ''}
        ${item.example_l2 ? `
          <div class="answer-example">
            <div class="example-top">
              <div>${renderTargetTextHtml(item.example_l2, item.example_l2, langCode, revealAids)}</div>
              ${renderTtsButtonHtml(item.example_l2, langCode)}
            </div>
            ${item.example_it ? `<div>${escapeHtml(item.example_it)}</div>` : ''}
          </div>
        ` : ''}
        <div class="speech-actions" style="margin-top:4px;">
          ${renderTtsButtonHtml(item.prompt_l2, langCode)}
          ${allowStt ? renderMicButtonHtml(item.prompt_l2, langCode, cardSttKey, false) : ''}
        </div>
      </div>

      <div class="rating-grid" aria-label="Valutazione SM-2">
        <button type="button" class="rate-btn rate-again" data-action="rate-card" data-quality="1">
          <strong>Non ricordo <span class="kbd-hint">1</span></strong>
          <span>${predictNextIntervalLabel(item, 1)}</span>
        </button>
        <button type="button" class="rate-btn rate-hard" data-action="rate-card" data-quality="3">
          <strong>Difficile <span class="kbd-hint">2</span></strong>
          <span>${predictNextIntervalLabel(item, 3)}</span>
        </button>
        <button type="button" class="rate-btn rate-good" data-action="rate-card" data-quality="4">
          <strong>Bene <span class="kbd-hint">3</span></strong>
          <span>${predictNextIntervalLabel(item, 4)}</span>
        </button>
        <button type="button" class="rate-btn rate-easy" data-action="rate-card" data-quality="5">
          <strong>Facile <span class="kbd-hint">4</span></strong>
          <span>${predictNextIntervalLabel(item, 5)}</span>
        </button>
      </div>
    `;
  }

  const bannerSoft = state.theme === 'dark' ? `color-mix(in srgb, ${meta.accent} 22%, #171B22)` : meta.accentSoft;
  const bannerInk = state.theme === 'dark' ? '#F4F5F7' : meta.accentInk;
  const modePillLabel = isDeepQuiz
    ? (session.isFreePractice ? 'Deep · Pratica libera' : 'Deep · Produzione attiva')
    : `Livello ${tier} · ${tierMeta.modeLabel}`;

  dom.quizBody.innerHTML = `
    <div class="quiz-stage">
      <div class="quiz-lang-banner" style="--quiz-accent-soft:${bannerSoft};--quiz-accent-ink:${bannerInk};">
        <span>Blocco ${session.groupIdx + 1}/${session.groups.length} · ${meta.name} (${meta.short})</span>
        <span>Carta ${session.itemIdx + 1}/${group.items.length}</span>
      </div>

      <div class="quiz-card">
        <div class="quiz-card-top">
          <span class="tier-badge">${escapeHtml(typeLabels[item.type] || 'Item SRS')}</span>
          <span class="tier-badge ${isDeepQuiz ? 'tier-badge-deep' : ''}">${escapeHtml(modePillLabel)}</span>
        </div>

        ${promptAreaHtml}
        ${interactionHtml}
        ${answerBlockHtml}

        <div class="quiz-shortcuts-bar" aria-hidden="true">
          <span><span class="kbd-hint">Spazio</span> / <span class="kbd-hint">Invio</span> Risposta</span>
          <span><span class="kbd-hint">1</span>–<span class="kbd-hint">4</span> Voto SM-2</span>
          <span><span class="kbd-hint">R</span> Ascolta</span>
        </div>
      </div>
    </div>
  `;

  bindPhase2Inputs();

  if (!session.answered && (isDeepQuiz || tier >= 3) && !(langCode === 'he' && state.heKeyboardOpen)) {
    const inp = document.getElementById('quiz-prod-input');
    if (inp) inp.focus({ preventScroll: true });
  }
}

// ============================================================================
// RENDER: BLOCCO EXTRA MODALITÀ DEEP (MINI-DIALOGO + SPEAKING & PRONUNCIA FASE 2)
// ============================================================================

function getSpeakingDrillPhrases(langCode) {
  const ls = state.db.languages[langCode];
  if (!ls) return [];
  const phrases = [];

  // 1. Esempi della teoria giornaliera in cache
  const todayLesson = ls.daily_cache?.[state.todayISO];
  if (todayLesson?.examples) {
    for (const ex of todayLesson.examples) {
      phrases.push({
        annotated: ex.l2_annotated || ex.l2,
        plain: ex.l2,
        phonetic: ex.phonetic || '',
        it: ex.it || '',
        source: 'Esempio di oggi'
      });
    }
  }

  // 2. Item SRS della lingua (esempi o vocaboli)
  for (const item of ls.items || []) {
    if (phrases.length >= 10) break;
    const text = item.example_l2 || item.prompt_l2;
    if (!text) continue;
    phrases.push({
      annotated: item.example_l2 ? item.example_l2 : (item.prompt_l2_annotated || item.prompt_l2),
      plain: text,
      phonetic: item.phonetic || '',
      it: item.example_it || item.prompt_it || '',
      source: item.type === 'character' ? 'Fase 0' : 'Item SRS'
    });
  }

  return phrases;
}

function renderDeepPanel() {
  const slot = getSelectedScheduleEntry();
  const langCode = slot.langCode;

  if (state.studyMode !== 'deep' || !langCode || !state.db.languages[langCode]?.profile?.active) {
    dom.panelDeep.classList.add('is-hidden');
    return;
  }

  dom.panelDeep.classList.remove('is-hidden');
  dom.panelDeep.querySelectorAll('[data-deep-tab]').forEach((btn) => {
    const active = btn.dataset.deepTab === state.deepTab;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', active ? 'true' : 'false');
  });

  const meta = LANGUAGES[langCode];
  const showAids = langCode === 'ja' ? state.showFurigana : langCode === 'he' ? state.showNiqqud : true;

  if (state.deepTab === 'speaking') {
    const phrases = getSpeakingDrillPhrases(langCode);
    if (phrases.length === 0) {
      dom.deepBody.innerHTML = `
        <div class="empty-state">
          <h3>Nessuna frase pronta per lo Speaking</h3>
          <p>Genera la teoria di oggi o aggiungi item SRS per esercitare la pronuncia in ${meta.name}.</p>
        </div>
      `;
      return;
    }

    const idx = ((state.speakingDrillIdx % phrases.length) + phrases.length) % phrases.length;
    const current = phrases[idx];
    const sttKey = `deep_speak_${langCode}_${idx}`;

    dom.deepBody.innerHTML = `
      <div class="speaking-drill-card">
        <div class="speaking-drill-nav">
          <span class="tier-badge">${escapeHtml(current.source)} · Frase ${idx + 1}/${phrases.length}</span>
          <div class="speech-actions">
            <button type="button" class="btn-ghost btn-sm" data-action="speaking-prev">← Prec.</button>
            <button type="button" class="btn-ghost btn-sm" data-action="speaking-next">Succ. →</button>
          </div>
        </div>

        <div class="quiz-prompt-box">
          <div class="quiz-prompt-main">
            ${renderTargetTextHtml(current.annotated, current.plain, langCode, showAids)}
          </div>
          ${current.phonetic ? `<div class="quiz-prompt-phonetic">${escapeHtml(current.phonetic)}</div>` : ''}
          ${current.it ? `<div class="quiz-prompt-hint">${escapeHtml(current.it)}</div>` : ''}

          <div class="speech-actions" style="justify-content:center;margin-top:8px;">
            ${renderTtsButtonHtml(current.plain, langCode)}
            ${renderMicButtonHtml(current.plain, langCode, sttKey, !state.sttSupported)}
          </div>

          ${renderSpeechFeedbackHtml(sttKey, langCode)}
        </div>

        ${!state.sttSupported ? `
          <p class="panel-subtitle" style="margin:0;">
            <strong>Modalità Shadowing (fallback):</strong> ascolta la frase a <code>1.0x</code> o <code>0.75x</code> e ripetila ad alta voce confrontandola con la trascrizione fonetica.
          </p>
        ` : ''}
      </div>
    `;
    return;
  }

  const cached = state.dialogueCache[langCode];

  if (!cached) {
    dom.deepBody.innerHTML = `
      ${state.dialogueError ? `<div class="error-box" style="margin-bottom:12px;"><span>${escapeHtml(state.dialogueError)}</span></div>` : ''}
      <div class="empty-state">
        <h3>Mini-dialogo contestuale — ${meta.name}</h3>
        <p>Genera uno scambio di 4–6 battute che riutilizza la teoria di oggi ed eventuali errori ricorrenti.</p>
        <div>
          <button type="button" class="btn-primary" data-action="generate-dialogue" ${state.dialogueLoading ? 'disabled' : ''}>
            ${state.dialogueLoading ? '<span class="spinner"></span> Generazione dialogo…' : 'Genera Mini-dialogo AI'}
          </button>
        </div>
      </div>
    `;
    return;
  }

  dom.deepBody.innerHTML = `
    <div class="lesson-header-row">
      <h3 class="lesson-topic" style="font-size:16.5px;">${escapeHtml(cached.scenario)}</h3>
      <button type="button" class="chip-btn" data-action="generate-dialogue" ${state.dialogueLoading ? 'disabled' : ''}>Rigenera dialogo</button>
    </div>
    <div class="dialogue-list">
      ${(cached.turns || []).map((t, idx) => {
        const sttKey = `deep_dlg_${langCode}_${idx}`;
        return `
          <div class="dialogue-turn">
            <div class="example-top">
              <span class="dialogue-speaker">${escapeHtml(t.speaker)}</span>
              <div class="speech-actions">
                ${renderTtsButtonHtml(t.l2, langCode)}
                ${renderMicButtonHtml(t.l2, langCode, sttKey, false)}
              </div>
            </div>
            <div class="example-l2" style="font-size:16px;">
              ${renderTargetTextHtml(t.l2_annotated || t.l2, t.l2, langCode, showAids)}
            </div>
            <div class="example-phonetic">${escapeHtml(t.phonetic || '')}</div>
            <div class="example-it">${escapeHtml(t.it || '')}</div>
            ${renderSpeechFeedbackHtml(sttKey, langCode)}
          </div>
        `;
      }).join('')}
    </div>
    <div class="rule-block" style="margin-bottom:0;">
      <h4>Domanda di comprensione</h4>
      <p>${escapeHtml(cached.comprehension_question || '')}</p>
      ${state.dialogueShowModel
        ? `<p class="rule-tip"><strong>Risposta modello:</strong> ${renderTargetTextHtml(cached.model_answer, cached.model_answer, langCode, showAids)}</p>`
        : `<button type="button" class="btn-secondary btn-sm" data-action="toggle-dialogue-model">Mostra risposta modello</button>`}
    </div>
  `;
}

// ============================================================================
// MODALE IMPOSTAZIONI (ZERO HARDCODING + ACTIVE/PAUSED + EXPORT/IMPORT)
// ============================================================================

function openSettingsModal() {
  state.settings = loadSettings();
  dom.inputGeminiKey.value = state.settings.gemini_api_key || '';
  dom.inputGeminiModel.value = state.settings.gemini_model || 'gemini-2.5-flash';
  dom.inputGithubPat.value = state.settings.github_pat || '';
  dom.inputGistId.value = state.settings.github_gist_id || '';

  dom.settingsLangSwitches.innerHTML = LANGUAGE_ORDER.map((code) => {
    const meta = LANGUAGES[code];
    const ls = state.db.languages[code];
    const active = Boolean(ls?.profile?.active);
    const phaseNote = meta.hasPhase0
      ? (ls.profile.phase0_completed ? ' · Grammatica ON' : ' · Fase 0 Alfabeti')
      : '';

    return `
      <div class="lang-switch-row">
        <div class="lang-switch-info">
          <span class="lang-switch-title">
            <span class="lang-dot" style="background:${meta.accent}"></span>
            ${meta.name} (${meta.short})
          </span>
          <span class="lang-switch-meta">${meta.dayShort} · Mastery ${ls.profile.mastery_score}%${phaseNote}</span>
        </div>
        <label class="toggle-switch" style="--switch-color:${meta.accent}" aria-label="Attiva o metti in pausa ${meta.name}">
          <input type="checkbox" data-lang-toggle="${code}" ${active ? 'checked' : ''} />
          <span class="toggle-slider"></span>
        </label>
      </div>
    `;
  }).join('');

  dom.settingsModal.classList.remove('is-hidden');
}

function closeSettingsModal(markOnboardingDone = true) {
  if (markOnboardingDone && !state.settings.onboarding_done) {
    state.settings = saveSettings({ onboarding_done: true });
  }
  dom.settingsModal.classList.add('is-hidden');
}

// ============================================================================
// AZIONI UTENTE: GENERAZIONE TEORIA, QUIZ FLOW, DIALOGO DEEP
// ============================================================================

async function handleGenerateTheory(force = false) {
  const langCode = getSelectedLangCode();
  if (!langCode) return;
  const langState = state.db.languages[langCode];
  if (!force && langState.daily_cache?.[state.todayISO]) {
    return;
  }

  state.settings = loadSettings();
  if (!state.settings.gemini_api_key) {
    state.theoryError = 'Configura prima la tua Gemini API Key nelle Impostazioni.';
    renderTheoryPanel();
    openSettingsModal();
    return;
  }

  state.theoryLoading = true;
  state.theoryError = null;
  renderTheoryPanel();

  try {
    const lesson = await generateDailyTheory({
      langCode,
      langState,
      settings: state.settings
    });
    const { addedCount } = ingestLessonIntoDB(state.db, langCode, lesson, state.todayISO);
    state.theoryLoading = false;
    renderAll();
    showToast(`Teoria salvata in cache · +${addedCount} nuovi item aggiunti al DB SRS.`, 'success');
    runPushSync(true);
  } catch (err) {
    console.error('Errore generazione teoria:', err);
    state.theoryLoading = false;
    state.theoryError = err.message || 'Errore sconosciuto durante la chiamata a Gemini API.';
    renderTheoryPanel();
    showToast(`Errore API: ${state.theoryError}`, 'error');
  }
}

async function handleGenerateDialogue() {
  const langCode = getSelectedLangCode();
  if (!langCode) return;

  state.settings = loadSettings();
  if (!state.settings.gemini_api_key) {
    showToast('Configura prima la Gemini API Key nelle Impostazioni.', 'error');
    openSettingsModal();
    return;
  }

  const langState = state.db.languages[langCode];
  const todayTopic = langState.daily_cache?.[state.todayISO]?.topic_title || '';

  state.dialogueLoading = true;
  state.dialogueError = null;
  state.dialogueShowModel = false;
  renderDeepPanel();

  try {
    const dlg = await generateDeepMiniDialogue({
      langCode,
      langState,
      todayTopic,
      settings: state.settings
    });
    state.dialogueCache[langCode] = dlg;
    state.dialogueLoading = false;
    renderDeepPanel();
  } catch (err) {
    state.dialogueLoading = false;
    state.dialogueError = err.message || 'Errore durante la generazione del mini-dialogo.';
    renderDeepPanel();
    showToast(`Errore API: ${state.dialogueError}`, 'error');
  }
}

function pickDeepFreePracticeCards(langState, count = 5) {
  const items = [...(langState?.items || [])];
  if (items.length === 0) return [];
  // Priorità alle carte con accuratezza più bassa o intervallo SM-2 più breve + variazione casuale
  const scored = items.map((it) => {
    const total = Number(it.total_count) || 0;
    const correct = Number(it.correct_count) || 0;
    const acc = total > 0 ? correct / total : 0.65;
    const interval = Number(it.interval) || 0;
    const score = acc * 100 + Math.min(interval, 60) * 1.5 + Math.random() * 18;
    return { item: it, score };
  });
  scored.sort((a, b) => a.score - b.score);
  return scored.slice(0, count).map((entry) => entry.item);
}

function startDeepFreePractice(showEmptyToast = true) {
  stopSpeechRecognition();
  state.sttListeningKey = null;

  const slot = getSelectedScheduleEntry();
  const focusLang = slot.langCode;

  let groups = [];
  if (focusLang) {
    const ls = state.db.languages[focusLang];
    const picked = ls?.profile?.active ? pickDeepFreePracticeCards(ls, 5) : [];
    if (picked.length > 0) {
      groups = [{ langCode: focusLang, items: picked }];
    }
  } else {
    // Domenica Buffer: pesca fino a 5 carte prioritarie dalle lingue attive
    for (const code of LANGUAGE_ORDER) {
      const ls = state.db.languages[code];
      if (!ls?.profile?.active) continue;
      const picked = pickDeepFreePracticeCards(ls, 2);
      if (picked.length > 0) groups.push({ langCode: code, items: picked });
    }
  }

  if (groups.length === 0) {
    showToast('Genera prima la teoria o aggiungi carte per questa lingua', 'error');
    return false;
  }

  state.quizSession = {
    groups,
    groupIdx: 0,
    itemIdx: 0,
    answered: false,
    selectedOption: null,
    currentOptions: null,
    prodDraft: '',
    prodFeedback: null,
    showTier2Aid: false,
    isDeepMode: true,
    isFreePractice: true,
    showDeepFurigana: false,
    showDeepNiqqud: false,
    geminiEval: null,
    geminiEvalLoading: false,
    reviewedCount: 0,
    correctCount: 0,
    unlockedPhase0Langs: [],
    finished: false
  };

  if (showEmptyToast) {
    showToast('Nessuna scadenza oggi: avvio pratica libera Deep');
  }
  renderQuizPanel();
  return true;
}

async function handleEvaluateWithGemini() {
  const session = state.quizSession;
  if (!session || session.finished || session.geminiEvalLoading) return;

  const inputEl = document.getElementById('quiz-prod-input');
  if (inputEl) {
    session.prodDraft = inputEl.value;
  }
  const userAnswer = (session.prodDraft || '').trim();
  if (!userAnswer) {
    showToast('Scrivi prima una risposta nella lingua target.', 'error');
    return;
  }

  state.settings = loadSettings();
  if (!state.settings.gemini_api_key) {
    showToast('Configura prima la Gemini API Key nelle Impostazioni.', 'error');
    openSettingsModal();
    return;
  }

  const group = session.groups[session.groupIdx];
  const item = group.items[session.itemIdx];

  session.geminiEvalLoading = true;
  renderQuizPanel();

  try {
    const evalRes = await evaluateDeepAnswer({
      langCode: group.langCode,
      item,
      userAnswer,
      settings: state.settings
    });
    session.geminiEval = evalRes;
    session.answered = true;
    session.geminiEvalLoading = false;
    renderQuizPanel();
  } catch (err) {
    session.geminiEvalLoading = false;
    renderQuizPanel();
    showToast(`Errore API: ${err.message || 'Valutazione Gemini non riuscita.'}`, 'error');
  }
}

function startQuizSession(scope = 'all', freeReview = false) {
  stopSpeechRecognition();
  state.sttListeningKey = null;

  const slot = getSelectedScheduleEntry();
  const focusLang = slot.langCode;
  const isDeep = state.studyMode === 'deep';

  let groups;
  if (freeReview) {
    const langs = focusLang && state.db.languages[focusLang]?.profile?.active
      ? [focusLang]
      : LANGUAGE_ORDER.filter((c) => state.db.languages[c]?.profile?.active);
    groups = langs
      .map((code) => ({
        langCode: code,
        items: (state.db.languages[code].items || []).slice(0, 5)
      }))
      .filter((g) => g.items.length > 0);
  } else {
    groups = buildQuizGroups(state.db, state.studyMode, {
      focusLang,
      isSundayBuffer: Boolean(slot.isBuffer),
      todayStr: state.todayISO,
      singleLangOnly: scope === 'focus'
    });
  }

  if (groups.length === 0) {
    if (isDeep) {
      startDeepFreePractice(true);
    } else {
      showToast('Genera prima la teoria o aggiungi carte per questa lingua', 'error');
    }
    return;
  }

  state.quizSession = {
    groups,
    groupIdx: 0,
    itemIdx: 0,
    answered: false,
    selectedOption: null,
    currentOptions: null,
    prodDraft: '',
    prodFeedback: null,
    showTier2Aid: false,
    isDeepMode: isDeep,
    isFreePractice: Boolean(freeReview),
    showDeepFurigana: false,
    showDeepNiqqud: false,
    geminiEval: null,
    geminiEvalLoading: false,
    reviewedCount: 0,
    correctCount: 0,
    unlockedPhase0Langs: [],
    finished: false
  };

  renderQuizPanel();
}

function handleRateCurrentCard(quality) {
  const session = state.quizSession;
  if (!session || session.finished) return;

  stopSpeechRecognition();
  state.sttListeningKey = null;

  const group = session.groups[session.groupIdx];
  const item = group.items[session.itemIdx];
  const result = reviewItem(state.db, group.langCode, item.id, quality, state.todayISO);
  // Registra lo storico giornaliero in profile.daily_activity (retrocompatibile con Gist)
  recordDailyReview(state.db, group.langCode, quality >= 3, state.todayISO);

  session.reviewedCount += 1;
  if (quality >= 3) session.correctCount += 1;
  if (result?.phase0JustUnlocked) {
    session.unlockedPhase0Langs.push(group.langCode);
    showToast(`Fase 0 completata per ${LANGUAGES[group.langCode].name}! Grammatica sbloccata.`, 'success');
  }

  session.answered = false;
  session.selectedOption = null;
  session.currentOptions = null;
  session.prodDraft = '';
  session.prodFeedback = null;
  session.showTier2Aid = false;
  session.showDeepFurigana = false;
  session.showDeepNiqqud = false;
  session.geminiEval = null;
  session.geminiEvalLoading = false;

  if (session.itemIdx + 1 < group.items.length) {
    session.itemIdx += 1;
  } else if (session.groupIdx + 1 < session.groups.length) {
    session.groupIdx += 1;
    session.itemIdx = 0;
  } else {
    session.finished = true;
    showToast(`Sessione completata (${session.reviewedCount} carte ripassate).`, 'success');
    runPushSync(true);
  }

  renderWeekStrip();
  renderHero();
  renderTheoryPanel();
  renderQuizPanel();
  if (state.activeView === 'stats') {
    renderStatsPanel();
  }
}

// ============================================================================
// RENDER COMPLETO & EVENT DELEGATION
// ============================================================================

function renderAll() {
  applyThemeAccent();
  renderTtsRateControl();
  renderWeekStrip();
  renderHero();
  renderTheoryPanel();
  renderQuizPanel();
  renderDeepPanel();
  if (state.activeView === 'stats') {
    renderStatsPanel();
  }
}

function isTypingTarget(el) {
  if (!el) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || Boolean(el.isContentEditable);
}

function bindEvents() {
  // Navigazione principale (Desktop + Mobile bottom nav)
  document.addEventListener('click', (e) => {
    const navBtn = e.target.closest('[data-view]');
    if (navBtn) {
      setActiveView(navBtn.dataset.view);
      return;
    }
    if (e.target.closest('[data-mobile-settings]')) {
      openSettingsModal();
    }
  });

  // Toggle Tema Chiaro / Scuro
  dom.themeToggleBtn?.addEventListener('click', () => {
    const nextTheme = state.theme === 'dark' ? 'light' : 'dark';
    applyTheme(nextTheme);
    renderQuizPanel();
    showToast(nextTheme === 'dark' ? 'Tema scuro attivato.' : 'Tema chiaro attivato.');
  });

  // Velocità TTS (1.0x / 0.75x)
  dom.ttsRateToggle?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-tts-rate]');
    if (!btn) return;
    state.ttsRate = saveTtsRate(Number(btn.dataset.ttsRate));
    renderTtsRateControl();
    showToast(`Velocità audio impostata su ${state.ttsRate === 0.75 ? '0.75x (lento)' : '1.0x (normale)'}.`);
  });

  // Calendario settimanale
  dom.weekStrip.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-day]');
    if (!btn) return;
    stopSpeechRecognition();
    state.sttListeningKey = null;
    state.selectedDayOfWeek = Number(btn.dataset.day);
    state.speakingDrillIdx = 0;
    state.theoryError = null;
    state.dialogueError = null;
    renderAll();
  });

  // Selettore Modalità di studio (Lampo / Standard / Deep)
  dom.modeSegmented.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-mode]');
    if (!btn) return;
    stopSpeechRecognition();
    state.sttListeningKey = null;
    const nextMode = btn.dataset.mode;
    state.studyMode = nextMode;

    if (state.quizSession && !state.quizSession.finished) {
      state.quizSession.isDeepMode = nextMode === 'deep';
      state.quizSession.showDeepFurigana = false;
      state.quizSession.showDeepNiqqud = false;
      renderAll();
      return;
    }

    renderAll();

    // Sblocco avvio modalità Deep a coda SM-2 vuota
    if (nextMode === 'deep') {
      const slot = getSelectedScheduleEntry();
      const focusLang = slot.langCode;
      if (focusLang) {
        const ls = state.db.languages[focusLang];
        if (!ls?.profile?.active) return;
        const dueCount = getDueItemsForLang(ls, state.todayISO).length;
        if (dueCount === 0) {
          startDeepFreePractice(true);
        }
      } else {
        const groups = buildQuizGroups(state.db, 'deep', {
          focusLang: null,
          isSundayBuffer: true,
          todayStr: state.todayISO
        });
        if (groups.length === 0) {
          startDeepFreePractice(true);
        }
      }
    }
  });

  // Deep mode tabs & actions
  dom.panelDeep.addEventListener('click', (e) => {
    const tab = e.target.closest('[data-deep-tab]');
    if (tab) {
      stopSpeechRecognition();
      state.sttListeningKey = null;
      state.deepTab = tab.dataset.deepTab;
      renderDeepPanel();
      return;
    }
    const actionEl = e.target.closest('[data-action]');
    if (!actionEl) return;
    const action = actionEl.dataset.action;
    if (action === 'generate-dialogue') {
      handleGenerateDialogue();
    } else if (action === 'toggle-dialogue-model') {
      state.dialogueShowModel = true;
      renderDeepPanel();
    } else if (action === 'speaking-prev') {
      stopSpeechRecognition();
      state.sttListeningKey = null;
      state.speakingDrillIdx -= 1;
      renderDeepPanel();
    } else if (action === 'speaking-next') {
      stopSpeechRecognition();
      state.sttListeningKey = null;
      state.speakingDrillIdx += 1;
      renderDeepPanel();
    }
  });

  // Mantieni sincronizzate le bozze di testo digitate (JP / HE / Quiz) + abilita "Valuta con Gemini"
  document.addEventListener('input', (e) => {
    const input = e.target;
    if (!input?.dataset?.draftKey) return;
    const key = input.dataset.draftKey;
    if (key === 'jpPracticeDraft') state.jpPracticeDraft = input.value;
    else if (key === 'hePracticeDraft') state.hePracticeDraft = input.value;
    else if (key === 'quizProdDraft' && state.quizSession) {
      state.quizSession.prodDraft = input.value;
      const evalBtn = document.getElementById('btn-evaluate-gemini');
      if (evalBtn && !state.quizSession.geminiEvalLoading) {
        evalBtn.disabled = !input.value.trim();
      }
    }
  });

  // Tastiera virtuale ebraica: previeni blur su mousedown per mantenere cursore RTL stabile
  document.addEventListener('mousedown', (e) => {
    if (e.target.closest('.he-key')) {
      e.preventDefault();
    }
  });

  // Delegazione globale click
  document.addEventListener('click', (e) => {
    // 1. Tasti della tastiera virtuale ebraica
    const heKeyBtn = e.target.closest('.he-key');
    if (heKeyBtn) {
      const targetId = heKeyBtn.dataset.heTarget;
      const targetInput = targetId ? document.getElementById(targetId) : null;
      if (targetInput) {
        applyHebrewKeyToInput(targetInput, {
          key: heKeyBtn.dataset.heKey || null,
          action: heKeyBtn.dataset.heAction || null
        });
      }
      return;
    }

    const el = e.target.closest('[data-action]');
    if (!el) return;
    const action = el.dataset.action;

    switch (action) {
      case 'speak': {
        const jpInp = document.getElementById('jp-practice-input');
        const textToSpeak = el.closest('.script-practice-box') && jpInp && jpInp.value.trim()
          ? jpInp.value.trim()
          : el.dataset.text;
        speakText(textToSpeak, el.dataset.lang);
        break;
      }
      case 'stt-listen':
        handleStartStt({
          langCode: el.dataset.lang,
          expectedText: el.dataset.expected,
          sttKey: el.dataset.sttKey
        });
        break;
      case 'toggle-wanakana': {
        state.wanakanaEnabled = !state.wanakanaEnabled;
        document.querySelectorAll('[data-wanakana-input]').forEach((inp) => {
          syncWanaKanaBinding(inp, state.wanakanaEnabled);
          if (inp.id === 'jp-practice-input') {
            inp.placeholder = state.wanakanaEnabled
              ? 'Digita in romaji (es. nihongo / KATAKANA)…'
              : 'WanaKana disattivo — scrittura libera…';
          }
        });
        document.querySelectorAll('[data-action="toggle-wanakana"]').forEach((btn) => {
          btn.classList.toggle('is-active', state.wanakanaEnabled);
          btn.textContent = `WanaKana: ${state.wanakanaEnabled ? 'ON' : 'OFF'}`;
        });
        break;
      }
      case 'toggle-he-keyboard':
        state.heKeyboardOpen = !state.heKeyboardOpen;
        renderTheoryPanel();
        renderQuizPanel();
        break;
      case 'toggle-furigana':
        state.showFurigana = !state.showFurigana;
        renderTheoryPanel();
        renderQuizPanel();
        renderDeepPanel();
        break;
      case 'toggle-deep-furigana':
        if (state.quizSession) {
          state.quizSession.showDeepFurigana = !state.quizSession.showDeepFurigana;
          renderQuizPanel();
        }
        break;
      case 'toggle-deep-niqqud':
        if (state.quizSession) {
          state.quizSession.showDeepNiqqud = !state.quizSession.showDeepNiqqud;
          renderQuizPanel();
        }
        break;
      case 'toggle-niqqud':
        state.showNiqqud = !state.showNiqqud;
        renderTheoryPanel();
        renderQuizPanel();
        renderDeepPanel();
        break;
      case 'intro-phase0-extra': {
        const lang = el.dataset.lang;
        const res = ensurePhase0DailyIntro(state.db, lang, state.todayISO, true);
        if (res.introduced.length > 0) {
          saveLocalDB(state.db);
          showToast(`+${res.introduced.length} nuovi caratteri aggiunti per ${LANGUAGES[lang].name}!`, 'success');
          renderAll();
        } else {
          showToast('Tutti i caratteri di Fase 0 sono già stati introdotti.');
        }
        break;
      }
      case 'switch-mode':
        state.studyMode = el.dataset.mode || 'standard';
        renderAll();
        break;
      case 'open-settings':
        openSettingsModal();
        break;
      case 'generate-theory':
        handleGenerateTheory(el.dataset.force === 'true');
        break;
      case 'start-quiz':
        startQuizSession(el.dataset.scope || 'all', false);
        break;
      case 'start-free-review':
        startQuizSession('all', true);
        break;
      case 'start-deep-free':
        startDeepFreePractice(true);
        break;
      case 'evaluate-gemini':
        handleEvaluateWithGemini();
        break;
      case 'close-quiz':
        stopSpeechRecognition();
        state.sttListeningKey = null;
        state.quizSession = null;
        renderQuizPanel();
        break;
      case 'toggle-tier2-aid':
        if (state.quizSession) {
          state.quizSession.showTier2Aid = !state.quizSession.showTier2Aid;
          const activeLang = state.quizSession.groups[state.quizSession.groupIdx]?.langCode;
          if (activeLang === 'ja' && state.quizSession.showTier2Aid) {
            state.showFurigana = true;
          }
          renderQuizPanel();
        }
        break;
      case 'select-mcq': {
        const session = state.quizSession;
        if (!session || session.answered) return;
        const group = session.groups[session.groupIdx];
        const item = group.items[session.itemIdx];
        const chosen = session.currentOptions?.[Number(el.dataset.index)];
        session.selectedOption = chosen;
        session.answered = true;
        const isRight = chosen === item.prompt_it;
        session.prodFeedback = isRight
          ? { tone: 'success', text: 'Risposta corretta! Valuta quanto è stata fluida.' }
          : { tone: 'danger', text: 'Risposta errata — seleziona "Non ricordo" per ripeterla presto.' };
        renderQuizPanel();
        break;
      }
      case 'reveal-answer':
        if (state.quizSession) {
          state.quizSession.answered = true;
          renderQuizPanel();
        }
        break;
      case 'rate-card':
        handleRateCurrentCard(Number(el.dataset.quality));
        break;
      default:
        break;
    }
  });

  // Submit form di produzione (Tier 3 & Tier 4)
  document.addEventListener('submit', (e) => {
    const form = e.target;
    if (!form.matches('[data-action="submit-production"], [data-action="submit-tier4"]')) return;
    e.preventDefault();
    const session = state.quizSession;
    if (!session) return;

    const group = session.groups[session.groupIdx];
    const item = group.items[session.itemIdx];
    const input = form.querySelector('#quiz-prod-input');
    const userVal = input ? input.value.trim() : '';
    session.prodDraft = userVal;

    if (form.dataset.action === 'submit-production') {
      const check = checkProductionAnswer(userVal, item.prompt_l2, group.langCode);
      if (check.match) {
        session.prodFeedback = { tone: 'success', text: `Ottimo! Corrispondenza ${Math.round(check.closeness * 100)}%.` };
      } else if (check.almost) {
        session.prodFeedback = { tone: 'warning', text: 'Quasi esatto! Confronta i dettagli ortografici sotto.' };
      } else if (session.isDeepMode && userVal && (item.type === 'grammar' || userVal.split(/\s+/).length >= 3)) {
        session.prodFeedback = {
          tone: 'accent',
          text: `Tua frase: "${userVal}" — confronta sotto o clicca "Valuta con Gemini".`
        };
      } else {
        session.prodFeedback = { tone: 'danger', text: 'Confronta la tua risposta con la forma corretta.' };
      }
    } else {
      session.prodFeedback = {
        tone: 'accent',
        text: userVal ? `Tua frase: "${userVal}" — verifica regola e lessico qui sotto.` : 'Confronta con gli elementi target.'
      };
    }

    session.answered = true;
    renderQuizPanel();
  });

  // Topbar Sync & Impostazioni
  dom.syncBtn.addEventListener('click', () => runPushSync(false));
  dom.openSettingsBtn.addEventListener('click', openSettingsModal);
  dom.closeSettingsBtn.addEventListener('click', () => closeSettingsModal(true));
  dom.skipSettingsBtn.addEventListener('click', () => {
    closeSettingsModal(true);
    showToast('Modalità solo offline attiva. Puoi configurare le chiavi in qualsiasi momento.');
  });

  dom.settingsModal.addEventListener('click', (e) => {
    if (e.target === dom.settingsModal) closeSettingsModal(true);
  });

  // Tastiera globale: Escape per modale + Scorciatoie Desktop durante i Quiz (1-4, Spazio/Invio, R)
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !dom.settingsModal.classList.contains('is-hidden')) {
      closeSettingsModal(true);
      return;
    }

    // Scorciatoie Quiz Desktop (disattive se modale aperta, vista Statistiche o focus dentro un input)
    if (!dom.settingsModal.classList.contains('is-hidden')) return;
    if (state.activeView !== 'studio' || !state.quizSession) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (isTypingTarget(document.activeElement) || isTypingTarget(e.target)) return;

    const session = state.quizSession;

    if (session.finished) {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        state.quizSession = null;
        renderQuizPanel();
      }
      return;
    }

    const group = session.groups[session.groupIdx];
    const item = group?.items?.[session.itemIdx];
    if (!item) return;

    // R -> Riproduci audio TTS della carta corrente
    if (e.key === 'r' || e.key === 'R') {
      e.preventDefault();
      const targetSpeech = (item.difficulty_tier || 1) === 4 ? (item.example_l2 || item.prompt_l2) : item.prompt_l2;
      speakText(targetSpeech, group.langCode);
      return;
    }

    // Spazio / Invio -> Mostra risposta / avanza
    if (e.key === ' ' || e.key === 'Enter') {
      if (!session.answered) {
        e.preventDefault();
        session.answered = true;
        renderQuizPanel();
      }
      return;
    }

    // 1, 2, 3, 4 -> Voti SM-2 quando la risposta è visibile
    if (session.answered && ['1', '2', '3', '4'].includes(e.key)) {
      e.preventDefault();
      const qualityMap = { '1': 1, '2': 3, '3': 4, '4': 5 };
      handleRateCurrentCard(qualityMap[e.key]);
    }
  });

  dom.settingsModal.addEventListener('click', (e) => {
    const btn = e.target.closest('.toggle-secret');
    if (!btn) return;
    const input = document.getElementById(btn.dataset.target);
    if (!input) return;
    const hidden = input.type === 'password';
    input.type = hidden ? 'text' : 'password';
    btn.textContent = hidden ? 'Nascondi' : 'Mostra';
  });

  dom.settingsForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    state.settings = saveSettings({
      gemini_api_key: dom.inputGeminiKey.value,
      gemini_model: dom.inputGeminiModel.value,
      github_pat: dom.inputGithubPat.value,
      github_gist_id: dom.inputGistId.value,
      onboarding_done: true
    });

    dom.settingsLangSwitches.querySelectorAll('[data-lang-toggle]').forEach((cb) => {
      const code = cb.dataset.langToggle;
      if (state.db.languages[code]) {
        state.db.languages[code].profile.active = cb.checked;
      }
    });
    saveLocalDB(state.db);
    closeSettingsModal(true);
    renderAll();
    showToast('Impostazioni salvate nel localStorage.', 'success');

    if (state.settings.github_pat) {
      await runStartupPull();
    } else {
      updateSyncIndicator('idle', 'Solo locale');
    }
  });

  dom.manualSyncBtn.addEventListener('click', async () => {
    state.settings = saveSettings({
      gemini_api_key: dom.inputGeminiKey.value,
      gemini_model: dom.inputGeminiModel.value,
      github_pat: dom.inputGithubPat.value,
      github_gist_id: dom.inputGistId.value
    });
    await runStartupPull();
    dom.inputGistId.value = loadSettings().github_gist_id || '';
  });

  // Esporta Backup JSON (polyglot6_backup_YYYY-MM-DD.json)
  dom.exportBtn.addEventListener('click', () => {
    exportBackupJson(state.db, state.todayISO);
    showToast(`Backup polyglot6_backup_${state.todayISO}.json esportato.`, 'success');
  });

  // Importa Backup JSON con validazione rigorosa e sync su Gist
  dom.importInput.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      state.db = await importBackupJsonFile(file);
      ensureAllPhase0Daily();
      renderAll();
      showToast('Backup ripristinato con successo. Sincronizzazione su Gist…', 'success');
      runPushSync(true);
    } catch (err) {
      showToast(err.message || 'Errore validazione Backup JSON.', 'error');
    } finally {
      e.target.value = '';
    }
  });

  window.addEventListener('online', () => {
    showToast('Connessione ripristinata.');
    if (hasPendingSync()) {
      runPushSync(true);
    } else {
      runStartupPull();
    }
  });

  window.addEventListener('offline', () => {
    updateSyncIndicator('queued', hasPendingSync() ? 'Offline - Sync in coda' : 'Offline');
    showToast('Sei offline: i quiz SRS locali restano disponibili al 100%.');
  });
}

// ============================================================================
// BOOTSTRAP PWA (CON AGGIORNAMENTO IMMEDIATO SERVICE WORKER V3)
// ============================================================================

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  if (!(location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    return;
  }

  let refreshing = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (refreshing) return;
    refreshing = true;
    window.location.reload();
  });

  navigator.serviceWorker
    .register('./sw.js')
    .then((registration) => {
      if (registration.waiting) {
        registration.waiting.postMessage({ type: 'SKIP_WAITING' });
      }
      registration.addEventListener('updatefound', () => {
        const newWorker = registration.installing;
        if (!newWorker) return;
        newWorker.addEventListener('statechange', () => {
          if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
            newWorker.postMessage({ type: 'SKIP_WAITING' });
          }
        });
      });
    })
    .catch((err) => {
      console.warn('Registrazione Service Worker ignorata:', err);
    });
}

function init() {
  applyTheme(state.theme);
  registerServiceWorker();

  refreshVoices();
  if (isTtsSupported()) {
    window.speechSynthesis.onvoiceschanged = () => {
      refreshVoices();
      renderSpeechAffectedPanels();
    };
  }

  ensureAllPhase0Daily();
  bindEvents();
  renderAll();

  window.addEventListener('load', () => {
    bindPhase2Inputs();
  });

  if (!state.settings.onboarding_done && !state.settings.gemini_api_key && !state.settings.github_pat) {
    openSettingsModal();
  }

  runStartupPull();
}

init();
