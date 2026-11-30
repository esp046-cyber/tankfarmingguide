import { $, on, esc } from '../core/dom.js';
import { NODES } from '../data/reference.js';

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

export function drawArch() {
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
    <rect class="ring ring-b" x="48" y="138" width="644" height="120" rx="22"/>
    <rect class="ring ring-a${st.brk ? ' cut' : ''}" x="58" y="${ringTop}" width="624" height="${ringBot - ringTop}" rx="18"/>
    <text class="lbl" x="370" y="194" text-anchor="middle">Dual Industrial Fiber Ring A &amp; B (MRP &le; 200 ms)</text>
    <text class="lbl-sub" x="370" y="212" text-anchor="middle">${st.brk ? 'SEGMENT BREAK DETECTED — RING RECONFIGURED' : 'RING CLOSED — REDUNDANCY HEALTHY'}</text>
    <line class="lk sync${st.cpu ? ' cut' : ''}" x1="${48 + NODE_W}" y1="${312 + 20}" x2="214" y2="${312 + 20}"/>
    <line class="lk sync${st.cpu ? ' cut' : ''}" x1="${48 + NODE_W}" y1="${312 + 28}" x2="214" y2="${312 + 28}"/>
    <text class="lbl-mini" x="${(48 + NODE_W + 214) / 2}" y="${312 + 13}" text-anchor="middle">SYNC</text>
    <line class="lk sync${st.srv ? ' cut' : ''}" x1="${20 + NODE_W}" y1="${26 + 24}" x2="162" y2="${26 + 24}"/>
  `;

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
    h += `<g class="brk-mark" transform="translate(682,198)"><circle r="13"/><text x="0" y="5" text-anchor="middle">&#10005;</text></g>`;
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

export function selectNode(id, restoreFocus = false) {
  sel = id;
  drawArch();
  if (restoreFocus) {
    const el = $(`#arch .n[data-id="${id}"]`);
    if (el) el.focus();
  }
}

export function initArchitecture() {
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

  drawArch();
}
