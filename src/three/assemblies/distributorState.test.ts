import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';
import {
  BANK_STATION_SPECS,
  DISTRIBUTOR_PARTS,
  DISTRIBUTOR_REFERENCE_ASSETS,
  DistributorState,
  INITIAL_DISTRIBUTOR_STATE,
  computeActuatorPhysics,
  computeCylinderChamberLayout,
  computeHoseSpec,
  stepDistributorState,
} from './distributorState';

test('SINGLE_4_2 valve extends cylinder on L1 ON and spring auto-returns spool & cylinder on L1 OFF', () => {
  let state: DistributorState = {
    ...INITIAL_DISTRIBUTOR_STATE,
    mode: 'SINGLE_4_2' as const,
    singleCoilOn: true,
    testCylinderPos: 0.2,
    spoolPos: -1,
  };

  for (let i = 0; i < 15; i++) {
    state = stepDistributorState(state, 0.05);
  }
  assert.equal(state.coilALedOn, true);
  assert.equal(state.coilBLedOn, false);
  assert.equal(state.spoolPos, 1);
  assert.equal(state.portAState, 'P');
  assert.equal(state.portBState, 'T');
  assert.ok(state.testCylinderPos > 0.44);

  // De-energize L1 -> single return spring snaps spool back to Repos (-1) and retracts cylinder faster (differential area)
  state = { ...state, singleCoilOn: false };
  const afterPos = state.testCylinderPos;
  for (let i = 0; i < 12; i++) {
    state = stepDistributorState(state, 0.05);
  }
  assert.equal(state.coilALedOn, false);
  assert.equal(state.spoolPos, -1);
  assert.equal(state.portAState, 'T');
  assert.equal(state.portBState, 'P');
  assert.ok(state.testCylinderPos < afterPos - 0.15);
});

test('DOUBLE_4_3 valve moves cylinder bidirectionally with L1/L2 and holds position in Repos (0)', () => {
  let state: DistributorState = {
    ...INITIAL_DISTRIBUTOR_STATE,
    mode: 'DOUBLE_4_3' as const,
    centerType: 'TANDEM_PT' as const,
    doubleCommand: 'L1_A' as const,
    testCylinderPos: 0.4,
  };

  for (let i = 0; i < 10; i++) state = stepDistributorState(state, 0.05);
  assert.equal(state.coilALedOn, true);
  assert.equal(state.coilBLedOn, false);
  assert.equal(state.spoolPos, -1);
  assert.equal(state.portAState, 'P');
  assert.equal(state.portBState, 'T');
  const extendedPos = state.testCylinderPos;
  assert.ok(extendedPos > 0.55);

  // Center Repos -> dual centering springs hold cylinder stationary and tandem bypasses P->T
  state = { ...state, doubleCommand: 'REPOS' };
  for (let i = 0; i < 10; i++) state = stepDistributorState(state, 0.05);
  assert.equal(state.spoolPos, 0);
  assert.equal(state.portAState, 'BLOCKED');
  assert.equal(state.portBState, 'BLOCKED');
  assert.equal(state.pumpToTankBypass, true);
  assert.ok(Math.abs(state.testCylinderPos - extendedPos) < 0.08);

  // L2_B -> reverses flow P->B, A->T and retracts cylinder
  state = { ...state, doubleCommand: 'L2_B' };
  for (let i = 0; i < 10; i++) state = stepDistributorState(state, 0.05);
  assert.equal(state.coilBLedOn, true);
  assert.equal(state.spoolPos, 1);
  assert.equal(state.portAState, 'T');
  assert.equal(state.portBState, 'P');
  assert.ok(state.testCylinderPos < extendedPos - 0.15);
});

test('COIL_BURNT blocks electrical actuation until manual override pin pushes spool; SPOOL_JAMMED locks spool', () => {
  let state: DistributorState = {
    ...INITIAL_DISTRIBUTOR_STATE,
    mode: 'DOUBLE_4_3' as const,
    doubleCommand: 'L1_A' as const,
    faultType: 'COIL_BURNT' as const,
  };
  for (let i = 0; i < 8; i++) state = stepDistributorState(state, 0.05);
  assert.equal(state.spoolPos, 0);

  // Manual override screwdriver push overcomes burnt coil
  state = { ...state, manualOverrideA: true };
  for (let i = 0; i < 8; i++) state = stepDistributorState(state, 0.05);
  assert.equal(state.spoolPos, -1);

  // Spool jammed locks spool off-center even when returning to REPOS
  state = { ...state, faultType: 'SPOOL_JAMMED', manualOverrideA: false, doubleCommand: 'REPOS' };
  for (let i = 0; i < 8; i++) state = stepDistributorState(state, 0.05);
  assert.equal(state.spoolPos, -1);
});

test('BANK_MULTI activates all 6 stations and moves corresponding Clamp, Inject, and Eject cylinders', () => {
  let state: DistributorState = {
    ...INITIAL_DISTRIBUTOR_STATE,
    mode: 'BANK_MULTI' as const,
    bankStationCommands: ['A', 'NONE', 'NONE', 'A', 'NONE', 'A'] as Array<'NONE' | 'A' | 'B'>,
    clampCylinderPos: 0.2,
    injectCylinderPos: 0.2,
    ejectCylinderPos: 0.2,
  };

  for (let i = 0; i < 8; i++) state = stepDistributorState(state, 0.05);
  assert.ok(state.clampCylinderPos > 0.35);
  assert.ok(state.injectCylinderPos > 0.35);
  assert.ok(state.ejectCylinderPos > 0.38);
  assert.equal(BANK_STATION_SPECS.length, 6);
});

test('Cylinder chamber layout strictly bounds Chamber A and Chamber B inside cylinder bore along X', () => {
  const bodyLen = 1.04;
  const endCap = 0.09;
  const gland = 0.14;
  const pistonT = 0.1;

  for (const s of [0, 0.15, 0.5, 0.85, 1]) {
    const lay = computeCylinderChamberLayout(bodyLen, endCap, gland, pistonT, s);
    assert.ok(lay.chamberALen > 0, `chamberALen must be positive at stroke=${s}`);
    assert.ok(lay.chamberBLen > 0, `chamberBLen must be positive at stroke=${s}`);
    assert.ok(
      lay.chamberACenterX - lay.chamberALen * 0.5 >= lay.rearInnerX - 1e-6,
      `Chamber A must never protrude past rear end cap at stroke=${s}`,
    );
    assert.ok(
      lay.chamberACenterX + lay.chamberALen * 0.5 <= lay.pistonLeftX + 1e-6,
      `Chamber A must never penetrate piston at stroke=${s}`,
    );
    assert.ok(
      lay.chamberBCenterX - lay.chamberBLen * 0.5 >= lay.pistonRightX - 1e-6,
      `Chamber B must never penetrate piston at stroke=${s}`,
    );
    assert.ok(
      lay.chamberBCenterX + lay.chamberBLen * 0.5 <= lay.frontInnerX + 1e-6,
      `Chamber B must never protrude past front gland at stroke=${s}`,
    );
  }
});

test('Actuator physics compute dimensional kN forces & hose safety warnings accurately', () => {
  const hyd = computeActuatorPhysics('HYDRAULIC_WELDED', 160);
  const mill = computeActuatorPhysics('HYDRAULIC_MILL', 260);
  const pneu = computeActuatorPhysics('PNEUMATIC_ISO15552', 6.5);

  // 50mm bore @ 160 Bar -> A1 = 1963.5 mm², F = 31.42 kN
  assert.ok(hyd.extendForceKn > 31 && hyd.extendForceKn < 32);
  assert.ok(hyd.retractForceKn < hyd.extendForceKn);
  assert.ok(hyd.retractSpeedRatio > 1.5);

  // Heavy Mill-Type 80mm bore @ 260 Bar -> >130 kN (~13.3T)
  assert.ok(mill.extendForceKn > 130);

  // Pneumatic ISO 15552 50mm bore @ 6.5 Bar -> ~1.28 kN
  assert.ok(pneu.extendForceKn > 1.2 && pneu.extendForceKn < 1.35);

  // 2SN (215 Bar max) on Mill-Type 260 Bar triggers safety warning; 4SP (380 Bar) clears it
  const warnHose = computeHoseSpec('HYDRAULIC_MILL', 'EN853_2SN', 'BANJO_BOLT', 260);
  assert.ok(warnHose.pressureWarningAr !== null);
  const safeHose = computeHoseSpec('HYDRAULIC_MILL', 'EN856_4SP', 'ELBOW_90', 260);
  assert.equal(safeHose.pressureWarningAr, null);
});

test('All 11 distributor/actuator sub-parts and all 18 real workshop reference photos exist on disk', () => {
  assert.equal(DISTRIBUTOR_PARTS.length, 11);
  assert.equal(DISTRIBUTOR_REFERENCE_ASSETS.length, 18);

  const rootDir = resolve(process.cwd(), 'public');
  for (const asset of DISTRIBUTOR_REFERENCE_ASSETS) {
    const filePath = resolve(rootDir, asset.path.replace(/^\//, ''));
    assert.ok(existsSync(filePath), `Missing distributor reference image: ${filePath}`);
  }
});
