export type BakeliteScrewPartId =
  | 'feed_hopper'
  | 'barrel_cylinder'
  | 'copper_oil_coils'
  | 'thermoregulator_headers'
  | 'oil_pump_unit'
  | 'hydraulic_screw_drive'
  | 'helical_screw'
  | 'check_ring_clapet'
  | 'melt_cushion_zone'
  | 'nozzle_mold_gate';

export type BakeliteScrewCameraPresetId =
  | 'ISOMETRIC'
  | 'ZONES_SIDE'
  | 'CLAPET_CLOSEUP'
  | 'OIL_JACKET';

export type BakeliteScrewPhase =
  | 'IDLE'
  | 'DOSAGE'
  | 'INJECTION'
  | 'MAINTIEN'
  | 'CURE_HOLD'
  | 'PURGE_AIR'
  | 'EJECTION';

export type ClapetValveState = 'OPEN_DOSAGE' | 'SEALED_INJECTION' | 'LEAKING_WORN';

export interface BakeliteScrewState {
  /** Active phase of the Bakelite plasticizing, molding, purge & ejection cycle */
  phase: BakeliteScrewPhase;
  /** Auto-loops the full Dosage -> Injection -> Maintien -> Cure -> Ejection cycle */
  autoCycle: boolean;
  /** Opens front 180° cutaway of Barrel + Copper Coils + Mold (default true for internal inspection) */
  cutawayOpen: boolean;
  /** 0.25x slow-motion inspection mode to watch the sliding Bague, Racleurs & Bakelite flow */
  slowMotion: boolean;
  /** Physical axial carriage retraction (`Recul buse`) isolating 90°C nozzle from 175°C hot mold */
  nozzleRetracted: boolean;
  /** Continuous spinning in place with idle screw inside barrel (causes rapid shear curing seizure!) */
  idleSpinFault: boolean;
  /** 50°C thermal-oil stop cooling mode before machine shutdown / long stop */
  cooldown50Mode: boolean;
  /** Live molten/paste purge stream leaving nozzle during `PURGE_AIR` */
  purgeStreamActive: boolean;
  /** Moving mold opening stroke [0 = closed, 1 = open for Ejection] */
  moldOpenNorm: number;
  /** Ejection battery + return springs (`Ressorts de rappel`) forward travel [0 = flush, 1 = extended] */
  ejectorNorm: number;
  /** Molded Bakelite part gravity-drop progress [0 = seated on core, 1 = landed in catch bin] */
  partDropNorm: number;
  /** Live Bakelite powder level inside Hopper (`Trémie`) sight-glass [0.22 .. 0.92] */
  hopperPowderNorm: number;
  /** Thermal-oil jacket setpoint temperature in °C [50 .. 130]; Bakelite production band is 80..100°C */
  oilTempSetpointC: number;
  /** Actual measured Bakelite melt temperature inside Zone 2/3 in °C (oil + shear + mold soak) */
  meltTempC: number;
  /** Hydraulic back-pressure setting (Contre-pression) in Bar [5 .. 35] */
  backPressureBar: number;
  /** Target dosage stroke percentage [45 .. 100] */
  dosageTargetPct: number;
  /** Fault 1: Worn Check-Ring (`Usure Bague / Siège`) causing melt backflow & short-shot */
  wornClapetFault: boolean;
  /** Fault 2: Triggered automatically if meltTempC >= 116°C (irreversible Bakelite cross-linking!) */
  thermalCureSeizure: boolean;
  /** Normalized screw retraction [0 = full forward bottom-out, 1 = full rear dosage stop FC_DOS] */
  screwRetractNorm: number;
  /** Accumulated screw rotation angle in radians (rotates counter-clockwise from nozzle view during DOSAGE!) */
  screwAngleRad: number;
  /** Normalized sliding check-ring (`Bague de retenue`) position: 1 = forward OPEN, 0 = rear SEALED against Siège */
  clapetRingOpenNorm: number;
  /** Computed check-ring sealing status */
  clapetState: ClapetValveState;
  /** Normalized Bakelite melt cushion (`Matelas / Dose`) volume ahead of Pointe de vis [0 .. 1] */
  meltCushionNorm: number;
  /** Mold cavity fill ratio [0 .. 1] (caps at ~0.66 short-shot if Clapet is worn!) */
  moldFillNorm: number;
  /** Live hydraulic injection/holding pressure in Bar */
  hydraulicPressureBar: number;
  /** Live thermal-oil pump impeller rotation angle in radians */
  oilPumpAngleRad: number;
  /** Live thermal-oil circulation flow rate in L/min driven by Thermorégulateur pump */
  oilFlowLpm: number;
  /** Live hydraulic screw motor rotational speed in RPM (negative = Sens anti-horaire / Pas à droite feed) */
  screwMotorRpm: number;
  /** Phase dwell timer in seconds */
  phaseTimerSec: number;
}

export interface BakeliteScrewPartSpec {
  id: BakeliteScrewPartId;
  arabicTitle: string;
  frenchName: string;
  englishName: string;
  accent: string;
  cameraPreset: BakeliteScrewCameraPresetId;
  thermalMechanicalRole: string;
  spec: string;
  maintenanceNote: string;
}

export interface BakeliteScrewReferenceAsset {
  id: string;
  titleAr: string;
  caption: string;
  path: string;
  objectPositionClass: string;
}

export const BAKELITE_THERMAL_LIMITS = {
  cooldownStopC: 50,
  minSafeOilC: 80,
  maxSafeOilC: 100,
  curingSeizureTempC: 116,
  moldCureTempC: 175,
  nominalCushionNorm: 0.14,
} as const;

/**
 * Single source of truth for standalone Bakelite screw & barrel geometry (meters-scaled studio units):
 *  - Effective barrel runs from `barrelStartX = -1.10` to `barrelEndX = +1.50` (`length = 2.60`).
 *  - Low-compression Bakelite screw (ratio ~1.19:1, short conical Pointe) with helical flights
 *    spanning `-0.58 .. +0.90` in screw-local coordinates.
 *  - Cold water-cooled grooved feed zone (`Zone froide à rainures`) sits around `hopperCenterX = 0.72`
 *    (throat `0.60 .. 0.84`).
 *  - Even at `screwRetractNorm = 0`, helical flights end at `+0.90 > +0.84`, keeping smooth shaft outside hopper.
 *  - Even at `screwRetractNorm = 1` (`maxScrewStroke = 1.06`), flights span `+0.48 .. +1.96`, leaving ~3.4 turns
 *    under the hopper so powder NEVER leaks backward while stopping strictly ahead of rear `Racleurs` seals (`1.98`)!
 */
export const BAKELITE_SCREW_GEO = {
  axisY: 0.72,
  barrelStartX: -1.1,
  barrelEndX: 1.5,
  barrelInnerR: 0.155,
  barrelOuterR: 0.21,
  hopperCenterX: 0.72,
  /** Axial travel of screw between full-forward (0) and 100% dosage (1) */
  maxScrewStroke: 1.06,
  /** Base X of Siège shoulder in translating screw local space */
  clapetBaseX: -0.62,
  /** Front sharp tip of short Pointe de vis in translating screw local space (`-1.04 > -1.10`) */
  pointeNoseLocalX: -1.04,
  /** Axial extent of helical flights in translating screw local space */
  flightStartLocalX: -0.58,
  flightEndLocalX: 0.9,
  /** Position of rear scraper seals (`Racleurs`) in carriage coordinates */
  racleurSealX: 1.98,
  /** Physical carriage retraction distance (`Recul buse`) when thermally isolating nozzle from 175°C mold */
  nozzleReculTravelX: 0.34,
  /** Maximum forward slide of Bague de retenue when OPEN during Dosage */
  bagueOpenTravelX: 0.11,
} as const;

export const INITIAL_BAKELITE_SCREW_STATE: BakeliteScrewState = {
  phase: 'DOSAGE',
  autoCycle: false,
  cutawayOpen: true,
  slowMotion: false,
  nozzleRetracted: true,
  idleSpinFault: false,
  cooldown50Mode: false,
  purgeStreamActive: false,
  moldOpenNorm: 0.0,
  ejectorNorm: 0.0,
  partDropNorm: 0.0,
  hopperPowderNorm: 0.88,
  oilTempSetpointC: 90,
  meltTempC: 92.5,
  backPressureBar: 16,
  dosageTargetPct: 82,
  wornClapetFault: false,
  thermalCureSeizure: false,
  screwRetractNorm: 0.36,
  screwAngleRad: 0.5,
  clapetRingOpenNorm: 1.0,
  clapetState: 'OPEN_DOSAGE',
  meltCushionNorm: 0.36,
  moldFillNorm: 0.0,
  hydraulicPressureBar: 16,
  oilPumpAngleRad: 0.0,
  oilFlowLpm: 28.4,
  screwMotorRpm: -69,
  phaseTimerSec: 0,
};

/**
 * Pure deterministic physics step for the Bakelite Plasticizing Screw, Thermal-Oil Barrel,
 * Sliding Check-Ring Valve (`Clapet anti-retour`), Nozzle Isolation (`Recul buse`),
 * Fast Air Purge (`Purge à l'air`), and Ejection Battery + Return Springs (`Ressorts de rappel`).
 */
export function stepBakeliteScrew(
  state: BakeliteScrewState,
  dtSec: number,
): BakeliteScrewState {
  const dt = Math.max(0, Math.min(dtSec, 0.25));
  const simDt = state.slowMotion ? dt * 0.25 : dt;

  // Effective oil setpoint moves smoothly toward 50°C when Cooldown mode is active
  const activeOilSetpoint = state.cooldown50Mode
    ? BAKELITE_THERMAL_LIMITS.cooldownStopC
    : state.oilTempSetpointC;

  // Thermal model:
  //  - Normal DOSAGE shear adds moderate heat (+2.5..+9°C) absorbed by circulating thermal oil.
  //  - Idle spinning in place (`idleSpinFault`) traps Bakelite under continuous shear (+30°C -> triggers cure seizure!).
  //  - Nozzle seated against 175°C mold during idle dwell conducts soak heat (+14°C).
  const shearHeatC = state.idleSpinFault
    ? 31.0
    : state.phase === 'DOSAGE' || state.phase === 'PURGE_AIR'
      ? 2.5 + (state.backPressureBar / 35) * 6.5
      : 1.0;
  const nozzleConductionSoakC =
    !state.nozzleRetracted && (state.phase === 'IDLE' || state.phase === 'CURE_HOLD')
      ? 14.0
      : 0.0;
  const targetMeltC = activeOilSetpoint + shearHeatC + nozzleConductionSoakC;
  const thermalRate = state.idleSpinFault ? 2.6 : 1.8;
  const nextMeltTemp =
    state.meltTempC + (targetMeltC - state.meltTempC) * Math.min(1, dt * thermalRate);

  const thermalCureSeizure = nextMeltTemp >= BAKELITE_THERMAL_LIMITS.curingSeizureTempC;

  // Continuous thermal-oil circulation pump (keeps running even at 50°C stop cooling)
  const oilPumpAngleRad =
    ((state.oilPumpAngleRad + dt * 11.5) % (Math.PI * 2) + Math.PI * 2) %
    (Math.PI * 2);
  const oilFlowLpm = Number(
    (25.2 + Math.max(0, (activeOilSetpoint - 50) * 0.08)).toFixed(1),
  );

  // When Bakelite cures inside the barrel (>= 116°C), mechanical motion stalls immediately!
  if (thermalCureSeizure) {
    return {
      ...state,
      oilTempSetpointC: state.cooldown50Mode
        ? Math.max(
            BAKELITE_THERMAL_LIMITS.cooldownStopC,
            Number((state.oilTempSetpointC - dt * 16).toFixed(1)),
          )
        : state.oilTempSetpointC,
      meltTempC: Number(nextMeltTemp.toFixed(1)),
      thermalCureSeizure: true,
      purgeStreamActive: false,
      hydraulicPressureBar: state.phase === 'INJECTION' ? 145 : state.backPressureBar,
      oilPumpAngleRad,
      oilFlowLpm,
      screwMotorRpm: 0,
    };
  }

  const targetDosageNorm = Math.max(0.45, Math.min(1.0, state.dosageTargetPct / 100));
  let nextPhase = state.phase;
  let nextRetract = state.screwRetractNorm;
  let nextAngle = state.screwAngleRad;
  let nextRingOpen = state.clapetRingOpenNorm;
  let nextCushion = state.meltCushionNorm;
  let nextMoldFill = state.moldFillNorm;
  let nextMoldOpen = state.moldOpenNorm;
  let nextEjector = state.ejectorNorm;
  let nextPartDrop = state.partDropNorm;
  let nextHopperPowder = state.hopperPowderNorm;
  let nextNozzleRetracted = state.nozzleRetracted;
  let nextPurgeStream = false;
  let nextPressure = state.hydraulicPressureBar;
  let nextTimer = state.phaseTimerSec;
  let nextMotorRpm = 0;

  const twoPi = Math.PI * 2;
  const reverseOmega = 7.2;

  switch (state.phase) {
    case 'IDLE': {
      nextPressure = Math.max(0, nextPressure - dt * 120);
      nextEjector = Math.max(0, nextEjector - simDt * 2.5);
      if (state.idleSpinFault) {
        // Dangerous rotation in place without forward consumption -> builds destructive shear heat
        nextAngle = ((nextAngle - simDt * reverseOmega * 1.35) % twoPi + twoPi) % twoPi;
        nextMotorRpm = -Math.round(((reverseOmega * 1.35) / twoPi) * 60);
      }
      break;
    }

    case 'DOSAGE': {
      // Close mold cleanly if returning from Ejection, keep nozzle retracted in auto-cycle for thermal isolation
      nextMoldOpen = Math.max(0, nextMoldOpen - simDt * 1.8);
      nextEjector = Math.max(0, nextEjector - simDt * 2.8);
      if (state.autoCycle) {
        nextNozzleRetracted = true;
      }

      // Screw rotates counter-clockwise from Nozzle view (`rotation.x` decreasing) with Pas à droite helix
      nextAngle = ((nextAngle - simDt * reverseOmega) % twoPi + twoPi) % twoPi;
      nextMotorRpm = -Math.round((reverseOmega / twoPi) * 60);
      nextRingOpen = Math.min(1.0, nextRingOpen + simDt * 5.0);
      nextPressure = state.backPressureBar;

      const feedRate = 0.28 * (1 - (state.backPressureBar - 5) / 95);
      const prevRetract = nextRetract;
      nextRetract = Math.min(targetDosageNorm, nextRetract + simDt * feedRate);
      const fedDelta = Math.max(0, nextRetract - prevRetract);
      if (fedDelta > 0) {
        nextHopperPowder = Math.max(0.22, nextHopperPowder - fedDelta * 0.42);
      }
      nextCushion = nextRetract;
      nextMoldFill = Math.max(0, nextMoldFill - simDt * 0.8);
      nextPartDrop = 0;

      if (nextRetract >= targetDosageNorm - 0.002) {
        nextRetract = targetDosageNorm;
        nextCushion = targetDosageNorm;
        if (!state.autoCycle) {
          nextMotorRpm = 0;
        }
        if (state.autoCycle) {
          nextPhase = 'INJECTION';
          nextNozzleRetracted = false;
          nextTimer = 0;
        }
      }
      break;
    }

    case 'INJECTION': {
      // Seat nozzle against sprue bushing (`Recul buse = false`) & close mold firmly before ram stroke
      nextNozzleRetracted = false;
      nextMoldOpen = Math.max(0, nextMoldOpen - simDt * 2.4);
      nextEjector = 0;
      nextPartDrop = 0;
      if (nextHopperPowder <= 0.28) {
        nextHopperPowder = Math.min(0.9, nextHopperPowder + simDt * 0.45);
      }

      const targetRing = state.wornClapetFault ? 0.34 : 0.0;
      nextRingOpen =
        nextRingOpen + (targetRing - nextRingOpen) * Math.min(1, simDt * 9.5);
      nextPressure = 138;

      const stopFloor = state.wornClapetFault
        ? 0.01
        : BAKELITE_THERMAL_LIMITS.nominalCushionNorm;
      const ramSpeed = state.wornClapetFault ? 0.62 : 0.48;
      const prevRetract = nextRetract;
      nextRetract = Math.max(stopFloor, nextRetract - simDt * ramSpeed);
      const displaced = Math.max(0, prevRetract - nextRetract);

      const meteredShotStroke = Math.max(
        0.35,
        targetDosageNorm - BAKELITE_THERMAL_LIMITS.nominalCushionNorm,
      );
      const volEfficiency = state.wornClapetFault ? 0.54 : 1.02;
      const maxFill = state.wornClapetFault ? 0.66 : 1.0;
      nextMoldFill = Math.min(
        maxFill,
        nextMoldFill + (displaced / meteredShotStroke) * volEfficiency,
      );
      nextCushion = nextRetract;

      if (nextRetract <= stopFloor + 0.002) {
        nextRetract = stopFloor;
        nextCushion = stopFloor;
        if (state.autoCycle) {
          nextPhase = 'MAINTIEN';
          nextTimer = 0;
        }
      }
      break;
    }

    case 'MAINTIEN': {
      nextNozzleRetracted = false;
      const targetRing = state.wornClapetFault ? 0.34 : 0.0;
      nextRingOpen =
        nextRingOpen + (targetRing - nextRingOpen) * Math.min(1, simDt * 8.0);
      nextPressure = 58;
      const minCushion = state.wornClapetFault ? 0.0 : 0.09;
      nextRetract = Math.max(minCushion, nextRetract - simDt * 0.018);
      nextCushion = nextRetract;
      nextTimer += simDt;

      if (state.autoCycle && nextTimer >= 2.0) {
        nextPhase = 'CURE_HOLD';
        nextTimer = 0;
      }
      break;
    }

    case 'CURE_HOLD': {
      // Nozzle retracts (`Recul buse`) during 175°C mold cure so barrel stays thermally isolated at ~90°C!
      nextNozzleRetracted = true;
      nextPressure = Math.max(0, nextPressure - dt * 140);
      nextTimer += simDt;
      if (state.autoCycle && nextTimer >= 1.5) {
        nextPhase = 'EJECTION';
        nextTimer = 0;
      }
      break;
    }

    case 'EJECTION': {
      // Moving mold opens, hydraulic ejector rams Batterie d'éjection forward compressing Ressorts de rappel,
      // then springs snap pins flush before next cycle!
      nextNozzleRetracted = true;
      nextPressure = 0;
      nextMoldOpen = Math.min(1.0, nextMoldOpen + simDt * 1.45);
      nextTimer += simDt;

      if (nextMoldOpen >= 0.85) {
        if (nextTimer < 1.35) {
          nextEjector = Math.min(1.0, nextEjector + simDt * 2.1);
        } else {
          // Return stroke powered by Ressorts de rappel
          nextEjector = Math.max(0.0, nextEjector - simDt * 2.4);
          if (nextEjector <= 0.05 && nextPartDrop >= 0.99) {
            nextMoldFill = 0;
          }
        }
      }

      // Gravity-driven drop once ejector pins push cured Bakelite part off core (`>= 0.70`)
      if (nextPartDrop > 0 || (nextMoldOpen >= 0.85 && nextEjector >= 0.7)) {
        nextPartDrop = Math.min(1.0, nextPartDrop + simDt * 1.45);
      }

      if (state.autoCycle && nextTimer >= 2.3) {
        nextPhase = 'DOSAGE';
        nextMoldFill = 0;
        nextEjector = 0;
        nextPartDrop = 0;
        nextMoldOpen = 0;
        nextTimer = 0;
      }
      break;
    }

    case 'PURGE_AIR': {
      // Fast protective purge (`Purge à l'air`): retract carriage away from 175°C mold,
      // drive screw all the way forward (and brief reverse clean-out) to empty Bakelite paste!
      nextNozzleRetracted = true;
      nextMoldOpen = Math.max(0, nextMoldOpen - simDt * 1.4);
      nextEjector = Math.max(0, nextEjector - simDt * 2.4);
      nextPressure = 95;
      nextRingOpen = Math.max(0.15, nextRingOpen - simDt * 2.5);

      const prevRetract = nextRetract;
      nextRetract = Math.max(0.02, nextRetract - simDt * 0.72);
      nextCushion = nextRetract;
      nextPurgeStream = prevRetract > 0.035 || nextTimer < 1.1;
      if (nextRetract <= 0.04) {
        nextAngle = ((nextAngle - simDt * reverseOmega * 0.85) % twoPi + twoPi) % twoPi;
        nextMotorRpm = -Math.round(((reverseOmega * 0.85) / twoPi) * 60);
        nextHopperPowder = Math.max(0.22, nextHopperPowder - simDt * 0.14);
      }
      nextTimer += simDt;
      if (nextTimer >= 1.5 && nextRetract <= 0.025) {
        nextPurgeStream = false;
        nextMotorRpm = 0;
        nextPressure = 0;
      }
      break;
    }
  }

  let clapetState: ClapetValveState;
  if (state.phase === 'DOSAGE') {
    clapetState = 'OPEN_DOSAGE';
  } else if (state.wornClapetFault) {
    clapetState = 'LEAKING_WORN';
  } else {
    clapetState = nextRingOpen <= 0.18 ? 'SEALED_INJECTION' : 'OPEN_DOSAGE';
  }

  return {
    ...state,
    phase: nextPhase,
    nozzleRetracted: nextNozzleRetracted,
    purgeStreamActive: nextPurgeStream,
    moldOpenNorm: Number(nextMoldOpen.toFixed(3)),
    ejectorNorm: Number(nextEjector.toFixed(3)),
    partDropNorm: Number(nextPartDrop.toFixed(3)),
    hopperPowderNorm: Number(nextHopperPowder.toFixed(3)),
    oilTempSetpointC: state.cooldown50Mode
      ? Math.max(
          BAKELITE_THERMAL_LIMITS.cooldownStopC,
          Number((state.oilTempSetpointC - dt * 16).toFixed(1)),
        )
      : state.oilTempSetpointC,
    meltTempC: Number(nextMeltTemp.toFixed(1)),
    thermalCureSeizure: false,
    screwRetractNorm: Number(nextRetract.toFixed(4)),
    screwAngleRad: nextAngle,
    clapetRingOpenNorm: Number(nextRingOpen.toFixed(3)),
    clapetState,
    meltCushionNorm: Number(nextCushion.toFixed(4)),
    moldFillNorm: Number(nextMoldFill.toFixed(4)),
    hydraulicPressureBar: Number(nextPressure.toFixed(1)),
    oilPumpAngleRad,
    oilFlowLpm,
    screwMotorRpm: nextMotorRpm,
    phaseTimerSec: Number(nextTimer.toFixed(2)),
  };
}

export const BAKELITE_SCREW_PARTS: readonly BakeliteScrewPartSpec[] = [
  {
    id: 'feed_hopper',
    arabicTitle: 'القمع والمنطقة المبرّدة ذات المجاري (Zone froide à rainures)',
    frenchName: 'Trémie Poudre · Zone Froide Refroidie à Eau & Rainures Longitudinales',
    englishName: 'Bakelite Hopper & Water-Cooled Grooved Feed Zone',
    accent: '#38bdf8',
    cameraPreset: 'ZONES_SIDE',
    thermalMechanicalRole:
      'توليد الاحتكاك التفاضلي (Friction différentielle) لمنع دوران البودرة مع الفيس',
    spec: 'عنق التغذية تحت القمع مبرّد بالماء ومزوّد بمجاري طولية داخلية (Rainures) تمنع انزلاق بودرة الباكيليت مع الفيس فتدفعها للأمام بالقوة نحو المنطقة الدافئة.',
    maintenanceNote:
      'تأكد من جريان ماء التبريد حول منطقة القمع؛ ارتفاع حرارتها يؤدي لتكتّل البودرة وتوقّف التغذية (Pontage).',
  },
  {
    id: 'barrel_cylinder',
    arabicTitle: 'الأسطوانة، موانع الكشط وفتحة التفريغ (Fourreau · Racleurs · Purge)',
    frenchName: 'Fourreau Nitruré · Lumière de Purge & Racleurs d’Étanchéité Arrière',
    englishName: 'Nitrided Barrel, Rear Purge Slot & Scraper Seals',
    accent: '#64748b',
    cameraPreset: 'ZONES_SIDE',
    thermalMechanicalRole:
      'حماية المحامل والزيت الهيدروليكي عبر فتحة التفريغ السفلية وموانع Racleurs',
    spec: 'أسطوانة فولاذية منترتة مزوّدة في الخلف بفتحة سفلية (Lumière de purge) لتساقط أي أثر للبودرة وحلقات كشط خضراء (Racleurs) تمنع وصول الباكيليت لمحامل القيادة.',
    maintenanceNote:
      'عند أي توقف مؤقت اعمل Purge à l’air ثم اخفض الحرارة إلى 50°C ولا تدر اللولب في مكانه دون مادة لتفادي التصلب السريع.',
  },
  {
    id: 'copper_oil_coils',
    arabicTitle: 'لفائف أنابيب النحاس لتدوير الزيت الساخن (80–100°C)',
    frenchName: 'Serpentins en Cuivre de Thermorégulation par Huile (Zone 2 & 3)',
    englishName: 'Copper Hot-Oil Circulation Coils (80–100°C)',
    accent: '#d97736',
    cameraPreset: 'OIL_JACKET',
    thermalMechanicalRole: 'تسخين وتبريد متجانس بدون نقط ساخنة في مناطق التلدين فقط',
    spec: 'أنابيب نحاسية تغطي منطقة التلدين والجرعة بين 80°C و 100°C، وتتوقف قبل المنطقة المبرّدة للقمع وقبل طرف الفوهة المكشوف، مع تبريد إلى 50°C عند الإيقاف.',
    maintenanceNote:
      'الفرق بين عجينة باكيليت مثالية وتصلّب حجري لا يتجاوز 15–20°C؛ راقب توازن حرارة الزيت وتجنّب الدوران في المكان نفسه.',
  },
  {
    id: 'thermoregulator_headers',
    arabicTitle: 'مجمّعات وأنابيب الذهاب والإياب (Aller / Retour 90°)',
    frenchName: 'Collecteurs Huile Thermique & Flexibles Tressés Mobiles',
    englishName: 'Parallel 90° Oil Distribution Headers & Moving Braided Hoses',
    accent: '#b45309',
    cameraPreset: 'OIL_JACKET',
    thermalMechanicalRole: 'ربط منظّم بـ 90° يسمح بحركة تراجع الفوهة (Recul buse)',
    spec: 'أنابيب توزيع نحاسية متوازية بانحناءات 90° مثبّتة بمشابك وراكوردات نحاسية، وموصولة عبر خراطيم مرنة مضفّرة تسمح بانزلاق العربة للتراجع والعزل الحراري.',
    maintenanceNote:
      'افحص سلامة الخراطيم المرنة عند كل حركة Recul buse وتأكد من تفريغ الهواء من الدائرة الحرارية.',
  },
  {
    id: 'oil_pump_unit',
    arabicTitle: 'مضخة ومسخّن الزيت الحراري (Thermorégulateur)',
    frenchName: 'Groupe Moto-Pompe & Chaudière Huile Thermique (80–100°C · 50°C Arrêt)',
    englishName: 'Thermal-Oil Heating Boiler & Centrifugal Circulation Pump',
    accent: '#ea580c',
    cameraPreset: 'OIL_JACKET',
    thermalMechanicalRole: 'تدوير الزيت الساخن باستمرار لامتصاص حرارة القص أو التبريد لـ 50°C',
    spec: 'وحدة تسخين وتبريد بالزيت الحراري مزوّدة بمضخة طرد مركزي وصمامات ومقياس حرارة، تضبط السيركوي بين 80–100°C أثناء العمل و50°C عند التوقف.',
    maintenanceNote:
      'عند إيقاف الآلة فعّل وضع التبريد إلى 50°C بعد إجراء Purge à l’air لتفادي احتراق أو تصلّب الباكيليت المتبقي.',
  },
  {
    id: 'hydraulic_screw_drive',
    arabicTitle: 'المحرك الهيدروليكي وعربة العزل (Moteur Vis & Recul Buse)',
    frenchName: 'Moteur Hydraulique Anti-Horaire, Vérin d’Injection & Chariot Recul Buse',
    englishName: 'Counter-Clockwise Hydraulic Drive & Retracting Carriage',
    accent: '#0284c7',
    cameraPreset: 'ISOMETRIC',
    thermalMechanicalRole: 'تدوير عكس عقارب الساعة من جهة الفوهة مع عزل الفوهة (Recul buse)',
    spec: 'محرك هيدروليكي يدير الفيس عكس عقارب الساعة (عند النظر من الفوهة) وفق سنّ يميني (Pas à droite)، مع أسطوانة حقن وعربة منزلقة تعزل الفوهة عن القالب الساخن.',
    maintenanceNote:
      'تأكّد من تفعيل Recul buse فور نهاية الـ Maintien حتى لا تنتقل حرارة القالب (175°C) إلى الفوهة وتصلّب العجينة.',
  },
  {
    id: 'helical_screw',
    arabicTitle: 'لولب الباكيليت منخفض الانضغاط (Compression 1.19:1)',
    frenchName: 'Vis Thermodur Pas à Droite · Faible Compression (1:1–1.2:1) & Filets Longs',
    englishName: 'Low-Compression Bakelite Screw with Full-Stroke Hopper Coverage',
    accent: '#38bdf8',
    cameraPreset: 'ZONES_SIDE',
    thermalMechanicalRole: 'تغطية فتحة القمع في كل الشوط دون تمرير الفيلات فوق موانع Racleurs',
    spec: 'لولب فولاذي بنسبة انضغاط منخفضة (1.19:1) لتفادي التسخين الزائد بالقص، بفيلات طويلة تبقى تحت فتحة القمع في كل نقطة من شوط التعمار دون بلوغ موانع Racleurs الخلفية.',
    maintenanceNote:
      'ممنوع تماماً تدوير اللولب في مكانه دون دفع أو تغذية، لأن القص المستمر يرفع حرارة الباكيليت فوق 116°C ويصلّبها داخل الفيلات.',
  },
  {
    id: 'check_ring_clapet',
    arabicTitle: 'الكلابيط والرأس المخروطي القصير (Pointe Courte · Bague · Siège)',
    frenchName: 'Clapet Anti-Retour & Pointe Conique Courte Thermodur',
    englishName: 'Short Conical Torpedo & Sliding Check-Ring Valve',
    accent: '#f59e0b',
    cameraPreset: 'CLAPET_CLOSEUP',
    thermalMechanicalRole: 'يفتح للتعمار ويغلق 100% كـ مكبس إبرة دون جيب ميت (Zone morte)',
    spec: 'رأس مخروطي قصير (Pointe courte) مع حلقة منزلقة (Bague) ومقعد (Siège) تمنع بقاء أي مادة راكدة وتغلق الخلف 100% أثناء الحقن.',
    maintenanceNote:
      'أي تآكل في الـ Bague أو الـ Siège يسبب تسرباً خلفياً وقطعة ناقصة (Short-Shot) — اختبر ذلك مباشرة من لوحة الأعطال.',
  },
  {
    id: 'melt_cushion_zone',
    arabicTitle: 'غرفة التكديس والتفريغ السريع (Matelas & Purge à l’air)',
    frenchName: 'Chambre de Dosage, Matelas & Purge Rapide Hors Moule',
    englishName: 'Bakelite Melt Cushion & Open-Air Purge Chamber',
    accent: '#ea580c',
    cameraPreset: 'CLAPET_CLOSEUP',
    thermalMechanicalRole: 'تخزين الجرعة أمام اللولب أو تفريغها فوراً في الهواء عند الطوارئ',
    spec: 'حجم التكديس أمام الـ Pointe تحت Contre-pression مضبوطة، وتُفرّغ بالكامل خارج القالب في وضع Purge à l’air قبل أي توقف.',
    maintenanceNote:
      'احرص على وسادة 5–10 مم أثناء الحقن العادي، واضغط «تفريغ في الهواء» عند إيقاف الإنتاج.',
  },
  {
    id: 'nozzle_mold_gate',
    arabicTitle: 'القالب الساخن 175°C والعزل والطاردة والروسورات (Éjection)',
    frenchName: 'Moule 175°C · Plaques Isolantes · Carotte/Évents · Batterie & Ressorts de Rappel',
    englishName: '175°C Hot Mold, Insulation Plates, Vents & Return-Spring Ejector',
    accent: '#ef4444',
    cameraPreset: 'ISOMETRIC',
    thermalMechanicalRole: 'تصليب القطعة عند 175°C ثم فتحها وقذفها ببطارية الطاردة والروسورات',
    spec: 'قالب مقطوع يظهر: الصفائح العازلة للحرارة (Plaques isolantes)، شموع التسخين (Cartouches)، مسار الـ Carotte/Canaux ومجاري التهوية (Évents)، إضافة إلى Batterie d’éjection و4 نوابض إرجاع (Ressorts de rappel).',
    maintenanceNote:
      'راقب نظافة مجاري الـ Évents (0.02–0.05 مم) وسلامة الـ Ressorts de rappel لإرجاع الإبرة القاذفة كلياً قبل غلق القالب.',
  },
] as const;

export const BAKELITE_SCREW_REFERENCE_ASSETS: readonly BakeliteScrewReferenceAsset[] = [
  {
    id: 'ref_clapet_diagram',
    titleAr: 'مبدأ عمل الكلابيط (Position Dosage vs Position Injection)',
    caption:
      'انزلاق حلقة الـ Bague للأمام وقت التعمار لمرور المادة، وانطباقها للخلف على الـ Siège وقت الحقن لإغلاق الرجوع 100%',
    path: '/assets/aistudio/Screenshot_20261205-222629_Chrome_Dev_0909ad64.jpg',
    objectPositionClass: 'object-[50%_22%]',
  },
  {
    id: 'ref_screw_real',
    titleAr: 'شكل اللولب الحقيقي والرأس والكلابيط (Vis de plastification)',
    caption:
      'فيلات اللولب مع الرأس المخروطي (Pointe) وحلقة الإحكام (Clapet anti-retour)',
    path: '/assets/aistudio/Screenshot_20261205-222611_Chrome_Dev_412e1edf.jpg',
    objectPositionClass: 'object-[50%_24%]',
  },
  {
    id: 'ref_5phases_cycle',
    titleAr: 'المراحل الخمس لدورة التعمار والحقن والـ Maintien',
    caption:
      'مخطط تسلسل التعمار، إغلاق القالب، الحقن والضغط المستمر (Maintien)، وتحضير الجرعة الموالية',
    path: '/assets/aistudio/Screenshot_20261205-222932_Chrome_Dev_1b1299d3.jpg',
    objectPositionClass: 'object-[50%_30%]',
  },
  {
    id: 'ref_3d_cutaway_zones',
    titleAr: 'المقطع الثلاثي الأبعاد للأنبوب واللولب والقمع والفوهة',
    caption:
      'تدرّج المادة من القمع عبر الأنبوب المسخّن نحو الفوهة وتجويف القالب',
    path: '/assets/aistudio/Screenshot_20261205-223008_Chrome_Dev_a171bedc.jpg',
    objectPositionClass: 'object-[50%_22%]',
  },
] as const;

export function findBakeliteScrewPartById(
  id: BakeliteScrewPartId | null,
): BakeliteScrewPartSpec | null {
  if (!id) return null;
  return BAKELITE_SCREW_PARTS.find((p) => p.id === id) ?? null;
}
