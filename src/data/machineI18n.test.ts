import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { MACHINE_GROUPS, MACHINE_PARTS } from './machineSchema.ts';
import {
  MACHINE_FIELD_SENSORS,
  MACHINE_JUNCTION_BOXES,
  MACHINE_POWER_CIRCUITS,
  MACHINE_SOLENOID_CIRCUITS,
} from './machineSensorWiring.ts';
import { PREVENTIVE_LUBRICANTS } from './preventiveMaintenanceCatalog.ts';
import { evaluateMachineCommandBlock } from '../three/machineAlerts.ts';
import {
  INITIAL_MACHINE_CONTROL_STATE,
  INITIAL_MACHINE_SNAPSHOT,
} from '../three/machineKinematics.ts';
import {
  LUBRICANT_ROLE_FR,
  MACHINE_PART_FR,
  formatMachineStatusText,
  localizeFieldSensor,
  localizeJunctionBox,
  localizeMachineAlert,
  localizeMachineGroup,
  localizeMachinePart,
  localizePowerCircuit,
  localizeSolenoidCircuit,
} from './machineI18n.ts';

const ARABIC_RE = /[\u0600-\u06FF]/;

describe('machineI18n French completeness', () => {
  it('covers all 3 assembly groups and all 18+ machine parts with zero Arabic leakage', () => {
    for (const grp of MACHINE_GROUPS) {
      const loc = localizeMachineGroup(
        grp.id,
        grp.arabicTitle,
        grp.frenchTitle,
        grp.summary,
        'fr',
      );
      assert.equal(ARABIC_RE.test(loc.title), false);
      assert.equal(ARABIC_RE.test(loc.summary), false);
    }

    for (const part of MACHINE_PARTS) {
      assert.ok(MACHINE_PART_FR[part.id], `Missing FR for part ${part.id}`);
      const loc = localizeMachinePart(part, 'fr');
      assert.equal(ARABIC_RE.test(loc.title), false);
      assert.equal(ARABIC_RE.test(loc.spec), false);
      assert.equal(ARABIC_RE.test(loc.bakeliteRole), false);
      assert.equal(ARABIC_RE.test(loc.kinematicRole), false);
      assert.equal(ARABIC_RE.test(loc.phase2ReadyNote), false);
      for (const mp of loc.maintenancePoints) {
        assert.equal(ARABIC_RE.test(mp), false);
      }
    }
  });

  it('covers all 6 junction boxes, 25 XV sensors, 15 YV coils, 4 power circuits, and 3 lubricants in French', () => {
    for (const jb of MACHINE_JUNCTION_BOXES) {
      const loc = localizeJunctionBox(jb, 'fr');
      assert.equal(ARABIC_RE.test(loc.title), false);
      assert.equal(ARABIC_RE.test(loc.subtitle), false);
      assert.equal(ARABIC_RE.test(loc.enclosureSpec), false);
    }

    for (const sensor of MACHINE_FIELD_SENSORS) {
      const loc = localizeFieldSensor(sensor, 'fr');
      assert.equal(ARABIC_RE.test(loc.name), false);
      assert.equal(ARABIC_RE.test(loc.routingNote), false);
      assert.equal(ARABIC_RE.test(loc.wireInColor), false);
      assert.equal(ARABIC_RE.test(loc.wireOutColor), false);
    }

    for (const sol of MACHINE_SOLENOID_CIRCUITS) {
      const loc = localizeSolenoidCircuit(sol, 'fr');
      assert.equal(ARABIC_RE.test(loc.name), false);
      assert.equal(ARABIC_RE.test(loc.routingNote), false);
      assert.equal(ARABIC_RE.test(loc.plusColor), false);
      assert.equal(ARABIC_RE.test(loc.minusColor), false);
    }

    for (const pwr of MACHINE_POWER_CIRCUITS) {
      const loc = localizePowerCircuit(pwr, 'fr');
      assert.equal(ARABIC_RE.test(loc.name), false);
      assert.equal(ARABIC_RE.test(loc.routingNote), false);
      for (const c of pwr.conductors) {
        assert.equal(ARABIC_RE.test(loc.conductorColor(c)), false);
      }
    }

    for (const lub of PREVENTIVE_LUBRICANTS) {
      assert.ok(LUBRICANT_ROLE_FR[lub.id]);
      assert.equal(ARABIC_RE.test(LUBRICANT_ROLE_FR[lub.id]), false);
    }
  });

  it('localizes blocked machine alerts and status line into French without Arabic characters', () => {
    const blocked = evaluateMachineCommandBlock(
      'CLOSE_MOLD',
      { ...INITIAL_MACHINE_CONTROL_STATE, motorOn: false },
      INITIAL_MACHINE_SNAPSHOT,
    );
    assert.ok(blocked);
    const frAlert = localizeMachineAlert(
      blocked,
      INITIAL_MACHINE_CONTROL_STATE,
      INITIAL_MACHINE_SNAPSHOT,
      'fr',
    );
    assert.equal(ARABIC_RE.test(frAlert.title), false);
    assert.equal(ARABIC_RE.test(frAlert.cause), false);
    assert.equal(ARABIC_RE.test(frAlert.guidance), false);

    const statusFr = formatMachineStatusText(
      INITIAL_MACHINE_SNAPSHOT,
      INITIAL_MACHINE_CONTROL_STATE,
      'fr',
    );
    assert.equal(ARABIC_RE.test(statusFr), false);
  });
});
