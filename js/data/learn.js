export const LESSONS = [
  ['1. What a tank farm does', 'A tank farm stores crude or refined products in large tanks. Pumps and motor operated valves (MOVs) move product between tanks, pipelines and the jetty where ships load or unload. SCADA lets operators see every tank level and valve and start safe transfers from the control room.'],
  ['2. The signal journey', 'A radar gauge on the tank sends a 4-20 mA or digital signal to a Remote I/O panel. The panel passes it over the fiber ring to the S7-410-H controller, which runs the logic. The OS servers show it on screen and the Historian records it.'],
  ['3. Redundancy in plain English', 'Critical parts come in pairs: two CPUs, two OS servers, two fiber paths. If one fails the other keeps working so the plant never goes blind. Your job is to prove it by testing every failure, not by assuming it.'],
  ['4. Alarms versus trips', 'An alarm tells an operator to act. A trip is an automatic safety action, such as closing a valve on high-high level. Trips live in the safety system and must keep working even if the normal control system is wrong.'],
  ['5. Reading a loop folder', 'A loop folder holds the P&ID extract, data sheet, wiring diagram, calibration sheet and test results for one instrument. Check the tag, range and revision first, then inject signals and record each result.'],
  ['6. Your first week on site', 'Complete your induction and permits, learn the control room contacts, walk the dykes with the P&IDs and watch one transfer from start to finish. Ask questions early and write down every change you make.']
];

export const DAY = [
  'Bring ID and the PPE the terminal requires (hard hat, safety shoes, coveralls, glasses)',
  'Complete the site induction and get a permit to work for each task',
  'Do not take non-Ex equipment into a hazardous area without the right permit and gas test',
  'Find the muster point and the emergency stop locations',
  'Print the latest P&IDs, C&E and loop folder pages and confirm the revision',
  'Note the control room contact and who owns each system',
  'Take photos only where the terminal allows it',
  'Back up before changing anything and write down what you changed'
];

export const KIT = [
  'Laptop with PCS 7 and TIA licences and a current project backup',
  'USB and Ethernet adapters and spare patch cords',
  'Loop calibrator (mA source and measure)',
  'HART communicator or modem',
  'Multimeter with fused leads',
  'Ex-rated torch and tools where required',
  'OTDR with launch and receive cables',
  'Fiber cleaning kit and inspection scope',
  'Spare SFP modules',
  'Printed loop folders and test sheets',
  'Cable labels, markers and notebook',
  'Sun hat, water and sun protection'
];

export const MIST = [
  'Working from an old drawing revision',
  'Testing outdoors without a valid permit',
  'Changing live logic without a backup',
  'Routing both S7-410-H sync links through the same path',
  'Leaving simulation or forced values active after a test',
  'Trusting the nameplate range instead of the configured range',
  'Skipping connector cleaning before an OTDR test',
  'Ignoring the failure state of a loop (below 3.6 mA or above 21 mA)'
];

export const QZ = [
  ['How fast should an MRP ring recover after one fiber break?', ['5 seconds', '200 ms or less', '30 seconds'], 1, 'MRP is designed to recover in 200 ms or less, which is why every segment is tested in FAT.'],
  ['A transmitter shows 3.2 mA. What does NAMUR NE43 say?', ['The tank is empty', 'A failure: check wiring and the device', 'A normal low reading'], 1, 'Below 3.6 mA is a failure signal, not a real zero level.'],
  ['Why route the two S7-410-H sync links separately?', ['It is cheaper', 'One damage event must not break both links', 'It makes the CPUs faster'], 1, 'Separate routes stop a single cut from taking out redundancy.'],
  ['What does LAHH mean?', ['Level alarm high-high', 'Line alarm hot-high', 'Level amplifier high-hold'], 0, 'LAHH is the level alarm high-high, the last warning before overfill.'],
  ['What must you have before outdoor loop checks?', ['A valid permit to work', 'A day-old verbal OK', 'Nothing if the loop is small'], 0, 'No permit means no work, even for a quick check.'],
  ['Which signal is best for the overfill trip?', ['The radar gauge used for inventory', 'An independent high-high level device', 'Pump run feedback'], 1, 'The overfill function needs its own sensor so one failure cannot blind both gauging and protection.']
];

export const GLOSS = [
  ['ATG', 'Automatic tank gauge. Measures level, often with temperature and water bottom.'],
  ['AS / PLC', 'Automation system. The controller that runs the logic, here the S7-410-H.'],
  ['OS', 'Operator station software. Servers and clients that show the plant to operators.'],
  ['ES', 'Engineering station. The PC where the project is built and changed.'],
  ['SCADA', 'Supervisory control and data acquisition. Monitoring and control across the site.'],
  ['DCS', 'Distributed control system. PCS 7 is used as one.'],
  ['HMI', 'Human machine interface. The screens operators use.'],
  ['I/O', 'Inputs and outputs. The signals between field devices and the controller.'],
  ['MOV', 'Motor operated valve.'],
  ['ESD', 'Emergency shutdown.'],
  ['SIS', 'Safety instrumented system. Separate protection logic that trips the plant safely.'],
  ['SIL', 'Safety integrity level. A measure of how reliable a safety function must be.'],
  ['LAHH', 'Level alarm high-high.'],
  ['HART', 'Digital signal carried on a 4-20 mA loop for configuration and diagnostics.'],
  ['MRP', 'Media redundancy protocol for fiber rings.'],
  ['OTDR', 'Optical time domain reflectometer. Tests fiber loss and finds faults.'],
  ['Ullage', 'Empty space left in a tank below the product.'],
  ['Strapping table', 'Calibration table that converts tank level to volume.'],
  ['Custody transfer', 'Measuring product that changes ownership, so accuracy has financial value.'],
  ['SNMP', 'Protocol used to monitor network switches.'],
  ['API MPMS', 'American Petroleum Institute manual of petroleum measurement standards.'],
  ['ISA-18.2', 'Standard for alarm management.'],
  ['Ex ia / Ex d', 'Explosion protection types: intrinsically safe, and flameproof enclosure.'],
  ['Loop check', 'Test that proves one instrument works from field to screen.'],
  ['Punch list', 'List of open items to close before handover.'],
  ['FAT / SAT', 'Factory and site acceptance tests.'],
  ['iFAT', 'Integrated FAT. All systems tested together before shipping.'],
  ['PTW', 'Permit to work. Written permission for a task on site.'],
  ['Cause and effect', 'Matrix showing which input triggers which output.'],
  ['BPCS', 'Basic process control system. The normal control layer, separate from the SIS.']
];
