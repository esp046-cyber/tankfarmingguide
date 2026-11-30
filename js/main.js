import { $, $$, on, esc, toast, copy, showD, closeD, initDialogs, reducedMotion } from './core/dom.js';
import { store, KEYS } from './core/storage.js';
import { download } from './core/export.js';
import { initTooltips } from './modules/tooltips.js';
import { initPhases, loadPhSample, resetPhasesState, getPhaseStats } from './modules/phases.js';
import { initCommissioning, getCommissioningStats, resetCommissioningState, openCommissioningTab } from './modules/commissioning.js';
import { initArchitecture } from './modules/architecture.js';
import { initSimulators } from './modules/simulators.js';
import { initLearn, resetLearnState, getLearnStats } from './modules/learn.js';
import { initCapstone, getCapstoneStats, resetCapstoneState } from './modules/capstone.js';
import { initReference } from './modules/reference.js';
import { initTroubleshoot } from './modules/troubleshoot.js';
import { initCalculators, resetCalculatorsState } from './modules/calculators.js';
import { initGlobalSearch } from './modules/search.js';

/* Routing (View Transitions API + Dynamic Document Title) */
const ROUTES = ['overview', 'learn', 'phases', 'architecture', 'calculators', 'reference'];
const ROUTE_TITLES = {
  overview: 'Overview',
  learn: 'Learn & Capstone',
  phases: 'Phases & Commissioning',
  architecture: 'Simulators & Architecture',
  calculators: 'Engineering Calculators',
  reference: 'Quick Reference'
};
const BASE_TITLE = document.title || 'Fujairah Tank Farm SCADA Guide 2026';

function setRouteDOM(r) {
  ROUTES.forEach(x => {
    const sec = $('#' + x);
    if (sec) sec.hidden = x !== r;
  });
  $$('.nav a').forEach(a => {
    const onRoute = a.dataset.r === r;
    if (onRoute) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  document.title = `${ROUTE_TITLES[r]} — ${BASE_TITLE}`;
  window.scrollTo({ top: 0, behavior: 'instant' });
}

let currentRoute = null;
function route() {
  const raw = (location.hash || '').slice(1).split('?')[0].toLowerCase();
  const norm = raw === 'simulators' ? 'architecture' : raw === 'commissioning' ? 'phases' : raw;
  const r = ROUTES.includes(norm) ? norm : 'overview';
  if (r === currentRoute) return;
  const firstLoad = currentRoute === null;
  currentRoute = r;

  if (!firstLoad && typeof document.startViewTransition === 'function' && !reducedMotion()) {
    document.startViewTransition(() => setRouteDOM(r));
  } else {
    setRouteDOM(r);
  }
}
on(window, 'hashchange', route);

/* Theme Management (Auto / Dark / Day / High-Contrast Outdoor AAA) */
const THEMES = ['auto', 'dark', 'day', 'hc'];
let th = THEMES.includes(store.get(KEYS.theme, 'auto')) ? store.get(KEYS.theme, 'auto') : 'auto';
const darkMQ = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

function applyTheme() {
  document.documentElement.dataset.theme = th;
  const btn = $('#themeBtn');
  const labels = { auto: 'Auto', dark: 'Dark', day: 'Day', hc: 'High-Contrast' };
  if (btn) {
    btn.textContent = 'Theme: ' + labels[th];
    btn.setAttribute('aria-label', 'Switch color theme, current: ' + labels[th]);
  }
  const isDay = th === 'day' || (th === 'auto' && darkMQ && !darkMQ.matches);
  const themeColor = th === 'hc' ? '#000000' : isDay ? '#f4f6fa' : '#0b1120';
  let meta = $('meta[name="theme-color"]:not([media])');
  if (!meta) {
    meta = document.createElement('meta');
    meta.name = 'theme-color';
    document.head.appendChild(meta);
  }
  meta.content = themeColor;
}

if (darkMQ) {
  const onMQChange = () => { if (th === 'auto') applyTheme(); };
  if (darkMQ.addEventListener) darkMQ.addEventListener('change', onMQChange);
  else if (darkMQ.addListener) darkMQ.addListener(onMQChange);
}

on($('#themeBtn'), 'click', () => {
  th = THEMES[(THEMES.indexOf(th) + 1) % THEMES.length];
  store.set(KEYS.theme, th);
  applyTheme();
  toast('Theme: ' + ({ auto: 'Auto', dark: 'Dark', day: 'Daylight', hc: 'High-Contrast' }[th]));
});

/* Text Size */
const TXS = ['100%', '112.5%', '125%'];
const TX_LABELS = ['normal', 'large', 'extra large'];
function applyText() {
  const idx = Math.max(0, Math.min(2, Number(store.get(KEYS.txt, 0)) || 0));
  document.documentElement.style.fontSize = TXS[idx];
  const btn = $('#txtBtn');
  if (btn) btn.textContent = 'Text size: ' + TX_LABELS[idx];
}
on($('#txtBtn'), 'click', () => {
  const next = ((Number(store.get(KEYS.txt, 0)) || 0) + 1) % 3;
  store.set(KEYS.txt, next);
  applyText();
  toast('Text size: ' + TX_LABELS[next]);
});

/* Share */
on($('#shareBtn'), 'click', () => {
  const d = {
    title: 'Fujairah Tank Farm SCADA Guide 2026',
    url: 'https://esp046-cyber.github.io/tankfarmingguide/'
  };
  if (navigator.share) {
    navigator.share(d).catch(err => {
      if (err && err.name !== 'AbortError') copy(d.url);
    });
  } else {
    copy(d.url);
  }
});

/* Master Full-App Backup & Restore (JSON Portability) */
on($('#backupAllBtn'), 'click', () => {
  const snap = store.exportSnapshot();
  const stamp = new Date().toISOString().slice(0, 10);
  download(`fujairah-scada-full-backup-${stamp}.json`, JSON.stringify(snap, null, 2), 'application/json');
});

on($('#restoreAllBtn'), 'click', () => $('#restoreFile')?.click());
on($('#restoreFile'), 'change', e => {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result));
      const count = store.importSnapshot(parsed);
      toast(`Restored ${count} data stores — reloading...`);
      setTimeout(() => location.reload(), 650);
    } catch (err) {
      toast('Restore failed: invalid backup JSON');
    }
  };
  reader.readAsText(file);
  e.target.value = '';
});

/* Executive KPI Dashboard & Achievement Badges */
function renderExecKpis() {
  const strip = $('#execKpis');
  const achBox = $('#achBadges');
  if (!strip && !achBox) return;

  const ps = getPhaseStats();
  const cs = getCommissioningStats();
  const ls = getLearnStats();
  const cap = getCapstoneStats();

  if (strip) {
    strip.innerHTML = `
      <a class="kpi-tile" href="#phases">
        <span class="meta">Execution Phases</span>
        <strong class="mono">${ps.p}%</strong>
        <span class="badge ${ps.p === 100 ? 'ok' : ''}">${ps.d} / ${ps.n} tasks</span>
      </a>
      <button type="button" class="kpi-tile" data-kpi-comm="loops">
        <span class="meta">I/O Loop Checks</span>
        <strong class="mono">${cs.totalLoops ? cs.loopPct + '%' : '—'}</strong>
        <span class="badge ${cs.totalLoops && cs.passedLoops === cs.totalLoops ? 'ok' : ''}">${cs.passedLoops} / ${cs.totalLoops} passed</span>
      </button>
      <button type="button" class="kpi-tile" data-kpi-comm="punch">
        <span class="meta">Open Cat-A Punches</span>
        <strong class="mono">${cs.openA}</strong>
        <span class="badge ${cs.openA > 0 ? 'bad' : 'ok'}">${cs.openA > 0 ? '\u26A0 Blocking SAT' : '\u2714 Clear'}</span>
      </button>
      <a class="kpi-tile" href="#learn">
        <span class="meta">SCADA Mastery</span>
        <strong class="mono">L${ls.d}/${ls.n}</strong>
        <span class="badge ${cap.bestPct >= 80 ? 'ok' : ''}">${cap.attempts ? 'Capstone ' + cap.bestPct + '%' : 'Take Capstone'}</span>
      </a>`;
  }

  if (achBox) {
    const badges = [
      { ok: ps.d >= 4, name: 'Phase 1 Starter', tip: 'Complete 4+ phase tasks' },
      { ok: ls.d >= 5, name: 'SCADA Scholar', tip: 'Master 5+ learning levels' },
      { ok: ls.d === ls.n, name: '9-Level Graduate', tip: 'Complete all 9 learning levels' },
      { ok: cap.bestPct >= 80, name: 'Site-Ready Certified', tip: 'Score 80%+ on Capstone Exam' },
      { ok: cs.passedLoops >= 5, name: 'Loop Check Pro', tip: 'Pass 5+ I/O loops in register' },
      { ok: cs.totalPunches > 0 && cs.openA === 0, name: 'Zero Cat-A Blockers', tip: 'Close all Cat-A punch items' }
    ];
    achBox.innerHTML = badges
      .map(b => `<span class="badge ${b.ok ? 'ok' : ''}" title="${esc(b.tip)}">${b.ok ? '\u2605 ' : '\u25CB '}${esc(b.name)}</span>`)
      .join('');
  }
}

on($('#execKpis'), 'click', e => {
  const btn = e.target.closest('button[data-kpi-comm]');
  if (btn) {
    location.hash = '#phases';
    openCommissioningTab(btn.dataset.kpiComm);
  }
});

on(window, 'tfg:update', renderExecKpis);

/* Onboarding Welcome */
const welcome = $('#welcome');
function closeWelcome() {
  if (welcome) welcome.hidden = true;
  store.set(KEYS.seen, 1);
}
if (welcome && !store.get(KEYS.seen, 0)) welcome.hidden = false;
on($('#wClose'), 'click', closeWelcome);
on($('#wCloseX'), 'click', closeWelcome);
on($('#wSample'), 'click', () => {
  loadPhSample();
  $$('[data-sample]').forEach(b => b.click());
  closeWelcome();
  location.hash = '#phases';
  toast('Sample data loaded everywhere');
});
on($('#showTour'), 'click', () => {
  if (welcome) {
    welcome.hidden = false;
    if (location.hash && location.hash !== '#overview') location.hash = '#overview';
    welcome.scrollIntoView({ behavior: reducedMotion() ? 'instant' : 'smooth', block: 'start' });
  }
});

/* PWA Install Prompt */
let deferredPrompt = null;
on(window, 'beforeinstallprompt', e => {
  e.preventDefault();
  deferredPrompt = e;
  const btn = $('#installBtn');
  if (btn) btn.hidden = false;
});
on(window, 'appinstalled', () => {
  deferredPrompt = null;
  const btn = $('#installBtn');
  if (btn) btn.hidden = true;
  toast('App installed');
});
on($('#installBtn'), 'click', async () => {
  if (deferredPrompt) {
    deferredPrompt.prompt();
    try { await deferredPrompt.userChoice; } catch { /* ignore */ }
    deferredPrompt = null;
  } else {
    showD('#instDlg');
  }
});
on($('#instClose'), 'click', () => closeD('#instDlg'));
on($('#instCloseX'), 'click', () => closeD('#instDlg'));

if (navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches)) {
  const btn = $('#installBtn');
  if (btn) btn.hidden = true;
}

/* Online/Offline & Service Worker Lifecycle */
let swReady = false;
function setOnline() {
  const b = $('#offl');
  if (!b) return;
  if (!navigator.onLine) {
    b.className = 'badge bad';
    b.textContent = '\u26A0 Offline: cached pages active';
  } else if (swReady) {
    b.className = 'badge ok';
    b.textContent = '\u2714 Ready for offline use';
  } else {
    b.className = 'badge';
    b.textContent = 'Preparing offline cache\u2026';
  }
}

on(window, 'online', () => { setOnline(); toast('Back online'); });
on(window, 'offline', () => { setOnline(); toast('Offline mode active'); });

if ('serviceWorker' in navigator) {
  const hadController = !!navigator.serviceWorker.controller;
  const promptReload = () =>
    toast('New guide version available', {
      persist: true,
      actionLabel: 'Reload',
      onAction: () => location.reload()
    });

  on(window, 'load', () => {
    navigator.serviceWorker
      .register('./sw.js')
      .then(reg => {
        if (reg.waiting && hadController) promptReload();
        reg.addEventListener('updatefound', () => {
          const nw = reg.installing;
          if (!nw) return;
          nw.addEventListener('statechange', () => {
            if (nw.state === 'installed' && navigator.serviceWorker.controller) {
              promptReload();
            }
          });
        });
      })
      .catch(() => {});
  });

  navigator.serviceWorker.ready.then(() => {
    swReady = true;
    setOnline();
  });

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController) promptReload();
  });
}

/* Clear Everything Callback */
function clearAllData() {
  store.clearAllKnown();
  th = 'auto';
  applyTheme();
  applyText();
  resetPhasesState();
  resetCommissioningState();
  resetLearnState();
  resetCapstoneState();
  resetCalculatorsState();
  renderExecKpis();
  if (welcome) welcome.hidden = false;
  toast('All local data cleared');
}

/* Boot All Modules */
initDialogs();
applyTheme();
applyText();
initTooltips();
initPhases({ onClearAll: clearAllData });
initCommissioning();
initArchitecture();
initSimulators();
initLearn();
initCapstone();
initReference();
initTroubleshoot();
initCalculators();
initGlobalSearch();
renderExecKpis();
setOnline();
route();
