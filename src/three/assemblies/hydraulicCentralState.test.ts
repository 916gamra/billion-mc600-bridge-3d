import assert from 'node:assert/strict';
import test from 'node:test';
import {
  HYDRAULIC_CENTRAL_CONSTANTS,
  HYDRAULIC_CENTRAL_PARTS,
  HYDRAULIC_CENTRAL_REFERENCE_ASSETS,
  INITIAL_HYDRAULIC_CENTRAL_STATE,
  type HydraulicCentralState,
  findHydraulicCentralPartById,
  stepHydraulicCentral,
} from './hydraulicCentralState';

test('all 10 hydraulic central sub-parts and all 12 local reference photos are indexed', () => {
  assert.equal(HYDRAULIC_CENTRAL_PARTS.length, 10);
  assert.equal(HYDRAULIC_CENTRAL_REFERENCE_ASSETS.length, 12);
  for (const part of HYDRAULIC_CENTRAL_PARTS) {
    assert.ok(findHydraulicCentralPartById(part.id));
    assert.ok(part.roleArabic.length > 15);
  }
  for (const ref of HYDRAULIC_CENTRAL_REFERENCE_ASSETS) {
    assert.ok(ref.path.startsWith('/assets/aistudio/'));
  }
});

test('Suction ball valve Fin de course immediately locks out the 18.5 kW motor when not 100% open', () => {
  let st = { ...INITIAL_HYDRAULIC_CENTRAL_STATE, suctionValveOpenPct: 70 };
  st = stepHydraulicCentral(st, 0.05);
  assert.equal(st.suctionValveSwitchTripped, true);
  assert.equal(st.motorRunning, false);
  assert.ok(st.motorLockedOutReasonAr?.includes('Fin de course'));

  // Re-opening to 100% clears the lockout flag so operator can restart safely
  st = stepHydraulicCentral(
    { ...st, suctionValveOpenPct: 100, motorRunning: true },
    0.05,
  );
  assert.equal(st.suctionValveSwitchTripped, false);
  assert.equal(st.motorRunning, true);
});

test('Horizontal blue N2 bladder indents inward during charge and boosts burst flow during injection', () => {
  let st: HydraulicCentralState = {
    ...INITIAL_HYDRAULIC_CENTRAL_STATE,
    demandMode: 'COOLING_CHARGE',
  };
  for (let i = 0; i < 25; i++) st = stepHydraulicCentral(st, 0.08);
  assert.ok(
    st.systemPressureBar >= 150,
    'Accum charges up to system charge pressure',
  );
  assert.ok(
    st.accumGasVolumePct < 75,
    'N2 bladder volume compresses cleanly under oil charge',
  );
  assert.ok(
    st.accumBladderIndentationPct >= 30,
    'N2 bladder indents inward (concave folding) under pressurized oil',
  );
  assert.equal(st.accumDischargeLpm, 0);

  // Switch to high-speed Injection Burst -> Accumulator dumps massive extra flow!
  st = { ...st, demandMode: 'INJECT_BURST' };
  for (let i = 0; i < 15; i++) st = stepHydraulicCentral(st, 0.08);
  assert.ok(
    st.accumDischargeLpm > 90,
    'Healthy N2 pre-charge delivers massive supplemental injection burst flow',
  );

  // Ruptured bladder destroys burst flow & collapses volume
  st = { ...st, rupturedBladderFault: true };
  for (let i = 0; i < 20; i++) st = stepHydraulicCentral(st, 0.08);
  assert.equal(st.accumDischargeLpm, 0);
  assert.ok(st.accumGasVolumePct < 20);
  assert.ok(st.accumBladderIndentationPct >= 80);
});

test('SG-127 NO->NC float contact shuts down motor on low oil, and choked filter inflates internal rubber bladder to trip internal Fin de course', () => {
  // Normal oil level >= 35% keeps level contact at NO
  const normal = stepHydraulicCentral(INITIAL_HYDRAULIC_CENTRAL_STATE, 0.05);
  assert.equal(normal.floatContactState, 'NO');
  assert.equal(normal.filterInternalLimitSwitch, 'NO');

  // Low oil (< 35%) flips contact from NO -> NC and shuts off motor before cavitation
  const safeLow = stepHydraulicCentral(
    {
      ...INITIAL_HYDRAULIC_CENTRAL_STATE,
      oilLevelPct: 25,
      cavitationDemoFault: false,
    },
    0.05,
  );
  assert.equal(safeLow.floatContactState, 'NC');
  assert.equal(safeLow.lowLevelFloatTripped, true);
  assert.equal(safeLow.motorRunning, false);

  // Cavitation demo (bypassed float): pump cavitates while filter internal rubber bladder stays uninflated & internal Fin de course stays NO!
  const cav = stepHydraulicCentral(
    {
      ...INITIAL_HYDRAULIC_CENTRAL_STATE,
      cavitationDemoFault: true,
      motorRunning: true,
    },
    0.05,
  );
  assert.equal(cav.cavitationActive, true);
  assert.equal(cav.filterCloggedTripped, false);
  assert.equal(cav.filterInternalLimitSwitch, 'NO');
  assert.ok(
    cav.filterBladderInflationPct < 20,
    'Air emulsion cavitation does not inflate the filter internal rubber bladder',
  );

  // Real choked filter inflates internal rubber tube/bladder (>= 78%) and trips internal Fin de course (NO -> NC)
  const clogged = stepHydraulicCentral(
    { ...INITIAL_HYDRAULIC_CENTRAL_STATE, filterCloggedFault: true },
    0.05,
  );
  assert.equal(clogged.filterCloggedTripped, true);
  assert.equal(clogged.filterInternalLimitSwitch, 'NC');
  assert.ok(clogged.filterBladderInflationPct >= 78);
  assert.ok(
    clogged.filterDeltaPBar >= HYDRAULIC_CENTRAL_CONSTANTS.cloggingTripDeltaPBar,
  );
});

test('High oil temperature (>60°C) raises PT100 sonde resistance and internal leakage; purge restores bladder to 0% indentation', () => {
  const hot = stepHydraulicCentral(
    { ...INITIAL_HYDRAULIC_CENTRAL_STATE, oilTempC: 72 },
    0.05,
  );
  assert.equal(hot.highTempWarning, true);
  assert.ok(hot.internalLeakagePct >= 18);
  assert.ok(hot.tempProbeResistanceOhm > 125);
  assert.ok(hot.coolerOilInTempC > hot.coolerOilOutTempC);

  let purged = { ...INITIAL_HYDRAULIC_CENTRAL_STATE, accumSafetyPurged: true };
  for (let i = 0; i < 30; i++) purged = stepHydraulicCentral(purged, 0.08);
  assert.equal(purged.accumGasVolumePct, 100);
  assert.equal(purged.accumBladderIndentationPct, 0);
  assert.ok(purged.systemPressureBar <= 25);
});
