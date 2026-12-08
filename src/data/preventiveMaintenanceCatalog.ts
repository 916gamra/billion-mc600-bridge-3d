import type { MachinePartId } from './machineSchema';

export type PreventiveIntervalId =
  | '8h'
  | '50h'
  | '300h'
  | '1000h'
  | '3000h'
  | 'specific';

export type PreventiveCategoryId =
  | 'grease_ep1'
  | 'oil_vactra3'
  | 'oil_dte25'
  | 'clean'
  | 'visual_check'
  | 'filter'
  | 'drain_vent'
  | 'lab_analysis'
  | 'specific';

export interface PreventiveLubricantSpec {
  id: 'mobilux_ep1' | 'mobil_vactra_3' | 'mobil_dte_25';
  brand: string;
  grade: string;
  swatchHex: string;
  points: readonly number[];
  roleArabic: string;
}

export interface PreventiveIntervalMeta {
  id: PreventiveIntervalId;
  hoursValue: number | null;
  shortLabel: string;
  frenchHeading: string;
  arabicHeading: string;
  accentHex: string;
}

export interface PreventiveTaskEntry {
  id: string;
  points: readonly number[];
  interval: PreventiveIntervalId;
  category: PreventiveCategoryId;
  colorHex: string;
  lubricant?: string;
  frenchText: string;
  arabicText: string;
  partId: MachinePartId;
}

/**
 * Real color preventive maintenance plaque photographed directly on the BILLION H 485/140 machine
 * (converted from workshop HEIC photo to universal JPEG for full cross-browser offline support).
 */
export const PREVENTIVE_PLAQUE_REAL_PHOTO_PATH =
  '/assets/aistudio/billion_preventive_plaque_real.jpg';

/**
 * Official BILLION Maintenance Manual Sheet:
 * 5 – ENTRETIEN – REPARATION · 5 – 2 – Entretien – Périodicités
 * applications : H 280/90 à H 1925/300 · feuillet : 5 – 18 · édition : 23/06/88 · H90/300F
 */
export const PREVENTIVE_MANUAL_SHEET_PHOTO_PATH =
  '/assets/aistudio/Screenshot_20261208-123050_Gallery_e19a72d9.jpg';

export const PREVENTIVE_LUBRICANTS: readonly PreventiveLubricantSpec[] = [
  {
    id: 'mobilux_ep1',
    brand: 'MOBILUX EP1',
    grade: 'N.L.G.I. 310–340',
    swatchHex: '#a855f7',
    points: [4, 5, 6, 8, 9, 10, 11, 12, 13, 14, 16, 17, 18, 27, 28, 31],
    roleArabic:
      'شحم ضغط فائق (Graisse EP1) لمشاحم الركبة والصفيحة المتحركة والطاردة ومحامل وحدة الحقن.',
  },
  {
    id: 'mobil_vactra_3',
    brand: 'MOBIL VACTRA 3',
    grade: 'ISO L G 150',
    swatchHex: '#ea580c',
    points: [3],
    roleArabic:
      'زيت زلاجات خاص (Huile glissières ISO 150) لخزان التزييت المركزي 3L لمنع التآكل والالتصاق.',
  },
  {
    id: 'mobil_dte_25',
    brand: 'MOBIL DTE 25',
    grade: 'ISO L HM 46',
    swatchHex: '#0284c7',
    points: [35],
    roleArabic:
      'زيت هيدروليكي عالي الأداء (ISO HM 46) للدائرة الهيدروليكية الرئيسية، يُحلَّل مخبرياً كل 3000 ساعة ويُبدَّل كل 15000 ساعة.',
  },
] as const;

export const PREVENTIVE_INTERVALS: readonly PreventiveIntervalMeta[] = [
  {
    id: '8h',
    hoursValue: 8,
    shortLabel: '8h',
    frenchHeading: 'Toutes les 8 heures',
    arabicHeading: 'كل 8 ساعات (بداية كل وردية)',
    accentHex: '#10b981',
  },
  {
    id: '50h',
    hoursValue: 50,
    shortLabel: '50h',
    frenchHeading: 'Toutes les 50 heures',
    arabicHeading: 'كل 50 ساعة (أسبوعياً)',
    accentHex: '#ea580c',
  },
  {
    id: '300h',
    hoursValue: 300,
    shortLabel: '300h',
    frenchHeading: 'Toutes les 300 heures',
    arabicHeading: 'كل 300 ساعة (شهرياً)',
    accentHex: '#a855f7',
  },
  {
    id: '1000h',
    hoursValue: 1000,
    shortLabel: '1000h',
    frenchHeading: 'Toutes les 1000 heures',
    arabicHeading: 'كل 1000 ساعة (ربع سنوي)',
    accentHex: '#c084fc',
  },
  {
    id: '3000h',
    hoursValue: 3000,
    shortLabel: '3000h',
    frenchHeading: 'Toutes les 3000 heures',
    arabicHeading: 'كل 3000 ساعة (نصف سنوي)',
    accentHex: '#0284c7',
  },
  {
    id: 'specific',
    hoursValue: null,
    shortLabel: '★ خاص',
    frenchHeading: 'ENTRETIEN SPECIFIQUE ★',
    arabicHeading: 'صيانة نوعية ومراقبة دورية ★',
    accentHex: '#f59e0b',
  },
] as const;

export const PREVENTIVE_TASKS: readonly PreventiveTaskEntry[] = [
  // ─── Toutes les 8 heures ────────────────────────────────────────────────
  {
    id: 'p-2',
    points: [2],
    interval: '8h',
    category: 'visual_check',
    colorHex: '#eab308',
    frenchText: 'Vérifier le niveau du réservoir d’huile du système de graissage centralisé',
    arabicText: 'فحص مستوى الزيت داخل خزان نظام التزييت المركزي (3L).',
    partId: 'lubrication_unit',
  },
  {
    id: 'p-15',
    points: [15],
    interval: '8h',
    category: 'visual_check',
    colorHex: '#eab308',
    frenchText: 'Vérifier la montée en pression du manomètre du système de graissage centralisé',
    arabicText: 'مراقبة صعود الضغط على مانومتر نظام التزييت المركزي أثناء النبضة.',
    partId: 'lubrication_unit',
  },
  {
    id: 'p-19',
    points: [19],
    interval: '8h',
    category: 'clean',
    colorHex: '#10b981',
    frenchText: 'Nettoyer et maintenir la propreté des glissières de l’ensemble "FERMETURE"',
    arabicText: 'تنظيف زلاجات وحدة الغلق (FERMETURE) والحفاظ عليها خالية من بقايا الباكيليت.',
    partId: 'base_frame',
  },
  {
    id: 'p-20',
    points: [20],
    interval: '8h',
    category: 'clean',
    colorHex: '#10b981',
    frenchText: 'Nettoyer et maintenir la propreté des colonnes de l’ensemble "FERMETURE"',
    arabicText: 'تنظيف الأعمدة الكرومية الأربعة لوحدة الغلق (Colonnes) بقطعة قماش نظيفة.',
    partId: 'tie_bars',
  },
  {
    id: 'p-26',
    points: [26],
    interval: '8h',
    category: 'clean',
    colorHex: '#10b981',
    frenchText: 'Nettoyer et maintenir la propreté des glissières de l’ensemble "INJECTION"',
    arabicText: 'تنظيف زلاجات وحدة الحقن (INJECTION) لضمان انزلاق سلس للعربة.',
    partId: 'injection_carriage',
  },
  {
    id: 'p-36',
    points: [36],
    interval: '8h',
    category: 'visual_check',
    colorHex: '#eab308',
    lubricant: 'MOBIL DTE 25 (ISO HM 46)',
    frenchText: 'Vérifier le niveau du réservoir d’huile du système hydraulique et compléter éventuellement',
    arabicText: 'مراقبة مستوى الزيت الهيدروليكي في الخزان (SG-127) وإكماله عند الحاجة.',
    partId: 'hydraulic_oil_tank',
  },

  // ─── Toutes les 50 heures ───────────────────────────────────────────────
  {
    id: 'p-3',
    points: [3],
    interval: '50h',
    category: 'oil_vactra3',
    colorHex: '#ea580c',
    lubricant: 'MOBIL VACTRA 3 (ISO L G 150)',
    frenchText: 'Effectuer le plein du réservoir d’huile du système de graissage centralisé avec MOBIL VACTRA 3',
    arabicText: 'ملء خزان نظام التزييت المركزي بالكامل بزيت الزلاجات MOBIL VACTRA 3 (ISO 150).',
    partId: 'lubrication_unit',
  },

  // ─── Toutes les 300 heures ──────────────────────────────────────────────
  {
    id: 'p-4-5',
    points: [4, 5],
    interval: '300h',
    category: 'grease_ep1',
    colorHex: '#a855f7',
    lubricant: 'MOBILUX EP1',
    frenchText: 'Garnir avec MOBILUX EP1 les graisseurs du sommier (1 graisseur à l’avant – 2 graisseurs à l’arrière)',
    arabicText: 'تشحيم مشاحم الصفيحة الخلفية الثابتة (Sommier): مشحم واحد بالأمام ومشحمان بالخلف بشحم MOBILUX EP1.',
    partId: 'rear_platen',
  },
  {
    id: 'p-6-8-9-10',
    points: [6, 8, 9, 10],
    interval: '300h',
    category: 'grease_ep1',
    colorHex: '#a855f7',
    lubricant: 'MOBILUX EP1',
    frenchText: 'Garnir les graisseurs du plateau d’embiellage (4 graisseurs à l’avant – 4 graisseurs à l’arrière)',
    arabicText: 'تشحيم مشاحم لوحة الدفع والربط للركبة (Plateau d’embiellage): 4 بالأمام و4 بالخلف.',
    partId: 'toggle_mechanism',
  },
  {
    id: 'p-11-12-16',
    points: [11, 12, 16],
    interval: '300h',
    category: 'grease_ep1',
    colorHex: '#a855f7',
    lubricant: 'MOBILUX EP1',
    frenchText: 'Garnir les graisseurs du système d’éjection',
    arabicText: 'تشحيم مشاحم مجموعة الطارد الهيدروليكي (Système d’éjection).',
    partId: 'ejector_unit',
  },
  {
    id: 'p-13-14-17-18',
    points: [13, 14, 17, 18],
    interval: '300h',
    category: 'grease_ep1',
    colorHex: '#a855f7',
    lubricant: 'MOBILUX EP1',
    frenchText: 'Garnir les graisseurs du plateau mobile (4 graisseurs à l’avant – 4 graisseurs à l’arrière)',
    arabicText: 'تشحيم مشاحم الصفيحة المتحركة (Plateau mobile): 4 بالأمام و4 بالخلف.',
    partId: 'moving_platen',
  },
  {
    id: 'p-27-31',
    points: [27, 31],
    interval: '300h',
    category: 'grease_ep1',
    colorHex: '#a855f7',
    lubricant: 'MOBILUX EP1',
    frenchText: 'Garnir les graisseurs du groupe injecteur',
    arabicText: 'تشحيم مشاحم عربة ومجموعة الحقن وأعمدة الانزلاق والحلقات البرونزية.',
    partId: 'injection_carriage',
  },

  // ─── Toutes les 1000 heures ─────────────────────────────────────────────
  {
    id: 'p-28',
    points: [28],
    interval: '1000h',
    category: 'grease_ep1',
    colorHex: '#c084fc',
    lubricant: 'MOBILUX EP1',
    frenchText: 'Garnir avec MOBILUX EP1 le graisseur du palier de roulements',
    arabicText: 'تشحيم مشحم محمل الدفع الرئيسي للبريمة (Palier de roulements) بشحم MOBILUX EP1.',
    partId: 'injection_carriage',
  },
  {
    id: 'p-30',
    points: [30],
    interval: '1000h',
    category: 'drain_vent',
    colorHex: '#c084fc',
    frenchText: 'Dévisser le bouchon pour faciliter l’écoulement de la graisse',
    arabicText: 'فتح سدادة التفريغ (Bouchon) أثناء التشحيم لتسهيل خروج الشحم القديم وتجديده.',
    partId: 'injection_carriage',
  },

  // ─── Toutes les 3000 heures ─────────────────────────────────────────────
  {
    id: 'p-1',
    points: [1],
    interval: '3000h',
    category: 'drain_vent',
    colorHex: '#ea580c',
    frenchText: 'Vidanger et nettoyer le réservoir d’huile du système de graissage centralisé',
    arabicText: 'تفريغ وتنظيف خزان زيت نظام التزييت المركزي بالكامل من الرواسب.',
    partId: 'lubrication_unit',
  },
  {
    id: 'p-34',
    points: [34],
    interval: '3000h',
    category: 'filter',
    colorHex: '#78350f',
    frenchText: 'Changer la crépine d’aspiration du réservoir hydraulique',
    arabicText: 'تغيير مصفاة السحب الداخلية (Crépine d’aspiration) داخل الخزان الهيدروليكي.',
    partId: 'hydraulic_oil_tank',
  },
  {
    id: 'p-35',
    points: [35],
    interval: '3000h',
    category: 'lab_analysis',
    colorHex: '#0284c7',
    lubricant: 'MOBIL DTE 25 (ISO HM 46)',
    frenchText: 'Prélever, pour analyse chez votre fournisseur, un échantillon de l’huile hydraulique',
    arabicText: 'أخذ عينة من الزيت الهيدروليكي لإرسالها للتحليل المخبري لدى المزوّد (التحقق من اللزوجة والماء والملوثات).',
    partId: 'hydraulic_oil_tank',
  },

  // ─── ENTRETIEN SPECIFIQUE ★ ─────────────────────────────────────────────
  {
    id: 'p-7',
    points: [7],
    interval: 'specific',
    category: 'specific',
    colorHex: '#f59e0b',
    frenchText: 'Vérifier périodiquement le serrage des écrous de colonnes',
    arabicText: 'فحص شدّ صواميل الأعمدة الأربعة (Écrous de colonnes) دورياً لضمان توازن قوة الغلق 140 طن.',
    partId: 'tie_bars',
  },
  {
    id: 'p-21',
    points: [21],
    interval: 'specific',
    category: 'specific',
    colorHex: '#f59e0b',
    frenchText: 'A la demande de l’inspection du travail, faire vérifier l’accumulateur de pression',
    arabicText: 'إخضاع مركم الضغط الآزوتي (Accumulateur N2) للفحص التنظيمي الدوري عند الطلب.',
    partId: 'hydraulic_power_pack',
  },
  {
    id: 'p-22',
    points: [22],
    interval: 'specific',
    category: 'specific',
    colorHex: '#f59e0b',
    frenchText: 'Vérifier périodiquement le bon fonctionnement de la pompe hydraulique',
    arabicText: 'التحقق الدوري من سلامة أداء المضخة الهيدروليكية الريشية وخلوها من التكهّف والضجيج.',
    partId: 'hydraulic_power_pack',
  },
  {
    id: 'p-23',
    points: [23],
    interval: 'specific',
    category: 'specific',
    colorHex: '#f59e0b',
    frenchText: 'Maintenir en bon état le débitmètre',
    arabicText: 'الحفاظ على مقياس التدفق (Débitmètre) في حالة جيدة وسليمة للقراءة.',
    partId: 'barrel_hopper',
  },
  {
    id: 'p-24',
    points: [24],
    interval: 'specific',
    category: 'specific',
    colorHex: '#f59e0b',
    frenchText: 'Graisser le moteur électrique selon les directives de la plaque constructeur',
    arabicText: 'تشحيم محامل المحرك الكهربائي (18.5 kW) وفق تعليمات لوحة المصنّع.',
    partId: 'hydraulic_power_pack',
  },
  {
    id: 'p-25-29',
    points: [25, 29],
    interval: 'specific',
    category: 'filter',
    colorHex: '#78350f',
    frenchText: 'Remplacer les cartouches des filtres à l’indication de colmatage',
    arabicText: 'استبدال خراطيش فلاتر الضغط والرجوع فوراً عند ظهور مؤشر الانسداد (Colmatage ΔP).',
    partId: 'hydraulic_oil_tank',
  },
  {
    id: 'p-32',
    points: [32],
    interval: 'specific',
    category: 'specific',
    colorHex: '#0284c7',
    frenchText: 'Vérifier périodiquement le bon fonctionnement du moteur hydraulique',
    arabicText: 'فحص سلامة عمل المحرك الهيدروليكي الخماسي لتدوير الفيس وخط Drain دورياً.',
    partId: 'screw_hyd_motor',
  },
  {
    id: 'p-33',
    points: [33],
    interval: 'specific',
    category: 'specific',
    colorHex: '#f59e0b',
    lubricant: 'MOBIL DTE 25 (ISO HM 46)',
    frenchText: 'Changer l’huile hydraulique à 15000 heures de fonctionnement',
    arabicText: 'تغيير الزيت الهيدروليكي بالكامل عند بلوغ 15000 ساعة تشغيل.',
    partId: 'hydraulic_oil_tank',
  },
] as const;

export interface HourMeterDueStatus {
  interval: PreventiveIntervalId;
  hoursUntilNext: number;
  isDueNow: boolean;
}

/**
 * Pure hour-meter calculator for the BILLION H 485/140 preventive schedule.
 * Flags an interval as due when operating hours are within 5% (or exact multiple) of its periodicity.
 */
export function evaluatePreventiveDueStatus(
  operatingHours: number,
): HourMeterDueStatus[] {
  const safeHours = Math.max(0, Number.isFinite(operatingHours) ? operatingHours : 0);
  return PREVENTIVE_INTERVALS.filter(
    (meta): meta is PreventiveIntervalMeta & { hoursValue: number } =>
      meta.hoursValue !== null,
  ).map((meta) => {
    const period = meta.hoursValue;
    if (safeHours === 0) {
      return { interval: meta.id, hoursUntilNext: period, isDueNow: false };
    }
    const remainder = safeHours % period;
    const hoursUntilNext = remainder === 0 ? 0 : period - remainder;
    const graceWindow = Math.max(1, Math.round(period * 0.05));
    const isDueNow =
      remainder === 0 || hoursUntilNext <= graceWindow || (safeHours >= period && remainder <= graceWindow);
    return {
      interval: meta.id,
      hoursUntilNext,
      isDueNow,
    };
  });
}

/**
 * Returns every unique maintenance point number (1..36) covered by the catalog.
 */
export function listCoveredPreventivePointNumbers(): number[] {
  const set = new Set<number>();
  for (const task of PREVENTIVE_TASKS) {
    for (const pt of task.points) {
      set.add(pt);
    }
  }
  return Array.from(set).sort((a, b) => a - b);
}
