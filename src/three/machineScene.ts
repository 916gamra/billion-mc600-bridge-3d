import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  MACHINE_DIMENSIONS as D,
  MachineAssemblyGroupId,
  MachineCameraPresetId,
  MachinePartId,
  SafetyDoorsMode,
  findMachinePartById,
} from '../data/machineSchema';
import { MachineBuildResult, buildBillionMachine } from './machineBuilder';

export interface MachineSceneVisualState {
  selectedPartId: MachinePartId | null;
  doorsMode: SafetyDoorsMode;
  barrelCutaway: boolean;
  highlightGroup: MachineAssemblyGroupId | 'ALL';
}

export interface MachineHoverInfo {
  partId: MachinePartId;
  screenX: number;
  screenY: number;
}

export interface MachineSceneCallbacks {
  onSelectPart: (partId: MachinePartId | null) => void;
  onHoverPart: (info: MachineHoverInfo | null) => void;
  onWebglError?: (message: string) => void;
}

interface CameraGoal {
  position: THREE.Vector3;
  target: THREE.Vector3;
}

const MACHINE_CAMERA_PRESETS: Record<
  MachineCameraPresetId,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  ISOMETRIC: { pos: [-2.8, 5.1, 13.8], target: [0.0, 2.05, 0.0] },
  SIDE_MANUAL: { pos: [0.0, 2.25, 16.4], target: [0.0, 2.1, 0.0] },
  CLAMPING: { pos: [-2.65, 3.65, 7.6], target: [-2.85, 2.55, 0.0] },
  INJECTION: { pos: [4.25, 3.75, 7.2], target: [3.35, 2.75, 0.0] },
  HYDRAULIC: { pos: [0.4, 1.95, 8.8], target: [0.25, 1.05, 0.25] },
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
 * Isolated Three.js scene controller for the BILLION H 485/140 3D Machine Digital Twin.
 * Supports 360° orbit inspection, damped engineering camera presets, safety door & barrel
 * cutaway controls, throttled raycasting, software-WebGL pacing, and full GPU disposal.
 */
export class MachineSceneController {
  private readonly container: HTMLElement;
  private readonly callbacks: MachineSceneCallbacks;
  private readonly isSoftwareGl: boolean;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: OrbitControls;
  private readonly envTexture: THREE.Texture;
  private readonly machine: MachineBuildResult;

  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNdc = new THREE.Vector2();

  private visualState: MachineSceneVisualState;
  private hoveredPartId: MachinePartId | null = null;
  private cameraGoal: CameraGoal | null = null;

  private pointerDownPos = { x: 0, y: 0 };
  private lastHoverRaycastMs = 0;

  private rafId = 0;
  private timeoutId = 0;
  private renderBusy = false;
  private renderDirty = false;
  private lastFrameTimeMs = performance.now();
  private lastWidth = 0;
  private lastHeight = 0;
  private disposed = false;

  private readonly resizeObserver: ResizeObserver;

  constructor(
    container: HTMLElement,
    initialState: MachineSceneVisualState,
    callbacks: MachineSceneCallbacks,
  ) {
    this.container = container;
    this.visualState = initialState;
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
    this.renderer.toneMappingExposure = 1.08;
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

    // Industrial Studio Scene + RoomEnvironment IBL
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0d1219);
    this.scene.fog = new THREE.FogExp2(0x0d1219, 0.014);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envTexture = pmrem.fromScene(roomEnv, 0.04).texture;
    this.scene.environment = this.envTexture;
    roomEnv.dispose();
    pmrem.dispose();

    // Camera & OrbitControls
    const iso = MACHINE_CAMERA_PRESETS.ISOMETRIC;
    this.camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 120);
    this.camera.position.set(iso.pos[0], iso.pos[1], iso.pos[2]);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(iso.target[0], iso.target[1], iso.target[2]);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.07;
    this.controls.minDistance = 4.2;
    this.controls.maxDistance = 28;
    this.controls.maxPolarAngle = Math.PI * 0.495; // Prevent camera dipping below floor y = 0
    this.controls.minPolarAngle = 0.14;
    this.controls.screenSpacePanning = true;
    this.controls.addEventListener('start', () => {
      this.cameraGoal = null;
    });
    this.controls.addEventListener('change', () => {
      this.requestRender();
    });
    this.controls.update();

    // Three-Point Industrial Studio Lighting Rig (1 shadow caster max)
    const hemiLight = new THREE.HemisphereLight(0xd4e6ff, 0x1a2330, 0.92);
    this.scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff3de, 1.55);
    keyLight.position.set(7.5, 11.5, 9.5);
    if (!this.isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.left = -9.5;
      keyLight.shadow.camera.right = 9.5;
      keyLight.shadow.camera.top = 7.5;
      keyLight.shadow.camera.bottom = -4.5;
      keyLight.shadow.camera.near = 2;
      keyLight.shadow.camera.far = 32;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.025;
    }
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x60a5fa, 0.62);
    rimLight.position.set(-9.5, 5.0, -8.5);
    this.scene.add(rimLight);

    // Build complete BILLION H 485/140 3D Machine
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.machine = buildBillionMachine(maxAniso, !this.isSoftwareGl);
    this.scene.add(this.machine.rootGroup);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.applyState(initialState);
    this.bindEvents();

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    this.requestRender();
  }

  /** Expose the 3 top-level kinematic groups for Phase 2 animation integration. */
  public getKinematicGroups() {
    return {
      baseGroup: this.machine.baseGroup,
      clampingGroup: this.machine.clampingGroup,
      injectionGroup: this.machine.injectionGroup,
      movingPlatenGroup: this.machine.movingPlatenGroup,
      toggleSubGroups: this.machine.toggleSubGroups,
      screwGroup: this.machine.screwGroup,
    };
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

  private updatePointerNdc(event: PointerEvent): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private pickPart(event: PointerEvent): MachinePartId | null {
    this.updatePointerNdc(event);
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.machine.interactables, false);
    for (const hit of hits) {
      if (!this.isEffectivelyVisible(hit.object)) continue;
      const pid = hit.object.userData.machinePartId as MachinePartId | undefined;
      if (pid) return pid;
    }
    return null;
  }

  private isEffectivelyVisible(obj: THREE.Object3D): boolean {
    let cur: THREE.Object3D | null = obj;
    while (cur) {
      if (!cur.visible) return false;
      cur = cur.parent;
    }
    return true;
  }

  private onPointerDown = (e: PointerEvent): void => {
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
  };

  private onPointerUp = (e: PointerEvent): void => {
    const dx = e.clientX - this.pointerDownPos.x;
    const dy = e.clientY - this.pointerDownPos.y;
    if (Math.hypot(dx, dy) > 6) return;
    const picked = this.pickPart(e);
    this.callbacks.onSelectPart(picked);
  };

  private onPointerMove = (e: PointerEvent): void => {
    const now = performance.now();
    if (now - this.lastHoverRaycastMs < 55) return;
    this.lastHoverRaycastMs = now;

    const partId = this.pickPart(e);
    const changed = partId !== this.hoveredPartId;
    this.hoveredPartId = partId;
    this.renderer.domElement.style.cursor = partId ? 'pointer' : 'grab';

    if (partId) {
      this.callbacks.onHoverPart({
        partId,
        screenX: e.clientX,
        screenY: e.clientY,
      });
    } else if (changed) {
      this.callbacks.onHoverPart(null);
    }

    if (changed) {
      this.syncVisualHighlights();
      this.requestRender();
    }
  };

  private onPointerLeave = (): void => {
    if (this.hoveredPartId !== null) {
      this.hoveredPartId = null;
      this.callbacks.onHoverPart(null);
      this.syncVisualHighlights();
      this.requestRender();
    }
  };

  public applyState(next: MachineSceneVisualState): void {
    this.visualState = next;

    // 1. Safety doors mode (Closed / Slid Open / Hidden)
    if (next.doorsMode === 'HIDDEN') {
      this.machine.safetyDoorsGroup.visible = false;
    } else {
      this.machine.safetyDoorsGroup.visible = true;
      const targetDoorX =
        next.doorsMode === 'OPEN' ? -1.35 + D.safetyDoorOpenShiftX : -1.35;
      this.machine.frontSafetyDoor.position.x = targetDoorX;
      this.machine.rearSafetyDoor.position.x = targetDoorX;
    }

    // 2. Barrel cutaway mode (reveals 3D helical Bakelite screw inside water-cooled barrel)
    this.machine.barrelFrontCutawayGroup.visible = !next.barrelCutaway;

    this.syncVisualHighlights();
    this.requestRender();
  }

  public focusPreset(preset: MachineCameraPresetId): void {
    const p = MACHINE_CAMERA_PRESETS[preset];
    this.cameraGoal = {
      position: new THREE.Vector3(p.pos[0], p.pos[1], p.pos[2]),
      target: new THREE.Vector3(p.target[0], p.target[1], p.target[2]),
    };
    this.requestRender();
  }

  private syncVisualHighlights(): void {
    const { selectedPartId, highlightGroup } = this.visualState;

    for (const [partId, handle] of this.machine.partHandles) {
      const spec = findMachinePartById(partId);
      const isSelected = partId === selectedPartId;
      const isHovered = partId === this.hoveredPartId;
      const isGroupHighlighted =
        highlightGroup !== 'ALL' && spec?.groupId === highlightGroup;

      for (let i = 0; i < handle.materials.length; i++) {
        const mat = handle.materials[i];
        const baseEmissive = handle.baseEmissiveHex[i];

        if (isSelected && spec) {
          mat.emissive.set(spec.accent);
          mat.emissiveIntensity = 0.28;
        } else if (isHovered && spec) {
          mat.emissive.set(spec.accent);
          mat.emissiveIntensity = 0.14;
        } else if (isGroupHighlighted && spec) {
          mat.emissive.set(spec.accent);
          mat.emissiveIntensity = 0.08;
        } else {
          mat.emissive.setHex(baseEmissive);
          mat.emissiveIntensity = baseEmissive !== 0 ? 0.28 : 0;
        }
      }
    }
  }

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
      this.timeoutId = window.setTimeout(cb, 80);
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
        this.timeoutId = window.setTimeout(cb, 80);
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
    const dt = Math.min((now - this.lastFrameTimeMs) / 1000, 0.1);
    this.lastFrameTimeMs = now;

    let cameraMoving = false;
    if (this.cameraGoal) {
      if (this.isSoftwareGl) {
        // Snap smoothly on software GL so camera presets arrive crisply without long SwiftShader loops
        this.camera.position.copy(this.cameraGoal.position);
        this.controls.target.copy(this.cameraGoal.target);
        this.cameraGoal = null;
      } else {
        const lambda = 7.5;
        this.camera.position.x = THREE.MathUtils.damp(
          this.camera.position.x,
          this.cameraGoal.position.x,
          lambda,
          dt,
        );
        this.camera.position.y = THREE.MathUtils.damp(
          this.camera.position.y,
          this.cameraGoal.position.y,
          lambda,
          dt,
        );
        this.camera.position.z = THREE.MathUtils.damp(
          this.camera.position.z,
          this.cameraGoal.position.z,
          lambda,
          dt,
        );
        this.controls.target.x = THREE.MathUtils.damp(
          this.controls.target.x,
          this.cameraGoal.target.x,
          lambda,
          dt,
        );
        this.controls.target.y = THREE.MathUtils.damp(
          this.controls.target.y,
          this.cameraGoal.target.y,
          lambda,
          dt,
        );
        this.controls.target.z = THREE.MathUtils.damp(
          this.controls.target.z,
          this.cameraGoal.target.z,
          lambda,
          dt,
        );

        const posDist = this.camera.position.distanceTo(this.cameraGoal.position);
        const tgtDist = this.controls.target.distanceTo(this.cameraGoal.target);
        if (posDist < 0.03 && tgtDist < 0.03) {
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

    const needsNextFrame = this.renderDirty || cameraMoving;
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
    this.machine.dispose();
    this.envTexture.dispose();
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
