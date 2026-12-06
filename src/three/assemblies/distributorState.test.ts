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
  assert.ok(state.testCylinderPos > 0.48);

  // De-energize L1 -> single return spring snaps spool back to Repos (-1) and retracts cylinder
  state = { ...state, singleCoilOn: false };
  const afterPos = state.testCylinderPos;
  for (let i = 0; i < 12; i++) {
    state = stepDistributorState(state, 0.05);
  }
  assert.equal(state.coilALedOn, false);
  assert.equal(state.spoolPos, -1);
  assert.equal(state.portAState, 'T');
  assert.equal(state.portBState, 'P');
  assert.ok(state.testCylinderPos < afterPos);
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
  assert.ok(state.ejectCylinderPos > 0.4);
  assert.equal(BANK_STATION_SPECS.length, 6);
});

test('All distributor sub-parts and all 10 real workshop reference photos exist on disk', () => {
  assert.equal(DISTRIBUTOR_PARTS.length, 10);
  assert.equal(DISTRIBUTOR_REFERENCE_ASSETS.length, 10);

  const rootDir = resolve(process.cwd(), 'public');
  for (const asset of DISTRIBUTOR_REFERENCE_ASSETS) {
    const filePath = resolve(rootDir, asset.path.replace(/^\//, ''));
    assert.ok(existsSync(filePath), `Missing distributor reference image: ${filePath}`);
  }
});
