/**
 * Polyglot6 — Impostazioni locali (Zero Hardcoding) e Sync GitHub Gist privato
 * File remoto sul Gist: polyglot6_db.json
 */

import { normalizeDB, saveLocalDB } from './srs.js';

export const SETTINGS_STORAGE_KEY = 'polyglot6_settings_v1';
export const PENDING_SYNC_KEY = 'polyglot6_pending_sync_v1';
export const GIST_FILENAME = 'polyglot6_db.json';
export const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';

export function loadSettings() {
  const defaults = {
    gemini_api_key: '',
    gemini_model: DEFAULT_GEMINI_MODEL,
    github_pat: '',
    github_gist_id: '',
    onboarding_done: false
  };
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    return {
      ...defaults,
      ...parsed,
      gemini_model: (parsed.gemini_model || DEFAULT_GEMINI_MODEL).trim()
    };
  } catch {
    return defaults;
  }
}

export function saveSettings(partial) {
  const current = loadSettings();
  const next = {
    ...current,
    ...partial,
    gemini_api_key: String(partial.gemini_api_key ?? current.gemini_api_key ?? '').trim(),
    gemini_model: String(partial.gemini_model ?? current.gemini_model ?? DEFAULT_GEMINI_MODEL).trim() || DEFAULT_GEMINI_MODEL,
    github_pat: String(partial.github_pat ?? current.github_pat ?? '').trim(),
    github_gist_id: String(partial.github_gist_id ?? current.github_gist_id ?? '').trim()
  };
  localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
  return next;
}

export function hasPendingSync() {
  return localStorage.getItem(PENDING_SYNC_KEY) === 'true';
}

export function setPendingSync(flag) {
  if (flag) {
    localStorage.setItem(PENDING_SYNC_KEY, 'true');
  } else {
    localStorage.removeItem(PENDING_SYNC_KEY);
  }
}

function githubHeaders(pat) {
  return {
    Authorization: `Bearer ${pat}`,
    Accept: 'application/vnd.github+json',
    'Content-Type': 'application/json',
    'X-GitHub-Api-Version': '2022-11-28'
  };
}

/**
 * All'avvio scarica il Gist privato; se last_updated remoto > locale, sovrascrive il locale.
 * Se il locale è più recente o in coda, fa push verso il Gist.
 */
export async function pullFromGist(localDB) {
  const settings = loadSettings();
  if (!settings.github_pat) {
    return { status: 'unconfigured', message: 'Solo locale' };
  }

  if (!navigator.onLine) {
    return {
      status: hasPendingSync() ? 'offline_queued' : 'offline',
      message: hasPendingSync() ? 'Offline - Sync in coda' : 'Offline'
    };
  }

  if (!settings.github_gist_id) {
    // PAT presente ma nessun Gist ID ancora: pronto a crearlo al primo push (o subito se c'è sync in coda)
    if (hasPendingSync()) {
      return pushToGist(localDB);
    }
    return { status: 'ready_to_create', message: 'Pronto (crea Gist al 1° sync)' };
  }

  const res = await fetch(`https://api.github.com/gists/${encodeURIComponent(settings.github_gist_id)}`, {
    method: 'GET',
    headers: githubHeaders(settings.github_pat)
  });

  if (!res.ok) {
    if (res.status === 401 || res.status === 403) {
      throw new Error('GitHub PAT non valido o privo di permesso "gist".');
    }
    if (res.status === 404) {
      throw new Error('Gist ID non trovato. Lascia il campo vuoto nelle impostazioni per crearne uno nuovo.');
    }
    throw new Error(`Errore GitHub Gist (HTTP ${res.status}).`);
  }

  const gist = await res.json();
  const fileObj = gist?.files?.[GIST_FILENAME];

  if (!fileObj) {
    // Il Gist esiste ma non contiene ancora polyglot6_db.json: fai push del DB locale
    return pushToGist(localDB);
  }

  let contentStr = fileObj.content;
  if (fileObj.truncated && fileObj.raw_url) {
    const rawRes = await fetch(fileObj.raw_url);
    contentStr = await rawRes.text();
  }

  let remoteDB;
  try {
    remoteDB = normalizeDB(JSON.parse(contentStr));
  } catch {
    throw new Error('Il file polyglot6_db.json sul Gist non è un JSON valido.');
  }

  const remoteTs = Date.parse(remoteDB.last_updated || 0) || 0;
  const localTs = Date.parse(localDB.last_updated || 0) || 0;

  if (remoteTs > localTs) {
    saveLocalDB(remoteDB, false);
    setPendingSync(false);
    return {
      status: 'pulled',
      db: remoteDB,
      message: 'Sincronizzato (aggiornato da Gist)'
    };
  }

  if (localTs > remoteTs || hasPendingSync()) {
    return pushToGist(localDB);
  }

  setPendingSync(false);
  return { status: 'synced', db: localDB, message: 'Sincronizzato' };
}

/**
 * Salva il DB sul GitHub Gist privato (crea un nuovo Gist privato se github_gist_id è vuoto).
 */
export async function pushToGist(localDB) {
  const settings = loadSettings();
  if (!settings.github_pat) {
    return { status: 'unconfigured', message: 'Solo locale' };
  }

  if (!navigator.onLine) {
    setPendingSync(true);
    return { status: 'offline_queued', message: 'Offline - Sync in coda' };
  }

  const payload = {
    description: 'Polyglot6 — Database SRS privato (sincronizzazione automatica)',
    files: {
      [GIST_FILENAME]: {
        content: JSON.stringify(localDB, null, 2)
      }
    }
  };

  if (!settings.github_gist_id) {
    // Crea un nuovo Gist privato e salva l'ID in localStorage
    const res = await fetch('https://api.github.com/gists', {
      method: 'POST',
      headers: githubHeaders(settings.github_pat),
      body: JSON.stringify({
        ...payload,
        public: false
      })
    });

    if (!res.ok) {
      setPendingSync(true);
      if (res.status === 401 || res.status === 403) {
        throw new Error('GitHub PAT non autorizzato alla creazione Gist (serve scope "gist").');
      }
      throw new Error(`Creazione Gist fallita (HTTP ${res.status}).`);
    }

    const created = await res.json();
    if (created?.id) {
      saveSettings({ github_gist_id: created.id });
    }
    setPendingSync(false);
    return {
      status: 'created',
      gistId: created.id,
      message: 'Sincronizzato (Gist creato)'
    };
  }

  const res = await fetch(`https://api.github.com/gists/${encodeURIComponent(settings.github_gist_id)}`, {
    method: 'PATCH',
    headers: githubHeaders(settings.github_pat),
    body: JSON.stringify(payload)
  });

  if (!res.ok) {
    setPendingSync(true);
    throw new Error(`Aggiornamento Gist fallito (HTTP ${res.status}).`);
  }

  setPendingSync(false);
  return {
    status: 'pushed',
    gistId: settings.github_gist_id,
    message: 'Sincronizzato'
  };
}

/**
 * Esportazione manuale JSON del database locale.
 */
export function exportDBToFile(db) {
  const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const stamp = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `polyglot6_db_${stamp}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Importazione manuale JSON nel database locale.
 */
export async function importDBFromFile(file) {
  const text = await file.text();
  const parsed = JSON.parse(text);
  if (!parsed || typeof parsed !== 'object' || !parsed.languages) {
    throw new Error('Il file selezionato non è un database Polyglot6 valido.');
  }
  const normalized = normalizeDB(parsed);
  saveLocalDB(normalized, true);
  return normalized;
}
