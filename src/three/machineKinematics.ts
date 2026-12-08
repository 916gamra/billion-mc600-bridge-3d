import { SafetyDoorsMode } from '../data/machineSchema';
import {
  HYDRO_CLAMP_CONSTANTS,
  HydroMechanicalClampSolution,
  solveHydroMechanicalClamping,
} from './assemblies/hydroMechanicalKinematics';
import {
  BakeliteProcessWarning,
  INITIAL_INJECTION_TUNING,
  INJECTION_UNIT_CONSTANTS,
  InjectionTuningState,
  InjectionUnitKinematicsSolution,
  evaluateBakeliteProcessWarning,
  solveInjectionUnitKinematics,
} from './assemblies/injectionUnitKinematics';

export {
  HYDRO_CLAMP_CONSTANTS,
  INITIAL_INJECTION_TUNING,
  INJECTION_UNIT_CONSTANTS,
  evaluateBakeliteProcessWarning,
  solveHydroMechanicalClamping,
  solveInjectionUnitKinematics,
};
export type {
  BakeliteProcessWarning,
  HydroMechanicalClampSolution,
  InjectionTuningState,
  InjectionUnitKinematicsSolution,
};

export type PlcMode = 'MANUAL' | 'SEMI_AUTO' | 'AUTO';

export type MoldSealStatus =
  | 'OPEN'
  | 'APPROACHING'
  | 'LOCKING_PLUNGER'
  | 'LOCKED_HERMETIC'
  | 'OVER_TRAVEL_ALARM'
  | 'TOGGLE_CRUSH_ALARM'
  | 'CONTROLLED_VENT';

export type DegassingPhase =
  | 'IDLE'
  | 'PRE_CLOSE'
  | 'RETRACT_PLUNGER'
  | 'OPEN_V_TOGGLE'
  | 'VENT_HOLD'
  | 'RELOCK_TOGGLE'
  | 'RELOCK_PLUNGER';

export type AutoCyclePhase =
  | 'IDLE'
  | 'CLOSING'
  | 'NOZZLE_ADV'
  | 'INJECTING'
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
  /**
   * When true, simulates closing WITHOUT a mold mounted so the Plunger Ram
   * passes nominal 78% stroke and physically tests the FC2 over-travel safety switch!
   */
  overtravelTestActive: boolean;
  /**
   * Horizontal Inverted L-Bar position in mm (-15 .. +22 mm) clamped by the 4-bolt bracket:
   *  - 0 mm: standard calibrated mold thickness
   *  - -15..-1 mm: thicker mold (FC_VER trips earlier on lock)
   *  - +1..+12 mm: cycle-time & oil optimization (FC_DEVER stops plunger retraction earlier!)
   *  - > +12 mm: DANGEROUS over-advance (plunger stays too far forward -> V-Toggle collides with mold BEFORE FC1 with BP03 = 0 Bar!)
   */
  lBarOffsetMm: number;
  nozzleTarget: 'RETRACTED' | 'ADVANCED';
  screwTarget: 'RETRACTED' | 'INJECTED' | 'CHARGING';
  ejectorTarget: 'RETRACTED' | 'ADVANCED';
  /** Classic BILLION Bakelite hydraulic valve & mechanical Réglette tuning */
  injectionTuning: InjectionTuningState;
  degassingPhase: DegassingPhase;
  degassingTimerSec: number;
  autoCycleActive: boolean;
  autoCyclePhase: AutoCyclePhase;
  autoPhaseTimerSec: number;
}

export interface MachineKinematicSnapshot {
  /** 0 = doors closed, 1 = doors slid open */
  doorProgress: number;
  /** Stage 1: 0 = Single V-Toggle fully folded (deep V), 1 = 100% straight rigid column (FC1 tripped) */
  toggleProgress: number;
  /** Stage 2: 0 = Plunger Ram retracted, 0.783 = nominal 140T lock (BP03), 0.96 = FC2 safety cutoff */
  plungerProgress: number;
  /** Derived combined closing progress [0..1] for backward-compatible UI telemetry */
  clampProgress: number;
  /** Derived inverse plunger state: 1 = plunger retracted, 0 = plunger locked at nominal stroke */
  mainCylRetract: number;
  /** Limit Switch FC1 (Fin de course genouillère droite) — enables YV4 */
  fc1ToggleStraight: boolean;
  /** Safety Limit Switch FC2 (Fin de course sécurité plongeur) — aborts YV4 before seals escape */
  fc2PlungerMaxLimit: boolean;
  /** LEFT Translating Switch FC_VER (hits left face of stationary L-Bar when mold is CLOSED/LOCKED) */
  fcVerLocked: boolean;
  /** RIGHT Translating Switch FC_DEVER (hits right face of stationary L-Bar when plunger is OPEN/RETRACTED) */
  fcDeverUnlocked: boolean;
  /** Active Horizontal L-Bar setting in mm */
  lBarOffsetMm: number;
  /** True if L-Bar is advanced beyond +12 mm (blind V-Toggle mold-crush danger!) */
  toggleCrushRisk: boolean;
  /** Percentage of Plunger opening stroke saved by L-Bar optimization */
  cycleStrokeSavedPct: number;
  /** Pressure Switch BP03 (Pressostat 160 Bar) — normal lock termination signal */
  bp03PressureReached: boolean;
  /** Pilot-Operated Check Valve (Clapet anti-retour piloté) — holds 160 Bar hermetically during injection */
  pilotCheckValveLocked: boolean;
  /** Live hydraulic pressure trapped inside the Plunger Ram chamber (0..160 Bar) */
  plungerPressureBar: number;
  /** Live clamping force applied on the Bakelite mold (0..140 Metric Tons) */
  clampingTonnageT: number;
  /** Explicit seal/lock state confirming zero mold breathing during injection */
  moldSealStatus: MoldSealStatus;
  /** Active alarm code if FC2 over-travel safety tripped */
  alarmCode: string | null;
  /** 0 = carriage retracted (thermally isolated from hot mold), 1 = nozzle seated on Fixed Platen sprue */
  nozzleProgress: number;
  /** 0 = screw full back (100% max stroke), 1 = screw fully forward (injected) */
  injectProgress: number;
  /** Cumulative screw rotation angle in radians (decreases during reverse-unscrewing Bakelite charging!) */
  screwSpinRad: number;
  /** Live Back-Pressure (Contre-pression) reading in Bar during charging */
  liveBackPressureBar: number;
  /** True physical contact states of the 4 Telemecanique ZCY45 Injection Réglette limit switches */
  fcInjContact: boolean;
  fcDosContact: boolean;
  fcBuseAvContact: boolean;
  fcBuseArContact: boolean;
  /** Active Bakelite process advisory warning from valve tuning or nozzle heat soak */
  bakeliteWarningCode: BakeliteProcessWarning;
  bakeliteWarningArabic: string | null;
  /** 0 = ejector retracted, 1 = ejector pins advanced */
  ejectorProgress: number;
  /** 0 = cured Bakelite part seated on core, 0..1 = part physically dropping under gravity into catch chute */
  ejectedPartDropNorm: number;
  /** Live Bakelite phenolic powder column level inside Hopper sight-glass [0.22 .. 0.92] */
  hopperPowderNorm: number;
  /** Current Bakelite mold temperature in °C */
  barrelTempC: number;
  /** Live hydraulic system pressure in Bar */
  systemPressureBar: number;
  /** True ONLY during explicit manual controlled Bakelite Degassing vent (NEVER during injection!) */
  degassingVentActive: boolean;
  /** Active BILLION manifold solenoid coil IDs (e.g. 'YV3', 'YV4', 'YV18', 'YV10', 'YV5', 'YV11') */
  activeSolenoids: string[];
  /** Active MC600AM field input codes (e.g. 'X00', 'X01', 'FC1', 'BP03', 'FC2', 'X03') */
  activeInputs: string[];
  /** Human-readable Arabic status summary */
  statusArabic: string;
}

export const INITIAL_MACHINE_CONTROL_STATE: MachineControlState = {
  plcMode: 'MANUAL',
  motorOn: true,
  heaterOn: true,
  doorsMode: 'CLOSED',
  clampTarget: 'OPEN',
  overtravelTestActive: false,
  lBarOffsetMm: 0,
  nozzleTarget: 'RETRACTED',
  screwTarget: 'RETRACTED',
  ejectorTarget: 'RETRACTED',
  injectionTuning: { ...INITIAL_INJECTION_TUNING },
  degassingPhase: 'IDLE',
  degassingTimerSec: 0,
  autoCycleActive: false,
  autoCyclePhase: 'IDLE',
  autoPhaseTimerSec: 0,
};

export const INITIAL_MACHINE_SNAPSHOT: MachineKinematicSnapshot = {
  doorProgress: 0,
  toggleProgress: 0,
  plungerProgress: 0,
  clampProgress: 0,
  mainCylRetract: 1,
  fc1ToggleStraight: false,
  fc2PlungerMaxLimit: false,
  fcVerLocked: false,
  fcDeverUnlocked: true,
  lBarOffsetMm: 0,
  toggleCrushRisk: false,
  cycleStrokeSavedPct: 0,
  bp03PressureReached: false,
  pilotCheckValveLocked: false,
  plungerPressureBar: 0,
  clampingTonnageT: 0,
  moldSealStatus: 'OPEN',
  alarmCode: null,
  nozzleProgress: 0,
  injectProgress: 1 - INITIAL_INJECTION_TUNING.dosageStopPct / 100,
  screwSpinRad: 0,
  liveBackPressureBar: 0,
  fcInjContact: false,
  fcDosContact: true,
  fcBuseAvContact: false,
  fcBuseArContact: true,
  bakeliteWarningCode: 'NONE',
  bakeliteWarningArabic: null,
  ejectorProgress: 0,
  ejectedPartDropNorm: 0,
  hopperPowderNorm: 0.86,
  barrelTempC: 175,
  systemPressureBar: 18,
  degassingVentActive: false,
  activeSolenoids: [],
  activeInputs: ['X00', 'X01', 'FC_DEVER', 'X07', 'FC_DOS', 'X14', 'X15', 'X16'],
  statusArabic: 'جاهز · القالب مفتوح (ركبة V مثنية · FC_DEVER مفعّل · الفوهة معزولة X07)',
};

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
 * Pure deterministic simulation step for the BILLION H 485/140 Hydro-Mechanical
 * clamping system, Pilot Check Valve hermetic locking, FC1/FC2/BP03 sensors,
 * zero-breathing injection, and authentic hydraulic auxiliaries.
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
  const C = HYDRO_CLAMP_CONSTANTS;
  const dt = Math.max(0.001, Math.min(dtRaw, 0.1));
  const ctrl: MachineControlState = {
    ...prevCtrl,
    lBarOffsetMm: Math.max(
      C.lBarMinOffsetMm,
      Math.min(C.lBarMaxOffsetMm, prevCtrl.lBarOffsetMm ?? 0),
    ),
  };
  const lBarKinPreview = solveHydroMechanicalClamping(
    prevSnap.toggleProgress,
    prevSnap.plungerProgress,
    ctrl.lBarOffsetMm,
  );
  const retractStop = lBarKinPreview.plungerRetractStopProgress;
  const lockTarget = lBarKinPreview.plungerLockTargetProgress;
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

  // 3. Auto/Semi-Auto sequenced cycle orchestration (STRICT ZERO-BREATHING DURING INJECTION!)
  if (ctrl.autoCycleActive && interlock.ok) {
    ctrl.overtravelTestActive = false;
    ctrl.autoPhaseTimerSec += dt;
    switch (ctrl.autoCyclePhase) {
      case 'CLOSING':
        ctrl.clampTarget = 'CLOSED';
        if (
          snap.fc1ToggleStraight &&
          snap.bp03PressureReached &&
          snap.pilotCheckValveLocked
        ) {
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
        // Mold stays 100% hermetically locked at 160 Bar / 140 T — ZERO mold breathing!
        ctrl.screwTarget = 'INJECTED';
        if (snap.injectProgress >= 0.995) {
          // Crucial Bakelite step: Pull Nozzle BACK (Recul Buse · YV9) to isolate from hot 175°C mold during Charging!
          ctrl.nozzleTarget = 'RETRACTED';
          ctrl.autoCyclePhase = 'CHARGING';
          ctrl.screwTarget = 'CHARGING';
          ctrl.autoPhaseTimerSec = 0;
        }
        break;
      case 'CHARGING': {
        ctrl.nozzleTarget = 'RETRACTED';
        ctrl.screwTarget = 'CHARGING';
        const dosageTarget = 1 - ctrl.injectionTuning.dosageStopPct / 100;
        if (
          snap.injectProgress <= dosageTarget + 0.01 &&
          ctrl.autoPhaseTimerSec >= 0.7
        ) {
          ctrl.screwTarget = 'RETRACTED';
          ctrl.nozzleTarget = 'RETRACTED';
          ctrl.autoCyclePhase = 'OPENING';
          ctrl.clampTarget = 'OPEN';
          ctrl.autoPhaseTimerSec = 0;
        }
        break;
      }
      case 'OPENING':
        ctrl.nozzleTarget = 'RETRACTED';
        ctrl.clampTarget = 'OPEN';
        if (
          snap.toggleProgress <= 0.01 &&
          snap.plungerProgress <= retractStop + 0.015 &&
          snap.nozzleProgress <= 0.02
        ) {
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
  snap.alarmCode = null;

  if (interlock.ok) {
    // 4A. Hydro-Mechanical Clamping & Optional Manual Controlled Degassing FSM
    if (ctrl.degassingPhase !== 'IDLE') {
      ctrl.overtravelTestActive = false;
      ctrl.degassingTimerSec += dt;
      switch (ctrl.degassingPhase) {
        case 'PRE_CLOSE': {
          ctrl.clampTarget = 'CLOSED';
          if (snap.toggleProgress < C.fc1StraightThreshold) {
            snap.toggleProgress = moveToward(snap.toggleProgress, 1, dt * 1.45);
            snap.plungerProgress = moveToward(snap.plungerProgress, 0, dt * 2.0);
            snap.pilotCheckValveLocked = false;
            snap.plungerPressureBar = 0;
            solenoids.push('YV3', 'YP1');
            pressureBar = 85;
            statusArabic = 'التنفيس: استقامة ركبة V أولاً (YV3 → FC1)';
          } else {
            snap.toggleProgress = 1;
            snap.plungerProgress = moveToward(
              snap.plungerProgress,
              C.nominalLockPlunger,
              dt * 1.4,
            );
            const lockRatio = snap.plungerProgress / C.nominalLockPlunger;
            snap.plungerPressureBar = Math.round(
              lockRatio >= 0.98 ? C.bp03LockBar : 55 + lockRatio * 95,
            );
            solenoids.push('YV4');
            pressureBar = snap.plungerPressureBar;
            statusArabic = 'التنفيس: دفع فيران Plongeur حتى BP03 (160 Bar)';
            if (snap.plungerProgress >= C.nominalLockPlunger - 0.004) {
              snap.plungerProgress = C.nominalLockPlunger;
              snap.plungerPressureBar = C.bp03LockBar;
              snap.pilotCheckValveLocked = true;
              ctrl.degassingPhase = 'RETRACT_PLUNGER';
              ctrl.degassingTimerSec = 0;
            }
          }
          break;
        }
        case 'RETRACT_PLUNGER': {
          // Step 1: Déverrouillage (YV18) pilot-opens Clapet anti-retour and retracts Plunger FIRST!
          snap.pilotCheckValveLocked = false;
          snap.plungerProgress = moveToward(snap.plungerProgress, 0, dt * 1.75);
          snap.plungerPressureBar = Math.round(snap.plungerProgress * 45);
          solenoids.push('YV18');
          pressureBar = 84;
          statusArabic =
            'التنفيس (1/4): فتح صمام Clapet وتراجع فيران Plongeur أولاً (YV18)';
          if (snap.plungerProgress <= 0.01) {
            snap.plungerProgress = 0;
            snap.plungerPressureBar = 0;
            ctrl.degassingPhase = 'OPEN_V_TOGGLE';
            ctrl.degassingTimerSec = 0;
          }
          break;
        }
        case 'OPEN_V_TOGGLE': {
          // Step 2: Only after Plunger is fully retracted, YV10 folds V-Toggle slightly to vent gas
          snap.plungerProgress = 0;
          snap.plungerPressureBar = 0;
          snap.pilotCheckValveLocked = false;
          snap.toggleProgress = moveToward(
            snap.toggleProgress,
            C.degassingOpenToggleProgress,
            dt * 1.15,
          );
          snap.degassingVentActive = snap.toggleProgress < 0.94;
          solenoids.push('YV10');
          pressureBar = 62;
          statusArabic =
            'التنفيس (2/4): فتح متحكَّم فيه لركبة V (YV10) لتفريغ الغازات';
          if (
            Math.abs(snap.toggleProgress - C.degassingOpenToggleProgress) <=
            0.005
          ) {
            ctrl.degassingPhase = 'VENT_HOLD';
            ctrl.degassingTimerSec = 0;
          }
          break;
        }
        case 'VENT_HOLD': {
          snap.plungerProgress = 0;
          snap.plungerPressureBar = 0;
          snap.degassingVentActive = true;
          pressureBar = 24;
          statusArabic =
            'التنفيس (3/4): ثبات تفريغ غازات الباكيليت (Controlled Vent)';
          if (ctrl.degassingTimerSec >= 0.65) {
            ctrl.degassingPhase = 'RELOCK_TOGGLE';
            ctrl.degassingTimerSec = 0;
          }
          break;
        }
        case 'RELOCK_TOGGLE': {
          snap.plungerProgress = 0;
          snap.toggleProgress = moveToward(snap.toggleProgress, 1, dt * 1.35);
          solenoids.push('YV3', 'YP1');
          pressureBar = 92;
          statusArabic =
            'التنفيس (4/4): إعادة استقامة ركبة V حتى لمس FC1 (YV3)';
          if (snap.toggleProgress >= C.fc1StraightThreshold) {
            snap.toggleProgress = 1;
            ctrl.degassingPhase = 'RELOCK_PLUNGER';
            ctrl.degassingTimerSec = 0;
          }
          break;
        }
        case 'RELOCK_PLUNGER': {
          snap.toggleProgress = 1;
          snap.plungerProgress = moveToward(
            snap.plungerProgress,
            C.nominalLockPlunger,
            dt * 1.5,
          );
          const lockRatio = snap.plungerProgress / C.nominalLockPlunger;
          snap.plungerPressureBar = Math.round(
            lockRatio >= 0.98 ? C.bp03LockBar : 60 + lockRatio * 95,
          );
          solenoids.push('YV4');
          pressureBar = snap.plungerPressureBar;
          statusArabic =
            'اكتمال التنفيس · إحكام Plongeur عند BP03 (160 Bar / 140 T)';
          if (snap.plungerProgress >= C.nominalLockPlunger - 0.004) {
            snap.plungerProgress = C.nominalLockPlunger;
            snap.plungerPressureBar = C.bp03LockBar;
            snap.pilotCheckValveLocked = true;
            ctrl.degassingPhase = 'IDLE';
            ctrl.clampTarget = 'CLOSED';
            ctrl.degassingTimerSec = 0;
          }
          break;
        }
      }
    } else if (ctrl.clampTarget === 'CLOSED') {
      // REAR EJECTOR FIN DE COURSE (X14) INTERLOCK:
      // Mold CANNOT close while hydraulic ejector pins are extended (ejectorProgress > 0.05), protecting mold cores!
      if (snap.ejectorProgress > 0.05 && snap.toggleProgress < 0.15) {
        snap.plungerProgress = retractStop;
        snap.plungerPressureBar = 0;
        snap.pilotCheckValveLocked = false;
        snap.alarmCode = 'ALM-EJECT';
        statusArabic =
          'إنترلوك الطاردة X14 (ALM-EJECT): ممنوع غلق القالب قبل تراجع الطاردة بالكامل لحماية القالب';
      } else if (
        !ctrl.overtravelTestActive &&
        lBarKinPreview.toggleCrushRisk &&
        snap.toggleProgress < C.fc1StraightThreshold
      ) {
        // CRITICAL MECHANICAL DANGER (L-Bar slid too far forward > +12 mm):
        // FC_DEVER stopped the Plunger Ram too far forward (retractStop > 0.17), so during Stage 1
        // the small V-Toggle cylinder (YV3) drives the mold halves into premature hard collision BEFORE
        // reaching 180° straightness (FC1), multiplying mechanical force BLINDLY with 0 Bar on BP03!
        snap.plungerProgress = moveToward(snap.plungerProgress, retractStop, dt * 1.4);
        snap.plungerPressureBar = 0;
        snap.pilotCheckValveLocked = false;
        if (snap.toggleProgress < C.toggleCrushImpactProgress) {
          snap.toggleProgress = moveToward(
            snap.toggleProgress,
            C.toggleCrushImpactProgress,
            dt * 1.45,
          );
          solenoids.push('YV3');
          pressureBar = 96;
          statusArabic =
            'تحذير خطير: الفيران Plongeur متقدم بسبب البارة L — الركبة تقترب من الاصطدام قبل FC1!';
        } else {
          snap.toggleProgress = C.toggleCrushImpactProgress;
          snap.alarmCode = 'ALM-TOGGLE-CRUSH';
          ctrl.autoCycleActive = false;
          ctrl.autoCyclePhase = 'IDLE';
          pressureBar = 18;
          statusArabic = `خطر تهرس القالب بالركبة (ALM-TOGGLE-CRUSH)! البارة L متقدمة (+${ctrl.lBarOffsetMm}mm) فاصطدم القالب قبل FC1 وحساس BP03 = 0 Bar لا يراقب فيران الركبة!`;
        }
      } else if (snap.toggleProgress < C.fc1StraightThreshold) {
        // STRICT TWO-STAGE HYDRO-MECHANICAL CLOSING:
        // Stage 1: Small Approach Cylinder straightens Single V-Toggle until FC1 === true.
        // Plunger stays parked at its FC_DEVER rest stop (0 at nominal, or early stop when L-bar saves stroke!).
        snap.toggleProgress = moveToward(snap.toggleProgress, 1, dt * 1.45);
        snap.plungerProgress = moveToward(snap.plungerProgress, retractStop, dt * 2.0);
        snap.plungerPressureBar = 0;
        snap.pilotCheckValveLocked = false;
        solenoids.push('YV3', ...(snap.toggleProgress > 0.78 ? ['YP1'] : []));
        pressureBar = 88;
        statusArabic =
          'المرحلة 1: استقامة ركبة V بالأسطوانة الصغيرة (YV3) نحو الحساس FC1';
      } else {
        snap.toggleProgress = 1;

        if (
          ctrl.overtravelTestActive ||
          lockTarget >= C.fc2OvertravelThreshold - 0.002
        ) {
          // Over-Travel Safety Cutoff (No Mold Resistance OR L-Bar pushed into FC2 red-line):
          // Red safety switch FC2 ALWAYS overrides and cuts YV4 before plunger seals can escape!
          if (snap.plungerProgress < C.fc2OvertravelThreshold) {
            snap.plungerProgress = moveToward(
              snap.plungerProgress,
              C.fc2OvertravelThreshold,
              dt * 0.95,
            );
            if (snap.plungerProgress >= C.fc2OvertravelThreshold) {
              snap.plungerProgress = C.fc2OvertravelThreshold;
              snap.pilotCheckValveLocked = false;
              snap.plungerPressureBar = 0;
              snap.alarmCode = 'ALM-PLONG';
              pressureBar = 18;
              statusArabic =
                'إنذار أمان FC2 (ALM-PLONG): إيقاف YV4 فوراً لحماية فيران Plongeur من الخروج!';
            } else {
              snap.pilotCheckValveLocked = false;
              snap.plungerPressureBar = 42; // Low pressure because no mold resists!
              solenoids.push('YV4');
              pressureBar = 48;
              statusArabic =
                'اختبار أمان بدون قالب: تقدم فيران Plongeur نحو حد الأمان FC2...';
            }
          } else {
            // FC2 Physically Tripped -> Immediate YV4 Cutoff before ram exits seals!
            snap.plungerProgress = C.fc2OvertravelThreshold;
            snap.pilotCheckValveLocked = false;
            snap.plungerPressureBar = 0;
            snap.alarmCode = 'ALM-PLONG';
            pressureBar = 18;
            statusArabic =
              'إنذار أمان FC2 (ALM-PLONG): إيقاف YV4 فوراً لحماية فيران Plongeur من الخروج!';
          }
        } else {
          // Normal Mold Locking adapted to L-Bar setting:
          // Plunger advances until LEFT switch FC_VER strikes left face of L-Bar AND BP03 hits 160 Bar -> Pilot Check Valve LOCKED!
          if (snap.plungerProgress < lockTarget - 0.003) {
            snap.plungerProgress = moveToward(
              snap.plungerProgress,
              lockTarget,
              dt * 1.25,
            );
            if (snap.plungerProgress >= lockTarget - 0.003) {
              snap.plungerProgress = lockTarget;
              snap.plungerPressureBar = C.bp03LockBar;
              snap.pilotCheckValveLocked = true;
              pressureBar = Math.max(pressureBar, 24);
            } else {
              const span = Math.max(0.08, lockTarget - retractStop);
              const r = Math.max(
                0,
                Math.min(1, (snap.plungerProgress - retractStop) / span),
              );
              snap.plungerPressureBar = Math.round(45 + r * 112);
              snap.pilotCheckValveLocked = false;
              solenoids.push('YV4');
              pressureBar = snap.plungerPressureBar;
              statusArabic =
                'المرحلة 2 (FC1 مفعّل): دفع فيران Plongeur 140T نحو FC_VER (الشمال) و BP03 (YV4)';
            }
          } else if (snap.plungerProgress > lockTarget + 0.005) {
            // Returning cleanly from an earlier FC2 overtravel test or wider L-Bar back to target lock
            snap.plungerProgress = moveToward(
              snap.plungerProgress,
              lockTarget,
              dt * 1.5,
            );
            snap.plungerPressureBar = 60;
            solenoids.push('YV18');
            pressureBar = 72;
            statusArabic = 'إرجاع فيران Plongeur إلى نقطة القفل المضبوطة بالبارة L (FC_VER / BP03)';
          } else {
            // Hermetically Sealed at 160 Bar / 140 T via Clapet anti-retour piloté — YV4 de-energized!
            snap.plungerProgress = lockTarget;
            snap.plungerPressureBar = C.bp03LockBar;
            snap.pilotCheckValveLocked = true;
            pressureBar = Math.max(pressureBar, 24); // System idle while Clapet holds 160 Bar trapped!
          }
        }
      }
    } else {
      // STRICT TWO-STAGE OPENING WITH INVERTED L-BAR RIGHT SWITCH (FC_DEVER):
      // Stage 1: Déverrouillage (YV18) pilot-opens Clapet anti-retour & retracts Massive Plunger FIRST
      //          until RIGHT switch FC_DEVER physically strikes the right face of the stationary L-Bar!
      // Stage 2: ONLY once Plunger reaches FC_DEVER stop (<= retractStop + 0.015), YV10 folds Single V-Toggle!
      ctrl.overtravelTestActive = false;
      if (snap.plungerProgress > retractStop + 0.015) {
        snap.pilotCheckValveLocked = false;
        snap.plungerProgress = moveToward(
          snap.plungerProgress,
          retractStop,
          dt * 1.65,
        );
        snap.plungerPressureBar = Math.round(
          Math.max(0, snap.plungerProgress - retractStop) * 38,
        );
        solenoids.push('YV18');
        pressureBar = 82;
        statusArabic =
          'فتح القالب (1/2): فتح Clapet وتراجع Plongeur حتى يلمس FC_DEVER (اليمين) بارة L (YV18)';
      } else if (snap.toggleProgress > 0.005) {
        snap.plungerProgress = moveToward(snap.plungerProgress, retractStop, dt * 1.65);
        snap.plungerPressureBar = 0;
        snap.pilotCheckValveLocked = false;
        snap.toggleProgress = moveToward(snap.toggleProgress, 0, dt * 1.4);
        solenoids.push('YV10');
        pressureBar = 70;
        statusArabic =
          'فتح القالب (2/2): توقف Plongeur عند FC_DEVER · سحب الأسطوانة الصغيرة وانثناء ركبة V (YV10)';
      } else {
        snap.plungerProgress = moveToward(snap.plungerProgress, retractStop, dt * 1.65);
        snap.toggleProgress = 0;
        snap.plungerPressureBar = 0;
        snap.pilotCheckValveLocked = false;
      }
    }

    // 4B. Nozzle Carriage Advance / Return (Vérin de Ponton / Buse: Y01→YV8 / Y05→YV9)
    const nozzleGoal = ctrl.nozzleTarget === 'ADVANCED' ? 1 : 0;
    if (Math.abs(snap.nozzleProgress - nozzleGoal) > 0.005) {
      snap.nozzleProgress = moveToward(snap.nozzleProgress, nozzleGoal, dt * 1.55);
      solenoids.push(nozzleGoal === 1 ? 'YV8' : 'YV9');
      pressureBar = Math.max(pressureBar, 76);
      statusArabic =
        nozzleGoal === 1
          ? 'تقدم طاولة الفوهة نحو القالب (Vérin Buse · YV8 → X06)'
          : 'تراجع طاولة الفوهة للعزل الحراري عن القالب الساخن (YV9 → X07)';
    }

    // 4C. Screw Injection (YV5 + Débit d'injection), Reverse-Unscrewing Charging (YV11 + Contre-pression -> FC_DOS), & Suck-Back (YV27)
    const injPreview = solveInjectionUnitKinematics(
      snap.nozzleProgress,
      snap.injectProgress,
      ctrl.injectionTuning,
    );
    snap.liveBackPressureBar = 0;

    if (ctrl.screwTarget === 'INJECTED') {
      if (snap.injectProgress < 0.995) {
        snap.injectProgress = moveToward(
          snap.injectProgress,
          1,
          dt * injPreview.effectiveInjectRate,
        );
        solenoids.push('YV5');
        pressureBar = Math.max(pressureBar, 148);
        // Guarantee hermetic mold lock stays untouched during Bakelite injection
        if (snap.pilotCheckValveLocked) {
          snap.plungerPressureBar = C.bp03LockBar;
          snap.degassingVentActive = false;
        }
        statusArabic = snap.pilotCheckValveLocked
          ? `حقن الباكيليت (YV5 · تدفق ${ctrl.injectionTuning.injectionFlowPct}%) · القالب محكم 140T (0 رايش)`
          : `حقن الباكيليت (YV5 · تدفق ${ctrl.injectionTuning.injectionFlowPct}%) نحو FC_INJ`;
      }
    } else if (ctrl.screwTarget === 'CHARGING') {
      const targetDosage = injPreview.dosageTargetInjectProgress;
      if (snap.injectProgress > targetDosage + 0.005) {
        // Authentic Bakelite Charging: screw spins IN REVERSE (unscrewing) while retreating slowly against Contre-pression!
        snap.screwSpinRad =
          (snap.screwSpinRad + dt * injPreview.effectiveScrewRpmRadSec) %
          (Math.PI * 200);
        snap.injectProgress = moveToward(
          snap.injectProgress,
          targetDosage,
          dt * injPreview.effectiveChargeRate,
        );
        // Live Bakelite powder depletion inside Hopper sight-glass during Dosage (`CHARGING`)
        snap.hopperPowderNorm = Math.max(0.2, snap.hopperPowderNorm - dt * 0.14);
        snap.liveBackPressureBar = ctrl.injectionTuning.backPressureBar;
        solenoids.push('YV11');
        pressureBar = Math.max(
          pressureBar,
          78 + ctrl.injectionTuning.backPressureBar,
        );
        statusArabic = `تعبئة الباكيليت (دوران عكسي YV11 · ضغط معاكس ${ctrl.injectionTuning.backPressureBar} Bar) نحو FC_DOS`;
      } else {
        // Physical contact with adjustable FC_DOS cam stops charging cleanly!
        snap.injectProgress = targetDosage;
        snap.liveBackPressureBar = 0;
        if (!ctrl.autoCycleActive) {
          ctrl.screwTarget = 'RETRACTED';
          statusArabic = `اكتمال الجرعة عند FC_DOS (${injPreview.shotVolumeCm3} cm³) · جاهز للحقن`;
        }
      }
    } else {
      const targetDosage = injPreview.dosageTargetInjectProgress;
      if (Math.abs(snap.injectProgress - targetDosage) > 0.005 && snap.injectProgress < targetDosage) {
        snap.injectProgress = moveToward(snap.injectProgress, targetDosage, dt * 1.1);
        solenoids.push('YV27');
        pressureBar = Math.max(pressureBar, 54);
      } else if (snap.injectProgress > targetDosage + 0.005 && snap.injectProgress < 0.995) {
        snap.injectProgress = moveToward(snap.injectProgress, targetDosage, dt * 1.1);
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

  // 4E. Pneumatic Hopper Auto-Refill when powder drops below 24% & not actively charging
  if (snap.hopperPowderNorm <= 0.24 && !solenoids.includes('YV11')) {
    snap.hopperPowderNorm = 0.88;
  }

  // 4F. Molded Bakelite Part Gravity Drop Physics:
  //  - Once mold is open and ejector pins push past 70% stroke, the Bakelite part detaches off the core
  //    and falls smoothly under gravity (`0 -> 1`) into the lower catch chute.
  //  - Closing the mold resets the next cured Bakelite part cleanly inside the cavity (`0`).
  if (snap.toggleProgress >= 0.65) {
    snap.ejectedPartDropNorm = 0;
  } else if (
    snap.ejectedPartDropNorm > 0 ||
    (snap.toggleProgress < 0.25 && snap.ejectorProgress >= 0.7)
  ) {
    snap.ejectedPartDropNorm = Math.min(1, snap.ejectedPartDropNorm + dt * 1.45);
  }

  // 5. Derive physical hydro-mechanical sensors, tonnage, seal state & backward-compat scalars
  const kin = solveHydroMechanicalClamping(
    snap.toggleProgress,
    snap.plungerProgress,
    ctrl.lBarOffsetMm,
  );
  snap.fc1ToggleStraight = kin.fc1Tripped;
  snap.fc2PlungerMaxLimit = kin.fc2Tripped;
  snap.fcVerLocked = kin.fcVerTripped;
  snap.fcDeverUnlocked = kin.fcDeverTripped;
  snap.lBarOffsetMm = kin.lBarOffsetMm;
  snap.toggleCrushRisk = kin.toggleCrushRisk;
  snap.cycleStrokeSavedPct = kin.cycleStrokeSavedPct;
  snap.bp03PressureReached =
    snap.fc1ToggleStraight &&
    !snap.fc2PlungerMaxLimit &&
    snap.plungerPressureBar >= C.bp03LockBar - 2;

  snap.clampingTonnageT = snap.bp03PressureReached
    ? C.maxTonnageT
    : Math.round((snap.plungerPressureBar / C.bp03LockBar) * C.maxTonnageT);

  // Derived overall clampProgress [0..1] (0 = open, 0.714 = V-toggle straight, 1.0 = locked at 140T)
  const totalNominalTravel = C.toggleApproachStroke + C.plungerNominalLockStroke;
  snap.clampProgress = Math.max(
    0,
    Math.min(
      1,
      (snap.toggleProgress * C.toggleApproachStroke +
        Math.min(snap.plungerProgress, C.nominalLockPlunger) *
          C.plungerMaxStroke) /
        totalNominalTravel,
    ),
  );
  snap.mainCylRetract = Math.max(
    0,
    Math.min(1, 1 - snap.plungerProgress / C.nominalLockPlunger),
  );

  // Explicit Mold Seal State
  if (snap.alarmCode === 'ALM-TOGGLE-CRUSH') {
    snap.moldSealStatus = 'TOGGLE_CRUSH_ALARM';
  } else if (snap.fc2PlungerMaxLimit) {
    snap.moldSealStatus = 'OVER_TRAVEL_ALARM';
    snap.alarmCode = 'ALM-PLONG';
  } else if (snap.degassingVentActive) {
    snap.moldSealStatus = 'CONTROLLED_VENT';
  } else if (snap.pilotCheckValveLocked && snap.bp03PressureReached) {
    snap.moldSealStatus = 'LOCKED_HERMETIC';
  } else if (snap.fc1ToggleStraight && snap.plungerProgress > retractStop + 0.02) {
    snap.moldSealStatus = 'LOCKING_PLUNGER';
  } else if (snap.toggleProgress > 0.02) {
    snap.moldSealStatus = 'APPROACHING';
  } else {
    snap.moldSealStatus = 'OPEN';
  }

  // Idle refined status when nothing is actively transitioning
  if (
    solenoids.length === 0 &&
    interlock.ok &&
    !ctrl.autoCycleActive &&
    !snap.fc2PlungerMaxLimit &&
    snap.alarmCode !== 'ALM-TOGGLE-CRUSH' &&
    snap.alarmCode !== 'ALM-EJECT'
  ) {
    if (snap.pilotCheckValveLocked && snap.bp03PressureReached) {
      statusArabic =
        'القالب مقفل بإحكام 140T (FC1 + FC_VER + BP03 160Bar + Clapet محكم · 0 رايش)';
    } else if (
      snap.toggleProgress <= 0.005 &&
      Math.abs(snap.plungerProgress - retractStop) <= 0.02
    ) {
      statusArabic =
        kin.cycleStrokeSavedPct > 0
          ? `القالب مفتوح (FC_DEVER أوقف Plongeur مبكراً · توفير ${kin.cycleStrokeSavedPct}% من الشوط)`
          : 'القالب مفتوح (ركبة V مثنية · FC_DEVER مفعّل · Plongeur متراجع) · جاهز للدورة';
    }
  }

  snap.statusArabic = statusArabic;
  snap.systemPressureBar = Math.round(
    Math.max(pressureBar, snap.pilotCheckValveLocked ? 0 : snap.plungerPressureBar),
  );
  snap.activeSolenoids = Array.from(new Set(solenoids));

  // 6. Real MC600AM & Mechanical Réglette Physical Limit Switch States (ONLY active on real physical contact!)
  const injSol = solveInjectionUnitKinematics(
    snap.nozzleProgress,
    snap.injectProgress,
    ctrl.injectionTuning,
  );
  snap.fcInjContact = injSol.fcInjContact;
  snap.fcDosContact = injSol.fcDosContact;
  snap.fcBuseAvContact = injSol.fcBuseAvContact;
  snap.fcBuseArContact = injSol.fcBuseArContact;

  const warningEval = evaluateBakeliteProcessWarning({
    tuning: ctrl.injectionTuning,
    nozzleSeated: snap.fcBuseAvContact,
    heaterOn: ctrl.heaterOn,
    screwInjected: snap.fcInjContact,
    isInjectingNow: solenoids.includes('YV5'),
  });
  snap.bakeliteWarningCode = warningEval.code;
  snap.bakeliteWarningArabic = warningEval.messageArabic;

  const inputs: string[] = [];
  if (snap.doorProgress < 0.08) {
    inputs.push('X00', 'X01', 'X15', 'X16');
  }
  if (snap.fc1ToggleStraight) {
    inputs.push('FC1');
  }
  if (snap.fcVerLocked) {
    inputs.push('FC_VER');
  }
  if (snap.fcDeverUnlocked) {
    inputs.push('FC_DEVER');
  }
  if (snap.bp03PressureReached) {
    inputs.push('BP03', 'X03');
  }
  if (snap.fc2PlungerMaxLimit) {
    inputs.push('FC2');
  }
  if (ctrl.screwTarget === 'CHARGING' && interlock.ok && solenoids.includes('YV11')) {
    inputs.push('X05');
  }
  if (snap.fcInjContact) {
    inputs.push('FC_INJ');
  }
  if (snap.fcDosContact) {
    inputs.push('FC_DOS');
  }
  if (snap.fcBuseAvContact) {
    inputs.push('X06');
  }
  if (snap.fcBuseArContact) {
    inputs.push('X07');
  }
  if (snap.ejectorProgress >= 0.98) {
    inputs.push('X13');
  } else if (snap.ejectorProgress <= 0.02) {
    inputs.push('X14');
  }
  snap.activeInputs = inputs;

  const targetPlungerWhenClosed =
    ctrl.overtravelTestActive || lockTarget >= C.fc2OvertravelThreshold - 0.002
      ? C.fc2OvertravelThreshold
      : lockTarget;
  const targetDosage = injSol.dosageTargetInjectProgress;

  const clampCanClose =
    (snap.ejectorProgress <= 0.05 || snap.toggleProgress >= 0.15) &&
    snap.alarmCode !== 'ALM-TOGGLE-CRUSH';

  const moving =
    Math.abs(snap.doorProgress - targetDoor) > 0.002 ||
    Math.abs(snap.barrelTempC - targetTemp) > 0.2 ||
    (snap.ejectedPartDropNorm > 0 && snap.ejectedPartDropNorm < 0.999) ||
    ctrl.degassingPhase !== 'IDLE' ||
    ctrl.autoCycleActive ||
    (interlock.ok &&
      ((ctrl.clampTarget === 'CLOSED' &&
        clampCanClose &&
        (snap.toggleProgress < C.fc1StraightThreshold ||
          Math.abs(snap.plungerProgress - targetPlungerWhenClosed) > 0.005 ||
          (!ctrl.overtravelTestActive &&
            targetPlungerWhenClosed < C.fc2OvertravelThreshold - 0.002 &&
            !snap.pilotCheckValveLocked) ||
          ((ctrl.overtravelTestActive ||
            targetPlungerWhenClosed >= C.fc2OvertravelThreshold - 0.002) &&
            !snap.fc2PlungerMaxLimit))) ||
        (ctrl.clampTarget === 'OPEN' &&
          (Math.abs(snap.plungerProgress - retractStop) > 0.015 ||
            snap.toggleProgress > 0.005)) ||
        Math.abs(
          snap.nozzleProgress - (ctrl.nozzleTarget === 'ADVANCED' ? 1 : 0),
        ) > 0.005 ||
        (ctrl.screwTarget === 'INJECTED' && snap.injectProgress < 0.995) ||
        (ctrl.screwTarget === 'CHARGING' &&
          snap.injectProgress > targetDosage + 0.005) ||
        Math.abs(
          snap.ejectorProgress - (ctrl.ejectorTarget === 'ADVANCED' ? 1 : 0),
        ) > 0.005));

  return { control: ctrl, snapshot: snap, moving };
}
