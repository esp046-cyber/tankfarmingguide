import { $, $$, on, esc, toast, pulseFocus } from '../core/dom.js';
import { store, KEYS, emitUpdate } from '../core/storage.js';
import { LESSONS, DAY, KIT, MIST, QZ, GLOSS } from '../data/learn.js';
import { PATHWAY, LOOP_STAGES, DATASHEETS, OT_ZONES } from '../data/curriculum.js';
import { jumpToCalculator } from './calculators.js';

let lvlDone = store.get(KEYS.learnLvl, {});
let activeLoopId = LOOP_STAGES[0].id;
let activeSheetId = DATASHEETS[0].id;
let activeZoneId = OT_ZONES[0].id;

export function getLearnStats() {
  const n = PATHWAY.length;
  const d = PATHWAY.filter(l => !!lvlDone[l.lvl]).length;
  return { n, d, p: n ? Math.round((d / n) * 100) : 0 };
}

function updateLearnProgress() {
  const s = getLearnStats();
  [['#learnBar', '#learnTxt'], ['#ovLearnBar', '#ovLearnTxt']].forEach(([b, t]) => {
    const bar = $(b);
    const fill = bar ? $('i', bar) : null;
    const txt = $(t);
    if (fill) fill.style.width = s.p + '%';
    if (bar) bar.setAttribute('aria-valuenow', String(s.p));
    if (txt) txt.textContent = `Level ${s.d} of ${s.n} complete (${s.p}%)`;
  });
  emitUpdate('learn');
}

export function renderPathway() {
  const el = $('#pathwayList');
  if (!el) return;
  el.innerHTML = PATHWAY.map(item => {
    const done = !!lvlDone[item.lvl];
    return `
      <details class="card lvl-card${done ? ' is-done' : ''}" data-lvl="${item.lvl}">
        <summary>
          <span class="lvl-sum-left">
            <span class="lvl-num">L${item.lvl}</span>
            <span>
              <strong>${esc(item.title)}</strong>
              <span class="meta">${esc(item.tag)} · ${esc(item.est)}</span>
            </span>
          </span>
          <span class="badge${done ? ' ok' : ''}">${done ? '\u2714 Mastered' : 'In progress'}</span>
        </summary>
        <div class="lvl-body">
          <p class="lead-sm">${esc(item.summary)}</p>
          <ul class="plain">${item.points.map(pt => `<li>${esc(pt)}</li>`).join('')}</ul>
          <div class="lvl-check" data-check-lvl="${item.lvl}">
            <p class="eyebrow">Quick Knowledge Check</p>
            <p><strong>${esc(item.check.q)}</strong></p>
            <div class="opts">${item.check.opts.map((o, idx) => `<button type="button" class="btn ghost opt" data-lv="${item.lvl}" data-oi="${idx}">${esc(o)}</button>`).join('')}</div>
            <p class="meta lvl-fb" id="lfb_${item.lvl}" aria-live="polite"></p>
          </div>
          <div class="row">
            <button type="button" class="btn ${done ? 'ghost' : ''}" data-toggle-lvl="${item.lvl}">${done ? 'Mark incomplete' : '\u2714 Mark Level ' + item.lvl + ' complete'}</button>
            <button type="button" class="btn ghost" data-lvl-action="${item.lvl}">${esc(item.action.label)} &rarr;</button>
          </div>
        </div>
      </details>`;
  }).join('');
  updateLearnProgress();
}

export function openLearningLevel(lvlNum) {
  location.hash = '#learn';
  requestAnimationFrame(() => {
    setTimeout(() => {
      const det = $(`#pathwayList details[data-lvl="${lvlNum}"]`);
      if (det) {
        det.open = true;
        pulseFocus(det);
      }
    }, 120);
  });
}

function renderLoopDiagram() {
  const svg = $('#loopSvg');
  const info = $('#loopInfo');
  if (!svg || !info) return;

  let h = `<line class="lk" x1="60" y1="62" x2="730" y2="62"/>`;
  h += `<text class="lbl-sub" x="140" y="20" text-anchor="middle">HAZARDOUS AREA (ZONE 1)</text>`;
  h += `<rect x="8" y="26" width="262" height="82" rx="12" class="zone-haz"/>`;
  h += `<text class="lbl-sub" x="530" y="20" text-anchor="middle">SAFE AREA (MARSHALLING &amp; CONTROL ROOM)</text>`;
  h += `<rect x="274" y="26" width="516" height="82" rx="12" class="zone-safe"/>`;

  h += LOOP_STAGES.map(st => {
    const isSel = st.id === activeLoopId;
    return `
      <g class="n${isSel ? ' sel' : ''}" tabindex="0" role="button" data-loop="${st.id}" aria-pressed="${isSel}" aria-label="${esc(st.title)}">
        <rect x="${st.x}" y="38" width="114" height="54" rx="10"/>
        <text class="ntitle" x="${st.x + 57}" y="58" text-anchor="middle">${esc(st.title.replace(/^\d+\.\s*/, ''))}</text>
        <text class="st" x="${st.x + 57}" y="76" text-anchor="middle">${esc(st.sub.split('·')[0].trim())}</text>
      </g>`;
  }).join('');
  svg.innerHTML = h;

  const cur = LOOP_STAGES.find(s => s.id === activeLoopId) || LOOP_STAGES[0];
  info.innerHTML = `
    <div class="card-head">
      <h3>${esc(cur.title)}</h3>
      <span class="tag">${esc(cur.sub)}</span>
    </div>
    <dl class="td">
      <dt>Signal / Interface</dt><dd class="mono">${esc(cur.signal)}</dd>
      <dt>What to Verify During Loop Check</dt><dd>${esc(cur.verify)}</dd>
      <dt>Common Field Faults</dt><dd>${esc(cur.faults)}</dd>
    </dl>`;
}

function renderDatasheet() {
  const tabs = $('#dsTabs');
  const box = $('#dsBody');
  if (!tabs || !box) return;

  tabs.innerHTML = DATASHEETS.map(
    d => `<button type="button" class="chip${d.id === activeSheetId ? ' active' : ''}" data-ds="${d.id}" aria-pressed="${d.id === activeSheetId}">${esc(d.tag)} · ${esc(d.id === 'radar' ? 'BPCS Radar ATG' : 'SIL-2 Overfill Switch')}</button>`
  ).join('');

  const ds = DATASHEETS.find(d => d.id === activeSheetId) || DATASHEETS[0];
  box.innerHTML = `
    <div class="card-head">
      <h3>${esc(ds.title)}</h3>
      <span class="tag mono">${esc(ds.tag)}</span>
    </div>
    <div class="tw">
      <table>
        <thead><tr><th scope="col">Datasheet Field</th><th scope="col">Typical Fujairah Spec</th><th scope="col">SCADA / Commissioning Check</th></tr></thead>
        <tbody>${ds.rows.map(r => `<tr><td><strong>${esc(r[0])}</strong></td><td class="mono">${esc(r[1])}</td><td>${esc(r[2])}</td></tr>`).join('')}</tbody>
      </table>
    </div>`;
}

function renderOtZones() {
  const svg = $('#otSvg');
  const info = $('#otInfo');
  if (!svg || !info) return;

  let h = `
    <line class="lk sync" x1="240" y1="100" x2="240" y2="118"/>
    <line class="lk sync" x1="460" y1="64" x2="480" y2="64"/>
    <line class="lk" x1="370" y1="190" x2="370" y2="208"/>
  `;
  h += OT_ZONES.map(z => {
    const isSel = z.id === activeZoneId;
    return `
      <g class="n${isSel ? ' sel' : ''}" tabindex="0" role="button" data-zone="${z.id}" aria-pressed="${isSel}" aria-label="${esc(z.zone + ': ' + z.name)}">
        <rect x="${z.x}" y="${z.y}" width="${z.w}" height="${z.h}" rx="12"/>
        <text class="st" x="${z.x + 16}" y="${z.y + 24}">${esc(z.zone.toUpperCase())}</text>
        <text class="ntitle" x="${z.x + 16}" y="${z.y + 46}">${esc(z.name)}</text>
      </g>`;
  }).join('');
  svg.innerHTML = h;

  const cur = OT_ZONES.find(z => z.id === activeZoneId) || OT_ZONES[0];
  info.innerHTML = `
    <div class="card-head">
      <h3>${esc(cur.zone)}: ${esc(cur.name)}</h3>
      <span class="tag">IEC 62443</span>
    </div>
    <dl class="td">
      <dt>Protocols &amp; Traffic</dt><dd class="mono">${esc(cur.protocols)}</dd>
      <dt>OT Cybersecurity Hardening</dt><dd>${esc(cur.hardening)}</dd>
      <dt>First Diagnostic Checks</dt><dd>${esc(cur.diag)}</dd>
    </dl>`;
}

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

export function renderLearnLists() {
  bindChecklist('#dayCl', DAY, KEYS.day);
  bindChecklist('#kitCl', KIT, KEYS.kit);
}

export function resetLearnState() {
  lvlDone = {};
  renderPathway();
  renderLearnLists();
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
    <div class="bar qz-bar" role="progressbar" aria-label="Quiz progress" aria-valuenow="${prog}" aria-valuemin="0" aria-valuemax="100"><i style="width:${prog}%"></i></div>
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

export function renderGloss(overrideQuery) {
  const gq = $('#gq');
  const el = $('#gloss');
  if (!el) return;
  if (typeof overrideQuery === 'string' && gq) gq.value = overrideQuery;
  const q = (gq ? gq.value : '').trim().toLowerCase();
  const r = GLOSS.filter(x => (x[0] + ' ' + x[1]).toLowerCase().includes(q));
  el.innerHTML = r.length
    ? r.map(x => `<article class="card"><h2>${esc(x[0])}</h2><p>${esc(x[1])}</p></article>`).join('')
    : '<div class="empty"><strong>No match</strong><p>Try another SCADA or tank farm term.</p></div>';
}

export function initLearn() {
  /* 9-Level Pathway interactions */
  on($('#pathwayList'), 'click', e => {
    const optBtn = e.target.closest('button[data-lv]');
    if (optBtn) {
      const lvl = Number(optBtn.dataset.lv);
      const oi = Number(optBtn.dataset.oi);
      const item = PATHWAY.find(x => x.lvl === lvl);
      if (!item) return;
      const box = optBtn.closest('.lvl-check');
      const ok = oi === item.check.ans;
      $$('button[data-lv]', box).forEach((b, i) => {
        b.disabled = true;
        if (i === item.check.ans) b.classList.add('good');
        else if (i === oi && !ok) b.classList.add('wrong');
      });
      const fb = $(`#lfb_${lvl}`);
      if (fb) fb.textContent = (ok ? '\u2714 Correct: ' : '\u26A0 Review: ') + item.check.exp;
      if (ok && !lvlDone[lvl]) {
        lvlDone[lvl] = true;
        store.set(KEYS.learnLvl, lvlDone);
        updateLearnProgress();
        const det = optBtn.closest('details');
        if (det) {
          det.classList.add('is-done');
          const b = $('summary .badge', det);
          if (b) { b.className = 'badge ok'; b.textContent = '\u2714 Mastered'; }
          const tb = $(`button[data-toggle-lvl="${lvl}"]`, det);
          if (tb) { tb.className = 'btn ghost'; tb.textContent = 'Mark incomplete'; }
        }
        toast(`Level ${lvl} mastered!`);
      }
      return;
    }

    const tog = e.target.closest('button[data-toggle-lvl]');
    if (tog) {
      const lvl = Number(tog.dataset.toggleLvl);
      if (lvlDone[lvl]) delete lvlDone[lvl];
      else lvlDone[lvl] = true;
      store.set(KEYS.learnLvl, lvlDone);
      const wasOpen = tog.closest('details')?.open;
      renderPathway();
      if (wasOpen) {
        const det = $(`#pathwayList details[data-lvl="${lvl}"]`);
        if (det) det.open = true;
      }
      toast(lvlDone[lvl] ? `Level ${lvl} marked complete` : `Level ${lvl} reset`);
      return;
    }

    const act = e.target.closest('button[data-lvl-action]');
    if (act) {
      const item = PATHWAY.find(x => x.lvl === Number(act.dataset.lvlAction));
      if (!item) return;
      if (item.action.calc) jumpToCalculator(item.action.calc);
      else location.hash = item.action.route;
    }
  });

  /* Loop Diagram SVG interactions */
  on($('#loopSvg'), 'click', e => {
    const g = e.target.closest('[data-loop]');
    if (g) { activeLoopId = g.dataset.loop; renderLoopDiagram(); }
  });
  on($('#loopSvg'), 'keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') {
      const g = e.target.closest('[data-loop]');
      if (g) {
        e.preventDefault();
        activeLoopId = g.dataset.loop;
        renderLoopDiagram();
        $(`#loopSvg [data-loop="${activeLoopId}"]`)?.focus();
      }
    }
  });

  /* Datasheet Reader tabs */
  on($('#dsTabs'), 'click', e => {
    const b = e.target.closest('button[data-ds]');
    if (b) { activeSheetId = b.dataset.ds; renderDatasheet(); }
  });

  /* OT Security Zone SVG interactions */
  on($('#otSvg'), 'click', e => {
    const g = e.target.closest('[data-zone]');
    if (g) { activeZoneId = g.dataset.zone; renderOtZones(); }
  });
  on($('#otSvg'), 'keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') {
      const g = e.target.closest('[data-zone]');
      if (g) {
        e.preventDefault();
        activeZoneId = g.dataset.zone;
        renderOtZones();
        $(`#otSvg [data-zone="${activeZoneId}"]`)?.focus();
      }
    }
  });

  /* Legacy 6 Short Lessons + Checklists + Quiz + Glossary preserved */
  const lEl = $('#lessons');
  if (lEl) {
    lEl.innerHTML = LESSONS.map((l, i) => `<details class="ls" data-lesson="${i}"><summary>${esc(l[0])}</summary><p>${esc(l[1])}</p></details>`).join('');
  }
  renderPathway();
  renderLoopDiagram();
  renderDatasheet();
  renderOtZones();
  renderLearnLists();
  const mEl = $('#mist');
  if (mEl) mEl.innerHTML = MIST.map(m => `<li>${esc(m)}</li>`).join('');
  on($('#gq'), 'input', () => renderGloss());
  renderQuiz();
  renderGloss();
}
