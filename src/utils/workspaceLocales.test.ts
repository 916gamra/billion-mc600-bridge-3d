import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_WORKSPACE_LOCALES,
  getLocaleForWorkspace,
  getLocalePageKey,
  getMasterAllLocalesState,
  setAllWorkspaceLocales,
  toggleWorkspacePageLocale,
} from './workspaceLocales.ts';

describe('workspaceLocales', () => {
  it('defaults to AR for Armoire/Machine/SubAssembly and FR for Cabling', () => {
    assert.equal(getLocaleForWorkspace(DEFAULT_WORKSPACE_LOCALES, 'ARMOIRE'), 'ar');
    assert.equal(getLocaleForWorkspace(DEFAULT_WORKSPACE_LOCALES, 'MACHINE'), 'ar');
    assert.equal(
      getLocaleForWorkspace(DEFAULT_WORKSPACE_LOCALES, 'CABLING_WORKSPACE'),
      'fr',
    );
    assert.equal(
      getLocaleForWorkspace(DEFAULT_WORKSPACE_LOCALES, 'LUBE_PUMP'),
      'ar',
    );
  });

  it('toggles each workspace independently without mutating sibling pages', () => {
    const step1 = toggleWorkspacePageLocale(DEFAULT_WORKSPACE_LOCALES, 'armoire');
    assert.equal(step1.armoire, 'fr');
    assert.equal(step1.machine, 'ar');
    assert.equal(step1.cabling, 'fr');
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
});
