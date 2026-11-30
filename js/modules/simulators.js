import { $, $$, on, esc } from '../core/dom.js';
import { pauseAllSims } from '../sim/helpers.js';
import { mountTransferSim, mountOverfillSim } from '../sim/ops.js';
import { mountAplSim, mountCeSim } from '../sim/control.js';
import { mountLoopFaultSim, mountMovSim, mountPumpSim } from '../sim/field.js';
import { mountPidSim, mountScanSim, mountRadarSim } from '../sim/advanced.js';

export const SIM_META = [
  { id: 'mrp', label: 'Network & MRP Ring', group: 'Redundancy', desc: 'Interactive 9-node PCS 7 topology with MRP ring break, OS Server A, and CPU A failover.' },
  { id: 'transfer', label: '1. Tank Transfer', group: 'Operations', desc: 'SFC route line-up, MOV permissives, API RP 2003 fill velocity, and HH auto-abort.', mount: mountTransferSim },
  { id: 'overfill', label: '2. Overfill / SIS ESD', group: 'Operations', desc: 'BPCS radar freeze vs. independent SIL-2 LSHH overfill trip protection.', mount: mountOverfillSim },
  { id: 'apl', label: '3. PCS 7 APL Faceplate', group: 'Control Logic', desc: 'Interactive MonAnL/VlvL/MotL/PIDConL pins, interlocks, and Bad signal quality.', mount: mountAplSim },
  { id: 'ce', label: '4. C&E Matrix', group: 'Control Logic', desc: 'Click any hazard Cause to trace every valve closure, pump trip, and alarm Effect.', mount: mountCeSim },
  { id: 'loopfault', label: '5. 4–20 mA Loop Faults', group: 'Field & I/O', desc: 'Inject wire break, JB short, corrosion, blown fuse, or missing 250 Ω HART resistance.', mount: mountLoopFaultSim },
  { id: 'mov', label: '6. MOV Sequence', group: 'Field & I/O', desc: 'Open/Close/Stop actuator control, local/remote lock, torque trip, and VlvL timeout.', mount: mountMovSim },
  { id: 'pump', label: '7. Duty / Standby Pump', group: 'Field & I/O', desc: 'Lead/lag run-hour balancing, MCC overload trip, and automatic standby cut-in.', mount: mountPumpSim },
  { id: 'pid', label: '8. PID Tuning Sandbox', group: 'Advanced', desc: 'Live FOPDT process trend canvas with Kp/Ti/Td sliders, disturbance, and Auto/Manual.', mount: mountPidSim },
  { id: 'scan', label: '9. S7-410-H Scan Cycle', group: 'Advanced', desc: 'Step through PII -> OB1/OB3x -> Dual Sync Fiber -> PIQ with CPU/sync failover.', mount: mountScanSim },
  { id: 'radar', label: '10. Radar ATG Echo', group: 'Advanced', desc: 'Tank cross-section showing ullage/innage, ref height error, water bottom, and false echo.', mount: mountRadarSim }
];

let activeSim = 'mrp';
const mounted = new Set(['mrp']);

export function openSimulator(simId) {
  const found = SIM_META.find(s => s.id === simId) || SIM_META[0];
  activeSim = found.id;
  pauseAllSims(activeSim);

  const mrpWrap = $('#simPanelMrp');
  const stage = $('#simStage');
  if (mrpWrap) mrpWrap.hidden = activeSim !== 'mrp';

  if (stage) {
    stage.hidden = activeSim === 'mrp';
    if (activeSim !== 'mrp') {
      let panel = $(`#simPane_${activeSim}`, stage);
      if (!panel) {
        panel = document.createElement('div');
        panel.id = `simPane_${activeSim}`;
        panel.className = 'card sim-pane';
        stage.appendChild(panel);
      }
      $$('.sim-pane', stage).forEach(p => { p.hidden = p.id !== `simPane_${activeSim}`; });
      if (!mounted.has(activeSim) && typeof found.mount === 'function') {
        found.mount(panel);
        mounted.add(activeSim);
      }
    }
  }

  $$('#simTabs button[data-sim]').forEach(b => {
    const onTab = b.dataset.sim === activeSim;
    b.classList.toggle('active', onTab);
    b.setAttribute('aria-pressed', String(onTab));
  });
}

export function initSimulators() {
  const bar = $('#simTabs');
  if (bar) {
    bar.innerHTML = SIM_META.map(
      s => `<button type="button" class="chip${s.id === activeSim ? ' active' : ''}" data-sim="${s.id}" aria-pressed="${s.id === activeSim}">${esc(s.label)}</button>`
    ).join('');
    on(bar, 'click', e => {
      const b = e.target.closest('button[data-sim]');
      if (b) openSimulator(b.dataset.sim);
    });
  }

  /* Battery-safe animation lifecycle guard */
  on(document, 'visibilitychange', () => {
    if (document.visibilityState === 'hidden') pauseAllSims();
  });
  on(window, 'hashchange', () => {
    const h = (location.hash || '').slice(1).split('?')[0].toLowerCase();
    if (h !== 'architecture' && h !== 'simulators') pauseAllSims();
  });

  openSimulator('mrp');
}
