export const TREES = [
  {
    id: 'ma_bad',
    title: '4–20 mA Level Loop Shows Bad Quality / Wire Break',
    category: 'Instrumentation',
    symptom: 'PCS 7 MonAnL faceplate shows Bad quality icon (#) or channel fault on a tank level loop.',
    start: 's1',
    nodes: {
      s1: {
        q: 'Step 1 (Control Room): Check the PCS 7 channel / S7 raw value. Is the loop reading < 3.6 mA (underflow) or > 21.0 mA (overflow)?',
        yesLabel: '< 3.6 mA (Underflow / 0 mA)',
        noLabel: '> 21.0 mA (Upscale Fault)',
        yes: 's2_low',
        no: 's2_high'
      },
      s2_low: {
        q: 'Step 2 (Marshalling): Obtain PTW if needed, then measure DC current or voltage across the Ex-i barrier / marshalling terminals. Is 24 VDC loop power present on the safe-area side?',
        yesLabel: 'Yes, 24 VDC is healthy',
        noLabel: 'No, 0 V / blown fuse',
        yes: 's3_open',
        no: 'fix_pwr'
      },
      s3_open: {
        q: 'Step 3 (Half-Split): Disconnect the field pair at marshalling and inject 12.0 mA into the AI channel with a loop calibrator. Does PCS 7 now read 50% with Good quality?',
        yesLabel: 'Yes — PCS 7 reads 50% cleanly',
        noLabel: 'No — still Bad on PCS 7',
        yes: 'fix_field_open',
        no: 'fix_ai_card'
      },
      s2_high: {
        q: 'Step 2 (Upscale > 21 mA): Connect a HART communicator at marshalling (check ~250 Ω loop resistance). Does the transmitter report a NAMUR NE43 internal diagnostic fault (e.g., lost radar echo)?',
        yesLabel: 'Yes — transmitter diagnostic active',
        noLabel: 'No HART reply / shorted loop',
        yes: 'fix_tx_diag',
        no: 'fix_short'
      },
      fix_pwr: {
        done: true,
        cause: 'Loss of 24 VDC loop power or tripped marshalling fuse / Ex-i isolator.',
        steps: [
          'Inspect the marshalling terminal fuse and Ex-i barrier power rail LED.',
          'Check for a short circuit on the field pair before replacing the fuse.',
          'Verify redundant 24 VDC power supply health in the Remote I/O cabinet.'
        ]
      },
      fix_field_open: {
        done: true,
        cause: 'Open circuit in field cable, loose JB terminal, or dead transmitter (DCS side verified healthy).',
        steps: [
          'Check continuity and terminal tightness at the dyke Junction Box (Ex e).',
          'Measure voltage at the transmitter terminals inside the field housing (with valid PTW & gas test).',
          'Inspect glands for Fujairah salt/moisture corrosion and re-terminate.'
        ]
      },
      fix_ai_card: {
        done: true,
        cause: 'AI channel configuration mismatch, faulty base unit, or damaged ET 200SP HA channel.',
        steps: [
          'Verify 2-wire vs. 4-wire channel setting in HW Config matches wiring.',
          'Check ET 200SP HA diagnostic buffer for channel fault or missing supply voltage L+.',
          'Test on a verified spare channel if hardware fault persists.'
        ]
      },
      fix_tx_diag: {
        done: true,
        cause: 'Transmitter deliberately driving > 21 mA (NAMUR NE43 fail-high) due to sensor/echo fault.',
        steps: [
          'Read detailed HART status (lost echo, antenna fouling, electronics fault).',
          'Verify radar reference height, antenna cleanliness, and false-echo curve.',
          'Confirm reading against a manual hand-dip before returning loop to service.'
        ]
      },
      fix_short: {
        done: true,
        cause: 'Field wiring short circuit or water ingress across terminals driving current > 22 mA.',
        steps: [
          'Disconnect field cable at marshalling and measure loop resistance (expect high resistance with transmitter disconnected).',
          'Inspect dyke JB and cable gland for moisture/salt ingress.',
          'Check Ex-i barrier current limiting and verify dedicated IS earth bar.'
        ]
      }
    }
  },
  {
    id: 'mov_timeout',
    title: 'MOV Fails to Open or Raises VlvL Feedback Timeout',
    category: 'PCS 7 / Valves',
    symptom: 'Operator commands a tank inlet/outlet MOV to open, valve does not reach OPEN, and VlvL raises a monitoring error (MonDynErr).',
    start: 'm1',
    nodes: {
      m1: {
        q: 'Step 1 (SCADA Faceplate): Open the PCS 7 VlvL faceplate. Are any Permit, Interlock, or Protect locks active?',
        yesLabel: 'Yes — interlock/permit is active',
        noLabel: 'No — command output was sent',
        yes: 'fix_intlk',
        no: 'm2'
      },
      m2: {
        q: 'Step 2 (Field / Actuator): Check the MOV local display or status bits. Is the actuator selector in REMOTE and free of Torque/Thermal Fault?',
        yesLabel: 'Yes — in REMOTE, no actuator fault',
        noLabel: 'No — in LOCAL/OFF or Torque Trip',
        yes: 'm3',
        no: 'fix_local_torque'
      },
      m3: {
        q: 'Step 3 (Motion Check): Did the valve stem physically move to the open mechanical stop, yet SCADA still shows NOT OPEN?',
        yesLabel: 'Yes — physically open, missing ZSO',
        noLabel: 'No — valve never moved',
        yes: 'fix_zso',
        no: 'fix_cmd_link'
      },
      fix_intlk: {
        done: true,
        cause: 'Process permissive or protective interlock blocking valve movement (per C&E matrix).',
        steps: [
          'Open the VlvL interlock sub-view to identify the exact active C&E condition (e.g., Tank LAHH, Jetty ESD, or conflicting manifold line-up).',
          'Resolve the underlying process condition with operations — NEVER bypass safety interlocks.'
        ]
      },
      fix_local_torque: {
        done: true,
        cause: 'Actuator is switched to LOCAL/STOP, lost 3-phase power, or tripped on high torque.',
        steps: [
          'Verify 3-phase MCC feeder breaker status and actuator local/remote selector position.',
          'If Torque Fault is active, inspect for high differential pressure across the valve gate or mechanical binding before resetting.'
        ]
      },
      fix_zso: {
        done: true,
        cause: 'Open limit switch (ZSO) misadjusted, broken feedback wire, or VlvL monitoring timer shorter than actual stroke time.',
        steps: [
          'Check ZSO DI channel LED on the Remote I/O panel (or Modbus/PROFIBUS status word).',
          'Time the actual valve full stroke and confirm VlvL MonTiDynamic has adequate margin above stroke time.'
        ]
      },
      fix_cmd_link: {
        done: true,
        cause: 'Open command DO/fieldbus write not reaching actuator (interposing relay or gateway comms fault).',
        steps: [
          'Verify DO channel LED / interposing relay energizes when commanded.',
          'If MOV is on Modbus RTU/PROFIBUS, check gateway diagnostic status, station address, and RS-485 A/B termination.'
        ]
      }
    }
  },
  {
    id: 'pn_lost',
    title: 'PROFINET Remote I/O Station Lost (Red BF LED)',
    category: 'PROFINET / I/O',
    symptom: 'ET 200SP HA / ET 200M Remote I/O station drops off the network and signals show Bad quality.',
    start: 'p1',
    nodes: {
      p1: {
        q: 'Step 1 (Scope): Are MULTIPLE Remote I/O stations offline across the tank farm, or ONLY ONE station?',
        yesLabel: 'Only ONE station is offline',
        noLabel: 'Multiple stations are offline',
        yes: 'p2_one',
        no: 'fix_ring_multi'
      },
      p2_one: {
        q: 'Step 2 (Hardware Check): Was the IM module recently replaced, or are link LEDs dark on both fiber/copper ports?',
        yesLabel: 'IM was replaced (links are up)',
        noLabel: 'Port link LEDs are OFF / cabinet dark',
        yes: 'fix_pn_name',
        no: 'fix_pwr_patch'
      },
      fix_ring_multi: {
        done: true,
        cause: 'Double fiber ring break, MRP Manager failure, or Plant Bus switch outage.',
        steps: [
          'Open SINEMA NMS immediately to locate all linkDown trap ports across the dyke ring.',
          'Verify MRP Manager switch health and check if two ring segments were broken simultaneously.',
          'Inspect optical SFP power levels and power supplies at the affected SCALANCE switch panel.'
        ]
      },
      fix_pn_name: {
        done: true,
        cause: 'PROFINET Device Name mismatch (or missing name on replacement IM module).',
        steps: [
          'Assign the exact configured PROFINET Device Name via Engineering Station / PRONETA (PROFINET identifies devices by name, not just IP).',
          'Verify IP address, subnet mask, and firmware compatibility match HW Config.',
          'Confirm both redundant IM modules synchronize cleanly.'
        ]
      },
      fix_pwr_patch: {
        done: true,
        cause: 'Loss of 24 VDC cabinet power or damaged fiber/copper patch cord to the local SCALANCE switch.',
        steps: [
          'Verify dual 24 VDC power supplies and breaker status in the Remote I/O cabinet.',
          'Clean and re-seat fiber patch cords and check matching SFP wavelengths (1310 nm vs. 1550 nm).',
          'Check PROFINET update time / watchdog cycles if intermittent dropouts occur under load.'
        ]
      }
    }
  },
  {
    id: 'fiber_loss',
    title: 'Fiber Ring High Attenuation / SINEMA LinkDown Trap',
    category: 'Fiber / Network',
    symptom: 'SINEMA NMS logs linkDown or rising ifInErrors on a dyke fiber segment, or OTDR trace fails loss budget.',
    start: 'f1',
    nodes: {
      f1: {
        q: 'Step 1 (Contamination): Have both connector end-faces been inspected with a scope and cleaned with a dry/lint-free fiber cleaner?',
        yesLabel: 'Yes — connectors are visibly clean',
        noLabel: 'No — not cleaned yet',
        yes: 'f2',
        no: 'fix_clean'
      },
      f2: {
        q: 'Step 2 (SFP & Fiber Match): Do both ends use matching fiber type (single-mode OS2) and matching SFP wavelength/reach?',
        yesLabel: 'Yes — SFPs and fiber match',
        noLabel: 'Mismatch or unsure',
        yes: 'fix_otdr',
        no: 'fix_sfp'
      },
      fix_clean: {
        done: true,
        cause: 'Salt air and fine desert dust on connector ferrules (the #1 cause of high loss in Fujairah).',
        steps: [
          'Clean both patch cord connectors and bulkhead adapters using proper fiber cleaning pens/swabs.',
          'Inspect end-faces under a fiber scope before mating and keep dust caps on unused ports.',
          'Re-measure optical Rx power in SCALANCE diagnostics or re-run OTDR.'
        ]
      },
      fix_sfp: {
        done: true,
        cause: 'Mismatched SFP transceiver wavelength (e.g., 1310 nm vs. 1550 nm) or MM/SM fiber mismatch.',
        steps: [
          'Confirm single-mode vs. multimode cable jacket and SFP part numbers at both ends.',
          'Verify Tx/Rx optical power budget matches link length and recalculate in the OTDR Loss Budget calculator.'
        ]
      },
      fix_otdr: {
        done: true,
        cause: 'Macro-bend, pinched cable at dyke crossing, or degraded fusion splice.',
        steps: [
          'Run bi-directional OTDR traces at 1310 nm and 1550 nm using launch and receive cables longer than the dead zone.',
          'Locate the distance of the reflective/non-reflective loss event on the trace.',
          'Inspect dyke cable trays/conduits at that distance for tight bend radius or vehicle damage; re-splice if needed.'
        ]
      }
    }
  },
  {
    id: 's7_redf',
    title: 'S7-410-H Redundancy Lost (REDF LED On)',
    category: 'S7-410-H / PCS 7',
    symptom: 'One S7-410-H CPU is running in SOLO mode and REDF LED is illuminated.',
    start: 'h1',
    nodes: {
      h1: {
        q: 'Step 1 (Diagnostic Buffer): Check the Master CPU diagnostic buffer and rack LEDs. Are BOTH CPU A and CPU B powered on?',
        yesLabel: 'Yes — both CPUs are powered on',
        noLabel: 'No — standby CPU rack is dark',
        yes: 'h2',
        no: 'fix_rack_pwr'
      },
      h2: {
        q: 'Step 2 (Sync Links): Check the two optical synchronization module LEDs on both CPUs. Are both sync fiber links showing healthy (green)?',
        yesLabel: 'Yes — sync links are green',
        noLabel: 'No — sync link fault / dark',
        yes: 'fix_resync',
        no: 'fix_sync_fiber'
      },
      fix_rack_pwr: {
        done: true,
        cause: 'Standby CPU power supply failure or tripped cabinet breaker.',
        steps: [
          'Verify redundant PS power supply LEDs and cabinet UPS/power feeds on the affected rack.',
          'Remember: Master CPU continues controlling the plant bumplessly in Solo mode — do NOT power-cycle the Master!',
          'Restore standby rack power and trigger link-up & update from the Master CPU.'
        ]
      },
      fix_sync_fiber: {
        done: true,
        cause: 'Damaged, unplugged, or dirty S7-410-H synchronization fiber or mismatched sync module.',
        steps: [
          'Inspect both separately routed sync fiber links (upper and lower sync modules) and clean connectors.',
          'Verify fiber cables are not crossed between Rack 0 and Rack 1 sync slots.',
          'Replace faulty sync fiber/module while Master runs, then confirm redundancy restores automatically.'
        ]
      },
      fix_resync: {
        done: true,
        cause: 'Standby CPU stopped due to firmware/program mismatch or hardware fault.',
        steps: [
          'Read the exact Stop cause from the standby CPU diagnostic buffer via Engineering Station.',
          'Verify identical CPU firmware version, identical memory card, and identical compiled user program.',
          'Switch standby CPU to RUN to initiate bumpless link-up and update; confirm REDF clears.'
        ]
      }
    }
  }
];
