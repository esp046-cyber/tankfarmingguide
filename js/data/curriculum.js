export const PATHWAY = [
  {
    lvl: 1,
    title: 'Tank Farm Fundamentals',
    tag: 'Operations & Layout',
    est: '10 min',
    summary: 'How hydrocarbon storage terminals receive, store, blend, and dispatch product safely.',
    points: [
      'Tank types: fixed-roof tanks (heavier fuels, pressure/vacuum breathers) vs. external/internal floating-roof tanks (crude/naphtha to cut vapor loss).',
      'Bunds (dykes) provide secondary containment around tank groups; cables crossing dykes need mechanical protection and sealed glands.',
      'Ullage is empty space from liquid surface to reference height; innage is liquid depth from tank datum plate.',
      'Custody transfer reconciles Automatic Tank Gauge (ATG) volumes against calibrated strapping tables and ship/pipeline figures.'
    ],
    action: { label: 'Try Tank Volume & API Calcs', route: '#calculators', calc: 'cTank' },
    check: {
      q: 'What is the main reason floating roofs are used on crude and naphtha storage tanks?',
      opts: ['To increase tank shell height', 'To minimize hydrocarbon vapor space and evaporation losses', 'To eliminate the need for level sensors'],
      ans: 1,
      exp: 'Floating roofs rest on the liquid surface, minimizing vapor space and reducing flammable emissions.'
    }
  },
  {
    lvl: 2,
    title: 'Instrumentation Fundamentals',
    tag: 'Field Devices & Ex',
    est: '15 min',
    summary: 'Radar ATG, multi-spot RTDs, independent overfill switches, 4–20 mA, HART, and hazardous area protection.',
    points: [
      '4–20 mA live-zero signaling lets the DCS distinguish 0% process level (4 mA) from a broken wire (0 mA).',
      'NAMUR NE43 defines valid measurement as 3.8–20.5 mA and device/wiring fault as < 3.6 mA or > 21.0 mA.',
      'HART overlays digital diagnostics on 4–20 mA loops and requires ~250 Ω total loop resistance.',
      'Hazardous area Zone 1/2 instruments use Ex ia (intrinsically safe via galvanic barriers) or Ex d (flameproof enclosures) — always verify certificates before installation.'
    ],
    action: { label: 'Open 5-Point Calibration Sheet', route: '#calculators', calc: 'cCal' },
    check: {
      q: 'During a loop check, the calibrator reads 21.6 mA. How should the PCS 7 analog channel treat it under NAMUR NE43?',
      opts: ['As a normal 110% tank level', 'As a hardware/sensor fault (Bad quality)', 'As an empty tank'],
      ans: 1,
      exp: 'Current above 21.0 mA signals a NAMUR NE43 upscale failure, raising a channel fault rather than a false high reading.'
    }
  },
  {
    lvl: 3,
    title: 'PLC & DCS Fundamentals',
    tag: 'I/O, Scan & Safety',
    est: '15 min',
    summary: 'How signals travel from marshalling panels to Remote I/O, cyclic scans, and strict BPCS vs. SIS separation.',
    points: [
      'PLC/AS scan cycle: Read Process Image Inputs (PII) → Execute cyclic logic (OB1 / OB3x timed interrupts) → Write Process Image Outputs (PIQ).',
      'Analog inputs on Siemens S7 scale 4–20 mA to raw counts 0–27648 (negative/overflow values signal under-range or wire break).',
      'Remote I/O stations (ET 200SP HA / ET 200M) sit near tank dykes to reduce copper cable runs and link back over redundant optical fiber.',
      'BPCS (normal PCS 7 control) must stay strictly independent from the SIL-rated SIS overfill protection — never share the primary radar sensor for SIL-2 ESD trips.'
    ],
    action: { label: 'Check I/O & Ring Sizing', route: '#calculators', calc: 'cIo' },
    check: {
      q: 'Why must the independent SIL-2 overfill trip (LSHH) stay separate from the PCS 7 BPCS control layer?',
      opts: ['To make screens load faster', 'So a BPCS failure or frozen radar gauge cannot prevent the safety shutdown', 'Because PCS 7 cannot read digital inputs'],
      ans: 1,
      exp: 'IEC 61511 and API 2350 require independent protection layers so a single BPCS fault cannot cause a tank overfill.'
    }
  },
  {
    lvl: 4,
    title: 'Siemens PCS 7 & S7-410-H Architecture',
    tag: 'Redundancy & APL',
    est: '15 min',
    summary: 'Redundant AS controllers, dual sync fibers, OS server pairs, Engineering Station, and APL standard blocks.',
    points: [
      'SIMATIC S7-410-H runs two CPUs in lock-step over dual optical sync links routed on separate physical paths for bumpless failover.',
      'PCS 7 OS Server A/B mirror runtime graphics, alarms, and archives; OS Clients automatically switch to the partner server if the master stops.',
      'APL (Advanced Process Library) standardizes CFC blocks and operator faceplates: MonAnL (analog), VlvL (valves/MOVs), MotL (pumps), PIDConL (control loops).',
      'Keep identical firmware, project versions, and one central NTP/time sync source across all servers, CPUs, and managed switches.'
    ],
    action: { label: 'Explore Architecture Simulator', route: '#architecture' },
    check: {
      q: 'What happens to multi-client Operator Stations if OS Server A loses power in a healthy redundant PCS 7 pair?',
      opts: ['All screens freeze permanently until reboot', 'Clients automatically reconnect to OS Server B and archives backfill on recovery', 'The S7-410-H controller trips the plant'],
      ans: 1,
      exp: 'Redundant OS servers allow automatic client switchover and archive synchronization without upsetting the S7-410-H process control.'
    }
  },
  {
    lvl: 5,
    title: 'Tank Farm Operations & Interlocks',
    tag: 'Routes, C&E & Overfill',
    est: '15 min',
    summary: 'Safe transfer line-ups, electrostatic low-flow start, Cause & Effect matrices, and overfill response margins.',
    points: [
      'Every transfer follows a sequence: verify tank headroom → align manifold/tank MOVs → confirm ZSO/ZSC feedback → start pump at low velocity (≤ 1 m/s initial fill per API RP 2003).',
      'Permissives block equipment from starting (e.g., discharge MOV closed); Protective interlocks trip running equipment on hazards (e.g., high pressure, ESD).',
      'Every interlock in PCS 7 CFC/SFC logic must trace directly to a signed Cause & Effect (C&E) matrix intersection.',
      'Never bypass safety interlocks or independent overfill protection; always factor MOV closure stroke time into API 2350 overfill stop-distance checks.'
    ],
    action: { label: 'Check Valve Stroke & Velocity', route: '#calculators', calc: 'cValve' },
    check: {
      q: 'Why do hydrocarbon tank receiving sequences start at reduced flow velocity (typically ≤ 1.0 m/s)?',
      opts: ['To warm up the pump bearings', 'To reduce electrostatic charge generation until the inlet nozzle is submerged / roof floats', 'To save electricity'],
      ans: 1,
      exp: 'Per API RP 2003, limiting initial linear velocity reduces static electricity buildup during splash filling or unfloated roof conditions.'
    }
  },
  {
    lvl: 6,
    title: 'Industrial Networking & OT Security',
    tag: 'MRP, Fiber & IEC 62443',
    est: '15 min',
    summary: 'PROFINET, MRP rings (≤ 200 ms), PRP/HSR, Modbus/OPC UA, SNMPv3 monitoring, and OT cybersecurity zoning.',
    points: [
      'MRP (Media Redundancy Protocol) uses one Ring Manager and up to ~50 ring devices per ring, reconfiguring within ≤ 200 ms on a single cable cut.',
      'PRP (parallel networks) and HSR (ring) under IEC 62439-3 provide zero-millisecond seamless recovery for compatible endpoints.',
      'SINEMA NMS monitors SCALANCE switches via SNMPv3 and receives linkDown/linkUp traps so technicians pinpoint damaged dyke fiber quickly.',
      'OT cybersecurity (IEC 62443): enforce Purdue-model zones/conduits, DMZ firewalls between Plant/Terminal Bus and Corporate IT, disable unused switch ports, and change default credentials.'
    ],
    action: { label: 'Test OTDR Fiber Loss Budget', route: '#calculators', calc: 'cFiber' },
    check: {
      q: 'How many MRP Ring Managers should be configured on a single PROFINET MRP fiber ring?',
      opts: ['Zero — switches negotiate randomly', 'Exactly one manager, with all other ring switches set as clients', 'Every switch must be a manager'],
      ans: 1,
      exp: 'An MRP ring requires exactly one manager to block one ring port during normal operation and unblock it within ≤ 200 ms upon a link break.'
    }
  },
  {
    lvl: 7,
    title: 'Systematic Field Troubleshooting',
    tag: 'Isolation & Diagnostics',
    est: '15 min',
    summary: 'Step-by-step half-split fault isolation across field instruments, barriers, Remote I/O, PROFINET, and fiber.',
    points: [
      'Follow the signal chain systematically: Field Device → Junction Box → Ex-i Barrier → Marshalling → Remote I/O LED → PLC Diagnostic Buffer → OS Faceplate.',
      'Never troubleshoot outdoors without a valid Permit to Work (PTW), gas test (in hazardous areas), and calibrated Ex-rated test gear.',
      'For high fiber loss on Fujairah coastal links, inspect and clean every connector end-face first — salt and fine sand cause the majority of OTDR failures.',
      'Check CPU diagnostic buffers and SINEMA NMS traps before replacing hardware; verify no simulation or force flags are left active after testing.'
    ],
    action: { label: 'Run Troubleshooting Decision Trees', route: '#reference' },
    check: {
      q: 'A 4–20 mA tank level loop shows Bad quality on PCS 7. You measure 0.0 mA at the marshalling terminal block. What is the most likely issue?',
      opts: ['Tank is completely empty', 'Open circuit, blown loop fuse, or lost 24 VDC loop supply', 'Wrong strapping table'],
      ans: 1,
      exp: 'An empty tank outputs 4.0 mA. Reading 0.0 mA indicates an open wire, tripped fuse, or missing loop power.'
    }
  },
  {
    lvl: 8,
    title: 'FAT, iFAT, Loop Checks & SAT Commissioning',
    tag: 'Testing & Handover',
    est: '15 min',
    summary: 'Redundancy proof tests, 5-point loop injection, SIL proof testing, punch lists, and clean handover.',
    points: [
      'FAT & iFAT prove every redundancy scenario: pull sync fibers, power off CPU A, break every MRP ring segment, and stop OS Server A while monitoring simulated outputs.',
      'Site loop checks inject 0/25/50/75/100% plus NAMUR fault states (< 3.6 mA / > 21 mA) with signed loop folders.',
      'Punch list discipline: Category A (safety/operability blockers — zero open before live product), Category B (pre-handover with dates), Category C (minor/cosmetic).',
      'Before handover: verify custody reconciliation within tolerance, archive ES/OS/Historian/switch backups, and prove a restore test.'
    ],
    action: { label: 'Open 6-Phase Execution Tracker', route: '#phases' },
    check: {
      q: 'Which punch list category must have zero open items before live hydrocarbon transfer trials begin?',
      opts: ['Category C (cosmetic)', 'Category A (safety & critical operability blockers)', 'Only documentation items'],
      ans: 1,
      exp: 'Category A items affect safety, trips, or core operability and must be closed and retested prior to live hydrocarbons.'
    }
  },
  {
    lvl: 9,
    title: 'Advanced SCADA Engineering',
    tag: 'ISA-18.2, ISA-101 & Custody',
    est: '15 min',
    summary: 'Alarm rationalization, high-performance HMI design, thermal volume compensation, and reconciliation.',
    points: [
      'ISA-18.2 alarm rationalization assigns every alarm a clear cause, operator action, response time, priority (~5% Critical / 15% High / 80% Low), and proper hysteresis to stop chatter.',
      'ISA-101 High-Performance HMI uses muted gray/slate backgrounds so color (amber/red) draws instant attention only to abnormal states.',
      'Custody volume calculations combine strapping tables, thermal VCF (API MPMS Ch. 11.1), water-bottom deduction, and reconciliation against shore/ship parcels.',
      'Maintain strict version control on the Engineering Station and verify Historian archive backfill after any OS server failover.'
    ],
    action: { label: 'Open Alarm Hysteresis & Reconcile', route: '#calculators', calc: 'cAlarm' },
    check: {
      q: 'In an ISA-101 High-Performance SCADA mimic, why are normal running pipes and vessels drawn in muted neutral tones instead of bright rainbow colors?',
      opts: ['Older monitors cannot show colors', 'So abnormal alarm colors (amber/red) stand out immediately with minimal operator fatigue', 'To save file size'],
      ans: 1,
      exp: 'High-performance graphics reserve saturated colors for alarms and abnormal states so operators spot issues instantly.'
    }
  }
];

export const LOOP_STAGES = [
  {
    id: 'field',
    title: '1. Field Transmitter',
    sub: 'Zone 1 · Ex d / Ex ia',
    x: 16,
    signal: '4–20 mA + HART (2-wire)',
    verify: 'Confirm Ex certificate matches Zone 1/gas group, tag nameplate matches P&ID, reference height matches tank calibration sheet, and cable gland is weather-sealed for Fujairah coastal salt air.',
    faults: 'Condensation in housing, wrong reference height, false echo from internal nozzle, reversed polarity.'
  },
  {
    id: 'jb',
    title: '2. Field Junction Box',
    sub: 'Tank Dyke · Ex e / Ex i',
    x: 146,
    signal: 'Twisted shielded pair',
    verify: 'Verify Ex-i blue terminals are segregated from non-IS wiring, shield drain wires are insulated from local ground (grounded at marshalling end only), and spare cable entries have certified Ex plugs.',
    faults: 'Loose terminal screw causing intermittent mA drop, double-grounded shield causing 50 Hz noise, water ingress.'
  },
  {
    id: 'barrier',
    title: '3. Ex-i Barrier / Isolator',
    sub: 'Marshalling · Safe Area',
    x: 276,
    signal: 'Galvanic isolation + 24 VDC',
    verify: 'Verify entity parameters (Uo ≤ Ui, Io ≤ Ii, Po ≤ Pi, Co ≥ Ci + Cc, Lo ≥ Li + Lc), dedicated IS earth bar continuity (< 1 Ω typical per spec), and 250 Ω HART loop resistance.',
    faults: 'Blown fuse/tripped isolator, missing 24 VDC supply, incompatible HART pass-through barrier.'
  },
  {
    id: 'rio',
    title: '4. ET 200SP HA Remote I/O',
    sub: 'Analog Input (AI)',
    x: 406,
    signal: 'S7 Raw 0–27648 (16-bit)',
    verify: 'Check channel mode (2-wire vs. 4-wire), NAMUR NE43 diagnostics enabled, wire-break monitoring active, green RUN LED and no red DIAG/BF LED on redundant IM modules.',
    faults: 'Wrong 2-wire/4-wire wiring base, disabled diagnostics masking wire-break as 0%, swapped channel address.'
  },
  {
    id: 'plc',
    title: '5. S7-410-H & PCS 7 APL',
    sub: 'MonAnL CFC Block',
    x: 536,
    signal: 'Scaled EU + Quality Code',
    verify: 'Verify LRV/URV match datasheet, hysteresis/deadband configured per ISA-18.2, Bad signal quality triggers fault alarm, and LAHH interlock matches signed C&E matrix.',
    faults: 'Mismatched LRV/URV between transmitter and CFC, simulation mode left active, missing C&E link.'
  },
  {
    id: 'os',
    title: '6. PCS 7 OS Faceplate',
    sub: 'Control Room Display',
    x: 666,
    signal: 'Live PV, Alarms & Historian',
    verify: 'Confirm live level tracks injected 0/25/50/75/100% values within tolerance, NAMUR fault shows Bad quality icon, alarms log with synced timestamp, and Historian archives trend.',
    faults: 'Stale OS compile/download, wrong unit text on graphic, Historian tag not enabled.'
  }
];

export const DATASHEETS = [
  {
    id: 'radar',
    tag: 'TK101_LT_001',
    title: 'Non-Contact Radar ATG Level Transmitter (BPCS)',
    rows: [
      ['Service / Location', 'Crude Oil Storage Tank TK-101 Roof Nozzle (BPCS Inventory & Level Control)', 'Used for normal monitoring, strapping volume, and LAH/LAHH alarms — NOT the independent SIL-2 trip.'],
      ['Hazardous Area Rating', 'Zone 1, Gas Group IIB/IIC, Temp Class T4 (Ex d / Ex ia)', 'Verify ATEX/IECEx certificate matches the frozen hazardous area classification drawing.'],
      ['Measuring Range (LRV–URV)', '0.000 m to 20.000 m (Reference Height 20.850 m)', 'Tank reference height must be confirmed by manual hand-dip during Phase 5 commissioning.'],
      ['Output & Diagnostics', '4–20 mA + HART (or ATG fieldbus), NAMUR NE43 Fail-High (> 21.0 mA)', 'Check both transmitter and PCS 7 AI card agree on NAMUR NE43 failure direction.'],
      ['Ambient & Ingress', '-10 to +60 °C ambient (UAE solar load), IP66/67, SS316L wetted parts', 'Coastal Fujairah salt air requires corrosion-resistant housing, sunshade, and sealed glands.']
    ]
  },
  {
    id: 'lshh',
    tag: 'TK101_LSHH_001',
    title: 'Independent Overfill Level Switch (SIL-2 SIS)',
    rows: [
      ['Service / Safety Layer', 'Independent High-High Overfill Protection (SIS — Separate from BPCS)', 'Dedicated roof nozzle, separate cable tray/marshalling, and independent SIL-2 logic solver per API 2350 / IEC 61511.'],
      ['Safety Integrity', 'SIL-2 Certified (IEC 61508), Proof-Test Interval per SRS', 'Never bypass or share this signal with the radar ATG. Record full end-to-end trip & valve stroke time.'],
      ['Trip Setpoint', '19.000 m (95% shell height — confirm per Overfill Study)', 'Must leave enough ullage margin above 19.0 m to absorb inflow during ESD MOV closure time.'],
      ['Fail-Safe State', 'De-energize to Trip (Normally Closed / Line-Monitored NAMUR)', 'Loss of power or cut field cable automatically trips the inlet ESD valve to its safe closed position.'],
      ['Hazardous Area Rating', 'Zone 1, Ex ia IIC T4 via SIL-rated Galvanic Isolator', 'Check barrier entity parameters and SIL certificate compatibility before loop check.']
    ]
  }
];

export const OT_ZONES = [
  {
    id: 'z01',
    zone: 'Purdue Level 0–1',
    name: 'Field Instruments, SIS & S7-410-H AS',
    x: 20,
    y: 208,
    w: 700,
    h: 72,
    protocols: '4–20 mA / HART, PROFINET IO (MRP Ring), PROFIBUS DP/PA, Modbus RTU/TCP (MOV/ATG Gateways)',
    hardening: 'Physical cabinet locks, Ex-i segregation, separate sync fiber paths, CPU key-switch in RUN (not RUN-P) during normal operations, unused switch ports disabled & administratively shut down.',
    diag: 'Check S7-410-H LEDs (RUN/STOP/INTF/EXTF/REDF/BUSF), Remote I/O IM status, and PROFINET device names.'
  },
  {
    id: 'z2',
    zone: 'Purdue Level 2',
    name: 'PCS 7 OS Servers A/B, ES, OS Clients & SINEMA NMS',
    x: 20,
    y: 118,
    w: 700,
    h: 72,
    protocols: 'Terminal Bus (Industrial Ethernet), Redundancy Sync, SNMPv3 (UDP 161/162), NTP/PTP Time Sync',
    hardening: 'Role-Based Access Control (RBAC), USB ports locked on Operator Stations, Windows Defender/application allowlisting per Siemens PCS 7 compatibility list, offline ES/OS/switch backups verified.',
    diag: 'Monitor SINEMA NMS topology traps (linkDown/linkUp), OS archive sync health, and shared NTP clock offset.'
  },
  {
    id: 'z35',
    zone: 'Purdue Level 3.5 (OT DMZ)',
    name: 'Industrial Firewalls, OPC UA / OpenPCS 7 Jump & Patch Server',
    x: 20,
    y: 28,
    w: 440,
    h: 72,
    protocols: 'OPC UA (encrypted/signed), HTTPS, SFTP (read-only Historian / ERP custody exports)',
    hardening: 'Strict IEC 62443 Zone & Conduit architecture: zero direct routing from Corporate IT (Level 4) to Level 1/2. All remote vendor access uses MFA jump hosts with operations permit approval.',
    diag: 'Verify firewall drop logs, OPC UA certificate expiry dates, and read-only data diode / DMZ rules.'
  },
  {
    id: 'z4',
    zone: 'Purdue Level 4 (IT)',
    name: 'Corporate ERP, Custody Billing & Terminal Scheduling',
    x: 480,
    y: 28,
    w: 240,
    h: 72,
    protocols: 'Enterprise IT / HTTPS / SQL (Isolated behind OT DMZ)',
    hardening: 'Never bridge corporate laptops or Wi-Fi directly onto the PCS 7 Terminal Bus or Plant Bus. Scan all removable media at an approved kiosk.',
    diag: 'If custody reports stop reaching IT, inspect the Level 3.5 DMZ OPC UA / Historian export service first — plant control remains unaffected.'
  }
];
