import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  BATCH_SOURCE_LAYER,
  optimizeRigidSubtrees,
} from './staticBatcher';

test('Pass 1 converts >=3 repeated identical meshes into 1 InstancedMesh sharing original geometry and preserves layer-1 raycasting', () => {
  const root = new THREE.Group();
  const boltGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.1, 6);
  const boltMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8 });

  const bolts: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(boltGeo, boltMat);
    m.position.set(i * 0.5, 0, 0);
    m.userData.machinePartId = `bolt_${i}`;
    root.add(m);
    bolts.push(m);
  }

  const handle = optimizeRigidSubtrees([{ root }]);

  assert.equal(handle.report.instancedMeshes, 1);
  assert.equal(handle.report.instancedSourceMeshes, 6);
  assert.equal(handle.report.mergedMeshes, 0);
  assert.equal(handle.report.drawCallsSaved, 5);

  const instanced = root.children.find(
    (c): c is THREE.InstancedMesh => (c as THREE.InstancedMesh).isInstancedMesh,
  );
  assert.ok(instanced, 'Expected an InstancedMesh child on root');
  assert.equal(instanced.count, 6);
  assert.equal(instanced.geometry, boltGeo, 'InstancedMesh must reuse original geometry');
  assert.equal(instanced.material, boltMat, 'InstancedMesh must reuse original material');

  for (const b of bolts) {
    assert.equal(b.layers.isEnabled(0), false);
    assert.equal(b.layers.isEnabled(BATCH_SOURCE_LAYER), true);
  }

  // Raycast from above bolt #3 (x = 1.5) hits original source mesh with exact userData
  root.updateMatrixWorld(true);
  const raycaster = new THREE.Raycaster(
    new THREE.Vector3(1.5, 2, 0),
    new THREE.Vector3(0, -1, 0),
  );
  raycaster.layers.enable(BATCH_SOURCE_LAYER);
  const hits = raycaster.intersectObjects(bolts, false);
  assert.ok(hits.length > 0);
  assert.equal(hits[0].object.userData.machinePartId, 'bolt_3');

  // Dispose removes generated InstancedMesh and restores source meshes to layer 0
  handle.dispose();
  assert.equal(
    root.children.some((c) => (c as THREE.InstancedMesh).isInstancedMesh),
    false,
  );
  assert.equal(bolts[0].layers.isEnabled(0), true);

  boltGeo.dispose();
  boltMat.dispose();
});

test('Pass 2 merges heterogeneous opaque meshes sharing a material while leaving singletons untouched', () => {
  const root = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155 });
  const uniqueMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b });

  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const cylGeo = new THREE.CylinderGeometry(0.4, 0.4, 1.2, 12);
  const sphereGeo = new THREE.SphereGeometry(0.3, 8, 8);

  const m1 = new THREE.Mesh(boxGeo, steelMat);
  m1.position.set(-1, 0, 0);
  const m2 = new THREE.Mesh(cylGeo, steelMat);
  m2.position.set(1, 0, 0);
  const singleton = new THREE.Mesh(sphereGeo, uniqueMat);
  singleton.position.set(0, 2, 0);

  root.add(m1, m2, singleton);

  const handle = optimizeRigidSubtrees([{ root }]);

  assert.equal(handle.report.instancedMeshes, 0);
  assert.equal(handle.report.mergedMeshes, 1);
  assert.equal(handle.report.mergedSourceMeshes, 2);
  assert.equal(handle.report.drawCallsSaved, 1);

  assert.equal(m1.layers.isEnabled(BATCH_SOURCE_LAYER), true);
  assert.equal(m2.layers.isEnabled(BATCH_SOURCE_LAYER), true);
  assert.equal(singleton.layers.isEnabled(0), true, 'Singleton must stay on layer 0');

  handle.dispose();
  boxGeo.dispose();
  cylGeo.dispose();
  sphereGeo.dispose();
  steelMat.dispose();
  uniqueMat.dispose();
});

test('Strictly skips excluded subtrees, hidden children, transparent materials, and dynamic-flagged meshes', () => {
  const root = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0x64748b });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.35,
  });
  const geo = new THREE.BoxGeometry(0.2, 0.2, 0.2);

  // 4 valid static cubes -> should become InstancedMesh
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(i, 0, 0);
    root.add(m);
  }

  // Excluded animated child group
  const movingGroup = new THREE.Group();
  const movingMesh = new THREE.Mesh(geo, mat);
  movingGroup.add(movingMesh);
  root.add(movingGroup);

  // Hidden child group (e.g. degas steam plume)
  const hiddenGroup = new THREE.Group();
  hiddenGroup.visible = false;
  const hiddenMesh = new THREE.Mesh(geo, mat);
  hiddenGroup.add(hiddenMesh);
  root.add(hiddenGroup);

  // Dynamic mesh + transparent glass mesh
  const dynMesh = new THREE.Mesh(geo, mat);
  dynMesh.userData.dynamic = true;
  const glassMesh = new THREE.Mesh(geo, glassMat);
  root.add(dynMesh, glassMesh);

  const handle = optimizeRigidSubtrees([
    { root, exclude: new Set<THREE.Object3D>([movingGroup]) },
  ]);

  assert.equal(handle.report.instancedSourceMeshes, 4);
  assert.equal(movingMesh.layers.isEnabled(0), true);
  assert.equal(hiddenMesh.layers.isEnabled(0), true);
  assert.equal(dynMesh.layers.isEnabled(0), true);
  assert.equal(glassMesh.layers.isEnabled(0), true);

  handle.dispose();
  geo.dispose();
  mat.dispose();
  glassMat.dispose();
});

test('Mirrored meshes (negative determinant) route to winding-corrected Pass 2 merge rather than inverted InstancedMesh', () => {
  const root = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0x475569 });
  const geo = new THREE.BoxGeometry(0.4, 0.4, 0.4);

  for (let i = 0; i < 3; i++) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(i, 0, 0);
    m.scale.set(-1, 1, 1); // negative determinant
    root.add(m);
  }

  const handle = optimizeRigidSubtrees([{ root }]);

  assert.equal(handle.report.instancedMeshes, 0);
  assert.equal(handle.report.mergedMeshes, 1);
  assert.equal(handle.report.mergedSourceMeshes, 3);

  handle.dispose();
  geo.dispose();
  mat.dispose();
});
