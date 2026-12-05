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
    titleAr: '1. التغذية LRS-350-24 والسيرفو وتسخين نصفي القالب KM1/KM2 (نجمة ★ 380V)',
    subtitleAr: 'DPX³ 160 → Répartiteur → KM1 (القالب الثابت ★) و KM2 (القالب المتحرك ★) + CAN + K0±',
    hydraulicContext: 'تغذية +24V/14.6A + شدّ KM1 و KM2 (3×مقاومات نجمة 380V لكل نصف قالب) ومراقبة VFD-VJ',
    bakeliteProcessNote:
      'يغذي LRS-350-24 بطاقة MC600AM و EK112T بـ 24V DC؛ وتقود R1/R2 كونتاكتوري CJX2-3210 (KM1 لنصف القالب الثابت و KM2 لنصف القالب المتحرك، كل منهما 3 مقاومات موصولة نجمة Étoile 380V لتصلب الباكيليت)، بينما تسخن الأسطوانة والفوهة بالزيت الساخن من وحدة Chaudière مستقلة.',
    keySignals: ['KM1/KM2 ★', '380V Étoile', 'CAN', 'K0±'],
    durationSec: 3.4,
  },
  {
    step: 2,
    code: 'SAFETY_CLOSE',
    titleAr: '2. تحقق أبواب الأمان وإغلاق القالب (Y00 → YV3 · حماية Y16)',
    subtitleAr: 'أبواب LS1–LS4 (X00/X01/X15) + المسطرة AD1 + Y00 → EK112T → YV3 (Fermeture) + Y16',
    hydraulicContext: 'إغلاق سريع عبر صمام YV3 (Fermeture moule) ثم حماية ضغط منخفض (20 Bar · Y16)',
    bakeliteProcessNote:
      'تصل إشارات مفاتيح الأبواب LS1–LS4 مباشرة إلى X00/X01/X15؛ عند التطابق يفعّل MC600AM مخرج Y00 عبر EK112T لتنشيط الصمام الهيدروليكي BILLION YV3 (Fermeture moule) ثم Y16 لحماية القالب.',
    keySignals: ['X00/X01', 'AD1', 'Y00→YV3', 'Y16'],
    durationSec: 3.6,
  },
  {
    step: 3,
    code: 'HP_LOCK_NOZZLE',
    titleAr: '3. قفل الضغط العالي Y17→YV4 وتقدم وحدة الحقن Y01→YV8',
    subtitleAr: 'Y17 → YV4 (Verrouillage 140T) + Y01 → YV8 (Avance groupe injecteur) + ±P1/±F1',
    hydraulicContext: 'رفع الضغط التناسبي P1 حتى 160 Bar لاستقامة ركبة V عبر YV4 وتقدم الفوهة عبر YV8',
    bakeliteProcessNote:
      'بعد اجتياز نقطة المسطرة AD1 (2.0mm)، يفعّل Y17 صمام القفل العالي BILLION YV4 (Verrouillage moule) ويتقدم الحاقن عبر Y01→YV8 للالتصاق بفتحة القالب الساخن (175°C) تحت تحكم ±P1/±F1.',
    keySignals: ['Y17→YV4', 'Y01→YV8', '±P1/±F1'],
    durationSec: 3.4,
  },
  {
    step: 4,
    code: 'BAKELITE_INJECT',
    titleAr: '4. حقن الباكيليت (Y02 → YV5) في القالب الساخن (KM1/KM2 ★)',
    subtitleAr: 'أمر الحقن Y02 → EK112T → YV5 (Injection) + مسطرة البريمة AD2 + ±P1/±F1 + K0±',
    hydraulicContext: 'حقن الباكيليت السائل عبر صمام YV5 (مع YV5-1 للسرعة العالية) بمتابعة مسطرة AD2',
    bakeliteProcessNote:
      'تُحقن عجينة الباكيليت عبر صمام BILLION YV5 داخل القالب الساخن (مسخّن بمجموعتي مقاومات نجمة Étoile 380V عبر KM1 و KM2) حيث تتفاعل المادة وتتصلب حرارياً، مع إمكانية تنفيس الغازات عبر Y14→YV18 ثم YV10.',
    keySignals: ['Y02→YV5', 'AD2', 'KM1/KM2 ★'],
    durationSec: 3.8,
  },
  {
    step: 5,
    code: 'CHARGE_RPM',
    titleAr: '5. التعبئة ودوران البريمة (Y03 → YV11) والضغط العكسي ±P2 وحساس B5',
    subtitleAr: 'Y03 → EK112T → YV11 (Rotation vis) + الضغط العكسي ±P2 + نبضات B5 (X05)',
    hydraulicContext: 'تدوير البريمة عبر صمام YV11 تحت ضغط عكسي ±P2 داخل أسطوانة مسخّنة بالزيت (Chaudière)',
    bakeliteProcessNote:
      'يُشغّل Y03 صمام دوران البريمة BILLION YV11 (Rotation vis) لتجهيز الجرعة التالية داخل الفورّو المسخّن بأنابيب النحاس والزيت الساخن، بينما يستقبل X05 نبضات الحساس الحثي B5 لمنع انحشار البريمة.',
    keySignals: ['Y03→YV11', '±P2', 'X05 B5'],
    durationSec: 4.0,
  },
  {
    step: 6,
    code: 'CURING_OPEN',
    titleAr: '6. فك القفل Y14→YV18 وفتح القالب Y06→YV10 بعد التصلب الحراري',
    subtitleAr: 'Y14 → YV18 (Déverrouillage) ثم Y06-Y14 → YV10 (Ouverture moule) بمتابعة AD1',
    hydraulicContext: 'تراجع الأسطوانة الكبيرة أولاً عبر YV18 (Déverrouillage) ثم فتح ركبة V عبر YV10',
    bakeliteProcessNote:
      'بعد اكتمال التصلب الحراري (Curing) داخل القالب الساخن، يفعّل Y14 صمام فك القفل BILLION YV18 (Déverrouillage) متبوعاً بصمام الفتح YV10 (Y06-Y14) لفتح القالب وإخراج قطعة الباكيليت (YV14/YV15).',
    keySignals: ['Y14→YV18', 'Y06→YV10', 'AD1'],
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
