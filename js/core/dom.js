export const $ = (s, r = document) => (r ? r.querySelector(s) : null);
export const $$ = (s, r = document) => (r ? [...r.querySelectorAll(s)] : []);
export const on = (el, ev, fn, opts) => { if (el) el.addEventListener(ev, fn, opts); };

export const esc = s =>
  String(s).replace(/[&<>"']/g, m => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[m]));

export const fmt = (n, d = 2) =>
  Number.isFinite(n)
    ? n.toLocaleString('en-US', { maximumFractionDigits: d })
    : '—';

export const debounce = (fn, ms = 300) => {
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

export const reducedMotion = () =>
  Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

let toastTimer = null;
export function toast(msg, opts = {}) {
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

export function copy(txt) {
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

export function showD(sel) {
  const d = typeof sel === 'string' ? $(sel) : sel;
  if (!d) return;
  if (typeof d.showModal === 'function') {
    if (!d.open) d.showModal();
  } else {
    d.setAttribute('open', '');
  }
}

export function closeD(sel) {
  const d = typeof sel === 'string' ? $(sel) : sel;
  if (!d) return;
  if (typeof d.close === 'function') {
    if (d.open) d.close();
  } else {
    d.removeAttribute('open');
  }
}

export function initDialogs() {
  $$('dialog').forEach(d => {
    on(d, 'click', e => {
      if (e.target === d) closeD(d);
    });
  });
}

export function pulseFocus(el) {
  if (!el) return;
  el.scrollIntoView({ behavior: reducedMotion() ? 'instant' : 'smooth', block: 'center' });
  el.classList.add('pulse-focus');
  setTimeout(() => el.classList.remove('pulse-focus'), 1600);
}
