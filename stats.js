/**
 * Polyglot6 — Modulo Statistiche di Studio & Backup JSON (Fase 3)
 * Retrocompatibile al 100% con polyglot6_db.json esistente su GitHub Gist:
 * salva i contatori giornalieri dentro profile.daily_activity (preservato da normalizeDB)
 * e usa fallback automatici su item.last_review / item.correct_count se assente.
 */

import {
  LANGUAGES,
  LANGUAGE_ORDER,
  getTodayISO,
  addDaysISO,
  getDueItemsForLang,
  normalizeDB,
  saveLocalDB,
  escapeHtml
} from './srs.js';

export const MASTERED_INTERVAL_DAYS = 21;
const HEATMAP_DAYS = 60;
const MAX_ACTIVITY_DAYS_STORED = 180;

// Ordine esplicito richiesto per il riepilogo delle 6 lingue (EN, FR, ES, DE, JA, HE)
export const STATS_LANGUAGE_ORDER = ['en', 'fr', 'es', 'de', 'ja', 'he'];

// ============================================================================
// 1. REGISTRAZIONE ATTIVITÀ GIORNALIERA (RETROCOMPATIBILE IN profile.daily_activity)
// ============================================================================

/**
 * Registra una carta ripassata nella data odierna dentro profile.daily_activity.
 * Non modifica lo schema top-level di polyglot6_db.json.
 */
export function recordDailyReview(db, langCode, isSuccess, todayStr = getTodayISO()) {
  const langState = db?.languages?.[langCode];
  if (!langState || !langState.profile) return;

  if (!langState.profile.daily_activity || typeof langState.profile.daily_activity !== 'object') {
    langState.profile.daily_activity = {};
  }

  const entry = langState.profile.daily_activity[todayStr] || { reviews: 0, correct: 0 };
  entry.reviews = (Number(entry.reviews) || 0) + 1;
  if (isSuccess) {
    entry.correct = (Number(entry.correct) || 0) + 1;
  }
  langState.profile.daily_activity[todayStr] = entry;

  // Mantiene lo storico compatto (ultimi 180 giorni) per tenere leggero il Gist
  const keys = Object.keys(langState.profile.daily_activity).sort();
  if (keys.length > MAX_ACTIVITY_DAYS_STORED) {
    for (const oldKey of keys.slice(0, keys.length - MAX_ACTIVITY_DAYS_STORED)) {
      delete langState.profile.daily_activity[oldKey];
    }
  }

  saveLocalDB(db);
}

/**
 * Aggrega il conteggio giornaliero globale delle carte completate su tutte le lingue.
 * Fallback automatico: per i DB già esistenti privi di daily_activity, ricava le date
 * dagli item già ripassati (item.last_review) senza perdere lo storico pregresso.
 */
export function buildDailyActivityMap(db) {
  const totals = {};

  for (const code of LANGUAGE_ORDER) {
    const langState = db?.languages?.[code];
    if (!langState) continue;

    const recorded = langState.profile?.daily_activity;
    const langRecordedDates = new Set();

    if (recorded && typeof recorded === 'object') {
      for (const [dateKey, val] of Object.entries(recorded)) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) continue;
        const count = typeof val === 'number' ? val : Number(val?.reviews) || 0;
        if (count > 0) {
          totals[dateKey] = (totals[dateKey] || 0) + count;
          langRecordedDates.add(dateKey);
        }
      }
    }

    // Fallback retrocompatibile per date pre-Fase 3 registrate solo su item.last_review
    for (const item of langState.items || []) {
      const lr = item?.last_review;
      if (lr && /^\d{4}-\d{2}-\d{2}$/.test(lr) && !langRecordedDates.has(lr)) {
        totals[lr] = (totals[lr] || 0) + 1;
      }
    }
  }

  return totals;
}

// ============================================================================
// 2. CALCOLO STREAK, METRICHE GLOBALI E STATISTICHE PER LINGUA
// ============================================================================

export function computeStreaks(dailyMap, todayStr = getTodayISO()) {
  const activeDates = Object.keys(dailyMap)
    .filter((d) => (dailyMap[d] || 0) > 0)
    .sort();

  if (activeDates.length === 0) {
    return { currentStreak: 0, bestStreak: 0 };
  }

  // Record streak su tutta la cronologia
  let bestStreak = 1;
  let running = 1;
  for (let i = 1; i < activeDates.length; i++) {
    if (addDaysISO(activeDates[i - 1], 1) === activeDates[i]) {
      running += 1;
      if (running > bestStreak) bestStreak = running;
    } else {
      running = 1;
    }
  }

  // Streak attuale: conta all'indietro da oggi, o da ieri se oggi non si è ancora ripassato
  const activeSet = new Set(activeDates);
  const yesterdayStr = addDaysISO(todayStr, -1);
  let cursor = activeSet.has(todayStr) ? todayStr : activeSet.has(yesterdayStr) ? yesterdayStr : null;
  let currentStreak = 0;

  while (cursor && activeSet.has(cursor)) {
    currentStreak += 1;
    cursor = addDaysISO(cursor, -1);
  }

  return { currentStreak, bestStreak };
}

export function computeStudyStats(db, todayStr = getTodayISO()) {
  const dailyMap = buildDailyActivityMap(db);
  const { currentStreak, bestStreak } = computeStreaks(dailyMap, todayStr);
  const reviewedToday = dailyMap[todayStr] || 0;

  let globalTotalReviews = 0;
  let globalCorrectReviews = 0;

  const perLanguage = STATS_LANGUAGE_ORDER.map((code) => {
    const meta = LANGUAGES[code];
    const ls = db?.languages?.[code];
    const items = ls?.items || [];
    const totalCards = items.length;
    const masteredCards = items.filter((it) => (Number(it.interval) || 0) >= MASTERED_INTERVAL_DAYS).length;
    const dueToday = ls?.profile?.active ? getDueItemsForLang(ls, todayStr).length : 0;

    let langReviews = 0;
    let langCorrect = 0;
    for (const it of items) {
      langReviews += Number(it.total_count) || 0;
      langCorrect += Number(it.correct_count) || 0;
    }

    globalTotalReviews += langReviews;
    globalCorrectReviews += langCorrect;

    const successRate = langReviews > 0 ? Math.round((langCorrect / langReviews) * 100) : null;
    const masteryPct = totalCards > 0 ? Math.round((masteredCards / totalCards) * 100) : 0;

    return {
      code,
      meta,
      active: Boolean(ls?.profile?.active),
      masteryScore: ls?.profile?.mastery_score ?? 85,
      totalCards,
      masteredCards,
      masteryPct,
      dueToday,
      totalReviews: langReviews,
      successRate
    };
  });

  const globalAccuracy = globalTotalReviews > 0
    ? Math.round((globalCorrectReviews / globalTotalReviews) * 100)
    : null;

  // Ultimi 60 giorni per la heatmap
  const heatmapDays = [];
  for (let offset = HEATMAP_DAYS - 1; offset >= 0; offset--) {
    const dateISO = addDaysISO(todayStr, -offset);
    const count = dailyMap[dateISO] || 0;
    let level = 0;
    if (count >= 15) level = 4;
    else if (count >= 8) level = 3;
    else if (count >= 4) level = 2;
    else if (count >= 1) level = 1;
    heatmapDays.push({ dateISO, count, level });
  }

  const totalLast60 = heatmapDays.reduce((s, d) => s + d.count, 0);

  return {
    currentStreak,
    bestStreak,
    reviewedToday,
    globalAccuracy,
    globalTotalReviews,
    heatmapDays,
    totalLast60,
    perLanguage
  };
}

// ============================================================================
// 3. RENDER HTML PURO DASHBOARD STATISTICHE + HEATMAP 60 GIORNI (ZERO LIBRERIE)
// ============================================================================

function formatShortItalianDate(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const months = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];
  return `${d} ${months[(m || 1) - 1]} ${y}`;
}

export function renderStatsViewHtml(db, todayStr = getTodayISO()) {
  const stats = computeStudyStats(db, todayStr);
  const startLabel = formatShortItalianDate(stats.heatmapDays[0].dateISO);
  const endLabel = formatShortItalianDate(stats.heatmapDays[stats.heatmapDays.length - 1].dateISO);

  return `
    <section class="stats-hero" aria-labelledby="stats-main-title">
      <div>
        <div class="day-eyebrow">
          <span>Panoramica progressi · ${escapeHtml(todayStr)}</span>
        </div>
        <h1 class="day-title" id="stats-main-title">Statistiche di Studio</h1>
        <p class="day-focus">Continuità giornaliera, padronanza SM-2 (intervallo ≥ 21 giorni) e accuratezza sulle 6 lingue.</p>
      </div>
    </section>

    <!-- 4 Metriche Globali -->
    <section class="stats-kpi-grid" aria-label="Metriche globali">
      <article class="kpi-card">
        <span class="kpi-label">Streak attuale</span>
        <strong class="kpi-value" id="stat-current-streak">${stats.currentStreak} ${stats.currentStreak === 1 ? 'giorno' : 'giorni'}</strong>
        <span class="kpi-sub">${stats.currentStreak > 0 ? 'Serie attiva' : 'Ripassa 1 carta oggi'}</span>
      </article>

      <article class="kpi-card">
        <span class="kpi-label">Record streak</span>
        <strong class="kpi-value" id="stat-best-streak">${stats.bestStreak} ${stats.bestStreak === 1 ? 'giorno' : 'giorni'}</strong>
        <span class="kpi-sub">Miglior serie consecutiva</span>
      </article>

      <article class="kpi-card">
        <span class="kpi-label">Carte ripassate oggi</span>
        <strong class="kpi-value" id="stat-today-cards">${stats.reviewedToday}</strong>
        <span class="kpi-sub">Completate il ${escapeHtml(formatShortItalianDate(todayStr))}</span>
      </article>

      <article class="kpi-card">
        <span class="kpi-label">Accuratezza media</span>
        <strong class="kpi-value" id="stat-global-accuracy">${stats.globalAccuracy !== null ? `${stats.globalAccuracy}%` : '—'}</strong>
        <span class="kpi-sub">${stats.globalTotalReviews} revisioni totali</span>
      </article>
    </section>

    <!-- Heatmap Attività Ultimi 60 Giorni (HTML/CSS puro) -->
    <section class="panel" aria-labelledby="heatmap-title">
      <div class="panel-header">
        <div>
          <h2 class="panel-title" id="heatmap-title">Attività ultimi 60 giorni</h2>
          <p class="panel-subtitle">${stats.totalLast60} ${stats.totalLast60 === 1 ? 'carta completata' : 'carte completate'} dal ${escapeHtml(startLabel)} al ${escapeHtml(endLabel)}</p>
        </div>
        <div class="heatmap-legend" aria-label="Legenda intensità">
          <span>Meno</span>
          <span class="hm-cell hm-l0" aria-hidden="true"></span>
          <span class="hm-cell hm-l1" aria-hidden="true"></span>
          <span class="hm-cell hm-l2" aria-hidden="true"></span>
          <span class="hm-cell hm-l3" aria-hidden="true"></span>
          <span class="hm-cell hm-l4" aria-hidden="true"></span>
          <span>Più</span>
        </div>
      </div>

      <div class="panel-body">
        <div class="heatmap-wrap">
          <div class="heatmap-grid" id="activity-heatmap" role="list" aria-label="Calendario attività ultimi 60 giorni">
            ${stats.heatmapDays.map((day) => {
              const label = `${formatShortItalianDate(day.dateISO)}: ${day.count} ${day.count === 1 ? 'carta' : 'carte'}`;
              const isToday = day.dateISO === todayStr;
              return `
                <div
                  class="hm-cell hm-l${day.level} ${isToday ? 'is-today' : ''}"
                  role="listitem"
                  title="${escapeHtml(label)}"
                  aria-label="${escapeHtml(label)}"
                  data-date="${day.dateISO}"
                  data-count="${day.count}"
                ></div>
              `;
            }).join('')}
          </div>
          <div class="heatmap-axis">
            <span>${escapeHtml(startLabel)}</span>
            <span>Oggi (${escapeHtml(endLabel)})</span>
          </div>
        </div>
      </div>
    </section>

    <!-- Riepilogo per ciascuna delle 6 lingue (EN, FR, ES, DE, JA, HE) -->
    <section class="panel" aria-labelledby="lang-stats-title">
      <div class="panel-header">
        <div>
          <h2 class="panel-title" id="lang-stats-title">Riepilogo per lingua</h2>
          <p class="panel-subtitle">Padroneggiate = carte con intervallo SM-2 ≥ ${MASTERED_INTERVAL_DAYS} giorni</p>
        </div>
      </div>

      <div class="panel-body">
        <div class="lang-stats-grid">
          ${stats.perLanguage.map((row) => {
            const barWidth = row.masteryPct > 0 ? Math.max(4, row.masteryPct) : 0;
            return `
              <article class="lang-stat-card ${row.active ? '' : 'is-paused'}" style="--lang-c:${row.meta.accent};">
                <div class="lang-stat-head">
                  <div class="lang-stat-title">
                    <span class="lang-dot" style="background:${row.meta.accent}"></span>
                    <strong>${escapeHtml(row.meta.name)}</strong>
                    <span class="tier-badge">${escapeHtml(row.meta.short)}</span>
                    ${row.active ? '' : '<span class="tier-badge">In pausa</span>'}
                  </div>
                  <span class="lang-stat-rate">${row.successRate !== null ? `${row.successRate}% successo` : 'Nessun ripasso'}</span>
                </div>

                <div class="lang-progress-wrap">
                  <div class="progress-track" aria-label="Avanzamento padroneggiate ${escapeHtml(row.meta.name)}: ${row.masteryPct}%">
                    <div class="progress-fill" style="width:${barWidth}%;background:${row.meta.accent};"></div>
                  </div>
                  <span class="lang-progress-label">${row.masteredCards}/${row.totalCards} padroneggiate (${row.masteryPct}%)</span>
                </div>

                <div class="lang-stat-metrics">
                  <div class="lang-mini-stat">
                    <span>Totali</span>
                    <strong>${row.totalCards}</strong>
                  </div>
                  <div class="lang-mini-stat">
                    <span>Padroneggiate</span>
                    <strong>${row.masteredCards}</strong>
                  </div>
                  <div class="lang-mini-stat">
                    <span>In scadenza</span>
                    <strong>${row.dueToday}</strong>
                  </div>
                  <div class="lang-mini-stat">
                    <span>Successo</span>
                    <strong>${row.successRate !== null ? `${row.successRate}%` : '—'}</strong>
                  </div>
                </div>
              </article>
            `;
          }).join('')}
        </div>
      </div>
    </section>
  `;
}

// ============================================================================
// 4. BACKUP & RIPRISTINO JSON CON VALIDAZIONE RIGOROSA
// ============================================================================

/**
 * Esporta il database completo come polyglot6_backup_YYYY-MM-DD.json
 */
export function exportBackupJson(db, todayStr = getTodayISO()) {
  const payload = JSON.stringify(db, null, 2);
  const blob = new Blob([payload], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `polyglot6_backup_${todayStr}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Valida rigorosamente la struttura di un backup Polyglot6 prima di sovrascrivere localStorage.
 */
export function validateBackupStructure(parsed) {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Backup non valido: il file deve contenere un oggetto JSON.');
  }
  if (!parsed.languages || typeof parsed.languages !== 'object' || Array.isArray(parsed.languages)) {
    throw new Error('Backup non valido: campo "languages" mancante o corrotto.');
  }

  const foundLangs = LANGUAGE_ORDER.filter((code) => Object.prototype.hasOwnProperty.call(parsed.languages, code));
  if (foundLangs.length === 0) {
    throw new Error('Backup non valido: nessuna lingua Polyglot6 riconosciuta (de, ja, es, en, he, fr).');
  }

  for (const code of foundLangs) {
    const langObj = parsed.languages[code];
    if (!langObj || typeof langObj !== 'object' || Array.isArray(langObj)) {
      throw new Error(`Backup non valido: dati corrotti per la lingua "${code}".`);
    }
    if (langObj.profile !== undefined && (typeof langObj.profile !== 'object' || langObj.profile === null || Array.isArray(langObj.profile))) {
      throw new Error(`Backup non valido: "profile" non valido per "${code}".`);
    }
    if (!Array.isArray(langObj.items)) {
      throw new Error(`Backup non valido: elenco "items" mancante per "${code}".`);
    }
    for (const item of langObj.items) {
      if (!item || typeof item !== 'object' || typeof item.id !== 'string' || (!item.prompt_l2 && !item.prompt_it)) {
        throw new Error(`Backup non valido: item SRS malformato nella lingua "${code}".`);
      }
    }
  }

  return true;
}

/**
 * Legge, valida e importa un file JSON di backup nel localStorage.
 */
export async function importBackupJsonFile(file) {
  let parsed;
  try {
    const text = await file.text();
    parsed = JSON.parse(text);
  } catch {
    throw new Error('File non leggibile: assicurati di selezionare un JSON valido.');
  }

  validateBackupStructure(parsed);
  const normalized = normalizeDB(parsed);
  saveLocalDB(normalized, true);
  return normalized;
}
