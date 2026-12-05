import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MACHINE_DIMENSIONS as D,
  MACHINE_GROUPS,
  MACHINE_MANUAL_DIAGRAM_PATH,
  MACHINE_PARTS,
  findMachineGroupById,
  findMachinePartById,
} from './machineSchema';
import {
  INITIAL_MACHINE_CONTROL_STATE,
  INITIAL_MACHINE_SNAPSHOT,
  VTOGGLE_CONSTANTS,
  isHydraulicInterlockSafe,
  solveVToggleGeometry,
  stepMachineSimulation,
  type MachineControlState,
  type MachineKinematicSnapshot,
} from '../three/machineKinematics';

test('defines all 3 independent kinematic groups with 19 sub-assemblies including field sensors, YV coils, and standalone oil boiler', () => {
  const ids = MACHINE_GROUPS.map((g) => g.id);
  assert.deepEqual(ids, ['baseGroup', 'clampingGroup', 'injectionGroup']);
  for (const id of ids) {
    const parts = MACHINE_PARTS.filter((p) => p.groupId === id);
    assert.ok(parts.length >= 3, `Expected >= 3 assemblies in ${id}`);
  }

  assert.equal(MACHINE_PARTS.length, 19);
  const uniqueIds = new Set(MACHINE_PARTS.map((p) => p.id));
  assert.equal(uniqueIds.size, MACHINE_PARTS.length);

  assert.ok(findMachinePartById('field_sensors'));
  assert.ok(findMachinePartById('manifold_solenoids'));
  assert.ok(findMachinePartById('oil_thermoregulator'));

  for (const part of MACHINE_PARTS) {
    assert.ok(findMachinePartById(part.id)?.id === part.id);
    assert.ok(findMachineGroupById(part.groupId), `Missing group for ${part.id}`);
    assert.ok(part.arabicTitle.length > 3);
    assert.ok(part.frenchName.length > 3);
    assert.ok(part.bakeliteRole.length > 10);
    assert.ok(part.phase2ReadyNote.length > 10);
  }
});

test('Single V-Toggle kinematics preserve rigid arm lengths and move crosshead/cylinders without detachment', () => {
  const openSol = solveVToggleGeometry(0, 1);
  const midSol = solveVToggleGeometry(0.5, 1);
  const closedSol = solveVToggleGeometry(1, 0);

  // Constant rigid V-arm lengths across entire stroke
  for (const sol of [openSol, midSol, closedSol]) {
    assert.ok(
      Math.abs(sol.rearLinkLength - VTOGGLE_CONSTANTS.armLength) < 1e-6,
      'Rear V-arm length stays strictly constant',
    );
    assert.ok(
      Math.abs(sol.frontLinkLength - VTOGGLE_CONSTANTS.armLength) < 1e-6,
      'Front V-arm length stays strictly constant',
    );
    assert.ok(
      Math.abs(sol.driveLinkLength - VTOGGLE_CONSTANTS.driveLinkLength) < 1e-6,
      'Crosshead drive link length stays strictly constant',
    );
    assert.ok(
      sol.knuckle.y > D.baseTopY + 0.15,
      'V-knuckle clears base deck at all angles',
    );
  }

  // Open = deep V shape; Closed = nearly straight horizontal lock
  assert.ok(openSol.knuckle.y < closedSol.knuckle.y - 0.5);
  assert.ok(closedSol.crossheadX > openSol.crossheadX + 0.5);
  assert.ok(closedSol.mainCylRodTipX === closedSol.crossheadX);

  // Pre-retraction pulls main cylinder rod back while keeping crosshead locked
  const preRetractSol = solveVToggleGeometry(1, 1);
  assert.equal(preRetractSol.movingPlatenX, closedSol.movingPlatenX);
  assert.ok(
    Math.abs(
      closedSol.mainCylRodTipX -
        preRetractSol.mainCylRodTipX -
        VTOGGLE_CONSTANTS.mainCylPreRetractStroke,
    ) < 1e-6,
  );
});

test('Degassing sequence retracts Main Cylinder FIRST before folding V-Toggle in reverse, gated by PLC safety interlocks', () => {
  // Verify interlock blocks hydraulic actuation when Motor OFF or Door OPEN
  assert.equal(
    isHydraulicInterlockSafe({ ...INITIAL_MACHINE_CONTROL_STATE, motorOn: false })
      .ok,
    false,
  );
  assert.equal(
    isHydraulicInterlockSafe({
      ...INITIAL_MACHINE_CONTROL_STATE,
      doorsMode: 'OPEN',
    }).ok,
    false,
  );

  // Start closed & locked (clampProgress = 1, mainCylRetract = 0)
  let ctrl: MachineControlState = {
    ...INITIAL_MACHINE_CONTROL_STATE,
    clampTarget: 'CLOSED',
    degassingPhase: 'RETRACT_MAIN_CYL',
    degassingTimerSec: 0,
  };
  let snap: MachineKinematicSnapshot = {
    ...INITIAL_MACHINE_SNAPSHOT,
    clampProgress: 1,
    mainCylRetract: 0,
  };

  // Step 1: Main Cylinder must retract FIRST via Déverrouillage (YV18) BEFORE clampProgress drops
  let sawMainCylRetractBeforeFold = false;
  let sawYv18Unlock = false;
  for (let i = 0; i < 15; i++) {
    const res = stepMachineSimulation(ctrl, snap, 0.08);
    ctrl = res.control;
    snap = res.snapshot;
    if (snap.activeSolenoids.includes('YV18')) {
      sawYv18Unlock = true;
    }
    if (snap.mainCylRetract > 0.3 && snap.clampProgress === 1) {
      sawMainCylRetractBeforeFold = true;
    }
    if (ctrl.degassingPhase === 'OPEN_V_TOGGLE') break;
  }
  assert.equal(
    sawMainCylRetractBeforeFold,
    true,
    'Vérin Principal must retract before V-toggle begins folding',
  );
  assert.equal(sawYv18Unlock, true, 'Déverrouillage activates authentic BILLION valve YV18');
  assert.equal(ctrl.degassingPhase, 'OPEN_V_TOGGLE');

  // Step 2: V-toggle folds in reverse via YV10 to open Bakelite vent crack, then re-locks via YV3/YV4
  let sawVentActive = false;
  let sawDegassingStatusText = false;
  let sawYv10Open = false;
  let sawYv4Relock = false;
  for (let i = 0; i < 40; i++) {
    const res = stepMachineSimulation(ctrl, snap, 0.08);
    ctrl = res.control;
    snap = res.snapshot;
    if (snap.statusArabic.includes('التنفيس')) {
      sawDegassingStatusText = true;
    }
    if (snap.activeSolenoids.includes('YV10')) {
      sawYv10Open = true;
    }
    if (snap.activeSolenoids.includes('YV4')) {
      sawYv4Relock = true;
    }
    if (snap.degassingVentActive && snap.clampProgress < 0.9) {
      sawVentActive = true;
    }
    if (ctrl.degassingPhase === 'IDLE') break;
  }
  assert.equal(sawDegassingStatusText, true, 'Degassing updates live Arabic status');
  assert.equal(sawYv10Open, true, 'Mold opening during degassing activates BILLION valve YV10');
  assert.equal(sawYv4Relock, true, 'Re-locking activates BILLION high-pressure valve YV4');
  assert.equal(sawVentActive, true, 'Degassing opens mold parting line to vent gas');
  assert.equal(ctrl.degassingPhase, 'IDLE', 'Degassing finishes and re-locks mold');
  assert.ok(snap.clampProgress >= 0.99);
  assert.ok(snap.statusArabic.includes('اكتمال التنفيس'));
  const settled = stepMachineSimulation(ctrl, snap, 0.08);
  assert.ok(settled.snapshot.statusArabic.includes('مغلق ومقفل'));
});

test('BILLION H 485/140 longitudinal X stations and vertical clearances are physically consistent', () => {
  assert.equal(D.floorY, 0);
  assert.ok(D.footHeight > 0 && D.baseTopY > D.footHeight);
  assert.ok(
    D.axisY - D.tieBarHalfY - D.tieBarRadius > D.baseTopY,
    'Lower tie-bars must sit cleanly above the base deck',
  );

  const stations = [
    D.clampingCylinderRearX,
    D.rearPlatenX,
    D.movingPlatenOpenX,
    D.movingPlatenClosedX,
    D.fixedPlatenX,
    D.nozzleTipX,
    D.barrelStartX,
    D.hopperCenterX,
    D.barrelEndX,
    D.carriageFrontX,
    D.carriageRearX,
    D.hydMotorEndX,
  ];
  for (let i = 1; i < stations.length; i++) {
    assert.ok(
      stations[i] > stations[i - 1],
      `Station ${i} (${stations[i]}) must be strictly right of station ${i - 1} (${stations[i - 1]})`,
    );
  }
});

test('authentic BILLION sheet 5-18 diagram path and lubricant references are present', () => {
  assert.ok(MACHINE_MANUAL_DIAGRAM_PATH.endsWith('.jpg'));
  const allLubricants = MACHINE_PARTS.flatMap((p) =>
    p.maintenancePoints.map((m) => m.lubricant ?? ''),
  ).join(' | ');
  assert.match(allLubricants, /MOBILUX EP1/);
  assert.match(allLubricants, /MOBIL VACTRA 3/);
  assert.match(allLubricants, /MOBIL DTE 25/);
});
