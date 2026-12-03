import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MACHINE_DIMENSIONS as D,
  MACHINE_GROUPS,
  MACHINE_MANUAL_DIAGRAM_PATH,
  MACHINE_PARTS,
  findMachineGroupById,
  findMachinePartById,
} from './machineSchema';

test('defines all 3 independent kinematic groups for Phase 2 readiness', () => {
  const ids = MACHINE_GROUPS.map((g) => g.id);
  assert.deepEqual(ids, ['baseGroup', 'clampingGroup', 'injectionGroup']);
  for (const id of ids) {
    const parts = MACHINE_PARTS.filter((p) => p.groupId === id);
    assert.ok(parts.length >= 3, `Expected >= 3 assemblies in ${id}`);
  }
});

test('all 16 machine sub-assemblies have unique IDs, complete metadata, and valid lookups', () => {
  assert.equal(MACHINE_PARTS.length, 16);
  const uniqueIds = new Set(MACHINE_PARTS.map((p) => p.id));
  assert.equal(uniqueIds.size, MACHINE_PARTS.length);

  for (const part of MACHINE_PARTS) {
    assert.ok(findMachinePartById(part.id)?.id === part.id);
    assert.ok(findMachineGroupById(part.groupId), `Missing group for ${part.id}`);
    assert.ok(part.arabicTitle.length > 3);
    assert.ok(part.frenchName.length > 3);
    assert.ok(part.bakeliteRole.length > 10);
    assert.ok(part.phase2ReadyNote.length > 10);
  }
});

test('BILLION H 485/140 longitudinal X stations and vertical clearances are physically consistent', () => {
  // Floor grounding & vertical clearance
  assert.equal(D.floorY, 0);
  assert.ok(D.footHeight > 0 && D.baseTopY > D.footHeight);
  // Lower tie-bars must clear the top of the base deck
  assert.ok(
    D.axisY - D.tieBarHalfY - D.tieBarRadius > D.baseTopY,
    'Lower tie-bars must sit cleanly above the base deck',
  );

  // Strict left-to-right mechanical layout matching BILLION sheet 5-18
  const stations = [
    D.clampingCylinderRearX,
    D.rearPlatenX,
    D.movingPlatenOpenX,
    D.movingPlatenClosedX,
    D.fixedPlatenX,
    D.nozzleTipX,
    D.barrelStartX,
    D.hopperCenterX,
    D.barrelEndX,
    D.carriageFrontX,
    D.carriageRearX,
    D.hydMotorEndX,
  ];
  for (let i = 1; i < stations.length; i++) {
    assert.ok(
      stations[i] > stations[i - 1],
      `Station ${i} (${stations[i]}) must be strictly right of station ${i - 1} (${stations[i - 1]})`,
    );
  }
});

test('authentic BILLION sheet 5-18 diagram path and lubricant references are present', () => {
  assert.ok(MACHINE_MANUAL_DIAGRAM_PATH.endsWith('.jpg'));
  const allLubricants = MACHINE_PARTS.flatMap((p) =>
    p.maintenancePoints.map((m) => m.lubricant ?? ''),
  ).join(' | ');
  assert.match(allLubricants, /MOBILUX EP1/);
  assert.match(allLubricants, /MOBIL VACTRA 3/);
  assert.match(allLubricants, /MOBIL DTE 25/);
});
