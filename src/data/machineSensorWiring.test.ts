import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  JUNCTION_BOX_REFERENCE_PHOTOS,
  MACHINE_FIELD_SENSORS,
  MACHINE_JUNCTION_BOXES,
  MACHINE_POWER_CIRCUITS,
  MACHINE_SOLENOID_CIRCUITS,
  POWER_WIRE_COLORS,
  SENSOR_WIRE_COLORS,
  SOLENOID_WIRE_COLORS,
  THERMAL_PROBE_REFERENCE_PHOTOS,
  auditMachineSensorWiring,
  findFieldSensorByXvCode,
  findJunctionBoxById,
  getPowerCircuitsByJunctionBox,
  getSensorsByJunctionBox,
  getSolenoidsByJunctionBox,
  isFieldSensorLiveActive,
  isPowerCircuitLiveActive,
  isSolenoidCircuitLiveActive,
} from './machineSensorWiring';
import { INITIAL_MACHINE_SNAPSHOT } from '../three/machineKinematics';

describe('machineSensorWiring — 6 IP65 Junction Boxes (XV Sensors, YV Solenoids & 380V/220V Power)', () => {
  it('passes full structural & electrical audit with zero defects across all 6 junction boxes', () => {
    const report = auditMachineSensorWiring();
    assert.equal(report.isValid, true);
    assert.equal(report.totalBoxes, 6);
    assert.equal(report.totalSensors, 25);
    assert.equal(report.totalSolenoids, 15);
    assert.equal(report.totalPowerCircuits, 4);
    // 25*2 sensor + 15*2 YV solenoid + (3+3+3+2) power = 50 + 30 + 11 = 91 conductors
    assert.equal(report.totalConductors, 91);
    assert.deepEqual(report.invalidXvCodes, []);
    assert.deepEqual(report.duplicateXvCodes, []);
    assert.deepEqual(report.duplicateTerminals, []);
    assert.deepEqual(report.duplicateConduitRings, []);
    assert.deepEqual(report.missingBoxRefs, []);
    assert.deepEqual(report.invalidConductorPairs, []);
    assert.deepEqual(report.invalidSolenoidPairs, []);
    assert.deepEqual(report.invalidPowerCircuits, []);
    assert.equal(report.movingSensorCount, 8);
    assert.equal(report.stationarySensorCount, 17);
  });

  it('partitions sensors across JB-01..JB-04, YV solenoids in JB-05, and power circuits in JB-06', () => {
    const jb01 = getSensorsByJunctionBox('JB-01');
    const jb02 = getSensorsByJunctionBox('JB-02');
    const jb03 = getSensorsByJunctionBox('JB-03');
    const jb04 = getSensorsByJunctionBox('JB-04');
    const jb05 = getSolenoidsByJunctionBox('JB-05');
    const jb06 = getPowerCircuitsByJunctionBox('JB-06');

    assert.equal(jb01.length, 9);
    assert.equal(jb02.length, 6);
    assert.equal(jb03.length, 7);
    assert.equal(jb04.length, 3);
    assert.equal(jb05.length, 15);
    assert.equal(jb06.length, 4);

    for (const box of MACHINE_JUNCTION_BOXES) {
      if (box.boxKind === 'SENSORS') {
        const members = getSensorsByJunctionBox(box.id);
        assert.equal(box.glandCount, members.length, `${box.id} glandCount mismatch`);
        assert.equal(
          box.terminalCount,
          members.length * 2 + 2,
          `${box.id} terminalCount must be 2*sensors + 2 PE`,
        );
        const slots = members.map((s) => s.glandSlot);
        assert.equal(new Set(slots).size, members.length, `${box.id} duplicate glandSlot`);
        const ringColors = members.map((s) => s.conduitMarker.colorHex);
        assert.equal(new Set(ringColors).size, members.length, `${box.id} duplicate conduit ring color`);
      } else if (box.boxKind === 'SOLENOIDS_YV') {
        const members = getSolenoidsByJunctionBox(box.id);
        assert.equal(box.glandCount, members.length, `${box.id} glandCount mismatch`);
        // 2 DIN rows: 15 pairs + 4 PE end clamps = 34 Bornes, mounted on opposite (-Z) side
        assert.equal(box.terminalCount, members.length * 2 + 4);
        assert.ok(box.worldPosition.z < -1.1, 'JB-05 must be mounted on opposite (-Z) side of machine');
        assert.ok(box.dimensions.w >= 0.95 && box.dimensions.h >= 0.6, 'JB-05 must be larger 2-row enclosure');
        assert.equal(new Set(members.map((m) => m.glandSlot)).size, members.length);
        assert.equal(new Set(members.map((m) => m.conduitMarker.colorHex)).size, members.length);
      } else {
        const members = getPowerCircuitsByJunctionBox(box.id);
        assert.equal(box.glandCount, members.length, `${box.id} power glandCount mismatch`);
        assert.equal(new Set(members.map((m) => m.glandSlot)).size, members.length);
        assert.equal(new Set(members.map((m) => m.conduitMarker.colorHex)).size, members.length);
      }
    }
  });

  it('enforces Red (+V) and Blue (-V) polarity on all 15 YV coils including lubrication pump internal YV-LUBE', () => {
    const lubeCoil = MACHINE_SOLENOID_CIRCUITS.find((c) => c.yvCode === 'YV-LUBE');
    assert.ok(lubeCoil, 'Lubrication pump internal YV-LUBE coil must be registered in JB-05');
    assert.equal(lubeCoil.boxId, 'JB-05');
    assert.equal(lubeCoil.machinePartId, 'lubrication_unit');
    assert.equal(lubeCoil.mountLocation, 'LUBE_PUMP_INTERNAL');

    for (const sol of MACHINE_SOLENOID_CIRCUITS) {
      assert.equal(sol.boxId, 'JB-05');
      assert.equal(sol.wirePlus.polarity, '+V');
      assert.equal(sol.wireMinus.polarity, '-V');
      assert.equal(sol.wirePlus.colorHex, SOLENOID_WIRE_COLORS.plusHex);
      assert.equal(sol.wireMinus.colorHex, SOLENOID_WIRE_COLORS.minusHex);
    }

    const activeSnap = {
      ...INITIAL_MACHINE_SNAPSHOT,
      activeSolenoids: ['YV3', 'YV4', 'YP1'],
      systemPressureBar: 120,
    };
    const yv3 = MACHINE_SOLENOID_CIRCUITS.find((c) => c.yvCode === 'YV3')!;
    const yv10 = MACHINE_SOLENOID_CIRCUITS.find((c) => c.yvCode === 'YV10')!;
    assert.equal(isSolenoidCircuitLiveActive(yv3, activeSnap), true);
    assert.equal(isSolenoidCircuitLiveActive(yv10, activeSnap), false);
    assert.equal(isSolenoidCircuitLiveActive(lubeCoil, activeSnap), true);
  });

  it('enforces 380V 3-phase (3 wires U/V/W) for main motor & mold heaters, 220V (P1+N) for lubrication pump, rear (-Z) JB-04/05/06 placement without overlap, and JB-03 z-clearance', () => {
    const jb03 = findJunctionBoxById('JB-03')!;
    const jb04 = findJunctionBoxById('JB-04')!;
    const jb05 = findJunctionBoxById('JB-05')!;
    const jb06 = findJunctionBoxById('JB-06')!;
    assert.ok(jb03.worldPosition.z - jb03.dimensions.d * 0.5 > 1.09, 'JB-03 back wall must clear centerPillar (z=1.09)');

    // All three high-density / thermal / power junction boxes must be on rear (-Z) side with clean X clearance
    const rearBoxes = [jb04, jb05, jb06].sort((a, b) => a.worldPosition.x - b.worldPosition.x);
    for (const rb of rearBoxes) {
      assert.ok(rb.worldPosition.z < -1.1, `${rb.id} must be mounted on opposite (-Z) side of machine`);
    }
    for (let i = 0; i < rearBoxes.length - 1; i++) {
      const leftEdgeMax = rearBoxes[i].worldPosition.x + rearBoxes[i].dimensions.w * 0.5;
      const rightEdgeMin = rearBoxes[i + 1].worldPosition.x - rearBoxes[i + 1].dimensions.w * 0.5;
      assert.ok(
        rightEdgeMin - leftEdgeMax >= 0.25,
        `${rearBoxes[i].id} and ${rearBoxes[i + 1].id} must keep >= 0.25 m clearance on rear (-Z) face`,
      );
    }

    const m1 = MACHINE_POWER_CIRCUITS.find((p) => p.circuitId === 'PWR-M1')!;
    const km1 = MACHINE_POWER_CIRCUITS.find((p) => p.circuitId === 'PWR-KM1')!;
    const km2 = MACHINE_POWER_CIRCUITS.find((p) => p.circuitId === 'PWR-KM2')!;
    const lube = MACHINE_POWER_CIRCUITS.find((p) => p.circuitId === 'PWR-LUBE')!;

    for (const c380 of [m1, km1, km2]) {
      assert.equal(c380.voltage, '380V_3PH');
      assert.deepEqual(
        c380.conductors.map((c) => c.phaseLabel),
        ['U', 'V', 'W'],
      );
    }
    assert.equal(km2.kinematicMount, 'MOVING_PLATEN');

    assert.equal(lube.voltage, '220V_1PH');
    assert.equal(lube.conductors.length, 2);
    assert.deepEqual(
      lube.conductors.map((c) => c.phaseLabel),
      ['P1', 'N'],
    );
    assert.equal(lube.conductors[0].colorHex, POWER_WIRE_COLORS.p1Hex);
    assert.equal(lube.conductors[1].colorHex, POWER_WIRE_COLORS.nHex);

    // Verify Lubrication Pump has all 3 electrical circuits across JB-03, JB-05, and JB-06!
    assert.equal(findFieldSensorByXvCode('XV-21')?.boxId, 'JB-03');
    assert.equal(findFieldSensorByXvCode('XV-22')?.boxId, 'JB-03');
    assert.equal(MACHINE_SOLENOID_CIRCUITS.find((c) => c.yvCode === 'YV-LUBE')?.boxId, 'JB-05');
    assert.equal(lube.boxId, 'JB-06');

    assert.equal(isPowerCircuitLiveActive(km1, { ...INITIAL_MACHINE_SNAPSHOT, barrelTempC: 175 }), true);
    assert.equal(isPowerCircuitLiveActive(km1, { ...INITIAL_MACHINE_SNAPSHOT, barrelTempC: 30 }), false);
  });

  it('gives every sensor a valid XV-01..XV-99 tag, Black IN / Yellow OUT wires, and colored conduit marker', () => {
    const xvPattern = /^XV-(0[1-9]|[1-9][0-9])$/;
    for (const s of MACHINE_FIELD_SENSORS) {
      assert.match(s.xvCode, xvPattern);
      assert.ok(s.wireIn.terminalCode.endsWith('-IN'), `${s.xvCode} wireIn must end with -IN`);
      assert.ok(s.wireOut.terminalCode.endsWith('-OUT'), `${s.xvCode} wireOut must end with -OUT`);
      assert.equal(s.wireIn.colorHex, SENSOR_WIRE_COLORS.inHex);
      assert.equal(s.wireOut.colorHex, SENSOR_WIRE_COLORS.outHex);
      assert.notEqual(s.wireIn.colorHex, s.wireOut.colorHex);
      assert.ok(s.conduitMarker.colorHex.startsWith('#'));
      assert.ok(findJunctionBoxById(s.boxId), `${s.xvCode} references missing box ${s.boxId}`);
    }
    assert.equal(findFieldSensorByXvCode('XV-01')?.deviceCode, 'FC1');
    assert.equal(findFieldSensorByXvCode('XV-15')?.deviceCode, 'B5');
    assert.equal(findFieldSensorByXvCode('XV-27')?.deviceCode, 'FC_FILT');
    assert.equal(findFieldSensorByXvCode('XV-31')?.boxId, 'JB-04');
    assert.equal(findFieldSensorByXvCode('XV-32')?.kinematicMount, 'MOVING_PLATEN');
    assert.equal(findFieldSensorByXvCode('XV-33')?.kind, 'THERMAL_PROBE');
  });

  it('tracks live active sensor state accurately across clamping, injection, and thermal probes', () => {
    const fc1 = findFieldSensorByXvCode('XV-01')!;
    const fcVer = findFieldSensorByXvCode('XV-02')!;
    const fc2 = findFieldSensorByXvCode('XV-04')!;
    const bp03 = findFieldSensorByXvCode('XV-05')!;
    const fcInj = findFieldSensorByXvCode('XV-11')!;
    const b5 = findFieldSensorByXvCode('XV-15')!;
    const colmatage = findFieldSensorByXvCode('XV-27')!;
    const tankProbe = findFieldSensorByXvCode('XV-31')!;
    const moldMobProbe = findFieldSensorByXvCode('XV-32')!;
    const moldFixProbe = findFieldSensorByXvCode('XV-33')!;

    assert.equal(isFieldSensorLiveActive(fc1, INITIAL_MACHINE_SNAPSHOT), false);
    assert.equal(isFieldSensorLiveActive(fc2, INITIAL_MACHINE_SNAPSHOT), true);
    assert.equal(isFieldSensorLiveActive(colmatage, INITIAL_MACHINE_SNAPSHOT), false);
    assert.equal(isFieldSensorLiveActive(tankProbe, INITIAL_MACHINE_SNAPSHOT), true);
    assert.equal(isFieldSensorLiveActive(moldMobProbe, INITIAL_MACHINE_SNAPSHOT), true);
    assert.equal(isFieldSensorLiveActive(moldFixProbe, INITIAL_MACHINE_SNAPSHOT), true);

    const coldMoldSnapshot = {
      ...INITIAL_MACHINE_SNAPSHOT,
      barrelTempC: 32,
    };
    assert.equal(isFieldSensorLiveActive(moldMobProbe, coldMoldSnapshot), false);
    assert.equal(isFieldSensorLiveActive(moldFixProbe, coldMoldSnapshot), false);
    assert.equal(isFieldSensorLiveActive(tankProbe, coldMoldSnapshot), true);

    const lockedSnapshot = {
      ...INITIAL_MACHINE_SNAPSHOT,
      fc1ToggleStraight: true,
      fcVerLocked: true,
      bp03PressureReached: true,
      fc2PlungerMaxLimit: true,
      fcInjContact: true,
      activeInputs: [...INITIAL_MACHINE_SNAPSHOT.activeInputs, 'X05'],
    };

    assert.equal(isFieldSensorLiveActive(fc1, lockedSnapshot), true);
    assert.equal(isFieldSensorLiveActive(fcVer, lockedSnapshot), true);
    assert.equal(isFieldSensorLiveActive(bp03, lockedSnapshot), true);
    assert.equal(isFieldSensorLiveActive(fc2, lockedSnapshot), false);
    assert.equal(isFieldSensorLiveActive(fcInj, lockedSnapshot), true);
    assert.equal(isFieldSensorLiveActive(b5, lockedSnapshot), true);
  });

  it('exposes all user workshop junction box & thermal probe reference photos', () => {
    assert.equal(JUNCTION_BOX_REFERENCE_PHOTOS.length, 4);
    assert.equal(THERMAL_PROBE_REFERENCE_PHOTOS.length, 3);
    for (const p of [...JUNCTION_BOX_REFERENCE_PHOTOS, ...THERMAL_PROBE_REFERENCE_PHOTOS]) {
      assert.ok(p.path.startsWith('/assets/aistudio/'));
    }
  });
});
