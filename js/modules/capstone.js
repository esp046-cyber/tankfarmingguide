import { $, $$, on, esc, copy, toast } from '../core/dom.js';
import { store, KEYS, emitUpdate } from '../core/storage.js';
import { CAPSTONE_DOMAINS, CAPSTONE_BANK } from '../data/capstone.js';
import { openLearningLevel } from './learn.js';

let savedBest = store.get(KEYS.capstone, { bestPct: 0, bestScore: 0, total: 25, attempts: 0, lastDate: '' });
let session = null;

export function getCapstoneStats() {
  return { ...savedBest };
}

export function resetCapstoneState() {
  savedBest = { bestPct: 0, bestScore: 0, total: 25, attempts: 0, lastDate: '' };
  session = null;
  renderCapstone();
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function startExam(count) {
  const pool = count >= CAPSTONE_BANK.length ? shuffle(CAPSTONE_BANK) : shuffle(CAPSTONE_BANK).slice(0, count);
  session = {
    questions: pool,
    idx: 0,
    answers: [],
    answered: false
  };
  renderCapstone();
}

export function renderCapstone() {
  const root = $('#capstoneBox');
  if (!root) return;

  if (!session) {
    const badgeCls = savedBest.bestPct >= 80 ? 'ok' : savedBest.attempts > 0 ? 'bad' : '';
    const badgeTxt = savedBest.attempts > 0 ? `Best: ${savedBest.bestPct}% (${savedBest.bestScore}/${savedBest.total})` : 'Not attempted yet';

    root.innerHTML = `
      <div class="card-head">
        <div>
          <span class="eyebrow">Competency Assessment · 5 Engineering Domains</span>
          <h2>Field Readiness Capstone Exam (25 Questions)</h2>
        </div>
        <span class="badge ${badgeCls}">${esc(badgeTxt)}</span>
      </div>
      <p class="meta">Randomized scenario exam covering Tank Custody, Instrumentation/NAMUR NE43, PCS 7/S7-410-H, MRP/OT Security, and SIL-2 Safety &amp; Commissioning. Score &ge; 80% to earn the Site-Ready Competency Badge.</p>
      <div class="row">
        <button type="button" class="btn" id="capStart25">Start Full 25-Question Exam</button>
        <button type="button" class="btn ghost" id="capStart10">Quick 10-Question Drill</button>
      </div>`;

    on($('#capStart25', root), 'click', () => startExam(25));
    on($('#capStart10', root), 'click', () => startExam(10));
    return;
  }

  /* Finished view */
  if (session.idx >= session.questions.length) {
    const total = session.questions.length;
    const score = session.answers.filter(x => x.ok).length;
    const pct = Math.round((score / total) * 100);
    const passed = pct >= 80;

    // Breakdown by domain
    const breakdown = CAPSTONE_DOMAINS.map(dom => {
      const items = session.answers.filter(a => a.d === dom.id);
      const okCnt = items.filter(a => a.ok).length;
      return { ...dom, total: items.length, ok: okCnt, pct: items.length ? Math.round((okCnt / items.length) * 100) : null };
    }).filter(x => x.total > 0);

    const summaryTxt =
      `Fujairah Tank Farm SCADA Guide 2026 — Capstone Assessment Report\n` +
      `Date: ${new Date().toLocaleString()}\n` +
      `Score: ${score} / ${total} (${pct}%) — ${passed ? 'SITE-READY PASS' : 'REVIEW RECOMMENDED'}\n` +
      `Domain Breakdown:\n` +
      breakdown.map(b => `- ${b.name}: ${b.ok}/${b.total} (${b.pct}%)`).join('\n');

    root.innerHTML = `
      <div class="card-head">
        <div>
          <span class="eyebrow">Assessment Complete</span>
          <h2>Score: ${score} / ${total} (${pct}%)</h2>
        </div>
        <span class="badge ${passed ? 'ok' : 'bad'}">${passed ? '\u2714 SITE-READY COMPETENCY' : 'REVIEW WEAK AREAS'}</span>
      </div>
      <p class="meta">${passed ? 'Strong engineering mastery across PCS 7, instrumentation, networking, and safety fundamentals.' : 'Review any domain below 80% using the direct study links below and retake.'}</p>

      <div class="grid cap-dom-grid">
        ${breakdown.map(b => `
          <div class="sub-panel">
            <div class="card-head">
              <strong>${esc(b.name)}</strong>
              <span class="badge ${b.pct >= 80 ? 'ok' : 'bad'}">${b.ok}/${b.total} (${b.pct}%)</span>
            </div>
            <div class="bar"><i style="width:${b.pct}%"></i></div>
            ${b.pct < 80 ? `<button type="button" class="btn ghost" data-review-lvl="${b.level}">Review Level ${b.level} &rarr;</button>` : '<span class="meta">\u2714 Domain passed</span>'}
          </div>`).join('')}
      </div>

      <div class="row">
        <button type="button" class="btn" id="capRetry">Retake Full Exam</button>
        <button type="button" class="btn ghost" id="capCopy">Copy Competency Summary</button>
        <button type="button" class="btn ghost" id="capHome">Back to Intro</button>
      </div>`;

    on($('#capRetry', root), 'click', () => startExam(total));
    on($('#capCopy', root), 'click', () => copy(summaryTxt));
    on($('#capHome', root), 'click', () => { session = null; renderCapstone(); });
    $$('button[data-review-lvl]', root).forEach(b => {
      on(b, 'click', () => openLearningLevel(Number(b.dataset.reviewLvl)));
    });
    return;
  }

  /* Active Question view */
  const qObj = session.questions[session.idx];
  const dom = CAPSTONE_DOMAINS.find(x => x.id === qObj.d) || { name: 'SCADA' };
  const prog = Math.round((session.idx / session.questions.length) * 100);

  root.innerHTML = `
    <div class="card-head">
      <span class="eyebrow">Question ${session.idx + 1} of ${session.questions.length} · ${esc(dom.name)}</span>
      <button type="button" class="btn ghost" id="capQuit">Exit Exam</button>
    </div>
    <div class="bar" role="progressbar" aria-label="Capstone exam progress" aria-valuenow="${prog}" aria-valuemin="0" aria-valuemax="100"><i style="width:${prog}%"></i></div>
    <h3>${esc(qObj.q)}</h3>
    <div class="opts">
      ${qObj.opts.map((opt, idx) => `<button type="button" class="btn ghost opt" data-ci="${idx}">${esc(opt)}</button>`).join('')}
    </div>
    <div id="capFb" aria-live="polite"></div>`;

  on($('#capQuit', root), 'click', () => { session = null; renderCapstone(); });

  $$('button[data-ci]', root).forEach(btn => {
    on(btn, 'click', () => {
      if (session.answered) return;
      session.answered = true;
      const picked = Number(btn.dataset.ci);
      const ok = picked === qObj.a;
      session.answers.push({ d: qObj.d, ok });

      $$('button[data-ci]', root).forEach((b, i) => {
        b.disabled = true;
        if (i === qObj.a) b.classList.add('good');
        else if (i === picked && !ok) b.classList.add('wrong');
      });

      const isLast = session.idx + 1 >= session.questions.length;
      if (isLast) {
        const score = session.answers.filter(x => x.ok).length;
        const pct = Math.round((score / session.questions.length) * 100);
        savedBest.attempts = (savedBest.attempts || 0) + 1;
        savedBest.lastDate = new Date().toLocaleDateString();
        if (pct >= savedBest.bestPct) {
          savedBest.bestPct = pct;
          savedBest.bestScore = score;
          savedBest.total = session.questions.length;
        }
        store.set(KEYS.capstone, savedBest);
        emitUpdate('capstone');
        if (pct >= 80) toast('Site-Ready Competency Badge unlocked!');
      }

      const fb = $('#capFb', root);
      if (fb) {
        fb.innerHTML = `
          <p class="lvl-fb"><strong>${ok ? '\u2714 Correct.' : '\u26A0 Not quite.'}</strong> ${esc(qObj.exp)}</p>
          <button type="button" class="btn" id="capNext">${isLast ? 'View Competency Report' : 'Next Question'}</button>`;
        on($('#capNext', root), 'click', () => {
          session.idx++;
          session.answered = false;
          renderCapstone();
        });
        $('#capNext', root)?.focus();
      }
    });
  });
}

export function initCapstone() {
  renderCapstone();
}
