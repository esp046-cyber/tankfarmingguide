import { $, on, esc } from '../core/dom.js';
import { TIPS, GL } from '../data/phases.js';

const TIP_MAP = new Map(TIPS.map(([term, g, l]) => [term, { g, l }]));
const TIP_REGEX = new RegExp(
  '(' +
    TIPS.map(([t]) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
      .sort((a, b) => b.length - a.length)
      .join('|') +
    ')',
  'g'
);

export function dec(str) {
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

export function initTooltips() {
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
}
