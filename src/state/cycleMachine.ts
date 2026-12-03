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
    hydraulicContext: 'المحرك 18.5 kW (MC/MY/MΔ) متوقف — الضغط 0 Bar',
    bakeliteProcessNote:
      'انقر على أي وحدة (MC600AM أو EK112T أو PW350) أو سلك، أو شغّل دورة الباكيليت أو اختر عطلاً ميدانياً للفحص.',
    keySignals: ['MC600AM', 'EK112T', 'PW350'],
    durationSec: 0,
  },
  {
    step: 1,
    code: 'POWER_UP',
    titleAr: '1. التغذية المستمرة وإقلاع المحرك والتسخين',
    subtitleAr: 'PW350 (+24V YE / 24VG GY) + EK112T (T0–T5 · R0–R3) + حرارة K0–K5',
    hydraulicContext: 'إقلاع المحرك 18.5 kW نجمة/مثلث (2.0s) مع مراقبة O.L. → X27',
    bakeliteProcessNote:
      'يغذي PW350 البطاقة الأم و EK112T؛ تبدأ مراقبة حرارة القالب وتبريد الأسطوانة (K0–K5) وقيادة كونتاكتورات HC0–HC5.',
    keySignals: ['+24V YE', 'K0–K5', 'T0–T5', 'X27'],
    durationSec: 3.4,
  },
  {
    step: 2,
    code: 'SAFETY_CLOSE',
    titleAr: '2. تحقق أبواب الأمان وإغلاق القالب (حماية Y16)',
    subtitleAr: 'أبواب X00/X01/X15 + المسطرة AD1 + Y00 + حماية الضغط المنخفض Y16',
    hydraulicContext: 'إغلاق سريع ثم حماية ضغط منخفض (20 Bar · 30% Flux · Y16)',
    bakeliteProcessNote:
      'يشترط MC600AM تطابق مفاتيح الأبواب LS1–LS4 (X00/X01/X15) لتفعيل Y00 ثم Y16 لحماية القالب قبل القفل العالي.',
    keySignals: ['X00/X01', 'X15', 'Y00', 'Y16'],
    durationSec: 3.6,
  },
  {
    step: 3,
    code: 'HP_LOCK_NOZZLE',
    titleAr: '3. قفل الضغط العالي وتقدم الفوهة (P1 / F1)',
    subtitleAr: 'Y17 قفل 160 Bar + Y01 تقدم الفوهة + تناسبي P1/F1 (0–800mA)',
    hydraulicContext: 'رفع الضغط التناسبي P1 حتى 160 Bar (زيت HM 46) لاستقامة الذراع',
    bakeliteProcessNote:
      'بعد اجتياز نقطة المسطرة AD1 (2.0mm)، يفعل Y17 القفل العالي وتتقدم الفوهة Y01 للالتصاق بفتحة القالب الساخن.',
    keySignals: ['Y17', 'Y01', 'P1/F1'],
    durationSec: 3.4,
  },
  {
    step: 4,
    code: 'BAKELITE_INJECT',
    titleAr: '4. حقن الباكيليت وتنفيس الغازات (Degassing)',
    subtitleAr: 'أمر الحقن Y02 + تناسبي P1/F1 + ضبط حرارة التصلب K0–K5',
    hydraulicContext: '5 مراحل حقن مضبوطة بالمسطرة AD3 + تنفيس غازات وضغط تثبيت',
    bakeliteProcessNote:
      'تُحقن عجينة الباكيليت في القالب المسخّن مع تنفيس الغازات؛ لا يعمل Y02 إذا كانت حرارة K0–K5 خارج النطاق.',
    keySignals: ['Y02', 'P1/F1', 'K0–K5'],
    durationSec: 3.8,
  },
  {
    step: 5,
    code: 'CHARGE_RPM',
    titleAr: '5. التعبئة والضغط العكسي P2 ونبضات X05',
    subtitleAr: 'Y03 دوران البريمة + الصمام التناسبي P2 (0–800mA) + نبضات X05',
    hydraulicContext: 'تطبيق الضغط العكسي (Contre-Pression P2) أثناء تجهيز الجرعة',
    bakeliteProcessNote:
      'يُشغّل Y03 محرك البريمة مع ضبط الضغط العكسي P2 لدمك الباكيليت بينما يقرأ X05 نبضات السرعة لمنع الانحشار.',
    keySignals: ['Y03', 'P2', 'X05'],
    durationSec: 4.0,
  },
  {
    step: 6,
    code: 'CURING_OPEN',
    titleAr: '6. انتهاء التصلب الحراري وفتح القالب (Y06)',
    subtitleAr: 'تفعيل Y06 لفتح القالب بـ 4 سرعات ومراقبة المسطرة AD1',
    hydraulicContext: 'تحرير القفل والفتح السلس بمتابعة P1/F1 وشوط AD1 (حتى 600mm)',
    bakeliteProcessNote:
      'بعد اكتمال التصلب الحراري (Curing)، يفعل Y06 فتح القالب لإخراج القطعة (مع إمكانية نقله إلى Y26 عند العطل).',
    keySignals: ['Y06', 'AD1', 'P1/F1'],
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
