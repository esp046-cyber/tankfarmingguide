import { $, $$, on, esc, copy } from '../core/dom.js';
import { REF } from '../data/reference.js';

let refCat = 'All';

export function renderRef() {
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

export function filterRefByQuery(query) {
  refCat = 'All';
  $$('#refCats button[data-cat]').forEach(x => {
    const active = x.dataset.cat === 'All';
    x.classList.toggle('active', active);
    x.setAttribute('aria-pressed', String(active));
  });
  const qEl = $('#q');
  if (qEl) qEl.value = query;
  renderRef();
}

export function initReference() {
  const list = $('#refList');
  if (list && !$('#refCats')) {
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

  on($('#q'), 'input', renderRef);
  on($('#refList'), 'click', e => {
    const b = e.target.closest('button[data-t]');
    if (b) copy(decodeURIComponent(b.dataset.t));
  });

  renderRef();
}
