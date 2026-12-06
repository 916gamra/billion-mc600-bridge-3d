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
  | 'CURE_HOLD';

export type ClapetValveState = 'OPEN_DOSAGE' | 'SEALED_INJECTION' | 'LEAKING_WORN';

export interface BakeliteScrewState {
  /** Active phase of the Bakelite plasticizing & injection cycle */
  phase: BakeliteScrewPhase;
  /** Auto-loops the full Dosage -> Injection -> Maintien -> Cure cycle */
  autoCycle: boolean;
  /** Opens front 180° cutaway of Barrel + Copper Coils (default true for immediate internal visibility) */
  cutawayOpen: boolean;
  /** 0.25x slow-motion inspection mode to watch the sliding Bague & Bakelite flow */
  slowMotion: boolean;
  /** Thermal-oil jacket setpoint temperature in °C [65 .. 130]; Bakelite safe band is 80..100°C */
  oilTempSetpointC: number;
  /** Actual measured Bakelite melt temperature inside Zone 2/3 in °C (oil + shear heating) */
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
  /** Accumulated screw rotation angle in radians (rotates ONLY during DOSAGE!) */
  screwAngleRad: number;
  /** Normalized sliding check-ring (`Bague de retenue`) position: 1 = forward OPEN, 0 = rear SEALED against Siège */
  clapetRingOpenNorm: number;
  /** Computed check-ring sealing status */
  clapetState: ClapetValveState;
  /** Normalized Bakelite melt cushion (`Matelas / Dose`) volume ahead of Pointe de vis [0 .. 1] */
  meltCushionNorm: number;
  /** Mold cavity fill ratio [0 .. 1] (caps at ~0.68 short-shot if Clapet is worn!) */
  moldFillNorm: number;
  /** Live hydraulic injection/holding pressure in Bar */
  hydraulicPressureBar: number;
  /** Live thermal-oil pump impeller rotation angle in radians */
  oilPumpAngleRad: number;
  /** Live thermal-oil circulation flow rate in L/min driven by Thermorégulateur pump */
  oilFlowLpm: number;
  /** Live hydraulic screw motor rotational speed in RPM (negative = reverse Dévissage during Dosage) */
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
  minSafeOilC: 80,
  maxSafeOilC: 100,
  curingSeizureTempC: 116,
  moldCureTempC: 175,
  nominalCushionNorm: 0.14,
} as const;

/**
 * Single source of truth for standalone Bakelite screw & barrel geometry (meters-scaled studio units):
 *  - Effective barrel runs from `barrelStartX = -1.10` to `barrelEndX = +1.50` (`length = 2.60`).
 *  - `maxScrewStroke = 1.12` (~43% of full steel barrel, ~52% of active plasticizing bore ahead of hopper!).
 *  - Even at `screwRetractNorm = 0` (full forward bottom-out), `pointeNoseLocalX = -1.04` remains strictly
 *    INSIDE the barrel bore (`-1.04 > -1.10 = barrelStartX`), NEVER protruding into the tapered nozzle!
 */
export const BAKELITE_SCREW_GEO = {
  axisY: 0.72,
  barrelStartX: -1.1,
  barrelEndX: 1.5,
  barrelInnerR: 0.155,
  barrelOuterR: 0.21,
  hopperCenterX: 0.92,
  /** Axial travel of screw between full-forward (0) and 100% dosage (1) (~half the barrel!) */
  maxScrewStroke: 1.12,
  /** Base X of Siège shoulder in translating screw local space */
  clapetBaseX: -0.62,
  /** Front sharp tip of Pointe de vis in translating screw local space (`-1.04 > -1.10`!) */
  pointeNoseLocalX: -1.04,
  /** Maximum forward slide of Bague de retenue when OPEN during Dosage */
  bagueOpenTravelX: 0.11,
} as const;

export const INITIAL_BAKELITE_SCREW_STATE: BakeliteScrewState = {
  phase: 'DOSAGE',
  autoCycle: false,
  cutawayOpen: true,
  slowMotion: false,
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
 * and Sliding Check-Ring Non-Return Valve (`Clapet anti-retour`).
 *
 * Enforces authentic thermoset (Thermodurcissable) mechanics:
 *  - DOSAGE: Screw rotates (`Dévissage`), `Bague` slides FORWARD (OPEN), Bakelite feeds through
 *    Zone 1 -> Zone 2 -> ahead of `Pointe`, pushing screw backward against `Contre-pression`.
 *  - INJECTION: Screw stops rotating & rams FORWARD. Melt back-pressure snaps `Bague` BACKWARD
 *    flush onto `Siège` (SEALED 100% like a syringe). If `wornClapetFault === true`, melt leaks
 *    backward through the worn ring -> screw bottoms out to 0 while mold suffers a ~65% short-shot!
 *  - MAINTIEN: Lower holding pressure compensates Bakelite shrinkage while retaining a safe cushion.
 *  - THERMAL SEIZURE: If Bakelite melt crosses `116°C` (excess oil temp + high back-pressure shear),
 *    thermoset cross-linking locks the screw (`thermalCureSeizure = true`) until cooled & purged!
 */
export function stepBakeliteScrew(
  state: BakeliteScrewState,
  dtSec: number,
): BakeliteScrewState {
  const dt = Math.max(0, Math.min(dtSec, 0.25));
  const simDt = state.slowMotion ? dt * 0.25 : dt;

  // Thermal model: Oil jacket stabilizes barrel evenly; shear heat rises during DOSAGE & high Contre-pression
  const shearHeatC =
    state.phase === 'DOSAGE' ? 2.5 + (state.backPressureBar / 35) * 6.5 : 1.0;
  const targetMeltC = state.oilTempSetpointC + shearHeatC;
  const nextMeltTemp =
    state.meltTempC + (targetMeltC - state.meltTempC) * Math.min(1, dt * 1.8);

  const thermalCureSeizure = nextMeltTemp >= BAKELITE_THERMAL_LIMITS.curingSeizureTempC;

  // Continuous thermal-oil circulation pump (absorbs excess shear heat & stabilizes barrel 80..100°C)
  const oilPumpAngleRad =
    ((state.oilPumpAngleRad + dt * 11.5) % (Math.PI * 2) + Math.PI * 2) %
    (Math.PI * 2);
  const oilFlowLpm = Number(
    (26.0 + Math.max(0, (state.oilTempSetpointC - 65) * 0.08)).toFixed(1),
  );

  // When Bakelite cures inside the barrel (>116°C), mechanical motion stalls immediately!
  if (thermalCureSeizure) {
    return {
      ...state,
      meltTempC: Number(nextMeltTemp.toFixed(1)),
      thermalCureSeizure: true,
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
  let nextPressure = state.hydraulicPressureBar;
  let nextTimer = state.phaseTimerSec;
  let nextMotorRpm = 0;

  const twoPi = Math.PI * 2;

  switch (state.phase) {
    case 'IDLE': {
      nextPressure = Math.max(0, nextPressure - dt * 120);
      break;
    }

    case 'DOSAGE': {
      // Screw rotates in reverse (Dévissage, opposite mold feed direction), pulling powder from Hopper & building Melt Cushion
      const reverseOmega = 7.2;
      nextAngle = ((nextAngle - simDt * reverseOmega) % twoPi + twoPi) % twoPi;
      nextMotorRpm = -Math.round((reverseOmega / twoPi) * 60);
      // Forward melt flow pushes Bague de retenue FORWARD -> OPEN passage
      nextRingOpen = Math.min(1.0, nextRingOpen + simDt * 5.0);
      nextPressure = state.backPressureBar;

      // Back-pressure slightly slows dosage build rate while improving compaction density
      const feedRate = 0.28 * (1 - (state.backPressureBar - 5) / 95);
      nextRetract = Math.min(targetDosageNorm, nextRetract + simDt * feedRate);
      nextCushion = nextRetract;
      nextMoldFill = Math.max(0, nextMoldFill - simDt * 0.8);

      if (nextRetract >= targetDosageNorm - 0.002) {
        nextRetract = targetDosageNorm;
        nextCushion = targetDosageNorm;
        if (!state.autoCycle) {
          nextMotorRpm = 0;
        }
        if (state.autoCycle) {
          nextPhase = 'INJECTION';
          nextTimer = 0;
        }
      }
      break;
    }

    case 'INJECTION': {
      // Screw stops rotating! Checks snap Bague BACKWARD flush onto Siège (or leaks if worn!)
      const targetRing = state.wornClapetFault ? 0.34 : 0.0;
      nextRingOpen =
        nextRingOpen + (targetRing - nextRingOpen) * Math.min(1, simDt * 9.5);
      nextPressure = 138;

      // Cushion floor: healthy check-ring stops cleanly at nominal cushion (~14%);
      // WORN check-ring lets Bakelite leak back -> screw bottoms out to 0.01 while part is short-shot!
      const stopFloor = state.wornClapetFault
        ? 0.01
        : BAKELITE_THERMAL_LIMITS.nominalCushionNorm;
      const ramSpeed = state.wornClapetFault ? 0.62 : 0.48;
      const prevRetract = nextRetract;
      nextRetract = Math.max(stopFloor, nextRetract - simDt * ramSpeed);
      const displaced = Math.max(0, prevRetract - nextRetract);

      // Volumetric conservation: metered shot volume = targetDosageNorm - nominalCushionNorm.
      // Healthy Clapet seals 100% -> fills cavity to 1.00 while leaving nominal Matelas;
      // Worn Clapet leaks ~46% backward -> screw bottoms out to 0.01 with a ~64% Short-Shot!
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
      // Packing/Holding pressure compensates thermoset curing shrinkage at ~58 Bar
      const targetRing = state.wornClapetFault ? 0.34 : 0.0;
      nextRingOpen =
        nextRingOpen + (targetRing - nextRingOpen) * Math.min(1, simDt * 8.0);
      nextPressure = 58;
      // Slight shrinkage compensation creep (or bottom-out if Clapet is worn)
      const minCushion = state.wornClapetFault ? 0.0 : 0.09;
      nextRetract = Math.max(minCushion, nextRetract - simDt * 0.018);
      nextCushion = nextRetract;
      nextTimer += simDt;

      if (state.autoCycle && nextTimer >= 2.2) {
        nextPhase = 'CURE_HOLD';
        nextTimer = 0;
      }
      break;
    }

    case 'CURE_HOLD': {
      // Mold cures Bakelite at 175°C; pressure drops to 0 before next Dosage stroke begins
      nextPressure = Math.max(0, nextPressure - dt * 140);
      nextTimer += simDt;
      if (state.autoCycle && nextTimer >= 1.6) {
        nextPhase = 'DOSAGE';
        nextTimer = 0;
        nextMoldFill = 0;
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
    arabicTitle: 'قمع تغذية مسحوق الباكيليت (Trémie)',
    frenchName: 'Trémie d’Alimentation Poudre Phénolique',
    englishName: 'Bakelite Phenolic Powder Feed Hopper',
    accent: '#cbd5e1',
    cameraPreset: 'ZONES_SIDE',
    thermalMechanicalRole: 'تغذية مسحوق وحبيبات الباكيليت بالجاذبية نحو منطقة التغذية',
    spec: 'قمع مخروطي من الفولاذ المقاوم للصدأ مزوّد بنافذة معاينة لمستوى مسحوق الباكيليت الجاف وعنق تغذية مبرّد يمنع التكتل قبل الدخول إلى اللولب.',
    maintenanceNote:
      'تأكد من جفاف مسحوق الباكيليت وخلوه من الشوائب المعدنية (استخدم مغناطيس القمع) لحماية اللولب والكلابيط من الخدش.',
  },
  {
    id: 'barrel_cylinder',
    arabicTitle: 'أسطوانة التلدين (Fourreau) والمناطق الثلاث',
    frenchName: 'Fourreau de Plastification (Alimentation · Compression · Dosage)',
    englishName: 'Nitrided Bakelite Plasticizing Barrel',
    accent: '#64748b',
    cameraPreset: 'ZONES_SIDE',
    thermalMechanicalRole: 'احتواء الباكيليت ونقل حرارة الزيت بنعومة (80–100°C)',
    spec: 'أسطوانة فولاذية منترتة (Nitrurée) عالية مقاومة التآكل تنقسم وظيفياً إلى: منطقة التغذية، منطقة الانضغاط والتلدين، ومنطقة التكديس الأمامية للجرعة.',
    maintenanceNote:
      'عند توقف الآلة طويلاً يجب تفريغ الأنبوب بالكامل؛ لأن بقاء الباكيليت ساخناً يسبب تصلّبه النهائي (Polymérisation) وانسداد الأسطوانة.',
  },
  {
    id: 'copper_oil_coils',
    arabicTitle: 'لفائف أنابيب النحاس لتدوير الزيت الساخن',
    frenchName: 'Serpentins en Cuivre de Thermorégulation par Huile',
    englishName: 'Copper Hot-Oil Circulation Coils (80–100°C)',
    accent: '#d97736',
    cameraPreset: 'OIL_JACKET',
    thermalMechanicalRole: 'تسخين وتبريد متجانس بدون نقط ساخنة (Points chauds)',
    spec: 'أنابيب نحاسية ملفوفة بإحكام حول أسطوانة التلدين (Fourreau) يجري فيها زيت حراري مضبوط بين 80°C و 100°C، فينقل الحرارة بتساوٍ ويمتص حرارة الاحتكاك الزائدة (Cisaillement) مع بقاء رأس الفوهة مكشوفاً للدخول في القالب.',
    maintenanceNote:
      'الفرق بين عجينة باكيليت مثالية وتصلّب حجرى داخل الأنبوب لا يتعدى 15–20°C؛ راقب استقرار تدفق الزيت من مسخّن الزيت يومياً.',
  },
  {
    id: 'thermoregulator_headers',
    arabicTitle: 'مجمّعات وأنابيب الذهاب والإياب (Aller / Retour 90°)',
    frenchName: 'Collecteurs Huile Thermique & Flexibles Tressés',
    englishName: 'Parallel 90° Oil Distribution Headers & Braided Hoses',
    accent: '#b45309',
    cameraPreset: 'OIL_JACKET',
    thermalMechanicalRole: 'ربط منظّم بـ 90° بين مضخة الزيت واللفائف النحاسية',
    spec: 'أنابيب توزيع نحاسية متوازية بانحناءات 90° مثبّتة بمشابك وراكوردات نحاسية، وموصولة عبر خراطيم مرنة مضفّرة (Flexibles) تسمح بحركة عربة الحقن ذهاباً وإياباً بأمان.',
    maintenanceNote:
      'تحقق من إحكام راكوردات الربط وعدم تسرب الزيت وتفريغ الهواء من الدائرة الحرارية لضمان تجانس الحرارة بين الخلف والأمام.',
  },
  {
    id: 'oil_pump_unit',
    arabicTitle: 'مضخة ومسخّن الزيت الحراري (Thermorégulateur)',
    frenchName: 'Groupe Moto-Pompe & Chaudière Huile Thermique (80–100°C)',
    englishName: 'Thermal-Oil Heating Boiler & Centrifugal Circulation Pump',
    accent: '#ea580c',
    cameraPreset: 'OIL_JACKET',
    thermalMechanicalRole: 'تدوير الزيت الساخن باستمرار لامتصاص حرارة الاحتكاك وتثبيت درجة اللولب',
    spec: 'وحدة تسخين وتبريد بالزيت الحراري مزوّدة بمضخة طرد مركزي، صمامات عزل وموازنة، ومقياس حرارة، تضخ الزيت عبر الأنابيب المرنة لتغذية لفائف أسطوانة الباكيليت دون نقاط ساخنة.',
    maintenanceNote:
      'راقب ضغط تدفق مضخة الزيت ومستوى الزيت الحراري في الخزان؛ توقف المضخة يرفع حرارة القص داخل الأنبوب بسرعة ويسبب تصلّب الباكيليت.',
  },
  {
    id: 'hydraulic_screw_drive',
    arabicTitle: 'المحرك الهيدروليكي وأسطوانة الدفع (Moteur Vis & Vérin)',
    frenchName: 'Moteur Hydraulique de Rotation & Vérin d’Injection + Contre-Pression',
    englishName: 'Hydraulic Screw Rotation Motor & Injection Thrust Assembly',
    accent: '#0284c7',
    cameraPreset: 'ISOMETRIC',
    thermalMechanicalRole: 'تدوير اللولب عكسياً أثناء التعمار ثم دفعه كـ مكبس إبرة وقت الحقن',
    spec: 'محرك هيدروليكي خلفي يدير اللولب بعزم عالٍ في الاتجاه المعاكس للـ Dosage، يتكامل مع أسطوانة الدفع الهيدروليكية وصمام Contre-pression لضبط جودة وكثافة جرعة الباكيليت.',
    maintenanceNote:
      'افحص مانعات تسرب المحرك ومثبّت عمود الدوران المخدّد (Arbre cannelé)، واضبط صمام Contre-pression بين 10 و 20 Bar لتفادي سخونة القص الزائدة.',
  },
  {
    id: 'helical_screw',
    arabicTitle: 'لولب الحقن ذو القلب المتدرّج (Vis de Plastification)',
    frenchName: 'Vis Sans Fin à Profil Progressif (Filets Profonds → Compression)',
    englishName: 'Variable-Root Bakelite Plasticizing Screw',
    accent: '#38bdf8',
    cameraPreset: 'ZONES_SIDE',
    thermalMechanicalRole: 'سحب البودرة، ضغطها وعجنها ثم دفعها كمكبس إبرة',
    spec: 'لولب فولاذي مصلّد بقلب متدرج القطر: فيلات عميقة في منطقة التغذية (Alimentation) لسحب البودرة، ثم يتوسع القلب وتضيق الفيلات في منطقة الانضغاط (Compression) لعجن الباكيليت.',
    maintenanceNote:
      'قِس الخلوص بين قمة الفيلات وجدار الأسطوانة دورياً؛ زيادة التآكل تقلل كفاءة التلدين وترفع زمن التعمار.',
  },
  {
    id: 'check_ring_clapet',
    arabicTitle: 'الكلابيط المانع للرجوع (Pointe · Bague · Siège)',
    frenchName: 'Clapet Anti-Retour (Pointe de Vis, Bague Mobile & Siège)',
    englishName: 'Sliding Check-Ring Non-Return Valve Assembly',
    accent: '#f59e0b',
    cameraPreset: 'CLAPET_CLOSEUP',
    thermalMechanicalRole: 'يفتح أثناء التعمار ويُغلق 100% وقت الحقن والـ Maintien',
    spec: 'يتكون من 3 قطع دقيقة: رأس مخروطي بقنوات مرور (Pointe)، حلقة منزلقة (Bague de retenue)، ومقعد إحكام (Siège). ينفتح للأمام وقت التعمار وينغلق بإحكام للخلف وقت الحقن ليحوّل الفيس إلى مكبس إبرة.',
    maintenanceNote:
      'إذا لاحظت هبوط الفيس زائداً للأمام وقت الحقن مع خروج القطعة ناقصة (Short-Shot)، فهذا دليل مباشر على تآكل الـ Bague أو الـ Siège — جرّب محاكاة هذا العطل من شريط التحكم!',
  },
  {
    id: 'melt_cushion_zone',
    arabicTitle: 'غرفة التكديس والوسادة الأمامية (Matelas / Dose)',
    frenchName: 'Chambre de Dosage & Matelas de Bakélite Plastifiée',
    englishName: 'Bakelite Melt Cushion & Compression Chamber',
    accent: '#ea580c',
    cameraPreset: 'CLAPET_CLOSEUP',
    thermalMechanicalRole: 'تجميع الجرعة المضبوطة ضد Contre-pression وتعويض الانكماش',
    spec: 'الحجم الأمامي الذي تتجمع فيه عجينة الباكيليت الساخنة أمام رأس الفيس فتدفعه للخلف ضد صمام Contre-pression حتى حد FC_DOS، وتُترك منه وسادة صغيرة (Matelas) لمرحلة الضغط المستمر (Maintien).',
    maintenanceNote:
      'يجب بقاء وسادة (Matelas) بمقدار 5–10 مم نهاية شوط الحقن؛ وصول الوسادة إلى 0 مم يعني ضياع ضغط الـ Maintien وتشوّه القطعة.',
  },
  {
    id: 'nozzle_mold_gate',
    arabicTitle: 'الفوهة المخروطية ومدخل القالب الساخن (Buse → Moule 175°C)',
    frenchName: 'Buse d’Injection & Empreinte Moule Bakélite (175°C)',
    englishName: 'Oil-Heated Nozzle & Hot Bakelite Mold Cavity',
    accent: '#ef4444',
    cameraPreset: 'ISOMETRIC',
    thermalMechanicalRole: 'حقن العجينة بسرعة داخل القالب الساخن لتتصلب وتأخذ شكلها',
    spec: 'فوهة فولاذية مخروطية مكشوفة ونظيفة الطرف تدخل مباشرة في جلبة القالب الساخن (175°C) الذي يُصلّب مادة الباكيليت كيميائياً عكس قوالب البلاستيك المبرّدة.',
    maintenanceNote:
      'افحص تلامس الفوهة مع جلبة القالب وتأكد من عدم بقاء سدادة باكيليت متصلبة داخل رأس الفوهة.',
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
      'فيلات اللولب المتدرجة العمق مع الرأس المخروطي (Pointe) وحلقة الإحكام (Clapet anti-retour)',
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
