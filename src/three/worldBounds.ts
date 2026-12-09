import * as THREE from 'three';
import type { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  CameraSensitivitySettings,
  computeCameraSensitivityMultipliers,
  getCameraSensitivity,
  subscribeCameraSensitivity,
} from '../utils/cameraSensitivity';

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
    center: [0.35, -11.5, 0.2],
    floorY: -11.5,
    stageWidth: 25.2,
    stageDepth: 10.4,
    roomWidth: 68.0,
    roomDepth: 68.0,
    roomHeight: 40.0,
    targetBounds: {
      min: [-12.0, -6.8, -5.0],
      max: [12.5, 5.2, 5.0],
    },
    cameraBounds: {
      min: [-31.0, -20.5, -31.0],
      max: [31.5, 24.5, 31.5],
    },
    orbit: {
      rotateSpeed: 0.34,
      panSpeed: 0.44,
      zoomSpeed: 0.56,
      dampingFactor: 0.095,
      minDistance: 2.0,
      maxDistance: 32.0,
      minPolarAngle: 0.05,
      maxPolarAngle: Math.PI * 0.94,
    },
    fogNear: 55,
    fogFar: 145,
  },
  MACHINE: {
    id: 'MACHINE',
    center: [0.4, 0.0, 0.0],
    floorY: 0.0,
    stageWidth: 16.8,
    stageDepth: 6.4,
    roomWidth: 52.0,
    roomDepth: 50.0,
    roomHeight: 24.0,
    targetBounds: {
      min: [-9.5, 0.05, -5.5],
      max: [10.5, 5.2, 5.5],
    },
    cameraBounds: {
      min: [-24.2, -12.0, -23.6],
      max: [25.0, 22.5, 23.6],
    },
    orbit: {
      rotateSpeed: 0.44,
      panSpeed: 0.52,
      zoomSpeed: 0.64,
      dampingFactor: 0.095,
      minDistance: 2.0,
      maxDistance: 23.0,
      minPolarAngle: 0.05,
      maxPolarAngle: Math.PI * 0.94,
    },
    fogNear: 42,
    fogFar: 105,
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
      min: [-0.75, 0.02, -0.75],
      max: [0.75, 1.05, 0.75],
    },
    cameraBounds: {
      min: [-4.2, -2.6, -4.2],
      max: [4.2, 4.2, 4.2],
    },
    orbit: {
      rotateSpeed: 0.36,
      panSpeed: 0.42,
      zoomSpeed: 0.56,
      dampingFactor: 0.095,
      minDistance: 0.48,
      maxDistance: 3.1,
      minPolarAngle: 0.05,
      maxPolarAngle: Math.PI * 0.94,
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
      min: [-0.9, 0.04, -0.9],
      max: [0.9, 1.15, 0.9],
    },
    cameraBounds: {
      min: [-4.9, -3.0, -4.9],
      max: [4.9, 4.8, 4.9],
    },
    orbit: {
      rotateSpeed: 0.36,
      panSpeed: 0.42,
      zoomSpeed: 0.56,
      dampingFactor: 0.095,
      minDistance: 0.56,
      maxDistance: 3.6,
      minPolarAngle: 0.05,
      maxPolarAngle: Math.PI * 0.94,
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
      min: [-3.4, 0.05, -1.6],
      max: [4.4, 2.2, 1.6],
    },
    cameraBounds: {
      min: [-10.5, -6.5, -10.1],
      max: [11.5, 9.0, 10.1],
    },
    orbit: {
      rotateSpeed: 0.36,
      panSpeed: 0.45,
      zoomSpeed: 0.56,
      dampingFactor: 0.095,
      minDistance: 0.72,
      maxDistance: 9.4,
      minPolarAngle: 0.05,
      maxPolarAngle: Math.PI * 0.94,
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
      min: [-2.8, 0.05, -1.9],
      max: [3.2, 2.1, 1.7],
    },
    cameraBounds: {
      min: [-8.8, -5.5, -8.8],
      max: [9.2, 7.8, 8.4],
    },
    orbit: {
      rotateSpeed: 0.36,
      panSpeed: 0.45,
      zoomSpeed: 0.56,
      dampingFactor: 0.095,
      minDistance: 0.8,
      maxDistance: 7.6,
      minPolarAngle: 0.05,
      maxPolarAngle: Math.PI * 0.94,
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
      min: [-2.2, 0.04, -1.6],
      max: [2.4, 1.7, 1.6],
    },
    cameraBounds: {
      min: [-7.1, -4.8, -7.1],
      max: [7.1, 6.4, 7.1],
    },
    orbit: {
      rotateSpeed: 0.36,
      panSpeed: 0.44,
      zoomSpeed: 0.56,
      dampingFactor: 0.095,
      minDistance: 0.8,
      maxDistance: 6.4,
      minPolarAngle: 0.05,
      maxPolarAngle: Math.PI * 0.94,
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
      min: [-1.4, 0.05, -1.2],
      max: [2.1, 1.5, 1.0],
    },
    cameraBounds: {
      min: [-6.1, -4.4, -5.6],
      max: [6.4, 5.8, 5.6],
    },
    orbit: {
      rotateSpeed: 0.36,
      panSpeed: 0.44,
      zoomSpeed: 0.56,
      dampingFactor: 0.095,
      minDistance: 0.72,
      maxDistance: 5.8,
      minPolarAngle: 0.05,
      maxPolarAngle: Math.PI * 0.94,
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
  const applySensitivity = (settings: CameraSensitivitySettings) => {
    const { moveScale, zoomScale } = computeCameraSensitivityMultipliers(settings);
    controls.rotateSpeed = Number((config.orbit.rotateSpeed * moveScale).toFixed(4));
    controls.panSpeed = Number((config.orbit.panSpeed * moveScale).toFixed(4));
    controls.zoomSpeed = Number((config.orbit.zoomSpeed * zoomScale).toFixed(4));
  };

  controls.enableDamping = !isSoftwareGl;
  controls.dampingFactor = config.orbit.dampingFactor;
  applySensitivity(getCameraSensitivity());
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
  const unsubscribeSensitivity = subscribeCameraSensitivity(applySensitivity);
  clampOrbitState(camera.position, controls.target, config);

  return () => {
    controls.removeEventListener('change', handleChange);
    unsubscribeSensitivity();
  };
}

export interface BoundedWorkshopBayHandle {
  readonly group: THREE.Group;
  /** Hides floor wireframe overlays when camera inspects upward from beneath floorY (while FrontSide floor culls naturally). */
  syncCameraElevation: (cameraY: number) => void;
  dispose: () => void;
}

export interface BoundedWorkshopBayOptions {
  enableShadows?: boolean;
  /** Set to false when the scene already renders its own primary floor slab (e.g. MachineView) */
  includeInnerFloor?: boolean;
  /** Render the subtle metric grid inside the stage perimeter */
  includeFloorGrid?: boolean;
  /** Override stage perimeter center [x, z] when room center differs from hardware center */
  stageCenter?: readonly [number, number];
  /** Add factory dado, amber safety band, side wall pilasters, and clerestory daylight strips */
  workshopFinish?: boolean;
}

/**
 * Builds a clean, finite dark-industrial CAD studio bay around a 3D assembly:
 * - Matte workshop floor & crisp inspection-zone safety perimeter frame with amber corners
 * - Bounded architectural bay enclosure walls (BackSide) with subtle baseboard rail,
 *   corner structural pilasters, and overhead cornice framing
 * Eliminates the disorienting infinite black void while keeping focus 100% on the hardware.
 */
function createIndustrialWallTextures(
  trackTex: <T extends THREE.Texture>(t: T) => T,
): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d')!;

  // Deep dark matte industrial concrete wall tone
  ctx.fillStyle = '#0c111a';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  let seed = 140485;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // Subtle dark precast concrete tone variation
  for (let i = 0; i < 34; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 60 + rand() * 130;
    const bright = rand() > 0.52;
    const g = ctx.createRadialGradient(x, y, 6, x, y, r);
    g.addColorStop(
      0,
      bright ? 'rgba(36, 48, 66, 0.11)' : 'rgba(3, 5, 10, 0.18)',
    );
    g.addColorStop(1, 'rgba(12, 17, 26, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Fine restrained matte plaster micro-grain
  for (let i = 0; i < 1600; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 1.5 + rand() * 2.5;
    const h = 1.5 + rand() * 2.5;
    const bright = rand() > 0.5;
    ctx.fillStyle = bright
      ? 'rgba(71, 85, 105, 0.032)'
      : 'rgba(2, 4, 8, 0.06)';
    ctx.fillRect(x, y, w, h);

    const bv = bright ? 138 : 118;
    bctx.fillStyle = `rgba(${bv}, ${bv}, ${bv}, 0.16)`;
    bctx.fillRect(x, y, w, h);
  }

  // Dark precast concrete panel form joints
  ctx.fillStyle = 'rgba(3, 5, 9, 0.62)';
  ctx.fillRect(0, 0, size, 3);
  ctx.fillRect(0, size / 2, size, 3);
  ctx.fillRect(0, 0, 3, size);
  ctx.fillRect(size / 2, 0, 3, size);

  bctx.fillStyle = '#505050';
  bctx.fillRect(0, 0, size, 3);
  bctx.fillRect(0, size / 2, size, 3);
  bctx.fillRect(0, 0, 3, size);
  bctx.fillRect(size / 2, 0, 3, size);

  const setup = (tex: THREE.CanvasTexture, isColor: boolean) => {
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(10, 4.5);
    return trackTex(tex);
  };

  return {
    map: setup(new THREE.CanvasTexture(colorCanvas), true),
    bumpMap: setup(new THREE.CanvasTexture(bumpCanvas), false),
  };
}

export function buildBoundedWorkshopBay(
  config: WorldBoundsConfig,
  options: BoundedWorkshopBayOptions = {},
): BoundedWorkshopBayHandle {
  const {
    enableShadows = false,
    includeInnerFloor = true,
    includeFloorGrid = true,
    stageCenter,
    workshopFinish = false,
  } = options;

  const group = new THREE.Group();
  group.name = `BoundedWorkshopBay_${config.id}`;

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    texs.push(t);
    return t;
  };

  const [cx, , cz] = config.center;
  const stageCx = stageCenter ? stageCenter[0] : cx;
  const stageCz = stageCenter ? stageCenter[1] : cz;
  const fy = config.floorY;
  const rw = config.roomWidth;
  const rd = config.roomDepth;
  const rh = config.roomHeight;
  const sw = config.stageWidth;
  const sd = config.stageDepth;

  // 1. Bounded Outer Workshop Bay Floor (FrontSide: solid from above, auto-culled from below for underside camera inspection!)
  if (includeInnerFloor) {
    const floorMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0e141f,
        roughness: 0.9,
        metalness: 0.08,
        side: THREE.FrontSide,
      }),
    );
    const floorGeo = trackGeo(new THREE.PlaneGeometry(rw, rd));
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.set(cx, fy - 0.002, cz);
    floorMesh.receiveShadow = enableShadows;
    group.add(floorMesh);
  }

  // 2. Bounded Metric Floor Grid (auto-hidden when camera goes beneath floorY so line segments don't obstruct underside view)
  let floorGridObj: THREE.GridHelper | null = null;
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
    floorGridObj = grid;
    group.add(grid);
  }

  // 3. Inspection Zone Perimeter Frame (crisp spatial grounding boundary around the hardware)
  const borderLineY = fy + 0.008;
  const lineThickness = Math.max(0.02, Math.min(0.085, Math.min(sw, sd) * 0.012));

  const perimeterMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x475569,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );

  const horizEdgeGeo = trackGeo(new THREE.PlaneGeometry(sw, lineThickness));
  const vertEdgeGeo = trackGeo(new THREE.PlaneGeometry(lineThickness, sd));

  const frontEdge = new THREE.Mesh(horizEdgeGeo, perimeterMat);
  frontEdge.rotation.x = -Math.PI / 2;
  frontEdge.position.set(stageCx, borderLineY, stageCz + sd / 2);
  group.add(frontEdge);

  const backEdge = new THREE.Mesh(horizEdgeGeo, perimeterMat);
  backEdge.rotation.x = -Math.PI / 2;
  backEdge.position.set(stageCx, borderLineY, stageCz - sd / 2);
  group.add(backEdge);

  const leftEdge = new THREE.Mesh(vertEdgeGeo, perimeterMat);
  leftEdge.rotation.x = -Math.PI / 2;
  leftEdge.position.set(stageCx - sw / 2, borderLineY, stageCz);
  group.add(leftEdge);

  const rightEdge = new THREE.Mesh(vertEdgeGeo, perimeterMat);
  rightEdge.rotation.x = -Math.PI / 2;
  rightEdge.position.set(stageCx + sw / 2, borderLineY, stageCz);
  group.add(rightEdge);

  // 4 Industrial Amber Safety Corner Brackets at Stage Perimeter
  const cornerLen = Math.max(0.22, Math.min(1.1, Math.min(sw, sd) * 0.14));
  const cornerThick = lineThickness * 1.55;
  const cornerMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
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
      stageCx + sx * (sw / 2 - cornerLen / 2),
      borderLineY + 0.004,
      stageCz + sz * (sd / 2),
    );
    group.add(ch);

    const cv = new THREE.Mesh(cornerVGeo, cornerMat);
    cv.rotation.x = -Math.PI / 2;
    cv.position.set(
      stageCx + sx * (sw / 2),
      borderLineY + 0.004,
      stageCz + sz * (sd / 2 - cornerLen / 2),
    );
    group.add(cv);
  }

  // 4. Finite Architectural Studio Enclosure Walls (BackSide interior room)
  // Textured concrete walls when `workshopFinish` is enabled; matte CAD slate otherwise.
  const canCreateCanvas = typeof document !== 'undefined';
  const wallTextures =
    workshopFinish && canCreateCanvas
      ? createIndustrialWallTextures(trackTex)
      : null;

  const wallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: workshopFinish ? 0xffffff : 0x0d131f,
      map: wallTextures?.map ?? null,
      bumpMap: wallTextures?.bumpMap ?? null,
      bumpScale: wallTextures ? 0.012 : 0,
      roughness: workshopFinish ? 0.94 : 0.96,
      metalness: 0.03,
      side: THREE.BackSide,
    }),
  );
  const ceilingMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: workshopFinish ? 0x070a10 : 0x0c111b,
      roughness: 0.96,
      metalness: 0.04,
      side: THREE.BackSide,
    }),
  );
  // Critical: disable the -Y bottom face of roomBox so it NEVER coplanar Z-fights the primary floor slab at y = floorY!
  const hiddenBottomMat = trackMat(
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  const roomBoxGeo = trackGeo(new THREE.BoxGeometry(rw, rh, rd));
  const roomBoxMats = [
    wallMat,
    wallMat,
    ceilingMat,
    hiddenBottomMat,
    wallMat,
    wallMat,
  ];
  const roomBox = new THREE.Mesh(roomBoxGeo, roomBoxMats);
  roomBox.position.set(cx, fy + rh / 2, cz);
  group.add(roomBox);

  // Strict wall inset (0.024 m) guarantees zero coplanar Z-fighting between roomBox BackSide & interior architectural trim!
  const wallClear = 0.024;
  const minX = cx - rw / 2;
  const maxX = cx + rw / 2;
  const minZ = cz - rd / 2;
  const maxZ = cz + rd / 2;

  // 5. Crisp Architectural Perimeter Baseboard Rail & Overhead Cornice Frame
  const railHeight = Math.max(0.06, Math.min(0.24, rh * 0.015));
  const railDepth = Math.max(0.04, Math.min(0.14, Math.min(rw, rd) * 0.006));
  const railMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: workshopFinish ? 0x131b29 : 0x1c283a,
      roughness: 0.65,
      metalness: 0.3,
    }),
  );

  const railSpanX = rw - (railDepth + wallClear) * 2;
  const railSpanZ = rd - (railDepth + wallClear) * 2;
  const railXGeo = trackGeo(new THREE.BoxGeometry(railSpanX, railHeight, railDepth));
  const railZGeo = trackGeo(new THREE.BoxGeometry(railDepth, railHeight, railSpanZ));

  // Skip the lower rail when workshopFinish draws a full dado wall so they never overlap!
  const railHeights = workshopFinish
    ? [fy + rh * 0.42, fy + rh - railHeight * 1.4]
    : [fy + railHeight / 2, fy + rh * 0.36, fy + rh - railHeight * 1.4];

  for (const ry of railHeights) {
    const rFront = new THREE.Mesh(railXGeo, railMat);
    rFront.position.set(cx, ry, maxZ - wallClear - railDepth / 2);
    group.add(rFront);

    const rBack = new THREE.Mesh(railXGeo, railMat);
    rBack.position.set(cx, ry, minZ + wallClear + railDepth / 2);
    group.add(rBack);

    const rLeft = new THREE.Mesh(railZGeo, railMat);
    rLeft.position.set(minX + wallClear + railDepth / 2, ry, cz);
    group.add(rLeft);

    const rRight = new THREE.Mesh(railZGeo, railMat);
    rRight.position.set(maxX - wallClear - railDepth / 2, ry, cz);
    group.add(rRight);
  }

  // 6. Four Architectural Corner Structural Pilasters (inset strictly clear of roomBox & ceiling)
  const colWidth = Math.max(0.14, Math.min(0.46, Math.min(rw, rd) * 0.018));
  const colGeo = trackGeo(new THREE.BoxGeometry(colWidth, rh - 0.06, colWidth));
  const colMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: workshopFinish ? 0x0f1623 : 0x182233,
      roughness: 0.78,
      metalness: 0.24,
    }),
  );

  for (const [sx, sz] of corners) {
    const col = new THREE.Mesh(colGeo, colMat);
    col.position.set(
      cx + sx * (rw / 2 - wallClear - colWidth / 2),
      fy + rh / 2,
      cz + sz * (rd / 2 - wallClear - colWidth / 2),
    );
    group.add(col);
  }

  // 7. Authentic Dark Windowless Industrial Hall Details (Dado, Safety Trim, 4-Wall Pilasters & High Roof Trusses)
  if (workshopFinish) {
    const dadoMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x090d15,
        bumpMap: wallTextures?.bumpMap ?? null,
        bumpScale: wallTextures ? 0.008 : 0,
        roughness: 0.88,
        metalness: 0.12,
      }),
    );
    const safetyBandMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xb45309,
        roughness: 0.48,
        metalness: 0.16,
      }),
    );
    const housingMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x070b12,
        roughness: 0.56,
        metalness: 0.48,
      }),
    );
    const ledFixtureMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xcbd5e1,
        emissive: 0x93c5fd,
        emissiveIntensity: 0.36,
        roughness: 0.34,
        metalness: 0.1,
      }),
    );

    const dadoHeight = 1.6;
    const dadoThick = 0.044;
    const dadoSpanX = rw - (wallClear + dadoThick + colWidth) * 2;
    const dadoSpanZ = rd - (wallClear + dadoThick + colWidth) * 2;
    const dadoXGeo = trackGeo(new THREE.BoxGeometry(dadoSpanX, dadoHeight, dadoThick));
    const dadoZGeo = trackGeo(new THREE.BoxGeometry(dadoThick, dadoHeight, dadoSpanZ));
    const bandXGeo = trackGeo(new THREE.BoxGeometry(dadoSpanX, 0.055, dadoThick + 0.012));
    const bandZGeo = trackGeo(new THREE.BoxGeometry(dadoThick + 0.012, 0.055, dadoSpanZ));

    // Dark epoxy lower dado on all 4 walls (strictly clear of corner pilasters & floor)
    const backDado = new THREE.Mesh(dadoXGeo, dadoMat);
    backDado.position.set(cx, fy + dadoHeight / 2 + 0.012, minZ + wallClear + dadoThick / 2);
    group.add(backDado);

    const frontDado = new THREE.Mesh(dadoXGeo, dadoMat);
    frontDado.position.set(cx, fy + dadoHeight / 2 + 0.012, maxZ - wallClear - dadoThick / 2);
    group.add(frontDado);

    const leftDado = new THREE.Mesh(dadoZGeo, dadoMat);
    leftDado.position.set(minX + wallClear + dadoThick / 2, fy + dadoHeight / 2 + 0.012, cz);
    group.add(leftDado);

    const rightDado = new THREE.Mesh(dadoZGeo, dadoMat);
    rightDado.position.set(maxX - wallClear - dadoThick / 2, fy + dadoHeight / 2 + 0.012, cz);
    group.add(rightDado);

    // Restrained amber safety waist line seated cleanly atop dado
    const bandY = fy + dadoHeight + 0.04;
    const backBand = new THREE.Mesh(bandXGeo, safetyBandMat);
    backBand.position.set(cx, bandY, minZ + wallClear + dadoThick / 2 + 0.006);
    group.add(backBand);

    const frontBand = new THREE.Mesh(bandXGeo, safetyBandMat);
    frontBand.position.set(cx, bandY, maxZ - wallClear - dadoThick / 2 - 0.006);
    group.add(frontBand);

    const leftBand = new THREE.Mesh(bandZGeo, safetyBandMat);
    leftBand.position.set(minX + wallClear + dadoThick / 2 + 0.006, bandY, cz);
    group.add(leftBand);

    const rightBand = new THREE.Mesh(bandZGeo, safetyBandMat);
    rightBand.position.set(maxX - wallClear - dadoThick / 2 - 0.006, bandY, cz);
    group.add(rightBand);

    // Evenly proportioned structural concrete bay pilasters on all 4 solid windowless walls
    const bayColGeo = trackGeo(new THREE.BoxGeometry(0.32, rh - 0.08, 0.32));
    const sideBayCount = 5;
    const trussZPositions: number[] = [];
    for (let i = 1; i < sideBayCount; i++) {
      const wz = minZ + (rd * i) / sideBayCount;
      trussZPositions.push(wz);
      const colL = new THREE.Mesh(bayColGeo, colMat);
      colL.position.set(minX + wallClear + 0.165, fy + rh / 2, wz);
      group.add(colL);

      const colR = new THREE.Mesh(bayColGeo, colMat);
      colR.position.set(maxX - wallClear - 0.165, fy + rh / 2, wz);
      group.add(colR);
    }
    const endBayCount = 5;
    for (let i = 1; i < endBayCount; i++) {
      const wx = minX + (rw * i) / endBayCount;
      const colB = new THREE.Mesh(bayColGeo, colMat);
      colB.position.set(wx, fy + rh / 2, minZ + wallClear + 0.165);
      group.add(colB);

      const colF = new THREE.Mesh(bayColGeo, colMat);
      colF.position.set(wx, fy + rh / 2, maxZ - wallClear - 0.165);
      group.add(colF);
    }

    // High-ceiling structural steel roof trusses & overhead LED workshop luminaires
    const trussGeo = trackGeo(new THREE.BoxGeometry(rw - 0.72, 0.32, 0.24));
    const luminaireHousingGeo = trackGeo(new THREE.BoxGeometry(3.2, 0.08, 0.28));
    const luminaireLensGeo = trackGeo(new THREE.BoxGeometry(3.0, 0.03, 0.2));
    for (const tz of trussZPositions) {
      const truss = new THREE.Mesh(trussGeo, colMat);
      truss.position.set(cx, fy + rh - 0.36, tz);
      group.add(truss);

      for (const lx of [-rw * 0.26, 0, rw * 0.26]) {
        const housing = new THREE.Mesh(luminaireHousingGeo, housingMat);
        housing.position.set(cx + lx, fy + rh - 0.57, tz);
        group.add(housing);

        const lens = new THREE.Mesh(luminaireLensGeo, ledFixtureMat);
        lens.position.set(cx + lx, fy + rh - 0.625, tz);
        group.add(lens);
      }
    }
  }

  return {
    group,
    syncCameraElevation: (cameraY: number) => {
      if (floorGridObj) {
        floorGridObj.visible = cameraY >= fy - 0.02;
      }
    },
    dispose: () => {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
      for (const t of texs) t.dispose();
    },
  };
}
