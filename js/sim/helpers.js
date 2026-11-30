import { esc } from '../core/dom.js';

const pauseRegistry = new Map();

export function registerSimPause(id, pauseFn) {
  pauseRegistry.set(id, pauseFn);
}

export function pauseAllSims(exceptId = null) {
  pauseRegistry.forEach((fn, id) => {
    if (id !== exceptId && typeof fn === 'function') {
      try { fn(); } catch { /* ignore */ }
    }
  });
}

export function renderFourLayer({ plant, plc, scada, operator }) {
  return `
    <div class="sim-4grid" aria-label="4-layer operational breakdown">
      <div class="sim-4card">
        <span class="eyebrow">1. Actual Plant</span>
        <p>${esc(plant)}</p>
      </div>
      <div class="sim-4card">
        <span class="eyebrow">2. PLC / SIS Action</span>
        <p>${esc(plc)}</p>
      </div>
      <div class="sim-4card">
        <span class="eyebrow">3. SCADA OS Display</span>
        <p>${esc(scada)}</p>
      </div>
      <div class="sim-4card">
        <span class="eyebrow">4. Operator / Engineer Action</span>
        <p>${esc(operator)}</p>
      </div>
    </div>`;
}

export function pushLog(list, msg, level = 'info', max = 8) {
  const ts = new Date().toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
  list.unshift({ ts, msg, level });
  if (list.length > max) list.length = max;
}

export function renderLogList(list) {
  if (!list.length) return '<li class="meta">No events logged yet.</li>';
  return list
    .map(e => `<li class="ev-${e.level}"><span class="mono meta">[${esc(e.ts)}]</span> ${esc(e.msg)}</li>`)
    .join('');
}
