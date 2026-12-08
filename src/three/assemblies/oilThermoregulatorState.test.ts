import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INITIAL_OIL_THERMOREGULATOR_STATE,
  OIL_THERMOREGULATOR_PARTS,
  OIL_THERMO_CONSTANTS,
  stepOilThermoregulator,
} from './oilThermoregulatorState';

test('low reservoir oil drops mechanical float below threshold and locks out 380V heaters and gear pump', () => {
  let state = { ...INITIAL_OIL_THERMOREGULATOR_STATE };
  for (let i = 0; i < 40; i++) {
    state = stepOilThermoregulator(
      state,
      {
        powerOn: true,
        cutawayOpen: true,
        setpointC: 90,
        lowOilFault: true,
        bakeliteShearOverheat: false,
      },
      0.05,
    );
  }

  assert.ok(state.oilLevelNorm < OIL_THERMO_CONSTANTS.lowOilCutoffNorm);
  assert.equal(state.floatSwitchOk, false, 'Upper dry Fin de course trips when float ball drops');
  assert.equal(state.heatingContactOn, false, '380V Thermoplongeurs contactor locks out immediately');
  assert.equal(state.pumpRunning, false, 'Gear circulation pump locks out on low oil');
  assert.equal(state.coolingSolenoidOpen, false);
  assert.equal(state.mode, 'LOW_OIL_LOCKOUT');
});

test('closed-loop heating reaches 90°C setpoint, cuts 380V heaters, and keeps gear pump circulating', () => {
  let state = {
    ...INITIAL_OIL_THERMOREGULATOR_STATE,
    oilTempC: 75,
    returnTempC: 72,
  };

  for (let i = 0; i < 80; i++) {
    state = stepOilThermoregulator(
      state,
      {
        powerOn: true,
        cutawayOpen: true,
        setpointC: 90,
        lowOilFault: false,
        bakeliteShearOverheat: false,
      },
      0.05,
    );
  }

  assert.ok(state.oilTempC >= 89 && state.oilTempC <= 91.5, 'Maintains closed-loop setpoint around 90°C');
  assert.equal(state.pumpRunning, true, 'Gear pump stays running continuously to equalize barrel heat');
  assert.ok(state.oilFlowLpm > 0);
});

test('Bakelite screw shear overheat opens cold-water Serpentin solenoid automatically to pull oil back down', () => {
  let state = {
    ...INITIAL_OIL_THERMOREGULATOR_STATE,
    oilTempC: 95,
    returnTempC: 98,
    heatingContactOn: false,
  };

  state = stepOilThermoregulator(
    state,
    {
      powerOn: true,
      cutawayOpen: true,
      setpointC: 90,
      lowOilFault: false,
      bakeliteShearOverheat: true,
    },
    0.05,
  );

  assert.equal(state.coolingSolenoidOpen, true, 'Cooling water solenoid opens when oil exceeds setpoint + 2.5°C');
  assert.equal(state.heatingContactOn, false, '380V heaters are strictly off during cooling');
  assert.ok(state.waterFlowLpm > 0, 'Cold water circulates through submerged copper Serpentin');
  assert.equal(state.mode, 'COOLING_WATER_ACTIVE');
});

test('oil thermoregulator catalog exposes all 8 mechanical/electrical sub-parts', () => {
  assert.equal(OIL_THERMOREGULATOR_PARTS.length, 8);
  const ids = new Set(OIL_THERMOREGULATOR_PARTS.map((p) => p.id));
  assert.ok(ids.has('float_lever_switch'));
  assert.ok(ids.has('boiler_thermoplongeurs'));
  assert.ok(ids.has('cooling_serpentin_water'));
  assert.ok(ids.has('barrel_flexibles'));
});
