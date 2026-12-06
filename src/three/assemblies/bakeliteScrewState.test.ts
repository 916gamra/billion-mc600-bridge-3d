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

test('Bakelite screw catalog exposes all 8 sub-parts and 4 local offline reference assets', () => {
  assert.equal(BAKELITE_SCREW_PARTS.length, 8);
  assert.equal(BAKELITE_SCREW_REFERENCE_ASSETS.length, 4);
  for (const part of BAKELITE_SCREW_PARTS) {
    assert.equal(findBakeliteScrewPartById(part.id)?.id, part.id);
  }
  for (const asset of BAKELITE_SCREW_REFERENCE_ASSETS) {
    assert.ok(asset.path.startsWith('/assets/aistudio/'));
  }
});

