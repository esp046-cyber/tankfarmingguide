import { $, on, esc, fmt } from '../core/dom.js';
import { registerSimPause, renderFourLayer, pushLog, renderLogList } from './helpers.js';

/* ---------------------------------------------------------------------------
 * SIMULATOR 1: Tank Receiving & Tank-to-Tank Transfer Simulator
 * ------------------------------------------------------------------------ */
export function mountTransferSim(root) {
  const state = {
    route: 'jetty_tk101',
    movSrc: false,
    movDst: false,
    pump: false,
    flow: 650,
    tk101: 42.0, // % level
    tk102: 28.0, // % level
    timer: null,
    log: []
  };

  pushLog(state.log, 'Simulator ready. Align MOVs before starting transfer pump.', 'info');

  function stopLoop() {
    if (state.timer) {
      clearInterval(state.timer);
      state.timer = null;
    }
    state.pump = false;
  }

  registerSimPause('transfer', () => {
    if (state.timer) {
      clearInterval(state.timer);
      state.timer = null;
      state.pump = false;
      render();
    }
  });

  function render() {
    const isJetty = state.route === 'jetty_tk101';
    const srcLabel = isJetty ? 'Jetty Header' : 'TK-101 (Source)';
    const dstLabel = isJetty ? 'TK-101 (Receiving)' : 'TK-102 (Receiving)';
    const dstLvl = isJetty ? state.tk101 : state.tk102;
    const linedUp = state.movSrc && state.movDst;
    const pipeVel = (state.flow / 3600) / (Math.PI * Math.pow(0.381 / 2, 2)); // 16" Sch 40
    const lowFillWarn = state.pump && dstLvl < 15 && pipeVel > 1.0;
    const hhActive = dstLvl >= 92;

    if (hhActive && state.pump) {
      stopLoop();
      pushLog(state.log, `AUTO-ABORT: ${dstLabel} reached HH (${fmt(dstLvl, 1)}%). Pump stopped & inlet MOV closed.`, 'bad');
      state.movDst = false;
    }

    let four;
    if (hhActive) {
      four = {
        plant: `${dstLabel} reached high-high level (${fmt(dstLvl, 1)}%). Transfer stopped and tank inlet MOV closed.`,
        plc: 'SFC route enters ABORT path: MotL stop command issued, VlvL inlet MOV driven closed, LAHH protective interlock latched.',
        scada: 'Critical red LAHH alarm banner flashes; active route line turns gray; pump & MOV icons show STOPPED/CLOSED.',
        operator: 'Confirm physical flow dropped to 0 m³/h and verify no passing manifold valves before resetting route.'
      };
    } else if (state.pump) {
      four = {
        plant: `Product flowing at ${fmt(state.flow, 0)} m³/h (${fmt(pipeVel, 2)} m/s in 16" line) from ${srcLabel} to ${dstLabel}.`,
        plc: `SFC active step MONITORING: both ZSO valve feedbacks healthy, MotL running, continuous level & flow checks active.${lowFillWarn ? ' Warning: initial-fill velocity > 1.0 m/s!' : ''}`,
        scada: `Active route highlighted in cyan; ${dstLabel} level rising smoothly (${fmt(dstLvl, 1)}%); flow & velocity live.`,
        operator: lowFillWarn
          ? 'Reduce flow rate below 410 m³/h (≤ 1.0 m/s per API RP 2003) until tank level exceeds 15% (roof floated).'
          : 'Monitor receiving tank rise rate against flowmeter and verify non-selected tanks remain static.'
      };
    } else if (!linedUp) {
      four = {
        plant: `Transfer idle. ${!state.movSrc ? 'Source MOV closed. ' : ''}${!state.movDst ? 'Destination MOV closed.' : ''}`,
        plc: 'MotL Permit input is FALSE — SFC blocks pump start against closed discharge path (prevents dead-heading).',
        scada: 'Pump Start button locked/grayed with interlock padlock icon; closed MOVs displayed in neutral outline.',
        operator: 'Open both Source and Destination MOVs and verify ZSO open feedback before starting the transfer pump.'
      };
    } else {
      four = {
        plant: `Line-up complete (${srcLabel} → ${dstLabel}). Both MOVs physically open; pump standing by.`,
        plc: 'All SFC line-up permissives satisfied (ZSO=1 on both MOVs, no HH/ESD trips). Ready for pump start.',
        scada: 'Both MOV icons show OPEN (green/cyan); MotL Start permissive turns green.',
        operator: 'Confirm low initial flow rate (≤ 1.0 m/s if tank level < 15%), then issue Pump Start command.'
      };
    }

    const activePipe = state.pump ? 'sim-pipe-on' : linedUp ? 'sim-pipe-ready' : 'sim-pipe-off';

    root.innerHTML = `
      <div class="card-head">
        <div>
          <span class="eyebrow">Simulator 1 · SFC Routing &amp; Permissives</span>
          <h2>Tank Receiving &amp; Tank-to-Tank Transfer Simulator</h2>
        </div>
        <span class="badge ${hhActive ? 'bad' : state.pump ? 'ok' : ''}">${hhActive ? '\u26A0 HH ABORT' : state.pump ? '\u2714 TRANSFERRING' : linedUp ? 'READY' : 'IDLE'}</span>
      </div>
      <p class="meta">Educational simulation of PCS 7 SFC route line-up, valve ZSO permissives, API RP 2003 initial-fill velocity, and HH auto-abort.</p>

      <div class="sim-controls">
        <label>Transfer Route
          <select id="trRoute">
            <option value="jetty_tk101" ${isJetty ? 'selected' : ''}>Jetty Header &rarr; TK-101 (Receiving)</option>
            <option value="tk101_tk102" ${!isJetty ? 'selected' : ''}>TK-101 &rarr; TK-102 (Tank-to-Tank)</option>
          </select>
        </label>
        <label>Flow Rate: <strong class="mono">${fmt(state.flow, 0)} m&sup3;/h</strong> (<span class="mono">${fmt(pipeVel, 2)} m/s</span>)
          <input type="range" id="trFlow" min="200" max="1800" step="50" value="${state.flow}">
        </label>
      </div>

      <div class="row">
        <button type="button" class="btn ${state.movSrc ? 'good' : 'ghost'}" id="trMovSrc">${state.movSrc ? '\u2714 Source MOV: OPEN' : 'Open Source MOV'}</button>
        <button type="button" class="btn ${state.movDst ? 'good' : 'ghost'}" id="trMovDst">${state.movDst ? '\u2714 Dest MOV: OPEN' : 'Open Dest MOV'}</button>
        <button type="button" class="btn" id="trStart" ${!linedUp || hhActive ? 'disabled' : ''}>${state.pump ? 'Stop Pump' : 'Start Pump'}</button>
        <button type="button" class="btn ghost danger" id="trAbort">Abort Route</button>
        <button type="button" class="btn ghost" id="trReset">Reset Levels</button>
      </div>

      <div class="svgw sim-svg-box">
        <svg class="sim-svg" viewBox="0 0 720 210" role="img" aria-label="Tank farm transfer mimic showing source, MOVs, pump, and receiving tanks">
          <!-- Main piping -->
          <path d="M 110 135 L 250 135 L 330 135 L 460 135 L 545 135" class="sim-pipe ${activePipe}"/>
          ${isJetty
            ? `<rect x="18" y="95" width="92" height="72" rx="10" class="sim-box"/><text x="64" y="126" text-anchor="middle" class="sim-lbl">JETTY</text><text x="64" y="144" text-anchor="middle" class="sim-sub">HEADER</text>`
            : `<rect x="26" y="42" width="84" height="132" rx="8" class="sim-tank"/><rect x="28" y="${172 - (state.tk101 / 100) * 126}" width="80" height="${(state.tk101 / 100) * 126}" rx="4" class="sim-liq"/><text x="68" y="34" text-anchor="middle" class="sim-lbl">TK-101</text><text x="68" y="192" text-anchor="middle" class="sim-sub">${fmt(state.tk101, 1)}%</text>`}

          <!-- Source MOV -->
          <g transform="translate(178,135)">
            <polygon points="-16,-12 0,0 -16,12" class="sim-vlv ${state.movSrc ? 'on' : ''}"/>
            <polygon points="16,-12 0,0 16,12" class="sim-vlv ${state.movSrc ? 'on' : ''}"/>
            <text y="28" text-anchor="middle" class="sim-sub">MOV-SRC (${state.movSrc ? 'ZSO' : 'ZSC'})</text>
          </g>

          <!-- Booster Pump -->
          <g transform="translate(290,135)">
            <circle r="20" class="sim-pump ${state.pump ? 'on' : ''}"/>
            <polygon points="-6,-8 10,0 -6,8" class="sim-pump-tri"/>
            <text y="34" text-anchor="middle" class="sim-sub">P-101 (${state.pump ? 'RUN' : 'STOP'})</text>
          </g>

          <!-- Dest MOV -->
          <g transform="translate(405,135)">
            <polygon points="-16,-12 0,0 -16,12" class="sim-vlv ${state.movDst ? 'on' : ''}"/>
            <polygon points="16,-12 0,0 16,12" class="sim-vlv ${state.movDst ? 'on' : ''}"/>
            <text y="28" text-anchor="middle" class="sim-sub">MOV-DST (${state.movDst ? 'ZSO' : 'ZSC'})</text>
          </g>

          <!-- Receiving Tank -->
          <g transform="translate(545,32)">
            <rect x="0" y="10" width="130" height="136" rx="10" class="sim-tank"/>
            <rect x="2" y="${144 - (dstLvl / 100) * 130}" width="126" height="${(dstLvl / 100) * 130}" rx="5" class="sim-liq ${hhActive ? 'bad' : ''}"/>
            <line x1="0" y1="${144 - 0.92 * 130}" x2="130" y2="${144 - 0.92 * 130}" class="sim-hh-line"/>
            <text x="136" y="${148 - 0.92 * 130}" class="sim-sub">HH 92%</text>
            <text x="65" y="4" text-anchor="middle" class="sim-lbl">${isJetty ? 'TK-101' : 'TK-102'}</text>
            <text x="65" y="164" text-anchor="middle" class="sim-sub">${fmt(dstLvl, 1)}% (${fmt(dstLvl * 0.2, 2)} m)</text>
          </g>
        </svg>
      </div>

      ${renderFourLayer(four)}
      <div class="sim-log"><strong>SFC / Alarm Event Stream</strong><ul>${renderLogList(state.log)}</ul></div>`;

    on($('#trRoute', root), 'change', e => {
      stopLoop();
      state.route = e.target.value;
      state.movSrc = false;
      state.movDst = false;
      pushLog(state.log, `Switched route to ${state.route === 'jetty_tk101' ? 'Jetty -> TK-101' : 'TK-101 -> TK-102'}.`, 'info');
      render();
    });

    on($('#trFlow', root), 'input', e => {
      state.flow = Number(e.target.value);
      render();
    });

    on($('#trMovSrc', root), 'click', () => {
      if (state.pump && state.movSrc) {
        stopLoop();
        pushLog(state.log, 'Source MOV closed while pumping -> MotL stopped on permissive loss.', 'warn');
      }
      state.movSrc = !state.movSrc;
      pushLog(state.log, `Source MOV commanded ${state.movSrc ? 'OPEN (ZSO=1)' : 'CLOSED (ZSC=1)'}.`, 'info');
      render();
    });

    on($('#trMovDst', root), 'click', () => {
      if (state.pump && state.movDst) {
        stopLoop();
        pushLog(state.log, 'Destination MOV closed while pumping -> MotL stopped on permissive loss.', 'warn');
      }
      state.movDst = !state.movDst;
      pushLog(state.log, `Destination MOV commanded ${state.movDst ? 'OPEN (ZSO=1)' : 'CLOSED (ZSC=1)'}.`, 'info');
      render();
    });

    on($('#trStart', root), 'click', () => {
      if (state.pump) {
        stopLoop();
        pushLog(state.log, 'Operator stopped transfer pump P-101.', 'info');
        render();
        return;
      }
      if (!state.movSrc || !state.movDst) return;
      state.pump = true;
      pushLog(state.log, `Transfer pump P-101 STARTED at ${state.flow} m³/h.`, 'ok');
      state.timer = setInterval(() => {
        const delta = (state.flow / 1800) * 1.4;
        if (state.route === 'jetty_tk101') {
          state.tk101 = Math.min(96, state.tk101 + delta);
        } else {
          if (state.tk101 <= 6) {
            stopLoop();
            pushLog(state.log, 'TK-101 reached Low-Low (6%) -> Pump stopped on suction protection.', 'warn');
          } else {
            state.tk101 = Math.max(5, state.tk101 - delta);
            state.tk102 = Math.min(96, state.tk102 + delta);
          }
        }
        render();
      }, 350);
      render();
    });

    on($('#trAbort', root), 'click', () => {
      stopLoop();
      state.movSrc = false;
      state.movDst = false;
      pushLog(state.log, 'ROUTE ABORTED: Pump stopped and all route MOVs returned to CLOSED safe state.', 'warn');
      render();
    });

    on($('#trReset', root), 'click', () => {
      stopLoop();
      state.tk101 = 42.0;
      state.tk102 = 28.0;
      state.movSrc = false;
      state.movDst = false;
      pushLog(state.log, 'Tank levels reset to nominal starting inventory.', 'info');
      render();
    });
  }

  render();
}

/* ---------------------------------------------------------------------------
 * SIMULATOR 2: Overfill Protection & BPCS vs. Independent SIL-2 SIS ESD
 * ------------------------------------------------------------------------ */
export function mountOverfillSim(root) {
  const st = {
    actualM: 16.2,    // 0..20 m shell
    radarFrozen: false,
    frozenVal: 16.2,
    inflow: 1400,
    filling: false,
    sisTripped: false,
    esdClosed: false,
    timer: null,
    log: []
  };
  const LAH = 17.5, LAHH = 18.5, LSHH = 19.0;

  pushLog(st.log, 'Ready. Start filling or freeze the BPCS radar ATG to observe why independent SIL-2 LSHH is mandatory.', 'info');

  function stopFill() {
    if (st.timer) { clearInterval(st.timer); st.timer = null; }
    st.filling = false;
  }

  registerSimPause('overfill', () => {
    if (st.timer) { clearInterval(st.timer); st.timer = null; st.filling = false; render(); }
  });

  function render() {
    const bpcsM = st.radarFrozen ? st.frozenVal : st.actualM;
    const bpcsLah = bpcsM >= LAH;
    const bpcsLahh = bpcsM >= LAHH;
    const sisActive = st.actualM >= LSHH || st.sisTripped;

    if (st.actualM >= LSHH && !st.sisTripped) {
      st.sisTripped = true;
      st.esdClosed = true;
      stopFill();
      pushLog(st.log, `SIL-2 SIS TRIP: Independent LSHH activated at ${fmt(st.actualM, 2)} m! Inlet ESD valve snapped CLOSED.`, 'bad');
    }

    let four;
    if (st.sisTripped) {
      four = {
        plant: `Actual liquid hit ${fmt(st.actualM, 2)} m (LSHH = ${LSHH} m). Independent SIL-2 level switch tripped and hardwired ESD valve closed, preventing spill.`,
        plc: st.radarFrozen
          ? `BPCS radar ATG was frozen at ${fmt(bpcsM, 2)} m (blind!), yet the separate SIL-2 Safety Instrumented System operated completely independently per IEC 61511 / API 2350.`
          : 'SIS logic solver de-energized ESD solenoid independently of PCS 7 BPCS; trip status sent read-only to PCS 7 for logging.',
        scada: 'Red CRITICAL banner: "TK-101 SIS OVERFILL TRIP ACTIVE". ESD Valve icon red/CLOSED. Reset blocked until level drops below LSHH.',
        operator: 'Stop upstream jetty/transfer pumps immediately. NEVER bypass LSHH. Investigate why BPCS/radar failed to halt transfer before LAHH.'
      };
    } else if (bpcsLahh) {
      four = {
        plant: `Tank level at ${fmt(st.actualM, 2)} m — only ${fmt(LSHH - st.actualM, 2)} m below independent SIS trip.`,
        plc: 'PCS 7 MonAnL raises Critical LAHH alarm and sends BPCS stop request to transfer route.',
        scada: 'Flashing red LAHH alarm in alarm banner; level bar turns red above 18.5 m.',
        operator: 'Verify transfer stops immediately. If level continues rising, hit Control Room ESD — do not wait for LSHH.'
      };
    } else if (st.radarFrozen && st.filling) {
      four = {
        plant: `DANGER: Tank is physically filling (${fmt(st.actualM, 2)} m) while BPCS radar gauge is stuck at ${fmt(bpcsM, 2)} m!`,
        plc: 'PCS 7 BPCS sees a static level and raises NO high alarm. Only the independent SIL-2 LSHH switch can catch this hidden overfill.',
        scada: `SCADA level readout appears falsely steady at ${fmt(bpcsM, 2)} m — notice flowmeter vs. static tank trend mismatch!`,
        operator: 'Watch what happens at 19.0 m: the independent SIL-2 switch detects liquid physically and trips ESD without relying on PCS 7.'
      };
    } else {
      four = {
        plant: `Tank TK-101 at ${fmt(st.actualM, 2)} m of 20.0 m shell height. Inlet ESD valve is OPEN (healthy).`,
        plc: `BPCS MonAnL tracks ${fmt(bpcsM, 2)} m (${bpcsLah ? 'LAH warning active' : 'normal band'}); Independent SIS channel healthy & armed.`,
        scada: `Level ${fmt(bpcsM, 2)} m displayed; SIS status = ARMED (independent).`,
        operator: 'Click "Start Receiving" and toggle "Freeze BPCS Radar ATG" to test independent protection layers.'
      };
    }

    const hPct = Math.min(100, (st.actualM / 20) * 100);
    const bpcsPct = Math.min(100, (bpcsM / 20) * 100);

    root.innerHTML = `
      <div class="card-head">
        <div>
          <span class="eyebrow">Simulator 2 · API 2350 &amp; IEC 61511 Safety Layers</span>
          <h2>High-Level, LAHH &amp; Independent SIL-2 SIS Overfill Simulator</h2>
        </div>
        <span class="badge ${st.sisTripped ? 'bad' : bpcsLah ? 'bad' : 'ok'}">${st.sisTripped ? '\u26A0 SIS ESD TRIPPED' : bpcsLahh ? '\u26A0 BPCS LAHH' : bpcsLah ? 'BPCS LAH' : '\u2714 NORMAL'}</span>
      </div>
      <p class="meta">Demonstrates strict separation between normal PCS 7 BPCS alarms and independent SIL-2 SIS overfill protection. Safety interlocks must never be bypassed.</p>

      <div class="row">
        <button type="button" class="btn" id="ovFill" ${st.sisTripped ? 'disabled' : ''}>${st.filling ? 'Pause Filling' : 'Start Receiving (1400 m\u00B3/h)'}</button>
        <label class="chk"><input type="checkbox" id="ovFreeze" ${st.radarFrozen ? 'checked' : ''}><span>Freeze BPCS Radar ATG (simulate stuck gauge)</span></label>
        <button type="button" class="btn ghost" id="ovDrain">Drain to 16.0 m &amp; Reset SIS</button>
      </div>

      <div class="ov-metrics">
        <div class="metric-pill"><span>Actual Physical Level</span><strong class="mono">${fmt(st.actualM, 2)} m</strong></div>
        <div class="metric-pill"><span>PCS 7 BPCS Radar Readout</span><strong class="mono">${fmt(bpcsM, 2)} m ${st.radarFrozen ? '(FROZEN)' : ''}</strong></div>
        <div class="metric-pill"><span>Independent SIL-2 LSHH (19.0 m)</span><strong class="mono">${sisActive ? 'TRIPPED' : 'ARMED'}</strong></div>
        <div class="metric-pill"><span>Inlet ESD Valve</span><strong class="mono">${st.esdClosed ? 'CLOSED (SAFE)' : 'OPEN'}</strong></div>
      </div>

      <div class="svgw sim-svg-box">
        <svg class="sim-svg" viewBox="0 0 700 220" role="img" aria-label="Tank cross section comparing BPCS radar gauge vs independent SIL-2 LSHH switch">
          <!-- BPCS Box -->
          <rect x="20" y="24" width="190" height="74" rx="10" class="sim-box ${bpcsLahh ? 'bad' : ''}"/>
          <text x="115" y="48" text-anchor="middle" class="sim-lbl">PCS 7 BPCS Layer</text>
          <text x="115" y="68" text-anchor="middle" class="sim-sub">Radar: ${fmt(bpcsM, 2)} m ${st.radarFrozen ? '[STUCK]' : ''}</text>
          <text x="115" y="86" text-anchor="middle" class="sim-sub">${bpcsLahh ? 'LAHH ALARM' : bpcsLah ? 'LAH WARNING' : 'NORMAL'}</text>

          <!-- SIS Box -->
          <rect x="490" y="24" width="190" height="74" rx="10" class="sim-box ${st.sisTripped ? 'bad' : 'sis'}"/>
          <text x="585" y="48" text-anchor="middle" class="sim-lbl">Independent SIL-2 SIS</text>
          <text x="585" y="68" text-anchor="middle" class="sim-sub">LSHH Switch @ 19.0 m</text>
          <text x="585" y="86" text-anchor="middle" class="sim-sub">${st.sisTripped ? 'ESD TRIPPED -> CLOSED' : 'SEPARATE & ARMED'}</text>

          <!-- Tank -->
          <rect x="265" y="28" width="170" height="164" rx="10" class="sim-tank"/>
          <rect x="267" y="${190 - (hPct / 100) * 158}" width="166" height="${(hPct / 100) * 158}" rx="5" class="sim-liq ${st.sisTripped ? 'bad' : ''}"/>

          <!-- Setpoint lines -->
          <line x1="265" y1="${190 - (LSHH / 20) * 158}" x2="435" y2="${190 - (LSHH / 20) * 158}" class="sim-hh-line"/>
          <text x="442" y="${194 - (LSHH / 20) * 158}" class="sim-sub">LSHH 19.0m</text>
          <line x1="265" y1="${190 - (LAHH / 20) * 158}" x2="435" y2="${190 - (LAHH / 20) * 158}" class="sim-warn-line"/>
          <text x="200" y="${194 - (LAHH / 20) * 158}" text-anchor="end" class="sim-sub">LAHH 18.5m</text>
          <line x1="265" y1="${190 - (bpcsPct / 100) * 158}" x2="310" y2="${190 - (bpcsPct / 100) * 158}" class="sim-bpcs-mark"/>

          <!-- Connections -->
          <line x1="210" y1="54" x2="295" y2="28" class="lk"/>
          <line x1="490" y1="54" x2="405" y2="28" class="lk sync"/>
          <text x="350" y="208" text-anchor="middle" class="sim-sub">Actual: ${fmt(st.actualM, 2)} m / 20.0 m Shell</text>
        </svg>
      </div>

      ${renderFourLayer(four)}
      <div class="sim-log"><strong>Protection Layer Event Timeline</strong><ul>${renderLogList(st.log)}</ul></div>`;

    on($('#ovFill', root), 'click', () => {
      if (st.filling) {
        stopFill();
        pushLog(st.log, 'Filling paused by user.', 'info');
        render();
        return;
      }
      st.filling = true;
      pushLog(st.log, 'Receiving started at 1400 m³/h.', 'info');
      st.timer = setInterval(() => {
        st.actualM = Math.min(19.25, st.actualM + 0.16);
        if (!st.radarFrozen) {
          if (st.actualM >= LAH && st.actualM - 0.16 < LAH) pushLog(st.log, 'BPCS LAH warning raised at 17.5 m.', 'warn');
          if (st.actualM >= LAHH && st.actualM - 0.16 < LAHH) pushLog(st.log, 'BPCS LAHH critical alarm raised at 18.5 m.', 'bad');
        }
        render();
      }, 320);
      render();
    });

    on($('#ovFreeze', root), 'change', e => {
      st.radarFrozen = e.target.checked;
      if (st.radarFrozen) {
        st.frozenVal = st.actualM;
        pushLog(st.log, `FAULT INJECTED: BPCS Radar ATG frozen at ${fmt(st.frozenVal, 2)} m!`, 'warn');
      } else {
        pushLog(st.log, 'BPCS Radar ATG restored to live tracking.', 'ok');
      }
      render();
    });

    on($('#ovDrain', root), 'click', () => {
      stopFill();
      st.actualM = 16.0;
      st.frozenVal = 16.0;
      st.radarFrozen = false;
      st.sisTripped = false;
      st.esdClosed = false;
      pushLog(st.log, 'Tank drained to 16.0 m and SIS reset after clearance.', 'ok');
      render();
    });
  }

  render();
}
