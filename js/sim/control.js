import { $, on, esc } from '../core/dom.js';
import { download } from '../core/export.js';
import { renderFourLayer } from './helpers.js';

/* ---------------------------------------------------------------------------
 * SIMULATOR 3: PCS 7 APL Faceplate & CFC Signal-Flow Explorer
 * ------------------------------------------------------------------------ */
export function mountAplSim(root) {
  const st = {
    block: 'MotL',
    permit: true,
    intlock: true,
    protect: true,
    fbk: true,
    badQual: false,
    autoMode: true,
    cmdRun: false
  };

  function render() {
    const blocked = !st.permit || !st.intlock || !st.protect || st.badQual;
    const running = st.cmdRun && !blocked && st.fbk;
    const fbkErr = st.cmdRun && !blocked && !st.fbk;
    const blockTitles = {
      MotL: 'MotL — Transfer Pump P-101A',
      VlvL: 'VlvL — Tank Inlet MOV-101',
      MonAnL: 'MonAnL — Tank Level TK101_LT_001',
      PIDConL: 'PIDConL — Header Pressure PIC-201'
    };

    const statusBadge = st.badQual
      ? ['bad', '\u26A0 BAD SIGNAL QUALITY (16#00)']
      : !st.protect
        ? ['bad', '\u26A0 PROTECT TRIP ACTIVE']
        : fbkErr
          ? ['bad', '\u26A0 FEEDBACK MONITORING FAULT']
          : !st.intlock
            ? ['bad', 'INTERLOCKED (STOPPED)']
            : !st.permit
              ? ['', 'START PERMIT MISSING']
              : running
                ? ['ok', st.block === 'VlvL' ? '\u2714 OPEN' : '\u2714 RUNNING']
                : ['', st.block === 'VlvL' ? 'CLOSED' : 'STOPPED / READY'];

    const four = {
      plant: st.badQual
        ? 'Field transmitter/I/O module reporting wire break or NAMUR NE43 fault.'
        : !st.protect
          ? 'Protective hazard (e.g., High-High pressure, motor overload, or ESD) is active in the plant.'
          : fbkErr
            ? 'Controller energized output command, but MCC auxiliary contact / valve ZSO limit switch did not confirm.'
            : running
              ? 'Field equipment is physically operating with healthy status feedback.'
              : 'Equipment is stationary in its safe de-energized state.',
      plc: `PCS 7 ${st.block} evaluates pins every OB3x cycle: Permit=${st.permit ? 1 : 0}, Intlock=${st.intlock ? 1 : 0}, Protect=${st.protect ? 1 : 0}, Fbk=${st.fbk ? 1 : 0}, Quality=${st.badQual ? 'Bad' : 'Good'}.`,
      scada: `OS faceplate shows ${statusBadge[1]} in ${st.autoMode ? 'AUTO' : 'MANUAL'} mode. ${blocked ? 'Start/Open button is locked with a padlock symbol.' : 'Operator commands enabled.'}`,
      operator: !st.protect
        ? 'Open the Faceplate Interlock view, trace the tripped Protect pin back to the signed C&E matrix, clear the field fault, then Reset.'
        : fbkErr
          ? 'Check MCC breaker/local-remote switch and field feedback wiring (FbkRun / ZSO) before retrying.'
          : 'Toggle any CFC pin below to see how PCS 7 APL blocks translate field wiring into faceplate states.'
    };

    root.innerHTML = `
      <div class="card-head">
        <div>
          <span class="eyebrow">Simulator 3 · PCS 7 Advanced Process Library</span>
          <h2>PCS 7 APL Faceplate &amp; CFC Interlock Explorer</h2>
        </div>
        <span class="badge ${statusBadge[0]}">${statusBadge[1]}</span>
      </div>
      <p class="meta">See how CFC block pins (<code class="mono">Permit</code>, <code class="mono">Intlock</code>, <code class="mono">Protect</code>, <code class="mono">Fbk</code>, <code class="mono">Quality</code>) drive PCS 7 OS operator faceplates.</p>

      <div class="chips" role="group" aria-label="Select PCS 7 APL block">
        ${['MotL', 'VlvL', 'MonAnL', 'PIDConL'].map(b => `<button type="button" class="chip${st.block === b ? ' active' : ''}" data-apl="${b}" aria-pressed="${st.block === b}">${b}</button>`).join('')}
      </div>

      <div class="apl-grid">
        <div class="sub-panel">
          <h3>CFC Input Pins (1 = Healthy / OK)</h3>
          <div class="stack">
            <label class="chk"><input type="checkbox" id="apPermit" ${st.permit ? 'checked' : ''}><span>Permit = ${st.permit ? '1 (Start Allowed)' : '0 (Start Blocked)'}</span></label>
            <label class="chk"><input type="checkbox" id="apIntlk" ${st.intlock ? 'checked' : ''}><span>Intlock = ${st.intlock ? '1 (No Process Lock)' : '0 (Process Interlock Active)'}</span></label>
            <label class="chk"><input type="checkbox" id="apProt" ${st.protect ? 'checked' : ''}><span>Protect = ${st.protect ? '1 (No Safety Trip)' : '0 (Protective Trip Latched!)'}</span></label>
            <label class="chk"><input type="checkbox" id="apFbk" ${st.fbk ? 'checked' : ''}><span>Field Feedback (FbkRun / ZSO) = ${st.fbk ? '1 (Confirmed)' : '0 (Missing)'}</span></label>
            <label class="chk"><input type="checkbox" id="apBad" ${st.badQual ? 'checked' : ''}><span>Inject Bad Signal Quality (NAMUR Fault)</span></label>
          </div>
        </div>

        <div class="sub-panel apl-fp">
          <div class="card-head">
            <strong class="mono">${esc(blockTitles[st.block])}</strong>
            <span class="tag">${st.autoMode ? 'AUTO' : 'MANUAL'}</span>
          </div>
          <div class="fp-screen">
            <div class="fp-icon ${statusBadge[0]}">${st.block === 'MonAnL' ? (st.badQual ? '# BAD' : '14.20 m') : st.block === 'PIDConL' ? (st.badQual ? '# BAD' : 'SP 6.5 bar') : running ? '\u25B6 RUN' : '\u25A0 STOP'}</div>
            <div class="fp-locks">
              <span class="tag">${st.permit ? '\u2714 Permit' : '\uD83D\uDD12 Permit'}</span>
              <span class="tag">${st.intlock ? '\u2714 Intlk' : '\uD83D\uDD12 Intlk'}</span>
              <span class="tag">${st.protect ? '\u2714 Protect' : '\u26A0 TRIP'}</span>
            </div>
          </div>
          <div class="row">
            <button type="button" class="btn" id="apCmd" ${blocked ? 'disabled' : ''}>${st.cmdRun ? (st.block === 'VlvL' ? 'Close' : 'Stop') : (st.block === 'VlvL' ? 'Open' : 'Start')}</button>
            <button type="button" class="btn ghost" id="apMode">Switch to ${st.autoMode ? 'Manual' : 'Auto'}</button>
            <button type="button" class="btn ghost" id="apReset">Reset Pins</button>
          </div>
        </div>
      </div>

      ${renderFourLayer(four)}`;

    root.querySelectorAll('button[data-apl]').forEach(b => {
      on(b, 'click', () => { st.block = b.dataset.apl; render(); });
    });
    on($('#apPermit', root), 'change', e => { st.permit = e.target.checked; render(); });
    on($('#apIntlk', root), 'change', e => { st.intlock = e.target.checked; if (!st.intlock) st.cmdRun = false; render(); });
    on($('#apProt', root), 'change', e => { st.protect = e.target.checked; if (!st.protect) st.cmdRun = false; render(); });
    on($('#apFbk', root), 'change', e => { st.fbk = e.target.checked; render(); });
    on($('#apBad', root), 'change', e => { st.badQual = e.target.checked; if (st.badQual) st.cmdRun = false; render(); });
    on($('#apCmd', root), 'click', () => { st.cmdRun = !st.cmdRun; render(); });
    on($('#apMode', root), 'click', () => { st.autoMode = !st.autoMode; render(); });
    on($('#apReset', root), 'click', () => {
      st.permit = true; st.intlock = true; st.protect = true; st.fbk = true; st.badQual = false; st.cmdRun = false;
      render();
    });
  }

  render();
}

/* ---------------------------------------------------------------------------
 * SIMULATOR 4: Interactive Cause & Effect (C&E) Matrix Simulator
 * ------------------------------------------------------------------------ */
const CE_EFFECTS = [
  { id: 'e1', tag: 'TK101_ESD_IN', label: 'Close TK-101 ESD Valve' },
  { id: 'e2', tag: 'TK101_MOV_IN', label: 'Close TK-101 Inlet MOV' },
  { id: 'e3', tag: 'P101A/B_STOP', label: 'Trip Transfer Pumps' },
  { id: 'e4', tag: 'JTY_ESD_VLV', label: 'Close Jetty ESD Valve' },
  { id: 'e5', tag: 'OS_CRIT_ALM', label: 'OS Critical Alarm' },
  { id: 'e6', tag: 'F&G_BEACON', label: 'Sound Dyke Beacon/Siren' }
];

const CE_CAUSES = [
  { id: 'c1', layer: 'SIL-2 SIS', tag: 'TK101_LSHH_001', label: 'TK-101 Independent High-High Switch', effects: { e1: 'TRIP', e2: 'CLOSE', e3: 'TRIP', e5: 'CRIT' } },
  { id: 'c2', layer: 'PCS 7 BPCS', tag: 'TK101_LAHH_001', label: 'TK-101 Radar ATG High-High Alarm', effects: { e2: 'CLOSE', e3: 'STOP', e5: 'CRIT' } },
  { id: 'c3', layer: 'SIL-2 SIS', tag: 'JTY_ESD_PB01', label: 'Jetty Emergency Shutdown Pushbutton', effects: { e1: 'TRIP', e2: 'CLOSE', e3: 'TRIP', e4: 'TRIP', e5: 'CRIT', e6: 'ON' } },
  { id: 'c4', layer: 'Fire & Gas', tag: 'DYK_GD_2oo3', label: 'Dyke Combustible Gas Confirmed (2oo3)', effects: { e1: 'TRIP', e2: 'CLOSE', e3: 'TRIP', e4: 'TRIP', e5: 'CRIT', e6: 'ON' } },
  { id: 'c5', layer: 'PCS 7 BPCS', tag: 'HDR_PAHH_201', label: 'Transfer Header Pressure High-High', effects: { e3: 'STOP', e5: 'HIGH' } },
  { id: 'c6', layer: 'MCC / BPCS', tag: 'P101A_OL_TRIP', label: 'Duty Pump P-101A Overload Trip', effects: { e5: 'HIGH' } }
];

export function mountCeSim(root) {
  let activeCauseId = CE_CAUSES[0].id;

  function render() {
    const cause = CE_CAUSES.find(c => c.id === activeCauseId) || CE_CAUSES[0];
    const activeEffs = CE_EFFECTS.filter(e => cause.effects[e.id]);

    const four = {
      plant: `Initiating event: ${cause.label} (${cause.tag}). Affected field devices move immediately to their fail-safe state.`,
      plc: `${cause.layer} executes signed C&E row: ${activeEffs.map(e => `${e.tag}=${cause.effects[e.id]}`).join(', ')}.`,
      scada: `First-out trip indicator highlights ${cause.tag}; ${activeEffs.length} downstream effects change state and log to Alarm Archive.`,
      operator: 'Verify every highlighted Effect reached its physical safe state (confirm ZSC closed / pump stopped) before clearing the cause.'
    };

    root.innerHTML = `
      <div class="card-head">
        <div>
          <span class="eyebrow">Simulator 4 · Interlock Traceability</span>
          <h2>Interactive Cause &amp; Effect (C&amp;E) Matrix Simulator</h2>
        </div>
        <button type="button" class="btn ghost" id="ceExport">Export C&amp;E JSON</button>
      </div>
      <p class="meta">Click any Cause row below to trace every triggered valve closure, pump trip, and SCADA alarm across BPCS and SIL-2 SIS layers.</p>

      <div class="tw">
        <table class="ce-table">
          <thead>
            <tr>
              <th scope="col">Initiating Cause (Click Row)</th>
              <th scope="col">Layer</th>
              ${CE_EFFECTS.map(e => `<th scope="col" title="${esc(e.label)}"><span class="mono">${esc(e.tag)}</span></th>`).join('')}
            </tr>
          </thead>
          <tbody>
            ${CE_CAUSES.map(c => {
              const onRow = c.id === activeCauseId;
              return `<tr class="ce-row${onRow ? ' active' : ''}" data-cause="${c.id}" tabindex="0" role="button" aria-pressed="${onRow}">
                <td><strong>${esc(c.label)}</strong><div class="mono meta">${esc(c.tag)}</div></td>
                <td><span class="tag">${esc(c.layer)}</span></td>
                ${CE_EFFECTS.map(e => {
                  const val = c.effects[e.id] || '';
                  return `<td class="ce-cell${val ? ' hit' : ''}">${val ? `<span class="badge ${onRow ? 'bad' : ''}">${esc(val)}</span>` : '—'}</td>`;
                }).join('')}
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>

      ${renderFourLayer(four)}`;

    root.querySelectorAll('tr[data-cause]').forEach(tr => {
      on(tr, 'click', () => { activeCauseId = tr.dataset.cause; render(); });
      on(tr, 'keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          activeCauseId = tr.dataset.cause;
          render();
        }
      });
    });

    on($('#ceExport', root), 'click', () => {
      download('fujairah-ce-matrix-sample.json', JSON.stringify({ note: 'Educational sample C&E matrix', effects: CE_EFFECTS, causes: CE_CAUSES }, null, 2), 'application/json');
    });
  }

  render();
}
