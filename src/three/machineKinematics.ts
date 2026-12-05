import {
  MACHINE_DIMENSIONS as D,
  SafetyDoorsMode,
} from '../data/machineSchema';

export type PlcMode = 'MANUAL' | 'SEMI_AUTO' | 'AUTO';

export type DegassingPhase =
  | 'IDLE'
  | 'PRE_CLOSE'
  | 'RETRACT_MAIN_CYL'
  | 'OPEN_V_TOGGLE'
  | 'VENT_HOLD'
  | 'RELOCK_TOGGLE'
  | 'EXTEND_MAIN_CYL';

export type AutoCyclePhase =
  | 'IDLE'
  | 'CLOSING'
  | 'NOZZLE_ADV'
  | 'INJECTING'
  | 'DEGASSING'
  | 'CHARGING'
  | 'OPENING'
  | 'EJECT_ADV'
  | 'EJECT_RET';

export interface MachineControlState {
  plcMode: PlcMode;
  motorOn: boolean;
  heaterOn: boolean;
  doorsMode: SafetyDoorsMode;
  clampTarget: 'OPEN' | 'CLOSED';
  nozzleTarget: 'RETRACTED' | 'ADVANCED';
  screwTarget: 'RETRACTED' | 'INJECTED' | 'CHARGING';
  ejectorTarget: 'RETRACTED' | 'ADVANCED';
  degassingPhase: DegassingPhase;
  degassingTimerSec: number;
  autoCycleActive: boolean;
  autoCyclePhase: AutoCyclePhase;
  autoPhaseTimerSec: number;
}

export interface MachineKinematicSnapshot {
  /** 0 = doors closed, 1 = doors slid open */
  doorProgress: number;
  /** 0 = mold fully open (deep V), 1 = mold fully closed/locked (straight V) */
  clampProgress: number;
  /** 0 = main cylinder engaged on crosshead, 1 = main cylinder pre-retracted before V-toggle unfolds */
  mainCylRetract: number;
  /** 0 = carriage retracted, 1 = nozzle seated on Fixed Platen sprue */
  nozzleProgress: number;
  /** 0 = screw back (charged shot ready), 1 = screw fully forward (injected) */
  injectProgress: number;
  /** Cumulative screw rotation angle in radians */
  screwSpinRad: number;
  /** 0 = ejector retracted, 1 = ejector pins advanced */
  ejectorProgress: number;
  /** Current Bakelite barrel/mold temperature in °C */
  barrelTempC: number;
  /** Live hydraulic system pressure in Bar */
  systemPressureBar: number;
  /** True while mold parting line is venting gas during Degassing */
  degassingVentActive: boolean;
  /** Active BILLION manifold solenoid coil IDs (e.g. 'YV3', 'YV4', 'YV18', 'YV10', 'YV5', 'YV11') */
  activeSolenoids: string[];
  /** Active MC600AM field input codes (e.g. 'X00', 'X01', 'X03', 'X05', 'X14') */
  activeInputs: string[];
  /** Human-readable Arabic status summary */
  statusArabic: string;
}

export interface VToggleGeometrySolution {
  movingPlatenX: number;
  rearLug: { x: number; y: number };
  movLug: { x: number; y: number };
  knuckle: { x: number; y: number };
  rearLinkAngle: number;
  rearLinkLength: number;
  frontLinkAngle: number;
  frontLinkLength: number;
  crossheadX: number;
  crossheadPinY: number;
  mainCylRodTipX: number;
  driveLinkAngle: number;
  driveLinkLength: number;
  secCylPivot: { x: number; y: number };
  secCylAngle: number;
  secCylLength: number;
}

export const VTOGGLE_CONSTANTS = {
  rearLugX: D.rearPlatenX + 0.26, // -4.69
  lugY: D.axisY, // 2.74
  movLugOffset: -0.24,
  armLength: 1.425,
  driveLinkLength: 0.95,
  crossheadPinY: D.axisY - 0.95, // 1.79
  secCylPivotX: -3.35,
  secCylPivotY: D.axisY + 0.92, // 3.66 (Ancrage Central upper trunnion)
  secCylBarrelLen: 0.86,
  secCylRodLen: 1.06,
  mainCylPreRetractStroke: 0.22,
  degassingOpenClampProgress: 0.78,
} as const;

export const INITIAL_MACHINE_CONTROL_STATE: MachineControlState = {
  plcMode: 'MANUAL',
  motorOn: true,
  heaterOn: true,
  doorsMode: 'CLOSED',
  clampTarget: 'OPEN',
  nozzleTarget: 'RETRACTED',
  screwTarget: 'RETRACTED',
  ejectorTarget: 'RETRACTED',
  degassingPhase: 'IDLE',
  degassingTimerSec: 0,
  autoCycleActive: false,
  autoCyclePhase: 'IDLE',
  autoPhaseTimerSec: 0,
};

export const INITIAL_MACHINE_SNAPSHOT: MachineKinematicSnapshot = {
  doorProgress: 0,
  clampProgress: 0,
  mainCylRetract: 1,
  nozzleProgress: 0,
  injectProgress: 0,
  screwSpinRad: 0,
  ejectorProgress: 0,
  barrelTempC: 175,
  systemPressureBar: 12,
  degassingVentActive: false,
  activeSolenoids: [],
  activeInputs: ['X00', 'X01', 'X07', 'X14', 'X15', 'X16'],
  statusArabic: 'جاهز · القالب مفتوح (ركبة V مثنية)',
};

/**
 * Pure rigid-body trigonometric solver for the Single V-Toggle clamping unit,
 * Center Pivot (Ancrage Central), Main Hydraulic Cylinder (Vérin Principal),
 * and Secondary Small Cylinder (Vérin Secondaire).
 */
export function solveVToggleGeometry(
  clampProgressInput: number,
  mainCylRetractInput: number,
): VToggleGeometrySolution {
  const clampProgress = Math.max(0, Math.min(1, clampProgressInput));
  const mainCylRetract = Math.max(0, Math.min(1, mainCylRetractInput));

  const movingPlatenX =
    D.movingPlatenOpenX +
    clampProgress * (D.movingPlatenClosedX - D.movingPlatenOpenX);

  const rearLug = { x: VTOGGLE_CONSTANTS.rearLugX, y: VTOGGLE_CONSTANTS.lugY };
  const movLug = {
    x: movingPlatenX + VTOGGLE_CONSTANTS.movLugOffset,
    y: VTOGGLE_CONSTANTS.lugY,
  };

  const halfSpan = (movLug.x - rearLug.x) * 0.5;
  const knuckleX = (rearLug.x + movLug.x) * 0.5;
  const armLenSq = VTOGGLE_CONSTANTS.armLength * VTOGGLE_CONSTANTS.armLength;
  const knuckleOffsetY = -Math.sqrt(
    Math.max(0.015, armLenSq - halfSpan * halfSpan),
  );
  const knuckle = {
    x: knuckleX,
    y: VTOGGLE_CONSTANTS.lugY + knuckleOffsetY,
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

  const dyDrive = knuckle.y - VTOGGLE_CONSTANTS.crossheadPinY;
  const dxDrive = Math.sqrt(
    Math.max(
      0.01,
      VTOGGLE_CONSTANTS.driveLinkLength * VTOGGLE_CONSTANTS.driveLinkLength -
        dyDrive * dyDrive,
    ),
  );
  const crossheadX = knuckle.x - dxDrive;
  const mainCylRodTipX =
    crossheadX - mainCylRetract * VTOGGLE_CONSTANTS.mainCylPreRetractStroke;

  const driveLinkAngle = Math.atan2(
    knuckle.y - VTOGGLE_CONSTANTS.crossheadPinY,
    knuckle.x - crossheadX,
  );
  const driveLinkLength = Math.hypot(
    knuckle.x - crossheadX,
    knuckle.y - VTOGGLE_CONSTANTS.crossheadPinY,
  );

  const secCylPivot = {
    x: VTOGGLE_CONSTANTS.secCylPivotX,
    y: VTOGGLE_CONSTANTS.secCylPivotY,
  };
  const secVx = knuckle.x - secCylPivot.x;
  const secVy = knuckle.y - secCylPivot.y;
  const secCylAngle = Math.atan2(secVy, secVx);
  const secCylLength = Math.hypot(secVx, secVy);

  return {
    movingPlatenX,
    rearLug,
    movLug,
    knuckle,
    rearLinkAngle,
    rearLinkLength,
    frontLinkAngle,
    frontLinkLength,
    crossheadX,
    crossheadPinY: VTOGGLE_CONSTANTS.crossheadPinY,
    mainCylRodTipX,
    driveLinkAngle,
    driveLinkLength,
    secCylPivot,
    secCylAngle,
    secCylLength,
  };
}

function moveToward(current: number, target: number, maxDelta: number): number {
  if (Math.abs(target - current) <= maxDelta) return target;
  return current + Math.sign(target - current) * maxDelta;
}

export function isHydraulicInterlockSafe(ctrl: MachineControlState): {
  ok: boolean;
  reasonArabic?: string;
} {
  if (!ctrl.motorOn) {
    return {
      ok: false,
      reasonArabic: 'إنترلوك PLC: المحرك 18.5 kW متوقف (شغّل MOTOR أولاً)',
    };
  }
  if (ctrl.doorsMode === 'OPEN') {
    return {
      ok: false,
      reasonArabic: 'إنترلوك الأمان X00/X01: أغلق باب الأمان أولاً قبل الحركة',
    };
  }
  return { ok: true };
}

/**
 * Pure deterministic simulation step advancing doors, Single V-Toggle + dual cylinders,
 * authentic Bakelite Degassing sequence, nozzle carriage, injection/charge screw,
 * ejector stroke, solenoid states, and MC600AM active input signals.
 */
export function stepMachineSimulation(
  prevCtrl: MachineControlState,
  prevSnap: MachineKinematicSnapshot,
  dtRaw: number,
): {
  control: MachineControlState;
  snapshot: MachineKinematicSnapshot;
  moving: boolean;
} {
  const dt = Math.max(0.001, Math.min(dtRaw, 0.1));
  const ctrl: MachineControlState = { ...prevCtrl };
  const snap: MachineKinematicSnapshot = {
    ...prevSnap,
    activeSolenoids: [],
    activeInputs: [],
  };

  // 1. Safety doors slide smoothly regardless of hydraulic pump
  const targetDoor = ctrl.doorsMode === 'OPEN' ? 1 : 0;
  snap.doorProgress = moveToward(snap.doorProgress, targetDoor, dt * 2.4);

  // 2. Bakelite Mold temperature ramp (KM1 Fixed + KM2 Moving 3-phase Star ★ 380V resistor banks)
  const targetTemp = ctrl.heaterOn ? 175 : 32;
  snap.barrelTempC = moveToward(
    snap.barrelTempC,
    targetTemp,
    dt * (ctrl.heaterOn ? 14 : 6),
  );

  const interlock = isHydraulicInterlockSafe(ctrl);
  let pressureBar = ctrl.motorOn ? 18 : 0;
  const solenoids: string[] = [];
  let statusArabic = ctrl.motorOn
    ? 'المحرك 18.5 kW جاهز'
    : 'المحرك متوقف (OFF)';

  // 3. Auto/Semi-Auto sequenced cycle orchestration
  if (ctrl.autoCycleActive && interlock.ok) {
    ctrl.autoPhaseTimerSec += dt;
    switch (ctrl.autoCyclePhase) {
      case 'CLOSING':
        ctrl.clampTarget = 'CLOSED';
        if (snap.clampProgress >= 0.995 && snap.mainCylRetract <= 0.01) {
          ctrl.autoCyclePhase = 'NOZZLE_ADV';
          ctrl.autoPhaseTimerSec = 0;
        }
        break;
      case 'NOZZLE_ADV':
        ctrl.nozzleTarget = 'ADVANCED';
        if (snap.nozzleProgress >= 0.995) {
          ctrl.autoCyclePhase = 'INJECTING';
          ctrl.autoPhaseTimerSec = 0;
        }
        break;
      case 'INJECTING':
        ctrl.screwTarget = 'INJECTED';
        if (snap.injectProgress >= 0.995) {
          ctrl.autoCyclePhase = 'DEGASSING';
          ctrl.degassingPhase = 'RETRACT_MAIN_CYL';
          ctrl.degassingTimerSec = 0;
          ctrl.autoPhaseTimerSec = 0;
        }
        break;
      case 'DEGASSING':
        if (ctrl.degassingPhase === 'IDLE') {
          ctrl.autoCyclePhase = 'CHARGING';
          ctrl.screwTarget = 'CHARGING';
          ctrl.autoPhaseTimerSec = 0;
        }
        break;
      case 'CHARGING':
        ctrl.screwTarget = 'CHARGING';
        if (snap.injectProgress <= 0.01 && ctrl.autoPhaseTimerSec >= 0.9) {
          ctrl.screwTarget = 'RETRACTED';
          ctrl.nozzleTarget = 'RETRACTED';
          ctrl.autoCyclePhase = 'OPENING';
          ctrl.clampTarget = 'OPEN';
          ctrl.autoPhaseTimerSec = 0;
        }
        break;
      case 'OPENING':
        ctrl.nozzleTarget = 'RETRACTED';
        ctrl.clampTarget = 'OPEN';
        if (snap.clampProgress <= 0.01 && snap.nozzleProgress <= 0.02) {
          ctrl.autoCyclePhase = 'EJECT_ADV';
          ctrl.ejectorTarget = 'ADVANCED';
          ctrl.autoPhaseTimerSec = 0;
        }
        break;
      case 'EJECT_ADV':
        ctrl.ejectorTarget = 'ADVANCED';
        if (snap.ejectorProgress >= 0.99) {
          ctrl.autoCyclePhase = 'EJECT_RET';
          ctrl.ejectorTarget = 'RETRACTED';
          ctrl.autoPhaseTimerSec = 0;
        }
        break;
      case 'EJECT_RET':
        ctrl.ejectorTarget = 'RETRACTED';
        if (snap.ejectorProgress <= 0.01) {
          if (ctrl.plcMode === 'AUTO') {
            ctrl.autoCyclePhase = 'CLOSING';
            ctrl.autoPhaseTimerSec = 0;
          } else {
            ctrl.autoCycleActive = false;
            ctrl.autoCyclePhase = 'IDLE';
          }
        }
        break;
      default:
        ctrl.autoCyclePhase = 'CLOSING';
        ctrl.autoPhaseTimerSec = 0;
        break;
    }
  } else if (ctrl.autoCycleActive && !interlock.ok) {
    ctrl.autoCycleActive = false;
    ctrl.autoCyclePhase = 'IDLE';
  }

  // 4. Hydraulic actuation (strictly gated by Motor ON + Closed Doors)
  snap.degassingVentActive = false;

  if (interlock.ok) {
    // 4A. Clamping & Authentic Degassing FSM:
    // Degassing order: (1) Retract Vérin Principal FIRST -> (2) Fold V-Toggle in reverse -> (3) Vent -> (4) Relock V-Toggle -> (5) Extend Vérin Principal
    if (ctrl.degassingPhase !== 'IDLE') {
      ctrl.degassingTimerSec += dt;
      switch (ctrl.degassingPhase) {
        case 'PRE_CLOSE': {
          ctrl.clampTarget = 'CLOSED';
          snap.clampProgress = moveToward(snap.clampProgress, 1, dt * 1.4);
          if (snap.clampProgress >= 0.995) {
            snap.mainCylRetract = moveToward(snap.mainCylRetract, 0, dt * 2.2);
            solenoids.push('YV3', 'YV4');
          } else {
            solenoids.push('YV3', 'YP1');
          }
          pressureBar = 145;
          statusArabic = 'التنفيس: إغلاق تحضيري لقالب الباكيليت (YV3/YV4)';
          if (snap.clampProgress >= 0.995 && snap.mainCylRetract <= 0.01) {
            ctrl.degassingPhase = 'RETRACT_MAIN_CYL';
            ctrl.degassingTimerSec = 0;
          }
          break;
        }
        case 'RETRACT_MAIN_CYL': {
          // Step 1: Déverrouillage (Y14 -> YV18) — Retract Main Hydraulic Cylinder FIRST before V-Toggle folds!
          snap.mainCylRetract = moveToward(snap.mainCylRetract, 1, dt * 2.1);
          solenoids.push('YV18');
          pressureBar = 88;
          statusArabic = 'التنفيس (1/4): فك القفل YV18 وتراجع الأسطوانة الكبيرة أولاً';
          if (snap.mainCylRetract >= 0.99) {
            ctrl.degassingPhase = 'OPEN_V_TOGGLE';
            ctrl.degassingTimerSec = 0;
          }
          break;
        }
        case 'OPEN_V_TOGGLE': {
          // Step 2: Ouverture moule (Y06-Y14 -> YV10) — Fold Single V-Toggle in reverse to crack mold parting line
          snap.mainCylRetract = 1;
          snap.clampProgress = moveToward(
            snap.clampProgress,
            VTOGGLE_CONSTANTS.degassingOpenClampProgress,
            dt * 1.15,
          );
          snap.degassingVentActive = snap.clampProgress < 0.95;
          solenoids.push('YV10');
          pressureBar = 64;
          statusArabic = 'التنفيس (2/4): فتح YV10 وانثناء ركبة V لتفريغ الغازات';
          if (
            Math.abs(
              snap.clampProgress - VTOGGLE_CONSTANTS.degassingOpenClampProgress,
            ) <= 0.005
          ) {
            ctrl.degassingPhase = 'VENT_HOLD';
            ctrl.degassingTimerSec = 0;
          }
          break;
        }
        case 'VENT_HOLD': {
          snap.mainCylRetract = 1;
          snap.degassingVentActive = true;
          pressureBar = 28;
          statusArabic = 'التنفيس (3/4): ثبات تفريغ غازات الباكيليت (Breathing Dwell)';
          if (ctrl.degassingTimerSec >= 0.65) {
            ctrl.degassingPhase = 'RELOCK_TOGGLE';
            ctrl.degassingTimerSec = 0;
          }
          break;
        }
        case 'RELOCK_TOGGLE': {
          snap.clampProgress = moveToward(snap.clampProgress, 1, dt * 1.25);
          solenoids.push('YV3', 'YP1');
          pressureBar = 115;
          statusArabic = 'التنفيس (4/4): إعادة استقامة ركبة V لإحكام القالب (YV3)';
          if (snap.clampProgress >= 0.995) {
            ctrl.degassingPhase = 'EXTEND_MAIN_CYL';
            ctrl.degassingTimerSec = 0;
          }
          break;
        }
        case 'EXTEND_MAIN_CYL': {
          snap.mainCylRetract = moveToward(snap.mainCylRetract, 0, dt * 2.2);
          solenoids.push('YV3', 'YV4');
          pressureBar = 160;
          statusArabic = 'اكتمال التنفيس · قفل الضغط العالي 140 T (YV4)';
          if (snap.mainCylRetract <= 0.01) {
            ctrl.degassingPhase = 'IDLE';
            ctrl.clampTarget = 'CLOSED';
            ctrl.degassingTimerSec = 0;
          }
          break;
        }
      }
    } else if (ctrl.clampTarget === 'CLOSED') {
      if (snap.clampProgress < 0.995 || snap.mainCylRetract > 0.01) {
        if (snap.clampProgress < 0.995) {
          snap.clampProgress = moveToward(snap.clampProgress, 1, dt * 1.35);
          solenoids.push('YV3', snap.clampProgress > 0.78 ? 'YP1' : 'YV3');
          pressureBar = 95;
          statusArabic = 'إغلاق القالب (Y00→YV3) واستقامة ركبة V';
        } else {
          snap.mainCylRetract = moveToward(snap.mainCylRetract, 0, dt * 2.4);
          solenoids.push('YV3', 'YV4');
          pressureBar = 160;
          statusArabic = 'قفل الضغط العالي 140 طن (Y17→YV4)';
        }
      }
    } else {
      // Mold Opening: authentic BILLION order — Déverrouillage (Y14→YV18) FIRST, then Ouverture (Y06-Y14→YV10)!
      if (snap.mainCylRetract < 0.99 && snap.clampProgress > 0.94) {
        snap.mainCylRetract = moveToward(snap.mainCylRetract, 1, dt * 2.5);
        solenoids.push('YV18');
        pressureBar = 82;
        statusArabic = 'فتح القالب: فك القفل YV18 وتراجع الأسطوانة الكبيرة أولاً';
      } else if (snap.clampProgress > 0.005) {
        snap.mainCylRetract = 1;
        snap.clampProgress = moveToward(snap.clampProgress, 0, dt * 1.35);
        solenoids.push('YV10');
        pressureBar = 72;
        statusArabic = 'فتح القالب (Y06→YV10) · انثناء الركبة إلى شكل V';
      }
    }

    // 4B. Nozzle Carriage Advance / Return (Y01→YV8 / Y05→YV9)
    const nozzleGoal = ctrl.nozzleTarget === 'ADVANCED' ? 1 : 0;
    if (Math.abs(snap.nozzleProgress - nozzleGoal) > 0.005) {
      snap.nozzleProgress = moveToward(snap.nozzleProgress, nozzleGoal, dt * 1.6);
      solenoids.push(nozzleGoal === 1 ? 'YV8' : 'YV9');
      pressureBar = Math.max(pressureBar, 76);
      statusArabic =
        nozzleGoal === 1
          ? 'تقدم عربة الفوهة (Y01→YV8)'
          : 'تراجع عربة الفوهة (Y05→YV9)';
    }

    // 4C. Screw Injection (Y02→YV5), Rotation/Charge (Y03→YV11), & Return/Suck-Back (Y04→YV27)
    if (ctrl.screwTarget === 'INJECTED') {
      if (snap.injectProgress < 0.995) {
        snap.injectProgress = moveToward(snap.injectProgress, 1, dt * 1.55);
        solenoids.push('YV5');
        pressureBar = Math.max(pressureBar, 148);
        statusArabic = 'حقن الباكيليت في القالب الساخن (Y02→YV5)';
      }
    } else if (ctrl.screwTarget === 'CHARGING') {
      snap.screwSpinRad = (snap.screwSpinRad + dt * 11.5) % (Math.PI * 200);
      snap.injectProgress = moveToward(snap.injectProgress, 0, dt * 0.9);
      solenoids.push('YV11');
      pressureBar = Math.max(pressureBar, 92);
      statusArabic = 'دوران البريمة والتعبئة (Y03→YV11 + B5 RPM)';
    } else {
      if (snap.injectProgress > 0.005) {
        snap.injectProgress = moveToward(snap.injectProgress, 0, dt * 1.1);
        solenoids.push('YV27');
        pressureBar = Math.max(pressureBar, 54);
      }
    }

    // 4D. Hydraulic Ejector (Y07→YV14 Sortie / Y10→YV15 Rentrée)
    const ejectorGoal = ctrl.ejectorTarget === 'ADVANCED' ? 1 : 0;
    if (Math.abs(snap.ejectorProgress - ejectorGoal) > 0.005) {
      snap.ejectorProgress = moveToward(
        snap.ejectorProgress,
        ejectorGoal,
        dt * 2.1,
      );
      solenoids.push(ejectorGoal === 1 ? 'YV14' : 'YV15');
      pressureBar = Math.max(pressureBar, 68);
      statusArabic =
        ejectorGoal === 1
          ? 'خروج الطاردة الهيدروليكية (Y07→YV14)'
          : 'تراجع الطاردة الهيدروليكية (Y10→YV15)';
    }
  } else if (interlock.reasonArabic) {
    statusArabic = interlock.reasonArabic;
  }

  // Idle refined status when nothing is actively transitioning
  if (solenoids.length === 0 && interlock.ok && !ctrl.autoCycleActive) {
    if (snap.clampProgress >= 0.995) {
      statusArabic = 'القالب مغلق ومقفل (140 طن) · جاهز للحقن أو التنفيس';
    } else if (snap.clampProgress <= 0.005) {
      statusArabic = 'القالب مفتوح (ركبة V مثنية) · جاهز للدورة';
    }
  }

  snap.statusArabic = statusArabic;
  snap.systemPressureBar = Math.round(pressureBar);
  snap.activeSolenoids = Array.from(new Set(solenoids));

  // 5. Real MC600AM physical sensor states (X00–X16) derived directly from 3D positions!
  const inputs: string[] = [];
  if (snap.doorProgress < 0.08) {
    inputs.push('X00', 'X01', 'X15', 'X16');
  }
  if (snap.clampProgress >= 0.985 && snap.mainCylRetract <= 0.05) {
    inputs.push('X03');
  }
  if (ctrl.screwTarget === 'CHARGING' && interlock.ok) {
    inputs.push('X05');
  }
  if (snap.nozzleProgress >= 0.98) {
    inputs.push('X06');
  } else if (snap.nozzleProgress <= 0.02) {
    inputs.push('X07');
  }
  if (snap.ejectorProgress >= 0.98) {
    inputs.push('X13');
  } else if (snap.ejectorProgress <= 0.02) {
    inputs.push('X14');
  }
  snap.activeInputs = inputs;

  const moving =
    Math.abs(snap.doorProgress - targetDoor) > 0.002 ||
    Math.abs(snap.barrelTempC - targetTemp) > 0.2 ||
    ctrl.degassingPhase !== 'IDLE' ||
    ctrl.autoCycleActive ||
    (interlock.ok &&
      ((ctrl.clampTarget === 'CLOSED' &&
        (snap.clampProgress < 0.995 || snap.mainCylRetract > 0.01)) ||
        (ctrl.clampTarget === 'OPEN' && snap.clampProgress > 0.005) ||
        Math.abs(
          snap.nozzleProgress - (ctrl.nozzleTarget === 'ADVANCED' ? 1 : 0),
        ) > 0.005 ||
        (ctrl.screwTarget === 'INJECTED' && snap.injectProgress < 0.995) ||
        ctrl.screwTarget === 'CHARGING' ||
        (ctrl.screwTarget === 'RETRACTED' && snap.injectProgress > 0.005) ||
        Math.abs(
          snap.ejectorProgress - (ctrl.ejectorTarget === 'ADVANCED' ? 1 : 0),
        ) > 0.005));

  return { control: ctrl, snapshot: snap, moving };
}
