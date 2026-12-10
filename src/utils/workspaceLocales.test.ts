import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_WORKSPACE_LOCALES,
  getLocaleForWorkspace,
  getLocalePageKey,
  getMasterAllLocalesState,
  persistGlobalLocale,
  resolveInitialGlobalLocale,
  setAllWorkspaceLocales,
  toggleWorkspacePageLocale,
} from './workspaceLocales.ts';
import { TOP_BAR_I18N, WORKSPACE_TAB_I18N } from '../data/topBarI18n.ts';
import { CABLING_WORKSPACE_I18N } from '../data/cablingI18n.ts';
import {
  DISTRIBUTOR_I18N,
  HYDRAULIC_CENTRAL_PRESETS_I18N,
  LUBE_PUMP_PRESETS_I18N,
  OIL_THERMO_PRESETS_I18N,
  RADIAL_MOTOR_PRESETS_I18N,
  SUB_ASSEMBLY_COMMON_I18N,
  SUB_ASSEMBLY_HEADERS_I18N,
} from '../data/subAssembliesI18n.ts';

describe('workspaceLocales', () => {
  it('defaults all workspaces cleanly to AR under unified global localization', () => {
    assert.equal(getLocaleForWorkspace(DEFAULT_WORKSPACE_LOCALES, 'ARMOIRE'), 'ar');
    assert.equal(getLocaleForWorkspace(DEFAULT_WORKSPACE_LOCALES, 'MACHINE'), 'ar');
    assert.equal(
      getLocaleForWorkspace(DEFAULT_WORKSPACE_LOCALES, 'CABLING_WORKSPACE'),
      'ar',
    );
    assert.equal(
      getLocaleForWorkspace(DEFAULT_WORKSPACE_LOCALES, 'LUBE_PUMP'),
      'ar',
    );
    assert.equal(resolveInitialGlobalLocale(), 'ar');
    persistGlobalLocale('fr');
  });

  it('toggles each workspace state cleanly via legacy helper without mutating sibling pages', () => {
    const step1 = toggleWorkspacePageLocale(DEFAULT_WORKSPACE_LOCALES, 'armoire');
    assert.equal(step1.armoire, 'fr');
    assert.equal(step1.machine, 'ar');
    assert.equal(step1.cabling, 'ar');
    assert.equal(getMasterAllLocalesState(step1), 'MIXED');

    const step2 = toggleWorkspacePageLocale(step1, 'machine');
    assert.equal(step2.armoire, 'fr');
    assert.equal(step2.machine, 'fr');
    assert.equal(step2.subAssembly, 'ar');
  });

  it('supports switching all pages together via setAllWorkspaceLocales', () => {
    const allFr = setAllWorkspaceLocales('fr');
    assert.equal(getMasterAllLocalesState(allFr), 'fr');
    assert.equal(allFr.armoire, 'fr');
    assert.equal(allFr.machine, 'fr');
    assert.equal(allFr.cabling, 'fr');
    assert.equal(allFr.subAssembly, 'fr');

    const allAr = setAllWorkspaceLocales('ar');
    assert.equal(getMasterAllLocalesState(allAr), 'ar');
    assert.equal(allAr.armoire, 'ar');
    assert.equal(allAr.machine, 'ar');
    assert.equal(allAr.cabling, 'ar');
    assert.equal(allAr.subAssembly, 'ar');
  });

  it('maps sub-assemblies cleanly to subAssembly locale page key', () => {
    assert.equal(getLocalePageKey('RADIAL_MOTOR'), 'subAssembly');
    assert.equal(getLocalePageKey('DISTRIBUTOR'), 'subAssembly');
    assert.equal(getLocalePageKey('ARMOIRE'), 'armoire');
    assert.equal(getLocalePageKey('MACHINE'), 'machine');
    assert.equal(getLocalePageKey('CABLING_WORKSPACE'), 'cabling');
  });

  it('ships complete AR and FR translations across dedicated per-page i18n dictionaries', () => {
    for (const loc of ['ar', 'fr'] as const) {
      assert.ok(TOP_BAR_I18N[loc].drawerTitle.length > 0);
      assert.ok(CABLING_WORKSPACE_I18N[loc].tabComponent.length > 0);
      assert.ok(SUB_ASSEMBLY_COMMON_I18N[loc].tabInspect.length > 0);
      assert.ok(SUB_ASSEMBLY_HEADERS_I18N[loc].lubeTitle.length > 0);
      assert.equal(LUBE_PUMP_PRESETS_I18N[loc].length, 4);
      assert.equal(RADIAL_MOTOR_PRESETS_I18N[loc].length, 4);
      assert.equal(HYDRAULIC_CENTRAL_PRESETS_I18N[loc].length, 6);
      assert.equal(DISTRIBUTOR_I18N[loc].presets.length, 4);
      assert.equal(OIL_THERMO_PRESETS_I18N[loc].length, 5);
    }
    for (const tab of Object.values(WORKSPACE_TAB_I18N)) {
      assert.ok(tab.label.ar.length > 0);
      assert.ok(tab.label.fr.length > 0);
      assert.ok(tab.inspectorLabel.ar.length > 0);
      assert.ok(tab.inspectorLabel.fr.length > 0);
    }
  });
});
