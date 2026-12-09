import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INITIAL_MACHINE_CONTROL_STATE,
  INITIAL_MACHINE_SNAPSHOT,
} from './machineKinematics';
import {
  evaluateMachineCommandBlock,
  resolveActiveMachineTopAlert,
} from './machineAlerts';

test('evaluateMachineCommandBlock returns ALM-EJECT cause + RETRACT_EJECTOR guidance when closing mold with extended ejector', () => {
  const alert = evaluateMachineCommandBlock(
    'CLOSE_MOLD',
    { ...INITIAL_MACHINE_CONTROL_STATE, ejectorTarget: 'ADVANCED' },
    { ...INITIAL_MACHINE_SNAPSHOT, ejectorProgress: 0.9 },
  );
  assert.ok(alert);
  assert.equal(alert.code, 'ALM-EJECT');
  assert.equal(alert.severity, 'danger');
  assert.equal(alert.quickFixAction, 'RETRACT_EJECTOR');
  assert.match(alert.causeArabic, /السبب:/);
  assert.match(alert.guidanceArabic, /الحل:/);
});

test('evaluateMachineCommandBlock returns INT-MOTOR and INT-DOOR-X00 with matching quick-fix actions', () => {
  const motorAlert = evaluateMachineCommandBlock(
    'AUTO_CYCLE',
    { ...INITIAL_MACHINE_CONTROL_STATE, motorOn: false },
    INITIAL_MACHINE_SNAPSHOT,
  );
  assert.equal(motorAlert?.code, 'INT-MOTOR');
  assert.equal(motorAlert?.quickFixAction, 'START_MOTOR');

  const doorAlert = evaluateMachineCommandBlock(
    'INJECT',
    { ...INITIAL_MACHINE_CONTROL_STATE, doorsMode: 'OPEN' },
    INITIAL_MACHINE_SNAPSHOT,
  );
  assert.equal(doorAlert?.code, 'INT-DOOR-X00');
  assert.equal(doorAlert?.quickFixAction, 'CLOSE_DOORS');
});

test('evaluateMachineCommandBlock blocks ejector advance when mold is closed with OPEN_MOLD guidance', () => {
  const alert = evaluateMachineCommandBlock(
    'EJECT_ADVANCE',
    { ...INITIAL_MACHINE_CONTROL_STATE, clampTarget: 'CLOSED' },
    { ...INITIAL_MACHINE_SNAPSHOT, clampProgress: 0.85 },
  );
  assert.equal(alert?.code, 'INT-EJECT-MOLD');
  assert.equal(alert?.quickFixAction, 'OPEN_MOLD');
});

test('resolveActiveMachineTopAlert prioritizes live ALM-EJECT and ALM-PLONG over dismissible warnings', () => {
  const ejectAlert = resolveActiveMachineTopAlert({
    controlState: { ...INITIAL_MACHINE_CONTROL_STATE, motorOn: false },
    snapshot: { ...INITIAL_MACHINE_SNAPSHOT, alarmCode: 'ALM-EJECT' },
    blockedAlert: null,
    dismissedAutoAlertId: null,
  });
  assert.equal(ejectAlert?.code, 'ALM-EJECT');
  assert.equal(ejectAlert?.dismissible, false);

  const plongAlert = resolveActiveMachineTopAlert({
    controlState: INITIAL_MACHINE_CONTROL_STATE,
    snapshot: {
      ...INITIAL_MACHINE_SNAPSHOT,
      alarmCode: 'ALM-PLONG',
      fc2PlungerMaxLimit: true,
    },
    blockedAlert: null,
    dismissedAutoAlertId: null,
  });
  assert.equal(plongAlert?.code, 'ALM-PLONG');
  assert.equal(plongAlert?.quickFixAction, 'OPEN_MOLD');
});

test('resolveActiveMachineTopAlert surfaces Bakelite process warning with NOZZLE_HOT_MOLD_CURE_RISK quick fix and returns null when healthy', () => {
  const nozzleWarn = resolveActiveMachineTopAlert({
    controlState: INITIAL_MACHINE_CONTROL_STATE,
    snapshot: {
      ...INITIAL_MACHINE_SNAPSHOT,
      bakeliteWarningCode: 'NOZZLE_HOT_MOLD_CURE_RISK',
      bakeliteWarningArabic: 'توصية باكيليت: اسحب طاولة الفوهة',
    },
    blockedAlert: null,
    dismissedAutoAlertId: null,
  });
  assert.equal(nozzleWarn?.severity, 'warning');
  assert.equal(nozzleWarn?.quickFixAction, 'RETRACT_NOZZLE');

  const healthy = resolveActiveMachineTopAlert({
    controlState: INITIAL_MACHINE_CONTROL_STATE,
    snapshot: INITIAL_MACHINE_SNAPSHOT,
    blockedAlert: null,
    dismissedAutoAlertId: null,
  });
  assert.equal(healthy, null);
});
