/**
 * Polyglot6 — Modulo Input Avanzato (Fase 2)
 * 1. Binding sicuro di WanaKana (romaji → Hiragana/Katakana) per input giapponesi
 * 2. Tastiera virtuale compatta Ebraica RTL con layout standard + 5 lettere Sofit
 *    senza far aprire la tastiera nativa su mobile (inputmode="none").
 */

// ============================================================================
// 1. WANAKANA (GIAPPONESE)
// ============================================================================

const boundInputs = new WeakSet();

export function isWanaKanaLoaded() {
  return typeof window !== 'undefined' && Boolean(window.wanakana && typeof window.wanakana.bind === 'function');
}

export function bindWanaKana(inputEl) {
  if (!inputEl || !isWanaKanaLoaded()) return false;
  if (boundInputs.has(inputEl)) return true;
  try {
    window.wanakana.bind(inputEl, { IMEMode: true });
    boundInputs.add(inputEl);
    return true;
  } catch (err) {
    console.warn('WanaKana bind non riuscito:', err);
    return false;
  }
}

export function unbindWanaKana(inputEl) {
  if (!inputEl || !isWanaKanaLoaded()) return;
  if (!boundInputs.has(inputEl)) return;
  try {
    window.wanakana.unbind(inputEl);
  } catch {
    // ignora se già scollegato
  } finally {
    boundInputs.delete(inputEl);
  }
}

export function syncWanaKanaBinding(inputEl, enabled) {
  if (!inputEl) return false;
  if (enabled) {
    return bindWanaKana(inputEl);
  }
  unbindWanaKana(inputEl);
  return false;
}

// ============================================================================
// 2. TASTIERA VIRTUALE EBRAICA (RTL + SOFIT)
// ============================================================================

// Layout ebraico standard compatto (3 righe principali + riga dedicata alle 5 finali Sofit)
const HEBREW_ROWS = [
  ['ק', 'ר', 'א', 'ט', 'ו', 'ן', 'ם', 'פ'],
  ['ש', 'ד', 'ג', 'כ', 'ע', 'י', 'ח', 'ל', 'ך', 'ף'],
  ['ז', 'ס', 'ב', 'ה', 'נ', 'מ', 'צ', 'ת', 'ץ']
];

const HEBREW_SOFIT_ROW = [
  { char: 'ך', label: 'Khaf finale' },
  { char: 'ם', label: 'Mem finale' },
  { char: 'ן', label: 'Nun finale' },
  { char: 'ף', label: 'Fe finale' },
  { char: 'ץ', label: 'Tzadi finale' }
];

/**
 * Restituisce l'HTML compatto della tastiera virtuale ebraica RTL.
 * @param {string} targetInputId - ID dell'input associato
 */
export function renderHebrewKeyboardHtml(targetInputId) {
  const safeId = String(targetInputId).replace(/[^a-zA-Z0-9_-]/g, '');

  const mainRowsHtml = HEBREW_ROWS.map((row) => `
    <div class="he-kb-row" dir="rtl">
      ${row.map((ch) => `
        <button
          type="button"
          class="he-key"
          data-he-key="${ch}"
          data-he-target="${safeId}"
          tabindex="-1"
          aria-label="Lettera ebraica ${ch}"
        >${ch}</button>
      `).join('')}
    </div>
  `).join('');

  const sofitHtml = `
    <div class="he-kb-sofit-row" dir="rtl" aria-label="Lettere finali Sofit">
      <span class="he-kb-sofit-label" dir="ltr">Sofit:</span>
      ${HEBREW_SOFIT_ROW.map((s) => `
        <button
          type="button"
          class="he-key he-key-sofit"
          data-he-key="${s.char}"
          data-he-target="${safeId}"
          tabindex="-1"
          title="${s.label}"
          aria-label="${s.label}"
        >${s.char}</button>
      `).join('')}
    </div>
  `;

  const actionRowHtml = `
    <div class="he-kb-actions">
      <button
        type="button"
        class="he-key he-key-wide he-key-action"
        data-he-action="space"
        data-he-target="${safeId}"
        tabindex="-1"
      >Spazio</button>
      <button
        type="button"
        class="he-key he-key-action"
        data-he-action="backspace"
        data-he-target="${safeId}"
        tabindex="-1"
        aria-label="Cancella ultimo carattere"
      >⌫ Cancella</button>
      <button
        type="button"
        class="he-key he-key-action"
        data-he-action="clear"
        data-he-target="${safeId}"
        tabindex="-1"
        aria-label="Svuota campo"
      >Pulisci</button>
    </div>
  `;

  return `
    <div class="he-keyboard" role="group" aria-label="Tastiera virtuale ebraica" data-he-keyboard="${safeId}">
      ${mainRowsHtml}
      ${sofitHtml}
      ${actionRowHtml}
    </div>
  `;
}

/**
 * Imposta dir="rtl" e inputmode="none" quando la tastiera virtuale è aperta,
 * così su smartphone non si apre la tastiera di sistema sovrapponendosi.
 */
export function configureHebrewInputMode(inputEl, virtualKeyboardOpen) {
  if (!inputEl) return;
  inputEl.setAttribute('dir', 'rtl');
  inputEl.setAttribute('lang', 'he');
  if (virtualKeyboardOpen) {
    inputEl.setAttribute('inputmode', 'none');
  } else {
    inputEl.removeAttribute('inputmode');
  }
}

/**
 * Inserisce o cancella testo mantenendo coerente la posizione del cursore (caret)
 * sia su desktop che su mobile in modalità RTL.
 */
export function applyHebrewKeyToInput(inputEl, { key = null, action = null }) {
  if (!inputEl) return;

  const val = inputEl.value || '';
  const start = typeof inputEl.selectionStart === 'number' ? inputEl.selectionStart : val.length;
  const end = typeof inputEl.selectionEnd === 'number' ? inputEl.selectionEnd : val.length;

  let nextValue = val;
  let nextCursor = start;

  if (action === 'clear') {
    nextValue = '';
    nextCursor = 0;
  } else if (action === 'backspace') {
    if (start !== end) {
      nextValue = val.slice(0, start) + val.slice(end);
      nextCursor = start;
    } else if (start > 0) {
      nextValue = val.slice(0, start - 1) + val.slice(start);
      nextCursor = start - 1;
    }
  } else if (action === 'space') {
    nextValue = val.slice(0, start) + ' ' + val.slice(end);
    nextCursor = start + 1;
  } else if (key) {
    nextValue = val.slice(0, start) + key + val.slice(end);
    nextCursor = start + key.length;
  }

  inputEl.value = nextValue;

  // Mantieni il cursore coerente senza forzare il popup della tastiera mobile
  try {
    inputEl.focus({ preventScroll: true });
    inputEl.setSelectionRange(nextCursor, nextCursor);
  } catch {
    // Alcuni browser mobile non supportano setSelectionRange su input particolari
  }

  inputEl.dispatchEvent(new Event('input', { bubbles: true }));
}
