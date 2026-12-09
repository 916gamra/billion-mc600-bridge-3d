import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * Layer assigned to original (pre-optimization) source meshes.
 * They stay in the scene graph so raycasting (`userData`), part-ID lookups,
 * and hierarchy visibility stay 100% intact, while the main camera (layer 0)
 * never submits draw calls for them. Enable this layer on picking Raycasters:
 *   raycaster.layers.enable(BATCH_SOURCE_LAYER)
 */
export const BATCH_SOURCE_LAYER = 1;

export interface RigidSubtreeSpec {
  root: THREE.Object3D;
  /** Descendant subtrees (animated or independently toggled) to skip completely. */
  exclude?: ReadonlySet<THREE.Object3D>;
  /** Minimum identical-geometry count required to emit an InstancedMesh (default: 3). */
  minInstanceCount?: number;
}

export interface StaticBatchReport {
  roots: number;
  sourceMeshes: number;
  instancedMeshes: number;
  instancedSourceMeshes: number;
  mergedMeshes: number;
  mergedSourceMeshes: number;
  skippedMeshes: number;
  drawCallsSaved: number;
}

export interface StaticBatchHandle {
  report: StaticBatchReport;
  /** Removes generated meshes from the scene graph and frees only GPU buffers created here. */
  dispose: () => void;
}

interface CandidateMesh {
  mesh: THREE.Mesh;
  material: THREE.Material;
  relMatrix: THREE.Matrix4;
  mirrored: boolean;
}

const _invRoot = new THREE.Matrix4();
const _noRaycast = (): void => {};

function isOptimizableMesh(mesh: THREE.Mesh): boolean {
  if (!mesh.isMesh) return false;
  if ((mesh as THREE.InstancedMesh).isInstancedMesh) return false;
  if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) return false;
  if (mesh.layers.isEnabled(BATCH_SOURCE_LAYER) && !mesh.layers.isEnabled(0)) {
    return false;
  }
  if (mesh.userData.dynamic === true) return false;
  if (Array.isArray(mesh.material)) return false;

  const mat = mesh.material as THREE.Material & { vertexColors?: boolean };
  if (!mat || mat.transparent || mat.vertexColors) return false;

  const geo = mesh.geometry;
  if (!geo || !geo.attributes.position) return false;
  if (geo.morphAttributes && Object.keys(geo.morphAttributes).length > 0) {
    return false;
  }
  return true;
}

/**
 * Normalises a geometry to {position, normal, uv} + 32-bit index in root-local space
 * so BufferGeometryUtils.mergeGeometries merges heterogeneous primitives safely.
 */
function normaliseForMerge(
  geo: THREE.BufferGeometry,
  relMatrix: THREE.Matrix4,
  mirrored: boolean,
): THREE.BufferGeometry {
  const g = geo.clone();
  for (const name of Object.keys(g.attributes)) {
    if (name !== 'position' && name !== 'normal' && name !== 'uv') {
      g.deleteAttribute(name);
    }
  }
  g.clearGroups();
  if (!g.attributes.normal) {
    g.computeVertexNormals();
  }
  if (!g.attributes.uv) {
    const count = g.attributes.position.count;
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }
  if (!g.index) {
    const count = g.attributes.position.count;
    const idx = new Uint32Array(count);
    for (let i = 0; i < count; i++) idx[i] = i;
    g.setIndex(new THREE.BufferAttribute(idx, 1));
  } else if (!(g.index.array instanceof Uint32Array)) {
    g.setIndex(new THREE.BufferAttribute(Uint32Array.from(g.index.array), 1));
  }

  g.applyMatrix4(relMatrix);

  // Restore outward winding when an odd number of axes were negatively scaled.
  if (mirrored) {
    const arr = g.index!.array as Uint32Array;
    for (let i = 0; i < arr.length; i += 3) {
      const tmp = arr[i + 1];
      arr[i + 1] = arr[i + 2];
      arr[i + 2] = tmp;
    }
  }
  return g;
}

/**
 * Two-pass lossless draw-call optimizer for rigid Three.js subtrees:
 *   Pass 1 (InstancedMesh): Repeated identical (geometry + material + shadow flags) meshes
 *     with count >= minInstanceCount collapse into 1 InstancedMesh with zero vertex duplication.
 *   Pass 2 (Static Batching): Remaining opaque meshes sharing (material + shadow flags)
 *     with count >= 2 merge into 1 BufferGeometry mesh per bucket.
 *
 * Original meshes stay in the scene graph on BATCH_SOURCE_LAYER (layer 1) as zero-draw
 * raycast proxies, preserving all picking metadata and per-part material emissive highlights.
 */
export function optimizeRigidSubtrees(
  specs: readonly RigidSubtreeSpec[],
): StaticBatchHandle {
  const report: StaticBatchReport = {
    roots: specs.length,
    sourceMeshes: 0,
    instancedMeshes: 0,
    instancedSourceMeshes: 0,
    mergedMeshes: 0,
    mergedSourceMeshes: 0,
    skippedMeshes: 0,
    drawCallsSaved: 0,
  };

  const createdMergedGeos: THREE.BufferGeometry[] = [];
  const createdInstanced: THREE.InstancedMesh[] = [];
  const createdNodes: THREE.Object3D[] = [];
  const processedSourceMeshes = new Set<THREE.Mesh>();

  // Prevent an outer rigid root from absorbing an inner explicitly-listed rigid root.
  const allSpecRoots = new Set<THREE.Object3D>(specs.map((s) => s.root));

  for (const spec of specs) {
    const { root, exclude, minInstanceCount = 3 } = spec;
    root.updateWorldMatrix(true, true);
    _invRoot.copy(root.matrixWorld).invert();

    const candidates: CandidateMesh[] = [];

    const collect = (obj: THREE.Object3D): void => {
      if (obj !== root) {
        if (exclude?.has(obj)) return;
        if (allSpecRoots.has(obj)) return;
        if (!obj.visible) return;
        if (obj.userData.dynamic === true) return;
      }

      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        if (processedSourceMeshes.has(mesh)) return;
        if (!isOptimizableMesh(mesh)) {
          report.skippedMeshes++;
        } else {
          const relMatrix = new THREE.Matrix4().multiplyMatrices(
            _invRoot,
            mesh.matrixWorld,
          );
          candidates.push({
            mesh,
            material: mesh.material as THREE.Material,
            relMatrix,
            mirrored: relMatrix.determinant() < 0,
          });
        }
      }

      for (let i = 0; i < obj.children.length; i++) {
        collect(obj.children[i]);
      }
    };

    collect(root);

    // ── Pass 1: InstancedMesh for repeated non-mirrored shared geometries ──
    const instanceBuckets = new Map<string, CandidateMesh[]>();
    const remainingForMerge: CandidateMesh[] = [];

    for (const c of candidates) {
      if (c.mirrored) {
        // Mirrored matrices invert winding on GPU; route to Pass 2 which flips indices safely.
        remainingForMerge.push(c);
        continue;
      }
      const key = `${c.mesh.geometry.uuid}|${c.material.uuid}|${+c.mesh.castShadow}|${+c.mesh.receiveShadow}|${c.mesh.renderOrder}`;
      let list = instanceBuckets.get(key);
      if (!list) {
        list = [];
        instanceBuckets.set(key, list);
      }
      list.push(c);
    }

    for (const group of instanceBuckets.values()) {
      if (group.length < minInstanceCount) {
        for (const c of group) remainingForMerge.push(c);
        continue;
      }

      const sample = group[0];
      const sharedGeo = sample.mesh.geometry;
      if (!sharedGeo.boundingSphere) sharedGeo.computeBoundingSphere();
      if (!sharedGeo.boundingBox) sharedGeo.computeBoundingBox();

      const instanced = new THREE.InstancedMesh(
        sharedGeo,
        sample.material,
        group.length,
      );
      instanced.name = `instanced:${sample.material.name || sample.material.uuid.slice(0, 6)}x${group.length}`;
      instanced.castShadow = sample.mesh.castShadow;
      instanced.receiveShadow = sample.mesh.receiveShadow;
      instanced.renderOrder = sample.mesh.renderOrder;
      instanced.matrixAutoUpdate = false;
      instanced.raycast = _noRaycast;

      for (let i = 0; i < group.length; i++) {
        instanced.setMatrixAt(i, group[i].relMatrix);
        group[i].mesh.layers.set(BATCH_SOURCE_LAYER);
        processedSourceMeshes.add(group[i].mesh);
      }
      instanced.instanceMatrix.needsUpdate = true;
      instanced.computeBoundingSphere();
      instanced.computeBoundingBox();

      root.add(instanced);
      createdInstanced.push(instanced);
      createdNodes.push(instanced);

      report.sourceMeshes += group.length;
      report.instancedMeshes += 1;
      report.instancedSourceMeshes += group.length;
      report.drawCallsSaved += group.length - 1;
    }

    // ── Pass 2: Static geometry merging for remaining meshes sharing material + shadow state ──
    const mergeBuckets = new Map<string, CandidateMesh[]>();
    for (const c of remainingForMerge) {
      const key = `${c.material.uuid}|${+c.mesh.castShadow}|${+c.mesh.receiveShadow}|${c.mesh.renderOrder}`;
      let list = mergeBuckets.get(key);
      if (!list) {
        list = [];
        mergeBuckets.set(key, list);
      }
      list.push(c);
    }

    for (const group of mergeBuckets.values()) {
      if (group.length < 2) {
        // Singleton: merging gains 0 draw calls and would duplicate geometry RAM.
        report.skippedMeshes += group.length;
        continue;
      }

      const parts = group.map((c) =>
        normaliseForMerge(c.mesh.geometry, c.relMatrix, c.mirrored),
      );
      const merged = mergeGeometries(parts, false);
      for (const p of parts) p.dispose();
      if (!merged) {
        report.skippedMeshes += group.length;
        continue;
      }

      merged.computeBoundingSphere();
      merged.computeBoundingBox();
      createdMergedGeos.push(merged);

      const sample = group[0];
      const mergedMesh = new THREE.Mesh(merged, sample.material);
      mergedMesh.name = `batched:${sample.material.name || sample.material.uuid.slice(0, 6)}x${group.length}`;
      mergedMesh.castShadow = sample.mesh.castShadow;
      mergedMesh.receiveShadow = sample.mesh.receiveShadow;
      mergedMesh.renderOrder = sample.mesh.renderOrder;
      mergedMesh.matrixAutoUpdate = false;
      mergedMesh.raycast = _noRaycast;

      for (const c of group) {
        c.mesh.layers.set(BATCH_SOURCE_LAYER);
        processedSourceMeshes.add(c.mesh);
      }

      root.add(mergedMesh);
      createdNodes.push(mergedMesh);

      report.sourceMeshes += group.length;
      report.mergedMeshes += 1;
      report.mergedSourceMeshes += group.length;
      report.drawCallsSaved += group.length - 1;
    }
  }

  return {
    report,
    dispose: () => {
      for (const node of createdNodes) {
        node.parent?.remove(node);
      }
      for (const inst of createdInstanced) {
        inst.dispose();
      }
      for (const g of createdMergedGeos) {
        g.dispose();
      }
      for (const src of processedSourceMeshes) {
        src.layers.set(0);
      }
      processedSourceMeshes.clear();
    },
  };
}
