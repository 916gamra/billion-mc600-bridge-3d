import * as THREE from 'three';
import type { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export type WorkspaceBoundsId =
  | 'ARMOIRE'
  | 'MACHINE'
  | 'LUBE_PUMP'
  | 'RADIAL_MOTOR'
  | 'BAKELITE_SCREW'
  | 'HYDRAULIC_CENTRAL'
  | 'DISTRIBUTOR'
  | 'OIL_THERMOREGULATOR';

export interface Vec3Tuple {
  readonly 0: number;
  readonly 1: number;
  readonly 2: number;
}

export interface BoxBounds {
  readonly min: readonly [number, number, number];
  readonly max: readonly [number, number, number];
}

export interface OrbitErgonomicsConfig {
  readonly rotateSpeed: number;
  readonly panSpeed: number;
  readonly zoomSpeed: number;
  readonly dampingFactor: number;
  readonly minDistance: number;
  readonly maxDistance: number;
  readonly minPolarAngle: number;
  readonly maxPolarAngle: number;
  readonly minAzimuthAngle?: number;
  readonly maxAzimuthAngle?: number;
}

export interface WorldBoundsConfig {
  readonly id: WorkspaceBoundsId;
  readonly center: readonly [number, number, number];
  readonly floorY: number;
  readonly stageWidth: number;
  readonly stageDepth: number;
  readonly roomWidth: number;
  readonly roomDepth: number;
  readonly roomHeight: number;
  readonly targetBounds: BoxBounds;
  readonly cameraBounds: BoxBounds;
  readonly orbit: OrbitErgonomicsConfig;
  readonly fogNear: number;
  readonly fogFar: number;
}

/**
 * Calibrated CAD-precision world boundaries & OrbitControls ergonomics for all 7
 * BILLION H 485/140 3D workspaces. Guarantees:
 * - Heavy, deliberate, non-twitchy rotation/pan/zoom sensitivity
 * - Strict pan target clamping so the user can never drift away from the assembly
 * - Strict camera interior envelope so the user never clips beneath the floor or outside bay walls
 * - Visible architectural testing-bay boundaries surrounding every assembly
 */
export const WORLD_BOUNDS_CONFIGS: Record<WorkspaceBoundsId, WorldBoundsConfig> = {
  ARMOIRE: {
    id: 'ARMOIRE',
    center: [1.95, -7.2, 0.2],
    floorY: -7.2,
    stageWidth: 22.0,
    stageDepth: 10.0,
    roomWidth: 46.0,
    roomDepth: 48.0,
    roomHeight: 26.0,
    targetBounds: {
      min: [-6.5, -5.2, -1.2],
      max: [9.8, 3.8, 1.8],
    },
    cameraBounds: {
      min: [-19.5, -6.1, 1.2],
      max: [23.2, 16.5, 23.2],
    },
    orbit: {
      rotateSpeed: 0.34,
      panSpeed: 0.44,
      zoomSpeed: 0.56,
      dampingFactor: 0.095,
      minDistance: 3.5,
      maxDistance: 23.5,
      minPolarAngle: 0.3,
      maxPolarAngle: Math.PI * 0.72,
      minAzimuthAngle: -Math.PI * 0.42,
      maxAzimuthAngle: Math.PI * 0.42,
    },
    fogNear: 24,
    fogFar: 56,
  },
  MACHINE: {
    id: 'MACHINE',
    center: [0.6, 0.0, 0.0],
    floorY: 0.0,
    stageWidth: 18.8,
    stageDepth: 9.2,
    roomWidth: 46.0,
    roomDepth: 44.0,
    roomHeight: 19.5,
    targetBounds: {
      min: [-6.4, 0.45, -2.8],
      max: [7.8, 4.5, 2.8],
    },
    cameraBounds: {
      min: [-20.5, 0.45, -20.2],
      max: [21.5, 17.5, 20.5],
    },
    orbit: {
      rotateSpeed: 0.36,
      panSpeed: 0.46,
      zoomSpeed: 0.58,
      dampingFactor: 0.095,
      minDistance: 3.8,
      maxDistance: 21.5,
      minPolarAngle: 0.16,
      maxPolarAngle: Math.PI * 0.485,
    },
    fogNear: 22,
    fogFar: 54,
  },
  LUBE_PUMP: {
    id: 'LUBE_PUMP',
    center: [0.0, -0.042, 0.0],
    floorY: -0.042,
    stageWidth: 2.5,
    stageDepth: 2.5,
    roomWidth: 9.4,
    roomDepth: 9.4,
    roomHeight: 4.8,
    targetBounds: {
      min: [-0.75, 0.08, -0.75],
      max: [0.75, 1.05, 0.75],
    },
    cameraBounds: {
      min: [-4.2, 0.06, -4.2],
      max: [4.2, 4.2, 4.2],
    },
    orbit: {
      rotateSpeed: 0.36,
      panSpeed: 0.42,
      zoomSpeed: 0.56,
      dampingFactor: 0.095,
      minDistance: 0.48,
      maxDistance: 3.1,
      minPolarAngle: 0.14,
      maxPolarAngle: Math.PI * 0.485,
    },
    fogNear: 4.8,
    fogFar: 12.2,
  },
  RADIAL_MOTOR: {
    id: 'RADIAL_MOTOR',
    center: [0.0, -0.042, 0.0],
    floorY: -0.042,
    stageWidth: 2.9,
    stageDepth: 2.9,
    roomWidth: 10.8,
    roomDepth: 10.8,
    roomHeight: 5.4,
    targetBounds: {
      min: [-0.9, 0.12, -0.9],
      max: [0.9, 1.15, 0.9],
    },
    cameraBounds: {
      min: [-4.9, 0.06, -4.9],
      max: [4.9, 4.8, 4.9],
    },
    orbit: {
      rotateSpeed: 0.36,
      panSpeed: 0.42,
      zoomSpeed: 0.56,
      dampingFactor: 0.095,
      minDistance: 0.56,
      maxDistance: 3.6,
      minPolarAngle: 0.14,
      maxPolarAngle: Math.PI * 0.485,
    },
    fogNear: 5.5,
    fogFar: 13.8,
  },
  BAKELITE_SCREW: {
    id: 'BAKELITE_SCREW',
    center: [0.48, -0.062, -0.06],
    floorY: -0.062,
    stageWidth: 9.2,
    stageDepth: 3.8,
    roomWidth: 23.6,
    roomDepth: 21.6,
    roomHeight: 10.2,
    targetBounds: {
      min: [-3.4, 0.14, -1.6],
      max: [4.4, 2.2, 1.6],
    },
    cameraBounds: {
      min: [-10.5, 0.12, -10.1],
      max: [11.5, 9.0, 10.1],
    },
    orbit: {
      rotateSpeed: 0.36,
      panSpeed: 0.45,
      zoomSpeed: 0.56,
      dampingFactor: 0.095,
      minDistance: 0.72,
      maxDistance: 9.4,
      minPolarAngle: 0.14,
      maxPolarAngle: Math.PI * 0.485,
    },
    fogNear: 11.5,
    fogFar: 27.5,
  },
  HYDRAULIC_CENTRAL: {
    id: 'HYDRAULIC_CENTRAL',
    center: [0.15, -0.062, -0.18],
    floorY: -0.062,
    stageWidth: 7.4,
    stageDepth: 4.5,
    roomWidth: 19.6,
    roomDepth: 18.6,
    roomHeight: 8.8,
    targetBounds: {
      min: [-2.8, 0.14, -1.9],
      max: [3.2, 2.1, 1.7],
    },
    cameraBounds: {
      min: [-8.8, 0.12, -8.8],
      max: [9.2, 7.8, 8.4],
    },
    orbit: {
      rotateSpeed: 0.36,
      panSpeed: 0.45,
      zoomSpeed: 0.56,
      dampingFactor: 0.095,
      minDistance: 0.8,
      maxDistance: 7.6,
      minPolarAngle: 0.14,
      maxPolarAngle: Math.PI * 0.485,
    },
    fogNear: 9.5,
    fogFar: 23.5,
  },
  DISTRIBUTOR: {
    id: 'DISTRIBUTOR',
    center: [0.0, -0.125, 0.0],
    floorY: -0.125,
    stageWidth: 5.4,
    stageDepth: 3.6,
    roomWidth: 15.6,
    roomDepth: 15.6,
    roomHeight: 7.2,
    targetBounds: {
      min: [-2.2, 0.1, -1.6],
      max: [2.4, 1.7, 1.6],
    },
    cameraBounds: {
      min: [-7.1, 0.08, -7.1],
      max: [7.1, 6.4, 7.1],
    },
    orbit: {
      rotateSpeed: 0.36,
      panSpeed: 0.44,
      zoomSpeed: 0.56,
      dampingFactor: 0.095,
      minDistance: 0.8,
      maxDistance: 6.4,
      minPolarAngle: 0.14,
      maxPolarAngle: Math.PI * 0.485,
    },
    fogNear: 7.5,
    fogFar: 19.5,
  },
  OIL_THERMOREGULATOR: {
    id: 'OIL_THERMOREGULATOR',
    center: [0.35, 0.0, -0.1],
    floorY: 0.0,
    stageWidth: 4.4,
    stageDepth: 2.8,
    roomWidth: 13.5,
    roomDepth: 12.5,
    roomHeight: 6.4,
    targetBounds: {
      min: [-1.4, 0.15, -1.2],
      max: [2.1, 1.5, 1.0],
    },
    cameraBounds: {
      min: [-6.1, 0.12, -5.6],
      max: [6.4, 5.8, 5.6],
    },
    orbit: {
      rotateSpeed: 0.36,
      panSpeed: 0.44,
      zoomSpeed: 0.56,
      dampingFactor: 0.095,
      minDistance: 0.72,
      maxDistance: 5.8,
      minPolarAngle: 0.14,
      maxPolarAngle: Math.PI * 0.485,
    },
    fogNear: 6.8,
    fogFar: 17.5,
  },
};

export interface MutableVec3 {
  x: number;
  y: number;
  z: number;
}

function clampScalar(v: number, min: number, max: number): number {
  if (v < min) return min;
  if (v > max) return max;
  return v;
}

/**
 * Pure, zero-allocation world-boundary clamp for OrbitControls target & camera position.
 * First clamps `target` into `config.targetBounds` and translates `cameraPos` by the
 * exact same clamp delta so panning stops solidly at the boundary without rotating the view;
 * then clamps `cameraPos` inside `config.cameraBounds` so the camera never clips beneath
 * the workshop floor or outside the architectural bay walls.
 */
export function clampOrbitState(
  cameraPos: MutableVec3,
  target: MutableVec3,
  config: WorldBoundsConfig,
): boolean {
  const tb = config.targetBounds;
  const cb = config.cameraBounds;

  const clampedTx = clampScalar(target.x, tb.min[0], tb.max[0]);
  const clampedTy = clampScalar(target.y, tb.min[1], tb.max[1]);
  const clampedTz = clampScalar(target.z, tb.min[2], tb.max[2]);

  const dx = clampedTx - target.x;
  const dy = clampedTy - target.y;
  const dz = clampedTz - target.z;

  let changed = false;
  if (dx !== 0 || dy !== 0 || dz !== 0) {
    target.x = clampedTx;
    target.y = clampedTy;
    target.z = clampedTz;
    cameraPos.x += dx;
    cameraPos.y += dy;
    cameraPos.z += dz;
    changed = true;
  }

  const clampedCx = clampScalar(cameraPos.x, cb.min[0], cb.max[0]);
  const clampedCy = clampScalar(cameraPos.y, cb.min[1], cb.max[1]);
  const clampedCz = clampScalar(cameraPos.z, cb.min[2], cb.max[2]);

  if (
    clampedCx !== cameraPos.x ||
    clampedCy !== cameraPos.y ||
    clampedCz !== cameraPos.z
  ) {
    cameraPos.x = clampedCx;
    cameraPos.y = clampedCy;
    cameraPos.z = clampedCz;
    changed = true;
  }

  return changed;
}

/**
 * Applies calibrated heavy-precision CAD ergonomics and strict world-boundary
 * clamping to any Three.js OrbitControls instance.
 */
export function applyPrecisionOrbitControls(
  controls: OrbitControls,
  camera: THREE.Camera,
  config: WorldBoundsConfig,
  isSoftwareGl: boolean,
  onAfterClamp?: () => void,
): () => void {
  controls.enableDamping = !isSoftwareGl;
  controls.dampingFactor = config.orbit.dampingFactor;
  controls.rotateSpeed = config.orbit.rotateSpeed;
  controls.panSpeed = config.orbit.panSpeed;
  controls.zoomSpeed = config.orbit.zoomSpeed;
  controls.minDistance = config.orbit.minDistance;
  controls.maxDistance = config.orbit.maxDistance;
  controls.minPolarAngle = config.orbit.minPolarAngle;
  controls.maxPolarAngle = config.orbit.maxPolarAngle;
  controls.screenSpacePanning = true;

  if (config.orbit.minAzimuthAngle !== undefined) {
    controls.minAzimuthAngle = config.orbit.minAzimuthAngle;
  }
  if (config.orbit.maxAzimuthAngle !== undefined) {
    controls.maxAzimuthAngle = config.orbit.maxAzimuthAngle;
  }

  let clamping = false;
  const handleChange = () => {
    if (clamping) return;
    clamping = true;
    clampOrbitState(camera.position, controls.target, config);
    clamping = false;
    onAfterClamp?.();
  };

  controls.addEventListener('change', handleChange);
  clampOrbitState(camera.position, controls.target, config);

  return () => {
    controls.removeEventListener('change', handleChange);
  };
}

export interface BoundedWorkshopBayHandle {
  readonly group: THREE.Group;
  dispose: () => void;
}

export interface BoundedWorkshopBayOptions {
  enableShadows?: boolean;
  /** Set to false when the scene already renders its own primary floor slab (e.g. MachineView) */
  includeInnerFloor?: boolean;
  /** Render the subtle metric grid inside the stage perimeter */
  includeFloorGrid?: boolean;
}

/**
 * Builds a clean, finite dark-industrial CAD studio bay around a 3D assembly:
 * - Matte workshop floor & crisp inspection-zone safety perimeter frame with amber corners
 * - Bounded architectural bay enclosure walls (BackSide) with subtle baseboard rail,
 *   corner structural pilasters, and overhead cornice framing
 * Eliminates the disorienting infinite black void while keeping focus 100% on the hardware.
 */
export function buildBoundedWorkshopBay(
  config: WorldBoundsConfig,
  options: BoundedWorkshopBayOptions = {},
): BoundedWorkshopBayHandle {
  const {
    enableShadows = false,
    includeInnerFloor = true,
    includeFloorGrid = true,
  } = options;

  const group = new THREE.Group();
  group.name = `BoundedWorkshopBay_${config.id}`;

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const [cx, , cz] = config.center;
  const fy = config.floorY;
  const rw = config.roomWidth;
  const rd = config.roomDepth;
  const rh = config.roomHeight;
  const sw = config.stageWidth;
  const sd = config.stageDepth;

  // 1. Bounded Outer Workshop Bay Floor
  const floorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0e141f,
      roughness: 0.9,
      metalness: 0.08,
    }),
  );
  const floorGeo = trackGeo(new THREE.PlaneGeometry(rw, rd));
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.set(cx, includeInnerFloor ? fy - 0.002 : fy - 0.018, cz);
  floorMesh.receiveShadow = enableShadows;
  group.add(floorMesh);

  // 2. Bounded Metric Floor Grid (strictly contained inside room bounds, never infinite)
  if (includeFloorGrid) {
    const gridSpan = Math.min(rw - 1.0, rd - 1.0);
    const divisions = Math.max(14, Math.min(36, Math.round(gridSpan * 1.4)));
    const grid = new THREE.GridHelper(gridSpan, divisions, 0x223147, 0x141d2b);
    grid.position.set(cx, fy + 0.002, cz);
    const gridMat = grid.material;
    if (Array.isArray(gridMat)) {
      gridMat.forEach((m) => {
        m.transparent = true;
        m.opacity = 0.55;
        trackMat(m);
      });
    } else {
      gridMat.transparent = true;
      gridMat.opacity = 0.55;
      trackMat(gridMat);
    }
    trackGeo(grid.geometry);
    group.add(grid);
  }

  // 3. Inspection Zone Perimeter Frame (crisp spatial grounding boundary around the hardware)
  const borderLineY = fy + 0.006;
  const lineThickness = Math.max(0.02, Math.min(0.09, Math.min(sw, sd) * 0.012));

  const perimeterMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x334155,
      transparent: true,
      opacity: 0.72,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );

  const horizEdgeGeo = trackGeo(new THREE.PlaneGeometry(sw, lineThickness));
  const vertEdgeGeo = trackGeo(new THREE.PlaneGeometry(lineThickness, sd));

  const frontEdge = new THREE.Mesh(horizEdgeGeo, perimeterMat);
  frontEdge.rotation.x = -Math.PI / 2;
  frontEdge.position.set(cx, borderLineY, cz + sd / 2);
  group.add(frontEdge);

  const backEdge = new THREE.Mesh(horizEdgeGeo, perimeterMat);
  backEdge.rotation.x = -Math.PI / 2;
  backEdge.position.set(cx, borderLineY, cz - sd / 2);
  group.add(backEdge);

  const leftEdge = new THREE.Mesh(vertEdgeGeo, perimeterMat);
  leftEdge.rotation.x = -Math.PI / 2;
  leftEdge.position.set(cx - sw / 2, borderLineY, cz);
  group.add(leftEdge);

  const rightEdge = new THREE.Mesh(vertEdgeGeo, perimeterMat);
  rightEdge.rotation.x = -Math.PI / 2;
  rightEdge.position.set(cx + sw / 2, borderLineY, cz);
  group.add(rightEdge);

  // 4 Industrial Amber Safety Corner Brackets at Stage Perimeter
  const cornerLen = Math.max(0.22, Math.min(1.1, Math.min(sw, sd) * 0.14));
  const cornerThick = lineThickness * 1.55;
  const cornerMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.78,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  const cornerHGeo = trackGeo(new THREE.PlaneGeometry(cornerLen, cornerThick));
  const cornerVGeo = trackGeo(new THREE.PlaneGeometry(cornerThick, cornerLen));

  const corners: Array<[number, number]> = [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ];
  for (const [sx, sz] of corners) {
    const ch = new THREE.Mesh(cornerHGeo, cornerMat);
    ch.rotation.x = -Math.PI / 2;
    ch.position.set(
      cx + sx * (sw / 2 - cornerLen / 2),
      borderLineY + 0.002,
      cz + sz * (sd / 2),
    );
    group.add(ch);

    const cv = new THREE.Mesh(cornerVGeo, cornerMat);
    cv.rotation.x = -Math.PI / 2;
    cv.position.set(
      cx + sx * (sw / 2),
      borderLineY + 0.002,
      cz + sz * (sd / 2 - cornerLen / 2),
    );
    group.add(cv);
  }

  // 4. Finite Architectural Studio Enclosure Walls (BackSide interior room)
  const wallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x101724,
      roughness: 0.95,
      metalness: 0.05,
      side: THREE.BackSide,
    }),
  );
  const roomBoxGeo = trackGeo(new THREE.BoxGeometry(rw, rh, rd));
  const roomBox = new THREE.Mesh(roomBoxGeo, wallMat);
  roomBox.position.set(cx, fy + rh / 2, cz);
  group.add(roomBox);

  // 5. Crisp Architectural Perimeter Baseboard Rail & Overhead Cornice Frame
  const railHeight = Math.max(0.06, Math.min(0.28, rh * 0.015));
  const railDepth = Math.max(0.04, Math.min(0.16, Math.min(rw, rd) * 0.006));
  const railMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e2c40,
      roughness: 0.6,
      metalness: 0.4,
    }),
  );

  const railXGeo = trackGeo(new THREE.BoxGeometry(rw - railDepth, railHeight, railDepth));
  const railZGeo = trackGeo(new THREE.BoxGeometry(railDepth, railHeight, rd - railDepth));

  const railHeights = [fy + railHeight / 2, fy + rh * 0.36, fy + rh - railHeight * 1.4];
  for (const ry of railHeights) {
    const rFront = new THREE.Mesh(railXGeo, railMat);
    rFront.position.set(cx, ry, cz + rd / 2 - railDepth / 2);
    group.add(rFront);

    const rBack = new THREE.Mesh(railXGeo, railMat);
    rBack.position.set(cx, ry, cz - rd / 2 + railDepth / 2);
    group.add(rBack);

    const rLeft = new THREE.Mesh(railZGeo, railMat);
    rLeft.position.set(cx - rw / 2 + railDepth / 2, ry, cz);
    group.add(rLeft);

    const rRight = new THREE.Mesh(railZGeo, railMat);
    rRight.position.set(cx + rw / 2 - railDepth / 2, ry, cz);
    group.add(rRight);
  }

  // 6. Four Architectural Corner Structural Pilasters (gives instant room-depth orientation)
  const colWidth = Math.max(0.14, Math.min(0.55, Math.min(rw, rd) * 0.018));
  const colGeo = trackGeo(new THREE.BoxGeometry(colWidth, rh, colWidth));
  const colMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x192536,
      roughness: 0.72,
      metalness: 0.32,
    }),
  );

  for (const [sx, sz] of corners) {
    const col = new THREE.Mesh(colGeo, colMat);
    col.position.set(
      cx + sx * (rw / 2 - colWidth / 2),
      fy + rh / 2,
      cz + sz * (rd / 2 - colWidth / 2),
    );
    group.add(col);
  }

  return {
    group,
    dispose: () => {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
    },
  };
}
