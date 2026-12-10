import type { AppLocale } from '../utils/workspaceLocales';
import type { LubePumpCameraPresetId } from '../three/assemblies/lubricationPumpState';
import type { RadialMotorCameraPresetId } from '../three/assemblies/radialMotorState';
import type {
  BakeliteScrewCameraPresetId,
  BakeliteScrewPhase,
} from '../three/assemblies/bakeliteScrewState';
import type {
  HydraulicCentralCameraPresetId,
  HydraulicDemandMode,
} from '../three/assemblies/hydraulicCentralState';
import type {
  ActuatorTechnology,
  DistributorCameraPresetId,
  DistributorFaultType,
  DistributorReferenceCategory,
  DistributorViewMode,
  HoseFittingHead,
  HosePressureClass,
} from '../three/assemblies/distributorState';
import type { OilThermoregulatorCameraPresetId } from '../three/assemblies/oilThermoregulatorState';

export interface SubAssemblyCommonCopy {
  tabInspect: string;
  tabParts: string;
  tabPhotos: string;
  focusBtn: string;
  contextPathLabel: string;
  contextRoleLabel: string;
  maintenanceNoteTitle: string;
  cameraAnglesLabel: string;
  webglErrorGeneric: string;
  emptyPhotoSlot: string;
  clickToInspectHint: string;
}

export const SUB_ASSEMBLY_COMMON_I18N: Record<AppLocale, SubAssemblyCommonCopy> = {
  ar: {
    tabInspect: 'القياسات والفحص',
    tabParts: 'المكونات',
    tabPhotos: 'الصور',
    focusBtn: 'تركيز',
    contextPathLabel: 'المسار الكهربائي/الميكانيكي',
    contextRoleLabel: 'الدور الوظيفي',
    maintenanceNoteTitle: 'توصية الصيانة بالورشة',
    cameraAnglesLabel: 'زوايا الكاميرا والوحدات',
    webglErrorGeneric: 'تعذّر تشغيل العرض ثلاثي الأبعاد على هذا الجهاز.',
    emptyPhotoSlot: 'مكان فارغ للصورة',
    clickToInspectHint: 'انقر على أي جزء في المجسم 3D أو اختره من تبويب «المكونات» لعرض مواصفاته الهندسية.',
  },
  fr: {
    tabInspect: 'Mesures & Diagnostic',
    tabParts: 'Organes',
    tabPhotos: 'Photos',
    focusBtn: 'Focus',
    contextPathLabel: 'Liaison Électro-Mécanique',
    contextRoleLabel: 'Rôle Fonctionnel',
    maintenanceNoteTitle: 'Note Maintenance Atelier',
    cameraAnglesLabel: 'Angles Caméra & Vues',
    webglErrorGeneric: 'Impossible d’initialiser la scène 3D sur cet appareil.',
    emptyPhotoSlot: 'Emplacement photo',
    clickToInspectHint: 'Cliquez sur un composant dans la scène 3D ou sélectionnez-le dans l’onglet « Organes ».',
  },
};

export const LUBE_PUMP_PRESETS_I18N: Record<
  AppLocale,
  Array<{ id: LubePumpCameraPresetId; label: string }>
> = {
  ar: [
    { id: 'ISOMETRIC', label: 'منظور 3D' },
    { id: 'TANK_FLOAT', label: 'الخزان والعوامة X10' },
    { id: 'MANOMETER_MOTOR', label: 'المانومتر والمحرك' },
    { id: 'JUNCTION_BOX', label: 'العلبة الداخلية 83106' },
  ],
  fr: [
    { id: 'ISOMETRIC', label: 'Vue 3D' },
    { id: 'TANK_FLOAT', label: 'Réservoir & Flotteur X10' },
    { id: 'MANOMETER_MOTOR', label: 'Manomètre & Moteur' },
    { id: 'JUNCTION_BOX', label: 'Boîtier Domino 83106' },
  ],
};

export const RADIAL_MOTOR_PRESETS_I18N: Record<
  AppLocale,
  Array<{ id: RadialMotorCameraPresetId; label: string }>
> = {
  ar: [
    { id: 'ISOMETRIC', label: 'منظور 3D' },
    { id: 'STAR_CUTAWAY', label: 'المقطع النجمي' },
    { id: 'ECCENTRIC_PISTONS', label: 'الكامة والمكابس' },
    { id: 'DISTRIBUTOR_PORTS', label: 'الموزّع وحساس B5' },
  ],
  fr: [
    { id: 'ISOMETRIC', label: 'Vue 3D' },
    { id: 'STAR_CUTAWAY', label: 'Coupe Étoile 5 Cyl.' },
    { id: 'ECCENTRIC_PISTONS', label: 'Came & Pistons' },
    { id: 'DISTRIBUTOR_PORTS', label: 'Distributeur & B5' },
  ],
};

export const BAKELITE_SCREW_PRESETS_I18N: Record<
  AppLocale,
  Array<{ id: BakeliteScrewCameraPresetId; label: string }>
> = {
  ar: [
    { id: 'ISOMETRIC', label: 'منظور 3D' },
    { id: 'ZONES_SIDE', label: 'المناطق الثلاث' },
    { id: 'CLAPET_CLOSEUP', label: 'مقطع الكلابيط' },
    { id: 'OIL_JACKET', label: 'أنابيب الزيت 90°' },
  ],
  fr: [
    { id: 'ISOMETRIC', label: 'Vue 3D' },
    { id: 'ZONES_SIDE', label: '3 Zones Fourreau' },
    { id: 'CLAPET_CLOSEUP', label: 'Coupe Clapet' },
    { id: 'OIL_JACKET', label: 'Circuits Huile 90°' },
  ],
};

export const BAKELITE_SCREW_PHASES_I18N: Record<
  AppLocale,
  {
    options: Array<{ id: BakeliteScrewPhase; testId: string; label: string }>;
    labels: Record<BakeliteScrewPhase, string>;
  }
> = {
  ar: {
    options: [
      { id: 'DOSAGE', testId: 'screw-phase-dosage', label: '1. تعمار' },
      { id: 'INJECTION', testId: 'screw-phase-injection', label: '2. حقن' },
      { id: 'MAINTIEN', testId: 'screw-phase-maintien', label: '3. ضغط' },
      { id: 'PURGE_AIR', testId: 'screw-phase-purge', label: '4. تفريغ' },
      { id: 'EJECTION', testId: 'screw-phase-ejection', label: '5. قذف' },
    ],
    labels: {
      IDLE: 'توقف / استعداد',
      DOSAGE: 'تعمار وتلدين (Dosage)',
      INJECTION: 'حقن داخل القالب (Injection)',
      MAINTIEN: 'ضغط مستمر (Maintien)',
      CURE_HOLD: 'تصلّب داخل القالب 175°C',
      PURGE_AIR: 'تفريغ في الهواء (Purge à l’air)',
      EJECTION: 'قذف بالطاردة والروسورات (Éjection)',
    },
  },
  fr: {
    options: [
      { id: 'DOSAGE', testId: 'screw-phase-dosage', label: '1. Dosage' },
      { id: 'INJECTION', testId: 'screw-phase-injection', label: '2. Injection' },
      { id: 'MAINTIEN', testId: 'screw-phase-maintien', label: '3. Maintien' },
      { id: 'PURGE_AIR', testId: 'screw-phase-purge', label: '4. Purge Air' },
      { id: 'EJECTION', testId: 'screw-phase-ejection', label: '5. Éjection' },
    ],
    labels: {
      IDLE: 'Arrêt / Prêt',
      DOSAGE: 'Dosage & Plastification',
      INJECTION: 'Injection Moule',
      MAINTIEN: 'Pression de Maintien',
      CURE_HOLD: 'Réticulation Moule 175°C',
      PURGE_AIR: 'Purge à l’air libre',
      EJECTION: 'Éjection & Ressorts rappel',
    },
  },
};

export const HYDRAULIC_CENTRAL_PRESETS_I18N: Record<
  AppLocale,
  Array<{ id: HydraulicCentralCameraPresetId; label: string }>
> = {
  ar: [
    { id: 'ISOMETRIC', label: 'منظور 3D' },
    { id: 'BLOC_POMPE_DISTRIB', label: 'كتلة المضخة والموزع P/T/A/B' },
    { id: 'ACCUMULATOR_CUTAWAY', label: 'قارورة الآزوت N2' },
    { id: 'VANE_PUMP_CUTAWAY', label: 'مضخة الريش والقارنة' },
    { id: 'SUCTION_INTERLOCK', label: 'فانة السحب + FC' },
    { id: 'TANK_COOLER_BLEED', label: 'الخزان SG-127 + الرادياتير والفلتر' },
  ],
  fr: [
    { id: 'ISOMETRIC', label: 'Vue 3D' },
    { id: 'BLOC_POMPE_DISTRIB', label: 'Bloc Pompe P/T/A/B' },
    { id: 'ACCUMULATOR_CUTAWAY', label: 'Accumulateur N2' },
    { id: 'VANE_PUMP_CUTAWAY', label: 'Pompe Palettes & Lanterne' },
    { id: 'SUCTION_INTERLOCK', label: 'Vanne Aspiration + FC' },
    { id: 'TANK_COOLER_BLEED', label: 'Réservoir SG-127 & Refroidisseur' },
  ],
};

export const HYDRAULIC_DEMAND_I18N: Record<
  AppLocale,
  Array<{ id: HydraulicDemandMode; label: string; testId: string }>
> = {
  ar: [
    { id: 'IDLE', label: 'استعداد/شحن', testId: 'hyd-demand-IDLE' },
    { id: 'CLAMP_FAST', label: 'إغلاق سريع', testId: 'hyd-demand-CLAMP_FAST' },
    { id: 'INJECT_BURST', label: 'حقن فائق', testId: 'hyd-demand-INJECT_BURST' },
  ],
  fr: [
    { id: 'IDLE', label: 'Veille / Charge', testId: 'hyd-demand-IDLE' },
    { id: 'CLAMP_FAST', label: 'Fermeture Rapide', testId: 'hyd-demand-CLAMP_FAST' },
    { id: 'INJECT_BURST', label: 'Injection Pic', testId: 'hyd-demand-INJECT_BURST' },
  ],
};

export const DISTRIBUTOR_I18N: Record<
  AppLocale,
  {
    modes: Array<{ id: DistributorViewMode; label: string; testId: string }>;
    presets: Array<{ id: DistributorCameraPresetId; label: string }>;
    actuators: Array<{ id: ActuatorTechnology; label: string; testId: string }>;
    fittings: Array<{ id: HoseFittingHead; label: string; testId: string }>;
    hoseClasses: Array<{ id: HosePressureClass; label: string; testId: string }>;
    faults: Array<{ id: DistributorFaultType; label: string; testId: string }>;
    galleryFilters: Array<{
      id: 'ALL' | DistributorReferenceCategory;
      label: string;
      testId: string;
    }>;
  }
> = {
  ar: {
    modes: [
      { id: 'SINGLE_4_2', label: '4/2 بوبينة', testId: 'distrib-mode-SINGLE_4_2' },
      { id: 'DOUBLE_4_3', label: '4/3 بوبينتان', testId: 'distrib-mode-DOUBLE_4_3' },
      { id: 'BANK_MULTI', label: 'موزع كبير 6×2', testId: 'distrib-mode-BANK_MULTI' },
    ],
    presets: [
      { id: 'ISOMETRIC', label: 'منظور 3D' },
      { id: 'SPOOL_CUTAWAY', label: 'تشريح T·A·P·B والـ Tiroir' },
      { id: 'DIN_COILS', label: 'البوبينات وفيشة DIN واللمبة' },
      { id: 'CYLINDER_LOAD', label: 'الفيران والفليكسيبلات' },
    ],
    actuators: [
      { id: 'HYDRAULIC_WELDED', label: 'ملحوم 50/30', testId: 'distrib-actuator-HYDRAULIC_WELDED' },
      { id: 'HYDRAULIC_MILL', label: 'ثقيل 80/50', testId: 'distrib-actuator-HYDRAULIC_MILL' },
      { id: 'PNEUMATIC_ISO15552', label: 'هوائي ISO', testId: 'distrib-actuator-PNEUMATIC_ISO15552' },
    ],
    fittings: [
      { id: 'STRAIGHT_SWIVEL', label: 'مستقيم', testId: 'distrib-fitting-STRAIGHT_SWIVEL' },
      { id: 'ELBOW_90', label: 'كود 90°', testId: 'distrib-fitting-ELBOW_90' },
      { id: 'BANJO_BOLT', label: 'بانجو', testId: 'distrib-fitting-BANJO_BOLT' },
    ],
    hoseClasses: [
      { id: 'EN853_2SN', label: '2SN · 215B', testId: 'distrib-hose-class-EN853_2SN' },
      { id: 'EN856_4SP', label: '4SP · 380B', testId: 'distrib-hose-class-EN856_4SP' },
    ],
    faults: [
      { id: 'NONE', label: 'وضع سليم', testId: 'distrib-fault-NONE' },
      { id: 'COIL_BURNT', label: 'ملف محترق', testId: 'distrib-fault-COIL_BURNT' },
      { id: 'SPOOL_JAMMED', label: 'Tiroir عالق', testId: 'distrib-fault-SPOOL_JAMMED' },
    ],
    galleryFilters: [
      { id: 'ALL', label: 'الكل (18)', testId: 'distrib-gallery-filter-ALL' },
      { id: 'CYLINDERS', label: 'الفيرانات (5)', testId: 'distrib-gallery-filter-CYLINDERS' },
      { id: 'HOSES', label: 'الفليكسيبلات (3)', testId: 'distrib-gallery-filter-HOSES' },
      { id: 'VALVES', label: 'الموزعات (10)', testId: 'distrib-gallery-filter-VALVES' },
    ],
  },
  fr: {
    modes: [
      { id: 'SINGLE_4_2', label: '4/2 1 Bobine', testId: 'distrib-mode-SINGLE_4_2' },
      { id: 'DOUBLE_4_3', label: '4/3 2 Bobines', testId: 'distrib-mode-DOUBLE_4_3' },
      { id: 'BANK_MULTI', label: 'Bloc 6×2 CETOP', testId: 'distrib-mode-BANK_MULTI' },
    ],
    presets: [
      { id: 'ISOMETRIC', label: 'Vue 3D' },
      { id: 'SPOOL_CUTAWAY', label: 'Coupe T·A·P·B & Tiroir' },
      { id: 'DIN_COILS', label: 'Bobines DIN & Voyants' },
      { id: 'CYLINDER_LOAD', label: 'Vérin & Flexibles' },
    ],
    actuators: [
      { id: 'HYDRAULIC_WELDED', label: 'Soudé 50/30', testId: 'distrib-actuator-HYDRAULIC_WELDED' },
      { id: 'HYDRAULIC_MILL', label: 'Lourd 80/50', testId: 'distrib-actuator-HYDRAULIC_MILL' },
      { id: 'PNEUMATIC_ISO15552', label: 'Pneum. ISO', testId: 'distrib-actuator-PNEUMATIC_ISO15552' },
    ],
    fittings: [
      { id: 'STRAIGHT_SWIVEL', label: 'Droit', testId: 'distrib-fitting-STRAIGHT_SWIVEL' },
      { id: 'ELBOW_90', label: 'Coude 90°', testId: 'distrib-fitting-ELBOW_90' },
      { id: 'BANJO_BOLT', label: 'Banjo', testId: 'distrib-fitting-BANJO_BOLT' },
    ],
    hoseClasses: [
      { id: 'EN853_2SN', label: '2SN · 215B', testId: 'distrib-hose-class-EN853_2SN' },
      { id: 'EN856_4SP', label: '4SP · 380B', testId: 'distrib-hose-class-EN856_4SP' },
    ],
    faults: [
      { id: 'NONE', label: 'Nominal', testId: 'distrib-fault-NONE' },
      { id: 'COIL_BURNT', label: 'Bobine Grillée', testId: 'distrib-fault-COIL_BURNT' },
      { id: 'SPOOL_JAMMED', label: 'Tiroir Bloqué', testId: 'distrib-fault-SPOOL_JAMMED' },
    ],
    galleryFilters: [
      { id: 'ALL', label: 'Tout (18)', testId: 'distrib-gallery-filter-ALL' },
      { id: 'CYLINDERS', label: 'Vérins (5)', testId: 'distrib-gallery-filter-CYLINDERS' },
      { id: 'HOSES', label: 'Flexibles (3)', testId: 'distrib-gallery-filter-HOSES' },
      { id: 'VALVES', label: 'Distributeurs (10)', testId: 'distrib-gallery-filter-VALVES' },
    ],
  },
};

export const OIL_THERMO_PRESETS_I18N: Record<
  AppLocale,
  Array<{ id: OilThermoregulatorCameraPresetId; label: string }>
> = {
  ar: [
    { id: 'ISOMETRIC', label: 'منظور 3D' },
    { id: 'CUTAWAY_INTERNALS', label: 'الشوديير والزيت' },
    { id: 'FLOAT_SAFETY', label: 'العوامة و Fin de course' },
    { id: 'COFFRET_380V', label: 'الكوفري 380V' },
    { id: 'FLEXIBLES_BARREL', label: 'فليكسيبلات الزيت والماء' },
  ],
  fr: [
    { id: 'ISOMETRIC', label: 'Vue 3D' },
    { id: 'CUTAWAY_INTERNALS', label: 'Chaudière & Cuve Huile' },
    { id: 'FLOAT_SAFETY', label: 'Flotteur & Fin de Course' },
    { id: 'COFFRET_380V', label: 'Coffret Puissance 380V' },
    { id: 'FLEXIBLES_BARREL', label: 'Flexibles Huile & Eau' },
  ],
};

export interface SubAssemblyViewHeadersCopy {
  lubeTitle: string;
  lubeSubtitle: string;
  lubeDockTitle: string;
  lubeAria: string;
  radialTitle: string;
  radialSubtitle: string;
  radialDockTitle: string;
  radialAria: string;
  screwTitle: string;
  screwSubtitle: string;
  screwDockTitle: string;
  screwAria: string;
  hydTitle: string;
  hydSubtitle: string;
  hydDockTitle: string;
  hydAria: string;
  distribTitle: string;
  distribSubtitle: string;
  distribDockTitle: string;
  distribAria: string;
  thermoTitle: string;
  thermoSubtitle: string;
  thermoDockTitle: string;
  thermoAria: string;
}

export const SUB_ASSEMBLY_HEADERS_I18N: Record<
  AppLocale,
  SubAssemblyViewHeadersCopy
> = {
  ar: {
    lubeTitle: 'مضخة التشحيم المركزي 3L',
    lubeSubtitle: 'MC600AM OIL → EK112T X07 → R3 220V AC',
    lubeDockTitle: 'مختبر مضخة التشحيم 3L · 220V AC',
    lubeAria: 'مفتش مكونات مضخة التشحيم المركزية 3L',
    radialTitle: 'محرك الفيس النجمي (5 أسطوانات)',
    radialSubtitle: 'Moteur à pistons radiaux en étoile · INTERMOT / Staffa',
    radialDockTitle: 'مختبر محرك الفيس النجمي 5 أسطوانات',
    radialAria: 'مفتش مكونات محرك الفيس الهيدروليكي النجمي',
    screwTitle: 'مختبر لولب حقن الباكيليت (Bakélite)',
    screwSubtitle: 'Vis faible compression ~1.15:1 · Clapet · Fourreau Huile 90°C',
    screwDockTitle: 'مختبر لولب الباكيليت والفورّو 90°C',
    screwAria: 'مفتش لولب حقن الباكيليت',
    hydTitle: 'المجموعة الهيدروليكية وقارورة الآزوت N2',
    hydSubtitle: 'Pompe PV2R1 + Bloc P/T/A/B + Accumulateur N2 + Réservoir SG-127',
    hydDockTitle: 'مختبر المركزية الهيدروليكية وقارورة N2',
    hydAria: 'مفتش المركزية الهيدروليكية وقارورة الآزوت',
    distribTitle: 'مختبر الموزعات الهيدروليكية والبوبينات',
    distribSubtitle: 'CETOP NG6/NG10 · Tiroir 4/2 & 4/3 · DIN 43650 · Vérin & Flexibles',
    distribDockTitle: 'مختبر الموزعات 4/2 و 4/3 والفليكسيبلات',
    distribAria: 'مفتش الموزعات الهيدروليكية والفليكسيبلات',
    thermoTitle: 'مختبر مسخّن الزيت الحراري (Thermorégulateur)',
    thermoSubtitle: 'Chaudière Huile Thermique 80–100°C · Serpentin Eau · Coffret 380V',
    thermoDockTitle: 'مختبر الشوديير الحرارية للزيت 90°C',
    thermoAria: 'مفتش مسخن الزيت الحراري المستقل',
  },
  fr: {
    lubeTitle: 'Pompe de Graissage Centralisé 3L',
    lubeSubtitle: 'MC600AM OIL → EK112T X07 → Relais R3 220V AC',
    lubeDockTitle: 'Studio Pompe Graissage 3L · 220V AC',
    lubeAria: 'Inspecteur pompe de graissage centralisé 3L',
    radialTitle: 'Moteur Hydraulique Radial 5 Pistons',
    radialSubtitle: 'Moteur à pistons radiaux en étoile · INTERMOT / Staffa',
    radialDockTitle: 'Studio Moteur Vis 5 Pistons en Étoile',
    radialAria: 'Inspecteur moteur hydraulique radial 5 cylindres',
    screwTitle: 'Studio Vis d’Injection Bakélite (Thermodur)',
    screwSubtitle: 'Vis faible compression ~1.15:1 · Clapet · Fourreau Huile 90°C',
    screwDockTitle: 'Studio Vis Bakélite & Fourreau 90°C',
    screwAria: 'Inspecteur vis d’injection Bakélite',
    hydTitle: 'Centrale Hydraulique & Accumulateur N2',
    hydSubtitle: 'Pompe PV2R1 + Bloc P/T/A/B + Accumulateur N2 + Réservoir SG-127',
    hydDockTitle: 'Studio Centrale Hydraulique & Azote N2',
    hydAria: 'Inspecteur centrale hydraulique et accumulateur azote',
    distribTitle: 'Studio Distributeurs 4/2, 4/3 & Flexibles',
    distribSubtitle: 'CETOP NG6/NG10 · Tiroir · Bobines DIN 43650 · Vérins & Raccords',
    distribDockTitle: 'Studio Distributeurs CETOP 4/2 · 4/3 & Flexibles',
    distribAria: 'Inspecteur distributeurs hydrauliques et flexibles',
    thermoTitle: 'Studio Thermorégulateur Huile Thermique',
    thermoSubtitle: 'Chaudière Huile 80–100°C · Serpentin Eau · Coffret 380V',
    thermoDockTitle: 'Studio Chaudière Huile Thermique 90°C',
    thermoAria: 'Inspecteur thermorégulateur d’huile autonome',
  },
};

export function localizeSubAssemblyPart<
  T extends {
    arabicTitle: string;
    frenchName?: string;
    englishName?: string;
    spec: string;
    maintenanceNote?: string;
    bakeliteRole?: string;
  },
>(part: T, locale: AppLocale) {
  if (locale === 'ar') {
    return {
      title: part.arabicTitle,
      secondaryTitle: part.frenchName ?? part.englishName ?? '',
      spec: part.spec,
      note: part.maintenanceNote ?? part.bakeliteRole ?? '',
    };
  }
  const primaryFr = part.frenchName ?? part.englishName ?? part.arabicTitle;
  const altCode = part.englishName && part.englishName !== primaryFr
    ? part.englishName
    : part.arabicTitle;
  return {
    title: primaryFr,
    secondaryTitle: altCode,
    spec: part.spec,
    note: part.maintenanceNote ?? part.bakeliteRole ?? primaryFr,
  };
}
