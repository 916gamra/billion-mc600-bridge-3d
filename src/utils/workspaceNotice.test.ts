import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COMPLETED_CORE_WORKSPACES,
  SUB_ASSEMBLY_WIP_NOTICE_AR,
  SUB_ASSEMBLY_WIP_NOTICE_FR,
  SUB_ASSEMBLY_WIP_WORKSPACES,
  getSubAssemblyWipNotice,
  isSubAssemblyWipWorkspace,
} from './workspaceNotice';

test('completed core tabs (ARMOIRE, MACHINE, CABLING_WORKSPACE) never show WIP banner', () => {
  assert.deepEqual([...COMPLETED_CORE_WORKSPACES], [
    'ARMOIRE',
    'MACHINE',
    'CABLING_WORKSPACE',
  ]);
  for (const mode of COMPLETED_CORE_WORKSPACES) {
    assert.equal(
      isSubAssemblyWipWorkspace(mode),
      false,
      `Expected ${mode} NOT to display the WIP notice`,
    );
  }
});

test('all 6 sub-assembly tabs display the WIP development notice', () => {
  assert.equal(SUB_ASSEMBLY_WIP_WORKSPACES.length, 6);
  for (const mode of SUB_ASSEMBLY_WIP_WORKSPACES) {
    assert.equal(
      isSubAssemblyWipWorkspace(mode),
      true,
      `Expected ${mode} to display the WIP notice`,
    );
  }
});

test('WIP notice Arabic and French copy are non-empty and localized cleanly', () => {
  assert.ok(SUB_ASSEMBLY_WIP_NOTICE_AR.badge.length > 0);
  assert.ok(SUB_ASSEMBLY_WIP_NOTICE_AR.message.includes('نطوّر'));
  assert.ok(SUB_ASSEMBLY_WIP_NOTICE_AR.dismissAriaLabel.length > 0);
  assert.equal(getSubAssemblyWipNotice('ar'), SUB_ASSEMBLY_WIP_NOTICE_AR);

  assert.ok(SUB_ASSEMBLY_WIP_NOTICE_FR.badge.length > 0);
  assert.ok(SUB_ASSEMBLY_WIP_NOTICE_FR.message.includes('Armoire 3D'));
  assert.equal(/[\u0600-\u06FF]/.test(SUB_ASSEMBLY_WIP_NOTICE_FR.message), false);
  assert.equal(getSubAssemblyWipNotice('fr'), SUB_ASSEMBLY_WIP_NOTICE_FR);
});
