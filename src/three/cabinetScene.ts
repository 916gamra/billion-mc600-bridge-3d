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
  BATCH_SOURCE_LAYER,
  StaticBatchHandle,
  optimizeRigidSubtrees,
} from './staticBatcher';
import {
  CABINET_SCHEMA,
  CabinetSchema,
  CabinetWire,
  SignalCategory,
} from '../data/cabinetSchema';
import { CablingNode } from '../data/cablingDocument';
import { CablingEngine } from './cablingEngine';
import { HardwareBuildResult, buildCabinetHardware } from './hardwareBuilders';
import {
  BoundedWorkshopBayHandle,
  WORLD_BOUNDS_CONFIGS,
  applyPrecisionOrbitControls,
  buildBoundedWorkshopBay,
} from './worldBounds';

export type SelectionTarget =
  | { kind: 'component'; componentId: string }
  | { kind: 'pin'; componentId: string; pinId: string }
  | { kind: 'wire'; wireId: string }
  | { kind: 'node'; nodeId: string }
  | null;

export type CameraMode = '3D' | 'DRAFTING';

export type CameraPresetId =
  | 'OVERVIEW'
  | 'K_RELAYS'
  | 'CONTROL'
  | 'RELAY'
  | 'FIELD'
  | 'STRONG';

export interface SceneVisualState {
  selection: SelectionTarget;
  tracedWireIds: Set<string>;
  activeStepWireIds: Set<string>;
  primaryStepWireIds: Set<string>;
  categoryFilter: SignalCategory | 'ALL';
  componentFilter: string | null;
  showReferenceCabling: boolean;
  customWires: CabinetWire[];
  customNodes: CablingNode[];
  verifiedCustomWireIds: Set<string>;
  requireVerificationForSimulation: boolean;
  cameraMode: CameraMode;
  showDucts: boolean;
  showEmcOverlay: boolean;
  showPinLabels: boolean;
  vfdCoverOpen: boolean;
  simulationRunning: boolean;
  psuFaultActive: boolean;
}

export interface HoverInfo {
  target: SelectionTarget;
  screenX: number;
  screenY: number;
}

export interface CabinetSceneCallbacks {
  onSelect: (target: SelectionTarget) => void;
  onHover: (info: HoverInfo | null) => void;
  onWebglError?: (message: string) => void;
}

interface CameraGoal {
  position: THREE.Vector3;
  target: THREE.Vector3;
  orthoZoom: number;
}

const ORTHO_FRUSTUM_H = 12.2;

const PRESET_GOALS: Record<
  CameraPresetId,
  { pos: [number, number, number]; target: [number, number, number]; zoom: number }
> = {
  OVERVIEW: { pos: [0.35, -0.82, 22.8], target: [0.35, -1.25, 0.2], zoom: 0.54 },
  K_RELAYS: { pos: [-7.95, -0.22, 4.35], target: [-7.95, -0.22, 0.35], zoom: 2.35 },
  CONTROL: { pos: [-0.35, 0.78, 7.15], target: [-0.35, 0.78, 0.2], zoom: 1.85 },
  RELAY: { pos: [-0.35, -2.42, 5.15], target: [-0.35, -2.42, 0.2], zoom: 2.1 },
  FIELD: { pos: [-4.65, -1.85, 11.4], target: [-4.65, -2.08, 0.25], zoom: 1.0 },
  STRONG: { pos: [6.22, -0.18, 10.8], target: [6.22, -0.22, 0.25], zoom: 1.1 },
};


/**
 * Full Three.js scene controller for the BILLION H 485/140 — PORCHESON MC600AM + EK112T
 * 3D Armoire Digital Twin. Supports Perspective 3D + Orthographic Drafting modes,
 * software-WebGL safe render pacing, throttled raycasting, hardware LED energization,
 * and complete resource cleanup.
 */
export class CabinetSceneController {
  private readonly container: HTMLElement;
  private readonly schema: CabinetSchema;
  private readonly callbacks: CabinetSceneCallbacks;

  private readonly isSoftwareGl: boolean;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly perspCamera: THREE.PerspectiveCamera;
  private readonly orthoCamera: THREE.OrthographicCamera;
  private activeCamera: THREE.PerspectiveCamera | THREE.OrthographicCamera;
  private controls: OrbitControls;
  private disposeOrbitPrecision: (() => void) | null = null;

  private readonly hardware: HardwareBuildResult;
  private readonly staticBatches: StaticBatchHandle;
  private readonly cabling: CablingEngine;
  private readonly studioBay: BoundedWorkshopBayHandle;
  private readonly envTexture: THREE.Texture;

  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNdc = new THREE.Vector2();
  private readonly interactables: THREE.Object3D[] = [];

  private hoveredTarget: SelectionTarget = null;
  private visualState: SceneVisualState;
  private lastCustomWiresRef: CabinetWire[] | null = null;
  private lastCustomNodesRef: CablingNode[] | null = null;
  private cameraGoal: CameraGoal | null = null;

  private pointerDownPos = { x: 0, y: 0 };
  private lastHoverRaycastMs = 0;

  // Render scheduling state (coalesced on-demand + afterDraw pacing for software WebGL)
  private rafId = 0;
  private timeoutId = 0;
  private renderBusy = false;
  private renderDirty = false;
  private continuousActive = false;
  private lastFrameTimeMs = performance.now();
  private lastWidth = 0;
  private lastHeight = 0;
  private wasHidden = false;
  private disposed = false;

  private readonly resizeObserver: ResizeObserver;

  constructor(
    container: HTMLElement,
    initialState: SceneVisualState,
    callbacks: CabinetSceneCallbacks,
    schema: CabinetSchema = CABINET_SCHEMA,
  ) {
    this.container = container;
    this.schema = schema;
    this.callbacks = callbacks;
    this.visualState = initialState;

    this.isSoftwareGl = detectSoftwareWebGL();

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);
    this.lastWidth = width;
    this.lastHeight = height;

    this.renderer = createStudioWebGLRenderer({
      container,
      width,
      height,
      isSoftwareGl: this.isSoftwareGl,
      exposure: 1.08,
    });

    // Scene & Studio Environment Map
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x070a10);
    this.scene.fog = new THREE.Fog(
      0x070a10,
      WORLD_BOUNDS_CONFIGS.ARMOIRE.fogNear,
      WORLD_BOUNDS_CONFIGS.ARMOIRE.fogFar,
    );

    this.envTexture = attachStudioEnvironment(this.renderer, this.scene);

    // Cameras (Perspective 3D + Orthographic Engineering Drafting)
    const aspect = width / height;
    const ov = PRESET_GOALS.OVERVIEW;
    this.perspCamera = new THREE.PerspectiveCamera(42, aspect, 0.2, 160);
    this.perspCamera.position.set(ov.pos[0], ov.pos[1], ov.pos[2]);

    this.orthoCamera = new THREE.OrthographicCamera(
      (-ORTHO_FRUSTUM_H * aspect) / 2,
      (ORTHO_FRUSTUM_H * aspect) / 2,
      ORTHO_FRUSTUM_H / 2,
      -ORTHO_FRUSTUM_H / 2,
      0.2,
      160,
    );
    this.orthoCamera.position.set(ov.target[0], ov.target[1], 13.0);
    this.orthoCamera.zoom = 1.0;
    this.orthoCamera.updateProjectionMatrix();

    this.activeCamera =
      initialState.cameraMode === 'DRAFTING'
        ? this.orthoCamera
        : this.perspCamera;

    this.controls = this.createControls(this.activeCamera);

    // Balanced 3-Point Warm/Cool Studio Lighting Rig (1 shadow caster max)
    const hemiLight = new THREE.HemisphereLight(0xcbe2ff, 0x16202e, 0.88);
    this.scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff4e0, 1.42);
    keyLight.position.set(5.5, 7.0, 10.5);
    if (!this.isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.left = -9;
      keyLight.shadow.camera.right = 9;
      keyLight.shadow.camera.top = 7;
      keyLight.shadow.camera.bottom = -7;
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 28;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x60a5fa, 0.55);
    rimLight.position.set(-8.5, -2.5, -5.0);
    this.scene.add(rimLight);

    // Bounded Architectural Studio Bay & Hardware
    this.studioBay = buildBoundedWorkshopBay(WORLD_BOUNDS_CONFIGS.ARMOIRE, {
      enableShadows: !this.isSoftwareGl,
      includeInnerFloor: true,
      includeFloorGrid: true,
      workshopFinish: true,
    });
    this.scene.add(this.studioBay.group);

    // Build Procedural Hardware & 90° Orthogonal Cabling Engine
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.hardware = buildCabinetHardware(this.schema, maxAniso);
    this.scene.add(this.hardware.cabinetGroup);

    // Instance repeated screws/terminals & batch static cabinet hardware while keeping pick proxies on layer 1
    this.raycaster.layers.enable(BATCH_SOURCE_LAYER);
    const cabinetExcludes = new Set<THREE.Object3D>([
      this.hardware.ductsGroup,
      this.hardware.emcZoneGroup,
      this.hardware.pinLabelsGroup,
      this.hardware.vfdCoverGroup,
    ]);
    for (const handle of this.hardware.componentHandles.values()) {
      for (const plunger of handle.contactorPlungers.values()) {
        cabinetExcludes.add(plunger.group);
      }
    }
    this.staticBatches = optimizeRigidSubtrees([
      { root: this.hardware.cabinetGroup, exclude: cabinetExcludes },
      { root: this.hardware.ductsGroup },
      { root: this.hardware.vfdCoverGroup },
    ]);

    this.cabling = new CablingEngine(this.schema);
    this.cabling.setCustomWires(
      initialState.customWires,
      initialState.customNodes,
    );
    this.lastCustomWiresRef = initialState.customWires;
    this.lastCustomNodesRef = initialState.customNodes;
    this.scene.add(this.cabling.rootGroup);

    // Populate dedicated raycast interactables array
    this.rebuildInteractables();

    if (!this.isSoftwareGl) {
      this.renderer.shadowMap.autoUpdate = false;
      this.renderer.shadowMap.needsUpdate = true;
      this.renderer.compile(this.scene, this.activeCamera);
    }

    this.applyState(initialState);
    this.bindEvents();

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    this.requestRender();
  }

  private createControls(
    camera: THREE.PerspectiveCamera | THREE.OrthographicCamera,
  ): OrbitControls {
    this.disposeOrbitPrecision?.();
    const ov = PRESET_GOALS.OVERVIEW;
    const ctrl = new OrbitControls(camera, this.renderer.domElement);
    ctrl.target.set(ov.target[0], ov.target[1], ov.target[2]);
    this.disposeOrbitPrecision = applyPrecisionOrbitControls(
      ctrl,
      camera,
      WORLD_BOUNDS_CONFIGS.ARMOIRE,
      this.isSoftwareGl,
      () => this.requestRender(),
    );
    ctrl.minZoom = 0.6;
    ctrl.maxZoom = 3.4;
    ctrl.enableRotate = camera === this.perspCamera;

    ctrl.addEventListener('start', () => {
      this.cameraGoal = null;
    });
    ctrl.update();
    return ctrl;
  }

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    dom.addEventListener('pointerup', this.onPointerUp);
    dom.addEventListener('pointermove', this.onPointerMove);
    dom.addEventListener('pointerleave', this.onPointerLeave);
    dom.addEventListener('webglcontextlost', this.onContextLost);
    dom.addEventListener('webglcontextrestored', this.onContextRestored);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
  }

  private onVisibilityChange = (): void => {
    if (!document.hidden && !this.disposed) {
      this.requestRender();
    }
  };

  private onContextLost = (e: Event): void => {
    e.preventDefault();
    this.callbacks.onWebglError?.('تم فقدان سياق الرسوميات WebGL مؤقتاً.');
  };

  private onContextRestored = (): void => {
    if (!this.isSoftwareGl) {
      this.renderer.shadowMap.needsUpdate = true;
    }
    this.requestRender();
  };

  private updatePointerNdc(event: PointerEvent): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private pickTarget(event: PointerEvent): SelectionTarget {
    this.updatePointerNdc(event);
    this.raycaster.setFromCamera(this.pointerNdc, this.activeCamera);
    const hits = this.raycaster.intersectObjects(this.interactables, false);
    if (hits.length === 0) return null;

    let bestWire: SelectionTarget = null;
    let bestComp: SelectionTarget = null;
    const minDist = hits[0].distance;

    for (const h of hits) {
      if (h.distance > minDist + 0.65) break;
      const ud = h.object.userData;
      if (ud.pickKind === 'node') {
        return {
          kind: 'node',
          nodeId: String(ud.nodeId),
        };
      }
      if (ud.pickKind === 'pin') {
        return {
          kind: 'pin',
          componentId: String(ud.componentId),
          pinId: String(ud.pinId),
        };
      }
      if (ud.pickKind === 'wire' && !bestWire) {
        bestWire = { kind: 'wire', wireId: String(ud.wireId) };
      }
      if (ud.pickKind === 'component' && !bestComp) {
        bestComp = { kind: 'component', componentId: String(ud.componentId) };
      }
    }

    return bestWire ?? bestComp;
  }

  private onPointerDown = (e: PointerEvent): void => {
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
  };

  private onPointerUp = (e: PointerEvent): void => {
    const dx = e.clientX - this.pointerDownPos.x;
    const dy = e.clientY - this.pointerDownPos.y;
    if (Math.hypot(dx, dy) > 6) return;
    const target = this.pickTarget(e);
    this.callbacks.onSelect(target);
  };

  private onPointerMove = (e: PointerEvent): void => {
    const now = performance.now();
    if (now - this.lastHoverRaycastMs < 55) return;
    this.lastHoverRaycastMs = now;

    const target = this.pickTarget(e);
    const changed = !targetsEqual(this.hoveredTarget, target);
    this.hoveredTarget = target;

    this.renderer.domElement.style.cursor = target ? 'pointer' : 'grab';

    if (target) {
      this.callbacks.onHover({
        target,
        screenX: e.clientX,
        screenY: e.clientY,
      });
    } else if (changed) {
      this.callbacks.onHover(null);
    }

    if (changed) {
      this.syncCablingAndHardwareState();
      this.requestRender();
    }
  };

  private onPointerLeave = (): void => {
    if (this.hoveredTarget !== null) {
      this.hoveredTarget = null;
      this.callbacks.onHover(null);
      this.syncCablingAndHardwareState();
      this.requestRender();
    }
  };

  private rebuildInteractables(): void {
    this.interactables.length = 0;
    this.interactables.push(...this.hardware.interactables);
    if (this.visualState.showReferenceCabling) {
      this.interactables.push(...this.cabling.referenceHitTargets);
    }
    this.interactables.push(...this.cabling.customHitTargets);
    this.interactables.push(...this.cabling.customNodeHitTargets);
  }

  public applyState(next: SceneVisualState): void {
    const prevMode = this.visualState.cameraMode;
    const prevShowRef = this.visualState.showReferenceCabling;
    this.visualState = next;

    let interactablesDirty = prevShowRef !== next.showReferenceCabling;
    if (
      this.lastCustomWiresRef !== next.customWires ||
      this.lastCustomNodesRef !== next.customNodes
    ) {
      this.cabling.setCustomWires(next.customWires, next.customNodes);
      this.lastCustomWiresRef = next.customWires;
      this.lastCustomNodesRef = next.customNodes;
      interactablesDirty = true;
    }
    if (interactablesDirty) {
      this.rebuildInteractables();
    }

    const prevShowDucts = this.hardware.ductsGroup.visible;
    const prevVfdCover = this.hardware.vfdCoverGroup.visible;

    this.hardware.ductsGroup.visible = next.showDucts;
    this.hardware.emcZoneGroup.visible = next.showEmcOverlay;
    this.hardware.pinLabelsGroup.visible = next.showPinLabels;
    this.hardware.vfdCoverGroup.visible = !next.vfdCoverOpen;

    if (
      !this.isSoftwareGl &&
      (interactablesDirty ||
        prevShowDucts !== this.hardware.ductsGroup.visible ||
        prevVfdCover !== this.hardware.vfdCoverGroup.visible)
    ) {
      this.renderer.shadowMap.needsUpdate = true;
    }

    if (prevMode !== next.cameraMode) {
      this.switchCameraMode(next.cameraMode);
    }

    this.syncCablingAndHardwareState();
    this.updateContinuousDemand();
    this.requestRender();
  }

  private switchCameraMode(mode: CameraMode): void {
    const prevTarget = this.controls.target.clone();
    const ov = PRESET_GOALS.OVERVIEW;
    this.controls.dispose();

    if (mode === 'DRAFTING') {
      this.orthoCamera.position.set(prevTarget.x, prevTarget.y, 13.0);
      this.orthoCamera.lookAt(prevTarget);
      this.orthoCamera.zoom = 1.0;
      this.orthoCamera.updateProjectionMatrix();
      this.activeCamera = this.orthoCamera;
    } else {
      this.perspCamera.position.set(ov.pos[0], ov.pos[1], ov.pos[2]);
      this.perspCamera.lookAt(prevTarget);
      this.activeCamera = this.perspCamera;
    }

    this.controls = this.createControls(this.activeCamera);
    this.controls.target.copy(prevTarget);
    this.controls.update();
    this.cameraGoal = null;
  }

  public focusPreset(preset: CameraPresetId): void {
    const p = PRESET_GOALS[preset];
    if (this.visualState.cameraMode === 'DRAFTING') {
      this.cameraGoal = {
        position: new THREE.Vector3(p.target[0], p.target[1], 13.0),
        target: new THREE.Vector3(p.target[0], p.target[1], p.target[2]),
        orthoZoom: p.zoom,
      };
    } else {
      this.cameraGoal = {
        position: new THREE.Vector3(p.pos[0], p.pos[1], p.pos[2]),
        target: new THREE.Vector3(p.target[0], p.target[1], p.target[2]),
        orthoZoom: p.zoom,
      };
    }
    this.updateContinuousDemand();
    this.requestRender();
  }

  public focusComponent(componentId: string): void {
    const presetMap: Record<string, CameraPresetId> = {
      relays_k_bank: 'K_RELAYS',
      mc600am: 'CONTROL',
      ek112t: 'RELAY',
      lrs350_24: 'FIELD',
      heater_contactors: 'FIELD',
      power_valves: 'STRONG',
      dpx3_160: 'STRONG',
      repartiteur_4p: 'STRONG',
      billion_machine: 'OVERVIEW',
    };
    this.focusPreset(presetMap[componentId] ?? 'OVERVIEW');
  }

  private syncCablingAndHardwareState(): void {
    const {
      selection,
      tracedWireIds,
      activeStepWireIds,
      primaryStepWireIds,
      categoryFilter,
      componentFilter,
      showReferenceCabling,
      customWires,
      verifiedCustomWireIds,
      requireVerificationForSimulation,
    } = this.visualState;

    const selectedWireId = selection?.kind === 'wire' ? selection.wireId : null;
    const hoveredWireId =
      this.hoveredTarget?.kind === 'wire' ? this.hoveredTarget.wireId : null;
    const selectedNodeId = selection?.kind === 'node' ? selection.nodeId : null;
    const hoveredNodeId =
      this.hoveredTarget?.kind === 'node' ? this.hoveredTarget.nodeId : null;

    this.cabling.applyState({
      selectedWireId,
      hoveredWireId,
      selectedNodeId,
      hoveredNodeId,
      tracedWireIds,
      activeStepWireIds,
      primaryStepWireIds,
      categoryFilter,
      componentFilter,
      showReferenceCabling,
      verifiedCustomWireIds,
      requireVerificationForSimulation,
    });

    this.container.dataset.activePulseWires = String(
      this.cabling.getAnimatedPulseWireCount(),
    );
    this.container.dataset.customWiresCount = String(customWires.length);
    this.container.dataset.activeNodesCount = String(
      this.cabling.getVisibleNodeCount(),
    );

    const hasSimulation = activeStepWireIds.size > 0;
    const energizedPinKeys = new Set<string>();
    const primaryPinKeys = new Set<string>();
    if (showReferenceCabling) {
      for (const w of this.schema.wires) {
        const fk = `${w.from[0]}::${w.from[1]}`;
        const tk = `${w.to[0]}::${w.to[1]}`;
        if (activeStepWireIds.has(w.id)) {
          energizedPinKeys.add(fk);
          energizedPinKeys.add(tk);
        }
        if (
          primaryStepWireIds.has(w.id) ||
          tracedWireIds.has(w.id) ||
          selectedWireId === w.id
        ) {
          primaryPinKeys.add(fk);
          primaryPinKeys.add(tk);
        }
      }
    }
    for (const cw of customWires) {
      const isAllowed =
        !requireVerificationForSimulation || verifiedCustomWireIds.has(cw.id);
      const fk = `${cw.from[0]}::${cw.from[1]}`;
      const tk = `${cw.to[0]}::${cw.to[1]}`;
      if (hasSimulation && isAllowed) {
        energizedPinKeys.add(fk);
        energizedPinKeys.add(tk);
      }
      if (selectedWireId === cw.id || tracedWireIds.has(cw.id)) {
        primaryPinKeys.add(fk);
        primaryPinKeys.add(tk);
      }
    }

    // Highlight components, EK112T internal relays, and Strong Power proportional coils/contactors
    for (const [compId, handle] of this.hardware.componentHandles) {
      const isSelected =
        selection?.kind === 'component' && selection.componentId === compId;
      const isHovered =
        this.hoveredTarget?.kind === 'component' &&
        this.hoveredTarget.componentId === compId;

      if (isSelected) {
        handle.bodyMaterial.emissive.set(handle.component.accent);
        handle.bodyMaterial.emissiveIntensity = 0.22;
      } else if (isHovered) {
        handle.bodyMaterial.emissive.set(handle.component.accent);
        handle.bodyMaterial.emissiveIntensity = 0.11;
      } else {
        handle.bodyMaterial.emissive.setHex(0x000000);
        handle.bodyMaterial.emissiveIntensity = 0;
      }

      const isStrongBay = handle.component.hardwareKind === 'STRONG_POWER';
      const isContactorBay = handle.component.hardwareKind === 'CONTACTORS';
      const isPsu = handle.component.hardwareKind === 'PSU';
      const psuFault = this.visualState.psuFaultActive;

      for (const [pinId, relayMat] of handle.relayCoilMaterials) {
        const key = `${compId}::${pinId}`;
        const isPrimary = !psuFault && primaryPinKeys.has(key);
        const active = !psuFault && (isPrimary || energizedPinKeys.has(key));

        const glowHex = isStrongBay
          ? pinId === 'pv_ol'
            ? 0xf59e0b
            : pinId === 'pv_ac_drive'
              ? 0xf43f5e
              : 0xc084fc
          : isContactorBay
            ? 0x3b82f6
            : 0x22c55e;

        relayMat.emissive.setHex(active ? glowHex : 0x000000);
        relayMat.emissiveIntensity = isPrimary
          ? isContactorBay
            ? 0.38
            : 0.72
          : active
            ? isContactorBay
              ? 0.24
              : 0.34
            : 0;

        const ledMat = handle.ledMeshes.get(pinId);
        if (ledMat && ledMat !== relayMat) {
          ledMat.emissive.setHex(active ? glowHex : 0x000000);
          ledMat.emissiveIntensity = isContactorBay
            ? active
              ? 0.32
              : 0
            : isPrimary
              ? 1.25
              : active
                ? 0.75
                : 0;
        }

        // Physical mechanical pull-in of the blue CJX2-3210 sliding plunger ("لسان الكونتاكتور")
        const plunger = handle.contactorPlungers.get(pinId);
        if (plunger) {
          plunger.targetZ = active ? plunger.pulledZ : plunger.restZ;
          if (pinId === 'km1_a1') {
            this.container.dataset.km1Pulled = active ? 'true' : 'false';
          } else if (pinId === 'km2_a1') {
            this.container.dataset.km2Pulled = active ? 'true' : 'false';
          }
        }
      }

      // Power & CPU status LEDs (LRS-350-24 switches green DC OK → red Overload Protection on fault_psu_overload)
      const powered = !psuFault && activeStepWireIds.size > 0;
      const dcOk = handle.ledMeshes.get('dc_ok');
      if (dcOk) {
        if (isPsu) {
          if (psuFault) {
            dcOk.color.setHex(0xf87171);
            dcOk.emissive.setHex(0xef4444);
            dcOk.emissiveIntensity = 1.65;
          } else {
            dcOk.color.setHex(0x4ade80);
            dcOk.emissive.setHex(0x22c55e);
            dcOk.emissiveIntensity = powered ? 1.35 : 0.95;
          }
        } else {
          dcOk.emissiveIntensity = psuFault ? 0.03 : powered ? 1.3 : 0.55;
        }
      }
      const cpuRun = handle.ledMeshes.get('cpu_run');
      if (cpuRun) {
        cpuRun.emissiveIntensity = psuFault ? 0.03 : powered ? 1.35 : 0.5;
      }
    }

    // Highlight pins & their status LEDs
    const psuFault = this.visualState.psuFaultActive;
    for (const [key, pinHandle] of this.hardware.pinHandles) {
      const isSelected =
        selection?.kind === 'pin' &&
        selection.componentId === pinHandle.componentId &&
        selection.pinId === pinHandle.pin.id;
      const isHovered =
        this.hoveredTarget?.kind === 'pin' &&
        this.hoveredTarget.componentId === pinHandle.componentId &&
        this.hoveredTarget.pinId === pinHandle.pin.id;
      const isPrimary = primaryPinKeys.has(key);
      const isEnergized = energizedPinKeys.has(key);
      const isMc = pinHandle.componentId === 'mc600am';

      if (isSelected) {
        pinHandle.material.emissive.setHex(0xffffff);
        pinHandle.material.emissiveIntensity = 0.75;
        pinHandle.mesh.scale.setScalar(1.38);
      } else if (isHovered || isPrimary) {
        pinHandle.material.emissive.copy(pinHandle.material.color);
        pinHandle.material.emissiveIntensity = 0.55;
        pinHandle.mesh.scale.setScalar(1.22);
      } else {
        pinHandle.material.emissive.setHex(0x000000);
        pinHandle.material.emissiveIntensity = 0;
        pinHandle.mesh.scale.setScalar(1.0);
      }

      if (psuFault && isMc) {
        pinHandle.ledMaterial.color.setHex(0x1e293b);
        pinHandle.ledMaterial.emissive.setHex(0x000000);
        pinHandle.ledMaterial.emissiveIntensity = 0;
      } else if (isPrimary) {
        pinHandle.ledMaterial.color.setHex(isMc ? 0xf87171 : 0x4ade80);
        pinHandle.ledMaterial.emissive.setHex(isMc ? 0xef4444 : 0x22c55e);
        pinHandle.ledMaterial.emissiveIntensity = isMc ? 1.65 : 1.25;
      } else if (isEnergized) {
        pinHandle.ledMaterial.color.setHex(isMc ? 0xfb923c : 0xfacc15);
        pinHandle.ledMaterial.emissive.setHex(isMc ? 0xf97316 : 0xeab308);
        pinHandle.ledMaterial.emissiveIntensity = isMc ? 1.0 : 0.7;
      } else if (
        pinHandle.componentId === 'ek112t' &&
        pinHandle.pin.code === 'X10'
      ) {
        pinHandle.ledMaterial.color.setHex(0xef4444);
        pinHandle.ledMaterial.emissive.setHex(0xef4444);
        pinHandle.ledMaterial.emissiveIntensity = psuFault ? 0.08 : 0.65;
      } else {
        pinHandle.ledMaterial.color.setHex(0x334155);
        pinHandle.ledMaterial.emissive.setHex(0x000000);
        pinHandle.ledMaterial.emissiveIntensity = 0;
      }
    }
  }

  private updateContinuousDemand(): void {
    const hasPulses = this.cabling.getAnimatedPulseWireCount() > 0;
    this.continuousActive = hasPulses || this.cameraGoal !== null;
  }

  private handleResize(): void {
    if (this.disposed) return;
    const rawW = this.container.clientWidth;
    const rawH = this.container.clientHeight;
    if (rawW <= 0 || rawH <= 0) {
      this.wasHidden = true;
      return;
    }
    const restoredFromHidden = this.wasHidden;
    this.wasHidden = false;
    const width = rawW;
    const height = rawH;
    if (width === this.lastWidth && height === this.lastHeight) {
      if (restoredFromHidden) this.requestRender();
      return;
    }
    this.lastWidth = width;
    this.lastHeight = height;
    const aspect = width / height;

    this.perspCamera.aspect = aspect;
    this.perspCamera.updateProjectionMatrix();

    this.orthoCamera.left = (-ORTHO_FRUSTUM_H * aspect) / 2;
    this.orthoCamera.right = (ORTHO_FRUSTUM_H * aspect) / 2;
    this.orthoCamera.top = ORTHO_FRUSTUM_H / 2;
    this.orthoCamera.bottom = -ORTHO_FRUSTUM_H / 2;
    this.orthoCamera.updateProjectionMatrix();

    this.renderer.setSize(width, height, false);
    if (!this.renderBusy) {
      this.controls.update();
      this.renderer.render(this.scene, this.activeCamera);
    }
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
    const dt = Math.min(Math.max((now - this.lastFrameTimeMs) / 1000, 0.001), 0.1);
    this.lastFrameTimeMs = now;

    let cameraMoving = false;
    if (this.cameraGoal) {
      const lambda = 7.5;
      this.activeCamera.position.x = THREE.MathUtils.damp(
        this.activeCamera.position.x,
        this.cameraGoal.position.x,
        lambda,
        dt,
      );
      this.activeCamera.position.y = THREE.MathUtils.damp(
        this.activeCamera.position.y,
        this.cameraGoal.position.y,
        lambda,
        dt,
      );
      this.activeCamera.position.z = THREE.MathUtils.damp(
        this.activeCamera.position.z,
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

      if (this.activeCamera === this.orthoCamera) {
        this.orthoCamera.zoom = THREE.MathUtils.damp(
          this.orthoCamera.zoom,
          this.cameraGoal.orthoZoom,
          lambda,
          dt,
        );
        this.orthoCamera.updateProjectionMatrix();
      }

      const posDist = this.activeCamera.position.distanceTo(
        this.cameraGoal.position,
      );
      const tgtDist = this.controls.target.distanceTo(this.cameraGoal.target);
      if (posDist < 0.025 && tgtDist < 0.025) {
        this.activeCamera.position.copy(this.cameraGoal.position);
        this.controls.target.copy(this.cameraGoal.target);
        this.cameraGoal = null;
      } else {
        cameraMoving = true;
      }
    }

    // Smooth mechanical pull-in / release animation for KM1/KM2 CJX2-3210 blue plungers
    let plungerMoving = false;
    for (const handle of this.hardware.componentHandles.values()) {
      for (const plunger of handle.contactorPlungers.values()) {
        const diff = plunger.targetZ - plunger.group.position.z;
        if (Math.abs(diff) > 0.0015) {
          plunger.group.position.z = THREE.MathUtils.damp(
            plunger.group.position.z,
            plunger.targetZ,
            16,
            dt,
          );
          if (Math.abs(plunger.targetZ - plunger.group.position.z) <= 0.0015) {
            plunger.group.position.z = plunger.targetZ;
          } else {
            plungerMoving = true;
          }
        }
      }
    }

    const controlsMoved = this.controls.update(this.isSoftwareGl ? undefined : dt);
    this.studioBay.syncCameraElevation(this.activeCamera.position.y);
    const pulsesActive = this.cabling.updatePulses(dt);
    if (!this.isSoftwareGl && plungerMoving) {
      this.renderer.shadowMap.needsUpdate = true;
    }
    this.renderer.render(this.scene, this.activeCamera);

    const needsNextFrame =
      this.renderDirty ||
      controlsMoved ||
      cameraMoving ||
      plungerMoving ||
      pulsesActive ||
      this.continuousActive;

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

    this.disposeOrbitPrecision?.();
    this.disposeOrbitPrecision = null;
    this.controls.dispose();
    this.studioBay.dispose();
    this.cabling.dispose();
    this.staticBatches.dispose();
    this.hardware.dispose();
    disposeStudioEnvironment(this.envTexture);
    disposeStudioRenderer(this.renderer);
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}

function targetsEqual(a: SelectionTarget, b: SelectionTarget): boolean {
  if (a === b) return true;
  if (!a || !b || a.kind !== b.kind) return false;
  if (a.kind === 'wire' && b.kind === 'wire') return a.wireId === b.wireId;
  if (a.kind === 'node' && b.kind === 'node') return a.nodeId === b.nodeId;
  if (a.kind === 'component' && b.kind === 'component') {
    return a.componentId === b.componentId;
  }
  if (a.kind === 'pin' && b.kind === 'pin') {
    return a.componentId === b.componentId && a.pinId === b.pinId;
  }
  return false;
}
