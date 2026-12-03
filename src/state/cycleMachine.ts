import { CABINET_SCHEMA, CabinetWire, SignalCategory } from '../data/cabinetSchema';

export type CycleStepId = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface CyclePhaseSpec {
  step: CycleStepId;
  code: string;
  titleAr: string;
  subtitleAr: string;
  hydraulicContext: string;
  bakeliteProcessNote: string;
  keySignals: string[];
  durationSec: number;
}

export const CYCLE_PHASES: readonly CyclePhaseSpec[] = [
  {
    step: 0,
    code: 'STANDBY',
    titleAr: 'وضع الاستعداد والفحص',
    subtitleAr: 'الخزانة جاهزة للاستكشاف وتتبع الإشارات ومحاكاة الأعطال',
    hydraulicContext: 'المحرك 18.5 kW (VFD-VJ) متوقف — الضغط 0 Bar',
    bakeliteProcessNote:
      'انقر على أي وحدة (MC600AM أو LRS-350-24 أو EK112T أو KM1/KM2 أو VFD-VJ) أو سلك، أو شغّل دورة الباكيليت أو اختر عطلاً ميدانياً للفحص.',
    keySignals: ['MC600AM', 'LRS-350-24', 'EK112T'],
    durationSec: 0,
  },
  {
    step: 1,
    code: 'POWER_UP',
    titleAr: '1. التغذية LRS-350-24 وإقلاع السيرفو وكونتاكتورات التسخين KM1/KM2',
    subtitleAr: 'LRS-350-24 (+V/-V) + EK112T (R1/R2 → KM1/KM2) + ناقل CAN + حرارة K0±',
    hydraulicContext: 'تغذية +24V/14.6A + تفعيل KM1 (الأسطوانة) و KM2 (القالب) ومراقبة O.L. → X27',
    bakeliteProcessNote:
      'يغذي MEAN WELL LRS-350-24 بطاقة MC600AM و EK112T بـ 24V DC مستقرة؛ ترسل T0/T3 الأوامر عبر EK112T R1/R2 لشدّ كونتاكتورات التسخين KM1 و KM2 ومراقبة K0±.',
    keySignals: ['LRS-350', 'KM1/KM2', 'CAN', 'K0±'],
    durationSec: 3.4,
  },
  {
    step: 2,
    code: 'SAFETY_CLOSE',
    titleAr: '2. تحقق أبواب الأمان وإغلاق القالب (حماية Y16 ← YV00)',
    subtitleAr: 'أبواب LS1–LS4 (X00/X01/X15) + المسطرة AD1 + Y00 → EK112T → YV00 + Y16',
    hydraulicContext: 'إغلاق سريع عبر صمام YV00 ثم حماية ضغط منخفض (20 Bar · 30% Flux · Y16)',
    bakeliteProcessNote:
      'تصل إشارات مفاتيح الأبواب LS1–LS4 مباشرة من الآلة إلى X00/X01/X15؛ عند التطابق يفعّل MC600AM مخرج Y00 عبر EK112T لملف الصمام الهيدروليكي YV00 ثم Y16 لحماية القالب.',
    keySignals: ['X00/X01', 'AD1', 'Y00→YV00', 'Y16'],
    durationSec: 3.6,
  },
  {
    step: 3,
    code: 'HP_LOCK_NOZZLE',
    titleAr: '3. قفل الضغط العالي وتقدم الفوهة (P1± / F1±)',
    subtitleAr: 'Y17 قفل 160 Bar + Y01 تقدم الفوهة + تناسبي P1±/F1± (0–800mA → VFD-VJ)',
    hydraulicContext: 'رفع الضغط التناسبي P1 حتى 160 Bar (زيت HM 46) لاستقامة الذراع',
    bakeliteProcessNote:
      'بعد اجتياز نقطة المسطرة AD1 (2.0mm)، يفعّل Y17 القفل العالي وتتقدم الفوهة Y01 للالتصاق بفتحة القالب الساخن تحت تحكم القنوات التفاضلية ±P1 و ±F1.',
    keySignals: ['Y17', 'Y01', '±P1/±F1'],
    durationSec: 3.4,
  },
  {
    step: 4,
    code: 'BAKELITE_INJECT',
    titleAr: '4. حقن الباكيليت وتنفيس الغازات (Y02 → YV02 · مسطرة AD2)',
    subtitleAr: 'أمر الحقن Y02 → EK112T → YV02 + مسطرة الحقن AD2 + تناسبي ±P1/±F1 + K0±',
    hydraulicContext: '5 مراحل حقن مضبوطة بمسطرة البريمة AD2 + تنفيس غازات وضغط تثبيت',
    bakeliteProcessNote:
      'تُحقن عجينة الباكيليت عبر صمام YV02 في القالب المسخّن بواسطة KM2 مع قراءة فورية لمسطرة البريمة AD2؛ يمنع المعالج الحقن إذا كان K0± خارج النطاق.',
    keySignals: ['Y02→YV02', 'AD2', '±P1/±F1'],
    durationSec: 3.8,
  },
  {
    step: 5,
    code: 'CHARGE_RPM',
    titleAr: '5. التعبئة والضغط العكسي ±P2 ونبضات سرعة البريمة X05',
    subtitleAr: 'Y03 → EK112T → YV03 + تناسبي الضغط العكسي ±P2 + حساس البريمة B5 (X05)',
    hydraulicContext: 'تطبيق الضغط العكسي (Contre-Pression P2) أثناء تجهيز الجرعة ومراقبة B5',
    bakeliteProcessNote:
      'يُشغّل Y03 صمام محرك البريمة YV03 مع ضبط الضغط العكسي ±P2 لدمك الباكيليت، بينما يستقبل X05 نبضات الحساس الحثي B5 مباشرة من الآلة لمنع انحشار البريمة.',
    keySignals: ['Y03→YV03', '±P2', 'X05'],
    durationSec: 4.0,
  },
  {
    step: 6,
    code: 'CURING_OPEN',
    titleAr: '6. انتهاء التصلب الحراري وفتح القالب (Y06 → YV06)',
    subtitleAr: 'تفعيل Y06 → EK112T → YV06 لفتح القالب بـ 4 سرعات ومراقبة AD1',
    hydraulicContext: 'تحرير القفل والفتح السلس عبر YV06 بمتابعة ±P1/±F1 وشوط AD1 (حتى 600mm)',
    bakeliteProcessNote:
      'بعد اكتمال التصلب الحراري (Curing)، يفعّل Y06 صمام فتح القالب YV06 لإخراج القطعة بمتابعة مسطرة القالب المتحرك AD1.',
    keySignals: ['Y06→YV06', 'AD1', '±P1/±F1'],
    durationSec: 3.6,
  },
];

export type SimulationStatus = 'IDLE' | 'RUNNING' | 'PAUSED';

export interface CycleMachineState {
  status: SimulationStatus;
  step: CycleStepId;
  loopAuto: boolean;
}

export type CycleAction =
  | { type: 'PLAY' }
  | { type: 'PAUSE' }
  | { type: 'STEP_NEXT' }
  | { type: 'STEP_PREV' }
  | { type: 'JUMP_STEP'; step: CycleStepId }
  | { type: 'RESET' }
  | { type: 'TICK_COMPLETE' };

export const INITIAL_CYCLE_STATE: CycleMachineState = {
  status: 'IDLE',
  step: 0,
  loopAuto: true,
};

export function cycleReducer(
  state: CycleMachineState,
  action: CycleAction,
): CycleMachineState {
  switch (action.type) {
    case 'PLAY': {
      const nextStep: CycleStepId = state.step === 0 ? 1 : state.step;
      return { ...state, status: 'RUNNING', step: nextStep };
    }
    case 'PAUSE': {
      if (state.status !== 'RUNNING') return state;
      return { ...state, status: 'PAUSED' };
    }
    case 'STEP_NEXT': {
      const next = (state.step >= 6 ? 1 : state.step + 1) as CycleStepId;
      return {
        ...state,
        status: state.status === 'RUNNING' ? 'RUNNING' : 'PAUSED',
        step: next,
      };
    }
    case 'STEP_PREV': {
      const prev = (state.step <= 1 ? 6 : state.step - 1) as CycleStepId;
      return {
        ...state,
        status: state.status === 'RUNNING' ? 'RUNNING' : 'PAUSED',
        step: prev,
      };
    }
    case 'JUMP_STEP': {
      if (action.step === 0) {
        return { ...state, status: 'IDLE', step: 0 };
      }
      return {
        ...state,
        status: state.status === 'RUNNING' ? 'RUNNING' : 'PAUSED',
        step: action.step,
      };
    }
    case 'TICK_COMPLETE': {
      if (state.status !== 'RUNNING') return state;
      if (state.step >= 6) {
        return state.loopAuto
          ? { ...state, step: 1 }
          : { ...state, status: 'PAUSED', step: 6 };
      }
      return { ...state, step: (state.step + 1) as CycleStepId };
    }
    case 'RESET':
      return INITIAL_CYCLE_STATE;
    default:
      return state;
  }
}

export function getPhaseSpec(step: CycleStepId): CyclePhaseSpec {
  return CYCLE_PHASES[step];
}

/**
 * Returns the set of wire IDs energized during a given cycle step.
 */
export function getActiveWireIdsForStep(
  step: CycleStepId,
  wires: readonly CabinetWire[] = CABINET_SCHEMA.wires,
): Set<string> {
  if (step === 0) return new Set();
  const ids = new Set<string>();
  for (const w of wires) {
    if (w.activeSteps.includes(step)) {
      ids.add(w.id);
    }
  }
  return ids;
}

/**
 * Returns the set of wire IDs that are primary (newly triggered / featured) in the current step.
 */
export function getPrimaryWireIdsForStep(
  step: CycleStepId,
  wires: readonly CabinetWire[] = CABINET_SCHEMA.wires,
): Set<string> {
  if (step === 0) return new Set();
  const ids = new Set<string>();
  for (const w of wires) {
    if (w.step === step) {
      ids.add(w.id);
    }
  }
  return ids;
}

/**
 * Computes which wires match the active signal category filter.
 */
export function filterWiresByCategory(
  category: SignalCategory | 'ALL',
  wires: readonly CabinetWire[] = CABINET_SCHEMA.wires,
): Set<string> {
  const ids = new Set<string>();
  for (const w of wires) {
    if (category === 'ALL' || w.category === category) {
      ids.add(w.id);
    }
  }
  return ids;
}

/**
 * Traces the full signal path connected to a pin or wire (direct wires + upstream power if requested).
 */
export function traceSignalPath(
  target:
    | { kind: 'wire'; wireId: string }
    | { kind: 'pin'; componentId: string; pinId: string }
    | { kind: 'component'; componentId: string },
  wires: readonly CabinetWire[] = CABINET_SCHEMA.wires,
): Set<string> {
  const highlighted = new Set<string>();

  if (target.kind === 'wire') {
    const wire = wires.find((w) => w.id === target.wireId);
    if (!wire) return highlighted;
    highlighted.add(wire.id);
    // Also highlight any wire sharing the exact same signal endpoints (e.g., power bus chain)
    for (const w of wires) {
      if (
        (w.from[0] === wire.from[0] && w.from[1] === wire.from[1]) ||
        (w.to[0] === wire.to[0] && w.to[1] === wire.to[1])
      ) {
        highlighted.add(w.id);
      }
    }
    return highlighted;
  }

  if (target.kind === 'pin') {
    for (const w of wires) {
      if (
        (w.from[0] === target.componentId && w.from[1] === target.pinId) ||
        (w.to[0] === target.componentId && w.to[1] === target.pinId)
      ) {
        highlighted.add(w.id);
      }
    }
    return highlighted;
  }

  for (const w of wires) {
    if (w.from[0] === target.componentId || w.to[0] === target.componentId) {
      highlighted.add(w.id);
    }
  }
  return highlighted;
}
