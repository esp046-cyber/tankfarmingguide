import { $, $$, on, esc, copy, toast, debounce } from '../core/dom.js';
import { store, KEYS, emitUpdate } from '../core/storage.js';
import { download, toCsv } from '../core/export.js';
import { getPhaseStats } from './phases.js';

const SAMPLE_LOOPS = [
  { id: 'l1', tag: 'TK101_LT_001', area: 'TK-101', type: 'AI', range: '0–20 m', pts: true, namur: true, os: true, status: 'PASS', witness: 'POF-Ops', note: 'Verified vs manual dip (+1 mm)' },
  { id: 'l2', tag: 'TK101_TT_001', area: 'TK-101', type: 'AI', range: '0–80 °C', pts: true, namur: true, os: true, status: 'PASS', witness: 'POF-Ops', note: 'Multi-spot RTD average healthy' },
  { id: 'l3', tag: 'TK101_LSHH_001', area: 'TK-101', type: 'SIS', range: '19.0 m Trip', pts: true, namur: true, os: false, status: 'PENDING', witness: 'HSE', note: 'Awaiting witnessed ESD valve stroke timing' },
  { id: 'l4', tag: 'TK101_MOV_IN', area: 'TK-101', type: 'DO', range: 'Open/Close', pts: true, namur: true, os: true, status: 'PASS', witness: 'POF-Ops', note: 'Stroke time 42 s; VlvL MonTi=55 s' },
  { id: 'l5', tag: 'TK101_MOV_IN_ZSO', area: 'TK-101', type: 'DI', range: '24 VDC', pts: true, namur: false, os: false, status: 'FAIL', witness: 'POF-Inst', note: 'Loose terminal in dyke JB-101; re-terminating' },
  { id: 'l6', tag: 'P101A_RUN_FBK', area: 'Pump House', type: 'DI', range: 'MCC Aux', pts: true, namur: true, os: true, status: 'PASS', witness: 'POF-Elec', note: 'Dry-run MCC interlock verified' },
  { id: 'l7', tag: 'HDR_PT_201', area: 'Manifold', type: 'AI', range: '0–16 bar', pts: false, namur: false, os: false, status: 'PENDING', witness: '', note: 'PTW scheduled 07:00 tomorrow' },
  { id: 'l8', tag: 'JTY_ESD_PB01', area: 'Jetty', type: 'SIS', range: 'NC Trip', pts: true, namur: true, os: true, status: 'PASS', witness: 'Civil Def', note: 'End-to-end trip verified < 1.2 s' }
];

const SAMPLE_PUNCHES = [
  { id: 'p1', cat: 'A', sys: 'SIL-2 SIS', ref: 'TK101_LSHH_001', desc: 'Complete witnessed SIL-2 overfill proof test including ESD valve stroke timing.', owner: 'Safety / Inst', due: '2026-12-08', status: 'OPEN', closure: '' },
  { id: 'p2', cat: 'A', sys: 'Field / ATG', ref: 'TK101_MOV_IN_ZSO', desc: 'Re-terminate loose ZSO feedback wire in dyke JB-101 and retest VlvL open confirm.', owner: 'E&I Contractor', due: '2026-12-05', status: 'OPEN', closure: '' },
  { id: 'p3', cat: 'B', sys: 'Fiber / MRP', ref: 'RING-A-SEG3', desc: 'Clean SC connector at Dyke Switch Panel 3 — OTDR loss 0.3 dB above budget.', owner: 'Network Eng', due: '2026-12-10', status: 'OPEN', closure: '' },
  { id: 'p4', cat: 'B', sys: 'PCS 7 OS', ref: 'OS-SRV-B', desc: 'Verify Historian archive backfill after 15-minute Server A disconnect test.', owner: 'SCADA Lead', due: '2026-12-12', status: 'CLOSED', closure: 'Backfill confirmed 100% during iFAT retest.' },
  { id: 'p5', cat: 'C', sys: 'MOV / MCC', ref: 'PANEL-RIO-02', desc: 'Affix engraved stainless-steel tag plates on two spare marshalling terminals.', owner: 'Panel Vendor', due: '2026-12-18', status: 'OPEN', closure: '' }
];

let loops = store.get(KEYS.loops, []);
let punches = store.get(KEYS.punches, []);
let daily = store.get(KEYS.daily, {
  date: new Date().toISOString().slice(0, 10),
  site: 'Port of Fujairah — Hydrocarbon Tank Terminal',
  shift: 'Day Shift (06:30–16:30)',
  ptw: '',
  temp: '34',
  lead: '',
  witness: '',
  doneToday: '',
  planNext: '',
  hse: 'All outdoor dyke activities executed under valid PTW, gas clearance, and full PPE. Zero HSE incidents.'
});

let activeTab = 'tracker';
let loopFilter = 'ALL';
let punchFilter = 'ALL';

export function getCommissioningStats() {
  const totalLoops = loops.length;
  const passedLoops = loops.filter(l => l.status === 'PASS').length;
  const failedLoops = loops.filter(l => l.status === 'FAIL').length;
  const loopPct = totalLoops ? Math.round((passedLoops / totalLoops) * 100) : 0;

  const openA = punches.filter(p => p.cat === 'A' && p.status === 'OPEN').length;
  const openB = punches.filter(p => p.cat === 'B' && p.status === 'OPEN').length;
  const openC = punches.filter(p => p.cat === 'C' && p.status === 'OPEN').length;
  const closedP = punches.filter(p => p.status === 'CLOSED').length;

  return { totalLoops, passedLoops, failedLoops, loopPct, openA, openB, openC, closedP, totalPunches: punches.length };
}

export function resetCommissioningState() {
  loops = [];
  punches = [];
  daily = {
    date: new Date().toISOString().slice(0, 10),
    site: 'Port of Fujairah — Hydrocarbon Tank Terminal',
    shift: 'Day Shift (06:30–16:30)',
    ptw: '',
    temp: '34',
    lead: '',
    witness: '',
    doneToday: '',
    planNext: '',
    hse: 'All outdoor dyke activities executed under valid PTW, gas clearance, and full PPE. Zero HSE incidents.'
  };
  renderLoops();
  renderPunches();
  renderDaily();
}

export function openCommissioningTab(tabName) {
  const valid = ['tracker', 'loops', 'punch', 'daily'];
  activeTab = valid.includes(tabName) ? tabName : 'tracker';
  $$('#phaseSubTabs button[data-ptab]').forEach(b => {
    const onT = b.dataset.ptab === activeTab;
    b.classList.toggle('active', onT);
    b.setAttribute('aria-pressed', String(onT));
  });
  const map = {
    tracker: '#phasePaneTracker',
    loops: '#phasePaneLoops',
    punch: '#phasePanePunch',
    daily: '#phasePaneDaily'
  };
  Object.entries(map).forEach(([k, sel]) => {
    const el = $(sel);
    if (el) el.hidden = k !== activeTab;
  });
}

/* ---------------------------------------------------------------------------
 * SUB-TAB 2: Tag-Level I/O Loop Check Tracker
 * ------------------------------------------------------------------------ */
function saveLoops() {
  store.set(KEYS.loops, loops);
  emitUpdate('loops');
  renderLoops();
}

function renderLoops() {
  const box = $('#loopTrackerBody');
  const kpi = $('#loopKpi');
  if (!box) return;
  const st = getCommissioningStats();

  if (kpi) {
    kpi.innerHTML = `
      <span class="badge ${st.totalLoops && st.passedLoops === st.totalLoops ? 'ok' : ''}">${st.passedLoops} / ${st.totalLoops} Passed (${st.loopPct}%)</span>
      ${st.failedLoops ? `<span class="badge bad">\u26A0 ${st.failedLoops} Failed</span>` : ''}`;
  }

  const q = ($('#loopSearch')?.value || '').trim().toLowerCase();
  const rows = loops.filter(l => {
    const matchStatus = loopFilter === 'ALL' || l.status === loopFilter || l.type === loopFilter;
    const matchQ = !q || `${l.tag} ${l.area} ${l.type} ${l.note} ${l.witness}`.toLowerCase().includes(q);
    return matchStatus && matchQ;
  });

  if (!rows.length) {
    box.innerHTML = `<div class="empty"><strong>${loops.length ? 'No matching loop tags' : 'Loop register is empty'}</strong><p>${loops.length ? 'Adjust your search or status filter.' : 'Add an instrument tag above or click <em>Load Fujairah sample tags</em>.'}</p></div>`;
    return;
  }

  box.innerHTML = `
    <div class="tw">
      <table class="comm-table">
        <thead>
          <tr>
            <th scope="col">Tag &amp; Area</th>
            <th scope="col">Type / Range</th>
            <th scope="col">0/50/100%</th>
            <th scope="col">NAMUR / Safe</th>
            <th scope="col">OS / Hist</th>
            <th scope="col">Status</th>
            <th scope="col">Witness &amp; Note</th>
            <th scope="col">Action</th>
          </tr>
        </thead>
        <tbody>
          ${rows.map(l => `
            <tr>
              <td><strong class="mono">${esc(l.tag)}</strong><div class="meta">${esc(l.area)}</div></td>
              <td><span class="tag">${esc(l.type)}</span><div class="meta mono">${esc(l.range)}</div></td>
              <td><input type="checkbox" aria-label="0/50/100 check for ${esc(l.tag)}" data-lp-chk="${l.id}" data-fld="pts" ${l.pts ? 'checked' : ''}></td>
              <td><input type="checkbox" aria-label="NAMUR fail-safe check for ${esc(l.tag)}" data-lp-chk="${l.id}" data-fld="namur" ${l.namur ? 'checked' : ''}></td>
              <td><input type="checkbox" aria-label="OS verification for ${esc(l.tag)}" data-lp-chk="${l.id}" data-fld="os" ${l.os ? 'checked' : ''}></td>
              <td>
                <select class="mini-sel" aria-label="Status for ${esc(l.tag)}" data-lp-st="${l.id}">
                  <option value="PENDING" ${l.status === 'PENDING' ? 'selected' : ''}>PENDING</option>
                  <option value="PASS" ${l.status === 'PASS' ? 'selected' : ''}>PASS</option>
                  <option value="FAIL" ${l.status === 'FAIL' ? 'selected' : ''}>FAIL</option>
                </select>
              </td>
              <td><div class="meta">${l.witness ? '<strong>' + esc(l.witness) + '</strong>: ' : ''}${esc(l.note || '—')}</div></td>
              <td><button type="button" class="btn ghost danger mini-btn" data-lp-del="${l.id}" aria-label="Delete ${esc(l.tag)}">&times;</button></td>
            </tr>`).join('')}
        </tbody>
      </table>
    </div>`;
}

/* ---------------------------------------------------------------------------
 * SUB-TAB 3: FAT / SAT Punch List Manager (Category A / B / C)
 * ------------------------------------------------------------------------ */
function savePunches() {
  store.set(KEYS.punches, punches);
  emitUpdate('punches');
  renderPunches();
}

function renderPunches() {
  const box = $('#punchListBody');
  const kpi = $('#punchKpi');
  if (!box) return;
  const st = getCommissioningStats();

  if (kpi) {
    kpi.innerHTML = `
      <span class="badge ${st.openA > 0 ? 'bad' : 'ok'}">${st.openA > 0 ? '\u26A0 ' + st.openA + ' Cat-A Blockers Open' : '\u2714 0 Cat-A Blockers'}</span>
      <span class="badge">Cat B Open: ${st.openB}</span>
      <span class="badge">Cat C Open: ${st.openC}</span>
      <span class="badge ok">Closed: ${st.closedP}</span>`;
  }

  const rows = punches.filter(p => {
    if (punchFilter === 'ALL') return true;
    if (punchFilter === 'OPEN' || punchFilter === 'CLOSED') return p.status === punchFilter;
    return p.cat === punchFilter;
  });

  if (!rows.length) {
    box.innerHTML = `<div class="empty"><strong>${punches.length ? 'No matching punch items' : 'Punch list is empty'}</strong><p>${punches.length ? 'Switch filter to All.' : 'Log a FAT/SAT punch item above or load sample Fujairah punch items.'}</p></div>`;
    return;
  }

  box.innerHTML = rows
    .map(p => {
      const catCls = p.cat === 'A' ? 'bad' : p.cat === 'B' ? '' : 'ok';
      return `
      <article class="card punch-item${p.status === 'CLOSED' ? ' is-closed' : ''}">
        <div class="card-head">
          <div class="row-inline">
            <span class="badge ${catCls}">Cat ${esc(p.cat)}</span>
            <span class="tag">${esc(p.sys)}</span>
            <strong class="mono">${esc(p.ref)}</strong>
          </div>
          <span class="badge ${p.status === 'CLOSED' ? 'ok' : 'bad'}">${esc(p.status)}</span>
        </div>
        <p>${esc(p.desc)}</p>
        <p class="meta">Owner: <strong>${esc(p.owner || 'TBD')}</strong> · Target: <span class="mono">${esc(p.due || 'TBD')}</span>${p.closure ? ' · Closure: ' + esc(p.closure) : ''}</p>
        <div class="row">
          <button type="button" class="btn ${p.status === 'CLOSED' ? 'ghost' : ''}" data-pn-tog="${p.id}">${p.status === 'CLOSED' ? 'Reopen Item' : '\u2714 Close Punch Item'}</button>
          <button type="button" class="btn ghost danger" data-pn-del="${p.id}">Delete</button>
        </div>
      </article>`;
    })
    .join('');
}

/* ---------------------------------------------------------------------------
 * SUB-TAB 4: Daily Site Progress Report Generator
 * ------------------------------------------------------------------------ */
function buildDailyText() {
  const ps = getPhaseStats();
  const cs = getCommissioningStats();
  return (
    `====================================================================\n` +
    `DAILY SCADA & AUTOMATION SITE PROGRESS REPORT\n` +
    `====================================================================\n` +
    `Project / Site   : ${daily.site || 'Port of Fujairah Tank Terminal'}\n` +
    `Date & Shift     : ${daily.date || '—'} | ${daily.shift || '—'}\n` +
    `Permit to Work # : ${daily.ptw || 'Confirm Active PTW'}\n` +
    `Ambient Temp     : ${daily.temp || '—'} °C\n` +
    `Lead Engineer    : ${daily.lead || '—'} | Client Witness: ${daily.witness || '—'}\n` +
    `--------------------------------------------------------------------\n` +
    `LIVE COMMISSIONING METRICS\n` +
    `- Project Execution Phases : ${ps.p}% (${ps.d}/${ps.n} milestones complete)\n` +
    `- Tag I/O Loop Checks      : ${cs.passedLoops}/${cs.totalLoops} passed (${cs.loopPct}%) | Failed: ${cs.failedLoops}\n` +
    `- Open Punch Items         : Cat-A: ${cs.openA} | Cat-B: ${cs.openB} | Cat-C: ${cs.openC} | Closed: ${cs.closedP}\n` +
    `--------------------------------------------------------------------\n` +
    `ACTIVITIES COMPLETED TODAY\n${daily.doneToday || '(Enter completed loops, fiber tests, FAT/SAT tasks)'}\n\n` +
    `PLAN FOR NEXT SHIFT\n${daily.planNext || '(Enter scheduled PTWs, loop folders, or witness tests)'}\n\n` +
    `HSE, PTW & SITE OBSERVATIONS\n${daily.hse || 'Zero HSE incidents.'}\n` +
    `--------------------------------------------------------------------\n` +
    `Lead Engineer Sign-Off: ___________________   Date: ___________\n` +
    `Client / Witness Sign : ___________________   Date: ___________\n`
  );
}

function renderDaily() {
  const form = $('#dailyForm');
  const prev = $('#dailyPreview');
  if (form) {
    Object.keys(daily).forEach(k => {
      if (form.elements[k] && document.activeElement !== form.elements[k]) {
        form.elements[k].value = daily[k];
      }
    });
  }
  if (prev) prev.textContent = buildDailyText();
}

export function initCommissioning() {
  /* Sub-tab navigation inside #phases */
  on($('#phaseSubTabs'), 'click', e => {
    const b = e.target.closest('button[data-ptab]');
    if (b) openCommissioningTab(b.dataset.ptab);
  });

  /* Loop Check Tracker Events */
  on($('#loopAddForm'), 'submit', e => {
    e.preventDefault();
    const f = e.target;
    const tag = f.elements.tag.value.trim().toUpperCase();
    if (!tag) return toast('Enter an instrument tag (e.g. TK101_LT_001)');
    loops.unshift({
      id: 'l_' + Date.now(),
      tag,
      area: f.elements.area.value.trim() || 'Tank Farm',
      type: f.elements.type.value,
      range: f.elements.range.value.trim() || '4–20 mA',
      pts: false,
      namur: false,
      os: false,
      status: 'PENDING',
      witness: f.elements.witness.value.trim(),
      note: f.elements.note.value.trim()
    });
    f.reset();
    saveLoops();
    toast(`Added ${tag} to loop register`);
  });

  on($('#loopTrackerBody'), 'change', e => {
    const chk = e.target.closest('input[data-lp-chk]');
    if (chk) {
      const item = loops.find(l => l.id === chk.dataset.lpChk);
      if (item) {
        item[chk.dataset.fld] = chk.checked;
        if (item.pts && item.namur && item.os && item.status === 'PENDING') item.status = 'PASS';
        saveLoops();
      }
      return;
    }
    const sel = e.target.closest('select[data-lp-st]');
    if (sel) {
      const item = loops.find(l => l.id === sel.dataset.lpSt);
      if (item) { item.status = sel.value; saveLoops(); }
    }
  });

  on($('#loopTrackerBody'), 'click', e => {
    const del = e.target.closest('button[data-lp-del]');
    if (del) {
      loops = loops.filter(l => l.id !== del.dataset.lpDel);
      saveLoops();
      toast('Removed tag from loop register');
    }
  });

  on($('#loopFilters'), 'click', e => {
    const b = e.target.closest('button[data-lf]');
    if (!b) return;
    loopFilter = b.dataset.lf;
    $$('#loopFilters button[data-lf]').forEach(x => {
      const onF = x.dataset.lf === loopFilter;
      x.classList.toggle('active', onF);
      x.setAttribute('aria-pressed', String(onF));
    });
    renderLoops();
  });

  on($('#loopSearch'), 'input', renderLoops);
  on($('#loopLoadSample'), 'click', () => {
    loops = SAMPLE_LOOPS.map(x => ({ ...x }));
    saveLoops();
    toast('Loaded 8 Fujairah sample loop tags');
  });
  on($('#loopExpCsv'), 'click', () => {
    if (!loops.length) return toast('No loops to export');
    download(
      'fujairah-loop-register.csv',
      toCsv(
        ['Tag', 'Area', 'Type', 'Range', '0/50/100%', 'NAMUR/Safe', 'OS/Hist', 'Status', 'Witness', 'Note'],
        loops.map(l => [l.tag, l.area, l.type, l.range, l.pts ? 'Yes' : 'No', l.namur ? 'Yes' : 'No', l.os ? 'Yes' : 'No', l.status, l.witness, l.note])
      ),
      'text/csv'
    );
  });
  on($('#loopExpJson'), 'click', () => {
    if (!loops.length) return toast('No loops to export');
    download('fujairah-loop-register.json', JSON.stringify({ exported: new Date().toISOString(), loops }, null, 2), 'application/json');
  });

  /* Punch List Manager Events */
  on($('#punchAddForm'), 'submit', e => {
    e.preventDefault();
    const f = e.target;
    const desc = f.elements.desc.value.trim();
    if (!desc) return toast('Enter a punch item description');
    punches.unshift({
      id: 'p_' + Date.now(),
      cat: f.elements.cat.value,
      sys: f.elements.sys.value,
      ref: f.elements.ref.value.trim() || 'GENERAL',
      desc,
      owner: f.elements.owner.value.trim() || 'TBD',
      due: f.elements.due.value || '',
      status: 'OPEN',
      closure: ''
    });
    f.reset();
    savePunches();
    toast('Punch item logged');
  });

  on($('#punchListBody'), 'click', e => {
    const tog = e.target.closest('button[data-pn-tog]');
    if (tog) {
      const item = punches.find(p => p.id === tog.dataset.pnTog);
      if (item) {
        item.status = item.status === 'CLOSED' ? 'OPEN' : 'CLOSED';
        if (item.status === 'CLOSED' && !item.closure) item.closure = 'Closed ' + new Date().toLocaleDateString();
        savePunches();
        toast(`Punch item ${item.status.toLowerCase()}`);
      }
      return;
    }
    const del = e.target.closest('button[data-pn-del]');
    if (del) {
      punches = punches.filter(p => p.id !== del.dataset.pnDel);
      savePunches();
      toast('Punch item deleted');
    }
  });

  on($('#punchFilters'), 'click', e => {
    const b = e.target.closest('button[data-pf]');
    if (!b) return;
    punchFilter = b.dataset.pf;
    $$('#punchFilters button[data-pf]').forEach(x => {
      const onF = x.dataset.pf === punchFilter;
      x.classList.toggle('active', onF);
      x.setAttribute('aria-pressed', String(onF));
    });
    renderPunches();
  });

  on($('#punchLoadSample'), 'click', () => {
    punches = SAMPLE_PUNCHES.map(x => ({ ...x }));
    savePunches();
    toast('Loaded 5 sample FAT/SAT punch items');
  });
  on($('#punchExpCsv'), 'click', () => {
    if (!punches.length) return toast('No punch items to export');
    download(
      'fujairah-punch-list.csv',
      toCsv(
        ['Category', 'Subsystem', 'Tag/Ref', 'Description', 'Owner', 'Target Date', 'Status', 'Closure Note'],
        punches.map(p => [p.cat, p.sys, p.ref, p.desc, p.owner, p.due, p.status, p.closure])
      ),
      'text/csv'
    );
  });
  on($('#punchExpJson'), 'click', () => {
    if (!punches.length) return toast('No punch items to export');
    download('fujairah-punch-list.json', JSON.stringify({ exported: new Date().toISOString(), punches }, null, 2), 'application/json');
  });

  /* Daily Site Progress Report Events */
  const saveDailyDebounced = debounce(() => store.set(KEYS.daily, daily), 300);
  on($('#dailyForm'), 'input', e => {
    const t = e.target;
    if (t && t.name && t.name in daily) {
      daily[t.name] = t.value;
      saveDailyDebounced();
      renderDaily();
    }
  });
  on($('#dailyPullStats'), 'click', () => {
    const ps = getPhaseStats();
    const cs = getCommissioningStats();
    const lines = [
      `- Execution checklist at ${ps.p}% (${ps.d}/${ps.n} tasks complete).`,
      `- Verified ${cs.passedLoops} of ${cs.totalLoops} I/O loops (${cs.loopPct}% pass rate).`,
      `- Active punch status: ${cs.openA} Cat-A, ${cs.openB} Cat-B, ${cs.openC} Cat-C open (${cs.closedP} closed).`
    ];
    daily.doneToday = (daily.doneToday ? daily.doneToday.trim() + '\n' : '') + lines.join('\n');
    store.set(KEYS.daily, daily);
    renderDaily();
    toast('Pulled live commissioning metrics');
  });
  on($('#dailyCopy'), 'click', () => copy(buildDailyText()));
  on($('#dailyDownload'), 'click', () => download(`fujairah-daily-report-${daily.date || 'site'}.txt`, buildDailyText(), 'text/plain'));
  on($('#dailyPrint'), 'click', () => window.print());

  /* Re-render daily preview whenever phases/loops/punches change */
  on(window, 'tfg:update', () => renderDaily());

  openCommissioningTab('tracker');
  renderLoops();
  renderPunches();
  renderDaily();
}
