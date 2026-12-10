import * as THREE from 'three';
import { MACHINE_DIMENSIONS as D, MachinePartId } from '../../data/machineSchema';
import { HYDRO_CLAMP_CONSTANTS as C } from './hydroMechanicalKinematics';
import {
  PipePoint3,
  buildFilleted90PipePolyline,
  buildFlexibleHosePoints,
  transformLocalDirXY,
  transformLocalPointXY,
} from './pipeRoutingMath';

export interface MachinePipingKinematics {
  /** Linear X shift of the whole Injection Carriage (`0` = retracted, `-0.36` = nozzle seated) */
  carriageShiftX: number;
  /** Linear X shift of the Bakelite Screw & Moving Motor Crosshead relative to Carriage (`-1.12` = injected, `0` = dosed) */
  screwShiftX: number;
  /** Live world X of the Moving Platen carrying the Hydraulic Ejector barrel */
  movingPlatenX: number;
  /** Live world pivot of the small pivoting V-Toggle Approach Cylinder */
  approachCylPivot: { x: number; y: number };
  /** Live Z-angle (radians) of the pivoting V-Toggle Approach Cylinder */
  approachCylAngle: number;
}

export interface MachinePipingHandle {
  rootGroup: THREE.Group;
  interactables: THREE.Object3D[];
  partMaterials: Map<MachinePartId, THREE.MeshStandardMaterial[]>;
  /** Synchronizes all moving braided flexible hoses & crimped steel ferrules with carriage & V-Toggle motion */
  update: (kinematics: MachinePipingKinematics) => void;
  dispose: () => void;
}

/**
 * Generates a procedural diagonal steel-wire braid texture for realistic flexible hydraulic hoses
 * (`Flexibles hydrauliques tressés haute pression`).
 */
function createBraidedHoseTexture(
  baseHex: string,
  weaveHex: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 128, 128);

  ctx.strokeStyle = weaveHex;
  ctx.lineWidth = 4;
  for (let i = -128; i <= 256; i += 14) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 128, 128);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(i + 128, 0);
    ctx.lineTo(i, 128);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(18, 2);
  return tex;
}

/**
 * Zero-allocation dynamic braided hose tube updater using parallel-transport (Bishop) frames.
 * Allows hydraulic & thermal-oil flexibles to flex smoothly at 60 FPS with zero BufferGeometry churn.
 */
interface DynamicHoseInstance {
  updateEndpoints: (
    start: PipePoint3,
    end: PipePoint3,
    startDir: PipePoint3,
    endDir: PipePoint3,
  ) => void;
}

/**
 * Modular Industrial Piping & Flexible Hose Harness for BILLION H 485/140.
 *
 * Follows authentic hydraulic & thermal-oil workshop standards:
 *  1. Strictly orthogonal 90°-bent parallel rigid steel pipes (`Tuyauterie rigide 90°`)
 *     anchored to the frame with green Stauff pipe clamps & brass hex compression unions.
 *  2. Strictly orthogonal 90°-bent parallel copper pipes for the Hot-Oil Boiler & 3L Lube Pump.
 *  3. Live-flexing braided flexible hydraulic & thermal hoses (`Flexibles`) with crimped steel hex
 *     ferrules wherever vibration isolation OR real kinematic travel occurs:
 *       - Servo Pump ↔ Oil Tank & Inline Filter (vibration isolation)
 *       - Bed Bulkhead ↔ Moving Injection Valve Block (carriage travel)
 *       - Moving Injection Valve Block ↔ Moving 5-Star Radial Motor
 *       - Rear Copper Bulkhead ↔ Moving Hot-Oil Barrel Headers (carriage travel)
 *       - Clamping Bulkhead ↔ Pivoting & Translating V-Toggle Approach Cylinder (YV3/YV10!)
 */
export function buildMachinePipingAssembly(
  enableShadows = true,
): MachinePipingHandle {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  const interactables: THREE.Object3D[] = [];
  const partMaterials = new Map<MachinePartId, THREE.MeshStandardMaterial[]>();

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.add(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.add(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    textures.add(t);
    return t;
  };

  const registerMat = (
    partId: MachinePartId,
    params: THREE.MeshStandardMaterialParameters,
  ): THREE.MeshStandardMaterial => {
    const mat = trackMat(new THREE.MeshStandardMaterial(params));
    const list = partMaterials.get(partId) ?? [];
    list.push(mat);
    partMaterials.set(partId, list);
    return mat;
  };

  const rootGroup = new THREE.Group();
  rootGroup.name = 'OrganizedIndustrialPipingAndFlexibles';

  const addMesh = (
    partId: MachinePartId,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    cast = false,
  ): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = cast && enableShadows;
    m.receiveShadow = enableShadows;
    m.userData.machinePartId = partId;
    interactables.push(m);
    rootGroup.add(m);
    return m;
  };

  // --- Shared Industrial Pipe, Clamp, Ferrule & Braided Hose Materials ---
  const rigidSteelPipeMat = registerMat('hydraulic_manifold', {
    color: 0xcbd5e1,
    roughness: 0.24,
    metalness: 0.88,
  });
  const returnSteelPipeMat = registerMat('hydraulic_manifold', {
    color: 0x64748b,
    roughness: 0.34,
    metalness: 0.82,
  });
  const stauffClampGreenMat = registerMat('hydraulic_manifold', {
    color: 0x15803d,
    roughness: 0.56,
    metalness: 0.08,
  });
  const stauffPlateMat = registerMat('hydraulic_manifold', {
    color: 0x94a3b8,
    roughness: 0.3,
    metalness: 0.84,
  });
  const brassUnionMat = registerMat('hydraulic_manifold', {
    color: 0xd97706,
    roughness: 0.25,
    metalness: 0.88,
  });
  const crimpedFerruleMat = registerMat('hydraulic_power_pack', {
    color: 0xe2e8f0,
    roughness: 0.2,
    metalness: 0.92,
  });

  const blackBraidTex = trackTex(createBraidedHoseTexture('#111827', '#293548'));
  const braidedHydHoseMat = registerMat('hydraulic_power_pack', {
    color: 0x1e293b,
    map: blackBraidTex,
    roughness: 0.58,
    metalness: 0.22,
  });

  const copperThermalMat = registerMat('oil_thermoregulator', {
    color: 0xd97706,
    roughness: 0.24,
    metalness: 0.88,
  });
  const copperReturnMat = registerMat('oil_thermoregulator', {
    color: 0xb45309,
    roughness: 0.3,
    metalness: 0.84,
  });
  const thermalBraidTex = trackTex(createBraidedHoseTexture('#475569', '#94a3b8'));
  const thermalFlexHoseMat = registerMat('oil_thermoregulator', {
    color: 0x94a3b8,
    map: thermalBraidTex,
    roughness: 0.42,
    metalness: 0.64,
  });
  const lubeCopperMat = registerMat('lubrication_unit', {
    color: 0xe0821d,
    roughness: 0.24,
    metalness: 0.9,
  });
  const coldWaterSupplyPipeMat = registerMat('barrel_hopper', {
    color: 0x0284c7,
    roughness: 0.28,
    metalness: 0.56,
  });
  const coldWaterReturnPipeMat = registerMat('barrel_hopper', {
    color: 0x38bdf8,
    roughness: 0.3,
    metalness: 0.52,
  });
  const coldWaterBraidTex = trackTex(createBraidedHoseTexture('#0369a1', '#38bdf8'));
  const coldWaterFlexMat = registerMat('barrel_hopper', {
    color: 0x0ea5e9,
    map: coldWaterBraidTex,
    roughness: 0.44,
    metalness: 0.28,
  });
  const waterManifoldBodyMat = registerMat('barrel_hopper', {
    color: 0x1e293b,
    roughness: 0.38,
    metalness: 0.78,
  });
  const waterSightGlassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      roughness: 0.12,
      metalness: 0.08,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    }),
  );

  // Reusable small hardware geometries
  const unionHexGeo = trackGeo(new THREE.CylinderGeometry(0.036, 0.036, 0.055, 6));
  const smallUnionGeo = trackGeo(new THREE.CylinderGeometry(0.024, 0.024, 0.04, 6));
  const ferruleHexGeo = trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 0.075, 6));
  const smallFerruleHexGeo = trackGeo(
    new THREE.CylinderGeometry(0.032, 0.032, 0.06, 6),
  );
  const clampPlateGeo = trackGeo(new THREE.BoxGeometry(0.06, 0.018, 0.06));

  const orientMeshAlong = (
    m: THREE.Mesh,
    pos: PipePoint3,
    dir: PipePoint3,
  ) => {
    m.position.set(pos.x, pos.y, pos.z);
    const v = new THREE.Vector3(dir.x, dir.y, dir.z);
    if (v.lengthSq() > 1e-6) {
      v.normalize();
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v);
    }
  };

  const placeFittingAlong = (
    partId: MachinePartId,
    pos: PipePoint3,
    dir: PipePoint3,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
  ): THREE.Mesh => {
    const m = addMesh(partId, geo, mat, false);
    orientMeshAlong(m, pos, dir);
    return m;
  };

  /**
   * Extrudes a strictly orthogonal 90°-bent rigid industrial pipe with smooth filleted elbows
   * and machined brass hex compression unions at both ends.
   */
  const addRigid90Pipe = (
    partId: MachinePartId,
    waypoints: readonly PipePoint3[],
    radius: number,
    mat: THREE.Material,
    bendRadius = 0.06,
    addEndUnions = true,
  ) => {
    const poly = buildFilleted90PipePolyline(waypoints, bendRadius, 5);
    const vecs = poly.map((p) => new THREE.Vector3(p.x, p.y, p.z));
    const curvePath = new THREE.CurvePath<THREE.Vector3>();
    for (let i = 0; i < vecs.length - 1; i++) {
      if (vecs[i].distanceTo(vecs[i + 1]) > 1e-4) {
        curvePath.add(new THREE.LineCurve3(vecs[i], vecs[i + 1]));
      }
    }
    const tubularSegments = Math.max(24, vecs.length * 4);
    const tubeGeo = trackGeo(
      new THREE.TubeGeometry(curvePath, tubularSegments, radius, 10, false),
    );
    addMesh(partId, tubeGeo, mat, true);

    if (addEndUnions && poly.length >= 2) {
      const start = poly[0];
      const sNext = poly[1];
      const end = poly[poly.length - 1];
      const ePrev = poly[poly.length - 2];
      const uGeo = radius <= 0.017 ? smallUnionGeo : unionHexGeo;
      placeFittingAlong(
        partId,
        start,
        { x: sNext.x - start.x, y: sNext.y - start.y, z: sNext.z - start.z },
        uGeo,
        brassUnionMat,
      );
      placeFittingAlong(
        partId,
        end,
        { x: end.x - ePrev.x, y: end.y - ePrev.y, z: end.z - ePrev.z },
        uGeo,
        brassUnionMat,
      );
    }
  };

  /**
   * Builds a static braided flexible hydraulic hose (used for stationary vibration isolation).
   */
  const addStaticBraidedFlexible = (
    partId: MachinePartId,
    start: PipePoint3,
    end: PipePoint3,
    startDir: PipePoint3,
    endDir: PipePoint3,
    radius: number,
    mat: THREE.Material,
    sagY = 0.2,
    bulgeZ = 0,
  ) => {
    const pts = buildFlexibleHosePoints(start, end, startDir, endDir, sagY, bulgeZ, 18);
    const curve = new THREE.CatmullRomCurve3(
      pts.map((p) => new THREE.Vector3(p.x, p.y, p.z)),
    );
    const tubeGeo = trackGeo(new THREE.TubeGeometry(curve, 24, radius, 10, false));
    addMesh(partId, tubeGeo, mat, true);

    placeFittingAlong(partId, start, startDir, ferruleHexGeo, crimpedFerruleMat);
    placeFittingAlong(partId, end, endDir, ferruleHexGeo, crimpedFerruleMat);
  };

  /**
   * Builds a live-updating braided flexible hose whose BufferGeometry & crimped steel hex ferrules
   * deform smoothly in-place (zero GPU/GC allocations) whenever either attached machine port moves!
   */
  const addDynamicBraidedFlexible = (
    partId: MachinePartId,
    radius: number,
    mat: THREE.Material,
    sagY: number,
    bulgeZ: number,
    initialStart: PipePoint3,
    initialEnd: PipePoint3,
    initialStartDir: PipePoint3,
    initialEndDir: PipePoint3,
  ): DynamicHoseInstance => {
    const samples = 20;
    const radialSegs = 8;
    const vertCount = (samples + 1) * (radialSegs + 1);
    const positions = new Float32Array(vertCount * 3);
    const normals = new Float32Array(vertCount * 3);
    const uvs = new Float32Array(vertCount * 2);
    const indices: number[] = [];

    for (let i = 0; i <= samples; i++) {
      const u = i / samples;
      for (let j = 0; j <= radialSegs; j++) {
        const v = j / radialSegs;
        const idx = i * (radialSegs + 1) + j;
        uvs[idx * 2] = u;
        uvs[idx * 2 + 1] = v;
      }
    }
    for (let i = 0; i < samples; i++) {
      for (let j = 0; j < radialSegs; j++) {
        const a = i * (radialSegs + 1) + j;
        const b = (i + 1) * (radialSegs + 1) + j;
        const c = (i + 1) * (radialSegs + 1) + (j + 1);
        const d = i * (radialSegs + 1) + (j + 1);
        indices.push(a, b, d, b, c, d);
      }
    }

    const dynGeo = trackGeo(new THREE.BufferGeometry());
    const posAttr = new THREE.BufferAttribute(positions, 3);
    posAttr.setUsage(THREE.DynamicDrawUsage);
    const normAttr = new THREE.BufferAttribute(normals, 3);
    normAttr.setUsage(THREE.DynamicDrawUsage);
    dynGeo.setAttribute('position', posAttr);
    dynGeo.setAttribute('normal', normAttr);
    dynGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    dynGeo.setIndex(indices);

    const mesh = addMesh(partId, dynGeo, mat, true);
    mesh.frustumCulled = false;

    const fGeo = radius <= 0.02 ? smallFerruleHexGeo : ferruleHexGeo;
    const startFerrule = placeFittingAlong(
      partId,
      initialStart,
      initialStartDir,
      fGeo,
      crimpedFerruleMat,
    );
    const endFerrule = placeFittingAlong(
      partId,
      initialEnd,
      initialEndDir,
      fGeo,
      crimpedFerruleMat,
    );

    let lastKey = '';
    const tVec = new THREE.Vector3();
    const prevT = new THREE.Vector3();
    const normal = new THREE.Vector3();
    const binormal = new THREE.Vector3();
    const rotAxis = new THREE.Vector3();

    const updateEndpoints = (
      start: PipePoint3,
      end: PipePoint3,
      startDir: PipePoint3,
      endDir: PipePoint3,
    ) => {
      const key = `${start.x.toFixed(4)},${start.y.toFixed(4)},${start.z.toFixed(4)}|${end.x.toFixed(4)},${end.y.toFixed(4)},${end.z.toFixed(4)}|${endDir.x.toFixed(3)},${endDir.y.toFixed(3)}`;
      if (key === lastKey) return;
      lastKey = key;

      const pts = buildFlexibleHosePoints(
        start,
        end,
        startDir,
        endDir,
        sagY,
        bulgeZ,
        samples,
      );

      // Parallel-transport (Bishop) frame along curve prevents twisting
      tVec
        .set(pts[1].x - pts[0].x, pts[1].y - pts[0].y, pts[1].z - pts[0].z)
        .normalize();
      const refUp = Math.abs(tVec.y) > 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
      normal.crossVectors(refUp, tVec).normalize();
      binormal.crossVectors(tVec, normal).normalize();

      for (let i = 0; i <= samples; i++) {
        const p = pts[i];
        const pPrev = pts[Math.max(0, i - 1)];
        const pNext = pts[Math.min(samples, i + 1)];
        prevT.copy(tVec);
        tVec
          .set(pNext.x - pPrev.x, pNext.y - pPrev.y, pNext.z - pPrev.z)
          .normalize();

        if (i > 0) {
          rotAxis.crossVectors(prevT, tVec);
          const sinA = rotAxis.length();
          if (sinA > 1e-5) {
            rotAxis.divideScalar(sinA);
            const angle = Math.atan2(sinA, THREE.MathUtils.clamp(prevT.dot(tVec), -1, 1));
            normal.applyAxisAngle(rotAxis, angle).normalize();
          }
          binormal.crossVectors(tVec, normal).normalize();
        }

        for (let j = 0; j <= radialSegs; j++) {
          const theta = (j / radialSegs) * Math.PI * 2;
          const cos = Math.cos(theta);
          const sin = Math.sin(theta);
          const nx = cos * normal.x + sin * binormal.x;
          const ny = cos * normal.y + sin * binormal.y;
          const nz = cos * normal.z + sin * binormal.z;
          const vIdx = (i * (radialSegs + 1) + j) * 3;
          positions[vIdx] = p.x + radius * nx;
          positions[vIdx + 1] = p.y + radius * ny;
          positions[vIdx + 2] = p.z + radius * nz;
          normals[vIdx] = nx;
          normals[vIdx + 1] = ny;
          normals[vIdx + 2] = nz;
        }
      }

      posAttr.needsUpdate = true;
      normAttr.needsUpdate = true;
      dynGeo.computeBoundingSphere();

      orientMeshAlong(startFerrule, start, startDir);
      orientMeshAlong(endFerrule, end, endDir);
    };

    updateEndpoints(initialStart, initialEnd, initialStartDir, initialEndDir);
    return { updateEndpoints };
  };

  /**
   * Adds a green industrial Stauff multi-pipe clamp block anchoring parallel pipes to the machine frame.
   */
  const addStauffClamp = (
    partId: MachinePartId,
    x: number,
    y: number,
    z: number,
    sizeX: number,
    sizeY: number,
    sizeZ: number,
  ) => {
    const body = addMesh(
      partId,
      trackGeo(new THREE.BoxGeometry(sizeX, sizeY, sizeZ)),
      stauffClampGreenMat,
      false,
    );
    body.position.set(x, y, z);

    const cover = addMesh(partId, clampPlateGeo, stauffPlateMat, false);
    cover.scale.set(sizeX / 0.06, 1, sizeZ / 0.06);
    cover.position.set(x, y + sizeY * 0.5 + 0.009, z);
  };

  // =========================================================================
  // 1. STRICT 90° PARALLEL STEEL CLAMPING PIPES (COMPLETELY OUTSIDE REAR PLATEN & V-TOGGLE)
  //    - frontBusZ = 1.10 sits cleanly OUTSIDE Rear Platen (z = ±0.99) & AD1 ruler (z <= 1.005)
  //      and runs ABOVE base top deck (y = 1.56) while staying INSIDE safety door (z = 1.32)!
  //    - YV4 & YV18 -> Stationary 140T Rear Plunger Cylinder port bosses (-6.26 / -5.32, 2.94, 0.34)
  //    - YV3 & YV10 -> Overhead Rear Platen Bulkhead (-4.95, 3.79, 0.14) -> LIVE Dynamic Flexibles
  //      arched clearly ABOVE toggle arms & INSIDE tie-bars to moving Approach Cylinder ports!
  // =========================================================================
  const frontBusZ = 1.1;
  const deckClearZ = 1.2; // clears topDeck outer edge (1.16) cleanly before climbing above y = 1.56

  // Machined steel port bosses welded onto 140T Rear Plunger Cylinder front wall (+Z)
  const cylPortBossGeo = trackGeo(new THREE.BoxGeometry(0.11, 0.11, 0.12));
  for (const bx of [-6.26, -5.32]) {
    const boss = addMesh('plunger_lock_cylinder', cylPortBossGeo, stauffPlateMat, true);
    boss.position.set(bx, 2.94, 0.31);
  }

  // Line 1 (YV4): Side Manifold -> 140T Plunger Lock Rear Port (-6.26, 2.94, 0.34)
  addRigid90Pipe(
    'hydraulic_manifold',
    [
      { x: -2.62, y: 1.19, z: 1.12 },
      { x: -2.62, y: 1.28, z: 1.12 },
      { x: -2.62, y: 1.28, z: deckClearZ },
      { x: -2.62, y: 1.85, z: deckClearZ },
      { x: -2.62, y: 1.85, z: frontBusZ },
      { x: -6.26, y: 1.85, z: frontBusZ },
      { x: -6.26, y: 2.94, z: frontBusZ },
      { x: -6.26, y: 2.94, z: 0.34 },
    ],
    0.02,
    rigidSteelPipeMat,
    0.055,
  );

  // Line 2 (YV18): Side Manifold -> 140T Plunger Unlock Front Port (-5.32, 2.94, 0.34)
  addRigid90Pipe(
    'hydraulic_manifold',
    [
      { x: -2.44, y: 1.19, z: 1.12 },
      { x: -2.44, y: 1.26, z: 1.12 },
      { x: -2.44, y: 1.26, z: deckClearZ },
      { x: -2.44, y: 1.78, z: deckClearZ },
      { x: -2.44, y: 1.78, z: frontBusZ },
      { x: -5.32, y: 1.78, z: frontBusZ },
      { x: -5.32, y: 2.94, z: frontBusZ },
      { x: -5.32, y: 2.94, z: 0.34 },
    ],
    0.02,
    rigidSteelPipeMat,
    0.055,
  );

  // Line 3 (YV3) & Line 4 (YV10): Climb outside Rear Platen flank (z = 1.10 > 0.99) and turn across top (y = 3.79 > 3.73)
  addRigid90Pipe(
    'hydraulic_manifold',
    [
      { x: -2.14, y: 1.19, z: 1.12 },
      { x: -2.14, y: 1.24, z: 1.12 },
      { x: -2.14, y: 1.24, z: deckClearZ },
      { x: -2.14, y: 1.71, z: deckClearZ },
      { x: -2.14, y: 1.71, z: frontBusZ },
      { x: -5.04, y: 1.71, z: frontBusZ },
      { x: -5.04, y: 3.79, z: frontBusZ },
      { x: -5.04, y: 3.79, z: 0.24 },
    ],
    0.018,
    rigidSteelPipeMat,
    0.05,
  );
  addRigid90Pipe(
    'hydraulic_manifold',
    [
      { x: -1.96, y: 1.19, z: 1.12 },
      { x: -1.96, y: 1.22, z: 1.12 },
      { x: -1.96, y: 1.22, z: deckClearZ },
      { x: -1.96, y: 1.64, z: deckClearZ },
      { x: -1.96, y: 1.64, z: frontBusZ },
      { x: -4.86, y: 1.64, z: frontBusZ },
      { x: -4.86, y: 3.79, z: frontBusZ },
      { x: -4.86, y: 3.79, z: 0.24 },
    ],
    0.018,
    rigidSteelPipeMat,
    0.05,
  );

  // Overhead Bulkhead Block bolted flush atop Rear Platen (y = 3.73..3.84) with vertical brass elbows at z = 0.24
  const clampBulkhead = addMesh(
    'toggle_mechanism',
    trackGeo(new THREE.BoxGeometry(0.36, 0.11, 0.26)),
    stauffPlateMat,
    true,
  );
  clampBulkhead.position.set(-4.95, 3.785, 0.16);

  const bulkheadRiserGeo = trackGeo(new THREE.CylinderGeometry(0.024, 0.024, 0.07, 10));
  for (const rx of [-5.04, -4.86]) {
    const riser = addMesh('toggle_mechanism', bulkheadRiserGeo, brassUnionMat, false);
    riser.position.set(rx, 3.82, 0.24);
  }

  // Green Stauff 4-pipe clamps holding the horizontal bus cleanly on base deck (y = 1.56..1.90, z = 1.10)
  for (const cx of [-2.95, -3.65, -4.45]) {
    addStauffClamp('hydraulic_manifold', cx, 1.74, frontBusZ, 0.08, 0.34, 0.09);
  }
  // Vertical green Stauff twin-pipe clamp anchoring YV3 & YV10 riser lines to Rear Platen outer flank
  addStauffClamp('hydraulic_manifold', -4.95, 2.74, frontBusZ, 0.24, 0.08, 0.09);

  // Station 6 (YV14 Sortie / YV15 Rentrée Éjecteur): exits behind HYD P1 sysGauge (z = 0.92),
  // clears existing front bus & Stauff covers cleanly at y = 1.97 / 2.04 along frontBusZ = 1.10
  // into Fixed Ejector Bed Raccord Block at x = -3.24, y = 2.005, z = 1.04!
  addRigid90Pipe(
    'hydraulic_manifold',
    [
      { x: -1.33, y: 1.19, z: 0.92 },
      { x: -1.33, y: 1.44, z: 0.92 },
      { x: -1.33, y: 1.44, z: 1.21 },
      { x: -1.33, y: 1.97, z: 1.21 },
      { x: -1.33, y: 1.97, z: frontBusZ },
      { x: -3.32, y: 1.97, z: frontBusZ },
      { x: -3.32, y: 1.97, z: 1.04 },
    ],
    0.017,
    rigidSteelPipeMat,
    0.045,
  );
  addRigid90Pipe(
    'hydraulic_manifold',
    [
      { x: -1.17, y: 1.19, z: 0.92 },
      { x: -1.17, y: 1.5, z: 0.92 },
      { x: -1.17, y: 1.5, z: 1.24 },
      { x: -1.17, y: 2.04, z: 1.24 },
      { x: -1.17, y: 2.04, z: frontBusZ },
      { x: -3.16, y: 2.04, z: frontBusZ },
      { x: -3.16, y: 2.04, z: 1.04 },
    ],
    0.017,
    rigidSteelPipeMat,
    0.045,
  );
  addStauffClamp('hydraulic_manifold', -2.15, 2.005, frontBusZ, 0.08, 0.14, 0.09);

  // Stationary Fixed Ejector Bed Stanchion & Brass Raccord Manifold Block bolted to base deck (x = -3.24, z = 1.04)
  const ejectorStanchion = addMesh(
    'ejector_unit',
    trackGeo(new THREE.BoxGeometry(0.11, 0.44, 0.08)),
    stauffPlateMat,
    true,
  );
  ejectorStanchion.position.set(-3.24, 1.76, 1.04);

  const ejectorBedRaccordBlock = addMesh(
    'ejector_unit',
    trackGeo(new THREE.BoxGeometry(0.3, 0.12, 0.095)),
    stauffPlateMat,
    true,
  );
  ejectorBedRaccordBlock.position.set(-3.24, 2.005, 1.04);

  for (const rx of [-3.32, -3.16]) {
    const ejBedUnion = addMesh('ejector_unit', smallUnionGeo, brassUnionMat, false);
    ejBedUnion.position.set(rx, 2.09, 1.04);
  }

  // =========================================================================
  // 2. STRICT 90° PARALLEL MAIN HYDRAULIC BUS (Power Pack Filter & Accumulator <-> Manifold <-> Tank)
  //    + Fixed Bed Bulkhead Manifold for Moving Injection Carriage Flexibles
  // =========================================================================
  addRigid90Pipe(
    'hydraulic_manifold',
    [
      { x: 2.43, y: 1.11, z: 0.6 },
      { x: 2.43, y: 1.24, z: 0.6 },
      { x: 2.43, y: 1.24, z: 0.96 },
      { x: -0.78, y: 1.24, z: 0.96 },
      { x: -0.78, y: 1.02, z: 0.96 },
      { x: -1.03, y: 1.02, z: 0.96 },
    ],
    0.026,
    rigidSteelPipeMat,
    0.065,
  );

  // Rigid 90° High-Pressure Steel Pipe from Rear Horizontal Blue N2 Accumulator Bloc de sécurité (0.36, 0.97, -1.36)
  // cleanly through the chassis rear wall grommet (0.97, 1.24, -1.04) into the main power-pack P bus (z = 0.96)!
  addRigid90Pipe(
    'hydraulic_power_pack',
    [
      { x: 0.36, y: 0.97, z: -1.36 },
      { x: 0.36, y: 1.24, z: -1.36 },
      { x: 0.97, y: 1.24, z: -1.36 },
      { x: 0.97, y: 1.24, z: 0.96 },
    ],
    0.024,
    rigidSteelPipeMat,
    0.055,
  );
  addStauffClamp('hydraulic_power_pack', 0.97, 1.24, -0.25, 0.085, 0.085, 0.085);

  // Accumulator Bloc de sécurité Vanne de purge Tank Drain T (0.48, 0.78, -1.50 -> rear of HydraulicOilTank)
  addRigid90Pipe(
    'hydraulic_power_pack',
    [
      { x: 0.48, y: 0.78, z: -1.5 },
      { x: 0.48, y: 1.08, z: -1.5 },
      { x: 1.18, y: 1.08, z: -1.5 },
      { x: 1.18, y: 1.08, z: -0.72 },
      { x: 2.84, y: 1.08, z: -0.72 },
    ],
    0.017,
    returnSteelPipeMat,
    0.05,
  );

  // Bloc de pompe Limiteur de pression général + Mise à vide Tank Drain T -> joins Return Bus T at z = 1.15
  addRigid90Pipe(
    'hydraulic_power_pack',
    [
      { x: 2.24, y: 0.88, z: 0.6 },
      { x: 2.24, y: 0.88, z: 1.15 },
      { x: 2.24, y: 1.12, z: 1.15 },
    ],
    0.017,
    returnSteelPipeMat,
    0.045,
  );

  // Return Bus T (Manifold T -> Radiator HUILE IN at z = 1.12, y = 1.12 < topDeck 1.38)
  addRigid90Pipe(
    'hydraulic_oil_tank',
    [
      { x: -1.03, y: 0.84, z: 1.06 },
      { x: -0.78, y: 0.84, z: 1.06 },
      { x: -0.78, y: 1.12, z: 1.06 },
      { x: -0.78, y: 1.12, z: 1.15 },
      { x: 4.42, y: 1.12, z: 1.15 },
      { x: 4.42, y: 1.12, z: 1.12 },
    ],
    0.028,
    returnSteelPipeMat,
    0.06,
  );

  // Cooled Return Pipe (Radiator HUILE OUT -> External Return Filter Housing -> Oil Tank)
  addRigid90Pipe(
    'hydraulic_oil_tank',
    [
      { x: 4.78, y: 1.2, z: 1.12 },
      { x: 4.78, y: 1.2, z: 1.15 },
      { x: 5.6, y: 1.2, z: 1.15 },
      { x: 5.6, y: 1.11, z: 1.15 },
    ],
    0.026,
    returnSteelPipeMat,
    0.045,
  );

  addRigid90Pipe(
    'hydraulic_oil_tank',
    [
      { x: 5.6, y: 0.82, z: 1.15 },
      { x: 5.6, y: 0.82, z: 1.03 },
    ],
    0.028,
    returnSteelPipeMat,
    0.03,
  );

  // Counter-Current Radiator Water Piping (`Contre-courant`):
  //   - Cold Water IN (Blue) enters RIGHT bonnet (4.88, 0.80, 1.19) through Électrovanne d'eau -> Nourrice Supply (2.72, -1.16)
  //   - Warm Water OUT (Cyan) exits LEFT bonnet (4.32, 0.88, 1.19) -> Nourrice Return (3.00, -1.16)
  const evWaterBody = addMesh(
    'hydraulic_oil_tank',
    trackGeo(new THREE.BoxGeometry(0.11, 0.12, 0.1)),
    brassUnionMat,
    false,
  );
  evWaterBody.position.set(4.88, 0.58, 1.24);
  const evWaterCoil = addMesh(
    'hydraulic_oil_tank',
    trackGeo(new THREE.BoxGeometry(0.085, 0.085, 0.085)),
    waterManifoldBodyMat,
    false,
  );
  evWaterCoil.position.set(4.88, 0.58, 1.32);

  addRigid90Pipe(
    'hydraulic_oil_tank',
    [
      { x: 4.88, y: 0.8, z: 1.19 },
      { x: 4.88, y: 0.8, z: 1.24 },
      { x: 4.88, y: 0.34, z: 1.24 },
      { x: 2.64, y: 0.34, z: 1.24 },
      { x: 2.64, y: 0.54, z: 1.24 },
      { x: 2.64, y: 0.54, z: -1.16 },
      { x: 2.72, y: 0.54, z: -1.16 },
    ],
    0.02,
    coldWaterSupplyPipeMat,
    0.05,
  );
  addRigid90Pipe(
    'hydraulic_oil_tank',
    [
      { x: 4.32, y: 0.88, z: 1.19 },
      { x: 4.32, y: 0.88, z: 1.28 },
      { x: 4.32, y: 0.24, z: 1.28 },
      { x: 2.74, y: 0.24, z: 1.28 },
      { x: 2.74, y: 0.46, z: 1.28 },
      { x: 2.74, y: 0.46, z: -1.16 },
      { x: 3.0, y: 0.46, z: -1.16 },
    ],
    0.02,
    coldWaterReturnPipeMat,
    0.05,
  );
  addStauffClamp('hydraulic_oil_tank', 3.72, 0.29, 1.26, 0.08, 0.16, 0.09);

  // Brass Drain de carter return bulkhead union atop Hydraulic Oil Tank (world 5.45, 1.38, 0.46)
  // + Fixed Metal Drain Raccord Block (`Bloc porte-raccords fixe drain`) at (5.45, 1.56, 0.58) connected by a rigid 90° pipe!
  const motorDrainTankUnion = addMesh('screw_hyd_motor', smallUnionGeo, brassUnionMat, false);
  motorDrainTankUnion.position.set(5.45, 1.38, 0.46);

  const fixedDrainRaccordBlock = addMesh(
    'screw_hyd_motor',
    trackGeo(new THREE.BoxGeometry(0.11, 0.1, 0.11)),
    stauffPlateMat,
    true,
  );
  fixedDrainRaccordBlock.position.set(5.45, 1.56, 0.58);

  const fixedDrainTopRaccord = addMesh('screw_hyd_motor', smallUnionGeo, brassUnionMat, false);
  fixedDrainTopRaccord.position.set(5.45, 1.63, 0.58);

  addRigid90Pipe(
    'screw_hyd_motor',
    [
      { x: 5.45, y: 1.56, z: 0.53 },
      { x: 5.45, y: 1.56, z: 0.46 },
      { x: 5.45, y: 1.38, z: 0.46 },
    ],
    0.014,
    returnSteelPipeMat,
    0.032,
  );

  // =========================================================================
  // 2B. TWIN CARRIAGE-SHIFT CYLINDERS PIPING (`Vérins d'approche pontet` <-> Distributor YV8/YV9)
  //     Connects Manifold Station 3 (BUSE · YV8/YV9 at x = -1.77 / -1.61) via 90° steel pipes
  //     to the Carriage-Shift Raccord Block (1.18, 1.63, 0.90) and both Front (z=+0.50) & Rear (z=-0.50) cylinders!
  // =========================================================================
  const carriageShiftRaccordBlock = addMesh(
    'injection_carriage',
    trackGeo(new THREE.BoxGeometry(0.34, 0.12, 0.15)),
    stauffPlateMat,
    true,
  );
  carriageShiftRaccordBlock.position.set(1.18, 1.63, 0.9);

  // Line YV8 (Avance groupe injecteur): Manifold (-1.77, 1.19, 1.12) -> Carriage-Shift Raccord Block (1.09, 1.63, 0.90)
  addRigid90Pipe(
    'hydraulic_manifold',
    [
      { x: -1.77, y: 1.19, z: 1.12 },
      { x: -1.77, y: 1.32, z: 1.12 },
      { x: -1.77, y: 1.32, z: 1.19 },
      { x: 1.09, y: 1.32, z: 1.19 },
      { x: 1.09, y: 1.63, z: 1.19 },
      { x: 1.09, y: 1.63, z: 0.96 },
    ],
    0.019,
    rigidSteelPipeMat,
    0.048,
  );

  // Line YV9 (Recul groupe injecteur): Manifold (-1.61, 1.19, 1.12) -> Carriage-Shift Raccord Block (1.27, 1.63, 0.90)
  addRigid90Pipe(
    'hydraulic_manifold',
    [
      { x: -1.61, y: 1.19, z: 1.12 },
      { x: -1.61, y: 1.38, z: 1.12 },
      { x: -1.61, y: 1.38, z: 1.19 },
      { x: 1.27, y: 1.38, z: 1.19 },
      { x: 1.27, y: 1.63, z: 1.19 },
      { x: 1.27, y: 1.63, z: 0.96 },
    ],
    0.019,
    rigidSteelPipeMat,
    0.048,
  );

  // Branch YV8 from Raccord Block (1.09, 1.68, 0.86) -> Front Cylinder front port (0.58, 2.13, +0.50)
  addRigid90Pipe(
    'injection_carriage',
    [
      { x: 1.09, y: 1.68, z: 0.86 },
      { x: 1.09, y: 1.78, z: 0.86 },
      { x: 0.58, y: 1.78, z: 0.86 },
      { x: 0.58, y: 1.78, z: 0.5 },
      { x: 0.58, y: 2.13, z: 0.5 },
    ],
    0.018,
    rigidSteelPipeMat,
    0.042,
  );

  // Cross-over YV8 across bed deck at x = 0.58 (100% clear of barrelSupportSaddle travel!) -> Rear Cylinder front port (0.58, 2.13, -0.50)
  addRigid90Pipe(
    'injection_carriage',
    [
      { x: 0.58, y: 1.78, z: 0.5 },
      { x: 0.58, y: 1.63, z: 0.5 },
      { x: 0.58, y: 1.63, z: -0.5 },
      { x: 0.58, y: 2.13, z: -0.5 },
    ],
    0.017,
    rigidSteelPipeMat,
    0.042,
  );

  // Branch YV9 from Raccord Block (1.27, 1.68, 0.86) -> Front Cylinder rear port (1.76, 2.13, +0.50)
  addRigid90Pipe(
    'injection_carriage',
    [
      { x: 1.27, y: 1.68, z: 0.86 },
      { x: 1.27, y: 1.78, z: 0.86 },
      { x: 1.76, y: 1.78, z: 0.86 },
      { x: 1.76, y: 1.78, z: 0.5 },
      { x: 1.76, y: 2.13, z: 0.5 },
    ],
    0.018,
    rigidSteelPipeMat,
    0.042,
  );

  // Cross-over YV9 across bed deck at x = 1.92 (100% clear of barrelSupportSaddle!) -> Rear Cylinder rear port (1.76, 2.13, -0.50)
  addRigid90Pipe(
    'injection_carriage',
    [
      { x: 1.76, y: 1.78, z: 0.5 },
      { x: 1.92, y: 1.78, z: 0.5 },
      { x: 1.92, y: 1.63, z: 0.5 },
      { x: 1.92, y: 1.63, z: -0.5 },
      { x: 1.76, y: 1.63, z: -0.5 },
      { x: 1.76, y: 2.13, z: -0.5 },
    ],
    0.017,
    rigidSteelPipeMat,
    0.042,
  );
  addStauffClamp('injection_carriage', 0.58, 1.63, 0.0, 0.07, 0.07, 0.14);
  addStauffClamp('injection_carriage', 1.92, 1.63, 0.0, 0.07, 0.07, 0.14);

  // Injection Valves Feed Bus: runs parallel at z = 1.15, y = 1.24 (clears oilTank 1.03 & framePillar 1.12),
  // steps out to z = 1.22 (outside topDeck 1.16) to climb cleanly atop topDeck (y = 1.63) into bulkheadBlock!
  addRigid90Pipe(
    'injection_valves',
    [
      { x: -1.42, y: 1.19, z: 1.12 },
      { x: -1.42, y: 1.24, z: 1.12 },
      { x: -1.42, y: 1.24, z: 1.15 },
      { x: 3.62, y: 1.24, z: 1.15 },
      { x: 3.62, y: 1.24, z: 1.22 },
      { x: 3.62, y: 1.63, z: 1.22 },
      { x: 3.62, y: 1.63, z: 1.0 },
    ],
    0.024,
    rigidSteelPipeMat,
    0.055,
  );

  // Stauff clamps anchored cleanly to both parallel front buses (z = 1.15/1.19) and power-pack bus (z = 0.96)
  for (const cx of [-0.95, -0.15, 0.65, 1.45, 2.48]) {
    addStauffClamp('hydraulic_manifold', cx, 1.24, 1.17, 0.08, 0.28, 0.095);
  }
  addStauffClamp('hydraulic_manifold', 0.45, 1.24, 0.96, 0.08, 0.1, 0.085);

  // Fixed Bed Raccord Bulkhead Block (`Bloc porte-raccords fixe sur bâti`) bolted flush atop topDeck (y = 1.56..1.70, z = 1.00)
  const bulkheadBlock = addMesh(
    'injection_valves',
    trackGeo(new THREE.BoxGeometry(0.46, 0.14, 0.18)),
    stauffPlateMat,
    true,
  );
  bulkheadBlock.position.set(3.68, 1.63, 1.0);
  for (const rx of [3.54, 3.68, 3.82]) {
    const rFit = addMesh('injection_valves', unionHexGeo, brassUnionMat, false);
    rFit.position.set(rx, 1.71, 1.0);
  }

  // =========================================================================
  // 3. STATIONARY SUCTION STUB & ANTI-VIBRATION FLEXIBLES (Tank <-> Ball Valve <-> Vane Pump <-> Filter)
  // =========================================================================
  addRigid90Pipe(
    'hydraulic_power_pack',
    [
      { x: 2.84, y: 0.86, z: 0.14 },
      { x: 2.79, y: 0.86, z: 0.14 },
    ],
    0.036,
    rigidSteelPipeMat,
    0.02,
    false,
  );

  // Suction flexible: SFERALOCK valve outlet (2.61, 0.86, 0.14) -> PV2R1 Top-Rear LARGE SAE Suction pad (2.39, 1.045, 0.12)
  addStaticBraidedFlexible(
    'hydraulic_power_pack',
    { x: 2.61, y: 0.86, z: 0.14 },
    { x: 2.39, y: 1.045, z: 0.12 },
    { x: -0.7, y: 0.7, z: 0 },
    { x: 0, y: -1, z: 0 },
    0.036,
    braidedHydHoseMat,
    0.1,
    0.09,
  );

  // Discharge flexible: PV2R1 Top-Front SMALL SAE Discharge pad (2.25, 1.045, 0.12) -> Bloc de pompe inlet (2.43, 0.94, 0.52)
  addStaticBraidedFlexible(
    'hydraulic_power_pack',
    { x: 2.25, y: 1.045, z: 0.12 },
    { x: 2.43, y: 0.94, z: 0.52 },
    { x: 0, y: 0.85, z: 0.5 },
    { x: 0, y: 0.15, z: -1 },
    0.028,
    braidedHydHoseMat,
    0.11,
    0.09,
  );

  // =========================================================================
  // 4. ORGANIZED 90° PARALLEL COPPER THERMAL-OIL PIPES (Boiler -> Rear Bulkhead)
  // =========================================================================
  addRigid90Pipe(
    'oil_thermoregulator',
    [
      { x: 7.39, y: 1.44, z: -0.77 },
      { x: 7.39, y: 1.76, z: -0.77 },
      { x: 7.39, y: 1.76, z: -1.1 },
      { x: 3.68, y: 1.76, z: -1.1 },
      { x: 3.68, y: 2.12, z: -1.1 },
    ],
    0.026,
    copperThermalMat,
    0.065,
  );

  addRigid90Pipe(
    'oil_thermoregulator',
    [
      { x: 7.55, y: 1.44, z: -0.77 },
      { x: 7.55, y: 1.66, z: -0.77 },
      { x: 7.55, y: 1.66, z: -1.22 },
      { x: 3.54, y: 1.66, z: -1.22 },
      { x: 3.54, y: 2.12, z: -1.22 },
    ],
    0.026,
    copperReturnMat,
    0.065,
  );

  for (const cx of [4.45, 5.75, 6.85]) {
    addStauffClamp('oil_thermoregulator', cx, 1.71, -1.16, 0.08, 0.18, 0.22);
  }

  // =========================================================================
  // 5. STRICT 90° BENT Ø6mm COPPER CENTRALIZED LUBRICATION PIPE
  // =========================================================================
  addRigid90Pipe(
    'lubrication_unit',
    [
      { x: -3.094, y: 1.08, z: 0.635 },
      { x: -3.094, y: 1.52, z: 0.635 },
      { x: -2.95, y: 1.52, z: 0.635 },
      { x: -2.95, y: 1.52, z: -0.02 },
    ],
    0.014,
    lubeCopperMat,
    0.04,
  );
  addStauffClamp('lubrication_unit', -2.95, 1.52, 0.36, 0.055, 0.055, 0.055);

  // =========================================================================
  // 6. DYNAMIC LIVE-FLEXING BRAIDED HYDRAULIC & THERMAL HOSES
  //    Every single flexible attached to a moving or pivoting component tracks
  //    its true world port coordinates and orientation every animation frame!
  // =========================================================================
  const initPivot = { x: C.rearLugBaseX + C.approachPivotOffsetX, y: C.lugY + C.approachPivotOffsetY };
  const initAngle = -0.35;

  // D1 & D2: Overhead Rear Platen Bulkhead (z = 0.24, y = 3.85) -> Moving & Pivoting V-Toggle Approach Cylinder (YV3/YV10)
  // Negative sagY (-0.09) + outward bulgeZ cleanly routes hoses through front open channel (z ∈ [0.24, 0.46]),
  // 100% clear of V-arms, trunnion cheeks, RearPlaten, and front tie-bars (z = 0.68)!
  const toggleYv3Anchor = { x: -5.04, y: 3.85, z: 0.24 };
  const toggleYv10Anchor = { x: -4.86, y: 3.85, z: 0.24 };
  const toggleBulkheadOutDir = { x: 0.6, y: 0.65, z: 0.46 };

  const toggleFlexYv3 = addDynamicBraidedFlexible(
    'toggle_mechanism',
    0.018,
    braidedHydHoseMat,
    -0.09,
    0.22,
    toggleYv3Anchor,
    transformLocalPointXY(initPivot.x, initPivot.y, initAngle, 0.14, 0.135, 0.135),
    toggleBulkheadOutDir,
    transformLocalDirXY(initAngle, 0, 0.78, 0.62),
  );
  const toggleFlexYv10 = addDynamicBraidedFlexible(
    'toggle_mechanism',
    0.018,
    braidedHydHoseMat,
    -0.09,
    0.3,
    toggleYv10Anchor,
    transformLocalPointXY(
      initPivot.x,
      initPivot.y,
      initAngle,
      C.approachBarrelLen - 0.12,
      0.135,
      0.135,
    ),
    toggleBulkheadOutDir,
    transformLocalDirXY(initAngle, 0, 0.78, 0.62),
  );

  // D2b & D2c: Fixed Ejector Bed Raccord Block (-3.32 / -3.16, 2.10, 1.04)
  //            -> Twin 90° Brass Elbows atop Moving Platen Hydraulic Ejector Cylinder (YV14 Sortie / YV15 Rentrée)
  const ejectorFlexYv14 = addDynamicBraidedFlexible(
    'ejector_unit',
    0.017,
    braidedHydHoseMat,
    -0.08,
    0.16,
    { x: -3.32, y: 2.1, z: 1.04 },
    { x: D.movingPlatenOpenX - 0.88, y: D.axisY + 0.195, z: 0.055 },
    { x: 0.18, y: 0.98, z: -0.06 },
    { x: 0, y: 0.16, z: 0.98 },
  );
  const ejectorFlexYv15 = addDynamicBraidedFlexible(
    'ejector_unit',
    0.017,
    braidedHydHoseMat,
    -0.06,
    0.12,
    { x: -3.16, y: 2.1, z: 1.04 },
    { x: D.movingPlatenOpenX - 0.6, y: D.axisY + 0.195, z: 0.055 },
    { x: 0.18, y: 0.98, z: -0.06 },
    { x: 0, y: 0.16, z: 0.98 },
  );

  // D3–D5: Fixed Bed Raccord Block atop topDeck (3.54..3.82, 1.71, 1.00)
  //        -> Lower Carriage Raccord Block bottom brass raccords (4.38..4.78 + carriageShiftX, 1.81, 0.86)
  //        -> Rigid vertical steel risers into Injection Valve Block!
  //        Parallel tidy bundle with smooth upward-forward exit and natural gravity drape.
  const carriageValveHoseSpecs = [
    { start: { x: 3.54, y: 1.71, z: 1.0 }, endBase: { x: 4.38, y: 1.81, z: 0.86 }, sag: 0.14, bulgeZ: 0.08 },
    { start: { x: 3.68, y: 1.71, z: 1.0 }, endBase: { x: 4.58, y: 1.81, z: 0.86 }, sag: 0.12, bulgeZ: 0.05 },
    { start: { x: 3.82, y: 1.71, z: 1.0 }, endBase: { x: 4.78, y: 1.81, z: 0.86 }, sag: 0.1, bulgeZ: 0.02 },
  ];
  const carriageValveHoses = carriageValveHoseSpecs.map((spec) => ({
    spec,
    inst: addDynamicBraidedFlexible(
      'injection_valves',
      0.023,
      braidedHydHoseMat,
      spec.sag,
      spec.bulgeZ,
      spec.start,
      spec.endBase,
      { x: 0.62, y: 0.72, z: 0.12 },
      { x: -0.35, y: -0.92, z: 0.08 },
    ),
  }));

  // D6, D7 & D7b: Upper Rear-Portal Fixed Raccord Block downward brass raccords (5.40 / 5.48 + carriageShiftX, 2.94, 0.81 / 0.88)
  //               -> Moving Sled Upper Raccord Block downward brass raccords (5.10 / 5.18 + carriageShiftX + screwShiftX, 3.06, 0.81 / 0.88)
  //               Both ends face straight DOWN (-Y) so hoses form parallel, kink-free natural-gravity U-catenary loops!
  //               Drain line connects Fixed Tank Drain Block (5.45, 1.63, 0.58) -> Lower Moving Sled Drain Block (5.10 + shift, 2.25, 0.60).
  const motorHoseA = addDynamicBraidedFlexible(
    'screw_hyd_motor',
    0.023,
    braidedHydHoseMat,
    0.13,
    0.0,
    { x: 5.4, y: 2.94, z: 0.81 },
    { x: 5.1, y: D.axisY + 0.32, z: 0.81 },
    { x: 0, y: -1, z: 0 },
    { x: 0, y: -1, z: 0 },
  );
  const motorHoseB = addDynamicBraidedFlexible(
    'screw_hyd_motor',
    0.023,
    braidedHydHoseMat,
    0.17,
    0.0,
    { x: 5.48, y: 2.94, z: 0.88 },
    { x: 5.18, y: D.axisY + 0.32, z: 0.88 },
    { x: 0, y: -1, z: 0 },
    { x: 0, y: -1, z: 0 },
  );
  const motorHoseDrain = addDynamicBraidedFlexible(
    'screw_hyd_motor',
    0.014,
    thermalFlexHoseMat,
    0.13,
    0.03,
    { x: 5.45, y: 1.63, z: 0.58 },
    { x: 5.1, y: D.axisY - 0.49, z: 0.6 },
    { x: -0.22, y: 0.96, z: 0.05 },
    { x: 0.16, y: -0.98, z: 0.05 },
  );

  // D8 & D9: Fixed Rear Copper Bulkhead -> Moving Hot-Oil Barrel Headers (tracks carriageShiftX, ends at x=2.55 clear of Zone Froide!)
  const thermalFlexSupply = addDynamicBraidedFlexible(
    'oil_thermoregulator',
    0.027,
    thermalFlexHoseMat,
    0.16,
    -0.14,
    { x: 3.68, y: 2.12, z: -1.1 },
    { x: 2.55, y: D.axisY + 0.34, z: -0.18 },
    { x: 0, y: 1, z: 0 },
    { x: 0.45, y: 0, z: -0.85 },
  );
  const thermalFlexReturn = addDynamicBraidedFlexible(
    'oil_thermoregulator',
    0.027,
    thermalFlexHoseMat,
    0.18,
    -0.18,
    { x: 3.54, y: 2.12, z: -1.22 },
    { x: 2.55, y: D.axisY + 0.22, z: -0.28 },
    { x: 0, y: 1, z: 0 },
    { x: 0.45, y: 0, z: -0.85 },
  );

  // ═══════════════════════════════════════════════════════════════════════════
  // E. ORGANIZED 90° COLD-WATER COOLING CIRCUIT (`Nourrice Eau Froide` + Flexibles)
  // ═══════════════════════════════════════════════════════════════════════════
  // Stationary Rear Cold-Water Distribution Manifold (`Nourrice Eau Froide`) bolted to rear frame at x = 2.86, y = 1.62, z = -1.16
  const waterManifoldBase = addMesh(
    'barrel_hopper',
    trackGeo(new THREE.BoxGeometry(0.56, 0.2, 0.18)),
    waterManifoldBodyMat,
    true,
  );
  waterManifoldBase.position.set(2.86, 1.62, -1.16);

  // Twin vertical flowmeter sight glasses + quarter-turn ball valves (Blue Aller / Cyan Retour)
  const flowTubeGeo = trackGeo(new THREE.CylinderGeometry(0.024, 0.024, 0.14, 12));
  const valveLeverGeo = trackGeo(new THREE.BoxGeometry(0.085, 0.018, 0.022));
  for (const [vx, mat] of [
    [2.72, coldWaterSupplyPipeMat],
    [3.0, coldWaterReturnPipeMat],
  ] as const) {
    const flowTube = addMesh('barrel_hopper', flowTubeGeo, waterSightGlassMat, false);
    flowTube.position.set(vx, 1.79, -1.16);

    const valveCap = addMesh('barrel_hopper', unionHexGeo, brassUnionMat, false);
    valveCap.position.set(vx, 1.88, -1.16);

    const lever = addMesh('barrel_hopper', valveLeverGeo, mat, false);
    lever.position.set(vx + 0.03, 1.68, -1.06);
  }

  // Strict 90° Cold-Water Rigid Supply (`Aller Eau Froide`) & Warm Return (`Retour Eau`) along rear frame base
  addRigid90Pipe(
    'barrel_hopper',
    [
      { x: 2.72, y: 1.52, z: -1.16 },
      { x: 2.72, y: 0.42, z: -1.16 },
      { x: -1.85, y: 0.42, z: -1.16 },
      { x: -1.85, y: 0.88, z: -1.16 },
      { x: -1.85, y: 0.88, z: -0.92 },
    ],
    0.021,
    coldWaterSupplyPipeMat,
    0.07,
    true,
  );
  addRigid90Pipe(
    'barrel_hopper',
    [
      { x: 3.0, y: 1.52, z: -1.16 },
      { x: 3.0, y: 0.3, z: -1.16 },
      { x: -1.7, y: 0.3, z: -1.16 },
      { x: -1.7, y: 0.78, z: -1.16 },
      { x: -1.7, y: 0.78, z: -0.92 },
    ],
    0.021,
    coldWaterReturnPipeMat,
    0.07,
    true,
  );

  // Twin-pipe green Stauff clamps anchoring the cold-water cooling bus to the rear frame
  addStauffClamp('barrel_hopper', 2.86, 0.96, -1.16, 0.36, 0.07, 0.08);
  addStauffClamp('barrel_hopper', 1.1, 0.36, -1.16, 0.08, 0.2, 0.08);
  addStauffClamp('barrel_hopper', -0.65, 0.36, -1.16, 0.08, 0.2, 0.08);

  // Twin 90° Cold-Water Cooling Branches -> Standalone Oil Thermoregulator Serpentin (`x=7.24/7.38, z=-0.96`) + inline Électrovanne d'eau
  addRigid90Pipe(
    'oil_thermoregulator',
    [
      { x: 2.72, y: 0.42, z: -1.16 },
      { x: 2.72, y: 0.42, z: -1.38 },
      { x: 7.24, y: 0.42, z: -1.38 },
      { x: 7.24, y: 0.42, z: -0.96 },
    ],
    0.018,
    coldWaterSupplyPipeMat,
    0.06,
    true,
  );
  addRigid90Pipe(
    'oil_thermoregulator',
    [
      { x: 3.0, y: 0.3, z: -1.16 },
      { x: 3.0, y: 0.3, z: -1.46 },
      { x: 7.38, y: 0.3, z: -1.46 },
      { x: 7.38, y: 0.3, z: -0.96 },
    ],
    0.018,
    coldWaterReturnPipeMat,
    0.06,
    true,
  );
  const thermoWaterSolenoid = addMesh(
    'oil_thermoregulator',
    trackGeo(new THREE.BoxGeometry(0.11, 0.14, 0.11)),
    waterManifoldBodyMat,
    false,
  );
  thermoWaterSolenoid.position.set(7.24, 0.46, -1.18);

  // D10 & D11: Twin Live-Flexing Blue Braided Cold-Water Hoses (`Flexibles Eau Froide`)
  //            Stationary Nourrice (2.72 / 3.00, 1.91, -1.16) -> Moving Zone Froide Brass Ports (x = 2.74 / 2.98, z = -0.26)
  const coldWaterFlexIn = addDynamicBraidedFlexible(
    'barrel_hopper',
    0.022,
    coldWaterFlexMat,
    0.15,
    -0.14,
    { x: 2.72, y: 1.91, z: -1.16 },
    { x: D.hopperCenterX - 0.12, y: D.axisY + 0.14, z: -0.26 },
    { x: 0, y: 1, z: 0 },
    { x: 0, y: 0.15, z: -0.98 },
  );
  const coldWaterFlexOut = addDynamicBraidedFlexible(
    'barrel_hopper',
    0.022,
    coldWaterFlexMat,
    0.18,
    -0.18,
    { x: 3.0, y: 1.91, z: -1.16 },
    { x: D.hopperCenterX + 0.12, y: D.axisY + 0.14, z: -0.26 },
    { x: 0, y: 1, z: 0 },
    { x: 0, y: 0.15, z: -0.98 },
  );

  const update = (kinematics: MachinePipingKinematics) => {
    const {
      carriageShiftX,
      screwShiftX,
      movingPlatenX,
      approachCylPivot,
      approachCylAngle,
    } = kinematics;

    // 1. Update pivoting + translating V-Toggle Approach Cylinder braided hoses (YV3 / YV10)
    const portDir = transformLocalDirXY(approachCylAngle, 0, 0.78, 0.62);
    toggleFlexYv3.updateEndpoints(
      toggleYv3Anchor,
      transformLocalPointXY(
        approachCylPivot.x,
        approachCylPivot.y,
        approachCylAngle,
        0.14,
        0.135,
        0.135,
      ),
      toggleBulkheadOutDir,
      portDir,
    );
    toggleFlexYv10.updateEndpoints(
      toggleYv10Anchor,
      transformLocalPointXY(
        approachCylPivot.x,
        approachCylPivot.y,
        approachCylAngle,
        C.approachBarrelLen - 0.12,
        0.135,
        0.135,
      ),
      toggleBulkheadOutDir,
      portDir,
    );

    // 1B. Update live Hydraulic Ejector Cylinder braided hoses (YV14 Sortie / YV15 Rentrée)
    ejectorFlexYv14.updateEndpoints(
      { x: -3.32, y: 2.1, z: 1.04 },
      { x: movingPlatenX - 0.88, y: D.axisY + 0.195, z: 0.055 },
      { x: 0.18, y: 0.98, z: -0.06 },
      { x: 0, y: 0.16, z: 0.98 },
    );
    ejectorFlexYv15.updateEndpoints(
      { x: -3.16, y: 2.1, z: 1.04 },
      { x: movingPlatenX - 0.6, y: D.axisY + 0.195, z: 0.055 },
      { x: 0.18, y: 0.98, z: -0.06 },
      { x: 0, y: 0.16, z: 0.98 },
    );

    // 2. Update fixed Bed Bulkhead -> Moving Injection Valve Block flexibles
    for (const { spec, inst } of carriageValveHoses) {
      inst.updateEndpoints(
        spec.start,
        {
          x: spec.endBase.x + carriageShiftX,
          y: spec.endBase.y,
          z: spec.endBase.z,
        },
        { x: 0.62, y: 0.72, z: 0.12 },
        { x: -0.35, y: -0.92, z: 0.08 },
      );
    }

    // 3. Update Upper Fixed Portal Raccord Block -> Moving Sled Upper Raccord Block parallel gravity U-loop flexibles!
    const sledShiftX = carriageShiftX + screwShiftX;
    motorHoseA.updateEndpoints(
      { x: 5.4 + carriageShiftX, y: 2.94, z: 0.81 },
      { x: 5.1 + sledShiftX, y: D.axisY + 0.32, z: 0.81 },
      { x: 0, y: -1, z: 0 },
      { x: 0, y: -1, z: 0 },
    );
    motorHoseB.updateEndpoints(
      { x: 5.48 + carriageShiftX, y: 2.94, z: 0.88 },
      { x: 5.18 + sledShiftX, y: D.axisY + 0.32, z: 0.88 },
      { x: 0, y: -1, z: 0 },
      { x: 0, y: -1, z: 0 },
    );
    motorHoseDrain.updateEndpoints(
      { x: 5.45, y: 1.63, z: 0.58 },
      { x: 5.1 + sledShiftX, y: D.axisY - 0.49, z: 0.6 },
      { x: -0.22, y: 0.96, z: 0.05 },
      { x: 0.16, y: -0.98, z: 0.05 },
    );

    // 4. Update Fixed Rear Copper Bulkhead -> Moving Hot-Oil Barrel Header flexibles (ends cleanly at x=2.55 + carriageShiftX!)
    thermalFlexSupply.updateEndpoints(
      { x: 3.68, y: 2.12, z: -1.1 },
      { x: 2.55 + carriageShiftX, y: D.axisY + 0.34, z: -0.18 },
      { x: 0, y: 1, z: 0 },
      { x: 0.45, y: 0, z: -0.85 },
    );
    thermalFlexReturn.updateEndpoints(
      { x: 3.54, y: 2.12, z: -1.22 },
      { x: 2.55 + carriageShiftX, y: D.axisY + 0.22, z: -0.28 },
      { x: 0, y: 1, z: 0 },
      { x: 0.45, y: 0, z: -0.85 },
    );

    // 5. Update Stationary Cold-Water Nourrice -> Moving Zone Froide Brass Ports (x=2.74/2.98 + carriageShiftX)
    coldWaterFlexIn.updateEndpoints(
      { x: 2.72, y: 1.91, z: -1.16 },
      { x: D.hopperCenterX - 0.12 + carriageShiftX, y: D.axisY + 0.14, z: -0.26 },
      { x: 0, y: 1, z: 0 },
      { x: 0, y: 0.15, z: -0.98 },
    );
    coldWaterFlexOut.updateEndpoints(
      { x: 3.0, y: 1.91, z: -1.16 },
      { x: D.hopperCenterX + 0.12 + carriageShiftX, y: D.axisY + 0.14, z: -0.26 },
      { x: 0, y: 1, z: 0 },
      { x: 0, y: 0.15, z: -0.98 },
    );
  };

  const dispose = () => {
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
    for (const t of textures) t.dispose();
    geometries.clear();
    materials.clear();
    textures.clear();
  };

  return {
    rootGroup,
    interactables,
    partMaterials,
    update,
    dispose,
  };
}
