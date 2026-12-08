import * as THREE from 'three';
import {
  buildRadialPistonMotorAssembly,
} from './assemblies/radialPistonMotorAssembly';
import {
  INITIAL_RADIAL_MOTOR_STATE,
  RadialMotorCameraPresetId,
  RadialMotorDirection,
  RadialMotorPartId,
  RadialMotorState,
  stepRadialMotor,
} from './assemblies/radialMotorState';
import {
  CameraPresetCoords,
  StudioAssemblySceneController,
  StudioHoverInfo,
  StudioSceneCallbacks,
  WORLD_BOUNDS_CONFIGS,
} from './studioSceneBase';

export type RadialMotorHoverInfo = StudioHoverInfo<RadialMotorPartId>;
export type RadialMotorSceneCallbacks = StudioSceneCallbacks<
  RadialMotorState,
  RadialMotorPartId
>;

const RADIAL_MOTOR_CAMERA_PRESETS: Record<
  RadialMotorCameraPresetId,
  CameraPresetCoords
> = {
  ISOMETRIC: { pos: [1.78, 1.08, 1.68], target: [0.0, 0.45, 0.0] },
  STAR_CUTAWAY: { pos: [2.05, 0.52, 0.14], target: [0.0, 0.46, 0.0] },
  ECCENTRIC_PISTONS: { pos: [1.18, 0.64, 0.62], target: [0.0, 0.52, 0.0] },
  DISTRIBUTOR_PORTS: { pos: [1.42, 0.92, -0.92], target: [0.24, 0.54, 0.02] },
};

/**
 * Dedicated standalone studio Three.js scene controller for inspecting the modular
 * 5-Cylinder Star Radial-Piston Hydraulic Screw Motor (INTERMOT / Staffa style)
 * mounted on a dark machined hydraulic test bench pedestal.
 */
export class RadialMotorSceneController extends StudioAssemblySceneController<
  RadialMotorState,
  RadialMotorPartId,
  RadialMotorCameraPresetId
> {
  constructor(
    container: HTMLElement,
    initialState: RadialMotorState,
    callbacks: RadialMotorSceneCallbacks,
  ) {
    super({
      container,
      initialState,
      cloneState: (s) => ({ ...s }),
      callbacks,
      boundsConfig: WORLD_BOUNDS_CONFIGS.RADIAL_MOTOR,
      presets: RADIAL_MOTOR_CAMERA_PRESETS,
      defaultPreset: 'ISOMETRIC',
      cameraFov: 35,
      cameraFar: 40,
      exposure: 1.15,
      hemiColors: [0xdcebff, 0x1e293b, 1.1],
      keyLight: {
        color: 0xfff5e4,
        intensity: 1.65,
        pos: [2.1, 2.6, 1.9],
        shadowFar: 8,
        shadowBounds: [-1.4, 1.4, 1.4, -1.4],
      },
      fillLight: { color: 0xe0f2fe, intensity: 1.15, pos: [2.2, 0.8, -1.6] },
      hoverThrottleMs: 55,
      setupBench: ({ scene, isSoftwareGl, trackGeo, trackMat }) => {
        const benchGeo = trackGeo(new THREE.CylinderGeometry(0.84, 0.88, 0.04, 48));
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

        const cradleBaseGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.05, 0.66));
        const cradleMat = trackMat(
          new THREE.MeshStandardMaterial({
            color: 0x1f2937,
            roughness: 0.5,
            metalness: 0.72,
          }),
        );
        const cradlePostGeo = trackGeo(new THREE.BoxGeometry(0.12, 0.34, 0.42));

        const cradleBase = new THREE.Mesh(cradleBaseGeo, cradleMat);
        cradleBase.position.set(-0.24, 0.025, 0);
        cradleBase.receiveShadow = true;
        scene.add(cradleBase);

        const cradlePost = new THREE.Mesh(cradlePostGeo, cradleMat);
        cradlePost.position.set(-0.26, 0.19, 0);
        cradlePost.castShadow = !isSoftwareGl;
        cradlePost.receiveShadow = true;
        scene.add(cradlePost);

        const ringGeo = trackGeo(new THREE.RingGeometry(0.74, 0.76, 48));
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
        const motor = buildRadialPistonMotorAssembly({
          maxAnisotropy: maxAniso,
          enableShadows,
          standaloneMode: true,
        });
        return {
          rootGroup: motor.rootGroup,
          interactables: motor.interactables,
          partUserDataKey: 'radialMotorPartId',
          updateVisuals: (s) =>
            motor.update(
              s.shaftAngleRad,
              s.motorRunning,
              s.cutawayOpen,
              s.direction === 'REVERSE_CHARGE',
              s.drainBlockedFault,
              s.b5PulseActive,
              s.flowValvePct,
            ),
          setHighlight: (sel, hov) => motor.setSubPartHighlight(sel, hov),
          dispose: () => motor.dispose(),
        };
      },
      stepState: stepRadialMotor,
      isAnimActive: (prev, next, isSoftwareGl) =>
        Math.abs(next.supplyPressureBar - prev.supplyPressureBar) > 0.05 ||
        Math.abs(next.carterDrainBar - prev.carterDrainBar) > 0.01 ||
        Math.abs(next.rpm - prev.rpm) > 0.05 ||
        (!isSoftwareGl && next.motorRunning),
    });
  }

  public applyControls(patch: {
    motorRunning?: boolean;
    direction?: RadialMotorDirection;
    cutawayOpen?: boolean;
    slowMotion?: boolean;
    flowValvePct?: number;
    drainBlockedFault?: boolean;
    selectedPartId?: RadialMotorPartId | null;
  }): void {
    if (patch.motorRunning !== undefined) this.state.motorRunning = patch.motorRunning;
    if (patch.direction !== undefined) this.state.direction = patch.direction;
    if (patch.cutawayOpen !== undefined) this.state.cutawayOpen = patch.cutawayOpen;
    if (patch.slowMotion !== undefined) this.state.slowMotion = patch.slowMotion;
    if (patch.flowValvePct !== undefined) this.state.flowValvePct = patch.flowValvePct;
    if (patch.drainBlockedFault !== undefined) {
      this.state.drainBlockedFault = patch.drainBlockedFault;
    }
    if (patch.selectedPartId !== undefined) {
      this.setSelectedPart(patch.selectedPartId);
    }
    this.syncAfterStateChange(12, false);
  }
}

export { INITIAL_RADIAL_MOTOR_STATE };
