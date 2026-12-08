import * as THREE from 'three';
import {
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
  CameraPresetCoords,
  StudioAssemblySceneController,
  StudioHoverInfo,
  StudioSceneCallbacks,
  WORLD_BOUNDS_CONFIGS,
} from './studioSceneBase';

export type LubePumpHoverInfo = StudioHoverInfo<LubePumpPartId>;
export type LubePumpSceneCallbacks = StudioSceneCallbacks<
  LubePumpState,
  LubePumpPartId
>;

const LUBE_CAMERA_PRESETS: Record<LubePumpCameraPresetId, CameraPresetCoords> = {
  ISOMETRIC: { pos: [0.66, 0.88, 1.66], target: [0.02, 0.36, 0.0] },
  TANK_FLOAT: { pos: [-0.36, 0.34, 1.14], target: [-0.06, 0.25, 0.05] },
  MANOMETER_MOTOR: { pos: [0.62, 0.84, 0.98], target: [0.16, 0.62, 0.03] },
  JUNCTION_BOX: { pos: [-0.1, 0.68, -0.82], target: [-0.07, 0.63, -0.15] },
};

/**
 * Dedicated studio Three.js scene controller for inspecting the modular 3L 220V AC
 * Centralized Lubrication Pump standalone, including its openable real workshop
 * internal junction box (Domino 5P, copper-coil relay, Crouzet 83106 micro-switch).
 */
export class LubePumpSceneController extends StudioAssemblySceneController<
  LubePumpState,
  LubePumpPartId,
  LubePumpCameraPresetId
> {
  constructor(
    container: HTMLElement,
    initialState: LubePumpState,
    callbacks: LubePumpSceneCallbacks,
  ) {
    super({
      container,
      initialState,
      cloneState: (s) => ({ ...s }),
      callbacks,
      boundsConfig: WORLD_BOUNDS_CONFIGS.LUBE_PUMP,
      presets: LUBE_CAMERA_PRESETS,
      defaultPreset: 'ISOMETRIC',
      cameraFar: 40,
      keyLight: {
        color: 0xfff5e4,
        intensity: 1.6,
        pos: [1.6, 2.4, 2.1],
        shadowFar: 8,
        shadowBounds: [-1.2, 1.2, 1.2, -1.2],
      },
      fillLight: { color: 0xfff1d6, intensity: 1.25, pos: [-0.9, 1.4, -2.0] },
      hoverThrottleMs: 55,
      emitThrottleMs: 160,
      softwareGlDt: 0.12,
      setupBench: ({ scene, trackGeo, trackMat }) => {
        const benchGeo = trackGeo(new THREE.CylinderGeometry(0.68, 0.72, 0.04, 48));
        const benchMat = trackMat(
          new THREE.MeshStandardMaterial({
            color: 0x161f2c,
            roughness: 0.55,
            metalness: 0.65,
          }),
        );
        const bench = new THREE.Mesh(benchGeo, benchMat);
        bench.position.set(0, -0.02, 0);
        bench.receiveShadow = true;
        scene.add(bench);

        const ringGeo = trackGeo(new THREE.RingGeometry(0.58, 0.6, 48));
        ringGeo.rotateX(-Math.PI / 2);
        const ringMat = trackMat(
          new THREE.MeshBasicMaterial({
            color: 0x334155,
            side: THREE.DoubleSide,
          }),
        );
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.position.set(0, 0.002, 0);
        scene.add(ring);
      },
      buildAssembly: (maxAniso, enableShadows) => {
        const pump = buildLubricationPumpAssembly({
          maxAnisotropy: maxAniso,
          isSoftwareGl: !enableShadows,
        });
        return {
          rootGroup: pump.rootGroup,
          interactables: pump.interactables,
          partUserDataKey: 'lubePartId',
          updateVisuals: (s, dt) => pump.update(s, dt),
          setHighlight: (sel, hov) => pump.setHighlight(sel, hov),
          dispose: () => pump.dispose(),
        };
      },
      stepState: stepLubricationPump,
      isAnimActive: (prev, next, isSoftwareGl) =>
        Math.abs(next.pressureKgCm2 - prev.pressureKgCm2) > 0.02 ||
        Math.abs(next.oilLevelNorm - prev.oilLevelNorm) > 0.001 ||
        (!isSoftwareGl && next.pumpRunning),
    });
  }

  public applyControls(patch: {
    pumpRunning?: boolean;
    junctionBoxOpen?: boolean;
    lowOilFault?: boolean;
    selectedPartId?: LubePumpPartId | null;
  }): void {
    if (patch.pumpRunning !== undefined) this.state.pumpRunning = patch.pumpRunning;
    if (patch.junctionBoxOpen !== undefined) {
      this.state.junctionBoxOpen = patch.junctionBoxOpen;
    }
    if (patch.lowOilFault !== undefined) this.state.lowOilFault = patch.lowOilFault;
    if (patch.selectedPartId !== undefined) {
      this.setSelectedPart(patch.selectedPartId);
    }
    this.syncAfterStateChange(18, false);
  }
}

export { INITIAL_LUBE_PUMP_STATE };
