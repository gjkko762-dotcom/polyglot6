/**
 * Polyglot6 — Applicazione Principale (Fase 1 Core)
 * Coordina calendario settimanale, modalità di studio, teoria AI, quiz SRS locale,
 * UI RTL/Niqqud (HE), Furigana <ruby> (JP), TTS Web Speech API e sync GitHub Gist.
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

import { generateDailyTheory, generateDeepMiniDialogue } from './api.js';

import {
  loadSettings,
  saveSettings,
  hasPendingSync,
  pullFromGist,
  pushToGist,
  exportDBToFile,
  importDBFromFile
} from './sync.js';

// ============================================================================
// STATO GLOBALE APPLICAZIONE
// ============================================================================

const state = {
  db: loadLocalDB(),
  settings: loadSettings(),
  todayISO: getTodayISO(),
  realDayOfWeek: new Date().getDay(),
  selectedDayOfWeek: new Date().getDay(),
  studyMode: 'standard', // 'lampo' | 'standard' | 'deep'
  deepTab: 'dialogue', // 'dialogue' | 'speaking'
  showFurigana: true,
  showNiqqud: true,
  theoryLoading: false,
  theoryError: null,
  dialogueCache: {},
  dialogueLoading: false,
  dialogueError: null,
  dialogueShowModel: false,
  quizSession: null,
  syncState: 'idle', // 'idle' | 'syncing' | 'synced' | 'queued' | 'error'
  syncMessage: 'Solo locale',
  availableVoices: {} // { de: SpeechSynthesisVoice|null, ... }
};

// ============================================================================
// DOM REFERENCES
// ============================================================================

const dom = {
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
// UTILITY: TOAST, TTS (WEB SPEECH API), FORMATTING SCRIPT (RUBY / RTL NIQQUD)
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

function detectAvailableVoices() {
  const map = {};
  for (const code of LANGUAGE_ORDER) {
    map[code] = null;
  }

  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    state.availableVoices = map;
    return;
  }

  const voices = window.speechSynthesis.getVoices() || [];
  if (voices.length === 0) {
    state.availableVoices = map;
    return;
  }

  for (const code of LANGUAGE_ORDER) {
    const target = LANGUAGES[code].speechLang.toLowerCase();
    const prefix = target.split('-')[0];
    // Preferenza: match esatto, poi prefisso lingua (es. he / iw per ebraico)
    const altPrefix = code === 'he' ? 'iw' : null;
    const found =
      voices.find((v) => v.lang.toLowerCase() === target) ||
      voices.find((v) => v.lang.toLowerCase().startsWith(prefix)) ||
      (altPrefix ? voices.find((v) => v.lang.toLowerCase().startsWith(altPrefix)) : null) ||
      null;
    map[code] = found;
  }

  state.availableVoices = map;
}

function hasVoiceFor(langCode) {
  return Boolean(state.availableVoices[langCode]);
}

function speakText(rawText, langCode) {
  const voice = state.availableVoices[langCode];
  if (!voice || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const clean = stripRubyMarkup(rawText);
    const utter = new SpeechSynthesisUtterance(clean);
    utter.voice = voice;
    utter.lang = voice.lang || LANGUAGES[langCode].speechLang;
    utter.rate = langCode === 'ja' || langCode === 'he' ? 0.9 : 0.96;
    window.speechSynthesis.speak(utter);
  } catch (err) {
    console.warn('TTS non disponibile:', err);
  }
}

function renderTtsButtonHtml(text, langCode) {
  const available = hasVoiceFor(langCode);
  const safeText = escapeHtml(stripRubyMarkup(text));
  const title = available
    ? `Ascolta pronuncia (${LANGUAGES[langCode].speechLang})`
    : `Voce ${LANGUAGES[langCode].speechLang} non disponibile sul dispositivo`;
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

function getSelectedScheduleEntry() {
  return WEEK_SCHEDULE.find((s) => s.dayOfWeek === state.selectedDayOfWeek) || WEEK_SCHEDULE[0];
}

function getSelectedLangCode() {
  return getSelectedScheduleEntry().langCode; // null se Domenica Buffer
}

function applyThemeAccent() {
  const langCode = getSelectedLangCode();
  const theme = langCode ? LANGUAGES[langCode] : BUFFER_THEME;
  const root = document.documentElement;
  root.style.setProperty('--accent', theme.accent);
  root.style.setProperty('--accent-soft', theme.accentSoft);
  root.style.setProperty('--accent-ink', theme.accentInk);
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
      showToast(`Nuovo Gist privato creato (ID: ${res.gistId.slice(0, 8)}…)`, 'success');
    } else if (res.status === 'pushed') {
      updateSyncIndicator('synced', 'Sincronizzato');
    }
  } catch (err) {
    console.error('Sync push error:', err);
    updateSyncIndicator('error', 'Errore Sync');
    showToast(err.message, 'error');
  }
}

function ensureAllPhase0Daily() {
  let introMessages = [];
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

  // Aggiorna selettore modalità
  dom.modeSegmented.querySelectorAll('.mode-btn').forEach((btn) => {
    const active = btn.dataset.mode === state.studyMode;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-checked', active ? 'true' : 'false');
  });

  const hints = {
    lampo: 'Solo Quiz SRS prioritario (max 2 item/lingua attiva). Zero chiamate API.',
    standard: '1 modulo teoria atomica del giorno + Quiz SRS (max 5 item/lingua, raggruppati).',
    deep: 'Standard + blocco extra contestuale (Mini-dialogo AI o Speaking Fase 2).'
  };
  dom.modeHint.textContent = hints[state.studyMode];
}

// ============================================================================
// RENDER: PANNELLO TEORIA DEL GIORNO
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

function renderTheoryPanel() {
  const slot = getSelectedScheduleEntry();
  const langCode = slot.langCode;

  // Controlli header (toggle Furigana/Niqqud + Rigenera)
  const controls = [];

  if (langCode === 'ja') {
    controls.push(`
      <button type="button" class="chip-btn ${state.showFurigana ? 'is-active' : ''}" data-action="toggle-furigana">
        Furigana: ${state.showFurigana ? 'ON' : 'OFF'}
      </button>
    `);
  } else if (langCode === 'he') {
    controls.push(`
      <button type="button" class="chip-btn ${state.showNiqqud ? 'is-active' : ''}" data-action="toggle-niqqud">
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
                <span class="tier-badge">${LANGUAGES[e.langCode].short}</span>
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

  dom.theorySubtitle.textContent = `${meta.name} · ${state.todayISO} · ${cachedLesson ? 'In cache locale' : '1 chiamata API/giorno'}`;

  // Caso 2: Modalità Lampo (5 min -> zero API)
  if (state.studyMode === 'lampo') {
    dom.theoryControls.innerHTML = controls.join('');
    dom.theoryBody.innerHTML = `
      ${renderPhase0Banner(langCode, langState)}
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

  // Errore API con pulsante Rigenera esplicito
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
      ${(cachedLesson.examples || []).map((ex) => `
        <div class="example-item">
          <div class="example-top">
            <div class="example-l2">
              ${renderTargetTextHtml(ex.l2_annotated || ex.l2, ex.l2, langCode, showAids)}
            </div>
            ${renderTtsButtonHtml(ex.l2, langCode)}
          </div>
          <div class="example-phonetic">${escapeHtml(ex.phonetic || '')}</div>
          <div class="example-it">${escapeHtml(ex.it || '')}</div>
          ${ex.note ? `<div class="example-note">${escapeHtml(ex.note)}</div>` : ''}
        </div>
      `).join('')}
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
}

// ============================================================================
// RENDER: PANNELLO QUIZ SRS LOCALE (100% OFFLINE, RAGGRUPPATO PER LINGUA)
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

  // Se sessione quiz attiva -> mostra lo stage della carta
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

  if (totalDueCards === 0) {
    dom.quizBody.innerHTML = `
      <div class="empty-state">
        <h3>Tutti gli item SRS sono in pari</h3>
        <p>Hai completato tutte le revisioni in scadenza per oggi (${state.todayISO}). Puoi generare una nuova lezione di teoria oppure fare un ripasso extra.</p>
        <div class="queue-actions">
          <button type="button" class="btn-secondary" data-action="start-free-review">Ripasso libero (senza scadenza)</button>
        </div>
      </div>
    `;
    return;
  }

  dom.quizBody.innerHTML = `
    <div class="queue-overview">
      <p class="panel-subtitle" style="margin:0;">
        Coda di oggi in modalità <strong>${state.studyMode.toUpperCase()}</strong>: gli item sono divisi in blocchi sequenziali per lingua (mai mescolati tra loro).
      </p>

      <div class="queue-lang-list">
        ${groups.map((g) => {
          const meta = LANGUAGES[g.langCode];
          const ls = state.db.languages[g.langCode];
          const tiers = [...new Set(g.items.map((it) => `L${it.difficulty_tier || 1}`))].join(', ');
          return `
            <div class="queue-lang-row">
              <div class="queue-lang-left">
                <span class="lang-dot" style="background:${meta.accent}"></span>
                <div>
                  <div class="queue-lang-name">${meta.name} (${meta.short})</div>
                  <div class="queue-lang-meta">Mastery ${ls.profile.mastery_score}% · Livelli: ${tiers}</div>
                </div>
              </div>
              <span class="queue-count">${g.items.length} ${g.items.length === 1 ? 'carta' : 'carte'}</span>
            </div>
          `;
        }).join('')}
      </div>

      <div class="queue-actions">
        <button type="button" class="btn-primary" id="btn-start-quiz-all" data-action="start-quiz" data-scope="all">
          Inizia Quiz SRS (${totalDueCards} carte)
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

  // Sessione completata?
  if (session.finished) {
    dom.quizControls.innerHTML = '';
    const acc = session.reviewedCount > 0 ? Math.round((session.correctCount / session.reviewedCount) * 100) : 100;
    dom.quizBody.innerHTML = `
      <div class="empty-state">
        <h3>Sessione Quiz completata</h3>
        <p>Hai revisionato <strong>${session.reviewedCount}</strong> item con un’accuratezza del <strong>${acc}%</strong>. Le prossime scadenze SM-2 sono state salvate in locale.</p>
        ${session.unlockedPhase0Langs.length > 0 ? `
          <div class="metric-chip tone-success">
            Traguardo: Fase 0 completata (≥90%) per ${session.unlockedPhase0Langs.map((c) => LANGUAGES[c].name).join(', ')} — Grammatica sbloccata!
          </div>
        ` : ''}
        <div class="queue-actions">
          <button type="button" class="btn-primary" data-action="close-quiz">Torna alla panoramica</button>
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

  // Regole aiuti visivi per livello di difficoltà:
  // Tier 1: ON | Tier 2: OFF di default + toggle su richiesta | Tier 3 & 4: OFF
  const showVisualAids = tier === 1 ? true : tier === 2 ? Boolean(session.showTier2Aid) : false;
  const canToggleAids = tier === 2 && (langCode === 'ja' || langCode === 'he');
  const aidLabel = langCode === 'ja' ? 'Furigana' : 'Niqqud';

  dom.quizControls.innerHTML = `
    <button type="button" class="btn-ghost btn-sm" data-action="close-quiz">Esci</button>
  `;

  const typeLabels = {
    vocab: 'Vocabolo',
    grammar: 'Regola grammaticale',
    character: `Carattere · ${item.script || 'Fase 0'}`
  };

  let promptAreaHtml = '';
  let interactionHtml = '';

  if (tier === 1) {
    // LIVELLO 1: Scelta Multipla (aiuti ON)
    if (!session.currentOptions) {
      session.currentOptions = buildMultipleChoiceOptions(langState, item, langCode);
    }
    promptAreaHtml = `
      <div class="quiz-prompt-box">
        <div class="quiz-prompt-main">
          ${renderTargetTextHtml(item.prompt_l2_annotated || item.prompt_l2, item.prompt_l2, langCode, true)}
        </div>
        ${item.phonetic ? `<div class="quiz-prompt-phonetic">${escapeHtml(item.phonetic)}</div>` : ''}
        ${renderTtsButtonHtml(item.prompt_l2, langCode)}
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
    // LIVELLO 2: Traduzione passiva L2 → IT (aiuti visivi su richiesta)
    promptAreaHtml = `
      <div class="quiz-prompt-box">
        <div class="quiz-prompt-main">
          ${renderTargetTextHtml(item.prompt_l2_annotated || item.prompt_l2, item.prompt_l2, langCode, showVisualAids)}
        </div>
        ${item.phonetic ? `<div class="quiz-prompt-phonetic">${escapeHtml(item.phonetic)}</div>` : ''}
        <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin-top:4px;">
          ${renderTtsButtonHtml(item.prompt_l2, langCode)}
          ${canToggleAids ? `
            <button type="button" class="chip-btn ${showVisualAids ? 'is-active' : ''}" data-action="toggle-tier2-aid">
              ${showVisualAids ? `Nascondi ${aidLabel}` : `Mostra ${aidLabel}`}
            </button>
          ` : ''}
        </div>
      </div>
    `;

    if (!session.answered) {
      interactionHtml = `
        <button type="button" class="btn-primary" data-action="reveal-answer">
          Mostra traduzione in italiano
        </button>
      `;
    }
  } else if (tier === 3) {
    // LIVELLO 3: Produzione attiva IT → L2 (aiuti OFF)
    promptAreaHtml = `
      <div class="quiz-prompt-box">
        <span class="quiz-prompt-hint">Traduci / produci in ${meta.name}:</span>
        <div class="quiz-prompt-main">${escapeHtml(item.prompt_it)}</div>
        ${item.hint ? `<div class="quiz-prompt-hint">Indizio: ${escapeHtml(item.hint)}</div>` : ''}
      </div>
    `;

    const phase2InputHint =
      langCode === 'ja'
        ? `<div class="phase2-placeholder"><span>Conversione live romaji → kana (WanaKana)</span><span class="phase2-tag">Fase 2</span></div>`
        : langCode === 'he'
          ? `<div class="phase2-placeholder"><span>Tastiera virtuale ebraica cliccabile (RTL)</span><span class="phase2-tag">Fase 2</span></div>`
          : '';

    if (!session.answered) {
      interactionHtml = `
        <form class="prod-form" data-action="submit-production">
          <input
            type="text"
            id="quiz-prod-input"
            class="prod-input ${langCode === 'he' ? 'script-he' : langCode === 'ja' ? 'script-ja' : ''}"
            ${langCode === 'he' ? 'dir="rtl"' : ''}
            placeholder="Scrivi in ${meta.name}…"
            autocomplete="off"
            autocapitalize="off"
            spellcheck="false"
          />
          ${phase2InputHint}
          <div class="queue-actions">
            <button type="submit" class="btn-primary">Verifica risposta</button>
            <button type="button" class="btn-ghost" data-action="reveal-answer">Mostra soluzione</button>
          </div>
        </form>
      `;
    }
  } else {
    // LIVELLO 4: Frase combinata (vecchia regola + nuovo lessico), aiuti OFF
    const combo = buildTier4Combination(langState, item);
    promptAreaHtml = `
      <div class="quiz-prompt-box">
        <span class="quiz-prompt-hint">Livello 4 — Componi una frase in ${meta.name} combinando:</span>
        <div class="tier4-combo">
          ${combo.ruleItem ? `<div><strong>Regola:</strong> ${escapeHtml(combo.ruleItem.prompt_l2)} (${escapeHtml(combo.ruleItem.prompt_it)})</div>` : ''}
          ${combo.vocabItem ? `<div><strong>Lessico:</strong> ${escapeHtml(combo.vocabItem.prompt_it)}</div>` : ''}
        </div>
      </div>
    `;

    const phase2InputHint =
      langCode === 'ja'
        ? `<div class="phase2-placeholder"><span>WanaKana romaji → kana</span><span class="phase2-tag">Fase 2</span></div>`
        : langCode === 'he'
          ? `<div class="phase2-placeholder"><span>Tastiera virtuale ebraica / tessere parole</span><span class="phase2-tag">Fase 2</span></div>`
          : '';

    if (!session.answered) {
      interactionHtml = `
        <form class="prod-form" data-action="submit-tier4">
          <input
            type="text"
            id="quiz-prod-input"
            class="prod-input ${langCode === 'he' ? 'script-he' : langCode === 'ja' ? 'script-ja' : ''}"
            ${langCode === 'he' ? 'dir="rtl"' : ''}
            placeholder="Scrivi la tua frase combinata in ${meta.name}…"
            autocomplete="off"
          />
          ${phase2InputHint}
          <button type="submit" class="btn-primary">Confronta e autovaluta</button>
        </form>
      `;
    }
  }

  // Area risposta rivelata + 4 pulsanti SM-2
  let answerBlockHtml = '';
  if (session.answered) {
    const feedbackBanner = session.prodFeedback
      ? `<div class="metric-chip tone-${session.prodFeedback.tone}">${escapeHtml(session.prodFeedback.text)}</div>`
      : '';

    answerBlockHtml = `
      <div class="answer-reveal">
        ${feedbackBanner}
        <div class="answer-main">
          ${tier >= 3
            ? renderTargetTextHtml(item.prompt_l2_annotated || item.prompt_l2, item.prompt_l2, langCode, true)
            : escapeHtml(item.prompt_it)}
        </div>
        ${item.phonetic ? `<div class="quiz-prompt-phonetic">${escapeHtml(item.phonetic)}</div>` : ''}
        ${item.hint ? `<div class="quiz-prompt-hint">${escapeHtml(item.hint)}</div>` : ''}
        ${item.example_l2 ? `
          <div class="answer-example">
            <div>${renderTargetTextHtml(item.example_l2, item.example_l2, langCode, true)}</div>
            ${item.example_it ? `<div>${escapeHtml(item.example_it)}</div>` : ''}
          </div>
        ` : ''}
        <div style="margin-top:4px;">${renderTtsButtonHtml(item.prompt_l2, langCode)}</div>
      </div>

      <div class="rating-grid" aria-label="Valutazione SM-2">
        <button type="button" class="rate-btn rate-again" data-action="rate-card" data-quality="1">
          <strong>Non ricordo</strong>
          <span>${predictNextIntervalLabel(item, 1)}</span>
        </button>
        <button type="button" class="rate-btn rate-hard" data-action="rate-card" data-quality="3">
          <strong>Difficile</strong>
          <span>${predictNextIntervalLabel(item, 3)}</span>
        </button>
        <button type="button" class="rate-btn rate-good" data-action="rate-card" data-quality="4">
          <strong>Bene</strong>
          <span>${predictNextIntervalLabel(item, 4)}</span>
        </button>
        <button type="button" class="rate-btn rate-easy" data-action="rate-card" data-quality="5">
          <strong>Facile</strong>
          <span>${predictNextIntervalLabel(item, 5)}</span>
        </button>
      </div>
    `;
  }

  dom.quizBody.innerHTML = `
    <div class="quiz-stage">
      <div class="quiz-lang-banner" style="--quiz-accent-soft:${meta.accentSoft};--quiz-accent-ink:${meta.accentInk};">
        <span>Blocco ${session.groupIdx + 1}/${session.groups.length} · ${meta.name} (${meta.short})</span>
        <span>Carta ${session.itemIdx + 1}/${group.items.length}</span>
      </div>

      <div class="quiz-card">
        <div class="quiz-card-top">
          <span class="tier-badge">${escapeHtml(typeLabels[item.type] || 'Item SRS')}</span>
          <span class="tier-badge">Livello ${tier} · ${escapeHtml(tierMeta.modeLabel)}</span>
        </div>

        ${promptAreaHtml}
        ${interactionHtml}
        ${answerBlockHtml}
      </div>
    </div>
  `;

  if (!session.answered && tier >= 3) {
    const inp = document.getElementById('quiz-prod-input');
    if (inp) inp.focus();
  }
}

// ============================================================================
// RENDER: BLOCCO EXTRA MODALITÀ DEEP (30 MIN)
// ============================================================================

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

  if (state.deepTab === 'speaking') {
    dom.deepBody.innerHTML = `
      <div class="empty-state">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
          <h3>Pratica Speaking Ibrida</h3>
          <span class="phase2-tag">In arrivo nella Fase 2</span>
        </div>
        <p>La registrazione audio e l’analisi della pronuncia verranno attivate nella Fase 2 dopo il test del core. Architettura già predisposta:</p>
        <div class="context-preview">
          <span class="metric-chip">1. SpeechRecognition locale (~15% tolleranza)</span>
          <span class="metric-chip">2. Analizza pronuncia AI (MediaRecorder max 5s → Gemini)</span>
          <span class="metric-chip">3. Fallback manuale Shadowing + autovalutazione</span>
        </div>
        <div class="queue-actions">
          <button type="button" class="btn-secondary" disabled>Avvia riconoscimento locale (Fase 2)</button>
          <button type="button" class="btn-secondary" disabled>Analizza pronuncia AI · 5s (Fase 2)</button>
        </div>
      </div>
    `;
    return;
  }

  const meta = LANGUAGES[langCode];
  const cached = state.dialogueCache[langCode];
  const showAids = langCode === 'ja' ? state.showFurigana : langCode === 'he' ? state.showNiqqud : true;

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
      ${(cached.turns || []).map((t) => `
        <div class="dialogue-turn">
          <div class="example-top">
            <span class="dialogue-speaker">${escapeHtml(t.speaker)}</span>
            ${renderTtsButtonHtml(t.l2, langCode)}
          </div>
          <div class="example-l2" style="font-size:16px;">
            ${renderTargetTextHtml(t.l2_annotated || t.l2, t.l2, langCode, showAids)}
          </div>
          <div class="example-phonetic">${escapeHtml(t.phonetic || '')}</div>
          <div class="example-it">${escapeHtml(t.it || '')}</div>
        </div>
      `).join('')}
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
    // Push automatico a fine generazione teoria
    runPushSync(true);
  } catch (err) {
    console.error('Errore generazione teoria:', err);
    state.theoryLoading = false;
    state.theoryError = err.message || 'Errore sconosciuto durante la chiamata a Gemini API.';
    renderTheoryPanel();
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
  }
}

function startQuizSession(scope = 'all', freeReview = false) {
  const slot = getSelectedScheduleEntry();
  const focusLang = slot.langCode;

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
    showToast('Nessun item disponibile per il quiz.');
    return;
  }

  state.quizSession = {
    groups,
    groupIdx: 0,
    itemIdx: 0,
    answered: false,
    selectedOption: null,
    currentOptions: null,
    prodFeedback: null,
    showTier2Aid: false,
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

  const group = session.groups[session.groupIdx];
  const item = group.items[session.itemIdx];
  const result = reviewItem(state.db, group.langCode, item.id, quality, state.todayISO);

  session.reviewedCount += 1;
  if (quality >= 3) session.correctCount += 1;
  if (result?.phase0JustUnlocked) {
    session.unlockedPhase0Langs.push(group.langCode);
    showToast(`Fase 0 completata per ${LANGUAGES[group.langCode].name}! Grammatica sbloccata.`, 'success');
  }

  // Avanza alla prossima carta dello stesso blocco lingua, poi al blocco successivo
  session.answered = false;
  session.selectedOption = null;
  session.currentOptions = null;
  session.prodFeedback = null;
  session.showTier2Aid = false;

  if (session.itemIdx + 1 < group.items.length) {
    session.itemIdx += 1;
  } else if (session.groupIdx + 1 < session.groups.length) {
    session.groupIdx += 1;
    session.itemIdx = 0;
  } else {
    session.finished = true;
    // Push automatico sul GitHub Gist a fine sessione quiz
    runPushSync(true);
  }

  renderWeekStrip();
  renderHero();
  renderTheoryPanel();
  renderQuizPanel();
}

// ============================================================================
// RENDER COMPLETO & EVENT DELEGATION
// ============================================================================

function renderAll() {
  applyThemeAccent();
  renderWeekStrip();
  renderHero();
  renderTheoryPanel();
  renderQuizPanel();
  renderDeepPanel();
}

function bindEvents() {
  // Calendario settimanale
  dom.weekStrip.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-day]');
    if (!btn) return;
    state.selectedDayOfWeek = Number(btn.dataset.day);
    state.theoryError = null;
    state.dialogueError = null;
    renderAll();
  });

  // Selettore Modalità di studio (Lampo / Standard / Deep)
  dom.modeSegmented.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-mode]');
    if (!btn) return;
    state.studyMode = btn.dataset.mode;
    renderAll();
  });

  // Deep mode tabs
  dom.panelDeep.addEventListener('click', (e) => {
    const tab = e.target.closest('[data-deep-tab]');
    if (tab) {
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
    } else if (action === 'speak') {
      speakText(actionEl.dataset.text, actionEl.dataset.lang);
    }
  });

  // Delegazione globale su Teoria & Quiz
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-action]');
    if (!el) return;
    const action = el.dataset.action;

    switch (action) {
      case 'speak':
        speakText(el.dataset.text, el.dataset.lang);
        break;
      case 'toggle-furigana':
        state.showFurigana = !state.showFurigana;
        renderTheoryPanel();
        renderDeepPanel();
        break;
      case 'toggle-niqqud':
        state.showNiqqud = !state.showNiqqud;
        renderTheoryPanel();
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
      case 'close-quiz':
        state.quizSession = null;
        renderQuizPanel();
        break;
      case 'toggle-tier2-aid':
        if (state.quizSession) {
          state.quizSession.showTier2Aid = !state.quizSession.showTier2Aid;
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

    if (form.dataset.action === 'submit-production') {
      const check = checkProductionAnswer(userVal, item.prompt_l2, group.langCode);
      if (check.match) {
        session.prodFeedback = { tone: 'success', text: `Ottimo! Corrispondenza ${Math.round(check.closeness * 100)}%.` };
      } else if (check.almost) {
        session.prodFeedback = { tone: 'warning', text: 'Quasi esatto! Confronta i dettagli ortografici sotto.' };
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

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !dom.settingsModal.classList.contains('is-hidden')) {
      closeSettingsModal(true);
    }
  });

  // Mostra/Nascondi password nelle impostazioni
  dom.settingsModal.addEventListener('click', (e) => {
    const btn = e.target.closest('.toggle-secret');
    if (!btn) return;
    const input = document.getElementById(btn.dataset.target);
    if (!input) return;
    const hidden = input.type === 'password';
    input.type = hidden ? 'text' : 'password';
    btn.textContent = hidden ? 'Nascondi' : 'Mostra';
  });

  // Salvataggio impostazioni
  dom.settingsForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    state.settings = saveSettings({
      gemini_api_key: dom.inputGeminiKey.value,
      gemini_model: dom.inputGeminiModel.value,
      github_pat: dom.inputGithubPat.value,
      github_gist_id: dom.inputGistId.value,
      onboarding_done: true
    });

    // Applica stati active / paused per le 6 lingue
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

  // Backup manuale & Sync
  dom.manualSyncBtn.addEventListener('click', async () => {
    // Salva temporaneamente campi PAT/Gist prima di sincronizzare
    state.settings = saveSettings({
      gemini_api_key: dom.inputGeminiKey.value,
      gemini_model: dom.inputGeminiModel.value,
      github_pat: dom.inputGithubPat.value,
      github_gist_id: dom.inputGistId.value
    });
    await runStartupPull();
    dom.inputGistId.value = loadSettings().github_gist_id || '';
  });

  dom.exportBtn.addEventListener('click', () => {
    exportDBToFile(state.db);
    showToast('Esportazione polyglot6_db.json avviata.', 'success');
  });

  dom.importInput.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      state.db = await importDBFromFile(file);
      ensureAllPhase0Daily();
      renderAll();
      showToast('Database importato correttamente.', 'success');
      runPushSync(true);
    } catch (err) {
      showToast(err.message || 'Errore importazione JSON.', 'error');
    } finally {
      e.target.value = '';
    }
  });

  // Eventi rete Online / Offline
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
// BOOTSTRAP PWA
// ============================================================================

function registerServiceWorker() {
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    navigator.serviceWorker.register('./sw.js').catch((err) => {
      console.warn('Registrazione Service Worker ignorata:', err);
    });
  }
}

function init() {
  registerServiceWorker();

  // Rilevamento voci TTS (Web Speech API)
  detectAvailableVoices();
  if ('speechSynthesis' in window) {
    window.speechSynthesis.onvoiceschanged = () => {
      detectAvailableVoices();
      renderTheoryPanel();
      renderQuizPanel();
      renderDeepPanel();
    };
  }

  // Fase 0: auto-introduzione giornaliera (2 caratteri/giorno per JP e HE)
  ensureAllPhase0Daily();

  bindEvents();
  renderAll();

  // Modale di configurazione automatica al primo avvio (zero hardcoding)
  if (!state.settings.onboarding_done && !state.settings.gemini_api_key && !state.settings.github_pat) {
    openSettingsModal();
  }

  // Sync iniziale con GitHub Gist se configurato
  runStartupPull();
}

init();
