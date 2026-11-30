import { $, $$, on, esc, debounce, toast, showD, closeD, pulseFocus } from '../core/dom.js';
import { store, KEYS, emitUpdate } from '../core/storage.js';
import { download, toCsv } from '../core/export.js';
import { PH, SN } from '../data/phases.js';
import { dec } from './tooltips.js';

let done = store.get(KEYS.done, {});
let notes = store.get(KEYS.notes, {});
const open = store.get(KEYS.open, { 0: true });

export const totalTasks = () => PH.reduce((a, p) => a + p[2].length, 0);

export function getPhaseStats() {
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

export function updateProgress() {
  const s = getPhaseStats();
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
  emitUpdate('phases');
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

export function renderPh() {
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

export function openPhaseTask(phaseIdx, taskIdx) {
  open[phaseIdx] = true;
  store.set(KEYS.open, open);
  renderPh();
  requestAnimationFrame(() => {
    setTimeout(() => {
      const cb = taskIdx != null
        ? $(`[data-k="${phaseIdx}_${taskIdx}"]`)
        : $(`.ph[data-i="${phaseIdx}"] > button`);
      if (cb) {
        pulseFocus(cb.closest('li') || cb.closest('.ph'));
        cb.focus({ preventScroll: true });
      }
    }, 100);
  });
}

export function loadPhSample() {
  [0, 1, 2, 3].forEach(j => {
    done['0_' + j] = true;
    notes['0_' + j] = SN[j];
  });
  open[0] = true;
  store.set(KEYS.done, done);
  store.set(KEYS.notes, notes);
  store.set(KEYS.open, open);
  renderPh();
  toast('Sample loaded: Phase 1 complete with notes');
}

export function resetPhasesState() {
  done = {};
  notes = {};
  Object.keys(open).forEach(k => delete open[k]);
  open[0] = true;
  renderPh();
}

export function initPhases({ onClearAll }) {
  function persistNote(k, val, silent = false) {
    if (val.trim()) notes[k] = val;
    else delete notes[k];
    store.set(KEYS.notes, notes);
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
      store.set(KEYS.open, open);
      b.parentElement.dataset.open = String(!!open[i]);
      b.setAttribute('aria-expanded', String(!!open[i]));
    }
  });

  on($('#phList'), 'input', e => {
    const t = e.target;
    if (t.dataset && t.dataset.n) debouncedSaveNote(t.dataset.n, t.value);
  });

  on($('#phList'), 'change', e => {
    const t = e.target;
    if (t.dataset && t.dataset.k) {
      if (t.checked) done[t.dataset.k] = true;
      else delete done[t.dataset.k];
      store.set(KEYS.done, done);
      const li = t.closest('li');
      if (li) li.classList.toggle('is-done', t.checked);
      updateProgress();
      updatePhaseBadge(Number(t.dataset.k.split('_')[0]));
      toast('Saved');
    } else if (t.dataset && t.dataset.n) {
      persistNote(t.dataset.n, t.value, false);
    }
  });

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
    store.set(KEYS.notes, notes);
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
      JSON.stringify({ exported: new Date().toISOString(), progress: getPhaseStats().p, tasks: rows() }, null, 2),
      'application/json'
    )
  );

  on($('#expCsv'), 'click', () => {
    const r = rows();
    download(
      'fujairah-phases.csv',
      toCsv(
        ['Phase', 'Action', 'Deliverable', 'Site tip', 'Acceptance', 'Done', 'Note'],
        r.map(x => [x.phase, x.action, x.deliverable, x.site_tip, x.acceptance, x.done ? 'Yes' : 'No', x.note])
      ),
      'text/csv'
    );
  });

  on($('#phSample'), 'click', loadPhSample);
  on($('#printBtn'), 'click', () => window.print());
  on($('#clrBtn'), 'click', () => showD('#clrDlg'));
  on($('#clrNo'), 'click', () => closeD('#clrDlg'));
  on($('#clrCloseX'), 'click', () => closeD('#clrDlg'));

  on($('#clrPh'), 'click', () => {
    done = {};
    notes = {};
    store.set(KEYS.done, done);
    store.set(KEYS.notes, notes);
    renderPh();
    closeD('#clrDlg');
    toast('Checklist and notes cleared');
  });

  on($('#clrAll'), 'click', () => {
    closeD('#clrDlg');
    if (typeof onClearAll === 'function') onClearAll();
  });

  on($('#stepper'), 'click', e => {
    const s = e.target.closest('.seg');
    if (s) {
      open[s.dataset.i] = true;
      store.set(KEYS.open, open);
      renderPh();
    }
  });

  on($('#nextGo'), 'click', () => {
    const n = nextTask();
    if (!n) return;
    location.hash = '#phases';
    openPhaseTask(n[0], n[1]);
  });

  renderPh();
}
