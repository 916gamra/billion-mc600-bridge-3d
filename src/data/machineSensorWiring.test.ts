import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  JUNCTION_BOX_REFERENCE_PHOTOS,
  MACHINE_FIELD_SENSORS,
  MACHINE_JUNCTION_BOXES,
  SENSOR_WIRE_COLORS,
  THERMAL_PROBE_REFERENCE_PHOTOS,
  auditMachineSensorWiring,
  findFieldSensorByXvCode,
  findJunctionBoxById,
  getSensorsByJunctionBox,
  isFieldSensorLiveActive,
} from './machineSensorWiring';
import { INITIAL_MACHINE_SNAPSHOT } from '../three/machineKinematics';

describe('machineSensorWiring — XV-01..XV-33 & 4 IP65 Junction Boxes', () => {
  it('passes full structural & electrical audit with zero defects', () => {
    const report = auditMachineSensorWiring();
    assert.equal(report.isValid, true);
    assert.equal(report.totalBoxes, 4);
    assert.equal(report.totalSensors, 25);
    assert.equal(report.totalConductors, 50);
    assert.deepEqual(report.invalidXvCodes, []);
    assert.deepEqual(report.duplicateXvCodes, []);
    assert.deepEqual(report.duplicateTerminals, []);
    assert.deepEqual(report.duplicateConduitRings, []);
    assert.deepEqual(report.missingBoxRefs, []);
    assert.deepEqual(report.invalidConductorPairs, []);
    assert.equal(report.movingSensorCount, 8);
    assert.equal(report.stationarySensorCount, 17);
  });

  it('partitions all 25 sensors cleanly across JB-01 (9), JB-02 (6), JB-03 (7), and JB-04 (3)', () => {
    const jb01 = getSensorsByJunctionBox('JB-01');
    const jb02 = getSensorsByJunctionBox('JB-02');
    const jb03 = getSensorsByJunctionBox('JB-03');
    const jb04 = getSensorsByJunctionBox('JB-04');

    assert.equal(jb01.length, 9);
    assert.equal(jb02.length, 6);
    assert.equal(jb03.length, 7);
    assert.equal(jb04.length, 3);

    // Every box's glandCount & terminalCount matches its actual sensor count (2 terminals/sensor + 2 PE)
    for (const box of MACHINE_JUNCTION_BOXES) {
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
    }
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
    assert.equal(isFieldSensorLiveActive(fc2, INITIAL_MACHINE_SNAPSHOT), true); // NC safety loop closed = SAFE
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
    assert.equal(isFieldSensorLiveActive(fc2, lockedSnapshot), false); // NC safety loop opens on overtravel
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
