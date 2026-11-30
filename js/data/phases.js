export const TIPS = [
  ['FOIZ', 'foiz', 'FOIZ'],
  ['S7-410-H', 's7410h', 'S7-410-H'],
  ['PCS 7 APL', 'apl', 'PCS 7 APL'],
  ['MRP', 'mrp', 'an MRP fiber ring'],
  ['SINEMA NMS', 'sinema', 'SINEMA NMS'],
  ['NAMUR NE43', 'namur', 'NAMUR NE43'],
  ['SIL-2', 'sil', 'SIL-2 overfill / LAHH'],
  ['LAHH', 'sil', 'SIL-2 overfill / LAHH']
];

export const GL = {
  s7410h: ['S7-410-H', 'Siemens high-availability controller. Two identical CPUs run the same program in step. If one fails, the other carries on with no process upset.', 'A tank farm cannot stop pumping or lose its overfill logic because one CPU failed.'],
  apl: ['PCS 7 APL', 'Advanced Process Library. Ready-made, tested blocks and faceplates for pumps, valves, analog values and controllers.', 'Every operator gets the same look and behaviour for every tank, and faults are faster to find.'],
  mrp: ['MRP fiber ring', 'Media Redundancy Protocol. Switches form a ring, and if one cable breaks the traffic goes the other way in about 200 ms or less.', 'Cables across tank dykes get damaged by vehicles and digging. A ring keeps the plant visible after a single break.'],
  sinema: ['SINEMA NMS', 'Siemens network management (SINEMA Server). It watches switches over SNMP and shows faults on a topology map.', 'It shows which cable or switch failed so a technician goes to the right dyke instead of searching.'],
  namur: ['NAMUR NE43', 'Standard for 4-20 mA signals. 3.8 to 20.5 mA is valid, and below 3.6 or above 21 mA means a device or wiring failure.', 'It lets the DCS tell a real low level from a broken wire, so a fault never looks like an empty tank.'],
  sil: ['SIL-2 overfill / LAHH', 'LAHH is Level Alarm High-High. SIL-2 overfill protection is an independent safety function with its own sensor, logic and valve and a defined risk reduction.', 'An overfill releases product at a busy port. The trip must work even when the normal control system is wrong or down.'],
  foiz: ['FOIZ', 'Fujairah Oil Industry Zone, the free zone for oil and petroleum industries at Fujairah.', 'Its requirements can affect design and approvals. Confirm with the zone and terminal owner which ones apply to your site.']
};

export const PH = [
  [
    'Phase 1: FEED verification, P&ID freeze and approvals',
    'Port of Fujairah, FOIZ and Civil Defence compliance',
    [
      'Verify FEED against P&IDs and tank data sheets|Verified P&ID and data sheet register with review comments|Walk the tank dykes and jetty with the latest P&IDs. Tank and line numbers on site often differ from drawings.|Every tank, line and valve in the I/O list matches a P&ID revision and no critical comment is open',
      'Submit authority approvals|Approval tracker and submission letters for Port of Fujairah, FOIZ and Civil Defence as applicable|Ask each authority for its submission checklist on day one. Approval lead times usually drive the schedule.|Written approval or no-objection letter filed for every required item',
      'Freeze hazardous area classification and instrument selection|Hazardous area drawings and Ex certificate register|Hydrocarbon tanks need devices rated for the right zone, gas group and temperature class. Check certificates before ordering.|Every field device has a valid Ex certificate that matches its zone (Ex ia or Ex d)',
      'Issue Cause and Effect matrices and freeze the I/O list|Signed C&E matrices and I/O list revision A|Include jetty ship-to-shore signals, overfill trips and manifold interlocks. Get the terminal operator to sign.|Client signs C&E and I/O list and later changes go through change control'
    ]
  ],
  [
    'Phase 2: Hardware engineering and panel manufacturing',
    'S7-410-H, Remote I/O and fiber panels',
    [
      'Design the redundant controller architecture|S7-410-H AS architecture drawing and hardware configuration|Route the two sync fiber links separately and label each end clearly.|Hardware configuration compiles, and 20 percent spare capacity is documented',
      'Draw Remote I/O wiring with barriers and isolators|Panel wiring drawings and terminal schedules|Keep intrinsically safe wiring segregated and marked. Check barrier entity parameters against each device.|Design review confirms Ex-i segregation and entity parameter compliance',
      'Design fiber ring panels and the SCALANCE layout|Network diagram, port map and IP plan|Plan two physically separate cable routes across the dykes. Specify sealed glands for coastal salt air.|Topology drawing shows the MRP manager and no single point of failure',
      'Calculate panel heat dissipation and prepare FAT sheets|Heat calculation and FAT procedure|Design for UAE ambient up to about 50 degC plus solar gain on outdoor panels. Add air conditioning or sun shades.|Calculated internal temperature stays below the lowest device limit at design ambient'
    ]
  ],
  [
    'Phase 3: PCS 7 and SCADA software engineering',
    'APL library, faceplates, routing and alarms',
    [
      'Build the project from the tank farm library|CFC charts and typed templates for tank, valve and pump, based on PCS 7 APL|Make one proven template per tank type and copy it. This keeps logic and faceplates consistent.|Project compiles with no errors and every field signal maps to a block',
      'Engineer routing and interlock logic|SFC route sequences and interlock matrix|Check valve line-up and position feedback before starting any pump. Include jetty line-ups.|Simulated route start, stop and abort behave exactly as the C&E specifies',
      'Integrate volume and mass calculations|Calculation specification, strapping table import and test cases|Check computed volumes at three levels against the tank calibration certificate.|Computed volumes match the certificate within the agreed tolerance',
      'Rationalize alarms per ISA-18.2|Alarm philosophy and rationalization register|Give every alarm a cause, action and priority. Avoid duplicate alarms from the same event.|Each alarm is documented, and the LAHH alarm is critical priority and tested'
    ]
  ],
  [
    'Phase 4: Factory Acceptance Test and integrated FAT',
    'Redundancy and network proof',
    [
      'Test controller and sync switchover|FAT redundancy test record|Pull one sync fiber, then power off one CPU. Watch simulated outputs for any bump.|Switchover causes no output bump and redundancy restores after the repair',
      'Break the fiber ring and time recovery|MRP network FAT record with timings|Break every ring segment in turn, not just one.|Recovery is 200 ms or less on each segment with no data loss alarms',
      'Verify network monitoring|SINEMA NMS FAT checklist|Confirm the trap receiver IP matches the final site IP plan.|Link down and link up traps appear on the NMS for every tested break',
      'Run simulated ATG and MOV loops and server failover|Loop test sheets and server failover record|Simulate an HH level from the ATG simulator and check the trip and alarm together.|All simulated loops pass and OS clients reconnect automatically after a server loss'
    ]
  ],
  [
    'Phase 5: Site installation, loop checks and cold commissioning',
    'Field verification',
    [
      'Install and test the fiber network|OTDR traces and loss test certificates|Seal and protect cables where they cross dykes. Cap and clean every connector because sand and salt cause high loss.|Every link loss is within the calculated budget at both wavelengths',
      'Complete loop checks|Signed loop folders|Schedule outdoor checks for the cooler part of the day and keep the permit to work current.|Each loop is injected at 0, 50 and 100 percent and is within tolerance, and failure signals follow NAMUR NE43',
      'Prove overfill and ESD trips end to end|SIL-2 overfill trip test certificates|Include final element stroke time. Have operations and HSE witness the test.|Trip occurs at HH within the specified time, the valve closes and the alarm is logged',
      'Repeat failover and system checks on site|Site test record and first backup set|Repeat CPU, server and ring tests with the final cabling. Confirm all stations share one time source.|All failover tests pass on site and time sync is within the agreed offset'
    ]
  ],
  [
    'Phase 6: Hot commissioning, SAT and handover',
    'Live product and closeout',
    [
      'Run live hydrocarbon transfer trials|Transfer trial procedure and logs|Start at low flow under operations supervision and a valid permit to work.|Transfers complete without unplanned trips and interlocks act as designed',
      'Reconcile custody transfer quantities|Reconciliation report|Compare ATG quantities with shore, ship and independent inspector figures.|Differences are within the contractual tolerance',
      'Complete SAT and close the punch list|SAT report and closed punch list|Agree punch categories A, B and C with the client before testing starts.|No category A item is open and every B item has an agreed date',
      'Issue as-builts, train operators and hand over|As-built set, software backups, training records and handover certificate|Leave a printed quick guide at the operator desk and a hard copy kit in the control room.|Client signs handover and a restore from backup is verified'
    ]
  ]
];

export const SN = [
  'Sample: P&IDs rev C checked against TK-101 to TK-108 data sheets. Three line number mismatches raised on jetty line 12.',
  'Sample: authority submission pack issued. Waiting for Civil Defence comments.',
  'Sample: Ex certificate register started. Zone 1 level radars confirmed Ex d, tank-top junction boxes pending.',
  'Sample: C&E rev A issued for review. Overfill trip on TK-101 to TK-108 and jetty ESD included.'
];
