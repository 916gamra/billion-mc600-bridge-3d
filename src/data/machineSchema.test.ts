import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MACHINE_DIMENSIONS as D,
  MACHINE_GROUPS,
  MACHINE_MANUAL_DIAGRAM_PATH,
  MACHINE_PARTS,
  RADIAL_MOTOR_CUTAWAY_PHOTO_PATH,
  RADIAL_MOTOR_DIAGRAM_PHOTO_PATH,
  RADIAL_MOTOR_EXTERIOR_PHOTO_PATH,
  TELEMECANIQUE_ZCP21_PHOTO_PATH,
  TELEMECANIQUE_ZCY45_PHOTO_PATH,
  findMachineGroupById,
  findMachinePartById,
} from './machineSchema';
import {
  PREVENTIVE_LUBRICANTS,
  PREVENTIVE_TASKS,
  evaluatePreventiveDueStatus,
  listCoveredPreventivePointNumbers,
} from './preventiveMaintenanceCatalog';
import {
  HYDRO_CLAMP_CONSTANTS,
  INITIAL_MACHINE_CONTROL_STATE,
  INITIAL_MACHINE_SNAPSHOT,
  isHydraulicInterlockSafe,
  solveHydroMechanicalClamping,
  stepMachineSimulation,
  type MachineControlState,
  type MachineKinematicSnapshot,
} from '../three/machineKinematics';
import {
  INJECTION_UNIT_CONSTANTS,
  INITIAL_INJECTION_TUNING,
  evaluateBakeliteProcessWarning,
  solveInjectionUnitKinematics,
} from '../three/assemblies/injectionUnitKinematics';
import {
  RADIAL_MOTOR_CONSTANTS,
  solveRadialPistonMotor,
} from '../three/assemblies/radialPistonMotorKinematics';

test('defines all 3 independent kinematic groups with 23 sub-assemblies including plunger_lock_cylinder, rear_enclosure, Bakelite valves, réglettes, field sensors, YV coils, and oil boiler', () => {
  const ids = MACHINE_GROUPS.map((g) => g.id);
  assert.deepEqual(ids, ['baseGroup', 'clampingGroup', 'injectionGroup']);
  for (const id of ids) {
    const parts = MACHINE_PARTS.filter((p) => p.groupId === id);
    assert.ok(parts.length >= 3, `Expected >= 3 assemblies in ${id}`);
  }

  assert.equal(MACHINE_PARTS.length, 23);
  const uniqueIds = new Set(MACHINE_PARTS.map((p) => p.id));
  assert.equal(uniqueIds.size, MACHINE_PARTS.length);

  assert.ok(findMachinePartById('rear_enclosure'));
  assert.ok(findMachinePartById('plunger_lock_cylinder'));
  assert.ok(findMachinePartById('toggle_mechanism'));
  assert.ok(findMachinePartById('injection_valves'));
  assert.ok(findMachinePartById('injection_reglettes'));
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

test('Hydro-Mechanical kinematics preserve rigid V-arm lengths and translate entire straight V-toggle + carrier rigidly during 140T Plunger stroke', () => {
  const openSol = solveHydroMechanicalClamping(0, 0);
  const midSol = solveHydroMechanicalClamping(0.5, 0);
  const straightSol = solveHydroMechanicalClamping(1, 0);
  const lockedSol = solveHydroMechanicalClamping(
    1,
    HYDRO_CLAMP_CONSTANTS.nominalLockPlunger,
  );
  const fc2Sol = solveHydroMechanicalClamping(
    1,
    HYDRO_CLAMP_CONSTANTS.fc2OvertravelThreshold,
  );

  // Constant rigid forged V-arm lengths across EVERY stage (approach + plunger push + overtravel)
  for (const sol of [openSol, midSol, straightSol, lockedSol, fc2Sol]) {
    assert.ok(
      Math.abs(sol.rearLinkLength - HYDRO_CLAMP_CONSTANTS.armLength) < 1e-6,
      'Rear V-arm length stays strictly constant',
    );
    assert.ok(
      Math.abs(sol.frontLinkLength - HYDRO_CLAMP_CONSTANTS.armLength) < 1e-6,
      'Front V-arm length stays strictly constant',
    );
    assert.ok(
      sol.knuckle.y > D.baseTopY + 0.35,
      'V-knuckle clears base deck cleanly at all angles',
    );
  }

  // Stage 1: Open = deep V shape, FC1 false; Straight = horizontal lock, FC1 true
  assert.equal(openSol.fc1Tripped, false);
  assert.equal(straightSol.fc1Tripped, true);
  assert.ok(openSol.knuckle.y < straightSol.knuckle.y - 0.55);

  // Stage 2: Plunger Ram pushes rearLug, knuckle, movLug, movingPlatenX & approachCylPivot together rigidly!
  const expectedShift = HYDRO_CLAMP_CONSTANTS.plungerNominalLockStroke; // 0.18
  assert.ok(Math.abs(lockedSol.plungerShiftX - expectedShift) < 1e-6);
  assert.ok(
    Math.abs(lockedSol.rearLug.x - straightSol.rearLug.x - expectedShift) < 1e-6,
  );
  assert.ok(
    Math.abs(lockedSol.knuckle.x - straightSol.knuckle.x - expectedShift) < 1e-6,
  );
  assert.ok(
    Math.abs(lockedSol.movLug.x - straightSol.movLug.x - expectedShift) < 1e-6,
  );
  assert.ok(
    Math.abs(
      lockedSol.approachCylPivot.x -
        straightSol.approachCylPivot.x -
        expectedShift,
    ) < 1e-6,
  );
  assert.ok(
    Math.abs(lockedSol.movingPlatenX - D.movingPlatenClosedX) < 1e-6,
    'Nominal 140T lock lands moving platen exactly on movingPlatenClosedX',
  );
  assert.equal(lockedSol.fc2Tripped, false, 'Normal 140T lock MUST NOT trip FC2');
  assert.equal(fc2Sol.fc2Tripped, true, 'Over-travel at 96% MUST trip FC2');
});

test('Two-stage hydro-mechanical closing strictly gates YV4 Plunger on FC1, locks at BP03 160Bar/140T via Clapet without tripping FC2, and holds ZERO breathing during Injection', () => {
  // Interlock blocks hydraulic actuation when Motor OFF or Door OPEN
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

  let ctrl: MachineControlState = {
    ...INITIAL_MACHINE_CONTROL_STATE,
    clampTarget: 'CLOSED',
  };
  let snap: MachineKinematicSnapshot = { ...INITIAL_MACHINE_SNAPSHOT };

  let sawStage1Yv3 = false;
  let sawStage2Yv4AfterFc1 = false;
  for (let i = 0; i < 40; i++) {
    const res = stepMachineSimulation(ctrl, snap, 0.08);
    ctrl = res.control;
    snap = res.snapshot;
    if (snap.activeSolenoids.includes('YV3')) {
      sawStage1Yv3 = true;
    }
    if (!snap.fc1ToggleStraight) {
      assert.equal(
        snap.plungerProgress,
        0,
        'Plunger Ram MUST stay at 0 until V-Toggle straightens and trips FC1!',
      );
      assert.equal(
        snap.activeSolenoids.includes('YV4'),
        false,
        'YV4 MUST NOT energize before FC1 is tripped',
      );
    } else if (snap.activeSolenoids.includes('YV4')) {
      sawStage2Yv4AfterFc1 = true;
    }
    if (snap.pilotCheckValveLocked && snap.bp03PressureReached) break;
  }

  assert.equal(sawStage1Yv3, true, 'Stage 1 activates YV3 small approach cylinder');
  assert.equal(
    sawStage2Yv4AfterFc1,
    true,
    'Stage 2 activates YV4 massive plunger cylinder after FC1 trips',
  );
  assert.equal(snap.fc1ToggleStraight, true);
  assert.equal(snap.bp03PressureReached, true);
  assert.equal(snap.pilotCheckValveLocked, true);
  assert.equal(snap.fc2PlungerMaxLimit, false, 'Normal lock must NOT trip FC2');
  assert.equal(snap.plungerPressureBar, HYDRO_CLAMP_CONSTANTS.bp03LockBar);
  assert.equal(snap.clampingTonnageT, HYDRO_CLAMP_CONSTANTS.maxTonnageT);
  assert.equal(snap.moldSealStatus, 'LOCKED_HERMETIC');

  // Strict Zero-Breathing During Bakelite Injection (YV5)!
  ctrl = { ...ctrl, nozzleTarget: 'ADVANCED', screwTarget: 'INJECTED' };
  for (let i = 0; i < 20; i++) {
    const res = stepMachineSimulation(ctrl, snap, 0.08);
    ctrl = res.control;
    snap = res.snapshot;
    assert.equal(
      snap.pilotCheckValveLocked,
      true,
      'Clapet anti-retour piloté must remain hermetically LOCKED throughout injection',
    );
    assert.equal(
      snap.degassingVentActive,
      false,
      'Zero mold breathing allowed during Bakelite injection!',
    );
    assert.equal(snap.plungerPressureBar, 160);
    assert.equal(snap.clampingTonnageT, 140);
    assert.equal(snap.moldSealStatus, 'LOCKED_HERMETIC');
  }
});

test('FC2 over-travel safety test (no mold mounted) immediately cuts YV4 with ALM-PLONG before Plunger Ram can escape seals', () => {
  let ctrl: MachineControlState = {
    ...INITIAL_MACHINE_CONTROL_STATE,
    clampTarget: 'CLOSED',
    overtravelTestActive: true,
  };
  let snap: MachineKinematicSnapshot = { ...INITIAL_MACHINE_SNAPSHOT };

  for (let i = 0; i < 50; i++) {
    const res = stepMachineSimulation(ctrl, snap, 0.08);
    ctrl = res.control;
    snap = res.snapshot;
    if (snap.fc2PlungerMaxLimit) break;
  }

  assert.equal(snap.fc1ToggleStraight, true);
  assert.equal(snap.fc2PlungerMaxLimit, true, 'FC2 must trip at max safe stroke');
  assert.equal(snap.bp03PressureReached, false, 'No mold -> BP03 never reaches 160 Bar');
  assert.equal(snap.pilotCheckValveLocked, false);
  assert.equal(snap.moldSealStatus, 'OVER_TRAVEL_ALARM');
  assert.equal(snap.alarmCode, 'ALM-PLONG');
  assert.ok(
    snap.plungerProgress <= HYDRO_CLAMP_CONSTANTS.fc2OvertravelThreshold + 0.005,
    'Ram halted before escaping cylinder seals',
  );

  // Confirm YV4 stays cut off on subsequent tick
  const nextTick = stepMachineSimulation(ctrl, snap, 0.08);
  assert.equal(
    nextTick.snapshot.activeSolenoids.includes('YV4'),
    false,
    'YV4 must be immediately cut off once FC2 trips',
  );
});

test('Mold Opening and Controlled Manual Degassing pilot-open Clapet & retract Plunger (YV18) FIRST before folding V-Toggle (YV10)', () => {
  let ctrl: MachineControlState = {
    ...INITIAL_MACHINE_CONTROL_STATE,
    clampTarget: 'OPEN',
  };
  let snap: MachineKinematicSnapshot = {
    ...INITIAL_MACHINE_SNAPSHOT,
    toggleProgress: 1,
    plungerProgress: HYDRO_CLAMP_CONSTANTS.nominalLockPlunger,
    fc1ToggleStraight: true,
    bp03PressureReached: true,
    pilotCheckValveLocked: true,
    plungerPressureBar: 160,
    clampingTonnageT: 140,
  };

  let sawYv18PlungerRetractFirst = false;
  let sawYv10ToggleFoldSecond = false;
  for (let i = 0; i < 40; i++) {
    const res = stepMachineSimulation(ctrl, snap, 0.08);
    ctrl = res.control;
    snap = res.snapshot;
    if (snap.activeSolenoids.includes('YV18')) {
      sawYv18PlungerRetractFirst = true;
      assert.equal(
        snap.toggleProgress,
        1,
        'V-Toggle must remain straight while Plunger retracts via YV18',
      );
      assert.equal(
        snap.pilotCheckValveLocked,
        false,
        'YV18 pilot-opens Clapet anti-retour',
      );
    }
    if (snap.activeSolenoids.includes('YV10')) {
      sawYv10ToggleFoldSecond = true;
      assert.equal(
        snap.plungerProgress,
        0,
        'Plunger must be fully retracted before YV10 folds V-Toggle',
      );
    }
    if (snap.toggleProgress === 0 && snap.plungerProgress === 0) break;
  }

  assert.equal(sawYv18PlungerRetractFirst, true);
  assert.equal(sawYv10ToggleFoldSecond, true);
  assert.equal(snap.toggleProgress, 0);
  assert.equal(snap.plungerProgress, 0);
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

test('Bakelite injection kinematics enforce zero-gap ZCY45 cam contacts, dynamic FC_DOS sliding, reverse charging RPM, and hydraulic valve physics', () => {
  const baseTuning = { ...INITIAL_INJECTION_TUNING, dosageStopPct: 80 };
  // Nozzle retracted (0) + Screw fully injected forward (1.0)
  const injSol = solveInjectionUnitKinematics(0, 1, baseTuning);
  assert.equal(injSol.fcInjContact, true, 'FC_INJ must contact at injectProgress = 1');
  assert.equal(injSol.fcDosContact, false, 'FC_DOS must NOT contact at injectProgress = 1');
  assert.ok(injSol.fcInjDeflectionRad > 0.2, 'FC_INJ lever must physically deflect on contact');
  assert.equal(injSol.fcBuseArContact, true, 'X07 BUSE AR must contact when nozzleProgress = 0');
  assert.equal(injSol.fcBuseAvContact, false, 'X06 BUSE AV must NOT contact when nozzleProgress = 0');

  // Nozzle seated on hot mold (1) + Screw mid-stroke (0.55) -> neither FC_INJ nor FC_DOS contacted!
  const midSol = solveInjectionUnitKinematics(1, 0.55, baseTuning);
  assert.equal(midSol.fcInjContact, false);
  assert.equal(midSol.fcDosContact, false);
  assert.equal(midSol.fcInjDeflectionRad, 0);
  assert.equal(midSol.fcDosDeflectionRad, 0);
  assert.equal(midSol.fcBuseAvContact, true, 'X06 BUSE AV must contact when nozzleProgress = 1');
  assert.equal(midSol.fcBuseArContact, false);

  // Dynamic FC_DOS cam adjustment: sliding dosageStopPct from 50% to 90% moves fcDosLocalX physically along rail
  const smallShot = solveInjectionUnitKinematics(0, 0.5, { ...baseTuning, dosageStopPct: 50 });
  const largeShot = solveInjectionUnitKinematics(0, 0.1, { ...baseTuning, dosageStopPct: 90 });
  assert.equal(smallShot.fcDosContact, true, 'Screw hits FC_DOS at 50% shot stop');
  assert.equal(largeShot.fcDosContact, true, 'Screw hits FC_DOS at 90% shot stop');
  assert.ok(
    largeShot.fcDosLocalX > smallShot.fcDosLocalX + 0.15,
    'Adjustable FC_DOS saddle must translate along the Screw Réglette',
  );
  assert.ok(
    smallShot.effectiveScrewRpmRadSec < 0,
    'Bakelite charging screw rotation must be negative (authentic reverse unscrewing)',
  );

  // Higher Back-Pressure monotonically slows screw charging rate; higher Injection Flow increases inject rate
  const lowBp = solveInjectionUnitKinematics(0, 0.5, { ...baseTuning, backPressureBar: 4, injectionFlowPct: 35 });
  const highBp = solveInjectionUnitKinematics(0, 0.5, { ...baseTuning, backPressureBar: 28, injectionFlowPct: 80 });
  assert.ok(
    highBp.effectiveChargeRate < lowBp.effectiveChargeRate,
    'Higher Contre-pression must throttle oil return and slow screw retreat',
  );
  assert.ok(
    highBp.effectiveInjectRate > lowBp.effectiveInjectRate,
    'Higher Débit d’injection must accelerate forward injection',
  );

  // All 4 thermoset Bakelite process warnings
  assert.equal(
    evaluateBakeliteProcessWarning({
      tuning: { ...baseTuning, backPressureBar: INJECTION_UNIT_CONSTANTS.backPressureWarnHighBar + 4 },
      nozzleSeated: false,
      heaterOn: true,
      screwInjected: false,
      isInjectingNow: false,
    }).code,
    'HIGH_BACK_PRESSURE_CURE_RISK',
  );
  assert.equal(
    evaluateBakeliteProcessWarning({
      tuning: { ...baseTuning, injectionFlowPct: 20 },
      nozzleSeated: false,
      heaterOn: true,
      screwInjected: false,
      isInjectingNow: false,
    }).code,
    'SLOW_INJECTION_POLYMERIZATION_RISK',
  );
  assert.equal(
    evaluateBakeliteProcessWarning({
      tuning: { ...baseTuning, injectionFlowPct: 94 },
      nozzleSeated: false,
      heaterOn: true,
      screwInjected: false,
      isInjectingNow: false,
    }).code,
    'FAST_INJECTION_BURN_RISK',
  );
  assert.equal(
    evaluateBakeliteProcessWarning({
      tuning: baseTuning,
      nozzleSeated: true,
      heaterOn: true,
      screwInjected: true,
      isInjectingNow: false,
    }).code,
    'NOZZLE_HOT_MOLD_CURE_RISK',
  );
});

test('5-cylinder star radial-piston hydraulic motor kinematics stay strictly inside cylinder bores and balance RED/BLUE oil strokes across 360°', () => {
  for (let deg = 0; deg < 360; deg += 30) {
    const rad = (deg * Math.PI) / 180;
    const sol = solveRadialPistonMotor(rad, true);
    assert.equal(sol.cylinders.length, RADIAL_MOTOR_CONSTANTS.cylinderCount);

    const highCount = sol.cylinders.filter((c) => c.oilPhase === 'HIGH_PRESSURE').length;
    const returnCount = sol.cylinders.filter((c) => c.oilPhase === 'RETURN').length;
    assert.ok(highCount >= 2, `At ${deg}°, at least 2 pistons must be on high-pressure power stroke`);
    assert.ok(returnCount >= 2, `At ${deg}°, at least 2 pistons must be on low-pressure return stroke`);

    for (const cyl of sol.cylinders) {
      assert.ok(cyl.strokeNorm01 >= 0 && cyl.strokeNorm01 <= 1);
      assert.ok(cyl.oilChamberHeight > 0.01, 'Oil chamber must never invert or collapse');
      assert.ok(Math.abs(cyl.rodSwingAngleRad) < 0.35, 'Con-rod swing angle stays physically bounded');
    }
  }
});

test('authentic BILLION sheet 5-18 diagram path, offline Telemecanique & radial motor reference photos, and lubricant references are present', () => {
  assert.ok(MACHINE_MANUAL_DIAGRAM_PATH.endsWith('.jpg'));
  assert.ok(TELEMECANIQUE_ZCP21_PHOTO_PATH.startsWith('/assets/aistudio/'));
  assert.ok(TELEMECANIQUE_ZCY45_PHOTO_PATH.startsWith('/assets/aistudio/'));
  assert.ok(RADIAL_MOTOR_EXTERIOR_PHOTO_PATH.startsWith('/assets/aistudio/'));
  assert.ok(RADIAL_MOTOR_CUTAWAY_PHOTO_PATH.startsWith('/assets/aistudio/'));
  assert.ok(RADIAL_MOTOR_DIAGRAM_PHOTO_PATH.startsWith('/assets/aistudio/'));
  const allLubricants = MACHINE_PARTS.flatMap((p) =>
    p.maintenancePoints.map((m) => m.lubricant ?? ''),
  ).join(' | ');
  assert.match(allLubricants, /MOBILUX EP1/);
  assert.match(allLubricants, /MOBIL VACTRA 3/);
  assert.match(allLubricants, /MOBIL DTE 25/);
});

test('Rear Ejector Fin de course (X14) interlock blocks mold closing with ALM-EJECT while ejector pins are extended', () => {
  const blockedCtrl: MachineControlState = {
    ...INITIAL_MACHINE_CONTROL_STATE,
    clampTarget: 'CLOSED',
    ejectorTarget: 'ADVANCED',
  };
  const extendedSnap: MachineKinematicSnapshot = {
    ...INITIAL_MACHINE_SNAPSHOT,
    ejectorProgress: 0.92,
  };
  const res = stepMachineSimulation(blockedCtrl, extendedSnap, 0.08);
  assert.equal(res.snapshot.alarmCode, 'ALM-EJECT');
  assert.equal(res.snapshot.toggleProgress, 0, 'Toggle MUST remain open while ejector is extended');
  assert.equal(res.snapshot.activeSolenoids.includes('YV3'), false);
  assert.equal(res.snapshot.activeSolenoids.includes('YV4'), false);
  assert.equal(res.snapshot.activeInputs.includes('X14'), false);

  // Retract ejector back to X14 -> closing proceeds automatically
  let ctrl: MachineControlState = { ...res.control, ejectorTarget: 'RETRACTED' };
  let snap: MachineKinematicSnapshot = res.snapshot;
  for (let i = 0; i < 30; i++) {
    const stepRes = stepMachineSimulation(ctrl, snap, 0.08);
    ctrl = stepRes.control;
    snap = stepRes.snapshot;
    if (snap.ejectorProgress <= 0.01 && snap.toggleProgress > 0.1) break;
  }
  assert.ok(snap.ejectorProgress <= 0.02);
  assert.ok(snap.activeInputs.includes('X14'));
  assert.ok(snap.toggleProgress > 0.1, 'Mold closing resumes cleanly once X14 confirms ejector retraction');
});

test('Main machine CHARGING depletes Hopper Bakelite powder sight-glass and Ejection drops cured part under gravity', () => {
  let ctrl: MachineControlState = {
    ...INITIAL_MACHINE_CONTROL_STATE,
    screwTarget: 'CHARGING',
  };
  let snap: MachineKinematicSnapshot = {
    ...INITIAL_MACHINE_SNAPSHOT,
    injectProgress: 0.98,
    hopperPowderNorm: 0.86,
  };

  for (let i = 0; i < 18; i++) {
    const res = stepMachineSimulation(ctrl, snap, 0.08);
    ctrl = res.control;
    snap = res.snapshot;
  }
  assert.ok(
    snap.hopperPowderNorm < 0.78,
    `Expected Hopper powder sight-glass to deplete during CHARGING, got ${snap.hopperPowderNorm}`,
  );

  // Trigger Hydraulic Ejector with Mold OPEN -> part detaches past 70% stroke and drops to 1.0 under gravity
  ctrl = { ...INITIAL_MACHINE_CONTROL_STATE, clampTarget: 'OPEN', ejectorTarget: 'ADVANCED' };
  snap = { ...INITIAL_MACHINE_SNAPSHOT, toggleProgress: 0, ejectorProgress: 0, ejectedPartDropNorm: 0 };
  for (let i = 0; i < 24; i++) {
    const res = stepMachineSimulation(ctrl, snap, 0.08);
    ctrl = res.control;
    snap = res.snapshot;
  }
  assert.equal(snap.ejectorProgress, 1);
  assert.ok(
    snap.ejectedPartDropNorm >= 0.95,
    `Expected cured Bakelite part to drop under gravity after ejection, got ${snap.ejectedPartDropNorm}`,
  );
});

test('Horizontal Inverted L-Bar enforces inverted FC_VER (Left=Locked) / FC_DEVER (Right=Open) contact, cycle stroke saving, and ALM-TOGGLE-CRUSH protection', () => {
  // 1. Nominal open state (plunger = 0, lBar = 0 mm): RIGHT switch FC_DEVER hits L-bar; LEFT switch FC_VER is clear!
  const openSol = solveHydroMechanicalClamping(0, 0, 0);
  assert.equal(openSol.fcDeverTripped, true, 'FC_DEVER (right switch) must contact L-Bar at open rest');
  assert.equal(openSol.fcVerTripped, false, 'FC_VER (left switch) must NOT contact L-Bar at open rest');
  assert.ok(openSol.fcVerWorldX < openSol.lBarTipWorldX, 'FC_VER must sit to the LEFT of L-Bar striker leg');
  assert.ok(openSol.fcDeverWorldX > openSol.lBarTipWorldX, 'FC_DEVER must sit to the RIGHT of L-Bar striker leg');

  // 2. Mid-stroke (plunger = 0.40): NEITHER switch touches the L-Bar tip!
  const midSol = solveHydroMechanicalClamping(1, 0.4, 0);
  assert.equal(midSol.fcVerTripped, false);
  assert.equal(midSol.fcDeverTripped, false);

  // 3. Nominal locked state (plunger = nominalLockPlunger, lBar = 0 mm): LEFT switch FC_VER hits L-Bar; RIGHT switch FC_DEVER is clear!
  const lockSol = solveHydroMechanicalClamping(1, HYDRO_CLAMP_CONSTANTS.nominalLockPlunger, 0);
  assert.equal(lockSol.fcVerTripped, true, 'FC_VER (left switch) must contact L-Bar at nominal 140T lock');
  assert.equal(lockSol.fcDeverTripped, false, 'FC_DEVER (right switch) must be clear at nominal 140T lock');

  // 4. Cycle-time & oil optimization (+8 mm): opening YV18 stops Plunger EARLY at FC_DEVER instead of 0!
  let ctrl: MachineControlState = {
    ...INITIAL_MACHINE_CONTROL_STATE,
    clampTarget: 'OPEN',
    lBarOffsetMm: 8,
  };
  let snap: MachineKinematicSnapshot = {
    ...INITIAL_MACHINE_SNAPSHOT,
    toggleProgress: 1,
    plungerProgress: 0.85,
    pilotCheckValveLocked: true,
    plungerPressureBar: 160,
  };
  for (let i = 0; i < 45; i++) {
    const res = stepMachineSimulation(ctrl, snap, 0.08);
    ctrl = res.control;
    snap = res.snapshot;
  }
  assert.ok(snap.toggleProgress <= 0.01, 'V-Toggle must fold open after FC_DEVER halts plunger');
  assert.ok(
    snap.plungerProgress > 0.08,
    `Expected FC_DEVER to halt plunger early (>0.08) at +8mm L-Bar, got ${snap.plungerProgress}`,
  );
  assert.equal(snap.fcDeverUnlocked, true, 'FC_DEVER must be active at early retraction stop');
  assert.ok(snap.cycleStrokeSavedPct > 0, 'Must report positive plunger stroke savings');
  assert.ok(snap.activeInputs.includes('FC_DEVER'));

  // 5. Dangerous over-advance (+18 mm > +12 mm): closing triggers ALM-TOGGLE-CRUSH BEFORE FC1 with BP03 = 0 Bar!
  let crushCtrl: MachineControlState = {
    ...INITIAL_MACHINE_CONTROL_STATE,
    clampTarget: 'CLOSED',
    lBarOffsetMm: 18,
  };
  let crushSnap: MachineKinematicSnapshot = {
    ...INITIAL_MACHINE_SNAPSHOT,
    toggleProgress: 0,
    plungerProgress: 0.25,
  };
  for (let i = 0; i < 30; i++) {
    const res = stepMachineSimulation(crushCtrl, crushSnap, 0.08);
    crushCtrl = res.control;
    crushSnap = res.snapshot;
  }
  assert.equal(crushSnap.alarmCode, 'ALM-TOGGLE-CRUSH');
  assert.equal(crushSnap.moldSealStatus, 'TOGGLE_CRUSH_ALARM');
  assert.equal(crushSnap.fc1ToggleStraight, false, 'Collision occurs BEFORE V-Toggle reaches FC1 straightness');
  assert.equal(crushSnap.plungerPressureBar, 0, 'BP03 reads 0 Bar because it does not monitor the small V-Toggle cylinder');
});

test('Nominal L-Bar calibration seals Bakelite mold 100% flush (zero gap) while giving FC2 a generous independent piston over-travel margin', () => {
  const lockSol = solveHydroMechanicalClamping(1, HYDRO_CLAMP_CONSTANTS.nominalLockPlunger, 0);
  const movingMoldPartingX = lockSol.movingPlatenX + 0.18 + 0.66;
  const fixedMoldPartingX = D.fixedPlatenX - 0.21 - 0.66;
  assert.ok(
    Math.abs(movingMoldPartingX - fixedMoldPartingX) < 1e-6,
    `Expected zero-gap mold closure (-0.62), got moving=${movingMoldPartingX.toFixed(4)} vs fixed=${fixedMoldPartingX.toFixed(4)}`,
  );

  const fc2TriggerShift =
    HYDRO_CLAMP_CONSTANTS.fc2OvertravelThreshold * HYDRO_CLAMP_CONSTANTS.plungerMaxStroke;
  const safetyMargin = fc2TriggerShift - HYDRO_CLAMP_CONSTANTS.plungerNominalLockStroke;
  assert.ok(
    safetyMargin >= 0.18,
    `Expected generous FC2 independent piston margin (>= 0.18), got ${safetyMargin.toFixed(4)}`,
  );
  assert.equal(lockSol.fcVerTripped, true);
  assert.equal(lockSol.fc2Tripped, false);
});

test('BILLION Feuillet 5-18 preventive maintenance catalog covers all 36 points, 3 Mobil lubricants, and accurate hour-meter due checks', () => {
  assert.equal(PREVENTIVE_LUBRICANTS.length, 3);
  assert.ok(PREVENTIVE_TASKS.length >= 20);

  const covered = listCoveredPreventivePointNumbers();
  assert.equal(covered.length, 36, 'Catalog must cover all 36 numbered points on BILLION Feuillet 5-18');
  assert.equal(covered[0], 1);
  assert.equal(covered[35], 36);

  const dueAt300 = evaluatePreventiveDueStatus(300);
  assert.equal(dueAt300.find((d) => d.interval === '300h')?.isDueNow, true);
  assert.equal(dueAt300.find((d) => d.interval === '50h')?.isDueNow, true);
  assert.equal(dueAt300.find((d) => d.interval === '3000h')?.isDueNow, false);

  const dueAt3000 = evaluatePreventiveDueStatus(3000);
  assert.equal(dueAt3000.find((d) => d.interval === '3000h')?.isDueNow, true);
  assert.equal(dueAt3000.find((d) => d.interval === '1000h')?.isDueNow, true);
});


