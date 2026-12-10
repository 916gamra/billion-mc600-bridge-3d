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
  RigidSubtreeSpec,
  StaticBatchHandle,
  optimizeRigidSubtrees,
} from './staticBatcher';
import {
  MACHINE_DIMENSIONS as D,
  MachineAssemblyGroupId,
  MachineCameraPresetId,
  MachinePartId,
  SafetyDoorsMode,
  findMachinePartById,
} from '../data/machineSchema';
import {
  JunctionBoxId,
  findFieldSensorByXvCode,
} from '../data/machineSensorWiring';
import { MachineBuildResult, buildBillionMachine } from './machineBuilder';
import {
  BoundedWorkshopBayHandle,
  WORLD_BOUNDS_CONFIGS,
  applyPrecisionOrbitControls,
  buildBoundedWorkshopBay,
} from './worldBounds';
import {
  INITIAL_MACHINE_CONTROL_STATE,
  INITIAL_MACHINE_SNAPSHOT,
  MachineControlState,
  MachineKinematicSnapshot,
  solveHydroMechanicalClamping,
  stepMachineSimulation,
} from './machineKinematics';
import {
  INITIAL_LUBE_PUMP_STATE,
  LubePumpState,
  stepLubricationPump,
} from './assemblies/lubricationPumpState';
import { solveInjectionUnitKinematics } from './assemblies/injectionUnitKinematics';

export interface MachineSceneVisualState {
  selectedPartId: MachinePartId | null;
  selectedSensorXvCode?: string | null;
  doorsMode: SafetyDoorsMode;
  rearFrameVisible: boolean;
  barrelCutaway: boolean;
  showWiringHarness: boolean;
  highlightGroup: MachineAssemblyGroupId | 'ALL';
}

export interface MachineHoverInfo {
  partId: MachinePartId;
  screenX: number;
  screenY: number;
  isPreventivePlaque?: boolean;
  junctionBoxId?: JunctionBoxId;
  sensorXvCode?: string;
  workshopPropLabel?: string;
}

export interface MachineSceneCallbacks {
  onSelectPart: (partId: MachinePartId | null) => void;
  onSelectJunctionBox?: (boxId: JunctionBoxId, sensorXvCode?: string) => void;
  onHoverPart: (info: MachineHoverInfo | null) => void;
  onOpenPreventiveModal?: () => void;
  onTelemetryUpdate?: (
    control: MachineControlState,
    snapshot: MachineKinematicSnapshot,
  ) => void;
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
  ISOMETRIC: { pos: [0.6, 5.45, 18.6], target: [0.6, 1.85, 0.15] },
  SIDE_MANUAL: { pos: [0.6, 2.25, 17.8], target: [0.6, 2.1, 0.0] },
  CLAMPING: { pos: [-4.35, 3.05, 7.65], target: [-4.45, 2.48, 0.25] },
  INJECTION: { pos: [4.15, 3.38, 8.2], target: [3.68, 2.65, 0.12] },
  RADIAL_MOTOR: { pos: [7.55, 3.65, 2.65], target: [5.52, 2.74, 0.0] },
  HYDRAULIC: { pos: [2.35, 2.55, 8.9], target: [1.55, 1.02, 0.05] },
  JB_CLAMPING: { pos: [-3.95, 1.48, 3.25], target: [-4.08, 0.94, 1.04] },
  JB_INJECTION: { pos: [5.55, 2.42, 3.35], target: [5.75, 1.98, 1.02] },
  JB_HYDRAULIC: { pos: [0.35, 1.05, 3.38], target: [0.25, 0.72, 1.2] },
  JB_THERMAL: { pos: [-0.46, 1.06, -3.55], target: [-0.46, 0.84, -1.25] },
  JB_SOLENOIDS: { pos: [-1.65, 1.05, -4.05], target: [-1.65, 0.84, -1.26] },
  JB_POWER: { pos: [-3.22, 1.06, -3.75], target: [-3.22, 0.84, -1.26] },
};


/**
 * Isolated Three.js scene controller for the BILLION H 485/140 3D Machine Digital Twin.
 * Drives real-time Single V-Toggle + dual-cylinder kinematics, Bakelite Degassing,
 * nozzle/screw/ejector actuation, live manifold YV coil LEDs, and sensor indicators.
 */
export class MachineSceneController {
  private readonly container: HTMLElement;
  private readonly callbacks: MachineSceneCallbacks;
  private readonly isSoftwareGl: boolean;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: OrbitControls;
  private readonly disposeOrbitPrecision: () => void;
  private readonly envTexture: THREE.Texture;
  private readonly studioBay: BoundedWorkshopBayHandle;
  private readonly machine: MachineBuildResult;
  private readonly staticBatches: StaticBatchHandle;

  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNdc = new THREE.Vector2();

  private visualState: MachineSceneVisualState;
  private controlState: MachineControlState = { ...INITIAL_MACHINE_CONTROL_STATE };
  private snapshot: MachineKinematicSnapshot = { ...INITIAL_MACHINE_SNAPSHOT };
  private lubeState: LubePumpState = { ...INITIAL_LUBE_PUMP_STATE };
  private clapetOpenNorm = 1;

  private hoveredPartId: MachinePartId | null = null;
  private hoveredSensorXvCode: string | null = null;
  private readonly sensorObjectsByXv = new Map<string, THREE.Object3D[]>();
  private readonly selectedSensorBox = new THREE.Box3();
  private readonly hoveredSensorBox = new THREE.Box3();
  private readonly scratchSensorBox = new THREE.Box3();
  private readonly selectedSensorHelper: THREE.Box3Helper;
  private readonly hoveredSensorHelper: THREE.Box3Helper;
  private cameraGoal: CameraGoal | null = null;

  private pointerDownPos = { x: 0, y: 0 };
  private lastHoverRaycastMs = 0;
  private lastTelemetryEmitMs = 0;
  private lastTelemetryFingerprint = '';
  private internalControlsUpdate = false;

  private rafId = 0;
  private timeoutId = 0;
  private renderBusy = false;
  private renderDirty = false;
  private lastFrameTimeMs = performance.now();
  private lastWidth = 0;
  private lastHeight = 0;
  private wasHidden = false;
  private disposed = false;

  private readonly resizeObserver: ResizeObserver;

  constructor(
    container: HTMLElement,
    initialState: MachineSceneVisualState,
    callbacks: MachineSceneCallbacks,
    initialControl?: MachineControlState,
  ) {
    this.container = container;
    this.visualState = initialState;
    if (initialControl) {
      this.controlState = { ...initialControl };
    }
    this.callbacks = callbacks;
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

    // Dark Industrial Studio Scene + RoomEnvironment IBL
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x070a10);
    this.scene.fog = new THREE.Fog(
      0x070a10,
      WORLD_BOUNDS_CONFIGS.MACHINE.fogNear,
      WORLD_BOUNDS_CONFIGS.MACHINE.fogFar,
    );

    this.envTexture = attachStudioEnvironment(this.renderer, this.scene);

    // Camera & Calibrated Bounded OrbitControls (drone-freedom inside 52x50x24 hall with crisp depth precision)
    const iso = MACHINE_CAMERA_PRESETS.ISOMETRIC;
    this.camera = new THREE.PerspectiveCamera(38, width / height, 0.25, 130);
    this.camera.position.set(iso.pos[0], iso.pos[1], iso.pos[2]);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(iso.target[0], iso.target[1], iso.target[2]);
    this.disposeOrbitPrecision = applyPrecisionOrbitControls(
      this.controls,
      this.camera,
      WORLD_BOUNDS_CONFIGS.MACHINE,
      this.isSoftwareGl,
      () => {
        if (!this.internalControlsUpdate) {
          this.requestRender();
        }
      },
    );
    this.controls.addEventListener('start', () => {
      this.cameraGoal = null;
    });
    this.controls.update();

    // Three-Point Dark Industrial Studio Lighting Rig (1 crisp 2048px shadow caster max, subtle underside bounce)
    const hemiLight = new THREE.HemisphereLight(0xb8d0ee, 0x1f2b3f, 0.78);
    this.scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff2dc, 1.56);
    keyLight.position.set(7.5, 11.5, 9.5);
    if (!this.isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(2048, 2048);
      keyLight.shadow.camera.left = -9.5;
      keyLight.shadow.camera.right = 10.5;
      keyLight.shadow.camera.top = 7.5;
      keyLight.shadow.camera.bottom = -4.5;
      keyLight.shadow.camera.near = 4;
      keyLight.shadow.camera.far = 32;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.035;
    }
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x60a5fa, 0.58);
    rimLight.position.set(-9.5, 5.0, -8.5);
    this.scene.add(rimLight);

    // Bounded Architectural Workshop Enclosure (preserves textured machine floor on top)
    this.studioBay = buildBoundedWorkshopBay(WORLD_BOUNDS_CONFIGS.MACHINE, {
      enableShadows: !this.isSoftwareGl,
      includeInnerFloor: false,
      includeFloorGrid: false,
      stageCenter: [0.6, 0.0],
      workshopFinish: true,
    });
    this.scene.add(this.studioBay.group);

    // Build complete BILLION H 485/140 3D Machine
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.machine = buildBillionMachine(maxAniso, !this.isSoftwareGl);
    this.scene.add(this.machine.rootGroup);

    // Two-pass optimization (InstancedMesh for repeated fasteners/hardware + static merging per rigid subtree)
    // Source meshes remain on BATCH_SOURCE_LAYER (layer 1) as zero-draw raycast proxies.
    this.raycaster.layers.enable(BATCH_SOURCE_LAYER);
    const rigidSpecs: RigidSubtreeSpec[] = [
      {
        root: this.machine.baseGroup,
        exclude: new Set<THREE.Object3D>([
          this.machine.lubricationPump.rootGroup,
          this.machine.pumpShaftGroup,
          this.machine.safetyDoorsGroup,
          this.machine.rearEnclosureGroup,
          this.machine.doorCamSpoolGroup,
          this.machine.ad1WiperGroup,
          this.machine.ad2WiperGroup,
          this.machine.injectionReglettesAssembly.carriageRegletteGroup,
          this.machine.machinePipingAssembly.rootGroup,
          this.machine.machineSensorHarnessAssembly.rootGroup,
          this.machine.workshopLogistics.rootGroup,
        ]),
      },
      { root: this.machine.rearEnclosureGroup },
      { root: this.machine.frontSafetyDoor },
      { root: this.machine.rearSafetyDoor },
      {
        root: this.machine.movingPlatenGroup,
        exclude: new Set<THREE.Object3D>([
          this.machine.ejectorGroup,
          this.machine.movingMoldGroup,
        ]),
      },
      { root: this.machine.ejectorGroup },
      {
        root: this.machine.movingMoldGroup,
        exclude: new Set<THREE.Object3D>([
          this.machine.moldEjectorBatteryGroup,
          this.machine.ejectedBakelitePartGroup,
          ...this.machine.moldReturnSpringMeshes,
        ]),
      },
      { root: this.machine.moldEjectorBatteryGroup },
      { root: this.machine.fixedMoldGroup },
      { root: this.machine.carriageGroup },
      {
        root: this.machine.barrelGroup,
        exclude: new Set<THREE.Object3D>([
          this.machine.barrelFrontCutawayGroup,
          this.machine.meltCushionMesh,
        ]),
      },
      { root: this.machine.barrelFrontCutawayGroup },
      {
        root: this.machine.hopperGroup,
        exclude: new Set<THREE.Object3D>([this.machine.hopperPowderFillMesh]),
      },
      {
        root: this.machine.screwGroup,
        exclude: new Set<THREE.Object3D>([
          this.machine.clapetRingGroup,
          this.machine.clapetFlowMesh,
        ]),
      },
      {
        root: this.machine.injectionMotorSledGroup,
        exclude: new Set<THREE.Object3D>([this.machine.hydMotorGroup]),
      },
      { root: this.machine.workshopLogistics.rootGroup },
    ];

    const staticNamedRoots = new Set([
      'JunctionBox_JB-01',
      'JunctionBox_JB-02',
      'JunctionBox_JB-03',
      'JunctionBox_JB-04',
      'JunctionBox_JB-05',
      'JunctionBox_JB-06',
      'MassivePlungerCylinderHousing',
    ]);
    this.machine.rootGroup.traverse((obj) => {
      if (staticNamedRoots.has(obj.name)) {
        rigidSpecs.push({ root: obj });
      }
    });
    this.staticBatches = optimizeRigidSubtrees(rigidSpecs);

    // Index physical sensor hardware meshes by sensorXvCode (excluding 4m conduit harness tubes so the 3D reticle wraps only the sensor body!)
    const harnessRoot = this.machine.machineSensorHarnessAssembly.rootGroup;
    const isUnderHarness = (obj: THREE.Object3D): boolean => {
      let cur: THREE.Object3D | null = obj;
      while (cur) {
        if (cur === harnessRoot) return true;
        cur = cur.parent;
      }
      return false;
    };
    const fallbackHarnessByXv = new Map<string, THREE.Object3D[]>();
    for (const obj of this.machine.interactables) {
      const xv = obj.userData.sensorXvCode as string | undefined;
      if (!xv) continue;
      if (isUnderHarness(obj)) {
        const list = fallbackHarnessByXv.get(xv) ?? [];
        list.push(obj);
        fallbackHarnessByXv.set(xv, list);
      } else {
        const list = this.sensorObjectsByXv.get(xv) ?? [];
        list.push(obj);
        this.sensorObjectsByXv.set(xv, list);
      }
    }
    for (const [xv, list] of fallbackHarnessByXv) {
      if (!this.sensorObjectsByXv.has(xv)) {
        this.sensorObjectsByXv.set(xv, list);
      }
    }

    this.selectedSensorHelper = new THREE.Box3Helper(this.selectedSensorBox, 0x38bdf8);
    this.selectedSensorHelper.visible = false;
    this.selectedSensorHelper.frustumCulled = false;
    this.selectedSensorHelper.renderOrder = 20;
    this.scene.add(this.selectedSensorHelper);

    this.hoveredSensorHelper = new THREE.Box3Helper(this.hoveredSensorBox, 0xf59e0b);
    this.hoveredSensorHelper.visible = false;
    this.hoveredSensorHelper.frustumCulled = false;
    this.hoveredSensorHelper.renderOrder = 19;
    this.scene.add(this.hoveredSensorHelper);

    if (!this.isSoftwareGl) {
      this.renderer.shadowMap.autoUpdate = false;
      this.renderer.shadowMap.needsUpdate = true;
      this.renderer.compile(this.scene, this.camera);
    }

    this.applyState(initialState);
    this.applyControlState(this.controlState);
    this.bindEvents();

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    this.requestRender();
  }

  public getKinematicGroups() {
    return {
      baseGroup: this.machine.baseGroup,
      clampingGroup: this.machine.clampingGroup,
      injectionGroup: this.machine.injectionGroup,
      movingPlatenGroup: this.machine.movingPlatenGroup,
      plungerLockAssembly: this.machine.plungerLockAssembly,
      vToggleApproachAssembly: this.machine.vToggleApproachAssembly,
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

  private pickHit(
    event: PointerEvent,
  ): {
    partId: MachinePartId;
    isPreventivePlaque: boolean;
    junctionBoxId?: JunctionBoxId;
    sensorXvCode?: string;
    workshopPropLabel?: string;
  } | null {
    this.updatePointerNdc(event);
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.machine.interactables, false);
    for (const hit of hits) {
      if (!this.isEffectivelyVisible(hit.object)) continue;
      const pid = hit.object.userData.machinePartId as MachinePartId | undefined;
      if (pid) {
        const sensorXvCode = hit.object.userData.sensorXvCode as string | undefined;
        let junctionBoxId = hit.object.userData.junctionBoxId as
          | JunctionBoxId
          | undefined;
        if (!junctionBoxId && sensorXvCode) {
          junctionBoxId = findFieldSensorByXvCode(sensorXvCode)?.boxId;
        }
        return {
          partId: pid,
          isPreventivePlaque: Boolean(hit.object.userData.openPreventiveDoc),
          junctionBoxId,
          sensorXvCode,
          workshopPropLabel: hit.object.userData.workshopPropLabel as
            | string
            | undefined,
        };
      }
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
    const hit = this.pickHit(e);
    if (hit?.isPreventivePlaque && this.callbacks.onOpenPreventiveModal) {
      this.callbacks.onOpenPreventiveModal();
      return;
    }
    if (hit?.junctionBoxId && this.callbacks.onSelectJunctionBox) {
      this.callbacks.onSelectJunctionBox(hit.junctionBoxId, hit.sensorXvCode);
      return;
    }
    this.callbacks.onSelectPart(hit?.partId ?? null);
  };

  private onPointerMove = (e: PointerEvent): void => {
    const now = performance.now();
    if (now - this.lastHoverRaycastMs < 55) return;
    this.lastHoverRaycastMs = now;

    const hit = this.pickHit(e);
    const partId = hit?.partId ?? null;
    const sensorXvCode = hit?.sensorXvCode ?? null;
    const changed =
      partId !== this.hoveredPartId || sensorXvCode !== this.hoveredSensorXvCode;
    this.hoveredPartId = partId;
    this.hoveredSensorXvCode = sensorXvCode;
    this.renderer.domElement.style.cursor = partId ? 'pointer' : 'grab';

    if (hit) {
      this.callbacks.onHoverPart({
        partId: hit.partId,
        screenX: e.clientX,
        screenY: e.clientY,
        isPreventivePlaque: hit.isPreventivePlaque,
        junctionBoxId: hit.junctionBoxId,
        sensorXvCode: hit.sensorXvCode,
        workshopPropLabel: hit.workshopPropLabel,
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
    if (this.hoveredPartId !== null || this.hoveredSensorXvCode !== null) {
      this.hoveredPartId = null;
      this.hoveredSensorXvCode = null;
      this.callbacks.onHoverPart(null);
      this.syncVisualHighlights();
      this.requestRender();
    }
  };

  public applyState(next: MachineSceneVisualState): void {
    this.visualState = next;
    this.controlState = { ...this.controlState, doorsMode: next.doorsMode };

    // Safety doors visibility (CLOSED & OPEN visible, HIDDEN hidden)
    this.machine.safetyDoorsGroup.visible = next.doorsMode !== 'HIDDEN';

    // Independent Rear Charcoal Clamping Enclosure visibility
    this.machine.rearEnclosureGroup.visible = next.rearFrameVisible;

    // Wiring harness & IP65 junction boxes visibility mode (clean mechanical inspection toggle)
    this.machine.machineSensorHarnessAssembly.rootGroup.visible = next.showWiringHarness;

    // Barrel & 5-Star Radial-Piston Motor cutaway mode (reveals 3D helical Bakelite screw + live 5 pistons!)
    this.machine.barrelFrontCutawayGroup.visible = !next.barrelCutaway;
    this.machine.radialPistonMotorAssembly.update(
      this.snapshot.screwSpinRad,
      this.snapshot.activeSolenoids.includes('YV11'),
      next.barrelCutaway,
    );

    this.syncVisualHighlights();
    if (!this.isSoftwareGl) {
      this.renderer.shadowMap.needsUpdate = true;
    }
    this.requestRender();
  }

  /**
   * Updates the target machine PLC & mechanical actuator state and kicks the
   * kinematic simulation loop until all physical motions settle.
   */
  public applyControlState(nextControl: MachineControlState): void {
    this.controlState = { ...nextControl };
    this.machine.safetyDoorsGroup.visible = nextControl.doorsMode !== 'HIDDEN';
    this.syncKinematicsToScene(0);
    this.callbacks.onTelemetryUpdate?.(this.controlState, this.snapshot);
    if (!this.isSoftwareGl) {
      this.renderer.shadowMap.needsUpdate = true;
    }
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

  private buildTelemetryFingerprint(
    control: MachineControlState,
    snapshot: MachineKinematicSnapshot,
  ): string {
    return [
      control.plcMode,
      control.motorOn ? 1 : 0,
      control.heaterOn ? 1 : 0,
      control.autoCycleActive ? 1 : 0,
      control.autoCyclePhase,
      control.degassingPhase,
      control.doorsMode,
      control.clampTarget,
      control.nozzleTarget,
      control.screwTarget,
      control.ejectorTarget,
      control.overtravelTestActive ? 1 : 0,
      control.lBarOffsetMm,
      control.injectionTuning.backPressureBar,
      control.injectionTuning.injectionFlowPct,
      control.injectionTuning.screwRpmPct,
      control.injectionTuning.dosageStopPct,
      Math.round(snapshot.toggleProgress * 100),
      Math.round(snapshot.plungerProgress * 100),
      Math.round(snapshot.doorProgress * 100),
      Math.round(snapshot.nozzleProgress * 100),
      Math.round(snapshot.injectProgress * 100),
      Math.round(snapshot.ejectorProgress * 100),
      Math.round(snapshot.ejectedPartDropNorm * 50),
      Math.round(snapshot.hopperPowderNorm * 100),
      Math.round(snapshot.systemPressureBar),
      Math.round(snapshot.plungerPressureBar),
      Math.round(snapshot.clampingTonnageT),
      Math.round(snapshot.liveBackPressureBar),
      Math.round(snapshot.barrelTempC),
      snapshot.moldSealStatus,
      snapshot.alarmCode ?? '',
      snapshot.bakeliteWarningCode,
      snapshot.activeSolenoids.join(','),
      snapshot.activeInputs.join(','),
    ].join('|');
  }

  private syncKinematicsToScene(dt: number): boolean {
    const prevPhase = this.controlState.degassingPhase;
    const prevAuto = this.controlState.autoCyclePhase;

    const { control, snapshot, moving } = stepMachineSimulation(
      this.controlState,
      this.snapshot,
      dt,
    );
    this.controlState = control;
    this.snapshot = snapshot;

    // 1. Safety doors X slide & Redundant Mechanical Cam Hydraulic Safety Valve spool
    if (control.doorsMode !== 'HIDDEN') {
      const doorX = -1.35 + snapshot.doorProgress * D.safetyDoorOpenShiftX;
      this.machine.frontSafetyDoor.position.x = doorX;
      this.machine.rearSafetyDoor.position.x = doorX;
    }
    const camDepressed = snapshot.doorProgress < 0.08 && control.doorsMode !== 'OPEN';
    this.machine.doorCamSpoolGroup.position.z = camDepressed ? 0.068 : 0.108;
    this.machine.doorCamLedMat.color.setHex(camDepressed ? 0x22c55e : 0xef4444);
    this.machine.doorCamLedMat.emissive.setHex(camDepressed ? 0x22c55e : 0xef4444);
    this.machine.doorCamLedMat.emissiveIntensity = 0.95;

    // 2. Two-Stage Hydro-Mechanical Clamping (Small V-Toggle Approach + Massive 140T Plunger Ram + Inverted L-Bar)
    // During FC2 safety over-travel test ("بدون قالب"), hide mold halves so full piston limit stroke is physically unobstructed!
    const moldMounted = !control.overtravelTestActive;
    this.machine.movingMoldGroup.visible = moldMounted;
    this.machine.fixedMoldGroup.visible = moldMounted;

    const sol = solveHydroMechanicalClamping(
      snapshot.toggleProgress,
      snapshot.plungerProgress,
      control.lBarOffsetMm,
    );
    this.machine.movingPlatenGroup.position.x = sol.movingPlatenX;
    this.machine.ad1WiperGroup.position.x = sol.movingPlatenX;
    this.machine.plungerLockAssembly.update(sol, snapshot);
    this.machine.vToggleApproachAssembly.update(sol, snapshot);

    // 3. Bakelite Degassing Vent Plumes at Mold Parting Line
    this.machine.degasVentGroup.visible = snapshot.degassingVentActive;
    if (snapshot.degassingVentActive) {
      const pulse = 0.85 + 0.25 * Math.sin(performance.now() * 0.01);
      this.machine.degasVentGroup.scale.set(1, pulse, pulse);
    }

    // 4. Hydraulic Ejector linear stroke: ONLY chrome rods + crosshead advance (+X); cylinder barrel stays FIXED!
    const ejectorTravel = snapshot.ejectorProgress * 0.16;
    this.machine.ejectorGroup.position.x = ejectorTravel;
    this.machine.moldEjectorBatteryGroup.position.x = ejectorTravel;
    const springScaleX = Math.max(0.24, 1 - snapshot.ejectorProgress * 0.76);
    for (const spr of this.machine.moldReturnSpringMeshes) {
      spr.scale.x = springScaleX;
    }

    // Cured 3D Bakelite Part: sits on core, gets pushed off by 4 chrome pins, then physically falls into lower catch chute!
    const drop = snapshot.ejectedPartDropNorm;
    const partVisible = snapshot.toggleProgress < 0.85;
    this.machine.ejectedBakelitePartGroup.visible = partVisible;
    if (partVisible) {
      const pushX = drop > 0 ? Math.max(ejectorTravel, 0.14) + drop * 0.18 : ejectorTravel;
      const fallY = -drop * drop * 0.96;
      this.machine.ejectedBakelitePartGroup.position.set(0.775 + pushX, fallY, drop * 0.08);
      this.machine.ejectedBakelitePartGroup.rotation.set(drop * 0.42, 0, -drop * 0.92);
    }

    // Live Hopper Sight-Glass Bakelite Powder Column Depletion
    this.machine.hopperPowderFillMesh.scale.y = Math.max(
      0.08,
      Math.min(1, snapshot.hopperPowderNorm),
    );

    // 5. Injection Carriage (Nozzle Advance/Return), Bakelite Screw, Hydraulic Valves & Dual Réglettes (FC_INJ/FC_DOS & X06/X07)
    const injSol = solveInjectionUnitKinematics(
      snapshot.nozzleProgress,
      snapshot.injectProgress,
      control.injectionTuning,
    );
    this.machine.injectionGroup.position.x = injSol.carriageShiftX;
    this.machine.screwGroup.position.x = injSol.screwShiftX;
    this.machine.injectionMotorSledGroup.position.x = injSol.screwShiftX;
    this.machine.screwGroup.rotation.x = snapshot.screwSpinRad;
    const isDosaging = snapshot.activeSolenoids.includes('YV11');
    const targetClapetOpen = isDosaging ? 1 : 0;
    this.clapetOpenNorm =
      dt <= 0
        ? targetClapetOpen
        : this.clapetOpenNorm +
          (targetClapetOpen - this.clapetOpenNorm) * Math.min(1, dt * 12);
    // Sealed center = 2.316 (flush on Siège at 2.360); Open center = 2.211 (open passage!)
    this.machine.clapetRingGroup.position.x = 2.316 - this.clapetOpenNorm * 0.105;
    this.machine.clapetFlowMesh.visible = this.clapetOpenNorm > 0.25;

    // Live Melt Cushion (`Matelas`) inside barrel between D.barrelStartX (1.05) and Pointe tip (1.96 + screwShiftX)
    const cushionEndX = 1.96 + injSol.screwShiftX;
    const cushionLen = Math.max(0.06, cushionEndX - D.barrelStartX);
    this.machine.meltCushionMesh.scale.set(cushionLen, 1, 1);
    this.machine.meltCushionMesh.position.x = D.barrelStartX + cushionLen * 0.5;

    this.machine.ad2WiperGroup.position.x =
      5.1 + injSol.carriageShiftX + injSol.screwShiftX * 0.85;
    this.machine.injectionValvesAssembly.update(injSol, snapshot);
    this.machine.injectionReglettesAssembly.update(injSol, snapshot);
    this.machine.radialPistonMotorAssembly.update(
      snapshot.screwSpinRad,
      snapshot.activeSolenoids.includes('YV11'),
      this.visualState.barrelCutaway,
    );
    this.machine.machinePipingAssembly.update({
      carriageShiftX: injSol.carriageShiftX,
      screwShiftX: injSol.screwShiftX,
      movingPlatenX: sol.movingPlatenX,
      approachCylPivot: sol.approachCylPivot,
      approachCylAngle: sol.approachCylAngle,
    });
    this.machine.machineSensorHarnessAssembly.update({
      plungerShiftX: sol.plungerShiftX,
      movingPlatenX: sol.movingPlatenX,
      fc1SwitchWorldX: sol.fc1SwitchPos.x,
      carriageShiftX: injSol.carriageShiftX,
      screwShiftX: injSol.screwShiftX,
      fcDosLocalX: injSol.fcDosLocalX,
      snapshot,
    });

    // 6. Pump Motor Impeller & Coupling Shaft + Modular Centralized Lubrication Pump live animation
    if (control.motorOn && (moving || !this.isSoftwareGl)) {
      this.machine.pumpShaftGroup.rotation.x -= dt * 14;
    }
    this.lubeState = stepLubricationPump(
      { ...this.lubeState, pumpRunning: control.motorOn },
      dt,
    );
    this.machine.lubricationPump.update(this.lubeState, dt);

    // 7. Live Manifold YV Solenoid DIN LEDs (small internal LED inside translucent DIN 43650 plug)
    const activeYvSet = new Set(snapshot.activeSolenoids);
    for (const [code, mat] of this.machine.solenoidLedMats) {
      const active = activeYvSet.has(code);
      if (active) {
        const isHighPress = code === 'YV4' || code === 'YV5' || code === 'YV18';
        mat.color.setHex(isHighPress ? 0xfbbf24 : 0x4ade80);
        mat.emissive.setHex(isHighPress ? 0xf59e0b : 0x22c55e);
        mat.emissiveIntensity = 1.85;
      } else {
        mat.color.setHex(0x1e293b);
        mat.emissive.setHex(0x000000);
        mat.emissiveIntensity = 0;
      }
    }

    // 8. Live Field Sensor LEDs (LS1/LS3/LS2/LS4 + B5 RPM)
    const activeXSet = new Set(snapshot.activeInputs);
    for (const [code, mat] of this.machine.sensorLedMats) {
      const active = activeXSet.has(code);
      if (code === 'X05') {
        mat.color.setHex(active ? 0x38bdf8 : 0x334155);
        mat.emissive.setHex(active ? 0x38bdf8 : 0x000000);
        mat.emissiveIntensity = active ? 1.2 : 0;
      } else {
        mat.color.setHex(active ? 0x22c55e : 0xef4444);
        mat.emissive.setHex(active ? 0x22c55e : 0xef4444);
        mat.emissiveIntensity = active ? 0.85 : 0.7;
      }
    }

    // 9. Heater Band & Mold Thermal Glow when Heater ON
    const heatNorm = control.heaterOn
      ? Math.max(0, Math.min(1, (snapshot.barrelTempC - 35) / 140))
      : 0;
    for (const mat of this.machine.heaterGlowMats) {
      if (this.visualState.selectedPartId !== 'bakelite_mold' &&
          this.visualState.selectedPartId !== 'barrel_hopper') {
        mat.emissive.setHex(heatNorm > 0.05 ? 0xea580c : 0x000000);
        mat.emissiveIntensity = heatNorm * 0.42;
      }
    }

    // Emit React telemetry update ONLY when visible state actually changes (eliminates 60 Hz idle React re-renders during camera orbit!)
    const now = performance.now();
    const fingerprint = this.buildTelemetryFingerprint(control, snapshot);
    const phaseChanged =
      control.degassingPhase !== prevPhase ||
      control.autoCyclePhase !== prevAuto;
    if (
      fingerprint !== this.lastTelemetryFingerprint &&
      (phaseChanged || !moving || now - this.lastTelemetryEmitMs >= 165)
    ) {
      this.lastTelemetryFingerprint = fingerprint;
      this.lastTelemetryEmitMs = now;
      this.callbacks.onTelemetryUpdate?.(control, snapshot);
    }

    this.syncSensorHelperBoxes();
    return moving;
  }

  private computeSensorWorldBox(xvCode: string | null | undefined, targetBox: THREE.Box3): boolean {
    if (!xvCode) return false;
    const objs = this.sensorObjectsByXv.get(xvCode);
    if (!objs || objs.length === 0) return false;
    targetBox.makeEmpty();
    let found = false;
    for (const obj of objs) {
      if (!this.isEffectivelyVisible(obj)) continue;
      obj.updateWorldMatrix(true, false);
      this.scratchSensorBox.setFromObject(obj);
      if (!this.scratchSensorBox.isEmpty()) {
        targetBox.union(this.scratchSensorBox);
        found = true;
      }
    }
    if (found) {
      targetBox.expandByScalar(0.024);
    }
    return found;
  }

  private syncSensorHelperBoxes(): void {
    const selXv = this.visualState.selectedSensorXvCode ?? null;
    this.selectedSensorHelper.visible = this.computeSensorWorldBox(
      selXv,
      this.selectedSensorBox,
    );

    const hovXv =
      this.hoveredSensorXvCode && this.hoveredSensorXvCode !== selXv
        ? this.hoveredSensorXvCode
        : null;
    this.hoveredSensorHelper.visible = this.computeSensorWorldBox(
      hovXv,
      this.hoveredSensorBox,
    );
  }

  private syncVisualHighlights(): void {
    const { selectedPartId, selectedSensorXvCode, highlightGroup } = this.visualState;
    const singleSensorSelected = Boolean(selectedSensorXvCode);
    const singleSensorHovered = Boolean(this.hoveredSensorXvCode);

    for (const [partId, handle] of this.machine.partHandles) {
      const spec = findMachinePartById(partId);
      const isSelected =
        partId === selectedPartId &&
        !(partId === 'field_sensors' && singleSensorSelected);
      const isHovered =
        partId === this.hoveredPartId &&
        !(partId === 'field_sensors' && singleSensorHovered);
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

    this.syncSensorHelperBoxes();
  }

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
      this.timeoutId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const deadlineMs = performance.now() + 250;
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (status === gl.UNSIGNALED && performance.now() < deadlineMs) {
        this.timeoutId = window.setTimeout(poll, 8);
      } else {
        if (sync) gl.deleteSync(sync);
        this.timeoutId = window.setTimeout(cb, 65);
      }
    };
    this.timeoutId = window.setTimeout(poll, 8);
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
    const rawDt = Math.min(Math.max((now - this.lastFrameTimeMs) / 1000, 0.001), 0.1);
    this.lastFrameTimeMs = now;
    const simDt = this.isSoftwareGl ? 0.14 : rawDt;

    const kinematicsMoving = this.syncKinematicsToScene(simDt);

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

    this.internalControlsUpdate = true;
    const controlsMoved = this.controls.update(this.isSoftwareGl ? undefined : rawDt);
    this.internalControlsUpdate = false;
    this.studioBay.syncCameraElevation(this.camera.position.y);
    if (!this.isSoftwareGl && kinematicsMoving) {
      this.renderer.shadowMap.needsUpdate = true;
    }
    this.renderer.render(this.scene, this.camera);

    const needsNextFrame =
      this.renderDirty ||
      controlsMoved ||
      cameraMoving ||
      kinematicsMoving ||
      (!this.isSoftwareGl && this.controlState.motorOn);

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
    this.selectedSensorHelper.dispose();
    this.hoveredSensorHelper.dispose();
    this.studioBay.dispose();
    this.staticBatches.dispose();
    this.machine.dispose();
    disposeStudioEnvironment(this.envTexture);
    disposeStudioRenderer(this.renderer);
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
