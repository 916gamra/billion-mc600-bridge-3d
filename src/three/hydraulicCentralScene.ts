import * as THREE from 'three';
import {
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
  CameraPresetCoords,
  StudioAssemblySceneController,
  StudioHoverInfo,
  StudioSceneCallbacks,
  WORLD_BOUNDS_CONFIGS,
} from './studioSceneBase';

export type HydraulicCentralHoverInfo = StudioHoverInfo<HydraulicCentralPartId>;
export type HydraulicCentralSceneCallbacks = StudioSceneCallbacks<
  HydraulicCentralState,
  HydraulicCentralPartId
>;

const HYDRAULIC_CENTRAL_PRESETS: Record<
  HydraulicCentralCameraPresetId,
  CameraPresetCoords
> = {
  ISOMETRIC: { pos: [0.45, 2.65, 4.65], target: [0.15, 0.58, -0.18] },
  ACCUMULATOR_CUTAWAY: { pos: [-0.45, 2.55, 1.85], target: [-0.45, 0.72, -0.88] },
  VANE_PUMP_CUTAWAY: { pos: [0.35, 1.12, 1.72], target: [-0.88, 0.48, 0.28] },
  BLOC_POMPE_DISTRIB: { pos: [0.02, 1.55, 1.95], target: [-0.04, 0.92, -0.06] },
  SUCTION_INTERLOCK: { pos: [0.22, 0.95, 1.58], target: [0.22, 0.64, 0.46] },
  TANK_COOLER_BLEED: { pos: [2.05, 1.65, 2.35], target: [1.65, 0.68, -0.10] },
};

/**
 * Standalone Three.js studio scene controller for the Hydraulic Power Pack,
 * Horizontal Blue N2 Bladder Accumulator, Suction Valve Fin de course,
 * HM 46 Oil Tank (SG-127 + Cooler + ΔP), and Cylinder Air Bleeders.
 */
export class HydraulicCentralSceneController extends StudioAssemblySceneController<
  HydraulicCentralState,
  HydraulicCentralPartId,
  HydraulicCentralCameraPresetId
> {
  constructor(
    container: HTMLElement,
    initialState: HydraulicCentralState,
    callbacks: HydraulicCentralSceneCallbacks,
  ) {
    super({
      container,
      initialState,
      cloneState: (s) => ({ ...s }),
      callbacks,
      boundsConfig: WORLD_BOUNDS_CONFIGS.HYDRAULIC_CENTRAL,
      presets: HYDRAULIC_CENTRAL_PRESETS,
      defaultPreset: 'ISOMETRIC',
      keyLight: {
        color: 0xfff4e2,
        intensity: 1.55,
        pos: [3.2, 4.4, 3.6],
        shadowBounds: [-3.4, 3.4, 2.6, -2.6],
      },
      fillLight: { color: 0xbae6fd, intensity: 0.85, pos: [-3.2, 1.6, -2.5] },
      hoverThrottleMs: 55,
      setupBench: ({ scene, trackGeo, trackMat }) => {
        const benchGeo = trackGeo(new THREE.BoxGeometry(5.65, 0.06, 2.75));
        const benchMat = trackMat(
          new THREE.MeshStandardMaterial({
            color: 0x161f2c,
            roughness: 0.55,
            metalness: 0.65,
          }),
        );
        const bench = new THREE.Mesh(benchGeo, benchMat);
        bench.position.set(0.15, -0.03, -0.18);
        bench.receiveShadow = true;
        scene.add(bench);
      },
      buildAssembly: (maxAniso, enableShadows) => {
        const handle = buildHydraulicCentralAssembly(maxAniso, enableShadows);
        return {
          rootGroup: handle.rootGroup,
          interactables: handle.interactables,
          partUserDataKey: 'hydraulicPartId',
          updateVisuals: (s) => handle.update(s),
          setHighlight: (sel, hov) => handle.setHighlight(sel, hov),
          dispose: () => handle.dispose(),
        };
      },
      stepState: stepHydraulicCentral,
      isAnimActive: (prev, next) =>
        next.motorRunning ||
        Math.abs(next.systemPressureBar - prev.systemPressureBar) > 0.5 ||
        Math.abs(next.accumDischargeLpm - prev.accumDischargeLpm) > 0.5 ||
        next.motorRunning !== prev.motorRunning,
    });
  }

  public applyControls(
    patch: Partial<HydraulicCentralState> & {
      selectedPartId?: HydraulicCentralPartId | null;
    },
  ): void {
    const { selectedPartId, ...rest } = patch;
    this.state = { ...this.state, ...rest };
    if (selectedPartId !== undefined) {
      this.setSelectedPart(selectedPartId);
    }
    this.syncAfterStateChange(8, false);
  }
}

export { INITIAL_HYDRAULIC_CENTRAL_STATE };
