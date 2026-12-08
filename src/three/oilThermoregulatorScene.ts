import {
  buildOilThermoregulatorAssembly,
} from './assemblies/oilThermoregulatorAssembly';
import {
  OilThermoregulatorCameraPresetId,
  OilThermoregulatorPartId,
  OilThermoregulatorState,
  OilThermoregulatorStepInputs,
  stepOilThermoregulator,
} from './assemblies/oilThermoregulatorState';
import {
  CameraPresetCoords,
  StudioAssemblySceneController,
  StudioHoverInfo,
  StudioSceneCallbacks,
  WORLD_BOUNDS_CONFIGS,
} from './studioSceneBase';

export type OilThermoregulatorHoverInfo =
  StudioHoverInfo<OilThermoregulatorPartId>;
export type OilThermoregulatorSceneCallbacks = StudioSceneCallbacks<
  OilThermoregulatorState,
  OilThermoregulatorPartId
>;

const THERMO_CAMERA_PRESETS: Record<
  OilThermoregulatorCameraPresetId,
  CameraPresetCoords
> = {
  ISOMETRIC: { pos: [0.65, 1.35, 2.75], target: [0.35, 0.58, -0.1] },
  CUTAWAY_INTERNALS: { pos: [-0.28, 0.72, 1.72], target: [-0.42, 0.56, -0.02] },
  FLOAT_SAFETY: { pos: [-0.15, 1.05, 1.24], target: [-0.55, 0.74, 0.02] },
  COFFRET_380V: { pos: [-0.08, 1.15, 1.18], target: [-0.22, 1.04, 0.08] },
  FLEXIBLES_BARREL: { pos: [0.68, 1.32, -2.05], target: [0.62, 0.62, -0.25] },
};

export class OilThermoregulatorSceneController extends StudioAssemblySceneController<
  OilThermoregulatorState,
  OilThermoregulatorPartId,
  OilThermoregulatorCameraPresetId
> {
  private readonly inputsRef: { current: OilThermoregulatorStepInputs };

  constructor(
    container: HTMLElement,
    initialState: OilThermoregulatorState,
    callbacks: OilThermoregulatorSceneCallbacks,
  ) {
    const inputsRef: { current: OilThermoregulatorStepInputs } = {
      current: {
        powerOn: initialState.powerOn,
        cutawayOpen: initialState.cutawayOpen,
        setpointC: initialState.setpointC,
        lowOilFault: initialState.lowOilFault,
        bakeliteShearOverheat: initialState.bakeliteShearOverheat,
      },
    };
    super({
      container,
      initialState,
      cloneState: (s) => ({ ...s }),
      callbacks,
      boundsConfig: WORLD_BOUNDS_CONFIGS.OIL_THERMOREGULATOR,
      presets: THERMO_CAMERA_PRESETS,
      defaultPreset: 'ISOMETRIC',
      cameraFov: 42,
      cameraFar: 50,
      exposure: 1.1,
      backgroundColor: 0x0b1017,
      hemiColors: [0xf1f5f9, 0x1e293b, 0.85],
      keyLight: { color: 0xfff7ed, intensity: 2.2, pos: [3.2, 4.4, 3.6] },
      fillLight: { color: 0x38bdf8, intensity: 0.9, pos: [-3.0, 2.4, -2.8] },
      hoverThrottleMs: 48,
      emitThrottleMs: 120,
      softwareGlDt: 0.14,
      buildAssembly: (maxAniso, enableShadows) => {
        const handle = buildOilThermoregulatorAssembly(maxAniso, enableShadows);
        return {
          rootGroup: handle.rootGroup,
          interactables: handle.interactables,
          partUserDataKey: 'oilThermoregulatorPartId',
          updateVisuals: (s) => handle.update(s),
          setHighlight: (sel, hov) => handle.setSubPartHighlight(sel, hov),
          dispose: () => handle.dispose(),
        };
      },
      stepState: (prev, dt) => stepOilThermoregulator(prev, inputsRef.current, dt),
      isAnimActive: (prev, next, isSoftwareGl) =>
        Math.abs(next.oilTempC - prev.oilTempC) > 0.04 ||
        Math.abs(next.oilLevelNorm - prev.oilLevelNorm) > 0.002 ||
        next.mode !== prev.mode ||
        (!isSoftwareGl && next.pumpRunning),
    });
    this.inputsRef = inputsRef;
  }

  public applyControls(next: OilThermoregulatorStepInputs): void {
    this.inputsRef.current = { ...next };
    const steps = this.isSoftwareGl ? 18 : 1;
    const stepDt = this.isSoftwareGl ? 0.25 : 0;
    for (let i = 0; i < steps; i++) {
      this.state = stepOilThermoregulator(
        this.state,
        this.inputsRef.current,
        stepDt,
      );
    }
    this.assembly.updateVisuals(this.state, stepDt);
    this.callbacks.onStateUpdate?.({ ...this.state });
    this.requestRender();
  }
}
