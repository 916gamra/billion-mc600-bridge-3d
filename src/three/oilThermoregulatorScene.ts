import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  OilThermoregulatorAssemblyHandle,
  buildOilThermoregulatorAssembly,
} from './assemblies/oilThermoregulatorAssembly';
import {
  INITIAL_OIL_THERMOREGULATOR_STATE,
  OilThermoregulatorCameraPresetId,
  OilThermoregulatorPartId,
  OilThermoregulatorState,
  OilThermoregulatorStepInputs,
  stepOilThermoregulator,
} from './assemblies/oilThermoregulatorState';
import {
  BoundedWorkshopBayHandle,
  WORLD_BOUNDS_CONFIGS,
  applyPrecisionOrbitControls,
  buildBoundedWorkshopBay,
} from './worldBounds';

export interface OilThermoregulatorHoverInfo {
  partId: OilThermoregulatorPartId;
  screenX: number;
  screenY: number;
}

export interface OilThermoregulatorSceneCallbacks {
  onSelectPart: (partId: OilThermoregulatorPartId | null) => void;
  onHoverPart: (info: OilThermoregulatorHoverInfo | null) => void;
  onStateUpdate?: (state: OilThermoregulatorState) => void;
  onWebglError?: (message: string) => void;
}

interface CameraGoal {
  position: THREE.Vector3;
  target: THREE.Vector3;
}

const THERMO_CAMERA_PRESETS: Record<
  OilThermoregulatorCameraPresetId,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  ISOMETRIC: { pos: [0.65, 1.35, 2.75], target: [0.35, 0.58, -0.1] },
  CUTAWAY_INTERNALS: { pos: [-0.28, 0.72, 1.72], target: [-0.42, 0.56, -0.02] },
  FLOAT_SAFETY: { pos: [-0.15, 1.05, 1.24], target: [-0.55, 0.74, 0.02] },
  COFFRET_380V: { pos: [-0.08, 1.15, 1.18], target: [-0.22, 1.04, 0.08] },
  FLEXIBLES_BARREL: { pos: [0.68, 1.32, -2.05], target: [0.62, 0.62, -0.25] },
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

export class OilThermoregulatorSceneController {
  private readonly container: HTMLElement;
  private readonly callbacks: OilThermoregulatorSceneCallbacks;
  private readonly isSoftwareGl: boolean;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: OrbitControls;
  private readonly envTexture: THREE.Texture;
  private readonly studioBay: BoundedWorkshopBayHandle;
  private readonly assembly: OilThermoregulatorAssemblyHandle;

  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNdc = new THREE.Vector2();

  private state: OilThermoregulatorState;
  private inputs: OilThermoregulatorStepInputs;
  private selectedPartId: OilThermoregulatorPartId | null = null;
  private hoveredPartId: OilThermoregulatorPartId | null = null;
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
    initialState: OilThermoregulatorState,
    callbacks: OilThermoregulatorSceneCallbacks,
  ) {
    this.container = container;
    this.state = { ...initialState };
    this.inputs = {
      powerOn: initialState.powerOn,
      cutawayOpen: initialState.cutawayOpen,
      setpointC: initialState.setpointC,
      lowOilFault: initialState.lowOilFault,
      bakeliteShearOverheat: initialState.bakeliteShearOverheat,
    };
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);
    this.lastWidth = width;
    this.lastHeight = height;

    try {
      this.renderer = new THREE.WebGLRenderer({
        antialias: !this.isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'WebGL context creation failed';
      callbacks.onWebglError?.(msg);
      throw err;
    }

    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    this.renderer.setSize(width, height, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    const boundsCfg = WORLD_BOUNDS_CONFIGS.OIL_THERMOREGULATOR;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b1017);
    this.scene.fog = new THREE.Fog(0x0b1017, boundsCfg.fogNear, boundsCfg.fogFar);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envTexture = pmrem.fromScene(roomEnv, 0.04).texture;
    this.scene.environment = this.envTexture;
    roomEnv.dispose();
    pmrem.dispose();

    const preset = THERMO_CAMERA_PRESETS.ISOMETRIC;
    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.05, 50);
    this.camera.position.set(...preset.pos);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(...preset.target);
    applyPrecisionOrbitControls(
      this.controls,
      this.camera,
      boundsCfg,
      this.isSoftwareGl,
      () => this.requestRender(),
    );
    this.controls.addEventListener('start', () => {
      this.cameraGoal = null;
    });
    this.controls.update();

    const hemiLight = new THREE.HemisphereLight(0xf1f5f9, 0x1e293b, 0.85);
    this.scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 2.2);
    keyLight.position.set(3.2, 4.4, 3.6);
    if (!this.isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.bias = -0.0005;
    }
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.9);
    rimLight.position.set(-3.0, 2.4, -2.8);
    this.scene.add(rimLight);

    this.studioBay = buildBoundedWorkshopBay(boundsCfg, {
      enableShadows: !this.isSoftwareGl,
      includeInnerFloor: true,
      includeFloorGrid: true,
    });
    this.scene.add(this.studioBay.group);

    this.assembly = buildOilThermoregulatorAssembly(
      this.renderer.capabilities.getMaxAnisotropy(),
      !this.isSoftwareGl,
    );
    this.scene.add(this.assembly.rootGroup);
    this.assembly.update(this.state);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.handlePointerDown);
    dom.addEventListener('pointermove', this.handlePointerMove);
    dom.addEventListener('pointerup', this.handlePointerUp);
    dom.addEventListener('pointerleave', this.handlePointerLeave);
    dom.addEventListener('webglcontextlost', this.handleContextLost);
    dom.addEventListener('webglcontextrestored', this.handleContextRestored);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.requestRender();
  }

  public applyControls(next: OilThermoregulatorStepInputs) {
    this.inputs = { ...next };
    const steps = this.isSoftwareGl ? 18 : 1;
    const stepDt = this.isSoftwareGl ? 0.25 : 0;
    for (let i = 0; i < steps; i++) {
      this.state = stepOilThermoregulator(this.state, this.inputs, stepDt);
    }
    this.assembly.update(this.state);
    this.callbacks.onStateUpdate?.({ ...this.state });
    this.requestRender();
  }

  public focusPreset(presetId: OilThermoregulatorCameraPresetId) {
    const p = THERMO_CAMERA_PRESETS[presetId];
    if (!p) return;
    this.cameraGoal = {
      position: new THREE.Vector3(...p.pos),
      target: new THREE.Vector3(...p.target),
    };
    this.requestRender();
  }

  public setSelectedPart(partId: OilThermoregulatorPartId | null) {
    this.selectedPartId = partId;
    this.assembly.setSubPartHighlight(this.selectedPartId, this.hoveredPartId);
    this.requestRender();
  }

  private afterDraw(cb: () => void) {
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

  private requestRender() {
    if (this.disposed) return;
    if (this.renderBusy) {
      this.renderDirty = true;
      return;
    }
    this.renderBusy = true;
    this.rafId = window.requestAnimationFrame(() => this.tick());
  }

  private tick = () => {
    if (this.disposed) return;
    this.renderDirty = false;

    const now = performance.now();
    const rawDt = Math.min(0.1, Math.max(0.001, (now - this.lastFrameMs) / 1000));
    this.lastFrameMs = now;
    const dt = this.isSoftwareGl ? 0.14 : rawDt;

    const prevTemp = this.state.oilTempC;
    const prevLevel = this.state.oilLevelNorm;
    const prevMode = this.state.mode;
    this.state = stepOilThermoregulator(this.state, this.inputs, dt);
    this.assembly.update(this.state);

    const physicsChanging =
      Math.abs(this.state.oilTempC - prevTemp) > 0.04 ||
      Math.abs(this.state.oilLevelNorm - prevLevel) > 0.002 ||
      this.state.mode !== prevMode ||
      (!this.isSoftwareGl && this.state.pumpRunning);

    if ((physicsChanging || now - this.lastEmitMs > 180) && now - this.lastEmitMs > 120) {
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
        const k = Math.min(1, rawDt * 7);
        this.camera.position.lerp(this.cameraGoal.position, k);
        this.controls.target.lerp(this.cameraGoal.target, k);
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
  };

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

  private pickPartAt(clientX: number, clientY: number): OilThermoregulatorPartId | null {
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
      const pid = h.object.userData.oilThermoregulatorPartId as
        | OilThermoregulatorPartId
        | undefined;
      if (pid) return pid;
    }
    return null;
  }

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.callbacks.onWebglError?.('تم فقدان سياق الرسوميات WebGL مؤقتاً.');
  };

  private handleContextRestored = () => {
    this.requestRender();
  };

  private handlePointerDown = (e: PointerEvent) => {
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
  };

  private handlePointerMove = (e: PointerEvent) => {
    const now = performance.now();
    if (now - this.lastHoverRaycastMs < 48) return;
    this.lastHoverRaycastMs = now;
    const hit = this.pickPartAt(e.clientX, e.clientY);
    if (hit !== this.hoveredPartId) {
      this.hoveredPartId = hit;
      this.assembly.setSubPartHighlight(this.selectedPartId, this.hoveredPartId);
      this.renderer.domElement.style.cursor = hit ? 'pointer' : 'grab';
      this.requestRender();
    }
    this.callbacks.onHoverPart(
      hit ? { partId: hit, screenX: e.clientX, screenY: e.clientY } : null,
    );
  };

  private handlePointerUp = (e: PointerEvent) => {
    const dist = Math.hypot(
      e.clientX - this.pointerDownPos.x,
      e.clientY - this.pointerDownPos.y,
    );
    if (dist > 6) return;
    const hit = this.pickPartAt(e.clientX, e.clientY);
    this.selectedPartId = hit;
    this.assembly.setSubPartHighlight(this.selectedPartId, this.hoveredPartId);
    this.callbacks.onSelectPart(hit);
    this.requestRender();
  };

  private handlePointerLeave = () => {
    if (this.hoveredPartId !== null) {
      this.hoveredPartId = null;
      this.assembly.setSubPartHighlight(this.selectedPartId, null);
      this.callbacks.onHoverPart(null);
      this.requestRender();
    }
  };

  public dispose() {
    if (this.disposed) return;
    this.disposed = true;
    if (this.rafId) window.cancelAnimationFrame(this.rafId);
    if (this.timeoutId) window.clearTimeout(this.timeoutId);
    this.resizeObserver.disconnect();
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    dom.removeEventListener('pointermove', this.handlePointerMove);
    dom.removeEventListener('pointerup', this.handlePointerUp);
    dom.removeEventListener('pointerleave', this.handlePointerLeave);
    dom.removeEventListener('webglcontextlost', this.handleContextLost);
    dom.removeEventListener('webglcontextrestored', this.handleContextRestored);
    this.controls.dispose();
    this.assembly.dispose();
    this.studioBay.dispose();
    this.envTexture.dispose();
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
