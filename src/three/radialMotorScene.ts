import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  RadialPistonMotorHandle,
  buildRadialPistonMotorAssembly,
} from './assemblies/radialPistonMotorAssembly';
import {
  INITIAL_RADIAL_MOTOR_STATE,
  RadialMotorCameraPresetId,
  RadialMotorDirection,
  RadialMotorPartId,
  RadialMotorState,
  stepRadialMotor,
} from './assemblies/radialMotorState';
import {
  BoundedWorkshopBayHandle,
  WORLD_BOUNDS_CONFIGS,
  applyPrecisionOrbitControls,
  buildBoundedWorkshopBay,
} from './worldBounds';

export interface RadialMotorHoverInfo {
  partId: RadialMotorPartId;
  screenX: number;
  screenY: number;
}

export interface RadialMotorSceneCallbacks {
  onSelectPart: (partId: RadialMotorPartId | null) => void;
  onHoverPart: (info: RadialMotorHoverInfo | null) => void;
  onStateUpdate?: (state: RadialMotorState) => void;
  onWebglError?: (message: string) => void;
}

interface CameraGoal {
  position: THREE.Vector3;
  target: THREE.Vector3;
}

const RADIAL_MOTOR_CAMERA_PRESETS: Record<
  RadialMotorCameraPresetId,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  ISOMETRIC: { pos: [1.78, 1.08, 1.68], target: [0.0, 0.45, 0.0] },
  STAR_CUTAWAY: { pos: [2.05, 0.52, 0.14], target: [0.0, 0.46, 0.0] },
  ECCENTRIC_PISTONS: { pos: [1.18, 0.64, 0.62], target: [0.0, 0.52, 0.0] },
  DISTRIBUTOR_PORTS: { pos: [1.42, 0.92, -0.92], target: [0.24, 0.54, 0.02] },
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
 * Dedicated standalone studio Three.js scene controller for inspecting the modular
 * 5-Cylinder Star Radial-Piston Hydraulic Screw Motor (INTERMOT / Staffa style)
 * mounted on a dark machined hydraulic test bench pedestal.
 */
export class RadialMotorSceneController {
  private readonly container: HTMLElement;
  private readonly callbacks: RadialMotorSceneCallbacks;
  private readonly isSoftwareGl: boolean;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: OrbitControls;
  private readonly envTexture: THREE.Texture;
  private readonly studioBay: BoundedWorkshopBayHandle;
  private readonly motor: RadialPistonMotorHandle;
  private readonly studioGeos: THREE.BufferGeometry[] = [];
  private readonly studioMats: THREE.Material[] = [];

  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNdc = new THREE.Vector2();

  private state: RadialMotorState;
  private selectedPartId: RadialMotorPartId | null = null;
  private hoveredPartId: RadialMotorPartId | null = null;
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
    initialState: RadialMotorState,
    callbacks: RadialMotorSceneCallbacks,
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
    this.renderer.toneMappingExposure = 1.15;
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

    // Industrial Hydraulic Test Bench Studio Scene
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0d1219);
    this.scene.fog = new THREE.Fog(
      0x0d1219,
      WORLD_BOUNDS_CONFIGS.RADIAL_MOTOR.fogNear,
      WORLD_BOUNDS_CONFIGS.RADIAL_MOTOR.fogFar,
    );

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envTexture = pmrem.fromScene(roomEnv, 0.04).texture;
    this.scene.environment = this.envTexture;
    roomEnv.dispose();
    pmrem.dispose();

    const iso = RADIAL_MOTOR_CAMERA_PRESETS.ISOMETRIC;
    this.camera = new THREE.PerspectiveCamera(35, width / height, 0.05, 40);
    this.camera.position.set(iso.pos[0], iso.pos[1], iso.pos[2]);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(iso.target[0], iso.target[1], iso.target[2]);
    applyPrecisionOrbitControls(
      this.controls,
      this.camera,
      WORLD_BOUNDS_CONFIGS.RADIAL_MOTOR,
      this.isSoftwareGl,
      () => this.requestRender(),
    );
    this.controls.addEventListener('start', () => {
      this.cameraGoal = null;
    });
    this.controls.update();

    // Studio 3-Point Lighting Rig (1 shadow caster max)
    const hemi = new THREE.HemisphereLight(0xdcebff, 0x1e293b, 1.1);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff5e4, 1.65);
    key.position.set(2.1, 2.6, 1.9);
    if (!this.isSoftwareGl) {
      key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      key.shadow.camera.near = 0.5;
      key.shadow.camera.far = 8;
      key.shadow.camera.left = -1.4;
      key.shadow.camera.right = 1.4;
      key.shadow.camera.top = 1.4;
      key.shadow.camera.bottom = -1.4;
      key.shadow.bias = -0.0005;
    }
    this.scene.add(key);

    // Axial front-right fill so the Cutaway 5-star interior (RED/BLUE oil & eccentric cam) pops!
    const cutawayFill = new THREE.DirectionalLight(0xe0f2fe, 1.15);
    cutawayFill.position.set(2.2, 0.8, -1.6);
    this.scene.add(cutawayFill);

    // Dark steel circular hydraulic test bench pedestal + front-flange support cradle
    const benchGeo = new THREE.CylinderGeometry(0.84, 0.88, 0.04, 48);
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

    // Structural machined front-flange mounting cradle bolted to test bench (at x = -0.24)
    const cradleBaseGeo = new THREE.BoxGeometry(0.24, 0.05, 0.66);
    const cradleMat = new THREE.MeshStandardMaterial({
      color: 0x1f2937,
      roughness: 0.5,
      metalness: 0.72,
    });
    const cradlePostGeo = new THREE.BoxGeometry(0.12, 0.34, 0.42);
    this.studioGeos.push(cradleBaseGeo, cradlePostGeo);
    this.studioMats.push(cradleMat);

    const cradleBase = new THREE.Mesh(cradleBaseGeo, cradleMat);
    cradleBase.position.set(-0.24, 0.025, 0);
    cradleBase.receiveShadow = true;
    this.scene.add(cradleBase);

    const cradlePost = new THREE.Mesh(cradlePostGeo, cradleMat);
    cradlePost.position.set(-0.26, 0.19, 0);
    cradlePost.castShadow = !this.isSoftwareGl;
    cradlePost.receiveShadow = true;
    this.scene.add(cradlePost);

    const ringGeo = new THREE.RingGeometry(0.74, 0.76, 48);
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

    this.studioBay = buildBoundedWorkshopBay(WORLD_BOUNDS_CONFIGS.RADIAL_MOTOR, {
      enableShadows: !this.isSoftwareGl,
      includeInnerFloor: true,
      includeFloorGrid: true,
    });
    this.scene.add(this.studioBay.group);

    // Reusable Modular 5-Cylinder Star Radial-Piston Hydraulic Motor Assembly
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.motor = buildRadialPistonMotorAssembly({
      maxAnisotropy: maxAniso,
      enableShadows: !this.isSoftwareGl,
      standaloneMode: true,
    });
    this.syncMotorVisuals();
    this.scene.add(this.motor.rootGroup);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);
    this.requestRender();
  }

  private syncMotorVisuals(): void {
    this.motor.update(
      this.state.shaftAngleRad,
      this.state.motorRunning,
      this.state.cutawayOpen,
      this.state.direction === 'REVERSE_CHARGE',
      this.state.drainBlockedFault,
      this.state.b5PulseActive,
      this.state.flowValvePct,
    );
  }

  public applyControls(patch: {
    motorRunning?: boolean;
    direction?: RadialMotorDirection;
    cutawayOpen?: boolean;
    slowMotion?: boolean;
    flowValvePct?: number;
    drainBlockedFault?: boolean;
    selectedPartId?: RadialMotorPartId | null;
  }): void {
    if (patch.motorRunning !== undefined) this.state.motorRunning = patch.motorRunning;
    if (patch.direction !== undefined) this.state.direction = patch.direction;
    if (patch.cutawayOpen !== undefined) this.state.cutawayOpen = patch.cutawayOpen;
    if (patch.slowMotion !== undefined) this.state.slowMotion = patch.slowMotion;
    if (patch.flowValvePct !== undefined) this.state.flowValvePct = patch.flowValvePct;
    if (patch.drainBlockedFault !== undefined) {
      this.state.drainBlockedFault = patch.drainBlockedFault;
    }
    if (patch.selectedPartId !== undefined) {
      this.selectedPartId = patch.selectedPartId;
      this.motor.setSubPartHighlight(this.selectedPartId, this.hoveredPartId);
    }

    if (this.isSoftwareGl) {
      for (let i = 0; i < 12; i++) {
        this.state = stepRadialMotor(this.state, 0.08);
      }
      this.syncMotorVisuals();
      this.callbacks.onStateUpdate?.({ ...this.state });
    } else {
      this.syncMotorVisuals();
    }
    this.requestRender();
  }

  public focusPreset(preset: RadialMotorCameraPresetId): void {
    const p = RADIAL_MOTOR_CAMERA_PRESETS[preset];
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

  private pickPart(clientX: number, clientY: number): RadialMotorPartId | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const visibleInteractables = this.motor.interactables.filter((obj) => {
      let cur: THREE.Object3D | null = obj;
      while (cur) {
        if (!cur.visible) return false;
        cur = cur.parent;
      }
      return true;
    });
    const hits = this.raycaster.intersectObjects(visibleInteractables, false);
    for (const hit of hits) {
      const pid = hit.object.userData?.radialMotorPartId as
        | RadialMotorPartId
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
    this.motor.setSubPartHighlight(this.selectedPartId, this.hoveredPartId);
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
      this.motor.setSubPartHighlight(this.selectedPartId, this.hoveredPartId);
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
      this.motor.setSubPartHighlight(this.selectedPartId, null);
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

    const prevPressure = this.state.supplyPressureBar;
    const prevDrain = this.state.carterDrainBar;
    const prevRpm = this.state.rpm;

    this.state = stepRadialMotor(this.state, dt);
    this.syncMotorVisuals();

    const physicsChanging =
      Math.abs(this.state.supplyPressureBar - prevPressure) > 0.05 ||
      Math.abs(this.state.carterDrainBar - prevDrain) > 0.01 ||
      Math.abs(this.state.rpm - prevRpm) > 0.05 ||
      (!this.isSoftwareGl && this.state.motorRunning);

    if (physicsChanging && now - this.lastEmitMs >= 140) {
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
    this.motor.dispose();
    for (const g of this.studioGeos) g.dispose();
    for (const m of this.studioMats) m.dispose();
    this.envTexture.dispose();
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}

export { INITIAL_RADIAL_MOTOR_STATE };
