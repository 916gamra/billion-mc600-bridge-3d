import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BAKELITE_SCREW_GEO,
  BAKELITE_SCREW_PARTS,
  BAKELITE_SCREW_REFERENCE_ASSETS,
  BAKELITE_THERMAL_LIMITS,
  BakeliteScrewState,
  INITIAL_BAKELITE_SCREW_STATE,
  findBakeliteScrewPartById,
  stepBakeliteScrew,
} from './bakeliteScrewState';

test('DOSAGE rotates screw in reverse, opens Clapet ring forward, and builds Melt Cushion up to target stop', () => {
  let state: BakeliteScrewState = {
    ...INITIAL_BAKELITE_SCREW_STATE,
    phase: 'DOSAGE',
    screwRetractNorm: 0.15,
    meltCushionNorm: 0.15,
    clapetRingOpenNorm: 0.0,
    dosageTargetPct: 80,
  };
  const startAngle = state.screwAngleRad;

  for (let i = 0; i < 45; i++) {
    state = stepBakeliteScrew(state, 0.1);
  }

  assert.equal(state.clapetState, 'OPEN_DOSAGE');
  assert.equal(state.clapetRingOpenNorm, 1.0);
  assert.ok(state.screwRetractNorm >= 0.795 && state.screwRetractNorm <= 0.805);
  assert.notEqual(state.screwAngleRad, startAngle);
  assert.equal(state.thermalCureSeizure, false);
});

test('Healthy INJECTION seals Clapet 100%, stops screw spin, fills mold to 100%, and preserves nominal Matelas cushion', () => {
  let state: BakeliteScrewState = {
    ...INITIAL_BAKELITE_SCREW_STATE,
    phase: 'INJECTION',
    screwRetractNorm: 0.85,
    meltCushionNorm: 0.85,
    moldFillNorm: 0,
    clapetRingOpenNorm: 1.0,
    wornClapetFault: false,
  };
  const frozenAngle = state.screwAngleRad;

  for (let i = 0; i < 30; i++) {
    state = stepBakeliteScrew(state, 0.1);
  }

  assert.equal(state.screwAngleRad, frozenAngle, 'Screw must NOT rotate during Injection');
  assert.equal(state.clapetState, 'SEALED_INJECTION');
  assert.ok(state.clapetRingOpenNorm < 0.05);
  assert.equal(state.moldFillNorm, 1.0);
  assert.ok(
    Math.abs(state.meltCushionNorm - BAKELITE_THERMAL_LIMITS.nominalCushionNorm) < 0.01,
    `Expected nominal cushion preserved, got ${state.meltCushionNorm}`,
  );
});

test('Worn Clapet fault leaks Bakelite backward, bottoms out screw to ~0 cushion, and produces a Short-Shot mold fill', () => {
  let state: BakeliteScrewState = {
    ...INITIAL_BAKELITE_SCREW_STATE,
    phase: 'INJECTION',
    screwRetractNorm: 0.85,
    meltCushionNorm: 0.85,
    moldFillNorm: 0,
    wornClapetFault: true,
  };

  for (let i = 0; i < 30; i++) {
    state = stepBakeliteScrew(state, 0.1);
  }

  assert.equal(state.clapetState, 'LEAKING_WORN');
  assert.ok(state.screwRetractNorm <= 0.02, 'Worn Clapet should bottom out screw forward');
  assert.ok(state.moldFillNorm < 0.7, `Expected short-shot (<70%), got ${state.moldFillNorm}`);
});

test('Overheating Bakelite oil jacket above 116°C triggers thermoset curing seizure and locks screw', () => {
  let state: BakeliteScrewState = {
    ...INITIAL_BAKELITE_SCREW_STATE,
    phase: 'DOSAGE',
    oilTempSetpointC: 124,
    meltTempC: 118,
  };
  const lockedPos = state.screwRetractNorm;
  const lockedAngle = state.screwAngleRad;

  state = stepBakeliteScrew(state, 0.1);

  assert.equal(state.thermalCureSeizure, true);
  assert.equal(state.screwRetractNorm, lockedPos);
  assert.equal(state.screwAngleRad, lockedAngle);
});

test('Bakelite screw retracts roughly half the barrel and never passes barrel mouth at full forward stop', () => {
  const barrelLen = BAKELITE_SCREW_GEO.barrelEndX - BAKELITE_SCREW_GEO.barrelStartX;
  const strokeRatio = BAKELITE_SCREW_GEO.maxScrewStroke / barrelLen;
  assert.ok(strokeRatio >= 0.40 && strokeRatio <= 0.56, `Expected half-barrel stroke ratio, got ${strokeRatio}`);

  // At screwRetractNorm = 0 (full forward stop), Pointe nose must remain strictly inside barrelStartX
  const forwardNoseX = BAKELITE_SCREW_GEO.pointeNoseLocalX;
  assert.ok(
    forwardNoseX > BAKELITE_SCREW_GEO.barrelStartX,
    `Screw nose (${forwardNoseX}) must NOT pass barrelStartX (${BAKELITE_SCREW_GEO.barrelStartX})`,
  );

  // At screwRetractNorm = 1 (100% dosage), Pointe nose sits near mid-barrel
  const retractedNoseX = BAKELITE_SCREW_GEO.pointeNoseLocalX + BAKELITE_SCREW_GEO.maxScrewStroke;
  const barrelMidX = (BAKELITE_SCREW_GEO.barrelStartX + BAKELITE_SCREW_GEO.barrelEndX) * 0.5;
  assert.ok(
    Math.abs(retractedNoseX - barrelMidX) < 0.25,
    `Retracted nose (${retractedNoseX}) should be near barrel midpoint (${barrelMidX})`,
  );
});

test('Bakelite screw catalog exposes all 10 sub-parts and 4 local offline reference assets', () => {
  assert.equal(BAKELITE_SCREW_PARTS.length, 10);
  assert.equal(BAKELITE_SCREW_REFERENCE_ASSETS.length, 4);
  for (const part of BAKELITE_SCREW_PARTS) {
    assert.equal(findBakeliteScrewPartById(part.id)?.id, part.id);
  }
  for (const asset of BAKELITE_SCREW_REFERENCE_ASSETS) {
    assert.ok(asset.path.startsWith('/assets/aistudio/'));
  }
});

test('Oil thermoregulator pump circulates continuously while hydraulic screw motor spins reverse only in DOSAGE', () => {
  const dosageStep = stepBakeliteScrew(
    { ...INITIAL_BAKELITE_SCREW_STATE, phase: 'DOSAGE', screwRetractNorm: 0.25 },
    0.1,
  );
  assert.ok(dosageStep.oilFlowLpm > 25, 'Oil circulation flow must stay active');
  assert.ok(dosageStep.oilPumpAngleRad > 0, 'Oil pump impeller must rotate');
  assert.ok(dosageStep.screwMotorRpm < 0, 'Screw motor must spin in reverse (negative RPM) during Dosage');

  const injStep = stepBakeliteScrew(
    { ...dosageStep, phase: 'INJECTION' },
    0.1,
  );
  assert.equal(injStep.screwMotorRpm, 0, 'Screw motor must stop rotating (0 RPM) during Injection');

  const seizedStep = stepBakeliteScrew(
    { ...INITIAL_BAKELITE_SCREW_STATE, phase: 'DOSAGE', oilTempSetpointC: 125, meltTempC: 118 },
    0.1,
  );
  assert.equal(seizedStep.thermalCureSeizure, true);
  assert.equal(seizedStep.screwMotorRpm, 0, 'Screw motor must stall to 0 RPM upon thermal cure seizure');
  assert.ok(seizedStep.oilFlowLpm > 25, 'Oil pump keeps circulating to attempt cooling');
});

test('Helical flights stay under Hopper across full stroke [0..1] without passing over rear Racleurs seals', () => {
  const hopperFrontX = BAKELITE_SCREW_GEO.hopperCenterX - 0.12;
  const hopperRearX = BAKELITE_SCREW_GEO.hopperCenterX + 0.12;

  // At 0% forward stop: flights must cover rear edge of Hopper so smooth shaft stays outside Hopper
  assert.ok(
    BAKELITE_SCREW_GEO.flightStartLocalX < hopperFrontX &&
      BAKELITE_SCREW_GEO.flightEndLocalX >= hopperRearX,
    'At 0% stroke, helical flights must span under the entire Hopper opening',
  );

  // At 100% dosage retraction (+maxScrewStroke): flights still cover Hopper AND stop strictly before Racleurs
  const retractedStart = BAKELITE_SCREW_GEO.flightStartLocalX + BAKELITE_SCREW_GEO.maxScrewStroke;
  const retractedEnd = BAKELITE_SCREW_GEO.flightEndLocalX + BAKELITE_SCREW_GEO.maxScrewStroke;
  assert.ok(
    retractedStart < hopperFrontX,
    `At 100% dosage, helical flights (${retractedStart}) must remain ahead of Hopper (${hopperFrontX})`,
  );
  assert.ok(
    retractedEnd < BAKELITE_SCREW_GEO.racleurSealX,
    `At 100% dosage, helical flights tail (${retractedEnd}) must NEVER pass rear Racleurs (${BAKELITE_SCREW_GEO.racleurSealX})`,
  );
});

test('PURGE_AIR retracts nozzle (Recul buse), emits purge stream, and empties melt cushion', () => {
  let state: BakeliteScrewState = {
    ...INITIAL_BAKELITE_SCREW_STATE,
    phase: 'PURGE_AIR',
    nozzleRetracted: false,
    screwRetractNorm: 0.8,
    meltCushionNorm: 0.8,
  };

  state = stepBakeliteScrew(state, 0.1);
  assert.equal(state.nozzleRetracted, true);
  assert.equal(state.purgeStreamActive, true);

  for (let i = 0; i < 20; i++) {
    state = stepBakeliteScrew(state, 0.1);
  }
  assert.ok(state.screwRetractNorm <= 0.03, 'Purge must empty barrel forward');
  assert.equal(state.purgeStreamActive, false, 'Purge stream stops once barrel is empty');
});

test('EJECTION opens mold, extends Batterie d ejection, and returns flush via Ressorts de rappel', () => {
  let state: BakeliteScrewState = {
    ...INITIAL_BAKELITE_SCREW_STATE,
    phase: 'EJECTION',
    moldOpenNorm: 0,
    ejectorNorm: 0,
    moldFillNorm: 1.0,
  };

  let peakEjector = 0;
  for (let i = 0; i < 22; i++) {
    state = stepBakeliteScrew(state, 0.1);
    if (state.ejectorNorm > peakEjector) peakEjector = state.ejectorNorm;
  }

  assert.equal(state.nozzleRetracted, true);
  assert.equal(state.moldOpenNorm, 1.0);
  assert.ok(peakEjector > 0.7, `Expected ejector battery to extend, peaked at ${peakEjector}`);
  assert.ok(state.ejectorNorm < 0.15, `Expected Ressorts de rappel to retract ejector, got ${state.ejectorNorm}`);
});

test('Idle spinning in place triggers shear cure seizure while 50C cooldown lowers oil setpoint', () => {
  let state: BakeliteScrewState = {
    ...INITIAL_BAKELITE_SCREW_STATE,
    phase: 'IDLE',
    idleSpinFault: true,
    oilTempSetpointC: 92,
    meltTempC: 94,
  };

  for (let i = 0; i < 25; i++) {
    state = stepBakeliteScrew(state, 0.1);
  }
  assert.equal(state.thermalCureSeizure, true, 'Idle spinning in place must cause ALM-CURE seizure');
  assert.equal(state.screwMotorRpm, 0);

  let coolingState: BakeliteScrewState = {
    ...INITIAL_BAKELITE_SCREW_STATE,
    phase: 'IDLE',
    cooldown50Mode: true,
    oilTempSetpointC: 90,
    meltTempC: 92,
  };
  for (let i = 0; i < 30; i++) {
    coolingState = stepBakeliteScrew(coolingState, 0.1);
  }
  assert.equal(coolingState.oilTempSetpointC, BAKELITE_THERMAL_LIMITS.cooldownStopC);
  assert.ok(coolingState.meltTempC < 65, `Expected cooldown toward 50C, got ${coolingState.meltTempC}`);
});

test('DOSAGE visibly depletes Hopper Bakelite powder and EJECTION detaches & drops part under gravity', () => {
  let state: BakeliteScrewState = {
    ...INITIAL_BAKELITE_SCREW_STATE,
    phase: 'DOSAGE',
    screwRetractNorm: 0.1,
    hopperPowderNorm: 0.9,
  };
  for (let i = 0; i < 25; i++) {
    state = stepBakeliteScrew(state, 0.1);
  }
  assert.ok(
    state.hopperPowderNorm < 0.72,
    `Expected hopper powder to deplete during DOSAGE, got ${state.hopperPowderNorm}`,
  );

  let ejState: BakeliteScrewState = {
    ...state,
    phase: 'EJECTION',
    moldOpenNorm: 0,
    ejectorNorm: 0,
    partDropNorm: 0,
    moldFillNorm: 1.0,
    phaseTimerSec: 0,
  };
  for (let i = 0; i < 24; i++) {
    ejState = stepBakeliteScrew(ejState, 0.1);
  }
  assert.ok(
    ejState.partDropNorm >= 0.95,
    `Expected molded Bakelite part to drop under gravity during EJECTION, got ${ejState.partDropNorm}`,
  );
});



