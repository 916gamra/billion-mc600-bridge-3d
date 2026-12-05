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
  /** Stage 2 nominal platen travel produced by Plunger Ram to seat mold at 140 T */
  plungerNominalLockStroke: 0.18,
  /** Maximum safe plunger travel before seals would be endangered */
  plungerMaxStroke: 0.23,
  /** Normalized plungerProgress where mold halves kiss & BP03 reaches 160 Bar */
  nominalLockPlunger: 0.18 / 0.23, // ~0.7826087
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
  /** Stationary X coordinate of FC2 roller switch mounted on front platen bracket */
  fc2SwitchX: -4.34,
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
}

/**
 * Pure rigid-body trigonometric solver for the two-stage BILLION Hydro-Mechanical
 * clamping train (Single V-Toggle + translating Massive Plunger Ram Carrier).
 *
 * Invariants verified by unit tests:
 *  - rearLinkLength === frontLinkLength === HYDRO_CLAMP_CONSTANTS.armLength at all states.
 *  - When plungerProgress increases while toggleProgress === 1, rearLug, knuckle,
 *    movLug, movingPlatenX, and approachCylPivot translate identically by +plungerShiftX.
 *  - At toggleProgress = 1 and plungerProgress = nominalLockPlunger,
 *    movingPlatenX === MACHINE_DIMENSIONS.movingPlatenClosedX (-1.62).
 */
export function solveHydroMechanicalClamping(
  toggleProgressInput: number,
  plungerProgressInput: number,
): HydroMechanicalClampSolution {
  const C = HYDRO_CLAMP_CONSTANTS;
  const toggleProgress = Math.max(0, Math.min(1, toggleProgressInput));
  const plungerProgress = Math.max(0, Math.min(1, plungerProgressInput));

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

  const fc1Tripped = toggleProgress >= C.fc1StraightThreshold;
  const fc2Tripped = plungerProgress >= C.fc2OvertravelThreshold;
  const moldKissed =
    fc1Tripped && plungerProgress >= C.nominalLockPlunger - 0.015;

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
  };
}
