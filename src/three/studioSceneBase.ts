import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  attachStudioEnvironment,
  createStudioWebGLRenderer,
  detectSoftwareWebGL,
  disposeStudioEnvironment,
  disposeStudioRenderer,
} from './webglUtils';
import {
  BoundedWorkshopBayHandle,
  WORLD_BOUNDS_CONFIGS,
  WorldBoundsConfig,
  applyPrecisionOrbitControls,
  buildBoundedWorkshopBay,
} from './worldBounds';

export interface StudioHoverInfo<TPartId extends string> {
  partId: TPartId;
  screenX: number;
  screenY: number;
}

export interface StudioSceneCallbacks<TState, TPartId extends string> {
  onSelectPart: (partId: TPartId | null) => void;
  onHoverPart: (info: StudioHoverInfo<TPartId> | null) => void;
  onStateUpdate?: (state: TState) => void;
  onWebglError?: (message: string) => void;
}

export interface CameraPresetCoords {
  pos: readonly [number, number, number];
  target: readonly [number, number, number];
}

export interface CameraGoal {
  position: THREE.Vector3;
  target: THREE.Vector3;
}

export interface StudioAssemblyAdapter<TState, TPartId extends string> {
  rootGroup: THREE.Group;
  interactables: THREE.Object3D[];
  partUserDataKey: string;
  updateVisuals: (state: TState, dtSec: number) => void;
  setHighlight: (selected: TPartId | null, hovered: TPartId | null) => void;
  dispose: () => void;
}

export interface StudioSceneOptions<
  TState,
  TPartId extends string,
  TPresetId extends string,
> {
  container: HTMLElement;
  initialState: TState;
  cloneState: (s: TState) => TState;
  callbacks: StudioSceneCallbacks<TState, TPartId>;
  boundsConfig: WorldBoundsConfig;
  presets: Record<TPresetId, CameraPresetCoords>;
  defaultPreset: TPresetId;
  cameraFov?: number;
  cameraFar?: number;
  exposure?: number;
  backgroundColor?: number;
  hemiColors?: readonly [number, number, number];
  keyLight?: {
    color: number;
    intensity: number;
    pos: readonly [number, number, number];
    shadowBounds?: readonly [number, number, number, number];
    shadowFar?: number;
    shadowBias?: number;
  };
  fillLight?: {
    color: number;
    intensity: number;
    pos: readonly [number, number, number];
  };
  hoverThrottleMs?: number;
  emitThrottleMs?: number;
  softwareGlDt?: number;
  setupBench?: (ctx: {
    scene: THREE.Scene;
    isSoftwareGl: boolean;
    trackGeo: <G extends THREE.BufferGeometry>(g: G) => G;
    trackMat: <M extends THREE.Material>(m: M) => M;
  }) => void;
  buildAssembly: (
    maxAniso: number,
    enableShadows: boolean,
  ) => StudioAssemblyAdapter<TState, TPartId>;
  stepState: (prev: TState, dtSec: number) => TState;
  isAnimActive: (prev: TState, next: TState, isSoftwareGl: boolean) => boolean;
}

/**
 * Shared Three.js Studio Scene Controller powering all standalone BILLION
 * sub-assembly studios (renderer lifecycle, bounded OrbitControls, software-WebGL
 * afterDraw cadence, ResizeObserver, damped camera presets, and raycast picking).
 */
export class StudioAssemblySceneController<
  TState,
  TPartId extends string,
  TPresetId extends string,
> {
  protected readonly container: HTMLElement;
  protected readonly callbacks: StudioSceneCallbacks<TState, TPartId>;
  protected readonly isSoftwareGl: boolean;
  protected readonly renderer: THREE.WebGLRenderer;
  protected readonly scene: THREE.Scene;
  protected readonly camera: THREE.PerspectiveCamera;
  protected readonly controls: OrbitControls;
  private readonly disposeOrbitPrecision: () => void;
  protected readonly envTexture: THREE.Texture;
  protected readonly studioBay: BoundedWorkshopBayHandle;
  protected readonly assembly: StudioAssemblyAdapter<TState, TPartId>;
  protected readonly studioGeos: THREE.BufferGeometry[] = [];
  protected readonly studioMats: THREE.Material[] = [];

  private readonly presets: Record<TPresetId, CameraPresetCoords>;
  private readonly stepStateFn: (prev: TState, dtSec: number) => TState;
  private readonly isAnimActiveFn: (
    prev: TState,
    next: TState,
    isSoftwareGl: boolean,
  ) => boolean;
  private readonly hoverThrottleMs: number;
  private readonly emitThrottleMs: number;
  private readonly softwareGlDt: number;

  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNdc = new THREE.Vector2();

  protected state: TState;
  protected selectedPartId: TPartId | null = null;
  protected hoveredPartId: TPartId | null = null;
  protected cameraGoal: CameraGoal | null = null;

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
  private wasHidden = false;
  private disposed = false;

  private readonly resizeObserver: ResizeObserver;

  constructor(opts: StudioSceneOptions<TState, TPartId, TPresetId>) {
    this.container = opts.container;
    this.state = opts.cloneState(opts.initialState);
    this.callbacks = opts.callbacks;
    this.presets = opts.presets;
    this.stepStateFn = opts.stepState;
    this.isAnimActiveFn = opts.isAnimActive;
    this.hoverThrottleMs = opts.hoverThrottleMs ?? 50;
    this.emitThrottleMs = opts.emitThrottleMs ?? 140;
    this.softwareGlDt = opts.softwareGlDt ?? 0.08;
    this.isSoftwareGl = detectSoftwareWebGL();

    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    this.lastWidth = width;
    this.lastHeight = height;

    try {
      this.renderer = createStudioWebGLRenderer({
        container: this.container,
        width,
        height,
        isSoftwareGl: this.isSoftwareGl,
        exposure: opts.exposure ?? 1.12,
        shadowMapType: THREE.PCFSoftShadowMap,
      });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'WebGL context creation failed';
      this.callbacks.onWebglError?.(msg);
      throw err;
    }
    this.renderer.domElement.style.touchAction = 'none';

    const bgHex = opts.backgroundColor ?? 0x0d1219;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(bgHex);
    this.scene.fog = new THREE.Fog(
      bgHex,
      opts.boundsConfig.fogNear,
      opts.boundsConfig.fogFar,
    );

    this.envTexture = attachStudioEnvironment(this.renderer, this.scene);

    const iso = this.presets[opts.defaultPreset];
    this.camera = new THREE.PerspectiveCamera(
      opts.cameraFov ?? 36,
      width / height,
      0.05,
      opts.cameraFar ?? 45,
    );
    this.camera.position.set(iso.pos[0], iso.pos[1], iso.pos[2]);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(iso.target[0], iso.target[1], iso.target[2]);
    this.disposeOrbitPrecision = applyPrecisionOrbitControls(
      this.controls,
      this.camera,
      opts.boundsConfig,
      this.isSoftwareGl,
      () => this.requestRender(),
    );
    this.controls.addEventListener('start', () => {
      this.cameraGoal = null;
    });
    this.controls.update();

    const [hSky, hGround, hInt] = opts.hemiColors ?? [0xdcebff, 0x1e293b, 1.05];
    this.scene.add(new THREE.HemisphereLight(hSky, hGround, hInt));

    const kl = opts.keyLight ?? {
      color: 0xfff4e2,
      intensity: 1.65,
      pos: [3.2, 4.4, 3.6],
    };
    const key = new THREE.DirectionalLight(kl.color, kl.intensity);
    key.position.set(kl.pos[0], kl.pos[1], kl.pos[2]);
    if (!this.isSoftwareGl) {
      key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      key.shadow.camera.near = 0.5;
      key.shadow.camera.far = kl.shadowFar ?? 14;
      const [sl, sr, st, sb] = kl.shadowBounds ?? [-3.4, 3.4, 2.6, -2.6];
      key.shadow.camera.left = sl;
      key.shadow.camera.right = sr;
      key.shadow.camera.top = st;
      key.shadow.camera.bottom = sb;
      key.shadow.bias = kl.shadowBias ?? -0.0005;
    }
    this.scene.add(key);

    const fl = opts.fillLight ?? {
      color: 0xbae6fd,
      intensity: 0.9,
      pos: [-3.0, 1.8, -2.5],
    };
    const fill = new THREE.DirectionalLight(fl.color, fl.intensity);
    fill.position.set(fl.pos[0], fl.pos[1], fl.pos[2]);
    this.scene.add(fill);

    if (opts.setupBench) {
      opts.setupBench({
        scene: this.scene,
        isSoftwareGl: this.isSoftwareGl,
        trackGeo: (g) => {
          this.studioGeos.push(g);
          return g;
        },
        trackMat: (m) => {
          this.studioMats.push(m);
          return m;
        },
      });
    }

    this.studioBay = buildBoundedWorkshopBay(opts.boundsConfig, {
      enableShadows: !this.isSoftwareGl,
      includeInnerFloor: true,
      includeFloorGrid: true,
    });
    this.scene.add(this.studioBay.group);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.assembly = opts.buildAssembly(maxAniso, !this.isSoftwareGl);
    this.assembly.updateVisuals(this.state, 0);
    this.scene.add(this.assembly.rootGroup);

    if (!this.isSoftwareGl) {
      this.renderer.shadowMap.autoUpdate = false;
      this.renderer.shadowMap.needsUpdate = true;
      this.renderer.compile(this.scene, this.camera);
    }

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    dom.addEventListener('pointerup', this.onPointerUp);
    dom.addEventListener('pointermove', this.onPointerMove);
    dom.addEventListener('pointerleave', this.onPointerLeave);
    dom.addEventListener('webglcontextlost', this.onContextLost);
    dom.addEventListener('webglcontextrestored', this.onContextRestored);
    document.addEventListener('visibilitychange', this.onVisibilityChange);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);
    this.requestRender();
  }

  public getState(): TState {
    return this.state;
  }

  public setSelectedPart(partId: TPartId | null): void {
    this.selectedPartId = partId;
    this.assembly.setHighlight(this.selectedPartId, this.hoveredPartId);
    this.requestRender();
  }

  public syncAfterStateChange(
    stepCountInSoftwareGl = 8,
    emitImmediately = false,
  ): void {
    if (this.isSoftwareGl && stepCountInSoftwareGl > 0) {
      for (let i = 0; i < stepCountInSoftwareGl; i++) {
        this.state = this.stepStateFn(this.state, this.softwareGlDt);
      }
      this.assembly.updateVisuals(this.state, this.softwareGlDt);
      this.callbacks.onStateUpdate?.(this.state);
    } else {
      this.assembly.updateVisuals(this.state, 0);
      if (emitImmediately) {
        this.callbacks.onStateUpdate?.(this.state);
      }
    }
    if (!this.isSoftwareGl) {
      this.renderer.shadowMap.needsUpdate = true;
    }
    this.requestRender();
  }

  protected setCameraGoal(coords: CameraPresetCoords): void {
    this.cameraGoal = {
      position: new THREE.Vector3(coords.pos[0], coords.pos[1], coords.pos[2]),
      target: new THREE.Vector3(
        coords.target[0],
        coords.target[1],
        coords.target[2],
      ),
    };
    this.requestRender();
  }

  public focusPreset(preset: TPresetId): void {
    const p = this.presets[preset];
    if (!p) return;
    this.setCameraGoal(p);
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
    this.cameraGoal = null;
  };

  private pickPart(clientX: number, clientY: number): TPartId | null {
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
    const key = this.assembly.partUserDataKey;
    for (const h of hits) {
      const pid = h.object.userData?.[key] as TPartId | undefined;
      if (pid) return pid;
    }
    return null;
  }

  private onPointerUp = (e: PointerEvent): void => {
    if (
      Math.hypot(
        e.clientX - this.pointerDownPos.x,
        e.clientY - this.pointerDownPos.y,
      ) > 6
    ) {
      return;
    }
    const hit = this.pickPart(e.clientX, e.clientY);
    this.selectedPartId = hit;
    this.assembly.setHighlight(this.selectedPartId, this.hoveredPartId);
    this.callbacks.onSelectPart(hit);
    this.requestRender();
  };

  private onPointerMove = (e: PointerEvent): void => {
    const now = performance.now();
    if (now - this.lastHoverRaycastMs < this.hoverThrottleMs) return;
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

  private onVisibilityChange = (): void => {
    if (!document.hidden && !this.disposed) {
      this.requestRender();
    }
  };

  private handleResize(): void {
    if (this.disposed) return;
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    if (width <= 0 || height <= 0) {
      this.wasHidden = true;
      return;
    }
    const restoredFromHidden = this.wasHidden;
    this.wasHidden = false;
    if (width === this.lastWidth && height === this.lastHeight) {
      if (restoredFromHidden) this.requestRender();
      return;
    }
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
    const rawDt = Math.min(Math.max((now - this.lastFrameMs) / 1000, 0.001), 0.1);
    this.lastFrameMs = now;
    const dt = this.isSoftwareGl ? this.softwareGlDt : rawDt;

    const prevState = this.state;
    this.state = this.stepStateFn(prevState, dt);
    this.assembly.updateVisuals(this.state, dt);

    const active = this.isAnimActiveFn(prevState, this.state, this.isSoftwareGl);
    if (active && now - this.lastEmitMs >= this.emitThrottleMs) {
      this.lastEmitMs = now;
      this.callbacks.onStateUpdate?.(this.state);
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

    const controlsMoved = this.controls.update(this.isSoftwareGl ? undefined : rawDt);
    this.studioBay.syncCameraElevation(this.camera.position.y);
    if (!this.isSoftwareGl && active) {
      this.renderer.shadowMap.needsUpdate = true;
    }
    this.renderer.render(this.scene, this.camera);

    const needsNextFrame =
      this.renderDirty ||
      controlsMoved ||
      cameraMoving ||
      (!this.isSoftwareGl && active);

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
    document.removeEventListener('visibilitychange', this.onVisibilityChange);

    this.disposeOrbitPrecision();
    this.controls.dispose();
    this.studioBay.dispose();
    this.assembly.dispose();
    for (const g of this.studioGeos) g.dispose();
    for (const m of this.studioMats) m.dispose();
    disposeStudioEnvironment(this.envTexture);
    disposeStudioRenderer(this.renderer);
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}

export function createEmissivePartHighlightSync<TPartId extends string>(
  partMaterials: Map<TPartId, THREE.MeshStandardMaterial[]>,
): (selected: TPartId | null, hovered: TPartId | null) => void {
  return (selected, hovered) => {
    for (const [partId, mats] of partMaterials) {
      const isSelected = partId === selected;
      const isHovered = partId === hovered;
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
  };
}

export { WORLD_BOUNDS_CONFIGS };
