import * as THREE from 'three';
import {
  buildBakeliteScrewAssembly,
} from './assemblies/bakeliteScrewAssembly';
import {
  BakeliteScrewCameraPresetId,
  BakeliteScrewPartId,
  BakeliteScrewPhase,
  BakeliteScrewState,
  INITIAL_BAKELITE_SCREW_STATE,
  stepBakeliteScrew,
} from './assemblies/bakeliteScrewState';
import {
  CameraPresetCoords,
  StudioAssemblySceneController,
  StudioHoverInfo,
  StudioSceneCallbacks,
  WORLD_BOUNDS_CONFIGS,
} from './studioSceneBase';

export type BakeliteScrewHoverInfo = StudioHoverInfo<BakeliteScrewPartId>;
export type BakeliteScrewSceneCallbacks = StudioSceneCallbacks<
  BakeliteScrewState,
  BakeliteScrewPartId
>;

const SCREW_CAMERA_PRESETS: Record<
  BakeliteScrewCameraPresetId,
  CameraPresetCoords
> = {
  ISOMETRIC: { pos: [0.42, 2.55, 7.25], target: [0.45, 0.58, -0.06] },
  ZONES_SIDE: { pos: [0.18, 0.96, 4.95], target: [0.22, 0.68, 0.0] },
  CLAPET_CLOSEUP: { pos: [-0.28, 0.92, 1.85], target: [-0.28, 0.72, 0.0] },
  OIL_JACKET: { pos: [1.95, 1.62, -2.95], target: [0.85, 0.62, -0.32] },
};

/**
 * Dedicated standalone studio Three.js scene controller for inspecting the
 * Bakelite Plasticizing Screw, Thermal-Oil Coiled Barrel, and 3-Piece Sliding
 * Check-Ring Valve (`Clapet anti-retour`).
 */
export class BakeliteScrewSceneController extends StudioAssemblySceneController<
  BakeliteScrewState,
  BakeliteScrewPartId,
  BakeliteScrewCameraPresetId
> {
  constructor(
    container: HTMLElement,
    initialState: BakeliteScrewState,
    callbacks: BakeliteScrewSceneCallbacks,
  ) {
    super({
      container,
      initialState,
      cloneState: (s) => ({ ...s }),
      callbacks,
      boundsConfig: WORLD_BOUNDS_CONFIGS.BAKELITE_SCREW,
      presets: SCREW_CAMERA_PRESETS,
      defaultPreset: 'ISOMETRIC',
      cameraFov: 35,
      cameraFar: 50,
      exposure: 1.15,
      hemiColors: [0xdcebff, 0x1e293b, 1.12],
      keyLight: {
        color: 0xfff5e4,
        intensity: 1.65,
        pos: [1.8, 3.2, 2.8],
        shadowFar: 12,
        shadowBounds: [-3.4, 4.0, 2.5, -2.5],
      },
      fillLight: { color: 0xe0f2fe, intensity: 1.15, pos: [-1.5, 1.8, -2.8] },
      hoverThrottleMs: 55,
      setupBench: ({ scene, trackGeo, trackMat }) => {
        const benchGeo = trackGeo(new THREE.BoxGeometry(7.35, 0.06, 1.95));
        const benchMat = trackMat(
          new THREE.MeshStandardMaterial({
            color: 0x161f2c,
            roughness: 0.55,
            metalness: 0.65,
          }),
        );
        const bench = new THREE.Mesh(benchGeo, benchMat);
        bench.position.set(0.48, -0.03, -0.08);
        bench.receiveShadow = true;
        scene.add(bench);
      },
      buildAssembly: (maxAniso, enableShadows) => {
        const handle = buildBakeliteScrewAssembly(maxAniso, enableShadows);
        return {
          rootGroup: handle.rootGroup,
          interactables: handle.interactables,
          partUserDataKey: 'bakeliteScrewPartId',
          updateVisuals: (s) => handle.update(s),
          setHighlight: (sel, hov) => handle.setSubPartHighlight(sel, hov),
          dispose: () => handle.dispose(),
        };
      },
      stepState: stepBakeliteScrew,
      isAnimActive: (prev, next, isSoftwareGl) =>
        Math.abs(next.screwRetractNorm - prev.screwRetractNorm) > 0.0005 ||
        Math.abs(next.clapetRingOpenNorm - prev.clapetRingOpenNorm) > 0.005 ||
        Math.abs(next.meltTempC - prev.meltTempC) > 0.05 ||
        Math.abs(next.ejectorNorm - prev.ejectorNorm) > 0.004 ||
        Math.abs(next.moldOpenNorm - prev.moldOpenNorm) > 0.004 ||
        next.phase !== prev.phase ||
        (!isSoftwareGl &&
          !next.thermalCureSeizure &&
          (next.phase === 'DOSAGE' ||
            next.phase === 'PURGE_AIR' ||
            next.phase === 'EJECTION' ||
            next.idleSpinFault ||
            next.autoCycle)),
    });
  }

  public applyControls(patch: {
    phase?: BakeliteScrewPhase;
    autoCycle?: boolean;
    cutawayOpen?: boolean;
    slowMotion?: boolean;
    nozzleRetracted?: boolean;
    idleSpinFault?: boolean;
    cooldown50Mode?: boolean;
    oilTempSetpointC?: number;
    backPressureBar?: number;
    wornClapetFault?: boolean;
    selectedPartId?: BakeliteScrewPartId | null;
  }): void {
    if (patch.phase !== undefined && patch.phase !== this.state.phase) {
      this.state.phase = patch.phase;
      this.state.phaseTimerSec = 0;
      if (patch.phase === 'INJECTION' && this.state.screwRetractNorm < 0.35) {
        this.state.screwRetractNorm = 0.82;
        this.state.meltCushionNorm = 0.82;
        this.state.moldFillNorm = 0;
      }
      if (patch.phase === 'DOSAGE' && this.state.screwRetractNorm > 0.72) {
        this.state.screwRetractNorm = 0.16;
        this.state.meltCushionNorm = 0.16;
      }
      if (patch.phase === 'PURGE_AIR') {
        this.state.nozzleRetracted = true;
        if (this.state.screwRetractNorm < 0.55) {
          this.state.screwRetractNorm = 0.78;
          this.state.meltCushionNorm = 0.78;
        }
      }
      if (patch.phase === 'EJECTION') {
        this.state.nozzleRetracted = true;
        this.state.moldFillNorm = Math.max(0.85, this.state.moldFillNorm);
      }
    }
    if (patch.autoCycle !== undefined) this.state.autoCycle = patch.autoCycle;
    if (patch.cutawayOpen !== undefined) this.state.cutawayOpen = patch.cutawayOpen;
    if (patch.slowMotion !== undefined) this.state.slowMotion = patch.slowMotion;
    if (patch.nozzleRetracted !== undefined) {
      this.state.nozzleRetracted = patch.nozzleRetracted;
    }
    if (patch.idleSpinFault !== undefined) {
      this.state.idleSpinFault = patch.idleSpinFault;
    }
    if (patch.cooldown50Mode !== undefined) {
      this.state.cooldown50Mode = patch.cooldown50Mode;
    }
    if (patch.oilTempSetpointC !== undefined) {
      this.state.oilTempSetpointC = patch.oilTempSetpointC;
    }
    if (patch.backPressureBar !== undefined) {
      this.state.backPressureBar = patch.backPressureBar;
    }
    if (patch.wornClapetFault !== undefined) {
      this.state.wornClapetFault = patch.wornClapetFault;
    }
    if (patch.selectedPartId !== undefined) {
      this.setSelectedPart(patch.selectedPartId);
    }

    this.syncAfterStateChange(12, false);
  }
}

export { INITIAL_BAKELITE_SCREW_STATE };
