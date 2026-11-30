export const CAPSTONE_DOMAINS = [
  { id: 'tank', name: 'Tank Farm & Custody', level: 1 },
  { id: 'inst', name: 'Instrumentation & Ex', level: 2 },
  { id: 'pcs7', name: 'PCS 7, S7-410-H & APL', level: 4 },
  { id: 'net', name: 'Networking, MRP & OT Sec', level: 6 },
  { id: 'safe', name: 'Safety (SIL-2) & Commissioning', level: 8 }
];

export const CAPSTONE_BANK = [
  /* Domain 1: Tank Farm & Custody (5) */
  {
    d: 'tank',
    q: 'Why must Gross Observed Volume (GOV) be multiplied by a Volume Correction Factor (VCF) in Fujairah custody transfers?',
    opts: ['Because radar gauges only read in feet', 'Hydrocarbon liquid expands at high ambient temperatures and must be standardized to 15 °C / 60 °F', 'To deduct tank roof weight only'],
    a: 1,
    exp: 'Per API MPMS Ch. 11.1, thermal expansion shifts observed volume significantly in UAE heat; VCF standardizes GOV to GSV.'
  },
  {
    d: 'tank',
    q: 'What is the difference between ullage and innage on a hydrocarbon storage tank?',
    opts: ['Ullage is liquid depth; innage is empty vapor space', 'Ullage is empty space from liquid surface to reference point; innage is liquid depth from bottom datum', 'Both mean the exact same measurement'],
    a: 1,
    exp: 'Innage measures liquid height from the tank datum plate; ullage measures empty headspace above the liquid.'
  },
  {
    d: 'tank',
    q: 'Why should an engineer never rely on a simple cylindrical formula (πr²h) for final custody transfer billing?',
    opts: ['Cylindrical math ignores deadwood, bottom slope, shell thermal expansion, and certified strapping table increments', 'SCADA cannot multiply by pi', 'It only works for water tanks'],
    a: 0,
    exp: 'Real tanks require calibrated strapping tables (API MPMS Ch. 2.2A) that account for internal deadwood and geometry.'
  },
  {
    d: 'tank',
    q: 'If a crude oil has an API gravity of 39.5 °API, how does its density compare to fresh water?',
    opts: ['Heavier than water (SG > 1.0)', 'Lighter than water (SG ~0.827), so free water settles at the tank bottom', 'Identical to water (SG = 1.0)'],
    a: 1,
    exp: 'SG = 141.5 / (39.5 + 131.5) ≈ 0.8275, meaning hydrocarbon floats above any free water bottom.'
  },
  {
    d: 'tank',
    q: 'During initial fill of a crude tank before the floating roof floats, what linear pipe velocity limit is typically enforced per API RP 2003?',
    opts: ['Up to 5.0 m/s', '1.0 m/s or less to minimize electrostatic charge buildup', 'Velocity does not affect static charge'],
    a: 1,
    exp: 'Limiting initial fill velocity to ≤ 1.0 m/s reduces electrostatic generation until the inlet nozzle is submerged and the roof floats.'
  },

  /* Domain 2: Instrumentation & Ex (5) */
  {
    d: 'inst',
    q: 'Under NAMUR NE43, what does a 4–20 mA signal reading 3.1 mA indicate?',
    opts: ['Normal low tank level', 'A transmitter or wiring failure (underflow < 3.6 mA)', 'The loop is in HART burst mode'],
    a: 1,
    exp: 'NAMUR NE43 reserves < 3.6 mA and > 21.0 mA strictly for hardware/sensor failure diagnostics.'
  },
  {
    d: 'inst',
    q: 'What Siemens S7 analog raw integer count corresponds to 12.0 mA (50% span) on a healthy 4–20 mA channel?',
    opts: ['10000', '13824', '27648'],
    a: 1,
    exp: 'Siemens S7 analog cards map 4–20 mA to 0–27648, so 50% (12.0 mA) equals 13824.'
  },
  {
    d: 'inst',
    q: 'Why does a HART handheld communicator fail to connect on a 4–20 mA loop that otherwise reads a stable 12.0 mA?',
    opts: ['The transmitter is powered off', 'Total loop resistance is below the ~250 Ω required for HART FSK modulation', '4–20 mA and HART cannot share one pair'],
    a: 1,
    exp: 'HART digital FSK signals require roughly 250 Ω of loop resistance to develop a readable voltage swing.'
  },
  {
    d: 'inst',
    q: 'Where should the shield drain wire of an intrinsically safe (Ex ia) 4–20 mA cable normally be grounded?',
    opts: ['At both the tank roof transmitter and the control room marshalling cabinet', 'At one end only (typically the marshalling cabinet IS earth bar) to avoid ground loops', 'Never grounded anywhere'],
    a: 1,
    exp: 'Single-point grounding at the marshalling earth bar prevents circulating ground-loop currents and noise.'
  },
  {
    d: 'inst',
    q: 'On a 32 m diameter storage tank, a +10 mm error in radar ATG configured Reference Height produces approximately how much volume error?',
    opts: ['~0.1 m³', '~8.0 m³', '~800 m³'],
    a: 1,
    exp: 'Area = π × 16² ≈ 804.2 m²; 0.010 m × 804.2 m² ≈ 8.04 m³ — demonstrating why manual hand-dip verification is critical.'
  },

  /* Domain 3: PCS 7, S7-410-H & APL (5) */
  {
    d: 'pcs7',
    q: 'Why must the two optical synchronization fibers connecting S7-410-H CPU A and CPU B be routed along separate physical paths?',
    opts: ['To prevent a single mechanical damage event from cutting both sync links and breaking redundancy', 'Because optical fibers interfere with each other', 'To double the PLC scan speed'],
    a: 0,
    exp: 'Separate routing guarantees single-fault tolerance so one accidental cut leaves the second sync link intact.'
  },
  {
    d: 'pcs7',
    q: 'In PCS 7 APL, what is the difference between a block’s Permit input and its Protect input?',
    opts: ['Permit blocks starting an idle device; Protect trips a running device on a hazard and typically requires reset', 'Permit is for valves and Protect is for pumps only', 'There is no difference'],
    a: 0,
    exp: 'Permissives prevent unsafe starts (e.g., closed discharge MOV); Protective interlocks shut down active equipment on dangerous conditions.'
  },
  {
    d: 'pcs7',
    q: 'A tank inlet MOV physically reaches open, yet PCS 7 VlvL raises a MonDynErr fault after 10 seconds. What should you check first?',
    opts: ['Reinstall Windows on the OS Server', 'Check the ZSO open limit switch feedback DI and confirm VlvL MonTiDynamic exceeds actual valve stroke time', 'Replace the S7-410-H CPU'],
    a: 1,
    exp: 'MonDynErr triggers when expected position feedback (ZSO/ZSC) does not arrive before the configured dynamic monitoring timer expires.'
  },
  {
    d: 'pcs7',
    q: 'What happens to historical trend data when OS Server A goes offline in a healthy redundant PCS 7 OS pair and later recovers?',
    opts: ['All historical data during the outage is permanently lost', 'OS Server B continues archiving and Server A automatically backfills the archive gap via the redundancy link', 'Operators must re-enter values manually'],
    a: 1,
    exp: 'Redundant PCS 7 OS servers synchronize archives on recovery so clients see continuous trends.'
  },
  {
    d: 'pcs7',
    q: 'Why do ISA-18.2 alarm philosophies apply hysteresis (deadband) to PCS 7 MonAnL level alarms?',
    opts: ['To stop noisy signals near a setpoint from rapidly raising and clearing chattering alarms', 'To delay critical ESD trips by 10 minutes', 'To hide transmitter faults'],
    a: 0,
    exp: 'Proper hysteresis creates a clean reset margin below high limits (and above low limits), preventing alarm floods.'
  },

  /* Domain 4: Industrial Networking, MRP & OT Security (5) */
  {
    d: 'net',
    q: 'What is the maximum standard recovery time for a healthy PROFINET MRP fiber ring after a single cable break?',
    opts: ['200 ms or less', '5 seconds', '30 seconds'],
    a: 0,
    exp: 'MRP (Media Redundancy Protocol) reconfigures ring traffic in ≤ 200 ms with one Ring Manager and up to ~50 ring devices.'
  },
  {
    d: 'net',
    q: 'How does PRP (IEC 62439-3) differ from an MRP ring in recovery time?',
    opts: ['PRP is slower than MRP', 'PRP sends duplicate frames over two independent parallel networks for zero-millisecond seamless failover', 'PRP only works on RS-485 cables'],
    a: 1,
    exp: 'Parallel Redundancy Protocol (PRP) provides 0 ms bump-less switchover across LAN A and LAN B for PRP-capable endpoints.'
  },
  {
    d: 'net',
    q: 'You replace a failed ET 200SP HA interface module on PROFINET and link LEDs are green, but the S7-410-H still reports Station Not Found. What is the most common cause?',
    opts: ['Wrong cable color', 'The replacement module does not yet have its configured PROFINET Device Name assigned', 'Missing Modbus parity bit'],
    a: 1,
    exp: 'PROFINET IO controllers identify devices by PROFINET Device Name before assigning IP parameters.'
  },
  {
    d: 'net',
    q: 'An OTDR trace on a coastal Fujairah dyke fiber link shows 2.4 dB excess loss at a patch panel connector. What is the first field action?',
    opts: ['Replace the entire buried fiber cable immediately', 'Inspect under a fiber scope and clean both connector ferrules to remove coastal salt and sand dust', 'Increase transmitter voltage'],
    a: 1,
    exp: 'Contaminated end-faces are the leading cause of high optical attenuation in dusty, coastal oil terminals.'
  },
  {
    d: 'net',
    q: 'Under IEC 62443 Purdue-model OT cybersecurity, how should corporate ERP systems (Level 4) access tank custody data from PCS 7 (Level 2)?',
    opts: ['Plug corporate laptops directly into the Plant Bus switch', 'Route read-only OPC UA / Historian exports through a firewalled Level 3.5 OT DMZ', 'Disable all switch passwords for convenience'],
    a: 1,
    exp: 'A segmented Level 3.5 OT DMZ prevents direct IT-to-OT routing while safely serving read-only custody data.'
  },

  /* Domain 5: Safety (SIL-2) & Commissioning (5) */
  {
    d: 'safe',
    q: 'If a tank’s BPCS radar ATG freezes during high-rate receiving, what prevents a catastrophic overfill?',
    opts: ['Waiting for the operator to check the screen later', 'An independent SIL-2 LSHH level switch wired through a separate SIS logic solver to close the ESD inlet valve', 'Disabling the LAHH alarm'],
    a: 1,
    exp: 'API 2350 and IEC 61511 mandate independent overfill protection layers so a BPCS failure cannot blind safety shutdown.'
  },
  {
    d: 'safe',
    q: 'When verifying API 2350 overfill margin above LSHH, what dynamic factor must be accounted for in addition to detection delay?',
    opts: ['Only the tank paint color', 'The full ESD valve closure stroke time at maximum possible inflow rate', 'Only the ambient wind direction'],
    a: 1,
    exp: 'Product continues entering the tank throughout detection, logic solving, and full MOV/ESD closure stroke time.'
  },
  {
    d: 'safe',
    q: 'During Phase 4 FAT of an MRP fiber ring, which segments must be disconnected and timed?',
    opts: ['Only one convenient patch cord next to the rack', 'Every ring segment in turn, confirming ≤ 200 ms recovery and SINEMA NMS linkDown/linkUp traps', 'None — software simulation is sufficient'],
    a: 1,
    exp: 'Testing every segment proves there are no misconfigured ports, single points of failure, or silent NMS trap gaps.'
  },
  {
    d: 'safe',
    q: 'Before performing outdoor 4–20 mA loop checks inside a Fujairah hydrocarbon tank dyke, what is strictly mandatory?',
    opts: ['A valid Permit to Work (PTW), required gas test, PPE, and Ex-rated test instruments', 'A casual phone call to the control room', 'Only a safety helmet'],
    a: 0,
    exp: 'No permit means no work — hazardous-area field work always requires formal PTW, gas clearance, PPE, and Ex-rated tools.'
  },
  {
    d: 'safe',
    q: 'Which commissioning deliverable must be verified before signing final Phase 6 SAT handover?',
    opts: ['Zero open Category A punch items, verified custody reconciliation, as-builts, and a proven backup restore test', 'Leaving simulation flags enabled for future tests', 'Verbal agreement without backups'],
    a: 0,
    exp: 'Closing all Cat-A blockers and proving that ES/OS/Historian/switch backups actually restore cleanly protects long-term plant operations.'
  }
];
