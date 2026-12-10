import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { CABINET_SCHEMA } from './cabinetSchema.ts';
import { CYCLE_PHASES } from '../state/cycleMachine.ts';
import {
  CABINET_COMPONENT_FR,
  CABINET_DOMAIN_SPEC_FR,
  CYCLE_PHASE_FR,
  FAULT_SCENARIO_FR,
  REF_ASSET_FR,
  localizeCabinetComponent,
  localizeCabinetFault,
  localizeCabinetPin,
  localizeCabinetWire,
  localizeReferenceAsset,
} from './cabinetI18n.ts';

const ARABIC_RE = /[\u0600-\u06FF]/;

describe('cabinetI18n French completeness', () => {
  it('covers every cycle step 0..6 without Arabic leakage', () => {
    for (const phase of CYCLE_PHASES) {
      const fr = CYCLE_PHASE_FR[phase.step];
      assert.ok(fr, `Missing CYCLE_PHASE_FR for step ${phase.step}`);
      assert.equal(ARABIC_RE.test(fr.titleFr), false);
      assert.equal(ARABIC_RE.test(fr.subtitleFr), false);
      assert.equal(ARABIC_RE.test(fr.hydraulicContextFr), false);
      assert.equal(ARABIC_RE.test(fr.bakeliteProcessNoteFr), false);
    }
    assert.equal(ARABIC_RE.test(CABINET_DOMAIN_SPEC_FR.materialProcess), false);
    assert.equal(ARABIC_RE.test(CABINET_DOMAIN_SPEC_FR.earthingRequirement), false);
  });

  it('covers all 7 fault scenarios without Arabic leakage in French mode', () => {
    for (const fault of CABINET_SCHEMA.faultScenarios) {
      assert.ok(FAULT_SCENARIO_FR[fault.id], `Missing FR for fault ${fault.id}`);
      const loc = localizeCabinetFault(fault, 'fr');
      assert.equal(ARABIC_RE.test(loc.title), false);
      assert.equal(ARABIC_RE.test(loc.symptoms), false);
      assert.equal(ARABIC_RE.test(loc.diagnosticCheck), false);
      for (const item of loc.checklist) {
        assert.equal(ARABIC_RE.test(item), false);
      }
    }
  });

  it('covers all 10 cabinet components, all pins, all 89 wires, and all 22 reference assets in French', () => {
    for (const comp of CABINET_SCHEMA.components) {
      assert.ok(CABINET_COMPONENT_FR[comp.id], `Missing FR for ${comp.id}`);
      const locComp = localizeCabinetComponent(comp, 'fr');
      assert.equal(ARABIC_RE.test(locComp.title), false);
      assert.equal(ARABIC_RE.test(locComp.zone), false);
      assert.equal(ARABIC_RE.test(locComp.notes), false);
      assert.equal(ARABIC_RE.test(locComp.safetyWarning), false);
      assert.equal(ARABIC_RE.test(locComp.roleInBakelite), false);

      for (const p of comp.pins) {
        const locPin = localizeCabinetPin(p, 'fr');
        assert.equal(ARABIC_RE.test(locPin.func), false);
        assert.equal(ARABIC_RE.test(locPin.maintenanceNote), false);
        if (locPin.hazardNote) {
          assert.equal(ARABIC_RE.test(locPin.hazardNote), false);
        }
      }
    }

    for (const wire of CABINET_SCHEMA.wires) {
      const locWire = localizeCabinetWire(wire, 'fr');
      assert.equal(ARABIC_RE.test(locWire.label), false);
      assert.equal(ARABIC_RE.test(locWire.info), false);
      assert.equal(ARABIC_RE.test(locWire.diagnosticCheck), false);
    }

    for (const asset of CABINET_SCHEMA.referenceAssets) {
      assert.ok(REF_ASSET_FR[asset.id], `Missing FR for ref asset ${asset.id}`);
      const locAsset = localizeReferenceAsset(asset, 'fr');
      assert.equal(ARABIC_RE.test(locAsset.title), false);
      assert.equal(ARABIC_RE.test(locAsset.caption), false);
    }
  });
});
