import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  HydraulicCentralAssemblyHandle,
  buildHydraulicCentralAssembly,
} from './assemblies/hydraulicCentralAssembly';
import {
  HydraulicCentralCameraPresetId,
  HydraulicCentralPartId,
  HydraulicCentralState,
  INITIAL_HYDRAULIC_CENTRAL_STATE,
  stepHydraulicCentral,
} from './assemblies/hydraulicCentralState';
import {
  BoundedWorkshopBayHandle,
  WORLD_BOUNDS_CONFIGS,
  applyPrecisionOrbitControls,
  buildBoundedWorkshopBay,
} from './worldBounds';

export interface HydraulicCentralHoverInfo {
  partId: HydraulicCentralPartId;
  screenX: number;
  screenY: number;
}

export interface HydraulicCentralSceneCallbacks {
  onSelectPart: (partId: HydraulicCentralPartId | null) => void;
  onHoverPart: (info: HydraulicCentralHoverInfo | null) => void;
  onStateUpdate?: (state: HydraulicCentralState) => void;
  onWebglError?: (message: string) => void;
}

interface CameraGoal {
  position: THREE.Vector3;
  target: THREE.Vector3;
}

const HYDRAULIC_CENTRAL_PRESETS: Record<
  HydraulicCentralCameraPresetId,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  ISOMETRIC: { pos: [0.45, 2.65, 4.65], target: [0.15, 0.58, -0.18] },
  ACCUMULATOR_CUTAWAY: { pos: [-0.45, 2.55, 1.85], target: [-0.45, 0.72, -0.88] },
  VANE_PUMP_CUTAWAY: { pos: [0.35, 1.12, 1.72], target: [-0.88, 0.48, 0.28] },
  BLOC_POMPE_DISTRIB: { pos: [0.02, 1.55, 1.95], target: [-0.04, 0.92, -0.06] },
  SUCTION_INTERLOCK: { pos: [0.22, 0.95, 1.58], target: [0.22, 0.64, 0.46] },
  TANK_COOLER_BLEED: { pos: [2.05, 1.65, 2.35], target: [1.65, 0.68, -0.10] },
};

function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

/**
 * Standalone Three.js studio scene controller for the Hydraulic Power Pack,
 * Horizontal Blue N2 Bladder Accumulator, Suction Valve Fin de course,
 * HM 46 Oil Tank (SG-127 + Cooler + ΔP), and Cylinder Air Bleeders.
 */
export class HydraulicCentralSceneController {
  private readonly container: HTMLElement;
  private readonly callbacks: HydraulicCentralSceneCallbacks;
  private readonly isSoftwareGl: boolean;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: OrbitControls;
  private readonly envTexture: THREE.Texture;
  private readonly studioBay: BoundedWorkshopBayHandle;
  private readonly assembly: HydraulicCentralAssemblyHandle;
  private readonly studioGeos: THREE.BufferGeometry[] = [];
  private readonly studioMats: THREE.Material[] = [];

  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNdc = new THREE.Vector2();

  private state: HydraulicCentralState;
  private selectedPartId: HydraulicCentralPartId | null = null;
  private hoveredPartId: HydraulicCentralPartId | null = null;
  private cameraGoal: CameraGoal | null = null;

  private pointerDownPos = { x: 0, y: 0 };
  private lastHoverRaycastMs = 0;
  private lastEmitMs = 0;

  private rafId = 0;
  private timeoutId = 0;
  private renderBusy = false;
  private renderDirty = false;
  private lastFrameMs = performance.now();
  private lastWidth = 0;
  private lastHeight = 0;
  private disposed = false;

  private readonly resizeObserver: ResizeObserver;

  constructor(
    container: HTMLElement,
    initialState: HydraulicCentralState,
    callbacks: HydraulicCentralSceneCallbacks,
  ) {
    this.container = container;
    this.state = { ...initialState };
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);
    this.lastWidth = width;
    this.lastHeight = height;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
      preserveDrawingBuffer: true,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2),
    );
    this.renderer.setSize(width, height, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0d1219);
    this.scene.fog = new THREE.Fog(
      0x0d1219,
      WORLD_BOUNDS_CONFIGS.HYDRAULIC_CENTRAL.fogNear,
      WORLD_BOUNDS_CONFIGS.HYDRAULIC_CENTRAL.fogFar,
    );

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envTexture = pmrem.fromScene(roomEnv, 0.04).texture;
    this.scene.environment = this.envTexture;
    roomEnv.dispose();
    pmrem.dispose();

    const iso = HYDRAULIC_CENTRAL_PRESETS.ISOMETRIC;
    this.camera = new THREE.PerspectiveCamera(36, width / height, 0.05, 45);
    this.camera.position.set(iso.pos[0], iso.pos[1], iso.pos[2]);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(iso.target[0], iso.target[1], iso.target[2]);
    applyPrecisionOrbitControls(
      this.controls,
      this.camera,
      WORLD_BOUNDS_CONFIGS.HYDRAULIC_CENTRAL,
      this.isSoftwareGl,
      () => this.requestRender(),
    );
    this.controls.addEventListener('start', () => {
      this.cameraGoal = null;
    });
    this.controls.update();

    const hemi = new THREE.HemisphereLight(0xdcebff, 0x1e293b, 1.05);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff4e2, 1.55);
    key.position.set(3.2, 4.4, 3.6);
    if (!this.isSoftwareGl) {
      key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      key.shadow.camera.near = 0.5;
      key.shadow.camera.far = 14;
      key.shadow.camera.left = -3.4;
      key.shadow.camera.right = 3.4;
      key.shadow.camera.top = 2.6;
      key.shadow.camera.bottom = -2.6;
      key.shadow.bias = -0.0005;
    }
    this.scene.add(key);

    const fill = new THREE.DirectionalLight(0xbae6fd, 0.85);
    fill.position.set(-3.2, 1.6, -2.5);
    this.scene.add(fill);

    // Dark Steel Hydraulic Test Bench Platform
    const benchGeo = new THREE.BoxGeometry(5.65, 0.06, 2.75);
    const benchMat = new THREE.MeshStandardMaterial({
      color: 0x161f2c,
      roughness: 0.55,
      metalness: 0.65,
    });
    this.studioGeos.push(benchGeo);
    this.studioMats.push(benchMat);
    const bench = new THREE.Mesh(benchGeo, benchMat);
    bench.position.set(0.15, -0.03, -0.18);
    bench.receiveShadow = true;
    this.scene.add(bench);

    this.studioBay = buildBoundedWorkshopBay(WORLD_BOUNDS_CONFIGS.HYDRAULIC_CENTRAL, {
      enableShadows: !this.isSoftwareGl,
      includeInnerFloor: true,
      includeFloorGrid: true,
    });
    this.scene.add(this.studioBay.group);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.assembly = buildHydraulicCentralAssembly(maxAniso, !this.isSoftwareGl);
    this.assembly.update(this.state);
    this.scene.add(this.assembly.rootGroup);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);
    this.requestRender();
  }

  public applyControls(
    patch: Partial<HydraulicCentralState> & {
      selectedPartId?: HydraulicCentralPartId | null;
    },
  ): void {
    const { selectedPartId, ...rest } = patch;
    this.state = { ...this.state, ...rest };
    if (selectedPartId !== undefined) {
      this.selectedPartId = selectedPartId;
      this.assembly.setHighlight(this.selectedPartId, this.hoveredPartId);
    }
    if (this.isSoftwareGl) {
      for (let i = 0; i < 8; i++) {
        this.state = stepHydraulicCentral(this.state, 0.08);
      }
      this.assembly.update(this.state);
      this.callbacks.onStateUpdate?.({ ...this.state });
    } else {
      this.assembly.update(this.state);
    }
    this.requestRender();
  }

  public focusPreset(preset: HydraulicCentralCameraPresetId): void {
    const p = HYDRAULIC_CENTRAL_PRESETS[preset];
    this.cameraGoal = {
      position: new THREE.Vector3(p.pos[0], p.pos[1], p.pos[2]),
      target: new THREE.Vector3(p.target[0], p.target[1], p.target[2]),
    };
    this.requestRender();
  }

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    dom.addEventListener('pointerup', this.onPointerUp);
    dom.addEventListener('pointermove', this.onPointerMove);
    dom.addEventListener('pointerleave', this.onPointerLeave);
    dom.addEventListener('webglcontextlost', this.onContextLost);
    dom.addEventListener('webglcontextrestored', this.onContextRestored);
  }

  private onContextLost = (e: Event): void => {
    e.preventDefault();
    this.callbacks.onWebglError?.('تم فقدان سياق الرسوميات WebGL مؤقتاً.');
  };

  private onContextRestored = (): void => {
    this.requestRender();
  };

  private onPointerDown = (e: PointerEvent): void => {
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
  };

  private pickPart(clientX: number, clientY: number): HydraulicCentralPartId | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const visible = this.assembly.interactables.filter((o) => {
      let cur: THREE.Object3D | null = o;
      while (cur) {
        if (!cur.visible) return false;
        cur = cur.parent;
      }
      return true;
    });
    const hits = this.raycaster.intersectObjects(visible, false);
    for (const h of hits) {
      const pid = h.object.userData?.hydraulicPartId as
        | HydraulicCentralPartId
        | undefined;
      if (pid) return pid;
    }
    return null;
  }

  private onPointerUp = (e: PointerEvent): void => {
    const dx = e.clientX - this.pointerDownPos.x;
    const dy = e.clientY - this.pointerDownPos.y;
    if (Math.hypot(dx, dy) > 6) return;
    const hit = this.pickPart(e.clientX, e.clientY);
    this.selectedPartId = hit;
    this.assembly.setHighlight(this.selectedPartId, this.hoveredPartId);
    this.callbacks.onSelectPart(hit);
    this.requestRender();
  };

  private onPointerMove = (e: PointerEvent): void => {
    const now = performance.now();
    if (now - this.lastHoverRaycastMs < 55) return;
    this.lastHoverRaycastMs = now;
    const hit = this.pickPart(e.clientX, e.clientY);
    if (hit !== this.hoveredPartId) {
      this.hoveredPartId = hit;
      this.assembly.setHighlight(this.selectedPartId, this.hoveredPartId);
      this.renderer.domElement.style.cursor = hit ? 'pointer' : 'grab';
      this.requestRender();
    }
    this.callbacks.onHoverPart(
      hit ? { partId: hit, screenX: e.clientX, screenY: e.clientY } : null,
    );
  };

  private onPointerLeave = (): void => {
    if (this.hoveredPartId !== null) {
      this.hoveredPartId = null;
      this.assembly.setHighlight(this.selectedPartId, null);
      this.requestRender();
    }
    this.callbacks.onHoverPart(null);
  };

  private handleResize(): void {
    if (this.disposed) return;
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    if (width === this.lastWidth && height === this.lastHeight) return;
    this.lastWidth = width;
    this.lastHeight = height;

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
    this.requestRender();
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync !== 'function') {
      this.timeoutId = window.setTimeout(cb, 70);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const startMs = performance.now();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (status === gl.UNSIGNALED && performance.now() - startMs < 250) {
        this.timeoutId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.timeoutId = window.setTimeout(cb, 70);
      }
    };
    this.timeoutId = window.setTimeout(poll, 5);
  }

  public requestRender(): void {
    if (this.disposed) return;
    if (this.renderBusy) {
      this.renderDirty = true;
      return;
    }
    this.renderBusy = true;
    this.rafId = requestAnimationFrame(() => this.renderFrame());
  }

  private renderFrame(): void {
    if (this.disposed) return;
    this.renderDirty = false;

    const now = performance.now();
    const rawDt = Math.min((now - this.lastFrameMs) / 1000, 0.1);
    this.lastFrameMs = now;
    const dt = this.isSoftwareGl ? 0.08 : rawDt;

    const prevP = this.state.systemPressureBar;
    const prevD = this.state.accumDischargeLpm;
    const prevRun = this.state.motorRunning;

    this.state = stepHydraulicCentral(this.state, dt);
    this.assembly.update(this.state);

    const active =
      this.state.motorRunning ||
      Math.abs(this.state.systemPressureBar - prevP) > 0.5 ||
      Math.abs(this.state.accumDischargeLpm - prevD) > 0.5 ||
      this.state.motorRunning !== prevRun;

    if (active && now - this.lastEmitMs >= 140) {
      this.lastEmitMs = now;
      this.callbacks.onStateUpdate?.({ ...this.state });
    }

    let cameraMoving = false;
    if (this.cameraGoal) {
      if (this.isSoftwareGl) {
        this.camera.position.copy(this.cameraGoal.position);
        this.controls.target.copy(this.cameraGoal.target);
        this.cameraGoal = null;
      } else {
        const lambda = 7.5;
        this.camera.position.x = THREE.MathUtils.damp(
          this.camera.position.x,
          this.cameraGoal.position.x,
          lambda,
          rawDt,
        );
        this.camera.position.y = THREE.MathUtils.damp(
          this.camera.position.y,
          this.cameraGoal.position.y,
          lambda,
          rawDt,
        );
        this.camera.position.z = THREE.MathUtils.damp(
          this.camera.position.z,
          this.cameraGoal.position.z,
          lambda,
          rawDt,
        );
        this.controls.target.x = THREE.MathUtils.damp(
          this.controls.target.x,
          this.cameraGoal.target.x,
          lambda,
          rawDt,
        );
        this.controls.target.y = THREE.MathUtils.damp(
          this.controls.target.y,
          this.cameraGoal.target.y,
          lambda,
          rawDt,
        );
        this.controls.target.z = THREE.MathUtils.damp(
          this.controls.target.z,
          this.cameraGoal.target.z,
          lambda,
          rawDt,
        );
        if (
          this.camera.position.distanceTo(this.cameraGoal.position) < 0.015 &&
          this.controls.target.distanceTo(this.cameraGoal.target) < 0.015
        ) {
          this.camera.position.copy(this.cameraGoal.position);
          this.controls.target.copy(this.cameraGoal.target);
          this.cameraGoal = null;
        } else {
          cameraMoving = true;
        }
      }
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);

    const needsNextFrame =
      this.renderDirty || cameraMoving || (!this.isSoftwareGl && active);

    const done = () => {
      if (this.disposed) return;
      this.renderBusy = false;
      if (needsNextFrame || this.renderDirty) {
        this.requestRender();
      }
    };

    if (this.isSoftwareGl) {
      this.afterDraw(done);
    } else {
      done();
    }
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.clearTimeout(this.timeoutId);
    this.resizeObserver.disconnect();

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    dom.removeEventListener('pointerup', this.onPointerUp);
    dom.removeEventListener('pointermove', this.onPointerMove);
    dom.removeEventListener('pointerleave', this.onPointerLeave);
    dom.removeEventListener('webglcontextlost', this.onContextLost);
    dom.removeEventListener('webglcontextrestored', this.onContextRestored);

    this.controls.dispose();
    this.studioBay.dispose();
    this.assembly.dispose();
    for (const g of this.studioGeos) g.dispose();
    for (const m of this.studioMats) m.dispose();
    this.envTexture.dispose();
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}

export { INITIAL_HYDRAULIC_CENTRAL_STATE };
