import { $, on, esc, fmt } from '../core/dom.js';
import { registerSimPause, renderFourLayer, pushLog, renderLogList } from './helpers.js';

/* ---------------------------------------------------------------------------
 * SIMULATOR 5: 4-20 mA & NAMUR NE43 Loop Fault Simulator
 * ------------------------------------------------------------------------ */
const LOOP_FAULTS = [
  {
    id: 'ok', label: 'Normal (50% Level)', ma: 12.0, s7: 13824, qual: 'GOOD (16#80)', state: 'ok', spot: 'none',
    plant: 'Radar ATG outputs clean 12.0 mA (50% of 0–20 m range = 10.00 m) through healthy Ex-i barrier and JB.',
    plc: 'ET 200SP HA AI card reads S7 Raw 13824; PCS 7 MonAnL scales to 10.00 m with Quality = Good.',
    scada: 'Tank TK-101 level displays 10.00 m cleanly with normal trend archiving.',
    operator: 'Normal healthy baseline. Now inject physical wiring/power faults to see how each one looks on multimeter & SCADA.'
  },
  {
    id: 'open', label: 'Open Field Wire (Cut Cable)', ma: 0.0, s7: -32768, qual: 'BAD — WIRE BREAK', state: 'bad', spot: 'wire',
    plant: 'Damaged field pair between dyke JB and transmitter opens the series 2-wire circuit; current drops to 0.0 mA.',
    plc: 'Current < 3.6 mA triggers NAMUR NE43 underflow (S7 Raw -32768). AI channel sets Bad quality — NOT 0.0 m empty tank!',
    scada: 'Faceplate shows # Bad quality fault icon and raises Channel Fault alarm; last value frozen/marked invalid.',
    operator: 'Verify 24 VDC at marshalling, then disconnect field pair and inject 12 mA into AI card to prove DCS side before walking the dyke.'
  },
  {
    id: 'short', label: 'Short Circuit in Dyke JB', ma: 23.8, s7: 32767, qual: 'BAD — OVERFLOW', state: 'bad', spot: 'jb',
    plant: 'Salt-water ingress shorts + and - terminals inside the dyke JB; current spikes to barrier current limit (~23.8 mA).',
    plc: 'Current > 21.0 mA triggers NAMUR NE43 upscale overflow (S7 Raw +32767) and sets MonAnL signal quality to Bad.',
    scada: 'Red/amber Channel Fault icon (#) appears; high-level process alarm is suppressed/flagged as invalid sensor fault.',
    operator: 'Disconnect field cable at marshalling, measure loop resistance, inspect & dry dyke JB, and verify Ex gland sealing.'
  },
  {
    id: 'corrode', label: 'Corroded JB Terminal (+450 Ω)', ma: 9.4, s7: 9331, qual: 'GOOD (DRIFTED!)', state: 'warn', spot: 'jb',
    plant: 'High contact resistance at a corroded coastal terminal starves the transmitter of compliance voltage at higher mA.',
    plc: 'Because 9.4 mA is still inside 3.8–20.5 mA, PLC thinks signal is GOOD and reads a falsely low level (6.75 m instead of 10.0 m)!',
    scada: 'SCADA shows 6.75 m with NO channel fault — dangerous silent drift!',
    operator: 'Compare ATG reading against manual dip / secondary gauge, check terminal voltage at transmitter (needs ≥ 12 VDC), and clean corroded terminals.'
  },
  {
    id: 'fuse', label: 'Blown Marshalling Fuse', ma: 0.0, s7: -32768, qual: 'BAD — NO LOOP PWR', state: 'bad', spot: 'barrier',
    plant: 'Loop terminal fuse opened; 24 VDC loop supply is disconnected from the Ex-i barrier and field transmitter.',
    plc: 'AI channel sees 0.0 mA (< 3.6 mA NAMUR NE43 threshold), reports S7 Raw -32768 and Bad channel quality.',
    scada: 'Bad quality fault icon (#) and Channel Fault alarm on PCS 7 OS.',
    operator: 'Check marshalling knife-disconnect/fuse LED. Always verify there is no field short before replacing the fuse.'
  },
  {
    id: 'hart', label: 'Missing 250 Ω HART Resistance', ma: 12.0, s7: 13824, qual: 'GOOD (NO HART)', state: 'warn', spot: 'barrier',
    plant: 'Analog 4–20 mA DC current still flows normally (12.0 mA), but loop resistance is too low (< 250 Ω) for FSK HART modulation.',
    plc: 'PCS 7 still reads accurate 10.00 m level, but HART diagnostic polling and handheld communicator fail to connect.',
    scada: 'Level value is healthy, while HART device diagnostics / PDM status shows Communication Lost.',
    operator: 'Check Ex-i barrier internal resistance or insert a 250 Ω loop resistor in series when connecting a HART modem.'
  }
];

export function mountLoopFaultSim(root) {
  let activeId = 'ok';

  function render() {
    const f = LOOP_FAULTS.find(x => x.id === activeId) || LOOP_FAULTS[0];
    root.innerHTML = `
      <div class="card-head">
        <div>
          <span class="eyebrow">Simulator 5 · Instrumentation Diagnostics</span>
          <h2>4–20 mA &amp; NAMUR NE43 Loop Fault Simulator</h2>
        </div>
        <span class="badge ${f.state === 'ok' ? 'ok' : 'bad'}">${esc(f.qual)}</span>
      </div>
      <p class="meta">Inject real field electrical faults into a 2-wire 4–20 mA tank level loop and inspect multimeter mA, S7 raw count, and PCS 7 signal quality.</p>

      <div class="chips" role="group" aria-label="Inject 4-20 mA loop fault">
        ${LOOP_FAULTS.map(x => `<button type="button" class="chip${x.id === activeId ? ' active' : ''}" data-lf="${x.id}" aria-pressed="${x.id === activeId}">${esc(x.label)}</button>`).join('')}
      </div>

      <div class="ov-metrics">
        <div class="metric-pill"><span>Multimeter Current</span><strong class="mono">${fmt(f.ma, 2)} mA</strong></div>
        <div class="metric-pill"><span>Siemens S7 AI Raw</span><strong class="mono">${f.s7}</strong></div>
        <div class="metric-pill"><span>NAMUR NE43 Status</span><strong class="mono">${f.ma < 3.6 ? 'FAIL LOW (<3.6 mA)' : f.ma > 21 ? 'FAIL HIGH (>21 mA)' : 'IN BAND'}</strong></div>
        <div class="metric-pill"><span>PCS 7 MonAnL Quality</span><strong class="mono">${esc(f.qual)}</strong></div>
      </div>

      <div class="svgw sim-svg-box">
        <svg class="sim-svg" viewBox="0 0 720 155" role="img" aria-label="2-wire 4-20 mA loop circuit schematic">
          <line x1="125" y1="68" x2="595" y2="68" class="sim-pipe ${f.spot === 'wire' ? 'sim-pipe-bad' : 'sim-pipe-on'}"/>
          <line x1="125" y1="98" x2="595" y2="98" class="sim-pipe ${f.spot === 'wire' ? 'sim-pipe-bad' : 'sim-pipe-ready'}"/>

          <rect x="20" y="38" width="115" height="84" rx="10" class="sim-box"/>
          <text x="77" y="72" text-anchor="middle" class="sim-lbl">Radar LT</text>
          <text x="77" y="92" text-anchor="middle" class="sim-sub">Zone 1 (2-wire)</text>

          <rect x="215" y="38" width="120" height="84" rx="10" class="sim-box ${f.spot === 'jb' ? 'bad' : ''}"/>
          <text x="275" y="72" text-anchor="middle" class="sim-lbl">Dyke JB</text>
          <text x="275" y="92" text-anchor="middle" class="sim-sub">${f.spot === 'jb' ? '\u26A0 FAULT HERE' : 'Ex e Terminals'}</text>

          <rect x="405" y="38" width="130" height="84" rx="10" class="sim-box ${f.spot === 'barrier' ? 'bad' : ''}"/>
          <text x="470" y="72" text-anchor="middle" class="sim-lbl">Ex-i Barrier</text>
          <text x="470" y="92" text-anchor="middle" class="sim-sub">${f.spot === 'barrier' ? '\u26A0 FAULT HERE' : '24 VDC + 250 \u03A9'}</text>

          <rect x="590" y="38" width="115" height="84" rx="10" class="sim-box ${f.state === 'bad' ? 'bad' : ''}"/>
          <text x="647" y="72" text-anchor="middle" class="sim-lbl">ET 200SP AI</text>
          <text x="647" y="92" text-anchor="middle" class="sim-sub">Raw: ${f.s7}</text>

          ${f.spot === 'wire' ? '<text x="172" y="74" text-anchor="middle" class="sim-x">\u2715 CUT</text>' : ''}
        </svg>
      </div>

      ${renderFourLayer(f)}`;

    root.querySelectorAll('button[data-lf]').forEach(b => {
      on(b, 'click', () => { activeId = b.dataset.lf; render(); });
    });
  }

  render();
}

/* ---------------------------------------------------------------------------
 * SIMULATOR 6: MOV Sequence & Actuator Fault Simulator
 * ------------------------------------------------------------------------ */
export function mountMovSim(root) {
  const st = {
    pos: 0,           // 0 = closed, 100 = open
    cmd: 'STOP',      // OPEN | CLOSE | STOP
    remote: true,
    torqueFault: false,
    loseZso: false,
    monTime: 10,      // seconds
    elapsed: 0,
    monErr: false,
    timer: null,
    log: []
  };

  pushLog(st.log, 'MOV-101 closed (ZSC=1). Command Open or inject actuator faults.', 'info');

  function stopMove() {
    if (st.timer) { clearInterval(st.timer); st.timer = null; }
    st.cmd = 'STOP';
  }

  registerSimPause('mov', () => {
    if (st.timer) { clearInterval(st.timer); st.timer = null; st.cmd = 'STOP'; render(); }
  });

  function render() {
    const zsc = st.pos <= 0;
    const zso = st.pos >= 100 && !st.loseZso;
    const status = st.torqueFault
      ? ['bad', '\u26A0 TORQUE TRIP']
      : st.monErr
        ? ['bad', '\u26A0 VlvL MonDynErr TIMEOUT']
        : !st.remote
          ? ['', 'LOCAL MODE (SCADA BLOCKED)']
          : st.cmd !== 'STOP'
            ? ['', st.cmd === 'OPEN' ? 'OPENING...' : 'CLOSING...']
            : zso
              ? ['ok', '\u2714 OPEN (ZSO=1)']
              : zsc
                ? ['', 'CLOSED (ZSC=1)']
                : ['', `INTERMEDIATE (${fmt(st.pos, 0)}%)`];

    const four = {
      plant: st.torqueFault
        ? 'Actuator motor tripped on high mechanical torque (stuck gate or high differential pressure).'
        : st.pos >= 100 && st.loseZso
          ? 'Valve stem physically reached 100% open stop, but ZSO limit switch contact failed to close.'
          : !st.remote
            ? 'Field technician turned actuator selector to LOCAL — remote DCS commands are electrically isolated.'
            : `MOV stem at ${fmt(st.pos, 0)}% travel (${st.cmd === 'STOP' ? 'stationary' : 'motor driving ' + st.cmd}).`,
      plc: st.monErr
        ? `PCS 7 VlvL monitoring timer (${st.monTime} s) expired without receiving target ZSO/ZSC feedback -> MonDynErr fault latched.`
        : `VlvL monitors ZSO=${zso ? 1 : 0}, ZSC=${zsc ? 1 : 0}, Remote=${st.remote ? 1 : 0}, TorqueOK=${st.torqueFault ? 0 : 1}. Timer: ${fmt(st.elapsed, 1)} / ${st.monTime} s.`,
      scada: `Valve icon shows ${status[1]}. ${st.monErr || st.torqueFault ? 'Flashing valve fault symbol & alarm logged.' : 'Normal status indication.'}`,
      operator: st.monErr
        ? 'Check whether valve physically moved (verify ZSO limit switch) or whether MonTiDynamic timer is shorter than actual stroke time.'
        : st.torqueFault
          ? 'Do not repeatedly jog against a torque trip; check line differential pressure and dispatch mechanical maintenance.'
          : 'Try injecting "Lose ZSO Feedback" and commanding Open to observe a classic VlvL feedback timeout.'
    };

    root.innerHTML = `
      <div class="card-head">
        <div>
          <span class="eyebrow">Simulator 6 · VlvL Sequencing &amp; Timers</span>
          <h2>Motor Operated Valve (MOV) Sequence &amp; Fault Simulator</h2>
        </div>
        <span class="badge ${status[0]}">${status[1]}</span>
      </div>

      <div class="row">
        <button type="button" class="btn" id="mvOpen" ${!st.remote || st.torqueFault ? 'disabled' : ''}>Open MOV</button>
        <button type="button" class="btn ghost" id="mvClose" ${!st.remote || st.torqueFault ? 'disabled' : ''}>Close MOV</button>
        <button type="button" class="btn ghost" id="mvStop">Stop</button>
        <button type="button" class="btn ghost" id="mvReset">Reset Faults</button>
      </div>

      <div class="row">
        <label class="chk"><input type="checkbox" id="mvRem" ${st.remote ? 'checked' : ''}><span>Selector: ${st.remote ? 'REMOTE' : 'LOCAL'}</span></label>
        <label class="chk"><input type="checkbox" id="mvTorq" ${st.torqueFault ? 'checked' : ''}><span>Inject Torque Switch Trip</span></label>
        <label class="chk"><input type="checkbox" id="mvZso" ${st.loseZso ? 'checked' : ''}><span>Lose ZSO Open Feedback</span></label>
      </div>

      <div class="ov-metrics">
        <div class="metric-pill"><span>Stem Travel</span><strong class="mono">${fmt(st.pos, 0)}%</strong></div>
        <div class="metric-pill"><span>ZSO / ZSC Switches</span><strong class="mono">ZSO=${zso ? 1 : 0} | ZSC=${zsc ? 1 : 0}</strong></div>
        <div class="metric-pill"><span>VlvL Monitor Timer</span><strong class="mono">${fmt(st.elapsed, 1)}s / ${st.monTime}s</strong></div>
      </div>

      <div class="bar" role="progressbar" aria-label="MOV valve open percentage" aria-valuenow="${Math.round(st.pos)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${st.pos}%"></i></div>
      ${renderFourLayer(four)}
      <div class="sim-log"><strong>VlvL Event Log</strong><ul>${renderLogList(st.log)}</ul></div>`;

    function startTravel(dir) {
      stopMove();
      st.monErr = false;
      st.elapsed = 0;
      st.cmd = dir;
      pushLog(st.log, `VlvL command issued: ${dir}.`, 'info');
      st.timer = setInterval(() => {
        st.elapsed += 0.5;
        if (st.torqueFault || !st.remote) {
          stopMove();
          pushLog(st.log, 'Travel halted due to Torque Trip or Local mode.', 'bad');
          render();
          return;
        }
        if (dir === 'OPEN') {
          st.pos = Math.min(100, st.pos + 10);
          if (st.pos >= 100 && !st.loseZso) {
            stopMove();
            pushLog(st.log, 'MOV reached 100% OPEN — ZSO confirmed within monitoring time.', 'ok');
          } else if (st.elapsed >= st.monTime) {
            st.monErr = true;
            stopMove();
            pushLog(st.log, 'FAULT: VlvL MonDynErr! Open timeout expired without ZSO confirmation.', 'bad');
          }
        } else {
          st.pos = Math.max(0, st.pos - 10);
          if (st.pos <= 0) {
            stopMove();
            pushLog(st.log, 'MOV reached 0% CLOSED — ZSC confirmed cleanly.', 'ok');
          }
        }
        render();
      }, 280);
      render();
    }

    on($('#mvOpen', root), 'click', () => startTravel('OPEN'));
    on($('#mvClose', root), 'click', () => startTravel('CLOSE'));
    on($('#mvStop', root), 'click', () => { stopMove(); pushLog(st.log, 'Operator stopped MOV.', 'info'); render(); });
    on($('#mvRem', root), 'change', e => { st.remote = e.target.checked; render(); });
    on($('#mvTorq', root), 'change', e => {
      st.torqueFault = e.target.checked;
      if (st.torqueFault) { stopMove(); pushLog(st.log, 'FAULT INJECTED: Actuator Torque Switch Tripped!', 'bad'); }
      render();
    });
    on($('#mvZso', root), 'change', e => { st.loseZso = e.target.checked; render(); });
    on($('#mvReset', root), 'click', () => {
      stopMove(); st.torqueFault = false; st.loseZso = false; st.monErr = false; st.elapsed = 0; st.remote = true;
      pushLog(st.log, 'MOV faults cleared and reset.', 'ok');
      render();
    });
  }

  render();
}

/* ---------------------------------------------------------------------------
 * SIMULATOR 7: Duty / Standby Pump Auto-Changeover Simulator
 * ------------------------------------------------------------------------ */
export function mountPumpSim(root) {
  const st = {
    duty: 'A',
    runA: false,
    runB: false,
    tripA: false,
    tripB: false,
    suctionOk: true,
    hrsA: 1420.4,
    hrsB: 1388.2,
    autoChangeover: true,
    log: []
  };

  pushLog(st.log, 'Pump station standing by (Duty: P-101A, Standby: P-101B).', 'info');

  function evaluateStation() {
    if (!st.suctionOk) {
      if (st.runA || st.runB) pushLog(st.log, 'PROTECTIVE TRIP: Low suction pressure — both pumps stopped to prevent cavitation.', 'bad');
      st.runA = false; st.runB = false;
      return;
    }
    if (st.tripA && st.runA) {
      st.runA = false;
      pushLog(st.log, 'FAULT: Duty Pump P-101A tripped on MCC overload / loss of FbkRun!', 'bad');
      if (st.autoChangeover && !st.tripB) {
        st.runB = true;
        pushLog(st.log, 'AUTO-CHANGEOVER: Standby Pump P-101B started automatically!', 'ok');
      }
    }
    if (st.tripB && st.runB) {
      st.runB = false;
      pushLog(st.log, 'FAULT: Pump P-101B tripped on MCC overload!', 'bad');
      if (st.autoChangeover && !st.tripA) {
        st.runA = true;
        pushLog(st.log, 'AUTO-CHANGEOVER: Partner Pump P-101A started automatically!', 'ok');
      }
    }
  }

  function render() {
    evaluateStation();
    const anyRun = st.runA || st.runB;
    const flow = anyRun ? 1180 : 0;
    const press = anyRun ? 7.4 : st.suctionOk ? 1.4 : 0.2;

    const four = {
      plant: !st.suctionOk
        ? 'Low suction header pressure (0.2 bar) — running pumps would cavitate and damage mechanical seals.'
        : anyRun
          ? `Pump ${st.runA ? 'P-101A' : 'P-101B'} maintaining ${flow} m³/h at ${press} bar discharge pressure.`
          : 'Both transfer pumps stopped; header at static suction pressure.',
      plc: `Lead/Lag logic tracks Duty=${st.duty} and Auto-Changeover=${st.autoChangeover ? 'ON' : 'OFF'}. Loss of running pump FbkRun or MCC Trip DI immediately issues start to healthy standby MotL.`,
      scada: `P-101A=${st.tripA ? 'TRIP' : st.runA ? 'RUN' : 'STBY'} | P-101B=${st.tripB ? 'TRIP' : st.runB ? 'RUN' : 'STBY'}. Changeover alarm highlighted in OS banner.`,
      operator: st.tripA || st.tripB
        ? 'Verify discharge flow stabilized on the standby pump, then dispatch electrical maintenance to inspect the tripped MCC feeder before resetting.'
        : 'Start the duty pump, then click "Trip Pump A" to observe automatic standby changeover.'
    };

    root.innerHTML = `
      <div class="card-head">
        <div>
          <span class="eyebrow">Simulator 7 · MotL Lead / Lag Redundancy</span>
          <h2>Duty / Standby Pump Auto-Changeover Simulator</h2>
        </div>
        <span class="badge ${anyRun ? 'ok' : (st.tripA || st.tripB || !st.suctionOk) ? 'bad' : ''}">${anyRun ? '\u2714 HEADER PRESSURIZED' : 'STATION STOPPED'}</span>
      </div>

      <div class="row">
        <button type="button" class="btn" id="pmStart" ${!st.suctionOk ? 'disabled' : ''}>${anyRun ? 'Stop Station' : 'Start Duty Pump (' + st.duty + ')'}</button>
        <button type="button" class="btn ghost" id="pmSwap">Swap Duty (${st.duty === 'A' ? 'A \u2192 B' : 'B \u2192 A'})</button>
        <button type="button" class="btn ghost danger" id="pmTripA">${st.tripA ? 'Clear P-101A Trip' : 'Trip P-101A (MCC)'}</button>
        <button type="button" class="btn ghost danger" id="pmTripB">${st.tripB ? 'Clear P-101B Trip' : 'Trip P-101B (MCC)'}</button>
      </div>

      <div class="row">
        <label class="chk"><input type="checkbox" id="pmAuto" ${st.autoChangeover ? 'checked' : ''}><span>Auto-Changeover Enabled</span></label>
        <label class="chk"><input type="checkbox" id="pmSuc" ${!st.suctionOk ? 'checked' : ''}><span>Inject Low Suction Trip</span></label>
      </div>

      <div class="ov-metrics">
        <div class="metric-pill"><span>P-101A (${st.duty === 'A' ? 'DUTY' : 'STBY'})</span><strong class="mono">${st.tripA ? '\u26A0 TRIPPED' : st.runA ? '\u2714 RUNNING' : 'STOPPED'} (${fmt(st.hrsA, 1)} h)</strong></div>
        <div class="metric-pill"><span>P-101B (${st.duty === 'B' ? 'DUTY' : 'STBY'})</span><strong class="mono">${st.tripB ? '\u26A0 TRIPPED' : st.runB ? '\u2714 RUNNING' : 'STOPPED'} (${fmt(st.hrsB, 1)} h)</strong></div>
        <div class="metric-pill"><span>Header Flow / Pressure</span><strong class="mono">${flow} m&sup3;/h · ${fmt(press, 1)} bar</strong></div>
      </div>

      ${renderFourLayer(four)}
      <div class="sim-log"><strong>Pump Station Event Log</strong><ul>${renderLogList(st.log)}</ul></div>`;

    on($('#pmStart', root), 'click', () => {
      if (anyRun) {
        st.runA = false; st.runB = false;
        pushLog(st.log, 'Operator stopped pump station.', 'info');
      } else {
        if (st.duty === 'A' && !st.tripA) { st.runA = true; st.hrsA += 0.1; pushLog(st.log, 'Started Duty Pump P-101A.', 'ok'); }
        else if (st.duty === 'B' && !st.tripB) { st.runB = true; st.hrsB += 0.1; pushLog(st.log, 'Started Duty Pump P-101B.', 'ok'); }
        else if (!st.tripB) { st.runB = true; pushLog(st.log, 'Duty A faulted -> started Standby P-101B.', 'warn'); }
        else if (!st.tripA) { st.runA = true; pushLog(st.log, 'Duty B faulted -> started Standby P-101A.', 'warn'); }
        else pushLog(st.log, 'Cannot start: both pumps are tripped.', 'bad');
      }
      render();
    });

    on($('#pmSwap', root), 'click', () => {
      st.duty = st.duty === 'A' ? 'B' : 'A';
      pushLog(st.log, `Duty selector switched to P-101${st.duty} for run-hour balancing.`, 'info');
      render();
    });

    on($('#pmTripA', root), 'click', () => { st.tripA = !st.tripA; if (!st.tripA) pushLog(st.log, 'P-101A MCC trip reset.', 'ok'); render(); });
    on($('#pmTripB', root), 'click', () => { st.tripB = !st.tripB; if (!st.tripB) pushLog(st.log, 'P-101B MCC trip reset.', 'ok'); render(); });
    on($('#pmAuto', root), 'change', e => { st.autoChangeover = e.target.checked; render(); });
    on($('#pmSuc', root), 'change', e => { st.suctionOk = !e.target.checked; render(); });
  }

  render();
}
