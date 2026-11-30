import { $, on, esc, showD, closeD, pulseFocus } from '../core/dom.js';
import { PH } from '../data/phases.js';
import { LESSONS, GLOSS } from '../data/learn.js';
import { PATHWAY, LOOP_STAGES, OT_ZONES } from '../data/curriculum.js';
import { TREES } from '../data/troubleshoot.js';
import { NODES, REF } from '../data/reference.js';
import { CALC_META, jumpToCalculator } from './calculators.js';
import { openPhaseTask } from './phases.js';
import { selectNode } from './architecture.js';
import { filterRefByQuery } from './reference.js';
import { renderGloss, openLearningLevel } from './learn.js';
import { selectTree } from './troubleshoot.js';
import { SIM_META, openSimulator } from './simulators.js';
import { openCommissioningTab } from './commissioning.js';

function buildIndex() {
  const idx = [];



  [
    { type: 'Commissioning', title: 'I/O Loop Check Tracker', sub: 'Log tag-level 0/50/100%, NAMUR NE43, and OS verification offline with CSV export.', tab: 'loops' },
    { type: 'Commissioning', title: 'FAT / SAT Punch List Manager (Cat A/B/C)', sub: 'Track safety blockers (Cat A), pre-handover (Cat B), and minor (Cat C) punch items.', tab: 'punch' },
    { type: 'Commissioning', title: 'Daily Site Progress Report Generator', sub: 'Auto-pull live loop & punch metrics into a printable witness sign-off report.', tab: 'daily' }
  ].forEach(c => {
    idx.push({
      type: c.type,
      title: c.title,
      sub: c.sub,
      hay: `${c.title} ${c.sub} commissioning report punch loop`.toLowerCase(),
      go: () => {
        location.hash = '#phases';
        openCommissioningTab(c.tab);
        requestAnimationFrame(() => setTimeout(() => pulseFocus($('#phaseSubTabs')), 120));
      }
    });
  });

  idx.push({
    type: 'Assessment',
    title: 'Field Readiness Capstone Exam (25 Questions)',
    sub: '5-domain randomized SCADA competency exam with weak-area study links.',
    hay: 'capstone exam quiz assessment competency certificate readiness 25 questions'.toLowerCase(),
    go: () => {
      location.hash = '#learn';
      requestAnimationFrame(() => setTimeout(() => pulseFocus($('#capstoneBox')), 120));
    }
  });

  SIM_META.forEach(s => {
    idx.push({
      type: `Simulator · ${s.group}`,
      title: s.label,
      sub: s.desc,
      hay: `${s.label} ${s.group} ${s.desc} simulator simulate`.toLowerCase(),
      go: () => {
        location.hash = '#architecture';
        openSimulator(s.id);
        requestAnimationFrame(() => setTimeout(() => pulseFocus($('#simTabs')), 120));
      }
    });
  });

  CALC_META.forEach(c => {
    idx.push({
      type: 'Calculator',
      title: c.name,
      sub: `${c.cat} — ${c.hint}`,
      hay: `${c.name} ${c.cat} ${c.hint} calculator`.toLowerCase(),
      go: () => jumpToCalculator(c.id)
    });
  });

  TREES.forEach(t => {
    idx.push({
      type: `Troubleshoot · ${t.category}`,
      title: t.title,
      sub: t.symptom,
      hay: `${t.title} ${t.category} ${t.symptom} decision tree fault troubleshoot`.toLowerCase(),
      go: () => {
        location.hash = '#reference';
        selectTree(t.id);
        requestAnimationFrame(() => setTimeout(() => pulseFocus($('#treeStage')), 120));
      }
    });
  });

  PATHWAY.forEach(l => {
    idx.push({
      type: `Learn · Level ${l.lvl}`,
      title: l.title,
      sub: l.summary,
      hay: `level ${l.lvl} ${l.title} ${l.tag} ${l.summary} ${l.points.join(' ')}`.toLowerCase(),
      go: () => openLearningLevel(l.lvl)
    });
  });

  LOOP_STAGES.forEach(st => {
    idx.push({
      type: 'Loop Diagram',
      title: st.title,
      sub: `${st.sub} — ${st.signal}`,
      hay: `${st.title} ${st.sub} ${st.signal} ${st.verify} ${st.faults} loop diagram`.toLowerCase(),
      go: () => {
        location.hash = '#learn';
        requestAnimationFrame(() => {
          setTimeout(() => {
            const g = $(`#loopSvg [data-loop="${st.id}"]`);
            if (g) g.dispatchEvent(new MouseEvent('click', { bubbles: true }));
            pulseFocus($('#loopInfo'));
          }, 120);
        });
      }
    });
  });

  OT_ZONES.forEach(z => {
    idx.push({
      type: 'OT Security',
      title: `${z.zone}: ${z.name}`,
      sub: z.protocols,
      hay: `${z.zone} ${z.name} ${z.protocols} ${z.hardening} ${z.diag} iec 62443 purdue`.toLowerCase(),
      go: () => {
        location.hash = '#learn';
        requestAnimationFrame(() => {
          setTimeout(() => {
            const g = $(`#otSvg [data-zone="${z.id}"]`);
            if (g) g.dispatchEvent(new MouseEvent('click', { bubbles: true }));
            pulseFocus($('#otInfo'));
          }, 120);
        });
      }
    });
  });

  PH.forEach((p, pi) => {
    p[2].forEach((raw, ti) => {
      const [action, deliv, tip, acc] = raw.split('|');
      idx.push({
        type: `Phase ${pi + 1}`,
        title: action,
        sub: deliv,
        hay: `${p[0]} ${p[1]} ${action} ${deliv} ${tip} ${acc}`.toLowerCase(),
        go: () => {
          location.hash = '#phases';
          openPhaseTask(pi, ti);
        }
      });
    });
  });

  NODES.forEach(n => {
    idx.push({
      type: 'Network Node',
      title: n.n,
      sub: `${n.s} — ${n.p}`,
      hay: `${n.n} ${n.s} ${n.sp} ${n.f} ${n.p}`.toLowerCase(),
      go: () => {
        location.hash = '#architecture';
        selectNode(n.id, false);
        requestAnimationFrame(() => setTimeout(() => pulseFocus($('#nodeInfo')), 120));
      }
    });
  });

  REF.forEach(([cat, title, body]) => {
    idx.push({
      type: `Lookup · ${cat}`,
      title,
      sub: body.slice(0, 110) + (body.length > 110 ? '\u2026' : ''),
      hay: `${cat} ${title} ${body}`.toLowerCase(),
      go: () => {
        location.hash = '#reference';
        filterRefByQuery(title);
      }
    });
  });

  LESSONS.forEach(([title, body], li) => {
    idx.push({
      type: 'Quick Lesson',
      title,
      sub: body.slice(0, 110) + '\u2026',
      hay: `${title} ${body}`.toLowerCase(),
      go: () => {
        location.hash = '#learn';
        requestAnimationFrame(() => {
          setTimeout(() => {
            const det = $(`#lessons details[data-lesson="${li}"]`);
            if (det) { det.open = true; pulseFocus(det); }
          }, 120);
        });
      }
    });
  });

  GLOSS.forEach(([term, def]) => {
    idx.push({
      type: 'Glossary',
      title: term,
      sub: def,
      hay: `${term} ${def}`.toLowerCase(),
      go: () => {
        location.hash = '#learn';
        renderGloss(term);
        requestAnimationFrame(() => setTimeout(() => pulseFocus($('#gq')), 120));
      }
    });
  });

  return idx;
}

export function initGlobalSearch() {
  const dlg = $('#searchDlg');
  const inp = $('#gSearchInput');
  const resEl = $('#gSearchResults');
  const metaEl = $('#gSearchMeta');
  if (!dlg || !inp || !resEl) return;

  let index = null;
  let currentMatches = [];

  function openSearch() {
    if (!index) index = buildIndex();
    showD(dlg);
    inp.focus();
    inp.select();
    runSearch();
  }

  function runSearch() {
    if (!index) index = buildIndex();
    const q = inp.value.trim().toLowerCase();
    const terms = q.split(/\s+/).filter(Boolean);
    currentMatches = terms.length
      ? index.filter(item => terms.every(t => item.hay.includes(t))).slice(0, 18)
      : index.slice(0, 12);

    if (metaEl) {
      metaEl.textContent = q
        ? `${currentMatches.length} matching results (showing top 18)`
        : `Quick jump — ${index.length} indexed engineering items`;
    }

    resEl.innerHTML = currentMatches.length
      ? currentMatches
          .map(
            (m, i) => `
          <button type="button" class="sr-item" data-sr="${i}">
            <span class="sr-top"><strong>${esc(m.title)}</strong><span class="tag">${esc(m.type)}</span></span>
            <span class="sr-sub">${esc(m.sub)}</span>
          </button>`
          )
          .join('')
      : `<div class="empty"><strong>No results for "${esc(inp.value)}"</strong><p>Try NAMUR, strapping, reconcile, velocity, pump, API 2350, IEC 62443, or MOV.</p></div>`;
  }

  on($('#searchBtn'), 'click', openSearch);
  on($('#searchCloseX'), 'click', () => closeD(dlg));
  on(inp, 'input', runSearch);

  on(resEl, 'click', e => {
    const b = e.target.closest('button[data-sr]');
    if (!b) return;
    const item = currentMatches[Number(b.dataset.sr)];
    closeD(dlg);
    if (item && item.go) item.go();
  });

  on(document, 'keydown', e => {
    const tag = (e.target && e.target.tagName) || '';
    const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
    if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing)) {
      e.preventDefault();
      openSearch();
    }
  });
}
