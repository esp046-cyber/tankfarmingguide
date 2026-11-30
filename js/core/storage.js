export const KEYS = {
  done: 'done2',
  notes: 'notes2',
  open: 'open2',
  theme: 'theme',
  seen: 'seen',
  kit: 'kit2',
  day: 'day2',
  txt: 'txt',
  favs: 'tfg_v3_favs',
  calcLog: 'tfg_v3_calclog',
  learnLvl: 'tfg_v3_learn_lvl',
  strapTable: 'tfg_v3_strap',
  loops: 'tfg_v4_loops',
  punches: 'tfg_v4_punches',
  daily: 'tfg_v4_daily',
  capstone: 'tfg_v4_capstone'
};

export function emitUpdate(source = 'app') {
  window.dispatchEvent(new CustomEvent('tfg:update', { detail: { source } }));
}

export const store = {
  get(k, d) {
    try {
      const raw = localStorage.getItem(k);
      if (raw === null) return d;
      const v = JSON.parse(raw);
      return v === null ? d : v;
    } catch {
      return d;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem(k, JSON.stringify(v));
      return true;
    } catch {
      return false;
    }
  },
  remove(k) {
    try {
      localStorage.removeItem(k);
    } catch {
      /* ignore */
    }
  },
  clearAllKnown() {
    Object.values(KEYS).forEach(k => this.remove(k));
  },
  exportSnapshot() {
    const data = {};
    Object.entries(KEYS).forEach(([alias, key]) => {
      try {
        const raw = localStorage.getItem(key);
        if (raw !== null) data[key] = JSON.parse(raw);
      } catch {
        /* skip corrupt key */
      }
    });
    return {
      app: 'Fujairah Tank Farm SCADA Guide 2026',
      schemaVersion: 4,
      exportedAt: new Date().toISOString(),
      data
    };
  },
  importSnapshot(payload) {
    if (!payload || typeof payload !== 'object' || !payload.data || typeof payload.data !== 'object') {
      throw new Error('Invalid backup file structure.');
    }
    const allowed = new Set(Object.values(KEYS));
    let importedCount = 0;
    Object.entries(payload.data).forEach(([k, val]) => {
      if (allowed.has(k)) {
        this.set(k, val);
        importedCount++;
      }
    });
    return importedCount;
  }
};
