import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  BILLION_HYDRAULIC_STAGES,
  HYDRAULIC_CENTRAL_CONSTANTS,
  HYDRAULIC_CENTRAL_PARTS,
  HYDRAULIC_CENTRAL_REFERENCE_ASSETS,
  INITIAL_HYDRAULIC_CENTRAL_STATE,
  type HydraulicCentralState,
  findHydraulicCentralPartById,
  stepHydraulicCentral,
} from './hydraulicCentralState';

test('all 12 hydraulic central sub-parts and all 22 local reference photos exist on disk', () => {
  assert.equal(HYDRAULIC_CENTRAL_PARTS.length, 12);
  assert.equal(HYDRAULIC_CENTRAL_REFERENCE_ASSETS.length, 22);
  assert.equal(BILLION_HYDRAULIC_STAGES.length, 5);
  for (const part of HYDRAULIC_CENTRAL_PARTS) {
    assert.ok(findHydraulicCentralPartById(part.id));
    assert.ok(part.roleArabic.length > 15);
  }
  for (const ref of HYDRAULIC_CENTRAL_REFERENCE_ASSETS) {
    assert.ok(
      typeof ref.path === 'string' && ref.path.startsWith('/assets/aistudio/'),
      `Reference asset ${ref.id} must have a real local /assets/aistudio/ path`,
    );
    const diskPath = path.join(process.cwd(), 'public', ref.path.replace(/^\//, ''));
    assert.ok(
      fs.existsSync(diskPath),
      `Reference asset file missing on disk: ${diskPath}`,
    );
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

test('Pressostat triggers Mise à vide unloading (~6 Bar) while Clapet anti-retour traps accumulator pressure', () => {
  // Start charging from low pressure (100 Bar -> setpoint 158 Bar)
  let st: HydraulicCentralState = {
    ...INITIAL_HYDRAULIC_CENTRAL_STATE,
    systemPressureBar: 110,
    accumPressureBar: 110,
    pumpHeaderPressureBar: 112,
    pressostatTripped: false,
    unloadingValveOpen: false,
    demandMode: 'COOLING_CHARGE',
  };
  st = stepHydraulicCentral(st, 0.05);
  assert.equal(st.circuitPhase, 'CHARGING');
  assert.equal(st.checkValveOpen, true);
  assert.equal(st.unloadingValveOpen, false);

  // Charge to setpoint -> Pressostat trips -> Électrovanne de mise à vide opens ->
  // Pump header drops to ~6 Bar while Clapet anti-retour snaps closed holding ~158 Bar!
  for (let i = 0; i < 40; i++) st = stepHydraulicCentral(st, 0.08);
  assert.equal(st.pressostatTripped, true);
  assert.equal(st.unloadingValveOpen, true);
  assert.equal(st.circuitPhase, 'UNLOADED');
  assert.equal(st.checkValveOpen, false);
  assert.ok(st.pumpHeaderPressureBar <= 10, 'Unloaded pump circulates freely at ~6 Bar');
  assert.ok(st.accumPressureBar >= 150, 'Clapet anti-retour keeps accumulator fully charged');

  // Even when motor stops, Clapet anti-retour prevents backflow out of Accumulator!
  st = stepHydraulicCentral({ ...st, motorRunning: false }, 0.05);
  assert.equal(st.checkValveOpen, false);
  assert.equal(st.pumpHeaderPressureBar < 158, true);
  assert.ok(st.accumPressureBar >= 150);
});

test('Horizontal blue N2 bladder indents inward during charge and combines Pump + Accumulator during Attack', () => {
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
  assert.equal(st.distributorSpoolPos, 0);

  // Switch to high-speed Injection Burst -> Tiroir shifts (P->A, B->T), Clapet opens, Pump + Accumulator combine!
  st = { ...st, demandMode: 'INJECT_BURST' };
  for (let i = 0; i < 15; i++) st = stepHydraulicCentral(st, 0.08);
  assert.equal(st.circuitPhase, 'ATTACK');
  assert.equal(st.checkValveOpen, true);
  assert.equal(st.unloadingValveOpen, false);
  assert.ok(st.distributorSpoolPos >= 0.85, 'Distributor Tiroir spool shifts cleanly');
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

test('Bloc de sécurité Vanne d’isolement, Vanne de purge, Limiteur de pression général, and Filtre HP behave realistically', () => {
  // 1. Vanne d'isolement closed -> Accumulator holds trapped pressure & contributes 0 boost during Attack!
  let isolated: HydraulicCentralState = {
    ...INITIAL_HYDRAULIC_CENTRAL_STATE,
    accumPressureBar: 155,
    accumIsolated: true,
    demandMode: 'INJECT_BURST',
  };
  for (let i = 0; i < 15; i++) isolated = stepHydraulicCentral(isolated, 0.08);
  assert.equal(isolated.accumDischargeLpm, 0);
  assert.equal(isolated.accumPressureBar, 155, 'Isolated accumulator traps its pressure');

  // 2. Circuit blocked -> Limiteur de pression général opens at 185 Bar & dumps to Tank T
  let blocked: HydraulicCentralState = {
    ...INITIAL_HYDRAULIC_CENTRAL_STATE,
    circuitBlockedFault: true,
  };
  for (let i = 0; i < 15; i++) blocked = stepHydraulicCentral(blocked, 0.08);
  assert.equal(blocked.reliefValveDumping, true);
  assert.equal(blocked.circuitPhase, 'RELIEF_DUMP');
  assert.ok(blocked.pumpHeaderPressureBar >= HYDRAULIC_CENTRAL_CONSTANTS.reliefValveLimitBar - 2);

  // 3. Filtre HP choked raises HP differential pressure
  const hpClogged = stepHydraulicCentral(
    { ...INITIAL_HYDRAULIC_CENTRAL_STATE, hpFilterCloggedFault: true, demandMode: 'INJECT_BURST' },
    0.05,
  );
  assert.ok(hpClogged.hpFilterDeltaPBar >= 3.5);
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

  // Real choked return filter inflates internal rubber sleeve (>= 78%), trips internal Fin de course (NO -> NC), and opens By-pass at >= 3.0 Bar
  const clogged = stepHydraulicCentral(
    { ...INITIAL_HYDRAULIC_CENTRAL_STATE, filterCloggedFault: true },
    0.05,
  );
  assert.equal(clogged.filterCloggedTripped, true);
  assert.equal(clogged.filterInternalLimitSwitch, 'NC');
  assert.equal(clogged.filterBypassOpen, true);
  assert.equal(normal.filterBypassOpen, false);
  assert.equal(cav.filterBypassOpen, false);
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
  assert.equal(purged.accumPressureBar, 0);
  assert.ok(purged.systemPressureBar <= 25);
});

test('Adjustable Limiteur de pression lifts conical poppet and caps pressure at setpoint, and Commande manuelle overrides burnt 24V coil', () => {
  // Lower relief setpoint to 135 Bar -> conical poppet lifts & caps pressure at <= 135 Bar
  let rel: HydraulicCentralState = {
    ...INITIAL_HYDRAULIC_CENTRAL_STATE,
    reliefSetpointBar: 135,
    demandMode: 'COOLING_CHARGE',
    pressostatTripped: false,
    unloadingValveOpen: false,
  };
  for (let i = 0; i < 20; i++) rel = stepHydraulicCentral(rel, 0.08);
  assert.equal(rel.reliefValveDumping, true);
  assert.ok(rel.reliefValveLift01 >= 0.45, 'Conical poppet lifts when pressure meets relief setpoint');
  assert.ok(rel.pumpHeaderPressureBar <= 136, 'Header pressure capped cleanly at relief setpoint');

  // Burnt 24V coil blocks electrical INJECT_BURST command -> Tiroir stays at 0
  let burnt: HydraulicCentralState = {
    ...INITIAL_HYDRAULIC_CENTRAL_STATE,
    distributorCoilFault: true,
    manualOverrideActive: false,
    demandMode: 'INJECT_BURST',
  };
  for (let i = 0; i < 12; i++) burnt = stepHydraulicCentral(burnt, 0.08);
  assert.equal(burnt.distributorSpoolPos, 0, 'Burnt coil fails to shift Tiroir electrically');

  // Pressing Commande manuelle de secours shifts Tiroir mechanically to 1.0 even with burnt coil!
  burnt = { ...burnt, manualOverrideActive: true };
  for (let i = 0; i < 12; i++) burnt = stepHydraulicCentral(burnt, 0.08);
  assert.equal(burnt.distributorSpoolPos, 1.0, 'Commande manuelle shifts Tiroir mechanically');
  assert.ok(burnt.statusArabic.includes('Commande manuelle'));

  // 5-Stage BILLION Clapet anti-retour piloté lock/unlock transitions
  const lockedStage = stepHydraulicCentral(
    { ...INITIAL_HYDRAULIC_CENTRAL_STATE, machineCycleStage: 'STAGE_2_LOCK_140T' },
    0.05,
  );
  assert.equal(lockedStage.pilotCheckLocked, true);
  const unlockedStage = stepHydraulicCentral(
    { ...lockedStage, machineCycleStage: 'STAGE_5_UNLOCK_OPEN' },
    0.05,
  );
  assert.equal(unlockedStage.pilotCheckLocked, false);
});
