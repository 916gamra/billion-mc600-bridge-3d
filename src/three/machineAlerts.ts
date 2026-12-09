import type {
  MachineControlState,
  MachineKinematicSnapshot,
} from './machineKinematics';
import { isHydraulicInterlockSafe } from './machineKinematics';

export type MachineAlertSeverity = 'danger' | 'warning';

export type MachineAlertQuickFixAction =
  | 'RETRACT_EJECTOR'
  | 'CLOSE_DOORS'
  | 'START_MOTOR'
  | 'OPEN_MOLD'
  | 'RESET_LBAR'
  | 'RETRACT_NOZZLE'
  | 'ENABLE_HEATERS'
  | 'DISMISS';

export type MachineBlockedCommandKind =
  | 'CLOSE_MOLD'
  | 'OPEN_MOLD'
  | 'AUTO_CYCLE'
  | 'DEGASSING'
  | 'FC2_TEST'
  | 'EJECT_ADVANCE'
  | 'NOZZLE_TOGGLE'
  | 'INJECT'
  | 'CHARGE';

export interface MachineTopAlert {
  id: string;
  code: string;
  severity: MachineAlertSeverity;
  titleArabic: string;
  causeArabic: string;
  guidanceArabic: string;
  quickFixAction?: MachineAlertQuickFixAction;
  quickFixLabel?: string;
  dismissible: boolean;
}

/**
 * Evaluates whether a requested operator action is blocked by a safety or
 * mechanical interlock, returning a structured Arabic cause + corrective guidance.
 */
export function evaluateMachineCommandBlock(
  command: MachineBlockedCommandKind,
  nextControl: MachineControlState,
  snapshot: MachineKinematicSnapshot,
): MachineTopAlert | null {
  // 1. Primary hydraulic interlocks (18.5 kW motor OFF or safety doors OPEN)
  const hydroCheck = isHydraulicInterlockSafe(nextControl);
  if (!hydroCheck.ok) {
    if (!nextControl.motorOn) {
      return {
        id: 'blocked-motor-off',
        code: 'INT-MOTOR',
        severity: 'danger',
        titleArabic: 'تم إيقاف التشغيل — المحرك 18.5 kW متوقف',
        causeArabic:
          'السبب: المحرك الهيدروليكي الرئيسي متوقف فلا يتوفر ضغط زيت في الدائرة.',
        guidanceArabic:
          'الحل: شغّل زر «محرك 18.5kW» أولاً ثم أعد تنفيذ العملية.',
        quickFixAction: 'START_MOTOR',
        quickFixLabel: 'تشغيل المحرك',
        dismissible: true,
      };
    }
    return {
      id: 'blocked-doors-open',
      code: 'INT-DOOR-X00',
      severity: 'danger',
      titleArabic: 'منع الأمان X00/X01 — باب الحماية مفتوح',
      causeArabic:
        'السبب: باب الأمان مفتوح ومفتاحا الحماية X00/X01 يفصلان الصمامات الهيدروليكية لحماية المشغل.',
      guidanceArabic:
        'الحل: اضغط «غلق الباب» (أو إخفاء الباب للفحص الهندسي) لإعادة التفعيل.',
      quickFixAction: 'CLOSE_DOORS',
      quickFixLabel: 'غلق الباب',
      dismissible: true,
    };
  }

  // 2. Ejector fin-de-course (X14) blocks mold closing / auto-cycle / degassing / FC2 test
  const isClosingAction =
    command === 'CLOSE_MOLD' ||
    command === 'AUTO_CYCLE' ||
    command === 'DEGASSING' ||
    command === 'FC2_TEST';

  if (
    isClosingAction &&
    (snapshot.ejectorProgress > 0.05 || nextControl.ejectorTarget === 'ADVANCED')
  ) {
    return {
      id: 'blocked-ejector-extended',
      code: 'ALM-EJECT',
      severity: 'danger',
      titleArabic: 'تم رفض الحركة — القاذفات في حالة خروج (X14)',
      causeArabic:
        'السبب: مسامير القاذفات (الطاردة) ما زالت ممدودة للأمام، وغلق القالب الآن سيكسر القالب والطاردة.',
      guidanceArabic:
        'الحل: اضغط «تراجع القاذف» حتى يتأكد حساس X14 من تمام السحب ثم أعد تشغيل الآلة.',
      quickFixAction: 'RETRACT_EJECTOR',
      quickFixLabel: 'سحب القاذفات الآن',
      dismissible: true,
    };
  }

  // 3. L-Bar dangerous over-advance (> +12 mm) blocks safe closing / auto-cycle
  if (
    isClosingAction &&
    command !== 'FC2_TEST' &&
    nextControl.lBarOffsetMm > 12
  ) {
    return {
      id: 'blocked-lbar-crush',
      code: 'ALM-TOGGLE-CRUSH',
      severity: 'danger',
      titleArabic: 'تحذير حرج — البارة L متقدمة (+' + nextControl.lBarOffsetMm + ' mm)',
      causeArabic:
        'السبب: ضبط البارة المقلوبة L تجاوز +12 mm فأوقف FC_DEVER فيران Plongeur مبكراً وقد تصطدم الركبة بالقالب قبل FC1.',
      guidanceArabic:
        'الحل: أرجع البارة L إلى 0 mm (أو ≤ +12 mm) لحماية القالب.',
      quickFixAction: 'RESET_LBAR',
      quickFixLabel: 'تصفير البارة L',
      dismissible: true,
    };
  }

  // 4. Cannot extend ejector pins while mold is closed or not fully open
  if (
    command === 'EJECT_ADVANCE' &&
    (snapshot.clampProgress > 0.15 || nextControl.clampTarget === 'CLOSED')
  ) {
    return {
      id: 'blocked-eject-closed-mold',
      code: 'INT-EJECT-MOLD',
      severity: 'danger',
      titleArabic: 'ممنوع إخراج القاذفات — القالب مغلق',
      causeArabic:
        'السبب: القالب ما زال مغلقاً أو لم يكتمل فتحه عند FC_DEVER، وخروج المسامير سيتلف النواة.',
      guidanceArabic:
        'الحل: اضغط «فتح القالب» وانتظر تمام الفتح قبل دفع القاذفات.',
      quickFixAction: 'OPEN_MOLD',
      quickFixLabel: 'فتح القالب',
      dismissible: true,
    };
  }

  return null;
}

/**
 * Resolves the highest-priority live alert to display inside the floating
 * One UI 8 capsule right below the top navigation bar.
 */
export function resolveActiveMachineTopAlert(params: {
  controlState: MachineControlState;
  snapshot: MachineKinematicSnapshot;
  blockedAlert: MachineTopAlert | null;
  dismissedAutoAlertId: string | null;
}): MachineTopAlert | null {
  const { controlState, snapshot, blockedAlert, dismissedAutoAlertId } = params;

  // 1. Live active machine safety alarms always take top precedence
  if (snapshot.alarmCode === 'ALM-EJECT') {
    return {
      id: 'live-alm-eject',
      code: 'ALM-EJECT',
      severity: 'danger',
      titleArabic: 'تم إيقاف الغلق — القاذفات في حالة خروج (ALM-EJECT)',
      causeArabic:
        'السبب: حساس X14 غير مفعّل لأن مسامير الطاردة لا تزال خارجاً.',
      guidanceArabic:
        'الحل: اسحب القاذفات للخلف («تراجع القاذف») ليستأنف الغلق بأمان.',
      quickFixAction: 'RETRACT_EJECTOR',
      quickFixLabel: 'تراجع القاذف',
      dismissible: false,
    };
  }

  if (snapshot.alarmCode === 'ALM-TOGGLE-CRUSH') {
    return {
      id: 'live-alm-toggle-crush',
      code: 'ALM-TOGGLE-CRUSH',
      severity: 'danger',
      titleArabic: 'خطر تهرّس القالب بالركبة (ALM-TOGGLE-CRUSH)',
      causeArabic: `السبب: البارة L متقدمة (+${controlState.lBarOffsetMm} mm) فاصطدم القالب قبل FC1 مع BP03 = 0 Bar.`,
      guidanceArabic:
        'الحل: أرجع البارة L إلى 0 mm ثم اضغط «فتح القالب» لإعادة الضبط.',
      quickFixAction: 'RESET_LBAR',
      quickFixLabel: 'تصفير L وفتح القالب',
      dismissible: false,
    };
  }

  if (snapshot.alarmCode === 'ALM-PLONG' || snapshot.fc2PlungerMaxLimit) {
    return {
      id: 'live-alm-plong',
      code: 'ALM-PLONG',
      severity: 'danger',
      titleArabic: 'إنذار تجاوز شوط الأمان FC2 (ALM-PLONG)',
      causeArabic:
        'السبب: وصل فيران Plongeur لحد الأمان الأقصى دون مقاومة قالب فتم فصل YV4 فوراً.',
      guidanceArabic:
        'الحل: اضغط «فتح القالب» لإرجاع Plongeur إلى FC_DEVER وتحقق من القالب.',
      quickFixAction: 'OPEN_MOLD',
      quickFixLabel: 'فتح القالب',
      dismissible: false,
    };
  }

  // 2. Explicit blocked-command feedback alert (dismissible or auto-cleared once resolved)
  if (blockedAlert) {
    return blockedAlert;
  }

  // 3. Proactive safety & Bakelite process warnings
  if (!controlState.motorOn) {
    const id = 'warn-motor-off';
    if (dismissedAutoAlertId !== id) {
      return {
        id,
        code: 'MOTOR OFF',
        severity: 'warning',
        titleArabic: 'المحرك الرئيسي 18.5 kW متوقف',
        causeArabic:
          'السبب: لا يوجد ضغط هيدروليكي في الدائرة حالياً لتشغيل الأسطوانات.',
        guidanceArabic: 'الحل: شغّل زر «محرك 18.5kW» عند البدء بالتشغيل.',
        quickFixAction: 'START_MOTOR',
        quickFixLabel: 'تشغيل المحرك',
        dismissible: true,
      };
    }
  }

  if (controlState.doorsMode === 'OPEN') {
    const id = 'warn-doors-open';
    if (dismissedAutoAlertId !== id) {
      return {
        id,
        code: 'X00/X01',
        severity: 'warning',
        titleArabic: 'باب الأمان مفتوح — التشغيل الهيدروليكي معلّق',
        causeArabic:
          'السبب: قاطع الأمان X00/X01 يفصل الحركة تلقائياً أثناء فتح الباب.',
        guidanceArabic: 'الحل: أغلق الباب لبدء الغلق أو الحقن أو الدورة الآلية.',
        quickFixAction: 'CLOSE_DOORS',
        quickFixLabel: 'غلق الباب',
        dismissible: true,
      };
    }
  }

  if (controlState.lBarOffsetMm > 12) {
    return {
      id: `warn-lbar-${controlState.lBarOffsetMm}`,
      code: 'L-BAR > +12mm',
      severity: 'warning',
      titleArabic: `تنبيه معايرة البارة L (+${controlState.lBarOffsetMm} mm)`,
      causeArabic:
        'السبب: التقديم الزائد يجعل FC_DEVER يوقف Plongeur مبكراً ويُعرّض القالب للاصطدام عند الغلق.',
      guidanceArabic:
        'الحل: أبقِ البارة L ضمن النطاق الآمن (0 إلى +12 mm).',
      quickFixAction: 'RESET_LBAR',
      quickFixLabel: 'ضبط على 0 mm',
      dismissible: false,
    };
  }

  if (snapshot.bakeliteWarningCode !== 'NONE' && snapshot.bakeliteWarningArabic) {
    const id = `warn-bakelite-${snapshot.bakeliteWarningCode}`;
    if (dismissedAutoAlertId !== id) {
      const isNozzleHot =
        snapshot.bakeliteWarningCode === 'NOZZLE_HOT_MOLD_CURE_RISK';
      return {
        id,
        code: 'BAKELITE',
        severity: 'warning',
        titleArabic: snapshot.bakeliteWarningArabic,
        causeArabic: isNozzleHot
          ? 'السبب: بقاء الفوهة ملتصقة بقالب 175°C بعد الحقن يرفع حرارة الرأس ويُصلّب الباكيليت.'
          : 'السبب: إعداد صمام الحقن أو الضغط المعاكس خارج النطاق المثالي للباكيليت.',
        guidanceArabic: isNozzleHot
          ? 'الحل: اضغط «سحب الفوهة» لعزلها حرارياً (Recul Buse · YV9).'
          : 'الحل: عدّل صمامي الضغط المعاكس أو تدفق الحقن من مفتش PLC والضبط.',
        quickFixAction: isNozzleHot ? 'RETRACT_NOZZLE' : undefined,
        quickFixLabel: isNozzleHot ? 'سحب الفوهة YV9' : undefined,
        dismissible: true,
      };
    }
  }

  if (!controlState.heaterOn) {
    const id = 'warn-heater-off';
    if (dismissedAutoAlertId !== id) {
      return {
        id,
        code: 'TEMP LOW',
        severity: 'warning',
        titleArabic: `سخانات الأنبوب والقالب متوقفة (${Math.round(snapshot.barrelTempC)}°C)`,
        causeArabic:
          'السبب: انخفاض الحرارة يُجمّد بودرة الباكيليت ويعيق التلدين السليم.',
        guidanceArabic: 'الحل: فعّل زر «سخانات» للوصول إلى 175°C.',
        quickFixAction: 'ENABLE_HEATERS',
        quickFixLabel: 'تشغيل السخانات',
        dismissible: true,
      };
    }
  }

  return null;
}
