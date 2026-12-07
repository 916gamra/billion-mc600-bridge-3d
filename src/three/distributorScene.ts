import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  DistributorAssemblyHandle,
  buildDistributorAssembly,
} from './assemblies/distributorAssembly';
import {
  DistributorCameraPresetId,
  DistributorPartId,
  DistributorState,
  INITIAL_DISTRIBUTOR_STATE,
  stepDistributorState,
} from './assemblies/distributorState';

export interface DistributorHoverInfo {
  partId: DistributorPartId;
  screenX: number;
  screenY: number;
}

export interface DistributorSceneCallbacks {
  onSelectPart: (partId: DistributorPartId | null) => void;
  onHoverPart: (info: DistributorHoverInfo | null) => void;
  onStateUpdate?: (state: DistributorState) => void;
  onWebglError?: (message: string) => void;
}

interface CameraGoal {
  position: THREE.Vector3;
  target: THREE.Vector3;
}

const DISTRIBUTOR_PRESETS: Record<
  DistributorCameraPresetId,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  ISOMETRIC: { pos: [0.15, 1.48, 3.05], target: [0.02, 0.48, 0.05] },
  SPOOL_CUTAWAY: { pos: [-0.72, 0.85, 1.72], target: [-0.78, 0.4, 0.05] },
  DIN_COILS: { pos: [-0.95, 1.12, 1.48], target: [-0.75, 0.5, 0.15] },
  CYLINDER_LOAD: { pos: [0.98, 0.92, 1.62], target: [0.82, 0.42, 0.06] },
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

export class DistributorSceneController {
  private readonly container: HTMLElement;
  private readonly callbacks: DistributorSceneCallbacks;
  private readonly isSoftwareGl: boolean;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: OrbitControls;
  private readonly envTexture: THREE.Texture;
  private readonly assembly: DistributorAssemblyHandle;
  private readonly studioGeos: THREE.BufferGeometry[] = [];
  private readonly studioMats: THREE.Material[] = [];

  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNdc = new THREE.Vector2();

  private state: DistributorState;
  private selectedPartId: DistributorPartId | null = null;
  private hoveredPartId: DistributorPartId | null = null;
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
    initialState: DistributorState,
    callbacks: DistributorSceneCallbacks,
  ) {
    this.container = container;
    this.state = {
      ...initialState,
      bankStationCommands: [...initialState.bankStationCommands],
    };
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

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envTexture = pmrem.fromScene(roomEnv, 0.04).texture;
    this.scene.environment = this.envTexture;
    roomEnv.dispose();
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight(0xe2e8f0, 0x1e293b, 0.85);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
    keyLight.position.set(2.8, 4.5, 3.6);
    if (!this.isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.bias = -0.0004;
    }
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 1.0);
    rimLight.position.set(-3.2, 2.6, -2.8);
    this.scene.add(rimLight);

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.05, 60);
    this.camera.position.set(...DISTRIBUTOR_PRESETS.ISOMETRIC.pos);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.09;
    this.controls.minDistance = 0.8;
    this.controls.maxDistance = 8.0;
    this.controls.maxPolarAngle = Math.PI * 0.49;
    this.controls.target.set(...DISTRIBUTOR_PRESETS.ISOMETRIC.target);
    this.controls.update();

    const floorGeo = new THREE.PlaneGeometry(14, 14);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x101722,
      roughness: 0.9,
      metalness: 0.1,
    });
    this.studioGeos.push(floorGeo);
    this.studioMats.push(floorMat);
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.125;
    floor.receiveShadow = !this.isSoftwareGl;
    this.scene.add(floor);

    const grid = new THREE.GridHelper(10, 20, 0x1e293b, 0x151e2c);
    grid.position.y = -0.12;
    this.scene.add(grid);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.assembly = buildDistributorAssembly(maxAniso, !this.isSoftwareGl);
    this.scene.add(this.assembly.rootGroup);
    this.assembly.update(this.state);

    this.bindEvents();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    this.requestRender();
  }

  private bindEvents() {
    const el = this.renderer.domElement;
    el.addEventListener('pointerdown', this.onPointerDown);
    el.addEventListener('pointermove', this.onPointerMove);
    el.addEventListener('pointerup', this.onPointerUp);
    el.addEventListener('pointerleave', this.onPointerLeave);
    this.controls.addEventListener('change', this.onControlsChange);
  }

  private unbindEvents() {
    const el = this.renderer.domElement;
    el.removeEventListener('pointerdown', this.onPointerDown);
    el.removeEventListener('pointermove', this.onPointerMove);
    el.removeEventListener('pointerup', this.onPointerUp);
    el.removeEventListener('pointerleave', this.onPointerLeave);
    this.controls.removeEventListener('change', this.onControlsChange);
  }

  private onControlsChange = () => {
    this.requestRender();
  };

  private onPointerDown = (e: PointerEvent) => {
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
    this.cameraGoal = null;
  };

  private onPointerLeave = () => {
    if (this.hoveredPartId !== null) {
      this.hoveredPartId = null;
      this.syncHighlights();
      this.callbacks.onHoverPart(null);
      this.requestRender();
    }
  };

  private raycastPart(clientX: number, clientY: number): DistributorPartId | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.assembly.interactables, false);
    for (const h of hits) {
      let cur: THREE.Object3D | null = h.object;
      let vis = true;
      while (cur) {
        if (!cur.visible) {
          vis = false;
          break;
        }
        cur = cur.parent;
      }
      if (!vis) continue;
      const pid = h.object.userData?.partId as DistributorPartId | undefined;
      if (pid) return pid;
    }
    return null;
  }

  private onPointerMove = (e: PointerEvent) => {
    const now = performance.now();
    if (now - this.lastHoverRaycastMs < 40) return;
    this.lastHoverRaycastMs = now;
    const pid = this.raycastPart(e.clientX, e.clientY);
    if (pid !== this.hoveredPartId) {
      this.hoveredPartId = pid;
      this.syncHighlights();
      this.requestRender();
    }
    if (pid) {
      this.callbacks.onHoverPart({ partId: pid, screenX: e.clientX, screenY: e.clientY });
      this.renderer.domElement.style.cursor = 'pointer';
    } else {
      this.callbacks.onHoverPart(null);
      this.renderer.domElement.style.cursor = 'grab';
    }
  };

  private onPointerUp = (e: PointerEvent) => {
    const dist = Math.hypot(
      e.clientX - this.pointerDownPos.x,
      e.clientY - this.pointerDownPos.y,
    );
    if (dist > 6) return;
    const pid = this.raycastPart(e.clientX, e.clientY);
    this.selectedPartId = pid;
    this.syncHighlights();
    this.callbacks.onSelectPart(pid);
    this.requestRender();
  };

  private syncHighlights() {
    for (const [partId, mats] of this.assembly.partMaterials) {
      const isSelected = partId === this.selectedPartId;
      const isHovered = partId === this.hoveredPartId;
      for (const m of mats) {
        if (isSelected) {
          m.emissive.setHex(0x0284c7);
          m.emissiveIntensity = 0.42;
        } else if (isHovered) {
          m.emissive.setHex(0x38bdf8);
          m.emissiveIntensity = 0.22;
        } else {
          m.emissive.setHex(0x000000);
          m.emissiveIntensity = 0;
        }
      }
    }
  }

  public applyControls(
    partial: Partial<DistributorState> & {
      selectedPartId?: DistributorPartId | null;
    },
  ) {
    const prevMode = this.state.mode;
    if ('selectedPartId' in partial) {
      this.selectedPartId = partial.selectedPartId ?? null;
      this.syncHighlights();
    }
    this.state = {
      ...this.state,
      ...partial,
      bankStationCommands: partial.bankStationCommands
        ? [...partial.bankStationCommands]
        : [...this.state.bankStationCommands],
    };
    if (partial.mode && partial.mode !== prevMode) {
      this.focusPreset('ISOMETRIC');
    }
    this.state = stepDistributorState(this.state, 0.016);
    this.assembly.update(this.state);
    this.callbacks.onStateUpdate?.(this.state);
    this.requestRender();
  }

  public focusPreset(preset: DistributorCameraPresetId) {
    const p =
      preset === 'ISOMETRIC' && this.state.mode === 'BANK_MULTI'
        ? { pos: [-0.08, 1.62, 3.45] as [number, number, number], target: [-0.05, 0.46, 0.05] as [number, number, number] }
        : DISTRIBUTOR_PRESETS[preset];
    this.cameraGoal = {
      position: new THREE.Vector3(...p.pos),
      target: new THREE.Vector3(...p.target),
    };
    this.requestRender();
  }

  private handleResize() {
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

  private isActivelyAnimating(): boolean {
    const s = this.state;
    if (this.cameraGoal) return true;
    if (s.mode === 'SINGLE_4_2') {
      const targetSpool =
        (s.singleCoilOn && s.faultType !== 'COIL_BURNT') || s.manualOverrideA ? 1 : -1;
      const spoolMoving = s.faultType !== 'SPOOL_JAMMED' && Math.abs(s.spoolPos - targetSpool) > 0.01;
      const cylTarget = s.spoolPos > 0.15 ? 1 : 0;
      const cylMoving = Math.abs(s.testCylinderPos - cylTarget) > 0.01;
      return spoolMoving || cylMoving;
    }
    if (s.mode === 'DOUBLE_4_3') {
      const wantA = (s.doubleCommand === 'L1_A' && s.faultType !== 'COIL_BURNT') || s.manualOverrideA;
      const wantB = (s.doubleCommand === 'L2_B' && s.faultType !== 'COIL_BURNT') || s.manualOverrideB;
      const targetSpool = wantA && !wantB ? -1 : wantB && !wantA ? 1 : 0;
      const spoolMoving = s.faultType !== 'SPOOL_JAMMED' && Math.abs(s.spoolPos - targetSpool) > 0.01;
      const cylMoving =
        (s.spoolPos < -0.25 && s.testCylinderPos < 0.99) ||
        (s.spoolPos > 0.25 && s.testCylinderPos > 0.01);
      return spoolMoving || cylMoving;
    }
    // BANK_MULTI
    if (s.autoCycleBank) return true;
    const cmds = s.bankStationCommands;
    const clampMoving =
      ((cmds[0] === 'A' || cmds[1] === 'A') && s.clampCylinderPos < 0.99) ||
      ((cmds[0] === 'B' || cmds[1] === 'B') && s.clampCylinderPos > 0.01);
    const injMoving =
      ((cmds[2] === 'A' || cmds[3] === 'A') && s.injectCylinderPos < 0.99) ||
      ((cmds[2] === 'B' || cmds[3] === 'B') && s.injectCylinderPos > 0.01);
    const ejMoving =
      (cmds[5] === 'A' && s.ejectCylinderPos < 0.99) ||
      (cmds[5] === 'B' && s.ejectCylinderPos > 0.01);
    return clampMoving || injMoving || ejMoving;
  }

  public requestRender() {
    if (this.disposed) return;
    if (this.renderBusy) {
      this.renderDirty = true;
      return;
    }
    if (!this.rafId && !this.timeoutId) {
      this.rafId = window.requestAnimationFrame(this.tick);
    }
  }

  private scheduleNextFrame() {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.timeoutId = window.setTimeout(() => {
        this.timeoutId = 0;
        this.rafId = window.requestAnimationFrame(this.tick);
      }, 48);
    } else {
      this.rafId = window.requestAnimationFrame(this.tick);
    }
  }

  private tick = () => {
    this.rafId = 0;
    if (this.disposed) return;

    this.renderBusy = true;
    this.renderDirty = false;
    try {
      const now = performance.now();
      const dt = Math.min(0.08, Math.max(0.005, (now - this.lastFrameMs) / 1000));
      this.lastFrameMs = now;

      let movedCamera = false;
      if (this.cameraGoal) {
        const alpha = Math.min(1, dt * 7.5);
        this.camera.position.lerp(this.cameraGoal.position, alpha);
        this.controls.target.lerp(this.cameraGoal.target, alpha);
        if (
          this.camera.position.distanceTo(this.cameraGoal.position) < 0.015 &&
          this.controls.target.distanceTo(this.cameraGoal.target) < 0.015
        ) {
          this.camera.position.copy(this.cameraGoal.position);
          this.controls.target.copy(this.cameraGoal.target);
          this.cameraGoal = null;
        }
        movedCamera = true;
      }

      const dampingChanged = this.controls.update();

      const prevState = this.state;
      this.state = stepDistributorState(this.state, dt);
      this.assembly.update(this.state);

      if (
        now - this.lastEmitMs > 90 ||
        prevState.spoolPos !== this.state.spoolPos ||
        prevState.statusArabic !== this.state.statusArabic
      ) {
        this.lastEmitMs = now;
        this.callbacks.onStateUpdate?.(this.state);
      }

      this.renderer.render(this.scene, this.camera);

      if (this.renderDirty || movedCamera || dampingChanged || this.isActivelyAnimating()) {
        this.scheduleNextFrame();
      }
    } finally {
      this.renderBusy = false;
    }
  };

  public dispose() {
    if (this.disposed) return;
    this.disposed = true;
    if (this.rafId) window.cancelAnimationFrame(this.rafId);
    if (this.timeoutId) window.clearTimeout(this.timeoutId);
    this.resizeObserver.disconnect();
    this.unbindEvents();
    this.controls.dispose();
    this.assembly.dispose();
    for (const g of this.studioGeos) g.dispose();
    for (const m of this.studioMats) m.dispose();
    this.envTexture.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

export { INITIAL_DISTRIBUTOR_STATE };
