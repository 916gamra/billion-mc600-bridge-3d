import { MACHINE_DIMENSIONS as D } from '../../data/machineSchema';

/**
 * Pure rigid-body kinematic constants for the BILLION H 485/140
 * Hydro-Mechanical Clamping System (Système de fermeture hydro-mécanique):
 *
 *  Stage 1 — Small Approach Cylinder (Vérin d'approche / Genouillère, YV3/YV10):
 *    Rapidly straightens the Single V-Toggle (Genouillère en V) from deep V
 *    into a rigid horizontal mechanical column (Calage mécanique), advancing
 *    Plateau Mobile by 0.45 units and tripping Limit Switch FC1.
 *
 *  Stage 2 — Massive Rear Plunger Ram (Vérin plongeur 140T, YV4/YV18):
 *    Strictly gated on FC1 === true. Full-bore solid chrome ram (like a
 *    hydraulic jack / Cric with no internal mechanical end-stop) translates
 *    the ENTIRE straightened V-Toggle + Approach Cylinder Carrier + Plateau
 *    Mobile forward by 0.18 units until the Bakelite mold closes tightly and
 *    pressure reaches 160 Bar (140 T) on Pressostat BP03, hermetically locking
 *    the Pilot-Operated Check Valve (Clapet anti-retour piloté).
 *
 *  Safety Over-Travel Cutoff (FC2):
 *    If no mold stops the ram at nominal stroke (78.3%), the thrust plate cam
 *    physically trips Limit Switch FC2 at 96% stroke (0.221 units) and cuts
 *    YV4 before the plunger seals can ever exit the cylinder barrel.
 */
export const HYDRO_CLAMP_CONSTANTS = {
  /** Base X of V-toggle rear clevis lug on Plunger Thrust Plate at plungerProgress = 0 */
  rearLugBaseX: -4.48,
  /** Front face of bronze high-pressure plunger seal gland on Rear Platen */
  sealGlandFrontX: -4.66,
  /** Base X of Plunger Thrust Plate rear face at plungerProgress = 0 */
  thrustPlateRearBaseX: -4.56,
  /** Horizontal centerline Y of tie-bars, plunger ram, and toggle lugs */
  lugY: D.axisY, // 2.74
  /** Offset from movingPlatenX to moving platen rear toggle clevis lug */
  movLugOffset: -0.24,
  /** Rigid forged arm length of each half of the Single V-Toggle */
  armLength: 1.221,
  /** Stage 1 linear platen travel produced purely by V-Toggle straightening */
  toggleApproachStroke: 0.45,
  /** Stage 2 nominal platen travel produced by Plunger Ram to seat mold 100% flush (-1.80 -> -1.46) at 140 T */
  plungerNominalLockStroke: 0.34,
  /** Maximum safe mechanical plunger piston extension before seals would be endangered (independent of mold thickness) */
  plungerMaxStroke: 0.56,
  /** Normalized plungerProgress where mold halves close hermetically (gap = 0) & BP03 reaches 160 Bar */
  nominalLockPlunger: 0.34 / 0.56, // ~0.6071429
  /** Threshold where Single V-Toggle is 100% straight and trips FC1 */
  fc1StraightThreshold: 0.99,
  /** Safety over-travel threshold where Plunger striker cam trips FC2 */
  fc2OvertravelThreshold: 0.96,
  /** Nominal locking hydraulic pressure (Bar) for Pressostat BP03 */
  bp03LockBar: 160,
  /** Nominal clamping tonnage (Metric Tons) at BP03 lock */
  maxTonnageT: 140,
  /** Small Approach Cylinder trunnion pivot offset relative to translating rearLug */
  approachPivotOffsetX: 0.24,
  approachPivotOffsetY: 0.78,
  approachBarrelLen: 0.74,
  approachRodLen: 1.0,
  /** Controlled Bakelite degassing crack target for toggleProgress */
  degassingOpenToggleProgress: 0.72,
  /** Stationary X coordinate of FC2 safety roller switch mounted on its independent front pedestal */
  fc2SwitchX: -3.86,
  /**
   * Horizontal Inverted L-Bar (Barre en L couchée réglable à 4 vis) & Dual Plunger Limit Switches:
   *  - Stationary L-bar downward striker tip base center X (at lBarOffsetMm = 0)
   *  - Both switches (FC_VER Left & FC_DEVER Right) are FIXED on the translating plunger carrier!
   *  - Inverted contact geometry:
   *      • Advance (+X, YV4): LEFT switch FC_VER strikes left face of L-bar -> Mold 100% Locked!
   *      • Retract (-X, YV18): RIGHT switch FC_DEVER strikes right face of L-bar -> Mold Open / Stop Retract!
   */
  lBarTipBaseX: -4.22,
  lBarTipHalfWidth: 0.028,
  lBarRollerRadius: 0.036,
  /** Local X of LEFT translating switch FC_VER (hits left face of L-bar at full zero-gap lock shift 0.34) */
  fcVerLocalX: -4.61,
  /** Local X of RIGHT translating switch FC_DEVER (hits right face of L-bar at open shift 0.00) */
  fcDeverLocalX: -4.17,
  /** Manual L-bar slide range in mm (-15 mm thicker mold .. +22 mm thinner mold / over-advance risk) */
  lBarMinOffsetMm: -15,
  lBarMaxOffsetMm: 22,
  /** World X shift (scene units) per 1 mm of L-bar slider adjustment */
  lBarMmToShiftX: 0.0062,
  /** Threshold (+12 mm) beyond which FC_DEVER halts plunger too far forward and V-Toggle crushes mold before FC1! */
  lBarCrushDangerMm: 12,
  /** Toggle progress where mold halves collide prematurely if plunger was stopped too far forward */
  toggleCrushImpactProgress: 0.86,
} as const;

export interface HydroMechanicalClampSolution {
  toggleProgress: number;
  plungerProgress: number;
  /** Axial forward shift (units) produced by the massive rear Plunger Ram */
  plungerShiftX: number;
  /** X position of Plunger Thrust Plate rear face (where chrome ram meets plate) */
  plungerRamFrontX: number;
  /** Exposed chrome Plunger Ram length outside the bronze seal gland */
  exposedPlungerLen: number;
  /** World X position of Plateau Mobile */
  movingPlatenX: number;
  /** Rear V-Toggle clevis pivot (moves forward rigidly with Plunger Ram!) */
  rearLug: { x: number; y: number };
  /** Moving platen V-Toggle clevis pivot */
  movLug: { x: number; y: number };
  /** Central V-Toggle knuckle joint */
  knuckle: { x: number; y: number };
  rearLinkAngle: number;
  rearLinkLength: number;
  frontLinkAngle: number;
  frontLinkLength: number;
  /** Small Toggle Approach Cylinder upper trunnion (rides on Plunger Carrier Bridge) */
  approachCylPivot: { x: number; y: number };
  approachCylAngle: number;
  approachCylLength: number;
  /** World X/Y of FC1 roller switch on the translating carrier bridge */
  fc1SwitchPos: { x: number; y: number };
  /** True when V-Toggle is 100% straight and physically depressing FC1 */
  fc1Tripped: boolean;
  /** True when Plunger Ram reaches max safe stroke and physically strikes FC2 */
  fc2Tripped: boolean;
  /** True when mold halves have closed to nominal locking contact */
  moldKissed: boolean;
  /** Clamped horizontal L-Bar setting in mm (-15 .. +22 mm) */
  lBarOffsetMm: number;
  /** World X translation applied to the stationary sliding L-Bar through the 4-bolt clamp */
  lBarShiftX: number;
  /** World X of the vertical downward striker leg of the inverted L-Bar */
  lBarTipWorldX: number;
  /** World X of LEFT translating switch FC_VER roller center */
  fcVerWorldX: number;
  /** World X of RIGHT translating switch FC_DEVER roller center */
  fcDeverWorldX: number;
  /** Physical roller contact penetration (> 0 means physical touch on left face of L-bar!) */
  fcVerOverlap: number;
  /** Physical roller contact penetration (> 0 means physical touch on right face of L-bar!) */
  fcDeverOverlap: number;
  /** True ONLY when LEFT switch FC_VER physically touches the L-Bar striker leg (Mold Closed/Locked) */
  fcVerTripped: boolean;
  /** True ONLY when RIGHT switch FC_DEVER physically touches the L-Bar striker leg (Mold Open/Retract Stop) */
  fcDeverTripped: boolean;
  /** Normalized plunger retraction stop dictated by FC_DEVER hitting the L-Bar [0 .. 0.45] */
  plungerRetractStopProgress: number;
  /** Normalized plunger locking target dictated by FC_VER + BP03 (capped strictly at FC2 safety limit) */
  plungerLockTargetProgress: number;
  /** True when L-Bar is slid dangerously far forward (> +12 mm), risking blind V-Toggle mold crush with BP03 = 0 Bar! */
  toggleCrushRisk: boolean;
  /** Percentage of Plunger opening stroke saved by advancing the L-Bar (0..38%) */
  cycleStrokeSavedPct: number;
}

/**
 * Pure rigid-body trigonometric solver for the two-stage BILLION Hydro-Mechanical
 * clamping train (Single V-Toggle + translating Massive Plunger Ram Carrier +
 * Stationary Horizontal Inverted L-Bar & Dual Translating Limit Switches FC_VER / FC_DEVER).
 *
 * Invariants verified by unit tests:
 *  - rearLinkLength === frontLinkLength === HYDRO_CLAMP_CONSTANTS.armLength at all states.
 *  - When plungerProgress increases while toggleProgress === 1, rearLug, knuckle,
 *    movLug, movingPlatenX, and approachCylPivot translate identically by +plungerShiftX.
 *  - At toggleProgress = 1, plungerProgress = nominalLockPlunger, lBarOffsetMm = 0:
 *    movingPlatenX === MACHINE_DIMENSIONS.movingPlatenClosedX (-1.46) and fcVerTripped === true.
 *  - At plungerProgress = 0, lBarOffsetMm = 0: fcDeverTripped === true and fcVerTripped === false.
 */
export function solveHydroMechanicalClamping(
  toggleProgressInput: number,
  plungerProgressInput: number,
  lBarOffsetMmInput = 0,
): HydroMechanicalClampSolution {
  const C = HYDRO_CLAMP_CONSTANTS;
  const toggleProgress = Math.max(0, Math.min(1, toggleProgressInput));
  const plungerProgress = Math.max(0, Math.min(1, plungerProgressInput));
  const lBarOffsetMm = Math.max(
    C.lBarMinOffsetMm,
    Math.min(C.lBarMaxOffsetMm, lBarOffsetMmInput),
  );

  const lBarShiftX = lBarOffsetMm * C.lBarMmToShiftX;
  const lBarShiftProgress = lBarShiftX / C.plungerMaxStroke;
  const plungerRetractStopProgress = Math.max(
    0,
    Math.min(0.45, lBarShiftProgress),
  );
  const plungerLockTargetProgress = Math.max(
    0.35,
    Math.min(C.fc2OvertravelThreshold, C.nominalLockPlunger + lBarShiftProgress),
  );
  const toggleCrushRisk = lBarOffsetMm > C.lBarCrushDangerMm;
  const cycleStrokeSavedPct =
    lBarOffsetMm > 0
      ? Math.min(
          38,
          Math.round(
            (plungerRetractStopProgress / C.nominalLockPlunger) * 100,
          ),
        )
      : 0;

  const plungerShiftX = plungerProgress * C.plungerMaxStroke;
  const plungerRamFrontX = C.thrustPlateRearBaseX + plungerShiftX;
  const exposedPlungerLen = Math.max(0.04, plungerRamFrontX - C.sealGlandFrontX);

  const movingPlatenX =
    D.movingPlatenOpenX +
    toggleProgress * C.toggleApproachStroke +
    plungerShiftX;

  const rearLug = {
    x: C.rearLugBaseX + plungerShiftX,
    y: C.lugY,
  };
  const movLug = {
    x: movingPlatenX + C.movLugOffset,
    y: C.lugY,
  };

  // Notice (movLug.x - rearLug.x) depends ONLY on toggleProgress because plungerShiftX cancels!
  const halfSpan = (movLug.x - rearLug.x) * 0.5;
  const knuckleX = (rearLug.x + movLug.x) * 0.5;
  const armLenSq = C.armLength * C.armLength;
  const knuckleOffsetY = -Math.sqrt(Math.max(0.002, armLenSq - halfSpan * halfSpan));
  const knuckle = {
    x: knuckleX,
    y: C.lugY + knuckleOffsetY,
  };

  const rearLinkAngle = Math.atan2(
    knuckle.y - rearLug.y,
    knuckle.x - rearLug.x,
  );
  const rearLinkLength = Math.hypot(
    knuckle.x - rearLug.x,
    knuckle.y - rearLug.y,
  );

  const frontLinkAngle = Math.atan2(
    movLug.y - knuckle.y,
    movLug.x - knuckle.x,
  );
  const frontLinkLength = Math.hypot(
    movLug.x - knuckle.x,
    movLug.y - knuckle.y,
  );

  const approachCylPivot = {
    x: rearLug.x + C.approachPivotOffsetX,
    y: C.lugY + C.approachPivotOffsetY,
  };
  const apDx = knuckle.x - approachCylPivot.x;
  const apDy = knuckle.y - approachCylPivot.y;
  const approachCylAngle = Math.atan2(apDy, apDx);
  const approachCylLength = Math.hypot(apDx, apDy);

  // FC1 sits right above the fully straightened knuckle position on the translating carrier
  const fc1SwitchPos = {
    x: rearLug.x + 1.22,
    y: C.lugY + 0.24,
  };

  // Inverted Horizontal L-Bar & Dual Translating Limit Switches (FC_VER Left & FC_DEVER Right)
  const lBarTipWorldX = C.lBarTipBaseX + lBarShiftX;
  const lBarLeftFaceX = lBarTipWorldX - C.lBarTipHalfWidth;
  const lBarRightFaceX = lBarTipWorldX + C.lBarTipHalfWidth;

  const fcVerWorldX = C.fcVerLocalX + plungerShiftX;
  const fcDeverWorldX = C.fcDeverLocalX + plungerShiftX;

  // FC_VER (LEFT switch) strikes the LEFT face of the stationary L-Bar when plunger advances (+X)
  const fcVerOverlap = Math.max(
    0,
    fcVerWorldX + C.lBarRollerRadius - lBarLeftFaceX,
  );
  // FC_DEVER (RIGHT switch) strikes the RIGHT face of the stationary L-Bar when plunger retracts (-X)
  const fcDeverOverlap = Math.max(
    0,
    lBarRightFaceX - (fcDeverWorldX - C.lBarRollerRadius),
  );

  const fcVerTripped = fcVerOverlap >= 0.004;
  const fcDeverTripped = fcDeverOverlap >= 0.004;

  const fc1Tripped = toggleProgress >= C.fc1StraightThreshold;
  const fc2Tripped = plungerProgress >= C.fc2OvertravelThreshold;
  const moldKissed =
    fc1Tripped && plungerProgress >= plungerLockTargetProgress - 0.015;

  return {
    toggleProgress,
    plungerProgress,
    plungerShiftX,
    plungerRamFrontX,
    exposedPlungerLen,
    movingPlatenX,
    rearLug,
    movLug,
    knuckle,
    rearLinkAngle,
    rearLinkLength,
    frontLinkAngle,
    frontLinkLength,
    approachCylPivot,
    approachCylAngle,
    approachCylLength,
    fc1SwitchPos,
    fc1Tripped,
    fc2Tripped,
    moldKissed,
    lBarOffsetMm,
    lBarShiftX,
    lBarTipWorldX,
    fcVerWorldX,
    fcDeverWorldX,
    fcVerOverlap,
    fcDeverOverlap,
    fcVerTripped,
    fcDeverTripped,
    plungerRetractStopProgress,
    plungerLockTargetProgress,
    toggleCrushRisk,
    cycleStrokeSavedPct,
  };
}
