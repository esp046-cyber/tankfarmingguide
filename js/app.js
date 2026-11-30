(() => {
  'use strict';

  /* -------------------------------------------------------------------------
   * 1. Core DOM, Storage & Formatting Utilities
   * ---------------------------------------------------------------------- */
  const $ = (s, r = document) => (r ? r.querySelector(s) : null);
  const $$ = (s, r = document) => (r ? [...r.querySelectorAll(s)] : []);
  const on = (el, ev, fn, opts) => { if (el) el.addEventListener(ev, fn, opts); };

  const store = {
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
      } catch {
        /* ignore quota / private mode errors */
      }
    },
    remove(k) {
      try {
        localStorage.removeItem(k);
      } catch {
        /* ignore */
      }
    }
  };

  const esc = s =>
    String(s).replace(/[&<>"']/g, m => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[m]));

  const fmt = (n, d = 2) =>
    Number.isFinite(n)
      ? n.toLocaleString('en-US', { maximumFractionDigits: d })
      : '—';

  const debounce = (fn, ms = 300) => {
    let t;
    const wrapped = (...args) => {
      clearTimeout(t);
      t = setTimeout(() => fn(...args), ms);
    };
    wrapped.flush = (...args) => {
      clearTimeout(t);
      fn(...args);
    };
    return wrapped;
  };

  const reducedMotion = () =>
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* -------------------------------------------------------------------------
   * 2. Toast (with optional action button for SW updates) & Clipboard / Export
   * ---------------------------------------------------------------------- */
  let toastTimer = null;
  function toast(msg, opts = {}) {
    const t = $('#toast');
    if (!t) return;
    clearTimeout(toastTimer);
    t.innerHTML = '';
    const span = document.createElement('span');
    span.textContent = msg;
    t.appendChild(span);

    if (opts.actionLabel && typeof opts.onAction === 'function') {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'toast-act';
      btn.textContent = opts.actionLabel;
      btn.onclick = () => {
        t.classList.remove('show');
        opts.onAction();
      };
      t.appendChild(btn);
    }

    t.classList.add('show');
    if (!opts.persist) {
      toastTimer = setTimeout(() => t.classList.remove('show'), opts.duration || 2400);
    }
  }

  function copy(txt) {
    const fallback = () => {
      const a = document.createElement('textarea');
      a.value = txt;
      a.setAttribute('readonly', '');
      a.style.cssText = 'position:fixed;top:-9999px;opacity:0';
      document.body.appendChild(a);
      a.select();
      try {
        const ok = document.execCommand('copy');
        toast(ok ? 'Copied to clipboard' : 'Copy failed');
      } catch {
        toast('Copy failed');
      }
      a.remove();
    };

    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(txt).then(() => toast('Copied to clipboard'), fallback);
    } else {
      fallback();
    }
  }

  function download0(name, txt, type) {
    const u = URL.createObjectURL(new Blob([txt], { type }));
    const a = document.createElement('a');
    a.href = u;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 1500);
    toast('Exported ' + name);
  }

  function download(name, txt, type) {
    try {
      const f = new File([txt], name, { type });
      const standalone =
        navigator.standalone ||
        (window.matchMedia && matchMedia('(display-mode: standalone)').matches);
      if (standalone && navigator.canShare && navigator.canShare({ files: [f] })) {
        navigator
          .share({ files: [f], title: name })
          .catch(err => {
            if (!err || err.name !== 'AbortError') download0(name, txt, type);
          });
        return;
      }
    } catch {
      /* fallback below */
    }
    download0(name, txt, type);
  }

  /* -------------------------------------------------------------------------
   * 3. Dialog Helpers (safe fallback + backdrop click close)
   * ---------------------------------------------------------------------- */
  function showD(sel) {
    const d = typeof sel === 'string' ? $(sel) : sel;
    if (!d) return;
    if (typeof d.showModal === 'function') {
      if (!d.open) d.showModal();
    } else {
      d.setAttribute('open', '');
    }
  }

  function closeD(sel) {
    const d = typeof sel === 'string' ? $(sel) : sel;
    if (!d) return;
    if (typeof d.close === 'function') {
      if (d.open) d.close();
    } else {
      d.removeAttribute('open');
    }
  }

  $$('dialog').forEach(d => {
    on(d, 'click', e => {
      if (e.target === d) closeD(d);
    });
  });

  /* -------------------------------------------------------------------------
   * 4. Routing (View Transitions API + Document Title) & Theme System
   * ---------------------------------------------------------------------- */
  const ROUTES = ['overview', 'learn', 'phases', 'architecture', 'calculators', 'reference'];
  const ROUTE_TITLES = {
    overview: 'Overview',
    learn: 'Learn',
    phases: 'Execution Phases',
    architecture: 'System Architecture',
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
    const r = ROUTES.includes(raw) ? raw : 'overview';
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

  const THEMES = ['auto', 'dark', 'day'];
  let th = THEMES.includes(store.get('theme', 'auto')) ? store.get('theme', 'auto') : 'auto';
  const darkMQ = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  function applyTheme() {
    document.documentElement.dataset.theme = th;
    const btn = $('#themeBtn');
    if (btn) {
      const labels = { auto: 'Auto', dark: 'Dark', day: 'Day' };
      btn.textContent = 'Theme: ' + labels[th];
      btn.setAttribute('aria-label', 'Switch color theme, current: ' + labels[th]);
    }
    const isDay = th === 'day' || (th === 'auto' && darkMQ && !darkMQ.matches);
    const themeColor = isDay ? '#f4f6fa' : '#0b1120';
    let meta = $('meta[name="theme-color"]');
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
    store.set('theme', th);
    applyTheme();
    toast('Theme set to ' + th);
  });

  /* -------------------------------------------------------------------------
   * 5. Glossary Tooltip Decoration (Single-pass regex — fixes nested HTML bug)
   * ---------------------------------------------------------------------- */
  const TIPS = [
    ['FOIZ', 'foiz', 'FOIZ'],
    ['S7-410-H', 's7410h', 'S7-410-H'],
    ['PCS 7 APL', 'apl', 'PCS 7 APL'],
    ['MRP', 'mrp', 'an MRP fiber ring'],
    ['SINEMA NMS', 'sinema', 'SINEMA NMS'],
    ['NAMUR NE43', 'namur', 'NAMUR NE43'],
    ['SIL-2', 'sil', 'SIL-2 overfill / LAHH'],
    ['LAHH', 'sil', 'SIL-2 overfill / LAHH']
  ];
  const TIP_MAP = new Map(TIPS.map(([term, g, l]) => [term, { g, l }]));
  const TIP_REGEX = new RegExp(
    '(' +
      TIPS.map(([t]) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
        .sort((a, b) => b.length - a.length)
        .join('|') +
      ')',
    'g'
  );

  function dec(str) {
    const seen = new Set();
    return esc(str).replace(TIP_REGEX, match => {
      if (seen.has(match)) return match;
      seen.add(match);
      const info = TIP_MAP.get(match);
      return (
        match +
        `<button type="button" class="tip" data-g="${info.g}" aria-expanded="false" aria-label="What is ${esc(info.l)}?">?</button>`
      );
    });
  }

  /* -------------------------------------------------------------------------
   * 6. Execution Phases & Checklist Persistence
   * ---------------------------------------------------------------------- */
  const PH = [
    [
      'Phase 1: FEED verification, P&ID freeze and approvals',
      'Port of Fujairah, FOIZ and Civil Defence compliance',
      [
        'Verify FEED against P&IDs and tank data sheets|Verified P&ID and data sheet register with review comments|Walk the tank dykes and jetty with the latest P&IDs. Tank and line numbers on site often differ from drawings.|Every tank, line and valve in the I/O list matches a P&ID revision and no critical comment is open',
        'Submit authority approvals|Approval tracker and submission letters for Port of Fujairah, FOIZ and Civil Defence as applicable|Ask each authority for its submission checklist on day one. Approval lead times usually drive the schedule.|Written approval or no-objection letter filed for every required item',
        'Freeze hazardous area classification and instrument selection|Hazardous area drawings and Ex certificate register|Hydrocarbon tanks need devices rated for the right zone, gas group and temperature class. Check certificates before ordering.|Every field device has a valid Ex certificate that matches its zone (Ex ia or Ex d)',
        'Issue Cause and Effect matrices and freeze the I/O list|Signed C&E matrices and I/O list revision A|Include jetty ship-to-shore signals, overfill trips and manifold interlocks. Get the terminal operator to sign.|Client signs C&E and I/O list and later changes go through change control'
      ]
    ],
    [
      'Phase 2: Hardware engineering and panel manufacturing',
      'S7-410-H, Remote I/O and fiber panels',
      [
        'Design the redundant controller architecture|S7-410-H AS architecture drawing and hardware configuration|Route the two sync fiber links separately and label each end clearly.|Hardware configuration compiles, and 20 percent spare capacity is documented',
        'Draw Remote I/O wiring with barriers and isolators|Panel wiring drawings and terminal schedules|Keep intrinsically safe wiring segregated and marked. Check barrier entity parameters against each device.|Design review confirms Ex-i segregation and entity parameter compliance',
        'Design fiber ring panels and the SCALANCE layout|Network diagram, port map and IP plan|Plan two physically separate cable routes across the dykes. Specify sealed glands for coastal salt air.|Topology drawing shows the MRP manager and no single point of failure',
        'Calculate panel heat dissipation and prepare FAT sheets|Heat calculation and FAT procedure|Design for UAE ambient up to about 50 degC plus solar gain on outdoor panels. Add air conditioning or sun shades.|Calculated internal temperature stays below the lowest device limit at design ambient'
      ]
    ],
    [
      'Phase 3: PCS 7 and SCADA software engineering',
      'APL library, faceplates, routing and alarms',
      [
        'Build the project from the tank farm library|CFC charts and typed templates for tank, valve and pump, based on PCS 7 APL|Make one proven template per tank type and copy it. This keeps logic and faceplates consistent.|Project compiles with no errors and every field signal maps to a block',
        'Engineer routing and interlock logic|SFC route sequences and interlock matrix|Check valve line-up and position feedback before starting any pump. Include jetty line-ups.|Simulated route start, stop and abort behave exactly as the C&E specifies',
        'Integrate volume and mass calculations|Calculation specification, strapping table import and test cases|Check computed volumes at three levels against the tank calibration certificate.|Computed volumes match the certificate within the agreed tolerance',
        'Rationalize alarms per ISA-18.2|Alarm philosophy and rationalization register|Give every alarm a cause, action and priority. Avoid duplicate alarms from the same event.|Each alarm is documented, and the LAHH alarm is critical priority and tested'
      ]
    ],
    [
      'Phase 4: Factory Acceptance Test and integrated FAT',
      'Redundancy and network proof',
      [
        'Test controller and sync switchover|FAT redundancy test record|Pull one sync fiber, then power off one CPU. Watch simulated outputs for any bump.|Switchover causes no output bump and redundancy restores after the repair',
        'Break the fiber ring and time recovery|MRP network FAT record with timings|Break every ring segment in turn, not just one.|Recovery is 200 ms or less on each segment with no data loss alarms',
        'Verify network monitoring|SINEMA NMS FAT checklist|Confirm the trap receiver IP matches the final site IP plan.|Link down and link up traps appear on the NMS for every tested break',
        'Run simulated ATG and MOV loops and server failover|Loop test sheets and server failover record|Simulate an HH level from the ATG simulator and check the trip and alarm together.|All simulated loops pass and OS clients reconnect automatically after a server loss'
      ]
    ],
    [
      'Phase 5: Site installation, loop checks and cold commissioning',
      'Field verification',
      [
        'Install and test the fiber network|OTDR traces and loss test certificates|Seal and protect cables where they cross dykes. Cap and clean every connector because sand and salt cause high loss.|Every link loss is within the calculated budget at both wavelengths',
        'Complete loop checks|Signed loop folders|Schedule outdoor checks for the cooler part of the day and keep the permit to work current.|Each loop is injected at 0, 50 and 100 percent and is within tolerance, and failure signals follow NAMUR NE43',
        'Prove overfill and ESD trips end to end|SIL-2 overfill trip test certificates|Include final element stroke time. Have operations and HSE witness the test.|Trip occurs at HH within the specified time, the valve closes and the alarm is logged',
        'Repeat failover and system checks on site|Site test record and first backup set|Repeat CPU, server and ring tests with the final cabling. Confirm all stations share one time source.|All failover tests pass on site and time sync is within the agreed offset'
      ]
    ],
    [
      'Phase 6: Hot commissioning, SAT and handover',
      'Live product and closeout',
      [
        'Run live hydrocarbon transfer trials|Transfer trial procedure and logs|Start at low flow under operations supervision and a valid permit to work.|Transfers complete without unplanned trips and interlocks act as designed',
        'Reconcile custody transfer quantities|Reconciliation report|Compare ATG quantities with shore, ship and independent inspector figures.|Differences are within the contractual tolerance',
        'Complete SAT and close the punch list|SAT report and closed punch list|Agree punch categories A, B and C with the client before testing starts.|No category A item is open and every B item has an agreed date',
        'Issue as-builts, train operators and hand over|As-built set, software backups, training records and handover certificate|Leave a printed quick guide at the operator desk and a hard copy kit in the control room.|Client signs handover and a restore from backup is verified'
      ]
    ]
  ];

  const SN = [
    'Sample: P&IDs rev C checked against TK-101 to TK-108 data sheets. Three line number mismatches raised on jetty line 12.',
    'Sample: authority submission pack issued. Waiting for Civil Defence comments.',
    'Sample: Ex certificate register started. Zone 1 level radars confirmed Ex d, tank-top junction boxes pending.',
    'Sample: C&E rev A issued for review. Overfill trip on TK-101 to TK-108 and jetty ESD included.'
  ];

  let done = store.get('done2', {});
  let notes = store.get('notes2', {});
  const open = store.get('open2', { 0: true });

  const totalTasks = () => PH.reduce((a, p) => a + p[2].length, 0);

  function stats() {
    let d = 0;
    PH.forEach((p, i) => p[2].forEach((_, j) => { if (done[i + '_' + j]) d++; }));
    const n = totalTasks();
    return { n, d, p: n ? Math.round((d / n) * 100) : 0 };
  }

  function nextTask() {
    for (let i = 0; i < PH.length; i++) {
      for (let j = 0; j < PH[i][2].length; j++) {
        if (!done[i + '_' + j]) return [i, j];
      }
    }
    return null;
  }

  function renderNext() {
    const n = nextTask();
    const go = $('#nextGo');
    const txt = $('#nextTxt');
    if (go) go.hidden = !n;
    if (txt) {
      txt.textContent = n
        ? PH[n[0]][0].split(':')[0] + ': ' + PH[n[0]][2][n[1]].split('|')[0]
        : 'All ' + totalTasks() + ' tasks complete. Well done.';
    }
  }

  function renderStepper() {
    const el = $('#stepper');
    if (!el) return;
    el.innerHTML = PH.map((p, i) => {
      const c = p[2].filter((_, j) => done[i + '_' + j]).length;
      const pc = Math.round((c / p[2].length) * 100);
      const isDone = pc === 100;
      return `<a href="#phases" class="seg${isDone ? ' done' : ''}" data-i="${i}" aria-label="${esc(p[0])}: ${pc}% complete"><i style="width:${pc}%"></i><span>P${i + 1}</span></a>`;
    }).join('');
  }

  function updateProgress() {
    const s = stats();
    [['#phBar', '#phTxt'], ['#ovBar', '#ovTxt']].forEach(([b, t]) => {
      const bar = $(b);
      const fill = bar ? $('i', bar) : null;
      const txt = $(t);
      if (fill) fill.style.width = s.p + '%';
      if (bar) bar.setAttribute('aria-valuenow', String(s.p));
      if (txt) txt.textContent = `${s.p}% complete (${s.d} of ${s.n} tasks)`;
    });
    renderStepper();
    renderNext();
  }

  function updatePhaseBadge(i) {
    const p = PH[i];
    if (!p) return;
    const c = p[2].filter((_, j) => done[i + '_' + j]).length;
    const b = $(`.ph[data-i="${i}"] .badge`);
    if (b) {
      const ok = c === p[2].length;
      b.className = 'badge' + (ok ? ' ok' : '');
      b.textContent = ok ? '\u2714 Done' : `${c}/${p[2].length}`;
    }
  }

  function renderPh() {
    const list = $('#phList');
    if (!list) return;
    list.innerHTML = PH.map((p, i) => {
      const c = p[2].filter((_, j) => done[i + '_' + j]).length;
      const isOpen = !!open[i];
      const ok = c === p[2].length;
      return `<div class="ph" data-i="${i}" data-open="${isOpen}">
        <button type="button" aria-expanded="${isOpen}" data-i="${i}">
          <span>${esc(p[0])}<span class="meta">${esc(p[1])}</span></span>
          <span class="badge${ok ? ' ok' : ''}">${ok ? '\u2714 Done' : `${c}/${p[2].length}`}</span>
        </button>
        <ul>${p[2].map((s, j) => {
          const [a, d, t, ac] = s.split('|');
          const k = `${i}_${j}`;
          const checked = !!done[k];
          const noteVal = notes[k] || '';
          return `<li class="${checked ? 'is-done' : ''}">
            <label><input type="checkbox" data-k="${k}" ${checked ? 'checked' : ''}><span>${esc(a)}</span></label>
            <details>
              <summary>Details and notes${noteVal.trim() ? ' <span class="note-dot" aria-label="Has note"></span>' : ''}</summary>
              <dl class="td">
                <dt>Deliverable</dt><dd>${dec(d)}</dd>
                <dt>Fujairah site tip</dt><dd>${dec(t)}</dd>
                <dt>Acceptance criteria</dt><dd>${dec(ac)}</dd>
              </dl>
              <label class="nt">Your note
                <textarea data-n="${k}" rows="2" maxlength="400" placeholder="Add field observations, tag IDs, or punch notes...">${esc(noteVal)}</textarea>
              </label>
            </details>
          </li>`;
        }).join('')}</ul>
      </div>`;
    }).join('');
    updateProgress();
  }

  function persistNote(k, val, silent = false) {
    if (val.trim()) notes[k] = val;
    else delete notes[k];
    store.set('notes2', notes);
    const li = $(`[data-n="${k}"]`)?.closest('li');
    const sum = li ? $('summary', li) : null;
    if (sum) {
      const hasDot = $('.note-dot', sum);
      if (val.trim() && !hasDot) {
        sum.insertAdjacentHTML('beforeend', ' <span class="note-dot" aria-label="Has note"></span>');
      } else if (!val.trim() && hasDot) {
        hasDot.remove();
      }
    }
    if (!silent) toast('Note saved');
  }
  const debouncedSaveNote = debounce((k, val) => persistNote(k, val, true), 350);

  on($('#phList'), 'click', e => {
    const b = e.target.closest('.ph > button');
    if (b) {
      const i = b.dataset.i;
      open[i] = !open[i];
      store.set('open2', open);
      b.parentElement.dataset.open = String(!!open[i]);
      b.setAttribute('aria-expanded', String(!!open[i]));
    }
  });

  on($('#phList'), 'input', e => {
    const t = e.target;
    if (t.dataset && t.dataset.n) {
      debouncedSaveNote(t.dataset.n, t.value);
    }
  });

  on($('#phList'), 'change', e => {
    const t = e.target;
    if (t.dataset && t.dataset.k) {
      if (t.checked) done[t.dataset.k] = true;
      else delete done[t.dataset.k];
      store.set('done2', done);
      const li = t.closest('li');
      if (li) li.classList.toggle('is-done', t.checked);
      updateProgress();
      updatePhaseBadge(Number(t.dataset.k.split('_')[0]));
      toast('Saved');
    } else if (t.dataset && t.dataset.n) {
      persistNote(t.dataset.n, t.value, false);
    }
  });

  /* Restore <details> state after printing */
  let printState = [];
  on(window, 'beforeprint', () => {
    printState = $$('#phList details').map(d => {
      const prev = d.open;
      d.open = true;
      return [d, prev];
    });
  });
  on(window, 'afterprint', () => {
    printState.forEach(([d, prev]) => { d.open = prev; });
    printState = [];
  });

  function flushAllNotes() {
    $$('#phList textarea[data-n]').forEach(ta => {
      const k = ta.dataset.n;
      if (ta.value.trim()) notes[k] = ta.value;
      else delete notes[k];
    });
    store.set('notes2', notes);
  }

  const rows = () => {
    flushAllNotes();
    return PH.flatMap((p, i) =>
      p[2].map((s, j) => {
        const [a, d, t, ac] = s.split('|');
        const k = `${i}_${j}`;
        return {
          phase: p[0],
          action: a,
          deliverable: d,
          site_tip: t,
          acceptance: ac,
          done: !!done[k],
          note: notes[k] || ''
        };
      })
    );
  };

  on($('#expJson'), 'click', () =>
    download(
      'fujairah-phases.json',
      JSON.stringify({ exported: new Date().toISOString(), progress: stats().p, tasks: rows() }, null, 2),
      'application/json'
    )
  );

  on($('#expCsv'), 'click', () =>
    download(
      'fujairah-phases.csv',
      'Phase,Action,Deliverable,Site tip,Acceptance,Done,Note\n' +
        rows()
          .map(r =>
            [r.phase, r.action, r.deliverable, r.site_tip, r.acceptance, r.done ? 'Yes' : 'No', r.note]
              .map(v => '"' + String(v).replace(/"/g, '""') + '"')
              .join(',')
          )
          .join('\n'),
      'text/csv'
    )
  );

  function loadPhSample() {
    [0, 1, 2, 3].forEach(j => {
      done['0_' + j] = true;
      notes['0_' + j] = SN[j];
    });
    open[0] = true;
    store.set('done2', done);
    store.set('notes2', notes);
    store.set('open2', open);
    renderPh();
    toast('Sample loaded: Phase 1 complete with notes');
  }

  on($('#phSample'), 'click', loadPhSample);
  on($('#clrBtn'), 'click', () => showD('#clrDlg'));
  on($('#printBtn'), 'click', () => window.print());
  on($('#clrNo'), 'click', () => closeD('#clrDlg'));
  on($('#clrCloseX'), 'click', () => closeD('#clrDlg'));
  on($('#clrPh'), 'click', () => {
    done = {};
    notes = {};
    store.set('done2', done);
    store.set('notes2', notes);
    renderPh();
    closeD('#clrDlg');
    toast('Checklist and notes cleared');
  });
  on($('#clrAll'), 'click', () => {
    ['done2', 'notes2', 'open2', 'theme', 'seen', 'kit2', 'day2', 'txt'].forEach(k => store.remove(k));
    done = {};
    notes = {};
    Object.keys(open).forEach(k => delete open[k]);
    open[0] = true;
    th = 'auto';
    applyTheme();
    renderPh();
    renderLearnLists();
    applyText();
    closeD('#clrDlg');
    const w = $('#welcome');
    if (w) w.hidden = false;
    toast('All local data cleared');
  });

  on($('#stepper'), 'click', e => {
    const s = e.target.closest('.seg');
    if (s) {
      open[s.dataset.i] = true;
      store.set('open2', open);
      renderPh();
    }
  });

  on($('#nextGo'), 'click', () => {
    const n = nextTask();
    if (!n) return;
    open[n[0]] = true;
    store.set('open2', open);
    renderPh();
    location.hash = '#phases';
    requestAnimationFrame(() => {
      setTimeout(() => {
        const cb = $(`[data-k="${n[0]}_${n[1]}"]`);
        if (cb) {
          const li = cb.closest('li');
          cb.scrollIntoView({ behavior: reducedMotion() ? 'instant' : 'smooth', block: 'center' });
          if (li) {
            li.classList.add('pulse-focus');
            setTimeout(() => li.classList.remove('pulse-focus'), 1600);
          }
          cb.focus({ preventScroll: true });
        }
      }, 120);
    });
  });

  /* -------------------------------------------------------------------------
   * 7. Interactive System Architecture Diagram (Aligned Geometry + 2026 SVG)
   * ---------------------------------------------------------------------- */
  const NODES = [
    { id: 'osa', n: 'OS Server A', x: 20, y: 26, tier: 'top', s: 'Redundant OS server', sp: 'PCS 7 OS single station server, mirrored project with Server B. Archives and alarms via redundancy link.', f: 'If A fails, B becomes master and clients reconnect automatically. Archive gaps are filled from the partner on recovery.', p: 'Terminal bus (PN/IE), redundancy link' },
    { id: 'osb', n: 'OS Server B', x: 162, y: 26, tier: 'top', s: 'Redundant OS server', sp: 'Partner of Server A. Keep identical project version, time sync and licences.', f: 'Takes over when A fails. Keep patch level equal to A.', p: 'Terminal bus (PN/IE), redundancy link' },
    { id: 'es', n: 'Engineering Stn', x: 304, y: 26, tier: 'top', s: 'PCS 7 ES', sp: 'Holds the master project: CFC, SFC, hardware config, OS and Historian. Use version control.', f: 'Not needed for runtime. Plant keeps running if ES is off.', p: 'Plant bus / terminal bus' },
    { id: 'cli', n: 'OS Clients', x: 446, y: 26, tier: 'top', s: 'Operator stations', sp: 'Multi-client operator stations connected to the active OS server. Control room and jetty office.', f: 'Switch to the standby server automatically on loss of the active one.', p: 'Terminal bus' },
    { id: 'nms', n: 'SINEMA NMS', x: 588, y: 26, tier: 'top', s: 'Network monitoring', sp: 'SINEMA Server polls SCALANCE switches via SNMP, receives traps and shows topology.', f: 'Monitoring only. Network keeps running without it.', p: 'SNMP v3 recommended, traps UDP 162' },
    { id: 'pa', n: 'S7-410H CPU A', x: 48, y: 312, tier: 'bot', s: 'Redundant AS', sp: 'SIMATIC S7-410-H, fault-tolerant. Two CPUs in sync over fiber sync modules, same program and data.', f: 'If A fails, B continues bumplessly. Replace and resync A while plant runs.', p: 'PROFINET, PROFIBUS DP to Remote I/O' },
    { id: 'pb', n: 'S7-410H CPU B', x: 214, y: 312, tier: 'bot', s: 'Redundant AS', sp: 'Second CPU of the redundant pair. Route sync links separately from each other.', f: 'Becomes master when A stops. Runs solo until A is back.', p: 'PROFINET, PROFIBUS DP' },
    { id: 'r1', n: 'Remote I/O 1', x: 396, y: 312, tier: 'bot', s: 'ET 200SP HA', sp: 'Remote I/O with redundant interface modules for tank AI/DI/DO. Ex-i barriers for hazardous loops.', f: 'Redundant IM keeps I/O live if one module or link fails.', p: 'PROFINET (MRP client)' },
    { id: 'r2', n: 'Remote I/O 2', x: 562, y: 312, tier: 'bot', s: 'ET 200M / jetty', sp: 'Marshalling and MOV interface panel at jetty or manifold. ATG and MOV through gateways.', f: 'Valves go to configured fail-safe position on loss of comms.', p: 'PROFINET, Modbus RTU/TCP gateways' }
  ];

  const NODE_W = 132;
  const NODE_H = 48;
  const st = { brk: false, srv: false, cpu: false };
  let sel = 'osa';

  function renderChips() {
    const el = $('#nodeBtns');
    if (!el) return;
    const bad = { osa: st.srv, pa: st.cpu };
    el.innerHTML = NODES.map(n => {
      const isBad = !!bad[n.id];
      return `<button type="button" class="chip${isBad ? ' bad' : ''}${sel === n.id ? ' active' : ''}" data-id="${n.id}" aria-pressed="${sel === n.id}">${isBad ? '\u26A0 ' : '\u2714 '}${esc(n.n)}</button>`;
    }).join('');
  }

  function renderNodeInfo(id) {
    const box = $('#nodeInfo');
    if (!box) return;
    const n = NODES.find(x => x.id === id);
    if (!n) return;
    const bad = { osa: st.srv, pa: st.cpu };
    const statusText = bad[n.id] ? 'FAULT SIMULATED' : 'OPERATIONAL';
    box.innerHTML = `
      <div class="ni-head">
        <h2>${esc(n.n)}</h2>
        <span class="badge ${bad[n.id] ? 'bad' : 'ok'}">${bad[n.id] ? '\u26A0 ' : '\u2714 '}${statusText}</span>
      </div>
      <p class="ni-sub">${esc(n.s)}</p>
      <dl>
        <dt>Role</dt><dd>${esc(n.sp)}</dd>
        <dt>Failover behaviour</dt><dd>${esc(n.f)}</dd>
        <dt>Protocol and wiring</dt><dd class="mono">${esc(n.p)}</dd>
      </dl>`;
  }

  function drawArch() {
    const svg = $('#arch');
    if (!svg) return;
    svg.setAttribute('viewBox', '0 0 740 382');
    const bad = { osa: st.srv, pa: st.cpu };
    const lab = {
      osa: st.srv ? 'FAILED' : 'MASTER',
      osb: st.srv ? 'ACTIVE' : 'STANDBY',
      pa: st.cpu ? 'FAILED' : 'MASTER',
      pb: st.cpu ? 'SOLO MASTER' : 'STANDBY'
    };

    const ringTop = 148;
    const ringBot = 248;

    let h = `
      <defs>
        <filter id="glowBad" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="3" result="b"/>
          <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
        </filter>
      </defs>
      <!-- Mirrored Ring B (background) -->
      <rect class="ring ring-b" x="48" y="138" width="644" height="120" rx="22"/>
      <!-- Primary MRP Fiber Ring A -->
      <rect class="ring ring-a${st.brk ? ' cut' : ''}" x="58" y="${ringTop}" width="624" height="${ringBot - ringTop}" rx="18"/>
      <text class="lbl" x="370" y="194" text-anchor="middle">Dual Industrial Fiber Ring A &amp; B (MRP &le; 200 ms)</text>
      <text class="lbl-sub" x="370" y="212" text-anchor="middle">${st.brk ? 'SEGMENT BREAK DETECTED — RING RECONFIGURED' : 'RING CLOSED — REDUNDANCY HEALTHY'}</text>
    `;

    /* Sync fiber bridge between S7-410H CPU A & CPU B */
    h += `<line class="lk sync${st.cpu ? ' cut' : ''}" x1="${48 + NODE_W}" y1="${312 + 20}" x2="214" y2="${312 + 20}"/>`;
    h += `<line class="lk sync${st.cpu ? ' cut' : ''}" x1="${48 + NODE_W}" y1="${312 + 28}" x2="214" y2="${312 + 28}"/>`;
    h += `<text class="lbl-mini" x="${(48 + NODE_W + 214) / 2}" y="${312 + 13}" text-anchor="middle">SYNC</text>`;

    /* OS Server Redundancy Link */
    h += `<line class="lk sync${st.srv ? ' cut' : ''}" x1="${20 + NODE_W}" y1="${26 + 24}" x2="162" y2="${26 + 24}"/>`;

    /* Exact center-aligned drop-lines for every node */
    NODES.forEach(n => {
      const cx = n.x + NODE_W / 2;
      if (n.tier === 'top') {
        h += `<line class="lk${bad[n.id] ? ' cut' : ''}" x1="${cx}" y1="${n.y + NODE_H}" x2="${cx}" y2="${ringTop}"/>`;
        h += `<circle class="port${bad[n.id] ? ' bad' : ''}" cx="${cx}" cy="${ringTop}" r="3.5"/>`;
      } else {
        h += `<line class="lk${bad[n.id] ? ' cut' : ''}" x1="${cx}" y1="${ringBot}" x2="${cx}" y2="${n.y}"/>`;
        h += `<circle class="port${bad[n.id] ? ' bad' : ''}" cx="${cx}" cy="${ringBot}" r="3.5"/>`;
      }
    });

    if (st.brk) {
      h += `<g class="brk-mark" transform="translate(682,198)">
        <circle r="13"/>
        <text x="0" y="5" text-anchor="middle">&#10005;</text>
      </g>`;
    }

    h += NODES.map(n => {
      const b = !!bad[n.id];
      const t = lab[n.id] || 'ONLINE';
      const isSel = sel === n.id;
      return `<g class="n${b ? ' bad' : ''}${isSel ? ' sel' : ''}" tabindex="0" role="button" data-id="${n.id}" aria-pressed="${isSel}" aria-label="${esc(n.n)}, ${b ? 'failed' : t}">
        <rect x="${n.x}" y="${n.y}" width="${NODE_W}" height="${NODE_H}" rx="10"/>
        <circle class="led ${b ? 'bad' : 'ok'}" cx="${n.x + 13}" cy="${n.y + 15}" r="3.5"/>
        <text class="ntitle" x="${n.x + NODE_W / 2 + 4}" y="${n.y + 19}" text-anchor="middle">${esc(n.n)}</text>
        <text class="st" x="${n.x + NODE_W / 2}" y="${n.y + 37}" text-anchor="middle">${b ? '\u26A0 ' : ''}${esc(t)}</text>
      </g>`;
    }).join('');

    svg.innerHTML = h;

    const m = $('#simMsg');
    if (m) {
      const msgs = [];
      if (st.brk) msgs.push('Ring break: MRP reconfigures in \u2264 200 ms, all nodes remain reachable.');
      if (st.srv) msgs.push('Server A down: Server B is active master, OS clients reconnect.');
      if (st.cpu) msgs.push('CPU A down: CPU B runs solo without output bump.');
      m.className = 'badge ' + (msgs.length ? 'bad' : 'ok');
      m.textContent = msgs.length ? '\u26A0 ' + msgs.join(' ') : '\u2714 All redundant paths and controllers normal';
    }

    renderChips();
    renderNodeInfo(sel);
  }

  function selectNode(id, restoreFocus = false) {
    sel = id;
    drawArch();
    if (restoreFocus) {
      const el = $(`#arch .n[data-id="${id}"]`);
      if (el) el.focus();
    }
  }

  on($('#arch'), 'click', e => {
    const g = e.target.closest('.n');
    if (g) selectNode(g.dataset.id, false);
  });

  on($('#arch'), 'keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') {
      const g = e.target.closest('.n');
      if (g) {
        e.preventDefault();
        selectNode(g.dataset.id, true);
      }
    }
  });

  on($('#nodeBtns'), 'click', e => {
    const b = e.target.closest('.chip');
    if (b) selectNode(b.dataset.id, false);
  });

  [['fBrk', 'brk'], ['fSrv', 'srv'], ['fCpu', 'cpu']].forEach(([id, k]) => {
    on($('#' + id), 'change', e => {
      st[k] = e.target.checked;
      drawArch();
    });
  });

  /* -------------------------------------------------------------------------
   * 8. Engineering Calculators (All Edge Cases & Two-Way mA Fixed)
   * ---------------------------------------------------------------------- */
  const SAMPLES = {
    '#cTank': { d: 32, h: 20, l: 14.5, hh: 95, sg: 0.85 },
    '#cMa': { lo: 0, hi: 20000, ma: 14.4, pv: '' },
    '#cIo': { io: 1800, sp: 20, ch: 16, ms: 12, nd: 42 },
    '#cFiber': { len: 1.8, att: '0.4', cn: 4, cl: 0.5, sp: 6, sl: 0.1, mg: 1.5, ms: 3.1 },
    '#cFill': { d: 32, h: 20, l: 14.5, hh: 19, fl: 1500 }
  };

  const HINT = {
    '#cTank': 'Enter tank size and level to get volume, mass, ullage and the room left before HH.',
    '#cMa': 'Type mA to get engineering units, or type a process value to get mA (NAMUR NE43 checked).',
    '#cIo': 'Estimates I/O modules, remote stations and how many MRP rings you need.',
    '#cFiber': 'Compare a measured OTDR loss with the calculated single-mode/multimode loss budget.',
    '#cFill': 'Estimates time remaining until level reaches HH and shell top at a steady inflow.'
  };

  function bindCalc(id, fn) {
    const f = $(id);
    if (!f) return;
    const o = $('output', f);
    if (!o) return;
    const h2 = $('h2', f);
    if (h2 && HINT[id] && !$('.hint', f)) {
      h2.insertAdjacentHTML('afterend', `<p class="hint">${esc(HINT[id])}</p>`);
    }

    let lastField = null;
    const run = () => {
      const v = {};
      new FormData(f).forEach((x, k) => {
        v[k] = x === '' ? NaN : parseFloat(x);
      });
      const res = fn(v, lastField, f);
      o.textContent = res;
      o.dataset.state = res.includes('\u26A0') ? 'warn' : res.includes('\u2714') ? 'ok' : 'neutral';
    };

    on(f, 'submit', e => e.preventDefault());
    on(f, 'input', e => {
      if (e.target && e.target.name) lastField = e.target.name;
      run();
    });

    on($('[data-copy]', f), 'click', () => copy(o.textContent));
    on($('[data-sample]', f), 'click', () => {
      const s = SAMPLES[id];
      if (!s) return;
      Object.keys(s).forEach(k => {
        if (f.elements[k]) f.elements[k].value = s[k];
      });
      lastField = 'ma';
      run();
      toast('Sample loaded');
    });

    run();
  }

  bindCalc('#cTank', v => {
    if ([v.d, v.h, v.l, v.hh, v.sg].some(x => !Number.isFinite(x) || x < 0)) {
      return 'Enter valid non-negative numbers.';
    }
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
      '\nNominal values only. Use the calibrated strapping table for custody transfer.'
    );
  });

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

  /* -------------------------------------------------------------------------
   * 9. Quick Reference (with Auto-Injected Category Filter Chips)
   * ---------------------------------------------------------------------- */
  const REF = [
    ['PCS 7', 'MonAnL', 'Analog monitoring block. Gives warning, alarm and tolerance limits with hysteresis, signal quality and simulation. Use it for tank level and multi-spot temperature.'],
    ['PCS 7', 'VlvL', 'Valve block for on/off valves and MOVs. Handles open and close commands, position feedback, monitoring time and interlock inputs. A feedback timeout raises a fault.'],
    ['PCS 7', 'MotL', 'Motor and pump block. Start, stop, running feedback, monitoring time, interlocks and fault. Check the feedback wiring first when a pump will not start.'],
    ['PCS 7', 'PIDConL', 'PID controller block for flow, pressure and blending. Check auto/manual mode, setpoint tracking and output limits before tuning.'],
    ['PCS 7', 'Interlocks and permissives', 'Use block permissive inputs for start conditions and protective inputs for trips. Every interlock must trace back to a line in the C&E matrix.'],
    ['PCS 7', 'SFC route sequences', 'Build tank-to-tank and tank-to-jetty routes as sequences: check line-up, open valves, start pump, then monitor. Add an abort path that returns valves to a safe state.'],
    ['PCS 7', 'S7-410H redundancy fault', 'Read the diagnostic buffer for loss of redundancy events. Check sync fiber ends, equal firmware and identical programs in both CPUs.'],
    ['PCS 7', 'OS server and Historian', 'Check the redundancy link, equal project versions and time sync. After an outage confirm the archive gap is filled from the partner server.'],
    ['PCS 7', 'Alarm priority split', 'A common target is about 5 percent critical, 15 percent high and 80 percent low priority. Review the rate against your alarm philosophy.'],
    ['Modbus', 'Exception codes', '01 illegal function, 02 illegal data address, 03 illegal data value, 04 slave device failure, 06 slave busy. Code 02 usually means a wrong register offset.'],
    ['Modbus', 'Register addressing and floats', 'Function 03 reads holding registers and 04 reads input registers. Address 40001 is offset 0. A 32-bit float uses two registers, so test word order against a known value.'],
    ['Modbus', 'RS-485 RTU wiring', 'Check A/B polarity, 120 ohm termination at both ends, one shared reference and matching baud rate, parity and stop bits. Slow polling can also cause timeouts.'],
    ['PROFIBUS', 'DP segment length', 'Maximum segment length by speed: 12 Mbit/s 100 m, 1.5 Mbit/s 200 m, 500 kbit/s 400 m, 187.5 kbit/s 1000 m, 93.75 kbit/s and below 1200 m.'],
    ['PROFIBUS', 'DP station failure', 'Check duplicate station addresses, terminators powered at both ends, shield continuity and connector quality. Use the diagnostic repeater to locate a bad segment.'],
    ['PROFIBUS', 'PA segments', 'PA runs at 31.25 kbit/s through a DP/PA coupler. Hazardous segments allow fewer devices because of intrinsic safety current limits.'],
    ['PROFINET', 'Device not found', 'Check the device name matches the configuration, then check IP, subnet and cable. A replaced device often keeps the old name or none.'],
    ['PROFINET', 'Watchdog and update time', 'A device is marked failed after several missed cycles. If it drops out under load, check switch loading, cable quality and update time.'],
    ['PROFINET', 'MRP ring test', 'One manager per ring and all other nodes as clients. Open one segment and confirm the manager reports an open ring and traffic recovers in 200 ms or less.'],
    ['Network', 'PRP and HSR', 'IEC 62439-3. PRP uses two parallel networks and HSR uses a ring. Both give zero recovery time but need compatible devices.'],
    ['Network', 'SCALANCE hardening', 'Disable unused ports, use SNMPv3, change default passwords, back up every switch configuration and send logs to a central server.'],
    ['SNMP', 'Common OIDs', 'sysUpTime 1.3.6.1.2.1.1.3.0, ifOperStatus 1.3.6.1.2.1.2.2.1.8, ifInErrors 1.3.6.1.2.1.2.2.1.14. A rising error count points to a dirty or damaged link.'],
    ['SNMP', 'Link traps', 'linkDown 1.3.6.1.6.3.1.1.5.3 and linkUp 1.3.6.1.6.3.1.1.5.4. Confirm the NMS receives both during every ring break test.'],
    ['Fiber', 'OTDR loss budget', 'Budget = length x attenuation + connectors x loss + splices x loss + margin. Typical single-mode values: 0.4 dB/km at 1310 nm, 0.25 dB/km at 1550 nm, 0.5 dB per connector, 0.1 dB per splice. Use the project specification values.'],
    ['Fiber', 'OTDR test practice', 'Use launch and receive cables longer than the dead zone, test both directions at 1310 and 1550 nm, average the results and file the traces.'],
    ['Fiber', 'Connector cleaning', 'Inspect and clean every connector before mating. Dirty ends cause most high loss events, and sand and salt make this worse in Fujairah.'],
    ['Fiber', 'SFP and fiber match', 'Match fiber type and wavelength at both ends: multimode or single-mode, and the correct SFP reach. A wrong pair may link but run with no margin.'],
    ['Instrument', '4-20 mA loop check', 'Inject 4, 8, 12, 16 and 20 mA and check the DCS reading. Below 3.6 mA or above 21 mA is a failure per NAMUR NE43. Use the project tolerance.'],
    ['Instrument', 'Radar ATG verification', 'Confirm the tank reference height, then compare against a manual dip at a stable level. Accept per project and API tolerance.'],
    ['Instrument', 'Overfill trip proof test', 'Raise the simulated level to HH, confirm the trip, alarm and valve closure and record stroke time. Use IEC 61511 and API 2350 as the basis.'],
    ['Instrument', 'HART basics', 'HART needs about 250 ohm total loop resistance. Check the loop resistor and cable before blaming the transmitter, and record the polling address.'],
    ['Instrument', 'Ex-i barriers and earthing', 'Check barrier entity parameters against cable and device, keep intrinsically safe wiring separate and verify the dedicated earth connection.'],
    ['Site', 'Civil Defence checks', 'Confirm with the terminal which Civil Defence approvals apply to fire and gas, ESD and hazardous-area panels, and obtain the letters before SAT.'],
    ['Site', 'Heat, sun and salt', 'Design for ambient up to about 50 degC plus solar gain. Use sun shades or air conditioning, sealed glands and corrosion-resistant enclosures near the coast.'],
    ['Site', 'Permit to work', 'Every site activity, including loop checks and fiber work in the dykes, needs the terminal permit to work. Confirm induction and escort needs before mobilizing.'],
    ['Site', 'Custody transfer reconciliation', 'Reconcile ATG quantities with strapping tables, shore and ship figures. API MPMS Ch.3 covers gauging, Ch.11.1 correction factors and Ch.12.1 quantity calculation.'],
    ['Site', 'Time sync and backups', 'All servers, CPUs and switches should use one time source. At handover take ES project, OS and Historian archives and switch configuration backups, and test a restore.']
  ];

  let refCat = 'All';
  function initRefFilters() {
    const list = $('#refList');
    if (!list || $('#refCats')) return;
    const cats = ['All', ...new Set(REF.map(x => x[0]))];
    const bar = document.createElement('div');
    bar.id = 'refCats';
    bar.className = 'chips ref-cats';
    bar.setAttribute('role', 'group');
    bar.setAttribute('aria-label', 'Filter reference by category');
    bar.innerHTML = cats
      .map(c => `<button type="button" class="chip${c === 'All' ? ' active' : ''}" data-cat="${esc(c)}" aria-pressed="${c === 'All'}">${esc(c)}</button>`)
      .join('');
    list.parentElement.insertBefore(bar, list);
    on(bar, 'click', e => {
      const b = e.target.closest('button[data-cat]');
      if (!b) return;
      refCat = b.dataset.cat;
      $$('button[data-cat]', bar).forEach(x => {
        const active = x.dataset.cat === refCat;
        x.classList.toggle('active', active);
        x.setAttribute('aria-pressed', String(active));
      });
      renderRef();
    });
  }

  function renderRef() {
    const qEl = $('#q');
    const list = $('#refList');
    if (!list) return;
    const q = (qEl ? qEl.value : '').trim().toLowerCase();
    const r = REF.filter(x => (refCat === 'All' || x[0] === refCat) && x.join(' ').toLowerCase().includes(q));
    const cnt = $('#cnt');
    if (cnt) cnt.textContent = `${r.length} of ${REF.length} entries`;
    list.innerHTML = r.length
      ? r
          .map(
            x =>
              `<article class="card rf"><h2><span>${esc(x[1])}</span><span class="tag">${esc(x[0])}</span></h2><p>${esc(x[2])}</p><button type="button" class="btn ghost" data-t="${encodeURIComponent(x[1] + ': ' + x[2])}">Copy</button></article>`
          )
          .join('')
      : `<div class="empty"><strong>No match for "${esc(q)}"</strong><p>Try a protocol name, an OID, a block name, or switch category to All.</p></div>`;
  }

  on($('#q'), 'input', renderRef);
  on($('#refList'), 'click', e => {
    const b = e.target.closest('button[data-t]');
    if (b) copy(decodeURIComponent(b.dataset.t));
  });

  /* -------------------------------------------------------------------------
   * 10. Glossary Popover (Hover-Safe + Responsive Bounds + Keyboard Accessible)
   * ---------------------------------------------------------------------- */
  const GL = {
    s7410h: ['S7-410-H', 'Siemens high-availability controller. Two identical CPUs run the same program in step. If one fails, the other carries on with no process upset.', 'A tank farm cannot stop pumping or lose its overfill logic because one CPU failed.'],
    apl: ['PCS 7 APL', 'Advanced Process Library. Ready-made, tested blocks and faceplates for pumps, valves, analog values and controllers.', 'Every operator gets the same look and behaviour for every tank, and faults are faster to find.'],
    mrp: ['MRP fiber ring', 'Media Redundancy Protocol. Switches form a ring, and if one cable breaks the traffic goes the other way in about 200 ms or less.', 'Cables across tank dykes get damaged by vehicles and digging. A ring keeps the plant visible after a single break.'],
    sinema: ['SINEMA NMS', 'Siemens network management (SINEMA Server). It watches switches over SNMP and shows faults on a topology map.', 'It shows which cable or switch failed so a technician goes to the right dyke instead of searching.'],
    namur: ['NAMUR NE43', 'Standard for 4-20 mA signals. 3.8 to 20.5 mA is valid, and below 3.6 or above 21 mA means a device or wiring failure.', 'It lets the DCS tell a real low level from a broken wire, so a fault never looks like an empty tank.'],
    sil: ['SIL-2 overfill / LAHH', 'LAHH is Level Alarm High-High. SIL-2 overfill protection is an independent safety function with its own sensor, logic and valve and a defined risk reduction.', 'An overfill releases product at a busy port. The trip must work even when the normal control system is wrong or down.'],
    foiz: ['FOIZ', 'Fujairah Oil Industry Zone, the free zone for oil and petroleum industries at Fujairah.', 'Its requirements can affect design and approvals. Confirm with the zone and terminal owner which ones apply to your site.']
  };

  const pop = $('#pop');
  let popFor = null;
  let hideTimer = null;

  function hideTip() {
    clearTimeout(hideTimer);
    if (pop) pop.hidden = true;
    if (popFor) {
      popFor.setAttribute('aria-expanded', 'false');
      popFor = null;
    }
  }

  function scheduleHideTip() {
    clearTimeout(hideTimer);
    hideTimer = setTimeout(hideTip, 180);
  }

  function showTip(b) {
    if (!pop || !b) return;
    const g = GL[b.dataset.g];
    if (!g) return;
    clearTimeout(hideTimer);
    if (popFor && popFor !== b) popFor.setAttribute('aria-expanded', 'false');
    popFor = b;
    b.setAttribute('aria-expanded', 'true');
    pop.innerHTML = `<strong>${esc(g[0])}</strong><p>${esc(g[1])}</p><p><em>Why it matters on site:</em> ${esc(g[2])}</p>`;
    pop.hidden = false;

    const r = b.getBoundingClientRect();
    const pw = pop.offsetWidth || 280;
    const ph = pop.offsetHeight || 140;
    let top = r.bottom + 8;
    if (top + ph > window.innerHeight - 68) top = Math.max(8, r.top - ph - 8);
    const left = Math.max(8, Math.min(r.left, window.innerWidth - pw - 8));
    pop.style.top = top + 'px';
    pop.style.left = left + 'px';
  }

  on(document, 'click', e => {
    const b = e.target.closest('.tip');
    if (b) {
      e.preventDefault();
      e.stopPropagation();
      if (popFor === b && pop && !pop.hidden) hideTip();
      else showTip(b);
    } else if (!e.target.closest('#pop')) {
      hideTip();
    }
  });

  if (window.matchMedia && matchMedia('(hover: hover)').matches) {
    on(document, 'pointerover', e => {
      const b = e.target.closest('.tip');
      if (b && b !== popFor) showTip(b);
      else if (e.target.closest('#pop')) clearTimeout(hideTimer);
    });
    on(document, 'pointerout', e => {
      const leavingTip = e.target.closest('.tip');
      const leavingPop = e.target.closest('#pop');
      if (leavingTip || leavingPop) {
        const to = e.relatedTarget;
        if (!to || (!to.closest?.('.tip') && !to.closest?.('#pop'))) {
          scheduleHideTip();
        }
      }
    });
  }

  on(document, 'keydown', e => { if (e.key === 'Escape') hideTip(); });
  on(window, 'scroll', hideTip, { passive: true });
  on(window, 'resize', hideTip, { passive: true });

  const termsEl = $('#terms');
  if (termsEl) {
    termsEl.innerHTML = Object.keys(GL)
      .map(k => `<button type="button" class="chip tip" data-g="${k}" aria-expanded="false">${esc(GL[k][0])} <span class="q" aria-hidden="true">?</span></button>`)
      .join('');
  }

  /* -------------------------------------------------------------------------
   * 11. Learn Module (Lessons, Checklists, Mistakes, Quiz, Glossary)
   * ---------------------------------------------------------------------- */
  const LESSONS = [
    ['1. What a tank farm does', 'A tank farm stores crude or refined products in large tanks. Pumps and motor operated valves (MOVs) move product between tanks, pipelines and the jetty where ships load or unload. SCADA lets operators see every tank level and valve and start safe transfers from the control room.'],
    ['2. The signal journey', 'A radar gauge on the tank sends a 4-20 mA or digital signal to a Remote I/O panel. The panel passes it over the fiber ring to the S7-410-H controller, which runs the logic. The OS servers show it on screen and the Historian records it.'],
    ['3. Redundancy in plain English', 'Critical parts come in pairs: two CPUs, two OS servers, two fiber paths. If one fails the other keeps working so the plant never goes blind. Your job is to prove it by testing every failure, not by assuming it.'],
    ['4. Alarms versus trips', 'An alarm tells an operator to act. A trip is an automatic safety action, such as closing a valve on high-high level. Trips live in the safety system and must keep working even if the normal control system is wrong.'],
    ['5. Reading a loop folder', 'A loop folder holds the P&ID extract, data sheet, wiring diagram, calibration sheet and test results for one instrument. Check the tag, range and revision first, then inject signals and record each result.'],
    ['6. Your first week on site', 'Complete your induction and permits, learn the control room contacts, walk the dykes with the P&IDs and watch one transfer from start to finish. Ask questions early and write down every change you make.']
  ];

  const DAY = [
    'Bring ID and the PPE the terminal requires (hard hat, safety shoes, coveralls, glasses)',
    'Complete the site induction and get a permit to work for each task',
    'Do not take non-Ex equipment into a hazardous area without the right permit and gas test',
    'Find the muster point and the emergency stop locations',
    'Print the latest P&IDs, C&E and loop folder pages and confirm the revision',
    'Note the control room contact and who owns each system',
    'Take photos only where the terminal allows it',
    'Back up before changing anything and write down what you changed'
  ];

  const KIT = [
    'Laptop with PCS 7 and TIA licences and a current project backup',
    'USB and Ethernet adapters and spare patch cords',
    'Loop calibrator (mA source and measure)',
    'HART communicator or modem',
    'Multimeter with fused leads',
    'Ex-rated torch and tools where required',
    'OTDR with launch and receive cables',
    'Fiber cleaning kit and inspection scope',
    'Spare SFP modules',
    'Printed loop folders and test sheets',
    'Cable labels, markers and notebook',
    'Sun hat, water and sun protection'
  ];

  const MIST = [
    'Working from an old drawing revision',
    'Testing outdoors without a valid permit',
    'Changing live logic without a backup',
    'Routing both S7-410-H sync links through the same path',
    'Leaving simulation or forced values active after a test',
    'Trusting the nameplate range instead of the configured range',
    'Skipping connector cleaning before an OTDR test',
    'Ignoring the failure state of a loop (below 3.6 mA or above 21 mA)'
  ];

  const QZ = [
    ['How fast should an MRP ring recover after one fiber break?', ['5 seconds', '200 ms or less', '30 seconds'], 1, 'MRP is designed to recover in 200 ms or less, which is why every segment is tested in FAT.'],
    ['A transmitter shows 3.2 mA. What does NAMUR NE43 say?', ['The tank is empty', 'A failure: check wiring and the device', 'A normal low reading'], 1, 'Below 3.6 mA is a failure signal, not a real zero level.'],
    ['Why route the two S7-410-H sync links separately?', ['It is cheaper', 'One damage event must not break both links', 'It makes the CPUs faster'], 1, 'Separate routes stop a single cut from taking out redundancy.'],
    ['What does LAHH mean?', ['Level alarm high-high', 'Line alarm hot-high', 'Level amplifier high-hold'], 0, 'LAHH is the level alarm high-high, the last warning before overfill.'],
    ['What must you have before outdoor loop checks?', ['A valid permit to work', 'A day-old verbal OK', 'Nothing if the loop is small'], 0, 'No permit means no work, even for a quick check.'],
    ['Which signal is best for the overfill trip?', ['The radar gauge used for inventory', 'An independent high-high level device', 'Pump run feedback'], 1, 'The overfill function needs its own sensor so one failure cannot blind both gauging and protection.']
  ];

  const GLOSS = [
    ['ATG', 'Automatic tank gauge. Measures level, often with temperature and water bottom.'],
    ['AS / PLC', 'Automation system. The controller that runs the logic, here the S7-410-H.'],
    ['OS', 'Operator station software. Servers and clients that show the plant to operators.'],
    ['ES', 'Engineering station. The PC where the project is built and changed.'],
    ['SCADA', 'Supervisory control and data acquisition. Monitoring and control across the site.'],
    ['DCS', 'Distributed control system. PCS 7 is used as one.'],
    ['HMI', 'Human machine interface. The screens operators use.'],
    ['I/O', 'Inputs and outputs. The signals between field devices and the controller.'],
    ['MOV', 'Motor operated valve.'],
    ['ESD', 'Emergency shutdown.'],
    ['SIS', 'Safety instrumented system. Separate protection logic that trips the plant safely.'],
    ['SIL', 'Safety integrity level. A measure of how reliable a safety function must be.'],
    ['LAHH', 'Level alarm high-high.'],
    ['HART', 'Digital signal carried on a 4-20 mA loop for configuration and diagnostics.'],
    ['MRP', 'Media redundancy protocol for fiber rings.'],
    ['OTDR', 'Optical time domain reflectometer. Tests fiber loss and finds faults.'],
    ['Ullage', 'Empty space left in a tank below the product.'],
    ['Strapping table', 'Calibration table that converts tank level to volume.'],
    ['Custody transfer', 'Measuring product that changes ownership, so accuracy has financial value.'],
    ['SNMP', 'Protocol used to monitor network switches.'],
    ['API MPMS', 'American Petroleum Institute manual of petroleum measurement standards.'],
    ['ISA-18.2', 'Standard for alarm management.'],
    ['Ex ia / Ex d', 'Explosion protection types: intrinsically safe, and flameproof enclosure.'],
    ['Loop check', 'Test that proves one instrument works from field to screen.'],
    ['Punch list', 'List of open items to close before handover.'],
    ['FAT / SAT', 'Factory and site acceptance tests.'],
    ['iFAT', 'Integrated FAT. All systems tested together before shipping.'],
    ['PTW', 'Permit to work. Written permission for a task on site.'],
    ['Cause and effect', 'Matrix showing which input triggers which output.'],
    ['BPCS', 'Basic process control system. The normal control layer, separate from the SIS.']
  ];

  function bindChecklist(id, items, key) {
    const el = $(id);
    if (!el) return;
    const saved = store.get(key, {});
    el.innerHTML = items
      .map((t, i) => `<li><label><input type="checkbox" data-i="${i}" ${saved[i] ? 'checked' : ''}><span>${esc(t)}</span></label></li>`)
      .join('');
    el.onchange = e => {
      const idx = e.target.dataset.i;
      if (idx == null) return;
      const s2 = store.get(key, {});
      if (e.target.checked) s2[idx] = 1;
      else delete s2[idx];
      store.set(key, s2);
      toast('Saved');
    };
  }

  function renderLearnLists() {
    bindChecklist('#dayCl', DAY, 'day2');
    bindChecklist('#kitCl', KIT, 'kit2');
  }

  let qi = 0;
  let qs = 0;
  function renderQuiz() {
    const el = $('#quiz');
    if (!el) return;
    if (qi >= QZ.length) {
      const pct = Math.round((qs / QZ.length) * 100);
      el.innerHTML = `
        <div class="qz-done">
          <span class="badge ${qs >= 5 ? 'ok' : 'bad'}">${pct}%</span>
          <h2>Score: ${qs} / ${QZ.length}</h2>
          <p>${qs >= 5 ? 'Solid site readiness.' : 'Review the lessons and try again.'}</p>
          <button type="button" class="btn" id="qRe">Try again</button>
        </div>`;
      on($('#qRe'), 'click', () => {
        qi = 0;
        qs = 0;
        renderQuiz();
      });
      return;
    }

    const [q, opts, correctIdx, explain] = QZ[qi];
    const prog = Math.round((qi / QZ.length) * 100);
    el.innerHTML = `
      <div class="bar qz-bar" role="progressbar" aria-valuenow="${prog}" aria-valuemin="0" aria-valuemax="100"><i style="width:${prog}%"></i></div>
      <p class="note">Question ${qi + 1} of ${QZ.length}</p>
      <h2>${esc(q)}</h2>
      <div class="opts">${opts.map((x, i) => `<button type="button" class="btn ghost opt" data-i="${i}">${esc(x)}</button>`).join('')}</div>
      <p id="qfb" aria-live="polite"></p>`;

    $$('.opt', el).forEach(b => {
      b.onclick = () => {
        const picked = Number(b.dataset.i);
        const ok = picked === correctIdx;
        if (ok) qs++;
        $$('.opt', el).forEach((x, i) => {
          x.disabled = true;
          if (i === correctIdx) x.classList.add('good');
          else if (i === picked && !ok) x.classList.add('wrong');
        });
        const fb = $('#qfb');
        if (fb) {
          fb.innerHTML =
            `<strong>${ok ? '\u2714 Correct.' : '\u26A0 Not quite.'}</strong> ${esc(explain)}` +
            `<br><button type="button" class="btn" id="qNx">${qi + 1 >= QZ.length ? 'See score' : 'Next question'}</button>`;
          on($('#qNx'), 'click', () => {
            qi++;
            renderQuiz();
          });
          $('#qNx')?.focus();
        }
      };
    });
  }

  function renderGloss() {
    const gq = $('#gq');
    const el = $('#gloss');
    if (!el) return;
    const q = (gq ? gq.value : '').trim().toLowerCase();
    const r = GLOSS.filter(x => (x[0] + ' ' + x[1]).toLowerCase().includes(q));
    el.innerHTML = r.length
      ? r.map(x => `<article class="card"><h2>${esc(x[0])}</h2><p>${esc(x[1])}</p></article>`).join('')
      : '<div class="empty"><strong>No match</strong><p>Try another SCADA or tank farm term.</p></div>';
  }
  on($('#gq'), 'input', renderGloss);

  function renderLearn() {
    const lEl = $('#lessons');
    if (lEl) {
      lEl.innerHTML = LESSONS.map(l => `<details class="ls"><summary>${esc(l[0])}</summary><p>${esc(l[1])}</p></details>`).join('');
    }
    renderLearnLists();
    const mEl = $('#mist');
    if (mEl) mEl.innerHTML = MIST.map(m => `<li>${esc(m)}</li>`).join('');
    renderQuiz();
    renderGloss();
  }

  /* -------------------------------------------------------------------------
   * 12. Onboarding, Text Size, Share, Install Prompt & Service Worker Lifecycle
   * ---------------------------------------------------------------------- */
  const welcome = $('#welcome');
  function closeWelcome() {
    if (welcome) welcome.hidden = true;
    store.set('seen', 1);
  }
  if (welcome && !store.get('seen', 0)) welcome.hidden = false;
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

  const TXS = ['100%', '112.5%', '125%'];
  const TX_LABELS = ['normal', 'large', 'extra large'];
  function applyText() {
    const idx = Math.max(0, Math.min(2, Number(store.get('txt', 0)) || 0));
    document.documentElement.style.fontSize = TXS[idx];
    const btn = $('#txtBtn');
    if (btn) btn.textContent = 'Text size: ' + TX_LABELS[idx];
  }
  on($('#txtBtn'), 'click', () => {
    const next = ((Number(store.get('txt', 0)) || 0) + 1) % 3;
    store.set('txt', next);
    applyText();
    toast('Text size: ' + TX_LABELS[next]);
  });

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
      try {
        await deferredPrompt.userChoice;
      } catch {
        /* ignore */
      }
      deferredPrompt = null;
    } else {
      showD('#instDlg');
    }
  });
  on($('#instClose'), 'click', () => closeD('#instDlg'));
  on($('#instCloseX'), 'click', () => closeD('#instDlg'));

  if (
    navigator.standalone ||
    (window.matchMedia && matchMedia('(display-mode: standalone)').matches)
  ) {
    const btn = $('#installBtn');
    if (btn) btn.hidden = true;
  }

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

  /* -------------------------------------------------------------------------
   * 13. Initial Render
   * ---------------------------------------------------------------------- */
  applyTheme();
  applyText();
  initRefFilters();
  renderPh();
  drawArch();
  renderRef();
  renderLearn();
  setOnline();
  route();
})();
