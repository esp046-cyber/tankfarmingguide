import { $, on, esc, fmt } from '../core/dom.js';
import { registerSimPause, renderFourLayer, pushLog, renderLogList } from './helpers.js';

/* ---------------------------------------------------------------------------
 * SIMULATOR 8: Interactive PID Control Loop (PIDConL) & Tuning Sandbox
 * Discrete-time First-Order-Plus-Dead-Time (FOPDT) process model + Canvas trend
 * ------------------------------------------------------------------------ */
export function mountPidSim(root) {
  const st = {
    running: false,
    auto: true,
    sp: 60,
    pv: 40,
    mv: 40,
    kp: 1.2,
    ti: 8.0,
    td: 0.4,
    dist: 0,
    integ: 40,
    prevErr: 0,
    delayBuf: Array(6).fill(40),
    hist: [],
    timer: null
  };

  function seedHistory() {
    st.hist = [];
    for (let i = 0; i < 60; i++) st.hist.push({ sp: st.sp, pv: st.pv, mv: st.mv });
  }
  seedHistory();

  function pausePid() {
    if (st.timer) { clearInterval(st.timer); st.timer = null; }
    st.running = false;
  }

  registerSimPause('pid', () => {
    if (st.timer) { pausePid(); updateHeader(); }
  });

  function stepModel() {
    const dt = 0.25;
    if (st.auto) {
      const err = st.sp - st.pv;
      const pTerm = st.kp * err;
      const iStep = st.ti > 0.1 ? (st.kp / st.ti) * err * dt : 0;
      const dTerm = st.kp * st.td * ((err - st.prevErr) / dt);
      let out = pTerm + (st.integ + iStep) + dTerm;
      // Anti-windup clamping 0..100%
      if (out >= 0 && out <= 100) st.integ += iStep;
      st.mv = Math.max(0, Math.min(100, out));
      st.prevErr = err;
    } else {
      // Bumpless transfer tracking: integral tracks manual MV
      st.integ = st.mv;
      st.prevErr = st.sp - st.pv;
    }

    // FOPDT plant: K_plant = 1.0, tau = 4.0s, deadtime = 6 steps (1.5s)
    st.delayBuf.push(st.mv);
    const delayedMv = st.delayBuf.shift();
    const targetPv = delayedMv + st.dist;
    st.pv += ((targetPv - st.pv) / 4.0) * dt;
    st.pv = Math.max(0, Math.min(120, st.pv));

    st.hist.push({ sp: st.sp, pv: st.pv, mv: st.mv });
    if (st.hist.length > 90) st.hist.shift();
  }

  function drawCanvas() {
    const cv = $('#pidCanvas', root);
    if (!cv) return;
    const ctx = cv.getContext('2d');
    const w = cv.width, h = cv.height;
    const style = getComputedStyle(document.documentElement);
    const bg = style.getPropertyValue('--surface-2').trim() || '#182235';
    const grid = style.getPropertyValue('--border').trim() || 'rgba(148,163,184,0.2)';
    const cSp = style.getPropertyValue('--cyan').trim() || '#38bdf8';
    const cPv = style.getPropertyValue('--ok').trim() || '#34d399';
    const cMv = style.getPropertyValue('--accent').trim() || '#f06a32';
    const ink = style.getPropertyValue('--text-muted').trim() || '#a6b4c8';

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Horizontal grid lines (0, 25, 50, 75, 100%)
    ctx.strokeStyle = grid;
    ctx.lineWidth = 1;
    ctx.font = '11px monospace';
    ctx.fillStyle = ink;
    for (let p = 0; p <= 100; p += 25) {
      const y = h - 18 - (p / 110) * (h - 32);
      ctx.beginPath(); ctx.moveTo(36, y); ctx.lineTo(w - 10, y); ctx.stroke();
      ctx.fillText(p + '%', 4, y + 4);
    }

    const plotLine = (key, color, dashed = false) => {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = dashed ? 1.8 : 2.4;
      if (dashed) ctx.setLineDash([6, 4]);
      ctx.beginPath();
      st.hist.forEach((pt, idx) => {
        const x = 36 + (idx / Math.max(1, st.hist.length - 1)) * (w - 48);
        const y = h - 18 - (Math.max(0, Math.min(110, pt[key])) / 110) * (h - 32);
        if (idx === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.stroke();
      ctx.restore();
    };

    plotLine('mv', cMv, false);
    plotLine('sp', cSp, true);
    plotLine('pv', cPv, false);
  }

  function updateHeader() {
    const pvEl = $('#pidPvVal', root), mvEl = $('#pidMvVal', root), errEl = $('#pidErrVal', root), btn = $('#pidRunBtn', root);
    if (pvEl) pvEl.textContent = fmt(st.pv, 1) + '%';
    if (mvEl) mvEl.textContent = fmt(st.mv, 1) + '%';
    if (errEl) errEl.textContent = fmt(st.sp - st.pv, 1) + '%';
    if (btn) btn.textContent = st.running ? 'Pause Trend' : 'Start Live Trend';
  }

  function render() {
    const four = {
      plant: `Control valve opening (${fmt(st.mv, 1)}%) regulates header pressure/flow (${fmt(st.pv, 1)}%) with 1.5 s process dead-time and load disturbance (${st.dist >= 0 ? '+' : ''}${st.dist}%).`,
      plc: `PCS 7 PIDConL executes every OB3x cycle in ${st.auto ? 'AUTO' : 'MANUAL'} mode (Kp=${fmt(st.kp, 2)}, Ti=${fmt(st.ti, 1)}s, Td=${fmt(st.td, 2)}s) with integral anti-windup and bumpless mode tracking.`,
      scada: 'Live trend displays Setpoint (cyan dashed), Process Value PV (green), and Manipulated Output MV (orange).',
      operator: 'Start the trend, step Setpoint or inject a Load Disturbance, or test "High Gain (Oscillating)" vs. "Well-Tuned" presets.'
    };

    root.innerHTML = `
      <div class="card-head">
        <div>
          <span class="eyebrow">Simulator 8 · PCS 7 PIDConL Tuning Lab</span>
          <h2>Interactive PID Controller &amp; Tuning Sandbox</h2>
        </div>
        <span class="badge ${st.auto ? 'ok' : ''}">${st.auto ? 'AUTO MODE' : 'MANUAL MODE'}</span>
      </div>
      <p class="meta">Educational FOPDT process simulator with live Canvas trending, anti-windup, and bumpless Auto/Manual switchover.</p>

      <div class="row">
        <button type="button" class="btn" id="pidRunBtn">${st.running ? 'Pause Trend' : 'Start Live Trend'}</button>
        <button type="button" class="btn ghost" id="pidModeBtn">Switch to ${st.auto ? 'Manual' : 'Auto'}</button>
        <button type="button" class="btn ghost" data-preset="good">Well-Tuned</button>
        <button type="button" class="btn ghost" data-preset="osc">High Gain (Oscillating)</button>
        <button type="button" class="btn ghost" data-preset="slow">Sluggish</button>
        <button type="button" class="btn ghost" id="pidReset">Reset</button>
      </div>

      <div class="ov-metrics">
        <div class="metric-pill"><span>Setpoint (SP — Cyan)</span><strong class="mono">${fmt(st.sp, 1)}%</strong></div>
        <div class="metric-pill"><span>Process Value (PV — Green)</span><strong class="mono" id="pidPvVal">${fmt(st.pv, 1)}%</strong></div>
        <div class="metric-pill"><span>Valve Output (MV — Orange)</span><strong class="mono" id="pidMvVal">${fmt(st.mv, 1)}%</strong></div>
        <div class="metric-pill"><span>Error (SP &minus; PV)</span><strong class="mono" id="pidErrVal">${fmt(st.sp - st.pv, 1)}%</strong></div>
      </div>

      <canvas id="pidCanvas" class="pid-canvas" width="680" height="220" role="img" aria-label="Live PID trend chart showing Setpoint, Process Value, and Valve Output"></canvas>

      <div class="sim-controls pid-sliders">
        <label>Setpoint (SP): <strong class="mono">${fmt(st.sp, 0)}%</strong><input type="range" id="sSp" min="10" max="90" step="1" value="${st.sp}"></label>
        <label>Proportional Gain (Kp): <strong class="mono">${fmt(st.kp, 2)}</strong><input type="range" id="sKp" min="0.1" max="4.5" step="0.1" value="${st.kp}"></label>
        <label>Integral Time (Ti): <strong class="mono">${fmt(st.ti, 1)} s</strong><input type="range" id="sTi" min="1" max="30" step="0.5" value="${st.ti}"></label>
        <label>Derivative Time (Td): <strong class="mono">${fmt(st.td, 2)} s</strong><input type="range" id="sTd" min="0" max="2" step="0.1" value="${st.td}"></label>
        <label>Load Disturbance: <strong class="mono">${st.dist >= 0 ? '+' : ''}${st.dist}%</strong><input type="range" id="sDist" min="-20" max="20" step="2" value="${st.dist}"></label>
        <label>Manual Valve (MV): <strong class="mono">${fmt(st.mv, 0)}%</strong><input type="range" id="sMv" min="0" max="100" step="1" value="${Math.round(st.mv)}" ${st.auto ? 'disabled' : ''}></label>
      </div>

      ${renderFourLayer(four)}`;

    drawCanvas();

    on($('#pidRunBtn', root), 'click', () => {
      if (st.running) {
        pausePid();
      } else {
        st.running = true;
        st.timer = setInterval(() => {
          stepModel();
          drawCanvas();
          updateHeader();
        }, 160);
      }
      updateHeader();
    });

    on($('#pidModeBtn', root), 'click', () => { st.auto = !st.auto; render(); });
    on($('#sSp', root), 'input', e => { st.sp = Number(e.target.value); render(); });
    on($('#sKp', root), 'input', e => { st.kp = Number(e.target.value); render(); });
    on($('#sTi', root), 'input', e => { st.ti = Number(e.target.value); render(); });
    on($('#sTd', root), 'input', e => { st.td = Number(e.target.value); render(); });
    on($('#sDist', root), 'input', e => { st.dist = Number(e.target.value); render(); });
    on($('#sMv', root), 'input', e => { if (!st.auto) { st.mv = Number(e.target.value); st.integ = st.mv; render(); } });

    root.querySelectorAll('button[data-preset]').forEach(b => {
      on(b, 'click', () => {
        const p = b.dataset.preset;
        if (p === 'good') { st.kp = 1.2; st.ti = 8.0; st.td = 0.4; }
        else if (p === 'osc') { st.kp = 3.6; st.ti = 2.0; st.td = 0.0; }
        else { st.kp = 0.35; st.ti = 24.0; st.td = 0.0; }
        st.sp = st.sp < 55 ? 70 : 40;
        render();
      });
    });

    on($('#pidReset', root), 'click', () => {
      pausePid();
      st.auto = true; st.sp = 60; st.pv = 40; st.mv = 40; st.integ = 40; st.dist = 0; st.kp = 1.2; st.ti = 8.0; st.td = 0.4;
      st.delayBuf = Array(6).fill(40);
      seedHistory();
      render();
    });
  }

  render();
}

/* ---------------------------------------------------------------------------
 * SIMULATOR 9: S7-410-H Scan Cycle & Sync Failover Visualizer
 * ------------------------------------------------------------------------ */
const SCAN_STEPS = [
  { id: 0, title: '1. Read PII', sub: 'Remote I/O -> Input Image', desc: 'Master S7-410-H reads all PROFINET ET 200SP HA / ET 200M inputs into the Process Image Input (PII) table.' },
  { id: 1, title: '2. Execute OB1 / OB3x', sub: 'CFC & SFC Logic', desc: 'Both CPUs execute identical APL blocks (MonAnL, VlvL, MotL, PIDConL) and C&E interlocks in lock-step.' },
  { id: 2, title: '3. Optical Sync Check', sub: 'Dual Fiber Sync Links', desc: 'CPU A and CPU B compare event states across two separately routed optical sync modules to stay bumplessly mirrored.' },
  { id: 3, title: '4. Write PIQ', sub: 'Output Image -> Field', desc: 'Master CPU writes Process Image Outputs (PIQ) to MOVs, pumps, and analog outputs; cycle restarts within watchdog limit.' }
];

export function mountScanSim(root) {
  const st = {
    step: 0,
    playing: false,
    cutSync1: false,
    stopCpuA: false,
    timer: null,
    log: []
  };

  pushLog(st.log, 'S7-410-H redundant pair in RUN-REDUNDANT mode (Scan ~42 ms).', 'ok');

  function pauseScan() {
    if (st.timer) { clearInterval(st.timer); st.timer = null; }
    st.playing = false;
  }

  registerSimPause('scan', () => {
    if (st.timer) { pauseScan(); render(); }
  });

  function render() {
    const cur = SCAN_STEPS[st.step];
    const mode = st.stopCpuA ? 'SOLO (CPU B MASTER)' : st.cutSync1 ? 'REDUNDANT (1 SYNC LINK LOST)' : 'RUN-REDUNDANT (HEALTHY)';
    const four = {
      plant: 'Field tank levels, MOV feedback, and pump commands continue running with zero output bump.',
      plc: st.stopCpuA
        ? 'CPU A stopped! CPU B detects loss over sync link and takes over as Solo Master bumplessly in the same scan cycle.'
        : st.cutSync1
          ? 'Sync Fiber Link 1 broken -> OB72 redundancy fault logged, but Link 2 keeps both CPUs synchronized without switchover.'
          : cur.desc,
      scada: st.stopCpuA
        ? 'Diagnostic alarm: "S7-410-H Loss of Redundancy — CPU B Solo Master" (REDF LED on). OS values stay live.'
        : st.cutSync1
          ? 'Maintenance alarm: "Sync Module 1 Link Down". Redundancy still active via Sync Link 2.'
          : 'System Diagnostics screen shows both racks green and scan cycle well inside OB watchdog.',
      operator: st.stopCpuA
        ? 'Do NOT power-cycle CPU B! Read CPU A diagnostic buffer, repair CPU A, and execute online Link-Up & Update.'
        : st.cutSync1
          ? 'Inspect and clean Sync Fiber 1 connectors. Separate physical cable routing prevented a total sync outage.'
          : 'Step through the scan cycle or inject faults to prove how dual sync fibers protect tank farm continuity.'
    };

    root.innerHTML = `
      <div class="card-head">
        <div>
          <span class="eyebrow">Simulator 9 · Fault-Tolerant PLC Execution</span>
          <h2>S7-410-H Scan Cycle &amp; Sync Failover Visualizer</h2>
        </div>
        <span class="badge ${st.stopCpuA ? 'bad' : st.cutSync1 ? 'bad' : 'ok'}">${mode}</span>
      </div>

      <div class="row">
        <button type="button" class="btn" id="scPlay">${st.playing ? 'Pause Cycle' : 'Play Scan Cycle'}</button>
        <button type="button" class="btn ghost" id="scStep">Step Next</button>
        <label class="chk"><input type="checkbox" id="scSync1" ${st.cutSync1 ? 'checked' : ''}><span>Cut Sync Fiber 1</span></label>
        <label class="chk"><input type="checkbox" id="scCpuA" ${st.stopCpuA ? 'checked' : ''}><span>Stop Master CPU A</span></label>
      </div>

      <div class="scan-steps">
        ${SCAN_STEPS.map(s => `
          <div class="scan-box${s.id === st.step ? ' active' : ''}">
            <strong>${esc(s.title)}</strong>
            <span class="meta">${esc(s.sub)}</span>
          </div>`).join('')}
      </div>

      <div class="ov-metrics">
        <div class="metric-pill"><span>CPU A (Rack 0)</span><strong class="mono">${st.stopCpuA ? '\u26A0 STOP (EXTF/REDF)' : '\u2714 MASTER (RUN)'}</strong></div>
        <div class="metric-pill"><span>CPU B (Rack 1)</span><strong class="mono">${st.stopCpuA ? '\u2714 SOLO MASTER (REDF)' : '\u2714 STANDBY (SYNC)'}</strong></div>
        <div class="metric-pill"><span>Sync Fiber Links</span><strong class="mono">L1: ${st.cutSync1 || st.stopCpuA ? 'DOWN' : 'OK'} | L2: ${st.stopCpuA ? 'DOWN' : 'OK'}</strong></div>
      </div>

      ${renderFourLayer(four)}
      <div class="sim-log"><strong>CPU Diagnostic Buffer Stream</strong><ul>${renderLogList(st.log)}</ul></div>`;

    on($('#scPlay', root), 'click', () => {
      if (st.playing) { pauseScan(); render(); return; }
      st.playing = true;
      st.timer = setInterval(() => { st.step = (st.step + 1) % 4; render(); }, 900);
      render();
    });

    on($('#scStep', root), 'click', () => { st.step = (st.step + 1) % 4; render(); });

    on($('#scSync1', root), 'change', e => {
      st.cutSync1 = e.target.checked;
      pushLog(st.log, st.cutSync1 ? 'OB72: Sync Fiber Link 1 lost — Link 2 maintaining redundancy.' : 'Sync Fiber Link 1 restored.', st.cutSync1 ? 'warn' : 'ok');
      render();
    });

    on($('#scCpuA', root), 'change', e => {
      st.stopCpuA = e.target.checked;
      pushLog(st.log, st.stopCpuA ? 'OB72: CPU A stopped! Bumpless master switchover to CPU B (Solo Mode).' : 'CPU A linked up and updated -> RUN-REDUNDANT restored.', st.stopCpuA ? 'bad' : 'ok');
      render();
    });
  }

  render();
}

/* ---------------------------------------------------------------------------
 * SIMULATOR 10: Radar ATG Level & False-Echo Simulator
 * ------------------------------------------------------------------------ */
export function mountRadarSim(root) {
  const st = {
    refHeight: 20.80,
    trueLevel: 12.40,
    waterBottom: 0.15,
    refErrMm: 0,
    falseEcho: false,
    blanking: true,
    diam: 32
  };

  function render() {
    const trueUllage = st.refHeight - st.trueLevel;
    const configRef = st.refHeight + st.refErrMm / 1000;
    const obstacleM = 17.80;
    const falseLock = st.falseEcho && !st.blanking && st.trueLevel < obstacleM;
    const measuredLevel = falseLock ? obstacleM : Math.max(0, configRef - trueUllage);
    const errMm = (measuredLevel - st.trueLevel) * 1000;
    const area = (Math.PI * st.diam * st.diam) / 4;
    const volErr = ((measuredLevel - st.trueLevel) * area);
    const waterVol = st.waterBottom * area;
    const dipOk = Math.abs(errMm) <= 3;

    const four = {
      plant: `True hydrocarbon surface at ${fmt(st.trueLevel, 3)} m (ullage ${fmt(trueUllage, 3)} m) with ${fmt(st.waterBottom * 1000, 0)} mm free water bottom.`,
      plc: falseLock
        ? `Radar locked onto internal nozzle/heating-coil false echo at ${fmt(obstacleM, 2)} m because near-zone blanking is OFF!`
        : `ATG computes Innage = Configured Ref (${fmt(configRef, 3)} m) − Echo Distance (${fmt(trueUllage, 3)} m) = ${fmt(measuredLevel, 3)} m.`,
      scada: `SCADA displays ${fmt(measuredLevel, 3)} m (${errMm >= 0 ? '+' : ''}${fmt(errMm, 1)} mm vs. hand-dip = ${volErr >= 0 ? '+' : ''}${fmt(volErr, 1)} m³ inventory error!).`,
      operator: falseLock
        ? 'Enable near-zone / false-echo suppression (echo mapping) in radar setup and verify against a manual hand-dip.'
        : !dipOk
          ? `Manual dip disagrees by ${fmt(errMm, 1)} mm (> ±3 mm API MPMS Ch. 3.1B custody check). Correct configured Reference Height!`
          : 'ATG matches manual hand-dip within ±3 mm custody tolerance. Water bottom deducted cleanly.'
    };

    const yLiq = 185 - (st.trueLevel / 20.8) * 145;
    const yWater = 185 - (st.waterBottom / 20.8) * 145;
    const yObs = 185 - (obstacleM / 20.8) * 145;
    const yBeamEnd = falseLock ? yObs : yLiq;

    root.innerHTML = `
      <div class="card-head">
        <div>
          <span class="eyebrow">Simulator 10 · API MPMS Ch. 3 Tank Gauging</span>
          <h2>Radar ATG Level &amp; False-Echo Simulator</h2>
        </div>
        <span class="badge ${falseLock || !dipOk ? 'bad' : 'ok'}">${falseLock ? '\u26A0 FALSE ECHO LOCK' : dipOk ? '\u2714 WITHIN HAND-DIP TOL' : '\u26A0 REF HEIGHT OFFSET'}</span>
      </div>
      <p class="meta">Visualize radar ullage-to-innage math, reference height errors, water-bottom volume, and false-echo suppression on a 32 m tank.</p>

      <div class="sim-controls">
        <label>True Liquid Level (Hand Dip): <strong class="mono">${fmt(st.trueLevel, 2)} m</strong>
          <input type="range" id="rdLvl" min="2" max="18.5" step="0.1" value="${st.trueLevel}">
        </label>
        <label>Reference Height Offset Error: <strong class="mono">${st.refErrMm >= 0 ? '+' : ''}${st.refErrMm} mm</strong>
          <input type="range" id="rdErr" min="-40" max="40" step="1" value="${st.refErrMm}">
        </label>
        <label>Water Bottom Layer: <strong class="mono">${fmt(st.waterBottom * 1000, 0)} mm</strong>
          <input type="range" id="rdWat" min="0" max="0.5" step="0.02" value="${st.waterBottom}">
        </label>
      </div>

      <div class="row">
        <label class="chk"><input type="checkbox" id="rdEcho" ${st.falseEcho ? 'checked' : ''}><span>Simulate Internal Nozzle / Obstacle Echo (@ 17.8 m)</span></label>
        <label class="chk"><input type="checkbox" id="rdBlank" ${st.blanking ? 'checked' : ''}><span>False-Echo Mapping / Blanking Active</span></label>
      </div>

      <div class="ov-metrics">
        <div class="metric-pill"><span>ATG Reported Level</span><strong class="mono">${fmt(measuredLevel, 3)} m</strong></div>
        <div class="metric-pill"><span>Error vs. Hand Dip</span><strong class="mono">${errMm >= 0 ? '+' : ''}${fmt(errMm, 1)} mm</strong></div>
        <div class="metric-pill"><span>Custody Volume Impact (32m)</span><strong class="mono">${volErr >= 0 ? '+' : ''}${fmt(volErr, 2)} m&sup3;</strong></div>
        <div class="metric-pill"><span>Water Bottom Volume</span><strong class="mono">${fmt(waterVol, 1)} m&sup3;</strong></div>
      </div>

      <div class="svgw sim-svg-box">
        <svg class="sim-svg" viewBox="0 0 700 210" role="img" aria-label="Radar ATG tank cross-section showing microwave beam, liquid level, water bottom, and obstacle">
          <rect x="210" y="34" width="280" height="154" rx="10" class="sim-tank"/>
          <!-- Radar Horn -->
          <rect x="334" y="14" width="32" height="22" rx="4" class="sim-box"/>
          <polygon points="342,36 358,36 364,46 336,46" class="sim-vlv on"/>
          <!-- Liquid + Water bottom -->
          <rect x="212" y="${yLiq}" width="276" height="${186 - yLiq}" class="sim-liq"/>
          <rect x="212" y="${yWater}" width="276" height="${186 - yWater}" class="sim-water"/>
          <!-- Internal Obstacle -->
          ${st.falseEcho ? `<rect x="358" y="${yObs - 4}" width="64" height="8" rx="2" class="sim-obs"/><text x="498" y="${yObs + 4}" class="sim-sub">Obstacle 17.8 m</text>` : ''}
          <!-- Radar Beam -->
          <line x1="350" y1="46" x2="350" y2="${yBeamEnd}" class="sim-beam ${falseLock ? 'bad' : ''}"/>
          <circle cx="350" cy="${yBeamEnd}" r="5" class="port ${falseLock ? 'bad' : ''}"/>
          <!-- Labels -->
          <text x="198" y="42" text-anchor="end" class="sim-sub">Ref Height: ${fmt(st.refHeight, 2)} m</text>
          <text x="198" y="${(46 + yBeamEnd) / 2}" text-anchor="end" class="sim-sub">Ullage: ${fmt(trueUllage, 2)} m</text>
          <text x="498" y="${yLiq + 4}" class="sim-sub">Product: ${fmt(st.trueLevel, 2)} m</text>
          <text x="498" y="186" class="sim-sub">Water: ${fmt(st.waterBottom * 1000, 0)} mm</text>
        </svg>
      </div>

      ${renderFourLayer(four)}`;

    on($('#rdLvl', root), 'input', e => { st.trueLevel = Number(e.target.value); render(); });
    on($('#rdErr', root), 'input', e => { st.refErrMm = Number(e.target.value); render(); });
    on($('#rdWat', root), 'input', e => { st.waterBottom = Number(e.target.value); render(); });
    on($('#rdEcho', root), 'change', e => { st.falseEcho = e.target.checked; render(); });
    on($('#rdBlank', root), 'change', e => { st.blanking = e.target.checked; render(); });
  }

  render();
}
