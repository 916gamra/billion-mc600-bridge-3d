import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  LubricationPumpHandle,
  buildLubricationPumpAssembly,
} from './assemblies/lubricationPumpAssembly';
import {
  INITIAL_LUBE_PUMP_STATE,
  LubePumpCameraPresetId,
  LubePumpPartId,
  LubePumpState,
  stepLubricationPump,
} from './assemblies/lubricationPumpState';
import {
  BoundedWorkshopBayHandle,
  WORLD_BOUNDS_CONFIGS,
  applyPrecisionOrbitControls,
  buildBoundedWorkshopBay,
} from './worldBounds';

export interface LubePumpHoverInfo {
  partId: LubePumpPartId;
  screenX: number;
  screenY: number;
}

export interface LubePumpSceneCallbacks {
  onSelectPart: (partId: LubePumpPartId | null) => void;
  onHoverPart: (info: LubePumpHoverInfo | null) => void;
  onStateUpdate?: (state: LubePumpState) => void;
  onWebglError?: (message: string) => void;
}

interface CameraGoal {
  position: THREE.Vector3;
  target: THREE.Vector3;
}

const LUBE_CAMERA_PRESETS: Record<
  LubePumpCameraPresetId,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  ISOMETRIC: { pos: [0.66, 0.88, 1.66], target: [0.02, 0.36, 0.0] },
  TANK_FLOAT: { pos: [-0.36, 0.34, 1.14], target: [-0.06, 0.25, 0.05] },
  MANOMETER_MOTOR: { pos: [0.62, 0.84, 0.98], target: [0.16, 0.62, 0.03] },
  JUNCTION_BOX: { pos: [-0.1, 0.68, -0.82], target: [-0.07, 0.63, -0.15] },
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
 * Dedicated studio Three.js scene controller for inspecting the modular 3L 220V AC
 * Centralized Lubrication Pump standalone, including its openable real workshop
 * internal junction box (Domino 5P, copper-coil relay, Crouzet 83106 micro-switch).
 */
export class LubePumpSceneController {
  private readonly container: HTMLElement;
  private readonly callbacks: LubePumpSceneCallbacks;
  private readonly isSoftwareGl: boolean;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: OrbitControls;
  private readonly envTexture: THREE.Texture;
  private readonly studioBay: BoundedWorkshopBayHandle;
  private readonly pump: LubricationPumpHandle;
  private readonly studioGeos: THREE.BufferGeometry[] = [];
  private readonly studioMats: THREE.Material[] = [];

  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNdc = new THREE.Vector2();

  private state: LubePumpState;
  private selectedPartId: LubePumpPartId | null = null;
  private hoveredPartId: LubePumpPartId | null = null;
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
    initialState: LubePumpState,
    callbacks: LubePumpSceneCallbacks,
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

    // Industrial Inspection Bench Scene
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0d1219);
    this.scene.fog = new THREE.Fog(
      0x0d1219,
      WORLD_BOUNDS_CONFIGS.LUBE_PUMP.fogNear,
      WORLD_BOUNDS_CONFIGS.LUBE_PUMP.fogFar,
    );

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envTexture = pmrem.fromScene(roomEnv, 0.04).texture;
    this.scene.environment = this.envTexture;
    roomEnv.dispose();
    pmrem.dispose();

    const iso = LUBE_CAMERA_PRESETS.ISOMETRIC;
    this.camera = new THREE.PerspectiveCamera(36, width / height, 0.05, 40);
    this.camera.position.set(iso.pos[0], iso.pos[1], iso.pos[2]);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(iso.target[0], iso.target[1], iso.target[2]);
    applyPrecisionOrbitControls(
      this.controls,
      this.camera,
      WORLD_BOUNDS_CONFIGS.LUBE_PUMP,
      this.isSoftwareGl,
      () => this.requestRender(),
    );
    this.controls.addEventListener('start', () => {
      this.cameraGoal = null;
    });
    this.controls.update();

    // Studio 3-Point Lighting Rig (1 shadow caster max)
    const hemi = new THREE.HemisphereLight(0xdcebff, 0x1e293b, 1.05);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff5e4, 1.6);
    key.position.set(1.6, 2.4, 2.1);
    if (!this.isSoftwareGl) {
      key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      key.shadow.camera.near = 0.5;
      key.shadow.camera.far = 8;
      key.shadow.camera.left = -1.2;
      key.shadow.camera.right = 1.2;
      key.shadow.camera.top = 1.2;
      key.shadow.camera.bottom = -1.2;
      key.shadow.bias = -0.0005;
    }
    this.scene.add(key);

    // Rear fill light so the openable rear junction box interior (Domino/Relay/83106) is richly lit
    const rearFill = new THREE.DirectionalLight(0xfff1d6, 1.25);
    rearFill.position.set(-0.9, 1.4, -2.0);
    this.scene.add(rearFill);

    // Machined dark steel test bench pedestal plate
    const benchGeo = new THREE.CylinderGeometry(0.68, 0.72, 0.04, 48);
    const benchMat = new THREE.MeshStandardMaterial({
      color: 0x161f2c,
      roughness: 0.55,
      metalness: 0.65,
    });
    this.studioGeos.push(benchGeo);
    this.studioMats.push(benchMat);
    const bench = new THREE.Mesh(benchGeo, benchMat);
    bench.position.set(0, -0.02, 0);
    bench.receiveShadow = true;
    this.scene.add(bench);

    const ringGeo = new THREE.RingGeometry(0.58, 0.6, 48);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x334155,
      side: THREE.DoubleSide,
    });
    this.studioGeos.push(ringGeo);
    this.studioMats.push(ringMat);
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.set(0, 0.002, 0);
    this.scene.add(ring);

    this.studioBay = buildBoundedWorkshopBay(WORLD_BOUNDS_CONFIGS.LUBE_PUMP, {
      enableShadows: !this.isSoftwareGl,
      includeInnerFloor: true,
      includeFloorGrid: true,
    });
    this.scene.add(this.studioBay.group);

    // Modular 3L 220V AC Lubrication Pump Assembly
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.pump = buildLubricationPumpAssembly({
      maxAnisotropy: maxAniso,
      isSoftwareGl: this.isSoftwareGl,
    });
    this.pump.update(this.state, 0);
    this.scene.add(this.pump.rootGroup);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);
    this.requestRender();
  }

  public applyControls(patch: {
    pumpRunning?: boolean;
    junctionBoxOpen?: boolean;
    lowOilFault?: boolean;
    selectedPartId?: LubePumpPartId | null;
  }): void {
    if (patch.pumpRunning !== undefined) this.state.pumpRunning = patch.pumpRunning;
    if (patch.junctionBoxOpen !== undefined)
      this.state.junctionBoxOpen = patch.junctionBoxOpen;
    if (patch.lowOilFault !== undefined) this.state.lowOilFault = patch.lowOilFault;
    if (patch.selectedPartId !== undefined) {
      this.selectedPartId = patch.selectedPartId;
      this.pump.setHighlight(this.selectedPartId, this.hoveredPartId);
    }
    // On software WebGL, run a brief settling burst so pressure/oil immediately reflects user toggle
    if (this.isSoftwareGl) {
      for (let i = 0; i < 18; i++) {
        this.state = stepLubricationPump(this.state, 0.12);
      }
      this.pump.update(this.state, 0.12);
      this.callbacks.onStateUpdate?.({ ...this.state });
    }
    this.requestRender();
  }

  public focusPreset(preset: LubePumpCameraPresetId): void {
    const p = LUBE_CAMERA_PRESETS[preset];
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

  private pickPart(clientX: number, clientY: number): LubePumpPartId | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.pump.interactables, false);
    for (const hit of hits) {
      const pid = hit.object.userData?.lubePartId as LubePumpPartId | undefined;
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
    this.pump.setHighlight(this.selectedPartId, this.hoveredPartId);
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
      this.pump.setHighlight(this.selectedPartId, this.hoveredPartId);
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
      this.pump.setHighlight(this.selectedPartId, null);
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
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (status === gl.UNSIGNALED) {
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
    const dt = this.isSoftwareGl ? 0.12 : rawDt;

    const prevPressure = this.state.pressureKgCm2;
    const prevOil = this.state.oilLevelNorm;
    this.state = stepLubricationPump(this.state, dt);
    this.pump.update(this.state, dt);

    const physicsChanging =
      Math.abs(this.state.pressureKgCm2 - prevPressure) > 0.02 ||
      Math.abs(this.state.oilLevelNorm - prevOil) > 0.001 ||
      (!this.isSoftwareGl && this.state.pumpRunning);

    if (physicsChanging && now - this.lastEmitMs >= 160) {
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

    const needsNextFrame = this.renderDirty || cameraMoving || physicsChanging;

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
    this.pump.dispose();
    for (const g of this.studioGeos) g.dispose();
    for (const m of this.studioMats) m.dispose();
    this.envTexture.dispose();
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}

export { INITIAL_LUBE_PUMP_STATE };
