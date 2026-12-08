import {
  buildDistributorAssembly,
} from './assemblies/distributorAssembly';
import {
  DistributorCameraPresetId,
  DistributorPartId,
  DistributorState,
  INITIAL_DISTRIBUTOR_STATE,
  stepDistributorState,
} from './assemblies/distributorState';
import {
  CameraPresetCoords,
  StudioAssemblySceneController,
  StudioHoverInfo,
  StudioSceneCallbacks,
  WORLD_BOUNDS_CONFIGS,
  createEmissivePartHighlightSync,
} from './studioSceneBase';

export type DistributorHoverInfo = StudioHoverInfo<DistributorPartId>;
export type DistributorSceneCallbacks = StudioSceneCallbacks<
  DistributorState,
  DistributorPartId
>;

const DISTRIBUTOR_PRESETS: Record<DistributorCameraPresetId, CameraPresetCoords> = {
  ISOMETRIC: { pos: [0.15, 1.48, 3.05], target: [0.02, 0.48, 0.05] },
  SPOOL_CUTAWAY: { pos: [-0.72, 0.85, 1.72], target: [-0.78, 0.4, 0.05] },
  DIN_COILS: { pos: [-0.95, 1.12, 1.48], target: [-0.75, 0.5, 0.15] },
  CYLINDER_LOAD: { pos: [0.98, 0.92, 1.62], target: [0.82, 0.42, 0.06] },
};

const BANK_MULTI_ISO: CameraPresetCoords = {
  pos: [-0.08, 1.62, 3.45],
  target: [-0.05, 0.46, 0.05],
};

function isDistributorAnimating(
  prev: DistributorState,
  s: DistributorState,
): boolean {
  if (
    prev.spoolPos !== s.spoolPos ||
    prev.statusArabic !== s.statusArabic ||
    prev.testCylinderPos !== s.testCylinderPos
  ) {
    return true;
  }
  if (s.mode === 'SINGLE_4_2') {
    const targetSpool =
      (s.singleCoilOn && s.faultType !== 'COIL_BURNT') || s.manualOverrideA ? 1 : -1;
    const spoolMoving =
      s.faultType !== 'SPOOL_JAMMED' && Math.abs(s.spoolPos - targetSpool) > 0.01;
    const cylTarget = s.spoolPos > 0.15 ? 1 : 0;
    return spoolMoving || Math.abs(s.testCylinderPos - cylTarget) > 0.01;
  }
  if (s.mode === 'DOUBLE_4_3') {
    const wantA =
      (s.doubleCommand === 'L1_A' && s.faultType !== 'COIL_BURNT') || s.manualOverrideA;
    const wantB =
      (s.doubleCommand === 'L2_B' && s.faultType !== 'COIL_BURNT') || s.manualOverrideB;
    const targetSpool = wantA && !wantB ? -1 : wantB && !wantA ? 1 : 0;
    const spoolMoving =
      s.faultType !== 'SPOOL_JAMMED' && Math.abs(s.spoolPos - targetSpool) > 0.01;
    const cylMoving =
      (s.spoolPos < -0.25 && s.testCylinderPos < 0.99) ||
      (s.spoolPos > 0.25 && s.testCylinderPos > 0.01);
    return spoolMoving || cylMoving;
  }
  if (s.autoCycleBank) return true;
  const cmds = s.bankStationCommands;
  return (
    ((cmds[0] === 'A' || cmds[1] === 'A') && s.clampCylinderPos < 0.99) ||
    ((cmds[0] === 'B' || cmds[1] === 'B') && s.clampCylinderPos > 0.01) ||
    ((cmds[2] === 'A' || cmds[3] === 'A') && s.injectCylinderPos < 0.99) ||
    ((cmds[2] === 'B' || cmds[3] === 'B') && s.injectCylinderPos > 0.01) ||
    (cmds[5] === 'A' && s.ejectCylinderPos < 0.99) ||
    (cmds[5] === 'B' && s.ejectCylinderPos > 0.01)
  );
}

export class DistributorSceneController extends StudioAssemblySceneController<
  DistributorState,
  DistributorPartId,
  DistributorCameraPresetId
> {
  constructor(
    container: HTMLElement,
    initialState: DistributorState,
    callbacks: DistributorSceneCallbacks,
  ) {
    super({
      container,
      initialState,
      cloneState: (s) => ({
        ...s,
        bankStationCommands: [...s.bankStationCommands],
      }),
      callbacks,
      boundsConfig: WORLD_BOUNDS_CONFIGS.DISTRIBUTOR,
      presets: DISTRIBUTOR_PRESETS,
      defaultPreset: 'ISOMETRIC',
      cameraFov: 42,
      cameraFar: 60,
      hemiColors: [0xe2e8f0, 0x1e293b, 0.85],
      keyLight: {
        color: 0xffffff,
        intensity: 2.2,
        pos: [2.8, 4.5, 3.6],
        shadowBias: -0.0004,
      },
      fillLight: { color: 0x93c5fd, intensity: 1.0, pos: [-3.2, 2.6, -2.8] },
      hoverThrottleMs: 40,
      emitThrottleMs: 90,
      softwareGlDt: 0.05,
      buildAssembly: (maxAniso, enableShadows) => {
        const handle = buildDistributorAssembly(maxAniso, enableShadows);
        return {
          rootGroup: handle.rootGroup,
          interactables: handle.interactables,
          partUserDataKey: 'partId',
          updateVisuals: (s) => handle.update(s),
          setHighlight: createEmissivePartHighlightSync(handle.partMaterials),
          dispose: () => handle.dispose(),
        };
      },
      stepState: stepDistributorState,
      isAnimActive: isDistributorAnimating,
    });
  }

  public override focusPreset(preset: DistributorCameraPresetId): void {
    const p =
      preset === 'ISOMETRIC' && this.state.mode === 'BANK_MULTI'
        ? BANK_MULTI_ISO
        : DISTRIBUTOR_PRESETS[preset];
    this.setCameraGoal(p);
  }

  public applyControls(
    partial: Partial<DistributorState> & {
      selectedPartId?: DistributorPartId | null;
    },
  ): void {
    const prevMode = this.state.mode;
    if ('selectedPartId' in partial) {
      this.setSelectedPart(partial.selectedPartId ?? null);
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
    this.assembly.updateVisuals(this.state, 0.016);
    this.callbacks.onStateUpdate?.(this.state);
    this.requestRender();
  }
}

export { INITIAL_DISTRIBUTOR_STATE };
