import { $, $$, on, esc, fmt, copy, toast, pulseFocus } from '../core/dom.js';
import { store, KEYS } from '../core/storage.js';
import { download, toCsv } from '../core/export.js';

export const CALC_META = [
  { id: 'cTank', name: 'Tank Volume, Ullage & HH', cat: 'Tank & Custody', hint: 'Nominal cylindrical volume, mass, ullage, and HH headroom.' },
  { id: 'cApi', name: 'API Gravity & SG Converter', cat: 'Tank & Custody', hint: 'Convert °API, Specific Gravity (60/60 °F), and density (kg/m³) with Fujairah product presets.' },
  { id: 'cVcf', name: 'Temp-Compensated Volume (VCF)', cat: 'Tank & Custody', hint: 'Educational thermal correction from Gross Observed Volume (GOV) to 15 °C Gross Standard Volume (GSV).' },
  { id: 'cStrap', name: 'Strapping Table Interpolator', cat: 'Tank & Custody', hint: 'Linearly interpolate exact tank volume and incremental m³/mm from calibration table points.' },
  { id: 'cReconcile', name: 'Inventory & Custody Reconciliation', cat: 'Tank & Custody', hint: 'Compare opening/closing tank GSV against meter/ship parcel quantity and check tolerance.' },
  { id: 'cFill', name: 'Time to Reach HH', cat: 'Process & Hydraulics', hint: 'Estimates time remaining until level reaches HH and shell top at a steady inflow.' },
  { id: 'cValve', name: 'Valve Stroke & Overfill Margin', cat: 'Process & Hydraulics', hint: 'Computes MOV closure time and inflow volume added during detection + shutdown (API 2350).' },
  { id: 'cPipe', name: 'Pipeline Velocity & Static Check', cat: 'Process & Hydraulics', hint: 'Computes linear fluid velocity (m/s) with API RP 2003 initial-fill electrostatic check (≤ 1 m/s).' },
  { id: 'cPump', name: 'Pump Head, Power & Motor Amps', cat: 'Process & Hydraulics', hint: 'Calculates differential head, hydraulic/shaft power (kW), and estimated 3-phase motor current.' },
  { id: 'cDp', name: 'Pressure, DP & Hydrostatic Head', cat: 'Process & Hydraulics', hint: 'Convert bar/kPa/psi/mmH2O and calculate tank hydrostatic DP with wet-leg zero offset.' },
  { id: 'cMa', name: '4–20 mA / HART Scaling', cat: 'Instrumentation & Network', hint: 'Two-way mA ↔ EU conversion with S7 raw counts (0–27648) and NAMUR NE43 checks.' },
  { id: 'cCal', name: '5-Point Calibration Sheet', cat: 'Instrumentation & Network', hint: 'Generates 0/25/50/75/100% loop targets, computes % span error, and exports CSV slips.' },
  { id: 'cAlarm', name: 'Alarm Deadband & Hysteresis', cat: 'Instrumentation & Network', hint: 'ISA-18.2 / PCS 7 MonAnL alarm activation & clear points with band-overlap check.' },
  { id: 'cIo', name: 'I/O & MRP Ring Capacity', cat: 'Instrumentation & Network', hint: 'Estimates I/O modules, remote stations, and how many 50-device MRP rings are needed.' },
  { id: 'cFiber', name: 'OTDR Fiber Link Loss Budget', cat: 'Instrumentation & Network', hint: 'Compare a measured OTDR loss against the calculated single-mode link loss budget.' }
];

const DEFAULT_STRAP = '0.0, 0\n0.5, 385\n2.0, 1590\n5.0, 4010\n10.0, 8045\n15.0, 12080\n19.0, 15308\n20.0, 16115';

const SAMPLES = {
  '#cTank': { d: 32, h: 20, l: 14.5, hh: 95, sg: 0.85 },
  '#cMa': { lo: 0, hi: 20000, ma: 14.4, pv: '' },
  '#cIo': { io: 1800, sp: 20, ch: 16, ms: 12, nd: 42 },
  '#cFiber': { len: 1.8, att: '0.4', cn: 4, cl: 0.5, sp: 6, sl: 0.1, mg: 1.5, ms: 3.1 },
  '#cFill': { d: 32, h: 20, l: 14.5, hh: 19, fl: 1500 },
  '#cApi': { preset: '39.5', api: 39.5, sg: 0.8275, rho: 826.7 },
  '#cVcf': { gov: 12500, temp: 42, tref: 15, alpha: '0.00083' },
  '#cCal': { tag: 'TK101_LT_001', lrv: 0, urv: 20, unit: 'm', tol: 0.5, m0: 0.02, m25: 5.01, m50: 9.98, m75: 15.03, m100: 19.99 },
  '#cAlarm': { lrv: 0, urv: 20, hh: 19, h: 17.5, l: 2.5, ll: 1.2, hyst: 1.5 },
  '#cStrap': { lvl: 14.5, table: DEFAULT_STRAP },
  '#cReconcile': { open: 3240.5, close: 15712.8, parcel: 12495.0, tol: 0.25 },
  '#cPipe': { pipePreset: '381', idmm: 381, flow: 1400, mode: 'full' },
  '#cPump': { flow: 1200, psuc: 1.4, pdis: 8.6, sg: 0.85, effp: 78, effm: 94, volt: 400, pf: 0.88 },
  '#cDp': { pval: 1.5, punit: 'bar', h: 16, sg: 0.85, wet: 0 },
  '#cValve': { d: 32, flow: 1500, stroke: 45, detect: 5, margin: 0.65 }
};

let favs = store.get(KEYS.favs, ['cTank', 'cMa', 'cCal', 'cValve']);
let calcLog = store.get(KEYS.calcLog, []);
let activeCat = 'All';

function saveFavs() {
  store.set(KEYS.favs, favs);
  renderPinnedTools();
}

function saveCalcLog() {
  store.set(KEYS.calcLog, calcLog);
  renderCalcLog();
}

export function renderPinnedTools() {
  const el = $('#pinnedTools');
  if (!el) return;
  const list = CALC_META.filter(c => favs.includes(c.id));
  if (!list.length) {
    el.innerHTML = '<p class="meta">No pinned tools yet. Tap the star (\u2606) on any calculator to pin it here for quick field access.</p>';
    return;
  }
  el.innerHTML = list
    .map(c => `<button type="button" class="chip pin-jump" data-calc="${c.id}">\u2605 ${esc(c.name)}</button>`)
    .join('');
}

export function renderCalcLog() {
  const el = $('#calcLogList');
  const cnt = $('#calcLogCnt');
  if (cnt) cnt.textContent = `${calcLog.length} saved`;
  if (!el) return;
  if (!calcLog.length) {
    el.innerHTML = '<div class="empty"><strong>No saved calculations yet</strong><p>Click <em>Save to log</em> on any calculator to store field snapshots with tag labels.</p></div>';
    return;
  }
  el.innerHTML = calcLog
    .map(
      (item, idx) => `
      <article class="card log-item">
        <div class="card-head">
          <strong>${esc(item.tool)}${item.label ? ' · <span class="mono">' + esc(item.label) + '</span>' : ''}</strong>
          <span class="meta">${esc(item.time)}</span>
        </div>
        <pre class="log-pre mono">${esc(item.output)}</pre>
        <div class="row">
          <button type="button" class="btn ghost" data-log-copy="${idx}">Copy</button>
          <button type="button" class="btn ghost danger" data-log-del="${idx}">Remove</button>
        </div>
      </article>`
    )
    .join('');
}

export function resetCalculatorsState() {
  favs = ['cTank', 'cMa', 'cCal', 'cValve'];
  calcLog = [];
  renderPinnedTools();
  renderCalcLog();
  $$('.pin-btn').forEach(b => {
    const onFav = favs.includes(b.dataset.pin);
    b.setAttribute('aria-pressed', String(onFav));
    b.classList.toggle('pinned', onFav);
    b.textContent = onFav ? '\u2605' : '\u2606';
  });
}

export function jumpToCalculator(calcId) {
  activeCat = 'All';
  $$('#calcCats button[data-cat]').forEach(b => {
    const active = b.dataset.cat === 'All';
    b.classList.toggle('active', active);
    b.setAttribute('aria-pressed', String(active));
  });
  applyCalcFilter();
  location.hash = '#calculators';
  requestAnimationFrame(() => {
    setTimeout(() => {
      const card = $('#' + calcId);
      if (card) pulseFocus(card);
    }, 100);
  });
}

function applyCalcFilter() {
  $$('.calc-grid > form.calc').forEach(form => {
    const meta = CALC_META.find(c => c.id === form.id);
    if (!meta) return;
    form.hidden = activeCat !== 'All' && meta.cat !== activeCat;
  });
}

function decorateCalcCard(f, meta) {
  const h2 = $('h2', f);
  if (h2) {
    if (!$('.pin-btn', f)) {
      const isFav = favs.includes(meta.id);
      const wrap = document.createElement('div');
      wrap.className = 'calc-head';
      h2.parentElement.insertBefore(wrap, h2);
      wrap.appendChild(h2);
      const pin = document.createElement('button');
      pin.type = 'button';
      pin.className = 'icon-btn pin-btn' + (isFav ? ' pinned' : '');
      pin.dataset.pin = meta.id;
      pin.setAttribute('aria-pressed', String(isFav));
      pin.setAttribute('aria-label', `Pin ${meta.name} to overview`);
      pin.title = 'Pin to Overview';
      pin.textContent = isFav ? '\u2605' : '\u2606';
      wrap.appendChild(pin);
      on(pin, 'click', () => {
        if (favs.includes(meta.id)) {
          favs = favs.filter(x => x !== meta.id);
          toast('Unpinned ' + meta.name);
        } else {
          favs = [...favs, meta.id];
          toast('Pinned ' + meta.name + ' to Overview');
        }
        const nowFav = favs.includes(meta.id);
        pin.setAttribute('aria-pressed', String(nowFav));
        pin.classList.toggle('pinned', nowFav);
        pin.textContent = nowFav ? '\u2605' : '\u2606';
        saveFavs();
      });
    }
    if (meta.hint && !$('.hint', f)) {
      const head = $('.calc-head', f) || h2;
      head.insertAdjacentHTML('afterend', `<p class="hint">${esc(meta.hint)}</p>`);
    }
  }

  const row = $('.row', f);
  if (row && !$('[data-save-log]', f)) {
    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.className = 'btn ghost';
    saveBtn.dataset.saveLog = meta.id;
    saveBtn.textContent = 'Save to log';
    row.appendChild(saveBtn);
  }
}

function bindCalc(id, fn, extra = {}) {
  const f = $(id);
  if (!f) return;
  const o = $('output', f);
  if (!o) return;
  const meta = CALC_META.find(c => '#' + c.id === id) || { id: id.slice(1), name: id.slice(1), hint: '' };
  decorateCalcCard(f, meta);

  let lastField = null;
  let lastData = null;

  const run = () => {
    const v = {};
    const raw = {};
    new FormData(f).forEach((x, k) => {
      raw[k] = String(x);
      v[k] = x === '' ? NaN : parseFloat(x);
    });
    const res = fn(v, lastField, raw, f);
    const txt = typeof res === 'string' ? res : res.text;
    lastData = typeof res === 'object' ? res : null;
    o.textContent = txt;
    o.dataset.state = txt.includes('\u26A0') ? 'warn' : txt.includes('\u2714') ? 'ok' : 'neutral';
    if (extra.onResult) extra.onResult(lastData, f);
  };

  on(f, 'submit', e => e.preventDefault());
  on(f, 'input', e => {
    if (e.target && e.target.name) lastField = e.target.name;
    if (extra.onInput) extra.onInput(e.target, f);
    run();
  });

  on($('[data-copy]', f), 'click', () => copy(o.textContent));
  on($('[data-sample]', f), 'click', () => {
    const s = SAMPLES[id];
    if (!s) return;
    Object.keys(s).forEach(k => {
      if (f.elements[k]) f.elements[k].value = s[k];
    });
    lastField = extra.samplePrimary || 'ma';
    run();
    toast('Sample loaded');
  });

  on($('[data-save-log]', f), 'click', () => {
    const tagVal = f.elements.tag ? f.elements.tag.value.trim() : '';
    const entry = {
      tool: meta.name,
      label: tagVal || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      time: new Date().toLocaleString([], { dateStyle: 'short', timeStyle: 'short' }),
      output: o.textContent
    };
    calcLog = [entry, ...calcLog].slice(0, 30);
    saveCalcLog();
    toast('Saved to calculation log');
  });

  if (extra.onInit) extra.onInit(f, () => lastData, run);
  run();
}

export function initCalculators() {
  /* Category Filter Chips */
  const grid = $('.calc-grid');
  if (grid && !$('#calcCats')) {
    const cats = ['All', 'Tank & Custody', 'Process & Hydraulics', 'Instrumentation & Network'];
    const bar = document.createElement('div');
    bar.id = 'calcCats';
    bar.className = 'chips';
    bar.setAttribute('role', 'group');
    bar.setAttribute('aria-label', 'Filter calculators by category');
    bar.innerHTML = cats
      .map(c => `<button type="button" class="chip${c === 'All' ? ' active' : ''}" data-cat="${esc(c)}" aria-pressed="${c === 'All'}">${esc(c)}</button>`)
      .join('');
    grid.parentElement.insertBefore(bar, grid);
    on(bar, 'click', e => {
      const b = e.target.closest('button[data-cat]');
      if (!b) return;
      activeCat = b.dataset.cat;
      $$('button[data-cat]', bar).forEach(x => {
        const active = x.dataset.cat === activeCat;
        x.classList.toggle('active', active);
        x.setAttribute('aria-pressed', String(active));
      });
      applyCalcFilter();
    });
  }

  /* 1. Tank Volume, Ullage & HH */
  bindCalc('#cTank', v => {
    if ([v.d, v.h, v.l, v.hh, v.sg].some(x => !Number.isFinite(x) || x < 0)) return 'Enter valid non-negative numbers.';
    if (v.d === 0 || v.h === 0) return 'Diameter and shell height must be greater than 0.';
    if (v.hh > 100) return 'HH percentage cannot exceed 100%.';
    if (v.l > v.h) return 'Level cannot exceed shell height.';
    const a = (Math.PI * v.d * v.d) / 4;
    const hl = (v.h * v.hh) / 100;
    const headroom = a * (hl - v.l);
    return (
      `Cross-section area: ${fmt(a)} m\u00B2\n` +
      `Volume now: ${fmt(a * v.l)} m\u00B3\n` +
      `Mass now: ${fmt(a * v.l * v.sg)} t (SG ${v.sg})\n` +
      `Ullage: ${fmt(a * (v.h - v.l))} m\u00B3\n` +
      `HH level (${v.hh}%): ${fmt(hl)} m\n` +
      `Volume at HH: ${fmt(a * hl)} m\u00B3\n` +
      `Headroom to HH: ${fmt(Math.max(headroom, 0))} m\u00B3` +
      (v.l >= hl ? '\n\u26A0 Level is at or above HH trip point' : '\n\u2714 Level is below HH') +
      '\nNominal cylinder estimate only. Use the calibrated strapping table for custody transfer.'
    );
  });

  /* 2. 4-20 mA / HART Scaling */
  bindCalc('#cMa', (v, lastField) => {
    const sp = v.hi - v.lo;
    if (!Number.isFinite(sp) || sp === 0) return 'Range high and low must be valid and differ.';
    const hasMa = Number.isFinite(v.ma);
    const hasPv = Number.isFinite(v.pv);
    if (!hasMa && !hasPv) return 'Enter either a current (mA) or a process value (EU).';

    let ma, pv, mode;
    if ((lastField === 'pv' && hasPv) || (!hasMa && hasPv)) {
      pv = v.pv;
      ma = 4 + (16 * (pv - v.lo)) / sp;
      mode = 'EU \u2192 mA';
    } else {
      ma = v.ma;
      pv = v.lo + ((ma - 4) / 16) * sp;
      mode = 'mA \u2192 EU';
    }

    const pct = ((ma - 4) / 16) * 100;
    const s7Raw = Math.round((pct / 100) * 27648);
    let s =
      `Mode: ${mode}\n` +
      `Current: ${fmt(ma, 3)} mA\n` +
      `Process value: ${fmt(pv, 3)} EU\n` +
      `Span: ${fmt(pct, 2)} %  |  S7 Raw: ${s7Raw}`;

    if (ma < 3.6) s += '\n\u26A0 Below 3.6 mA: NAMUR NE43 failure (low / wire break)';
    else if (ma > 21) s += '\n\u26A0 Above 21.0 mA: NAMUR NE43 failure (high / short)';
    else if (ma < 3.8 || ma > 20.5) s += '\n\u26A0 Outside 3.8\u201320.5 mA valid range (under/over-range)';
    else s += '\n\u2714 Within valid NAMUR NE43 range';
    return s;
  });

  /* 3. I/O & MRP Ring Capacity */
  bindCalc('#cIo', v => {
    if ([v.io, v.sp, v.ch, v.ms, v.nd].some(x => !Number.isFinite(x) || x < 0) || v.ch < 1 || v.ms < 1) {
      return 'Enter valid numbers (channels and modules per station must be \u2265 1).';
    }
    const tot = Math.ceil(v.io * (1 + v.sp / 100));
    const mod = Math.ceil(tot / v.ch);
    const stn = Math.ceil(mod / v.ms);
    const rings = Math.max(1, Math.ceil(v.nd / 50));
    return (
      `Points incl. ${v.sp}% spare: ${tot}\n` +
      `I/O modules: ${mod}\n` +
      `Remote I/O stations: ${stn}\n` +
      `MRP rings needed (50 devices max each): ${rings}\n` +
      (v.nd > 50 ? `\u26A0 Split ${v.nd} devices across ${rings} MRP rings` : '\u2714 Fits within a single MRP ring')
    );
  });

  /* 4. OTDR Fiber Link Loss Budget */
  bindCalc('#cFiber', v => {
    if ([v.len, v.att, v.cn, v.cl, v.sp, v.sl, v.mg].some(x => !Number.isFinite(x) || x < 0)) {
      return 'Enter valid non-negative numbers.';
    }
    const f = v.len * v.att;
    const c = v.cn * v.cl;
    const s = v.sp * v.sl;
    const b = f + c + s + v.mg;
    let o =
      `Fiber attenuation: ${fmt(f)} dB\n` +
      `Connectors (${v.cn}): ${fmt(c)} dB\n` +
      `Splices (${v.sp}): ${fmt(s)} dB\n` +
      `Loss budget incl. ${fmt(v.mg)} dB margin: ${fmt(b)} dB`;

    if (Number.isFinite(v.ms)) {
      o +=
        v.ms <= b
          ? `\n\u2714 PASS: measured ${fmt(v.ms)} dB (${fmt(b - v.ms)} dB spare margin)`
          : `\n\u26A0 FAIL: measured ${fmt(v.ms)} dB exceeds budget by ${fmt(v.ms - b)} dB. Clean connectors and retest.`;
    }
    return o + '\nVerify against project specification values for sign-off.';
  });

  /* 5. Time to Reach HH */
  bindCalc('#cFill', v => {
    if ([v.d, v.h, v.l, v.hh, v.fl].some(x => !Number.isFinite(x) || x < 0) || v.fl <= 0 || v.d <= 0 || v.h <= 0) {
      return 'Enter positive numbers (diameter, height, and inflow must be > 0).';
    }
    if (v.l > v.h || v.hh > v.h) return 'Current level and HH level cannot exceed shell height.';
    const a = (Math.PI * v.d * v.d) / 4;
    const tm = vol => (vol <= 0 ? '0 min (already reached)' : `${fmt((vol / v.fl) * 60, 0)} min (${fmt(vol / v.fl, 2)} h)`);
    const hv = a * (v.hh - v.l);
    const tv = a * (v.h - v.l);
    let warn = '';
    if (hv <= 0) warn = '\n\u26A0 Level is already at or above HH!';
    else if ((hv / v.fl) * 60 < 30) warn = '\n\u26A0 Under 30 min to HH: verify API 2350 operator response time.';
    else warn = '\n\u2714 Adequate response window to HH';

    return (
      `Volume to HH: ${fmt(Math.max(hv, 0))} m\u00B3\n` +
      `Time to HH: ${tm(hv)}\n` +
      `Volume to shell top: ${fmt(Math.max(tv, 0))} m\u00B3\n` +
      `Time to shell top: ${tm(tv)}${warn}`
    );
  });

  /* 6. API Gravity <-> SG & Density Converter */
  bindCalc(
    '#cApi',
    (v, lastField) => {
      const WATER_60F = 999.016;
      const BBL_M3 = 0.1589873;
      let api, sg, rho, src;

      if (lastField === 'sg' && Number.isFinite(v.sg)) {
        if (v.sg <= 0.4 || v.sg > 1.5) return 'Enter a realistic hydrocarbon Specific Gravity (0.40 – 1.50).';
        sg = v.sg;
        api = 141.5 / sg - 131.5;
        rho = sg * WATER_60F;
        src = 'SG \u2192 \u00B0API & Density';
      } else if (lastField === 'rho' && Number.isFinite(v.rho)) {
        if (v.rho <= 400 || v.rho > 1500) return 'Enter a realistic density (400 – 1500 kg/m\u00B3).';
        rho = v.rho;
        sg = rho / WATER_60F;
        api = 141.5 / sg - 131.5;
        src = 'Density \u2192 \u00B0API & SG';
      } else {
        if (!Number.isFinite(v.api) || v.api < -10 || v.api > 100) return 'Enter a valid API gravity (-10 to 100 \u00B0API).';
        api = v.api;
        sg = 141.5 / (api + 131.5);
        rho = sg * WATER_60F;
        src = '\u00B0API \u2192 SG & Density';
      }

      const bblPerMt = 1000 / (rho * BBL_M3);
      const grade =
        api > 31.1 ? 'Light hydrocarbon / crude' : api >= 22.3 ? 'Medium crude / distillate' : api >= 10 ? 'Heavy crude / fuel oil' : 'Extra-heavy (sinks in fresh water)';

      return {
        api, sg, rho,
        text:
          `Mode: ${src}\n` +
          `API Gravity (60\u00B0F): ${fmt(api, 2)} \u00B0API\n` +
          `Specific Gravity (60/60\u00B0F): ${fmt(sg, 4)}\n` +
          `Density (15.56\u00B0C): ${fmt(rho, 1)} kg/m\u00B3\n` +
          `Conversion factor: ${fmt(bblPerMt, 3)} bbl / metric ton\n` +
          `Classification: ${grade}\n` +
          (sg >= 1 ? '\u26A0 SG \u2265 1.0: denser than fresh water (verify water-bottom interface).' : '\u2714 Floats on water (standard tank water-bottom profile).') +
          '\nStandard 60\u00B0F reference (API MPMS Ch. 11.1). Confirm lab density for custody transfer.'
      };
    },
    {
      samplePrimary: 'api',
      onInput(target, f) {
        if (target && target.name === 'preset' && target.value) {
          f.elements.api.value = target.value;
          const api = parseFloat(target.value);
          const sg = 141.5 / (api + 131.5);
          f.elements.sg.value = sg.toFixed(4);
          f.elements.rho.value = (sg * 999.016).toFixed(1);
        }
      },
      onResult(data, f) {
        if (!data) return;
        if (document.activeElement !== f.elements.api) f.elements.api.value = data.api.toFixed(2);
        if (document.activeElement !== f.elements.sg) f.elements.sg.value = data.sg.toFixed(4);
        if (document.activeElement !== f.elements.rho) f.elements.rho.value = data.rho.toFixed(1);
      }
    }
  );

  /* 7. Temp-Compensated Standard Volume (VCF) */
  bindCalc('#cVcf', v => {
    if (!Number.isFinite(v.gov) || v.gov < 0) return 'Enter a non-negative Gross Observed Volume (m\u00B3).';
    if (!Number.isFinite(v.temp) || v.temp < -40 || v.temp > 150) return 'Enter observed temperature between -40 and 150 \u00B0C.';
    if (!Number.isFinite(v.tref) || v.tref < 0 || v.tref > 40) return 'Enter reference temperature (typically 15 \u00B0C or 15.56 \u00B0C).';
    if (!Number.isFinite(v.alpha) || v.alpha <= 0 || v.alpha > 0.005) return 'Select or enter a valid thermal expansion coefficient \u03B1.';

    const dt = v.temp - v.tref;
    const vcf = Math.exp(-v.alpha * dt * (1 + 0.8 * v.alpha * dt));
    const gsv = v.gov * vcf;
    const diff = gsv - v.gov;
    const pct = v.gov > 0 ? (diff / v.gov) * 100 : 0;

    return (
      `Observed temp \u0394T: ${dt >= 0 ? '+' : ''}${fmt(dt, 2)} \u00B0C (vs ${fmt(v.tref, 2)} \u00B0C ref)\n` +
      `Estimated VCF: ${fmt(vcf, 5)}\n` +
      `Gross Observed Volume (GOV): ${fmt(v.gov, 2)} m\u00B3\n` +
      `Gross Standard Volume (GSV): ${fmt(gsv, 2)} m\u00B3\n` +
      `Thermal variance: ${diff >= 0 ? '+' : ''}${fmt(diff, 2)} m\u00B3 (${pct >= 0 ? '+' : ''}${fmt(pct, 2)}%)\n` +
      (Math.abs(pct) >= 2 ? '\u26A0 High thermal expansion (> 2%): ensure multi-spot RTD average temp is healthy.' : '\u2714 Thermal variance calculated.') +
      '\nEducational model only. Certified custody transfer requires API MPMS Ch. 11.1 / ASTM D1250 tables.'
    );
  });

  /* 8. 5-Point Calibration Sheet */
  bindCalc(
    '#cCal',
    (v, _last, raw) => {
      const span = v.urv - v.lrv;
      if (!Number.isFinite(span) || span === 0) return 'LRV and URV must be valid numbers and differ.';
      if (!Number.isFinite(v.tol) || v.tol <= 0) return 'Enter a positive tolerance (% of span, e.g., 0.5).';

      const unit = (raw.unit || 'EU').trim();
      const tag = (raw.tag || 'UNTAGGED').trim();
      const pts = [[0, v.m0], [25, v.m25], [50, v.m50], [75, v.m75], [100, v.m100]];

      let maxAbsErr = 0, checked = 0, fails = 0;
      const csvRows = [];
      const lines = [`Tag: ${tag} | Range: ${v.lrv} to ${v.urv} ${unit} | Tol: \u00B1${v.tol}% span`];

      pts.forEach(([pct, meas]) => {
        const frac = pct / 100;
        const ma = 4 + 16 * frac;
        const s7 = Math.round(27648 * frac);
        const expEu = v.lrv + span * frac;
        let status = 'Target', errPctStr = '—';
        if (Number.isFinite(meas)) {
          checked++;
          const errPct = ((meas - expEu) / Math.abs(span)) * 100;
          maxAbsErr = Math.max(maxAbsErr, Math.abs(errPct));
          const pass = Math.abs(errPct) <= v.tol;
          if (!pass) fails++;
          status = pass ? 'PASS' : 'FAIL';
          errPctStr = `${errPct >= 0 ? '+' : ''}${fmt(errPct, 3)}%`;
          lines.push(`${String(pct).padStart(3)}% | ${fmt(ma, 1).padStart(4)} mA | S7 ${String(s7).padStart(5)} | Exp ${fmt(expEu, 2)} | Meas ${fmt(meas, 2)} | Err ${errPctStr} [${status}]`);
        } else {
          lines.push(`${String(pct).padStart(3)}% | ${fmt(ma, 1).padStart(4)} mA | S7 ${String(s7).padStart(5)} | Exp ${fmt(expEu, 2)} ${unit}`);
        }
        csvRows.push([tag, `${pct}%`, ma.toFixed(2), s7, expEu.toFixed(3), Number.isFinite(meas) ? meas.toFixed(3) : '', errPctStr, status, unit]);
      });

      if (checked === 0) lines.push('\u2714 Enter measured PCS 7 / DCS readings above to evaluate pass/fail.');
      else if (fails > 0) lines.push(`\u26A0 FAIL: ${fails} of ${checked} points exceed \u00B1${v.tol}% (max error ${fmt(maxAbsErr, 3)}%). Recalibrate transmitter or check scaling.`);
      else lines.push(`\u2714 PASS: All ${checked} checked points within \u00B1${v.tol}% (max error ${fmt(maxAbsErr, 3)}%).`);
      lines.push('Also inject < 3.6 mA & > 21.0 mA to verify NAMUR NE43 Bad quality flag.');

      return { text: lines.join('\n'), csvRows, tag };
    },
    {
      onInit(f, getLast) {
        on($('[data-cal-csv]', f), 'click', () => {
          const data = getLast();
          if (!data || !data.csvRows) return;
          const safeTag = (data.tag || 'loop').replace(/[^A-Za-z0-9_-]/g, '_');
          download(
            `calibration-${safeTag}.csv`,
            toCsv(['Tag', 'Point', 'Expected mA', 'S7 Raw', 'Expected EU', 'Measured EU', 'Error % Span', 'Status', 'Unit'], data.csvRows),
            'text/csv'
          );
        });
      }
    }
  );

  /* 9. Alarm Deadband & Hysteresis (ISA-18.2 / MonAnL) */
  bindCalc(
    '#cAlarm',
    v => {
      const span = v.urv - v.lrv;
      if (!Number.isFinite(span) || span <= 0) return 'URV must be greater than LRV.';
      if ([v.hh, v.h, v.l, v.ll, v.hyst].some(x => !Number.isFinite(x))) return 'Enter valid numbers for all alarm limits and hysteresis.';
      if (v.hyst < 0 || v.hyst > 25) return 'Hysteresis must be between 0% and 25% of span.';
      if (!(v.urv >= v.hh && v.hh > v.h && v.h > v.l && v.l > v.ll && v.ll >= v.lrv)) {
        return '\u26A0 Invalid order: limits must satisfy URV \u2265 HH > H > L > LL \u2265 LRV.';
      }

      const hEu = (v.hyst / 100) * span;
      const hhClr = v.hh - hEu, hClr = v.h - hEu, lClr = v.l + hEu, llClr = v.ll + hEu;
      const issues = [];
      if (hhClr <= v.h) issues.push('HH clear point overlaps H alarm setpoint.');
      if (llClr >= v.l) issues.push('LL clear point overlaps L alarm setpoint.');
      if (hClr <= lClr) issues.push('H and L clear bands overlap (no normal deadband).');
      if (v.hyst < 0.5) issues.push('Hysteresis < 0.5% may cause alarm chattering on noisy loops.');

      const statusLine = issues.length
        ? '\u26A0 ' + issues.join(' ')
        : `\u2714 Clean alarm separation. Normal operating band: ${fmt(lClr, 2)} to ${fmt(hClr, 2)} EU.`;

      return {
        v, span,
        text:
          `Span: ${fmt(span, 2)} EU | Hysteresis: ${fmt(v.hyst, 2)}% (${fmt(hEu, 3)} EU)\n` +
          `HH (LAHH): Trips \u2265 ${fmt(v.hh, 2)} | Clears \u2264 ${fmt(hhClr, 2)}\n` +
          `H  (LAH) : Trips \u2265 ${fmt(v.h, 2)} | Clears \u2264 ${fmt(hClr, 2)}\n` +
          `L  (LAL) : Trips \u2264 ${fmt(v.l, 2)} | Clears \u2265 ${fmt(lClr, 2)}\n` +
          `LL (LALL): Trips \u2264 ${fmt(v.ll, 2)} | Clears \u2265 ${fmt(llClr, 2)}\n` +
          statusLine +
          '\nFor BPCS alarms (PCS 7 MonAnL / ISA-18.2). Independent SIL-2 SIS trips follow the SRS.'
      };
    },
    {
      onResult(data, f) {
        const svg = $('#alarmBarSvg', f);
        if (!svg) return;
        if (!data || !data.span) { svg.innerHTML = ''; return; }
        const { v, span } = data;
        const pct = val => Math.max(0, Math.min(100, ((val - v.lrv) / span) * 100));
        const xLL = pct(v.ll), xL = pct(v.l), xH = pct(v.h), xHH = pct(v.hh);
        svg.innerHTML = `
          <rect x="0" y="10" width="${xLL}" height="18" class="ab-bad"/>
          <rect x="${xLL}" y="10" width="${xL - xLL}" height="18" class="ab-warn"/>
          <rect x="${xL}" y="10" width="${xH - xL}" height="18" class="ab-ok"/>
          <rect x="${xH}" y="10" width="${xHH - xH}" height="18" class="ab-warn"/>
          <rect x="${xHH}" y="10" width="${100 - xHH}" height="18" class="ab-bad"/>
          <line x1="${xLL}" y1="6" x2="${xLL}" y2="32" class="ab-tick"/>
          <line x1="${xL}" y1="6" x2="${xL}" y2="32" class="ab-tick"/>
          <line x1="${xH}" y1="6" x2="${xH}" y2="32" class="ab-tick"/>
          <line x1="${xHH}" y1="6" x2="${xHH}" y2="32" class="ab-tick"/>`;
      }
    }
  );

  /* 10. NEW Phase 2: Strapping Table Interpolator */
  bindCalc(
    '#cStrap',
    (v, _last, raw) => {
      if (!Number.isFinite(v.lvl) || v.lvl < 0) return 'Enter a non-negative gauged level (m).';
      const lines = (raw.table || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
      const pts = [];
      for (const line of lines) {
        const parts = line.split(/[,\t;\s]+/).map(Number);
        if (parts.length >= 2 && Number.isFinite(parts[0]) && Number.isFinite(parts[1])) {
          pts.push([parts[0], parts[1]]);
        }
      }
      if (pts.length < 2) return 'Enter at least 2 level, volume pairs (one per line, e.g. 0.0, 0).';
      pts.sort((a, b) => a[0] - b[0]);
      for (let i = 1; i < pts.length; i++) {
        if (pts[i][0] === pts[i - 1][0]) return `\u26A0 Duplicate level height ${pts[i][0]} m in strapping table.`;
        if (pts[i][1] < pts[i - 1][1]) return `\u26A0 Volume decreases at ${pts[i][0]} m — check calibration table.`;
      }
      store.set(KEYS.strapTable, raw.table);

      const minL = pts[0][0], maxL = pts[pts.length - 1][0], maxV = pts[pts.length - 1][1];
      if (v.lvl < minL || v.lvl > maxL) {
        return `\u26A0 Level ${fmt(v.lvl, 3)} m is outside table range (${fmt(minL, 2)} to ${fmt(maxL, 2)} m). Do not extrapolate.`;
      }

      let idx = 0;
      for (let i = 0; i < pts.length - 1; i++) {
        if (v.lvl >= pts[i][0] && v.lvl <= pts[i + 1][0]) { idx = i; break; }
      }
      const [h1, v1] = pts[idx];
      const [h2, v2] = pts[idx + 1];
      const frac = (v.lvl - h1) / (h2 - h1);
      const vol = v1 + frac * (v2 - v1);
      const perMm = (v2 - v1) / ((h2 - h1) * 1000);
      const ullageVol = maxV - vol;

      return (
        `Interpolated bracket: ${fmt(h1, 3)} m \u2192 ${fmt(h2, 3)} m (${pts.length} table points)\n` +
        `Strapped volume at ${fmt(v.lvl, 3)} m: ${fmt(vol, 2)} m\u00B3\n` +
        `Remaining ullage to ${fmt(maxL, 2)} m: ${fmt(ullageVol, 2)} m\u00B3\n` +
        `Local shell capacity: ${fmt(perMm, 4)} m\u00B3/mm (${fmt(perMm * 1000, 2)} m\u00B3/m)\n` +
        `\u2714 Interpolated cleanly within certified table bounds.\n` +
        'For custody transfer, apply shell thermal expansion & floating-roof correction per API MPMS Ch. 2.2A / Ch. 12.1.'
      );
    },
    {
      onInit(f) {
        const saved = store.get(KEYS.strapTable, '');
        if (saved && f.elements.table) f.elements.table.value = saved;
      }
    }
  );

  /* 11. NEW Phase 2: Tank Inventory & Custody Transfer Reconciliation */
  bindCalc('#cReconcile', v => {
    if ([v.open, v.close, v.parcel, v.tol].some(x => !Number.isFinite(x) || x < 0)) {
      return 'Enter valid non-negative volumes and tolerance.';
    }
    if (v.parcel <= 0) return 'Meter / ship parcel quantity must be greater than 0.';
    if (v.tol <= 0 || v.tol > 10) return 'Enter a realistic contractual tolerance (0.05% – 10%).';

    const tankDelta = Math.abs(v.close - v.open);
    const direction = v.close >= v.open ? 'Receiving (tank filled)' : 'Dispatch (tank drained)';
    const diff = tankDelta - v.parcel;
    const pct = (diff / v.parcel) * 100;
    const absPct = Math.abs(pct);
    const pass = absPct <= v.tol;

    return (
      `Operation: ${direction}\n` +
      `Tank GSV movement (\u0394Tank): ${fmt(tankDelta, 2)} m\u00B3\n` +
      `Meter / Ship parcel: ${fmt(v.parcel, 2)} m\u00B3\n` +
      `Variance (\u0394Tank \u2212 Parcel): ${diff >= 0 ? '+' : ''}${fmt(diff, 2)} m\u00B3 (${pct >= 0 ? '+' : ''}${fmt(pct, 3)}%)\n` +
      `Contractual tolerance: \u00B1${fmt(v.tol, 2)}%\n` +
      (pass
        ? `\u2714 PASS: Within \u00B1${fmt(v.tol, 2)}% custody reconciliation tolerance.`
        : `\u26A0 OUT OF TOLERANCE (${fmt(absPct, 3)}% > ${fmt(v.tol, 2)}%): Inspect passing manifold MOVs, line pack, RTD temp offset, and water-bottom dip.`) +
      '\nReference: API MPMS Ch. 12.1 & Ch. 17. Use standardized GSV figures for both shore and parcel.'
    );
  });

  /* 12. NEW Phase 2: Pipeline Velocity & Electrostatic Fill-Rate Checker */
  bindCalc(
    '#cPipe',
    (v, _last, raw) => {
      if (!Number.isFinite(v.idmm) || v.idmm <= 0) return 'Enter a positive pipe internal diameter (mm).';
      if (!Number.isFinite(v.flow) || v.flow < 0) return 'Enter a non-negative flow rate (m\u00B3/h).';
      const dM = v.idmm / 1000;
      const area = (Math.PI * dM * dM) / 4;
      const qM3s = v.flow / 3600;
      const vel = qM3s / area;
      const qMax1ms = area * 1.0 * 3600;
      const qMax3ms = area * 3.0 * 3600;
      const isInit = raw.mode === 'init';

      let status = '\u2714 Velocity within typical hydrocarbon transfer limits.';
      if (isInit && vel > 1.0) {
        status = `\u26A0 EXCEEDS 1.0 m/s initial-fill static limit (API RP 2003). Reduce flow to \u2264 ${fmt(qMax1ms, 0)} m\u00B3/h until inlet is submerged / roof floats.`;
      } else if (vel > 4.5) {
        status = '\u26A0 High velocity (> 4.5 m/s): elevated pressure drop, static charge, and surge/water-hammer risk on MOV closure.';
      } else if (isInit) {
        status = '\u2714 Safe initial-fill velocity (\u2264 1.0 m/s per API RP 2003).';
      }

      return (
        `Pipe ID: ${fmt(v.idmm, 1)} mm | Cross-section: ${fmt(area * 1e4, 1)} cm\u00B2\n` +
        `Linear velocity: ${fmt(vel, 2)} m/s (${fmt(vel * 3.28084, 2)} ft/s)\n` +
        `Max flow at 1.0 m/s (initial fill): ${fmt(qMax1ms, 0)} m\u00B3/h\n` +
        `Nominal flow at 3.0 m/s (full transfer): ${fmt(qMax3ms, 0)} m\u00B3/h\n` +
        status +
        '\nConfirm exact electrostatic limits against API RP 2003 & terminal operating procedures.'
      );
    },
    {
      onInput(target, f) {
        if (target && target.name === 'pipePreset' && target.value) {
          f.elements.idmm.value = target.value;
        }
      }
    }
  );

  /* 13. NEW Phase 2: Pump Differential Head, Power & Motor Amps */
  bindCalc('#cPump', v => {
    if ([v.flow, v.psuc, v.pdis, v.sg, v.effp, v.effm, v.volt, v.pf].some(x => !Number.isFinite(x))) {
      return 'Enter valid numbers for all pump parameters.';
    }
    if (v.flow < 0 || v.sg <= 0) return 'Flow must be \u2265 0 and Specific Gravity > 0.';
    if (v.pdis < v.psuc) return '\u26A0 Discharge pressure cannot be lower than suction pressure.';
    if (v.effp <= 0 || v.effp > 100 || v.effm <= 0 || v.effm > 100) return 'Pump and motor efficiencies must be between 1% and 100%.';
    if (v.volt <= 0 || v.pf <= 0 || v.pf > 1) return 'Voltage must be > 0 and Power Factor between 0.1 and 1.0.';

    const rho = v.sg * 1000;
    const g = 9.80665;
    const dpBar = v.pdis - v.psuc;
    const headM = (dpBar * 1e5) / (rho * g);
    const pHyd = (rho * g * (v.flow / 3600) * headM) / 1000;
    const pShaft = pHyd / (v.effp / 100);
    const pElec = pShaft / (v.effm / 100);
    const amps = (pElec * 1000) / (Math.sqrt(3) * v.volt * v.pf);

    return (
      `Differential pressure (\u0394P): ${fmt(dpBar, 2)} bar (${fmt(dpBar * 100, 1)} kPa)\n` +
      `Differential head (H): ${fmt(headM, 2)} m of liquid\n` +
      `Hydraulic power: ${fmt(pHyd, 2)} kW\n` +
      `Brake / shaft power: ${fmt(pShaft, 2)} kW (\u03B7p ${v.effp}%)\n` +
      `Electrical input power: ${fmt(pElec, 2)} kW (\u03B7m ${v.effm}%)\n` +
      `Est. 3-phase motor current @ ${v.volt} V: ${fmt(amps, 1)} A (PF ${v.pf})\n` +
      (v.flow === 0 ? '\u26A0 Zero flow (dead-head): verify minimum-flow recycle valve is open.' : '\u2714 Nominal duty estimate — confirm against certified pump curve & MCC relay settings.')
    );
  });

  /* 14. NEW Phase 2: Pressure, DP & Hydrostatic Tank-Head Converter */
  bindCalc('#cDp', (v, _last, raw) => {
    const factorsToBar = { bar: 1, kpa: 0.01, psi: 0.0689476, mbar: 0.001, mmh2o: 0.0000980665 };
    const fBar = factorsToBar[raw.punit] || 1;
    if (!Number.isFinite(v.pval)) return 'Enter a valid pressure value to convert.';
    const pBar = v.pval * fBar;

    let hydroTxt = '';
    if (Number.isFinite(v.h) && v.h >= 0 && Number.isFinite(v.sg) && v.sg > 0) {
      const wet = Number.isFinite(v.wet) && v.wet >= 0 ? v.wet : 0;
      const g = 9.80665;
      const dpSpanBar = (v.sg * 1000 * g * v.h) / 1e5;
      const wetBar = (1000 * g * wet) / 1e5;
      const lrvBar = -wetBar;
      const urvBar = dpSpanBar - wetBar;
      hydroTxt =
        `\n--- Hydrostatic Tank DP (H=${fmt(v.h, 2)} m, SG=${v.sg}) ---\n` +
        `Hydrostatic span: ${fmt(dpSpanBar, 4)} bar (${fmt(dpSpanBar * 100, 2)} kPa | ${fmt(dpSpanBar * 10197.16, 0)} mmH\u2082O)\n` +
        `Calibrated LRV \u2192 URV (wet-leg ${fmt(wet, 2)} m): ${fmt(lrvBar * 100, 2)} \u2192 ${fmt(urvBar * 100, 2)} kPa`;
    }

    return (
      `Converted Pressure (${fmt(v.pval, 3)} ${raw.punit}):\n` +
      `  ${fmt(pBar, 4)} bar  |  ${fmt(pBar * 100, 2)} kPa  |  ${fmt(pBar * 1000, 1)} mbar\n` +
      `  ${fmt(pBar / 0.0689476, 3)} psi  |  ${fmt(pBar * 10197.16, 1)} mmH\u2082O` +
      hydroTxt +
      '\n\u2714 Gravity g = 9.80665 m/s\u00B2. Verify transmitter LRV/URV against instrument datasheet.'
    );
  });

  /* 15. NEW Phase 2: Valve Stroke Time & API 2350 Overfill Stop-Distance */
  bindCalc('#cValve', v => {
    if ([v.d, v.flow, v.stroke, v.detect, v.margin].some(x => !Number.isFinite(x) || x < 0) || v.d <= 0) {
      return 'Enter valid non-negative numbers (tank diameter > 0).';
    }
    const totalSec = v.detect + v.stroke;
    const area = (Math.PI * v.d * v.d) / 4;
    const volAdded = v.flow * (totalSec / 3600);
    const levelRise = volAdded / area;
    const marginVol = area * v.margin;
    const remMargin = v.margin - levelRise;
    const pctUsed = v.margin > 0 ? (levelRise / v.margin) * 100 : 100;

    let verdict = '';
    if (v.margin <= 0) verdict = '\u26A0 Enter a positive height margin above LSHH to evaluate stop distance.';
    else if (remMargin <= 0) verdict = `\u26A0 OVERFILL RISK: Liquid rises ${fmt(levelRise, 3)} m during closure, exceeding ${fmt(v.margin, 3)} m margin! Lower LSHH setpoint, reduce max inflow, or specify faster ESD valve.`;
    else if (pctUsed > 70) verdict = `\u26A0 TIGHT MARGIN: Shutdown uses ${fmt(pctUsed, 1)}% of available height (${fmt(remMargin * 1000, 0)} mm left). Review per API 2350.`;
    else verdict = `\u2714 Margin adequate: shutdown uses ${fmt(pctUsed, 1)}% of headroom (${fmt(remMargin * 1000, 0)} mm remaining).`;

    return (
      `Total shutdown time (detect ${v.detect}s + stroke ${v.stroke}s): ${fmt(totalSec, 1)} s\n` +
      `Inflow volume added during closure: ${fmt(volAdded, 2)} m\u00B3\n` +
      `Tank level rise during closure: ${fmt(levelRise, 3)} m (${fmt(levelRise * 1000, 0)} mm)\n` +
      `Available margin above LSHH: ${fmt(v.margin, 3)} m (${fmt(marginVol, 2)} m\u00B3)\n` +
      verdict +
      '\nEducational estimate assuming constant inflow. Certified SIL-2 overfill margins must follow the signed API 2350 / IEC 61511 SRS.'
    );
  });

  /* Saved Calculation Log Interactions */
  on($('#calcLogList'), 'click', e => {
    const cBtn = e.target.closest('button[data-log-copy]');
    if (cBtn) {
      const item = calcLog[Number(cBtn.dataset.logCopy)];
      if (item) copy(`${item.tool}${item.label ? ' (' + item.label + ')' : ''}\n${item.output}`);
      return;
    }
    const dBtn = e.target.closest('button[data-log-del]');
    if (dBtn) {
      calcLog.splice(Number(dBtn.dataset.logDel), 1);
      saveCalcLog();
      toast('Removed saved calculation');
    }
  });

  on($('#expCalcLogJson'), 'click', () => {
    if (!calcLog.length) return toast('No saved calculations to export');
    download('fujairah-calculations.json', JSON.stringify({ exported: new Date().toISOString(), entries: calcLog }, null, 2), 'application/json');
  });

  on($('#expCalcLogCsv'), 'click', () => {
    if (!calcLog.length) return toast('No saved calculations to export');
    download(
      'fujairah-calculations.csv',
      toCsv(['Tool', 'Label', 'Saved At', 'Result'], calcLog.map(x => [x.tool, x.label, x.time, x.output.replace(/\n/g, ' | ')])),
      'text/csv'
    );
  });

  on($('#clrCalcLog'), 'click', () => {
    calcLog = [];
    saveCalcLog();
    toast('Calculation log cleared');
  });

  on($('#pinnedTools'), 'click', e => {
    const btn = e.target.closest('button[data-calc]');
    if (btn) jumpToCalculator(btn.dataset.calc);
  });

  renderPinnedTools();
  renderCalcLog();
}
