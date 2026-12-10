import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  CABINET_SCHEMA,
  findComponentById,
  findPin,
  findWireById,
} from './cabinetSchema.ts';
import {
  MACHINE_FIELD_SENSORS,
  MACHINE_JUNCTION_BOXES,
  MACHINE_POWER_CIRCUITS,
  MACHINE_SOLENOID_CIRCUITS,
} from './machineSensorWiring.ts';
import {
  JUNCTION_BOX_TO_CABINET,
  MACHINE_PART_TO_CABINET,
  POWER_CIRCUIT_TO_CABINET,
  SENSOR_XV_TO_CABINET,
  SOLENOID_YV_TO_CABINET,
  findMachineTargetForCabinetPin,
  findMachineTargetForWire,
} from './crossWorkspaceLink.ts';

describe('crossWorkspaceLink integrity', () => {
  it('maps every Machine field sensor XV-01..XV-33 to a real Cabinet component, pin, and wire', () => {
    for (const sensor of MACHINE_FIELD_SENSORS) {
      const target = SENSOR_XV_TO_CABINET[sensor.xvCode];
      assert.ok(target, `Missing cabinet link for sensor ${sensor.xvCode}`);
      assert.ok(findComponentById(target.componentId), `Invalid component ${target.componentId}`);
      if (target.pinId) {
        assert.ok(
          findPin(target.componentId, target.pinId),
          `Invalid pin ${target.componentId}:${target.pinId}`,
        );
      }
      if (target.wireId) {
        assert.ok(findWireById(target.wireId), `Invalid wire ${target.wireId}`);
      }
    }
  });

  it('maps every Machine solenoid coil YV3..YV-LUBE to a real Cabinet component, pin, and wire', () => {
    for (const sol of MACHINE_SOLENOID_CIRCUITS) {
      const target = SOLENOID_YV_TO_CABINET[sol.yvCode];
      assert.ok(target, `Missing cabinet link for solenoid ${sol.yvCode}`);
      assert.ok(findComponentById(target.componentId), `Invalid component ${target.componentId}`);
      if (target.pinId) {
        assert.ok(
          findPin(target.componentId, target.pinId),
          `Invalid pin ${target.componentId}:${target.pinId}`,
        );
      }
      if (target.wireId) {
        assert.ok(findWireById(target.wireId), `Invalid wire ${target.wireId}`);
      }
    }
  });

  it('maps all Junction Boxes JB-01..JB-06 and Power Circuits PWR-* to valid Cabinet nodes', () => {
    for (const jb of MACHINE_JUNCTION_BOXES) {
      const target = JUNCTION_BOX_TO_CABINET[jb.id];
      assert.ok(target, `Missing link for ${jb.id}`);
      assert.ok(findComponentById(target.componentId));
    }
    for (const pwr of MACHINE_POWER_CIRCUITS) {
      const target = POWER_CIRCUIT_TO_CABINET[pwr.circuitId];
      assert.ok(target, `Missing link for ${pwr.circuitId}`);
      assert.ok(findComponentById(target.componentId));
    }
    assert.ok(Object.keys(MACHINE_PART_TO_CABINET).length >= 10);
  });

  it('supports reverse resolution from Cabinet pins and wires back to Machine 3D targets', () => {
    const revX00 = findMachineTargetForCabinetPin('mc600am', 'mc_x00');
    assert.equal(revX00?.sensorXvCode, 'XV-07');
    assert.equal(revX00?.partId, 'safety_doors');

    const revY00 = findMachineTargetForCabinetPin('mc600am', 'mc_y00');
    assert.equal(revY00?.solenoidYvCode, 'YV3');

    const revR3 = findMachineTargetForCabinetPin('ek112t', 'ek_r3');
    assert.equal(revR3?.partId, 'lubrication_unit');

    const revWire = findMachineTargetForWire('w_y17');
    assert.equal(revWire?.solenoidYvCode, 'YV4');

    const anyUnused = CABINET_SCHEMA.components.some((c) => c.id === 'mc600am');
    assert.equal(anyUnused, true);
  });
});
