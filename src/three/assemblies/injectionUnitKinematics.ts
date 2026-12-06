import { MACHINE_DIMENSIONS as D } from '../../data/machineSchema';

/**
 * Pure mechanical & hydraulic parameters for the classic BILLION
 * Thermoset Bakelite Injection Unit (Unité d'injection Thermodurcissable):
 *
 *  - Screw Rotation (Moteur Hydraulique + YV11): Spins in REVERSE during
 *    charging ("unscrewing") to pull Bakelite powder from Hopper (Trémie)
 *    through the Hot-Oil Copper-Coiled Barrel (Fourreau) while retreating.
 *  - Back-Pressure Valve (Soupape de Contre-Pression, 0–35 Bar): Hydraulic
 *    throttling/relief valve on the injection cylinder oil return line during
 *    charging. Creates controlled resistance to homogenize Bakelite, purge
 *    trapped air/gas out the hopper, and stabilize shot weight (warn > 22 Bar:
 *    excessive shear heat causes premature curing inside the barrel!).
 *  - Injection Flow Control Valve (Régulateur de Débit d'Injection, 15–100%):
 *    Sets linear screw advance velocity (YV5) independently of pressure
 *    (warn < 30%: runner premature polymerization; > 85%: nozzle shear burn).
 *  - Carriage / Nozzle Cylinder (Vérin de Ponton / Buse, YV8/YV9):
 *    Crucial in Bakelite! Pulls the warm oil-heated nozzle BACK from the very
 *    hot (175°C) Bakelite mold after injection to prevent curing inside the tip!
 *  - Mechanical Réglettes + 4 Authentic Telemecanique ZCY45 Limit Switches:
 *    FC_INJ (Screw Forward), FC_DOS (Adjustable Dosage Cam), FC_BUSE_AV (X06),
 *    FC_BUSE_AR (X07). Every LED activates ONLY upon true geometric contact!
 */
export const INJECTION_UNIT_CONSTANTS = {
  /** Max linear axial stroke of the Bakelite Screw relative to the carriage (~32% of barrel, authentic 3.5D Bakelite stroke) */
  screwMaxStrokeX: 0.82,
  /** Max linear advance/retract stroke of the whole Injection Carriage (Ponton/Buse) */
  carriageMaxStrokeX: 0.36,
  /** Screw Réglette rail reference X in InjectionCarriageGroup local space (front of stroke = full injection) */
  screwRailFrontX: 3.96,
  /** Screw Réglette rail length (spans full screw travel + margin cleanly between yokes) */
  screwRailLen: 1.34,
  /** Fixed X of FC_INJ (Forward/End-of-Injection ZCY45 switch) on Screw Réglette */
  fcInjLocalX: 4.06,
  /** World X of FC_BUSE_AV (Nozzle Seated on Hot Mold) on stationary Base Réglette */
  fcBuseAvWorldX: 3.4,
  /** World X of FC_BUSE_AR (Nozzle Retracted / Thermal Isolation) on stationary Base Réglette */
  fcBuseArWorldX: 3.76,
  /** Half-width of physical cam-to-roller engagement zone (units) for exact visual contact */
  rollerContactZoneX: 0.045,
  /** Back-Pressure safe range (Bar) for Bakelite before shear-curing risk */
  backPressureMinBar: 0,
  backPressureMaxBar: 35,
  backPressureWarnHighBar: 22,
  /** Injection Flow safe range (%) for Bakelite */
  flowWarnLowPct: 30,
  flowWarnHighPct: 85,
  /** Adjustable dosage cam range (% of full screw stroke) */
  dosageMinPct: 35,
  dosageMaxPct: 100,
} as const;

export type BakeliteProcessWarning =
  | 'NONE'
  | 'HIGH_BACK_PRESSURE_CURE_RISK'
  | 'SLOW_INJECTION_POLYMERIZATION_RISK'
  | 'FAST_INJECTION_BURN_RISK'
  | 'NOZZLE_HOT_MOLD_CURE_RISK';

export interface InjectionTuningState {
  /** Contre-pression / Back Pressure hydraulic valve setting (0–35 Bar) */
  backPressureBar: number;
  /** Débit d'injection / Forward screw speed valve setting (15–100%) */
  injectionFlowPct: number;
  /** Vitesse de rotation Vis / Screw motor flow valve setting (20–100%) */
  screwRpmPct: number;
  /** Adjustable mechanical FC_DOS cam position along Screw Réglette (35–100% shot size) */
  dosageStopPct: number;
}

export const INITIAL_INJECTION_TUNING: InjectionTuningState = {
  backPressureBar: 12,
  injectionFlowPct: 62,
  screwRpmPct: 55,
  dosageStopPct: 85,
};

export interface InjectionUnitKinematicsSolution {
  /** Carriage X shift (0 = retracted/isolated from hot mold, -0.36 = nozzle seated on mold sprue) */
  carriageShiftX: number;
  /** Screw axial X shift relative to carriage (0 = full back at 100% max stroke, -0.42 = full forward injected) */
  screwShiftX: number;
  /** Local X of Screw Striker Cam on Screw Réglette (in injectionGroup frame) */
  screwCamLocalX: number;
  /** Local X of stationary FC_INJ ZCY45 switch on Screw Réglette */
  fcInjLocalX: number;
  /** Local X of adjustable FC_DOS ZCY45 switch on Screw Réglette (slides with dosageStopPct!) */
  fcDosLocalX: number;
  /** World X of Carriage Striker Cam on lower Base Réglette */
  carriageCamWorldX: number;
  /** World X of stationary FC_BUSE_AV (X06) switch */
  fcBuseAvWorldX: number;
  /** World X of stationary FC_BUSE_AR (X07) switch */
  fcBuseArWorldX: number;
  /** Physical contact & lever deflection for FC_INJ (Screw Forward) */
  fcInjContact: boolean;
  fcInjDeflectionRad: number;
  /** Physical contact & lever deflection for FC_DOS (Screw Dosage Reached) */
  fcDosContact: boolean;
  fcDosDeflectionRad: number;
  /** Physical contact & lever deflection for FC_BUSE_AV / X06 (Nozzle Seated) */
  fcBuseAvContact: boolean;
  fcBuseAvDeflectionRad: number;
  /** Physical contact & lever deflection for FC_BUSE_AR / X07 (Nozzle Retracted) */
  fcBuseArContact: boolean;
  fcBuseArDeflectionRad: number;
  /** Normalized injectProgress value corresponding to exact FC_DOS cam stop (0 = 100% shot, 0.65 = 35% shot) */
  dosageTargetInjectProgress: number;
  /** Computed Bakelite shot volume estimate (cm³) proportional to dosageStopPct */
  shotVolumeCm3: number;
  /** Computed live charging speed (progress/sec) damped by Back-Pressure */
  effectiveChargeRate: number;
  /** Computed live injection speed (progress/sec) driven by Injection Flow valve */
  effectiveInjectRate: number;
  /** Computed screw rotation rad/sec (NEGATIVE during charging = authentic reverse unscrewing!) */
  effectiveScrewRpmRadSec: number;
  /** Active rotary knob angles (radians) for 3D valve handles */
  backPressureKnobRad: number;
  injectionFlowKnobRad: number;
  screwRpmKnobRad: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Pure rigid-body solver for the Bakelite Injection Unit:
 * Computes exact screw & carriage positions, adjustable Réglette cam coordinates,
 * physical collision contacts for all 4 Telemecanique ZCY45 limit switches,
 * and physically realistic Bakelite hydraulic flow / back-pressure rates.
 */
export function solveInjectionUnitKinematics(
  nozzleProgressInput: number,
  injectProgressInput: number,
  tuning: InjectionTuningState,
): InjectionUnitKinematicsSolution {
  const C = INJECTION_UNIT_CONSTANTS;
  const nozzleProgress = clamp(nozzleProgressInput, 0, 1);
  const injectProgress = clamp(injectProgressInput, 0, 1);

  const backPressureBar = clamp(
    tuning.backPressureBar,
    C.backPressureMinBar,
    C.backPressureMaxBar,
  );
  const injectionFlowPct = clamp(tuning.injectionFlowPct, 15, 100);
  const screwRpmPct = clamp(tuning.screwRpmPct, 20, 100);
  const dosageStopPct = clamp(
    tuning.dosageStopPct,
    C.dosageMinPct,
    C.dosageMaxPct,
  );

  // Carriage translates along -X toward Fixed Platen (0 = retracted, -0.36 = seated on mold sprue)
  const carriageShiftX = -nozzleProgress * C.carriageMaxStrokeX;

  // Screw translates along -X relative to carriage:
  //   injectProgress = 1.0 -> fully injected forward (screwShiftX = -1.12, tip stops safely inside barrel!)
  //   injectProgress = 0.0 -> fully retracted back at 100% shot (screwShiftX = 0, ~half barrel)
  const screwShiftX = -injectProgress * C.screwMaxStrokeX;

  // Dosage cam stop in injectProgress coordinates:
  //   dosageStopPct = 100% -> screw retreats all the way to injectProgress = 0.00
  //   dosageStopPct = 50%  -> screw stops retreating halfway at injectProgress = 0.50
  const dosageTargetInjectProgress = 1 - dosageStopPct / 100;

  // Screw Réglette coordinates (in injectionGroup local space):
  //   When injectProgress = 1.0 (full forward), cam hits fcInjLocalX (4.06)
  //   When injectProgress = 0.0 (full back 100%), cam reaches 4.06 + 1.12 = 5.18
  const screwCamLocalX = C.fcInjLocalX + (1 - injectProgress) * C.screwMaxStrokeX;
  const fcInjLocalX = C.fcInjLocalX;
  const fcDosLocalX =
    C.fcInjLocalX + (dosageStopPct / 100) * C.screwMaxStrokeX;

  // Physical contact check on FC_INJ (cam approaching from +X toward fcInjLocalX -> deflects lever +CCW)
  const distInj = Math.abs(screwCamLocalX - fcInjLocalX);
  const fcInjContact = distInj <= C.rollerContactZoneX;
  const fcInjDepth = clamp(1 - distInj / C.rollerContactZoneX, 0, 1);
  const fcInjDeflectionRad = fcInjContact ? 0.48 * (0.4 + 0.6 * fcInjDepth) : 0;

  // Physical contact check on FC_DOS (cam retreating toward +X into fcDosLocalX -> deflects lever -CW)
  const distDos = Math.abs(screwCamLocalX - fcDosLocalX);
  const fcDosContact = distDos <= C.rollerContactZoneX;
  const fcDosDepth = clamp(1 - distDos / C.rollerContactZoneX, 0, 1);
  const fcDosDeflectionRad = fcDosContact ? -0.48 * (0.4 + 0.6 * fcDosDepth) : 0;

  // Lower Carriage Réglette coordinates (in world space on Base Frame):
  //   nozzleProgress = 0 (retracted/isolated) -> carriageCamWorldX = D.carriageFrontX (3.76) === fcBuseArWorldX
  //   nozzleProgress = 1 (seated on mold)     -> carriageCamWorldX = 3.76 - 0.36 = 3.40 === fcBuseAvWorldX
  const carriageCamWorldX = D.carriageFrontX + carriageShiftX;
  const fcBuseAvWorldX = C.fcBuseAvWorldX;
  const fcBuseArWorldX = C.fcBuseArWorldX;

  const distBuseAv = Math.abs(carriageCamWorldX - fcBuseAvWorldX);
  const fcBuseAvContact = distBuseAv <= C.rollerContactZoneX;
  const fcBuseAvDepth = clamp(1 - distBuseAv / C.rollerContactZoneX, 0, 1);
  const fcBuseAvDeflectionRad = fcBuseAvContact
    ? 0.48 * (0.4 + 0.6 * fcBuseAvDepth)
    : 0;

  const distBuseAr = Math.abs(carriageCamWorldX - fcBuseArWorldX);
  const fcBuseArContact = distBuseAr <= C.rollerContactZoneX;
  const fcBuseArDepth = clamp(1 - distBuseAr / C.rollerContactZoneX, 0, 1);
  const fcBuseArDeflectionRad = fcBuseArContact
    ? -0.48 * (0.4 + 0.6 * fcBuseArDepth)
    : 0;

  // Hydraulic Bakelite physics:
  // Higher Back-Pressure throttles return oil -> slows screw retreat monotonically for better homogenization!
  const backPressureDrag = 1 - (backPressureBar / C.backPressureMaxBar) * 0.62; // 1.0 at 0 Bar -> 0.38 at 35 Bar
  const rpmFactor = 0.45 + (screwRpmPct / 100) * 0.95;
  const effectiveChargeRate = 0.95 * rpmFactor * backPressureDrag;

  // Injection Flow valve governs forward screw speed directly
  const effectiveInjectRate = 0.5 + (injectionFlowPct / 100) * 1.85;

  // Screw spins in REVERSE (negative angular velocity around X) during charging ("unscrewing")
  const effectiveScrewRpmRadSec = -(4.5 + (screwRpmPct / 100) * 12.0);

  // BILLION H 485/140 nominal Bakelite shot volume (~485 cm³ max)
  const shotVolumeCm3 = Math.round((dosageStopPct / 100) * 485);

  // Rotary knob angles for 3D valves (smooth visual rotation as operator adjusts valves!)
  const backPressureKnobRad = (backPressureBar / C.backPressureMaxBar) * Math.PI * 2.5;
  const injectionFlowKnobRad = ((injectionFlowPct - 15) / 85) * Math.PI * 2.5;
  const screwRpmKnobRad = ((screwRpmPct - 20) / 80) * Math.PI * 2.5;

  return {
    carriageShiftX,
    screwShiftX,
    screwCamLocalX,
    fcInjLocalX,
    fcDosLocalX,
    carriageCamWorldX,
    fcBuseAvWorldX,
    fcBuseArWorldX,
    fcInjContact,
    fcInjDeflectionRad,
    fcDosContact,
    fcDosDeflectionRad,
    fcBuseAvContact,
    fcBuseAvDeflectionRad,
    fcBuseArContact,
    fcBuseArDeflectionRad,
    dosageTargetInjectProgress,
    shotVolumeCm3,
    effectiveChargeRate,
    effectiveInjectRate,
    effectiveScrewRpmRadSec,
    backPressureKnobRad,
    injectionFlowKnobRad,
    screwRpmKnobRad,
  };
}

/**
 * Evaluates real thermoset Bakelite process warnings from live hydraulic valve
 * settings and nozzle-to-hot-mold contact state.
 */
export function evaluateBakeliteProcessWarning(params: {
  tuning: InjectionTuningState;
  nozzleSeated: boolean;
  heaterOn: boolean;
  screwInjected: boolean;
  isInjectingNow: boolean;
}): { code: BakeliteProcessWarning; messageArabic: string | null } {
  const C = INJECTION_UNIT_CONSTANTS;
  if (params.tuning.backPressureBar > C.backPressureWarnHighBar) {
    return {
      code: 'HIGH_BACK_PRESSURE_CURE_RISK',
      messageArabic: `تنبيه باكيليت: الضغط المعاكس (${params.tuning.backPressureBar} Bar) مرتفع جداً — خطر ارتفاع حرارة القصّ وتصلّب الباكيليت داخل الأنبوب!`,
    };
  }
  if (params.tuning.injectionFlowPct < C.flowWarnLowPct) {
    return {
      code: 'SLOW_INJECTION_POLYMERIZATION_RISK',
      messageArabic: `تنبيه باكيليت: سرعة الحقن (${params.tuning.injectionFlowPct}%) بطيئة جداً — خطر تصلّب المادة في القنوات قبل امتلاء القالب!`,
    };
  }
  if (params.tuning.injectionFlowPct > C.flowWarnHighPct) {
    return {
      code: 'FAST_INJECTION_BURN_RISK',
      messageArabic: `تنبيه باكيليت: سرعة الحقن (${params.tuning.injectionFlowPct}%) عالية جداً — خطر احتراق المادة بالاحتكاك (Brûlures) واحتباس الغازات!`,
    };
  }
  if (
    params.heaterOn &&
    params.nozzleSeated &&
    params.screwInjected &&
    !params.isInjectingNow
  ) {
    return {
      code: 'NOZZLE_HOT_MOLD_CURE_RISK',
      messageArabic:
        'توصية باكيليت: اسحب طاولة الفوهة (Recul Buse · YV9) لعزلها عن القالب الساخن 175°C ومنع تصلّب المادة برأس الفوهة!',
    };
  }
  return { code: 'NONE', messageArabic: null };
}
