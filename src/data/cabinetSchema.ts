export type Vec3Tuple = [number, number, number];

export type PinType =
  | 'DC_POS'
  | 'DC_GND'
  | 'IN_NPN'
  | 'OUT_24V'
  | 'ANALOG_IN'
  | 'THERMOCOUPLE'
  | 'PROP_DAC'
  | 'COMM_BUS'
  | 'HEATER_MOTOR'
  | 'COIL';

export type SignalCategory =
  | 'POWER'
  | 'INPUT_X'
  | 'OUTPUT_Y'
  | 'ANALOG_TEMP'
  | 'PROP_POWER';

export type CircuitDomain = 'CONTROL_WEAK' | 'POWER_RELAY' | 'STRONG_ELECTRIC';

export type PinWiringScope = 'CABINET_PACK' | 'MACHINE_FIELD';

export type RoutingCorridor =
  | 'DIRECT_LEFT_CHANNEL'
  | 'UPPER_POWER_TRUNK'
  | 'UPPER_RULER_TRUNK'
  | 'MID_CONTROL_TRUNK'
  | 'RIGHT_ACTUATOR_TRUNK'
  | 'LOWER_ACTUATOR_TRUNK'
  | 'CENTER_DROP_TRUNK'
  | 'BOTTOM_TEMP_TRUNK'
  | 'STRONG_PROP_BRIDGE'
  | 'STRONG_POWER_BRIDGE'
  | 'OVERLOAD_RETURN_TRUNK'
  | 'CAN_SERVO_BRIDGE'
  | 'AC_SUPPLY_TRUNK'
  | 'LRS_TO_UPPER_TRUNK'
  | 'LRS_TO_LEFT_BARRIER'
  | 'LRS_TO_EK_TRUNK'
  | 'LRS_TO_CONTACTOR_DIRECT'
  | 'EK_TO_CONTACTOR_TRUNK'
  | 'MACHINE_TO_LEFT_X'
  | 'MACHINE_TO_UPPER_RULER'
  | 'MACHINE_TO_BOTTOM_TC'
  | 'EK_TO_MACHINE_YV'
  | 'MACHINE_TO_VFD_PRS'
  | 'MC_MOTOR_TO_VFD_MI1'
  | 'DPX_TO_REPARTITEUR'
  | 'REP_TO_VFD_380V'
  | 'REP_TO_KM_380V'
  | 'KM1_TO_KM2_JUMPER'
  | 'REP_TO_LRS_220V'
  | 'KM_TO_MOLD_STAR'
  | 'MC_BOTTOM_TO_EK_X'
  | 'MC_Y_TO_MACHINE_YV'
  | 'EK_R3_TO_LUBE_220V';

export interface CabinetPin {
  id: string;
  label: string;
  code: string;
  arabicFunction: string;
  type: PinType;
  direction:
    | 'SUPPLY'
    | 'INPUT'
    | 'OUTPUT'
    | 'ANALOG'
    | 'COIL_IN'
    | 'DAC_OUT'
    | 'COMM'
    | 'AC_DRIVE';
  wiringScope: PinWiringScope;
  voltage: string;
  offset: Vec3Tuple;
  side: 'left' | 'right' | 'bottom' | 'top';
  maintenanceNote: string;
  hazardNote?: string;
}

export interface CabinetComponent {
  id: string;
  name: string;
  arabicTitle: string;
  zone: string;
  circuitDomain: CircuitDomain;
  spec: string;
  notes: string;
  safetyWarning: string;
  roleInBakelite: string;
  dimensionsMm: string;
  position: Vec3Tuple;
  size: Vec3Tuple;
  color: string;
  accent: string;
  hardwareKind:
    | 'PSU'
    | 'PLC'
    | 'EK112T'
    | 'CONTACTORS'
    | 'MACHINE_FIELD'
    | 'STRONG_POWER'
    | 'BREAKER_DPX'
    | 'REPARTITEUR'
    | 'MOLD_STAR_HEATERS';
  pins: CabinetPin[];
}

export interface CabinetWire {
  id: string;
  code: string;
  label: string;
  from: [string, string];
  to: [string, string];
  color: string;
  category: SignalCategory;
  voltage: string;
  step: number;
  activeSteps: number[];
  laneOffset: number;
  zLayer: number;
  corridor: RoutingCorridor;
  info: string;
  diagnosticCheck: string;
}

export interface ReferenceAsset {
  id: string;
  titleAr: string;
  captionAr: string;
  path: string;
  kind: 'image' | 'pdf';
}

export interface FaultScenario {
  id: string;
  code: string;
  titleAr: string;
  manualAlarmEn: string;
  affectedWires: string[];
  affectedComponentId: string;
  symptomAr: string;
  meterReadingAr: string;
  remedyStepsAr: string[];
  standbyRemapHint?: string;
}

export interface TrunkChannels {
  trunkY: {
    upperPower: number;
    upperRuler: number;
    midControl: number;
    lowerActuator: number;
    bottomBus: number;
  };
  trunkX: {
    leftFieldBus: number;
    midSplitChannel: number;
    rightOutputChannel: number;
    emcBridgeChannel: number;
  };
}

export interface MachineDomainSpec {
  model: string;
  materialProcess: string;
  hydraulicMotorPower: string;
  supplyVoltage: string;
  maxSystemPressure: string;
  hydraulicOil: string;
  controllerUpgrade: string;
  relayInterface: string;
  hmiLink: string;
  earthingRequirement: string;
  proportionalSpecs: string;
  bakeliteNotes: string[];
}

export interface CabinetSchema {
  project: {
    title: string;
    machine: string;
    controller: string;
  };
  machineSpec: MachineDomainSpec;
  channels: TrunkChannels;
  components: CabinetComponent[];
  wires: CabinetWire[];
  faultScenarios: FaultScenario[];
  referenceAssets: ReferenceAsset[];
}


type PinDir = CabinetPin['direction'];
type PinSide = CabinetPin['side'];
type IoStripRow = readonly [
  code: string,
  en: string,
  ar: string,
  scope: PinWiringScope,
  note: string,
  hazard?: string,
];

function pin(
  id: string,
  code: string,
  label: string,
  arabicFunction: string,
  type: PinType,
  direction: PinDir,
  wiringScope: PinWiringScope,
  voltage: string,
  offset: Vec3Tuple,
  side: PinSide,
  maintenanceNote: string,
  hazardNote?: string,
): CabinetPin {
  return {
    id,
    label,
    code,
    arabicFunction,
    type,
    direction,
    wiringScope,
    voltage,
    offset,
    side,
    maintenanceNote,
    ...(hazardNote !== undefined ? { hazardNote } : {}),
  };
}

function pushIoStrip(
  pins: CabinetPin[],
  specs: readonly IoStripRow[],
  xOffset: number,
  side: PinSide,
  type: PinType,
  direction: PinDir,
  voltage: string,
): void {
  specs.forEach(([code, en, ar, scope, note, hazard], i) => {
    const groupIdx = Math.floor(i / 8);
    const inGroupIdx = i % 8;
    const groupBaseY = -1.42 + groupIdx * 0.69;
    const y = Number((groupBaseY + inGroupIdx * 0.072).toFixed(3));
    pins.push(
      pin(
        `mc_${code.toLowerCase()}`,
        code,
        `${code} (${en})`,
        ar,
        type,
        direction,
        scope,
        voltage,
        [xOffset, y, 0.28],
        side,
        note,
        hazard,
      ),
    );
  });
}

function wire(
  id: string,
  code: string,
  label: string,
  from: [string, string],
  to: [string, string],
  color: string,
  category: SignalCategory,
  voltage: string,
  step: number,
  activeSteps: number[],
  laneOffset: number,
  zLayer: number,
  corridor: RoutingCorridor,
  info: string,
  diagnosticCheck: string,
): CabinetWire {
  return {
    id,
    code,
    label,
    from,
    to,
    color,
    category,
    voltage,
    step,
    activeSteps,
    laneOffset,
    zLayer,
    corridor,
    info,
    diagnosticCheck,
  };
}

function fault(
  id: string,
  code: string,
  titleAr: string,
  manualAlarmEn: string,
  affectedWires: string[],
  affectedComponentId: string,
  symptomAr: string,
  meterReadingAr: string,
  remedyStepsAr: string[],
  standbyRemapHint?: string,
): FaultScenario {
  return {
    id,
    code,
    titleAr,
    manualAlarmEn,
    affectedWires,
    affectedComponentId,
    symptomAr,
    meterReadingAr,
    remedyStepsAr,
    ...(standbyRemapHint !== undefined ? { standbyRemapHint } : {}),
  };
}

function refAsset(
  id: string,
  titleAr: string,
  captionAr: string,
  path: string,
  kind: 'image' | 'pdf' = 'image',
): ReferenceAsset {
  return { id, titleAr, captionAr, path, kind };
}

/**
 * Generates the complete, physically accurate PORCHESON MC600AM pinout (Appendix 7,
 * Input/Output Inspection pages 82-85, and authentic hardware front-panel photos).
 * Every terminal (all 32 X inputs, 27 Y outputs, P1/F1/P2 DAC, AD1-AD8, 10V P/F,
 * CAN/RS485, POWER YE/GY, K0-K5, T0-T5/OIL/Δ-Y-M) is modeled with exact panel coordinates.
 */
function buildMc600amPins(): CabinetPin[] {
  const pins: CabinetPin[] = [
    pin("mc_ref", "REF+", "01 REF+ (+5V/+24V)", "مرجع تغذية المساطر الخطية", "DC_POS", "SUPPLY", "CABINET_PACK", "+5V / +24V Ref", [-1.56,1.82,0.28], "top", "تغذية مرجعية للمساطر الخطية (Potentiometer / Double-Channel V1-V2 Appendix 10).", "تجنب قصر REF+ مع ADG وإلا تنهار قراءات جميع المساطر AD1–AD6."),
    pin("mc_ad1", "AD1", "02 动模 / AD1 (Mold Ruler)", "مسطرة القالب المتحرك (动模) — مباشرة من الآلة", "ANALOG_IN", "ANALOG", "CABINET_PACK", "0–10V (0–600mm)", [-1.452,1.82,0.28], "top", "مسطرة القالب المتحرك موصولة مباشرة بآلة BILLION بدقة 0.015mm لتحديد نقاط الإغلاق والحماية Y16 والفتح Y06."),
    pin("mc_ad2", "AD2", "03 螺杆 / AD2 (Screw Ruler)", "مسطرة البريمة (螺杆) — مباشرة من الآلة", "ANALOG_IN", "ANALOG", "CABINET_PACK", "0–10V (Injection Stroke)", [-1.344,1.82,0.28], "top", "مسطرة شوط البريمة (螺杆) الموصولة مباشرة لضبط مراحل الحقن الخمس ونقطة التثبيت والجرعة (كما في الصورة الميدانية)."),
    pin("mc_ad3", "AD3", "04 托模 / AD3 (Ejector Ruler)", "مسطرة القاذف (托模) — مباشرة من الآلة", "ANALOG_IN", "ANALOG", "MACHINE_FIELD", "0–10V (Ejector Stroke)", [-1.236,1.82,0.28], "top", "مسطرة شوط القاذف (托模 / Thimble Position) للتحكم في موضع إخراج قطعة الباكيليت."),
    pin("mc_ad4", "AD4", "05 座台 / AD4 (Nozzle/Carriage Ruler)", "مسطرة عربة الفوهة (座台)", "ANALOG_IN", "ANALOG", "MACHINE_FIELD", "0–10V (Carriage)", [-1.1280000000000001,1.82,0.28], "top", "مسطرة موضع عربة الفوهة (座台) لمراقبة التقدم والتراجع الميكانيكي لوحدة الحقن."),
    pin("mc_ad5", "AD5", "06 AD5 (Aux Ruler 5)", "مدخل مسطرة تماثلية إضافية AD5", "ANALOG_IN", "ANALOG", "MACHINE_FIELD", "0–10V Analog", [-1.02,1.82,0.28], "top", "قناة مسطرة احتياطية أو تعويض تفاضلي V2 وفق إعدادات المساطر."),
    pin("mc_ad6", "AD6", "07 AD6 (Ejector Ruler V2)", "مسطرة القاذف — قناة V2", "ANALOG_IN", "ANALOG", "MACHINE_FIELD", "0–10V / V2", [-0.912,1.82,0.28], "top", "القناة الثانية لمسطرة القاذف أو مدخل مسطرة السحب المغناطيسي."),
    pin("mc_adg", "ADG", "08 ADG (Analog GND)", "أرضي المساطر التماثلية", "DC_GND", "SUPPLY", "CABINET_PACK", "0V Analog Ref", [-0.804,1.82,0.28], "top", "مرجع الصفر المعزول لقنوات AD1–AD8؛ يُربط بأرضي المساطر فقط."),
    pin("mc_ad7", "AD7", "09 AD7 (Nozzle / Press 1)", "حساس ضغط الزيت / مسطرة الفوهة", "ANALOG_IN", "ANALOG", "MACHINE_FIELD", "0–10V / 4–20mA", [-0.6960000000000001,1.82,0.28], "top", "مدخل حساس ضغط النظام الهيدروليكي (Servo Pressure Feedback) أو مسطرة الفوهة (ص 69)."),
    pin("mc_ad8", "AD8", "10 AD8 (Pressure Sensor 2)", "حساس الضغط الخلفي / الاحتياطي", "ANALOG_IN", "ANALOG", "MACHINE_FIELD", "0–10V", [-0.5880000000000001,1.82,0.28], "top", "قناة قراءة الضغط الثانية أو تغذية راجعة لضغط الحقن."),
    pin("mc_p24", "+24V", "11 +24V (Sensor Aux)", "تغذية +24V لحساسات الضغط", "DC_POS", "SUPPLY", "MACHINE_FIELD", "+24V DC", [-0.48,1.82,0.28], "top", "مخرج تغذية حساسات الضغط التماثلية والمساطر المغناطيسية (Appendix 11)."),
    pin("mc_dac_p", "10V P", "12 10V P (Servo Press DAC)", "خرج 0–10V لضغط السيرفو", "PROP_DAC", "DAC_OUT", "MACHINE_FIELD", "0–10V DC", [-0.3720000000000001,1.82,0.28], "top", "إشارة أمر الضغط التماثلي نحو محرك السيرفو درايفر (في وضع 0~10V ص 75)."),
    pin("mc_dac_f", "10V F", "13 10V F (Servo Flow DAC)", "خرج 0–10V لتدفق السيرفو", "PROP_DAC", "DAC_OUT", "MACHINE_FIELD", "0–10V DC", [-0.264,1.82,0.28], "top", "إشارة أمر السرعة/التدفق نحو السيرفو درايفر (0–10V)."),
    pin("mc_dac_g", "10VG", "14 10VG (DAC Common)", "مرجع الصفر لقناتي 10V P/F", "DC_GND", "SUPPLY", "MACHINE_FIELD", "0V Analog", [-0.15600000000000014,1.82,0.28], "top", "خط الصفر المرجعي المرافق لمخرجي 10V P و 10V F."),
    pin("mc_cgnd", "CGND", "CAN CGND (Shield / GND)", "أرضي ودرع ناقل السيرفو CAN (CGND)", "COMM_BUS", "COMM", "MACHINE_FIELD", "0V CAN Ref", [0.198,1.82,0.28], "top", "تأريض درع كابل الاتصال المجدول CANopen من جهة واحدة لتفادي الحلقات الأرضية."),
    pin("mc_cal", "CAL", "CAN Low (CAL)", "خط الاتصال التفاضلي المنخفض CAN-L", "COMM_BUS", "COMM", "CABINET_PACK", "CAN-L Differential", [0.315,1.82,0.28], "top", "الخط السالب التفاضلي لناقل CANopen المتصل بوحدة DELTA VFD-VJ (مقاومة إنهاء 120Ω).", "افصل كابل CAN تماماً عن كابلات 380V AC لمنع أخطاء الاتصال على السيرفو."),
    pin("mc_cah", "CAH", "CAN High (CAH)", "خط الاتصال التفاضلي المرتفع CAN-H", "COMM_BUS", "COMM", "CABINET_PACK", "CAN-H Differential", [0.432,1.82,0.28], "top", "الخط الموجب التفاضلي لناقل CANopen نحو DELTA VFD-VJ لإرسال أوامر الضغط والتدفق الرقمي."),
    pin("mc_rs485_b", "B-", "RS485 B- (Data -)", "خط البيانات السالب RS485 (B-)", "COMM_BUS", "COMM", "MACHINE_FIELD", "RS485 ±5V", [0.568,1.82,0.28], "top", "طرف البيانات السالب لاتصال RS485 مع الملحقات الصناعية أو شبكة المراقبة."),
    pin("mc_rs485_a", "A+", "RS485 A+ (Data +)", "خط البيانات الموجب RS485 (A+)", "COMM_BUS", "COMM", "MACHINE_FIELD", "RS485 ±5V", [0.685,1.82,0.28], "top", "طرف البيانات الموجب لاتصال RS485 التسلسلي."),
    pin("mc_dgnd", "DGND", "RS485 DGND (Digital GND)", "المرجع الرقمي لناقل RS485 (DGND)", "COMM_BUS", "COMM", "MACHINE_FIELD", "0V Digital Ref", [0.802,1.82,0.28], "top", "مرجع الصفر الرقمي المرافق لخطي A+ و B- في منفذ RS485."),
    pin("mc_24v", "+24V", "+24V POWER #1 (Yellow)", "تغذية المعالج الرئيسية +24V — طرف 1 (أصفر)", "DC_POS", "SUPPLY", "CABINET_PACK", "+24V DC", [0.98,1.82,0.28], "top", "السلك الأصفر القادم من طرف +V في مزود MEAN WELL LRS-350-24 (24.0V ± 0.4V DC).", "عكس القطبية أو تجاوز 28V يتلف منظمات الطاقة الداخلية لـ MC600AM."),
    pin("mc_24v_2", "+24V", "+24V POWER #2 (Yellow Parallel)", "تغذية المعالج +24V — طرف 2 (توازي أصفر)", "DC_POS", "SUPPLY", "CABINET_PACK", "+24V DC", [1.14,1.82,0.28], "top", "المربط الثاني المزدوج لـ +24V في مقبس POWER لتقليل هبوط الجهد وتوزيع التيار.", "موصول داخلياً على التوازي مع +24V #1 — احذر القصر مع 24VG."),
    pin("mc_24vg", "24VG", "24VG POWER #1 (Gray)", "مرجع السالب الرئيسي 24VG — طرف 1 (رمادي)", "DC_GND", "SUPPLY", "CABINET_PACK", "0V DC", [1.3,1.82,0.28], "top", "السلك الرمادي القادم من طرف -V في مزود MEAN WELL LRS-350-24؛ مقاومته <0.5Ω."),
    pin("mc_24vg_2", "24VG", "24VG POWER #2 (Gray Parallel)", "مرجع السالب 24VG — طرف 2 (توازي رمادي)", "DC_GND", "SUPPLY", "CABINET_PACK", "0V DC", [1.46,1.82,0.28], "top", "المربط الثاني المزدوج للسالب 24VG في مقبس POWER لتأمين مرجع صفري صلب."),
  ];

  // All 32 digital inputs (X00–X37)
  const xSpecs: readonly IoStripRow[] = [
    ["X00", "Front Door 1 (LS1)", "باب الأمان الأمامي 1", "CABINET_PACK", "مفتاح LS1؛ عدم تطابقه مع X01 يطلق Fault of Safe Door بعد 2s (قابل للنقل إلى X25 ص 77).", "خطر سحق! يُمنع نهائياً عمل قصر (Jumper) على مفاتيح باب الأمان."],
    ["X01", "Front Door 2 (LS3)", "باب الأمان الأمامي 2", "CABINET_PACK", "مفتاح التحقق المزدوج LS3 للباب الأمامي في Safety Door Mode 1 (ص 9).", "إلغاء القناة المزدوجة يبطل كشف تعطل المفتاح الأول LS1."],
    ["X02", "Injector Protective Cover", "غطاء حماية وحدة الحقن", "MACHINE_FIELD", "يمنع الحقن والتعبئة عند فتح غطاء الفوهة عند تفعيله في Special Fn 2 (ص 71).", "خطر تناثر باكيليت ساخن وحروق في حال فتح غطاء الفوهة أثناء الحقن."],
    ["X03", "Mold Close Stop", "نهاية إغلاق القالب", "MACHINE_FIELD", "مفتاح نهاية الإغلاق الميكانيكي (تأكيد قفل الركبة بالكامل)."],
    ["X04", "Electric Eye Enter", "مدخل العين الكهربائية", "MACHINE_FIELD", "يكشف سقوط القطعة في وضع Senr-Auto؛ عدم وصوله يطلق Failure of Sensor Inspection (ص 21)."],
    ["X05", "Feed Rotation Speed (RPM)", "حساس سرعة دوران البريمة", "CABINET_PACK", "نبضات الحساس الحثي أمام ترس البريمة (1.5–2.5mm) لحساب R/M وكشف توقف الدوران."],
    ["X06", "Before Nozzle Stop", "نهاية تقدم الفوهة", "MACHINE_FIELD", "يحوّل تقدم الفوهة إلى السرعة البطيئة لحماية فوهة القالب عند تعطيل مسطرة الفوهة (ص 30)."],
    ["X07", "After Nozzle Stop", "نهاية تراجع الفوهة", "MACHINE_FIELD", "مفتاح إيقاف تراجع وحدة الحقن للخلف في وضع الشوط (Travel Mode ص 30)."],
    ["X10", "Lubricating Oil Low", "انخفاض مستوى زيت التشحيم", "MACHINE_FIELD", "حساس عوامة خزان التشحيم المركزي؛ يمنع تآكل مفاصل الركبة.", "التشغيل دون تشحيم يؤدي لتلف سريع في أعمدة الركبة (Tie-Bars & Toggle)."],
    ["X11", "Lubricating Press Low", "انخفاض ضغط التشحيم", "MACHINE_FIELD", "حساس ضغط خط التشحيم أثناء نبضة OIL؛ غيابه يطلق إنذار Lubrication Failure (ص 36)."],
    ["X12", "Safe Valve Detection", "فحص صمام الأمان الهيدروليكي", "MACHINE_FIELD", "مراقبة صمام الأمان الهيدروليكي للباب (أو نهاية فتح القالب عند تعطيل المسطرة ص 21).", "عطل صمام الأمان يسمح ببقاء الضغط الهيدروليكي على أسطوانة الغلق عند فتح الباب."],
    ["X13", "Ejection Before Stop", "نهاية تقدم القاذف", "MACHINE_FIELD", "مفتاح نهاية شوط تقدم القاذف (عند العمل بنمط Stroke بدل المسطرة AD5)."],
    ["X14", "Ejection Return Stop", "نهاية تراجع القاذف", "MACHINE_FIELD", "شرط أمان إلزامي قبل إغلاق القالب (ص 15) لمنع اصطدام القالب بدبابيس القاذف.", "تجاهل X14 يسبب كسر دبابيس القاذف وتلف القالب عند الغلق!"],
    ["X15", "Back Door 1 (LS2)", "باب الأمان الخلفي 1", "CABINET_PACK", "مفتاح الباب الخلفي LS2؛ فتحه يطلق Rear Safe Door Unclosed ويوقف المحرك في Mode 1.", "خطر ميكانيكي جسيم خلف القالب؛ يجب أن يوقف المحرك فوراً."],
    ["X16", "Back Door 2 (LS4)", "باب الأمان الخلفي 2", "MACHINE_FIELD", "القناة الثانية للباب الخلفي LS4 في نظام التحقق المزدوج (ص 9 و ص 72)."],
    ["X17", "Safe Door Relay", "تلامس ريليه الأمان الخارجي", "MACHINE_FIELD", "مراقبة تلامس ريليه الأمان الصلب (External Safety Relay Feedback)."],
    ["X20", "Fine Adjust Teeth Count", "حساس عدّ أسنان ضبط القالب", "MACHINE_FIELD", "نبضات ترس ضبط سمك القالب الأوتوماتيكي (Auto Mold Adjust ص 31)."],
    ["X21", "Front Mold Adjust Stop", "نهاية ضبط القالب للأمام (ترقيق)", "MACHINE_FIELD", "حد نهاية شوط ترقيق القالب (Mold Thin Limit)."],
    ["X22", "Back Mold Adjust Stop", "نهاية ضبط القالب للخلف (تسميك)", "MACHINE_FIELD", "حد نهاية شوط تسميك القالب (Mold Thick Limit)."],
    ["X23", "Robot Mold Close Permit", "سماح الذراع الميكانيكي بالغلق", "MACHINE_FIELD", "إشارة الأمان من الروبوت (Euromap) للسماح ببدء إغلاق القالب (ص 15)."],
    ["X24", "Robot Ejector Permit", "سماح الذراع الميكانيكي بالقذف", "MACHINE_FIELD", "إشارة من الروبوت تسمح بخروج القاذف بعد الإمساك بالقطعة."],
    ["X25", "Mold Area / Standby X00", "حماية منطقة القالب / بديل X00", "MACHINE_FIELD", "إشارة منطقة القالب؛ وتُستخدم كنقطة بديلة لـ X00 عند تفعيل Standby Function (ص 77)."],
    ["X26", "Auto Door Open Stop", "نهاية فتح باب الأمان الأوتوماتيكي", "MACHINE_FIELD", "حد نهاية فتح الباب الأوتوماتيكي (Special Fn 4 ص 73)."],
    ["X27", "Motor Thermal Fault (O.L.)", "عطل المحرك الهيدروليكي O.L.", "CABINET_PACK", "مدخل تلامس الريليه الحراري لمحرك المضخة 18.5kW؛ يطلق Motor Is Malfunction (ص 21).", "لا تُعد التشغيل قبل فحص تيار الأطوار R/S/T 380V وسبب الحمل الزائد."],
    ["X30", "Core A Advance / Count", "دخول القلب A / عداد اللولبة", "MACHINE_FIELD", "نهاية شوط دخول القلب A أو نبضات عدّ اللولبة (ص 33)."],
    ["X31", "Core A Return Limit", "تراجع القلب A", "MACHINE_FIELD", "نهاية شوط تراجع القلب A (شرط قبل القذف عند تفعيل Core A)."],
    ["X32", "Core B Advance / Oil Lack", "دخول القلب B / نقص زيت", "MACHINE_FIELD", "نهاية دخول القلب B أو إنذار نقص الزيت المؤخر (Lack of Oil Delay Alarm ص 72)."],
    ["X33", "Core B Return Limit", "تراجع القلب B", "MACHINE_FIELD", "نهاية شوط تراجع القلب B."],
    ["X34", "Core C Advance / Count", "دخول القلب C / عداد", "MACHINE_FIELD", "نهاية شوط دخول القلب الجانبي C أو عدّ نبضات اللولبة وفق الملحق 6 (ص 86)."],
    ["X35", "Core C Return", "تراجع القلب C", "MACHINE_FIELD", "نهاية شوط تراجع القلب الجانبي C وفق الملحق 6 (ص 86)."],
    ["X36", "Core D Advance / Count", "دخول القلب D / عداد", "MACHINE_FIELD", "نهاية شوط دخول القلب الجانبي D أو عدّ نبضات اللولبة وفق الملحق 6 (ص 86)."],
    ["X37", "Core D Return", "تراجع القلب D", "MACHINE_FIELD", "نهاية شوط تراجع القلب الجانبي D وفق الملحق 6 (ص 86)."],
  ];
  pushIoStrip(pins, xSpecs, -1.78, 'left', 'IN_NPN', 'INPUT', '0V Active (XCOM)');

  // Left barrier commons (+24V + 3 XCOM)
  pins.push(
    pin("mc_left_24v", "+24V", "+24V Input Barrier Feed", "تغذية +24V لحساسات ومفاتيح الشريط الأيسر", "DC_POS", "SUPPLY", "CABINET_PACK", "+24V DC", [-1.78,1.245,0.28], "left", "برغي تغذية +24V أعلى شريط المداخل لتغذية الحساسات الحثية (مثل B5 X05) ومفاتيح الحدود.", "تجنب تلامس +24V مع XCOM وإلا تفعل حماية القصر في MEAN WELL LRS-350-24."),
    pin("mc_xcom_3", "XCOM", "XCOM Bank 3 (X20–X27)", "المشترك السالب XCOM للمجموعة X20–X27", "DC_GND", "SUPPLY", "MACHINE_FIELD", "0V DC (XCOM)", [-1.78,0.555,0.28], "left", "برغي السالب المشترك لمجموعة مداخل X20–X27 (بما فيها إنذار المحرك X27)."),
    pin("mc_xcom_2", "XCOM", "XCOM Bank 2 (X10–X17)", "المشترك السالب XCOM للمجموعة X10–X17", "DC_GND", "SUPPLY", "MACHINE_FIELD", "0V DC (XCOM)", [-1.78,-0.135,0.28], "left", "برغي السالب المشترك لمفاتيح الباب الخلفي X15/X16 وقاذف القالب X13/X14."),
    pin("mc_xcom_1", "XCOM", "XCOM Bank 1 (X00–X07)", "المشترك السالب XCOM للمجموعة X00–X07", "DC_GND", "SUPPLY", "CABINET_PACK", "0V DC (XCOM)", [-1.78,-0.825,0.28], "left", "برغي السالب المشترك الرئيسي لمفاتيح الأمان الأمامية X00/X01 وحساس البريمة X05؛ متصل بـ -V من LRS-350-24."),
  );

  // All 27 digital outputs (Y00–Y32)
  const ySpecs: readonly IoStripRow[] = [
    ["Y00", "Mold Close (YV3)", "صمام إغلاق القالب — BILLION YV3 (Fermeture moule)", "CABINET_PACK", "مرجع الورشة: Y00 ↔ BILLION YV3 (Fermeture moule). يغذي ملف الصمام YV3 عبر وحدة العزل EK112T (X00).", "تأكد من سلامة X00/X01 وتراجع الطاردة X14 قبل تفعيل Y00 (YV3)."],
    ["Y01", "Nozzle Advance (YV8)", "تقدم وحدة الحقن — BILLION YV8 (Avance groupe injecteur)", "CABINET_PACK", "مرجع الورشة: Y01 ↔ BILLION YV8 (Avance groupe injecteur). يقدّم عربة الحقن والفوهة نحو القالب الساخن عبر EK112T (X01)."],
    ["Y02", "Inject (YV5 / YV5-1)", "صمام حقن الباكيليت — BILLION YV5 / YV5-1 (Injection)", "CABINET_PACK", "مرجع الورشة: Y02 ↔ BILLION YV5 (Injection) بالتوازي مع YV5-1 (Injection grande vitesse) عبر EK112T (X02).", "تُمنع الحركة إذا لم تصل حرارة نصفي القالب (KM1/KM2 ★) للمجال المضبوط."],
    ["Y03", "Rotation Vis (YV11)", "دوران البريمة والتعبئة — BILLION YV11 (Rotation vis)", "CABINET_PACK", "مرجع الورشة: Y03 ↔ BILLION YV11 (Rotation vis). يدير المحرك الهيدروليكي للبريمة مع الضغط العكسي ±P2 ومراقبة B5 (X05)."],
    ["Y04", "Retour Vis / Suck Back (YV27)", "سحب البريمة للخلف — BILLION YV27 (Retour injection VIS)", "MACHINE_FIELD", "مرجع الورشة: Y04 ↔ BILLION YV27 (Retour injection VIS) لتفريغ الضغط ومنع سيلان عجينة الباكيليت من الفوهة."],
    ["Y05", "Nozzle Return (YV9)", "تراجع وحدة الحقن — BILLION YV9 (Recul groupe injecteur)", "MACHINE_FIELD", "مرجع الورشة: Y05 ↔ BILLION YV9 (Recul groupe injecteur) لسحب عربة الحقن للخلف بعد التعبئة."],
    ["Y06", "Mold Open (YV10)", "فتح القالب — BILLION YV10 (Ouverture moule · Y06-Y14)", "CABINET_PACK", "مرجع الورشة: Y06-Y14 ↔ BILLION YV10 (Ouverture moule) لفتح القالب بأربع سرعات بعد فك القفل YV18؛ قابل للنقل الطارئ إلى Y26."],
    ["Y07", "Ejector Out (YV14)", "خروج الطاردة الهيدروليكية — BILLION YV14 (Sortie éjection)", "MACHINE_FIELD", "مرجع الورشة: Y07 ↔ BILLION YV14 (Sortie éjection hydraulique) لإخراج قطعة الباكيليت المتصلبة."],
    ["Y10", "Ejector In (YV15)", "تراجع الطاردة الهيدروليكية — BILLION YV15 (Rentrée éjection)", "MACHINE_FIELD", "مرجع الورشة: Y10 ↔ BILLION YV15 (Rentrée éjection hydraulique) لإرجاع الطاردة حتى تفعيل X14."],
    ["Y11", "Mold Thin (Adjust Fwd)", "ضبط القالب للأمام (ترقيق)", "MACHINE_FIELD", "تدوير محرك ضبط ارتفاع القالب لتقليل السماكة (ص 31)."],
    ["Y12", "Differential Mold Lock", "صمام الإغلاق التفاضلي السريع", "MACHINE_FIELD", "يعمل أثناء شوط الغلق السريع عند تفعيل Differential Mold Close (ص 24)."],
    ["Y13", "Mold Thick (Adjust Back)", "ضبط القالب للخلف (تسميك)", "MACHINE_FIELD", "تدوير محرك ضبط القالب لزيادة السماكة."],
    ["Y14", "Déverrouillage (YV18)", "فك القفل (تراجع الأسطوانة الكبيرة) — BILLION YV18 (Déverrouillage)", "CABINET_PACK", "مرجع الورشة: Y14 ↔ BILLION YV18 (Déverrouillage). يفعّل تراجع الأسطوانة الكبيرة (Vérin Principal) أولاً لفك قفل 140 طن قبل انثناء الركبة في التنفيس أو الفتح (Y06-Y14 → YV10)."],
    ["Y15", "Fault Alarm Bell", "جرس ومنبه الأعطال", "MACHINE_FIELD", "يُفعّل منبه الإنذار الخارجي خلال زمن Fault Alarm Time (ص 36)."],
    ["Y16", "Low-Press Protect (YP1)", "حماية القالب بالضغط المنخفض (YP1 · 20 Bar)", "CABINET_PACK", "حماية القالب بضغط منخفض عبر صمام ضغوط الغلق YP1 (20 Bar) قبل القفل العالي YV4."],
    ["Y17", "Verrouillage 140T (YV4)", "قفل القالب بالضغط العالي — BILLION YV4 (Verrouillage moule)", "CABINET_PACK", "مرجع الورشة: Y17 ↔ BILLION YV4 (Verrouillage moule) مع مراقبة مانوستات القفل BP03 لتطبيق قوة 140 طن.", "توليد قوة قفل كاملة (140 طن) عبر YV4 — يشترط خلو القالب تماماً."],
    ["Y20", "Mold Open Finished (Robot)", "إشارة اكتمال الفتح للروبوت", "MACHINE_FIELD", "مخرج جاف/24V يُعلم الذراع الميكانيكي بأن القالب مفتوح بالكامل (ص 25)."],
    ["Y21", "Ejector Finished (Robot)", "إشارة اكتمال القذف للروبوت", "MACHINE_FIELD", "يُعلم الروبوت بانتهاء شوط القذف."],
    ["Y22", "Fully Auto Status (Robot)", "إشارة الوضع الأوتوماتيكي للروبوت", "MACHINE_FIELD", "يُفعّل عند تشغيل الآلة في الوضع الأوتوماتيكي الكامل."],
    ["Y23", "Nitrogen Recharge", "شحن مركم النيتروجين", "MACHINE_FIELD", "شحن المركم الهيدروليكي بالنيتروجين عند تفعيل Nitrogen Function (الملحق 6 ص 86)."],
    ["Y24", "Nitrogen Release", "تفريغ مركم النيتروجين", "MACHINE_FIELD", "تفريغ ضغط مركم النيتروجين بأمان وفق الملحق 6 (ص 86)."],
    ["Y25", "Blow Male", "نفخ هواء القالب المتحرك (ذكر)", "MACHINE_FIELD", "صمام نفخ الهواء لفصل القطعة عن القالب الذكر وفق الملحق 6 (ص 86)."],
    ["Y26", "Blow Female / Standby Y06", "نفخ هواء القالب الثابت (أنثى)", "MACHINE_FIELD", "صمام نفخ الهواء للقالب الأنثى؛ ويُستخدم أيضاً بديلاً طارئاً لـ Y06 من صفحة Standby (ص 77 و ص 86)."],
    ["Y27", "Core A In", "صمام دخول القلب A", "MACHINE_FIELD", "تحريك القلب الجانبي A للداخل قبل الإغلاق أو الحقن (الملحق 6 ص 86)."],
    ["Y30", "Core A Out", "صمام خروج القلب A", "MACHINE_FIELD", "تحريك القلب الجانبي A للخارج بعد فتح القالب (الملحق 6 ص 86)."],
    ["Y31", "Core B In", "صمام دخول القلب B", "MACHINE_FIELD", "تحريك القلب الجانبي B للداخل (الملحق 6 ص 86)."],
    ["Y32", "Core B Out", "صمام خروج القلب B", "MACHINE_FIELD", "تحريك القلب الجانبي B للخارج (الملحق 6 ص 86)."],
  ];
  pushIoStrip(pins, ySpecs, 1.78, 'right', 'OUT_24V', 'OUTPUT', '24V DC (YCOM)');

  // Right barrier commons (3 YCOM), proportional pairs (±P2/±F1/±P1), K0–K5 (±), and bottom-right 12-pin header
  pins.push(
    pin("mc_ycom_3", "YCOM", "YCOM Bank 3 (Y20–Y32)", "المشترك الموجب +24V YCOM للمجموعة Y20–Y32", "DC_POS", "SUPPLY", "MACHINE_FIELD", "+24V DC Common", [1.78,0.555,0.28], "right", "الطرف المشترك YCOM لمخارج القلوب الجانبية ونفخ الهواء والمركم Y20–Y32."),
    pin("mc_ycom_2", "YCOM", "YCOM Bank 2 (Y10–Y17)", "المشترك الموجب +24V YCOM للمجموعة Y10–Y17", "DC_POS", "SUPPLY", "MACHINE_FIELD", "+24V DC Common", [1.78,-0.135,0.28], "right", "الطرف المشترك YCOM لمخارج حماية القالب Y16 والقفل العالي Y17 وضبط سماكة القالب."),
    pin("mc_ycom_1", "YCOM", "YCOM Bank 1 (Y00–Y07)", "المشترك الموجب +24V YCOM للمجموعة Y00–Y07", "DC_POS", "SUPPLY", "MACHINE_FIELD", "+24V DC Common", [1.78,-0.825,0.28], "right", "الطرف المشترك YCOM لمخارج الدورة الرئيسية Y00–Y07 (إغلاق/حقن/تعبئة/فتح)."),
    pin("mc_p2_pos", "+P2", "+P2 (Back Pressure +)", "القطب الموجب لتناسبي الضغط العكسي (+P2)", "PROP_DAC", "DAC_OUT", "CABINET_PACK", "0–800mA + (10–20Ω)", [1.78,0.9,0.28], "right", "معايرة خطية 0–160 Bar في Back Pressure Pre-Adjustment (ص 68 · 12Ω قياسياً)."),
    pin("mc_p2_neg", "-P2", "-P2 (Back Pressure Return -)", "القطب السالب الراجع لتناسبي الضغط العكسي (-P2)", "PROP_DAC", "DAC_OUT", "CABINET_PACK", "0–800mA Return (-)", [1.78,0.972,0.28], "right", "خط العودة السالب لملف الضغط العكسي P2 نحو المرجع ACM / السالب المشترك."),
    pin("mc_f1_pos", "+F1", "+F1 (Speed / Flow +)", "القطب الموجب لتناسبي التدفق والسرعة (+F1)", "PROP_DAC", "DAC_OUT", "CABINET_PACK", "0–800mA + (40Ω)", [1.78,1.08,0.28], "right", "معايرة خطية 0–99% في Flux Pre-Adjustment (ص 67 · مقاومة الملف 40Ω)."),
    pin("mc_f1_neg", "-F1", "-F1 (Speed / Flow Return -)", "القطب السالب الراجع لتناسبي التدفق والسرعة (-F1)", "PROP_DAC", "DAC_OUT", "CABINET_PACK", "0–800mA Return (-)", [1.78,1.152,0.28], "right", "خط العودة السالب لقناة التدفق F1 لإغلاق دائرة التيار التناسبي."),
    pin("mc_p1_pos", "+P1", "+P1 (System Pressure +)", "القطب الموجب لتناسبي الضغط الرئيسي (+P1)", "PROP_DAC", "DAC_OUT", "CABINET_PACK", "0–800mA + (10–20Ω)", [1.78,1.26,0.28], "right", "معايرة خطية 0–160 Bar في Pressure Pre-Adjustment (ص 66 · 10–20Ω).", "قصر ملف P1 يرفع ضغط النظام للحد الأقصى 160 Bar فجأة — افحص مقاومة الملف قبل التشغيل."),
    pin("mc_p1_neg", "-P1", "-P1 (System Pressure Return -)", "القطب السالب الراجع لتناسبي الضغط الرئيسي (-P1)", "PROP_DAC", "DAC_OUT", "CABINET_PACK", "0–800mA Return (-)", [1.78,1.332,0.28], "right", "خط العودة السالب لقناة الضغط P1 نحو المرجع التماثلي ACM في VFD-VJ."),
    pin("mc_k0_pos", "K0+", "K0+ (Nozzle TC Positive)", "ثيرموكبل الفوهة (Nozzle) — القطب الموجب (+)", "THERMOCOUPLE", "ANALOG", "CABINET_PACK", "+0–45 mV (K-Type +)", [-1.225,-1.82,0.28], "bottom", "القطب الموجب (+) للمزدوجة الحرارية نوع K (أحمر/كروميل)؛ أرّض الدرع الخارجي (<4Ω ص 7).", "انقطاع الثيرموكبل يعرض 999.9°C ويمنع الحقن؛ عكس القطبية يسبب تسخيناً مفرطاً خطيراً!"),
    pin("mc_k0_neg", "K0-", "K0- (Nozzle TC Negative)", "ثيرموكبل الفوهة (Nozzle) — القطب السالب (-)", "THERMOCOUPLE", "ANALOG", "CABINET_PACK", "0 mV Ref (K-Type -)", [-1.135,-1.82,0.28], "bottom", "القطب السالب (-) للمزدوجة الحرارية نوع K (أزرق/ألوميل)؛ يجب إحكام ربطه لمنع قراءة خاطئة.", "عكس القطب السالب مع الموجب يعطي قراءة حرارة متناقصة ويدفع السخانات للعمل المستمر!"),
    pin("mc_k1_pos", "K1+", "K1+ (Zone 1 TC Positive)", "ثيرموكبل المنطقة 1 — القطب الموجب (+)", "THERMOCOUPLE", "ANALOG", "MACHINE_FIELD", "+0–45 mV (K-Type +)", [-1.005,-1.82,0.28], "bottom", "القطب الموجب (+) للمزدوجة الحرارية نوع K (أحمر/كروميل)؛ أرّض الدرع الخارجي (<4Ω ص 7).", "انقطاع الثيرموكبل يعرض 999.9°C ويمنع الحقن؛ عكس القطبية يسبب تسخيناً مفرطاً خطيراً!"),
    pin("mc_k1_neg", "K1-", "K1- (Zone 1 TC Negative)", "ثيرموكبل المنطقة 1 — القطب السالب (-)", "THERMOCOUPLE", "ANALOG", "MACHINE_FIELD", "0 mV Ref (K-Type -)", [-0.915,-1.82,0.28], "bottom", "القطب السالب (-) للمزدوجة الحرارية نوع K (أزرق/ألوميل)؛ يجب إحكام ربطه لمنع قراءة خاطئة.", "عكس القطب السالب مع الموجب يعطي قراءة حرارة متناقصة ويدفع السخانات للعمل المستمر!"),
    pin("mc_k2_pos", "K2+", "K2+ (Zone 2 TC Positive)", "ثيرموكبل المنطقة 2 — القطب الموجب (+)", "THERMOCOUPLE", "ANALOG", "MACHINE_FIELD", "+0–45 mV (K-Type +)", [-0.785,-1.82,0.28], "bottom", "القطب الموجب (+) للمزدوجة الحرارية نوع K (أحمر/كروميل)؛ أرّض الدرع الخارجي (<4Ω ص 7).", "انقطاع الثيرموكبل يعرض 999.9°C ويمنع الحقن؛ عكس القطبية يسبب تسخيناً مفرطاً خطيراً!"),
    pin("mc_k2_neg", "K2-", "K2- (Zone 2 TC Negative)", "ثيرموكبل المنطقة 2 — القطب السالب (-)", "THERMOCOUPLE", "ANALOG", "MACHINE_FIELD", "0 mV Ref (K-Type -)", [-0.695,-1.82,0.28], "bottom", "القطب السالب (-) للمزدوجة الحرارية نوع K (أزرق/ألوميل)؛ يجب إحكام ربطه لمنع قراءة خاطئة.", "عكس القطب السالب مع الموجب يعطي قراءة حرارة متناقصة ويدفع السخانات للعمل المستمر!"),
    pin("mc_k3_pos", "K3+", "K3+ (Zone 3 TC Positive)", "ثيرموكبل المنطقة 3 — القطب الموجب (+)", "THERMOCOUPLE", "ANALOG", "MACHINE_FIELD", "+0–45 mV (K-Type +)", [-0.565,-1.82,0.28], "bottom", "القطب الموجب (+) للمزدوجة الحرارية نوع K (أحمر/كروميل)؛ أرّض الدرع الخارجي (<4Ω ص 7).", "انقطاع الثيرموكبل يعرض 999.9°C ويمنع الحقن؛ عكس القطبية يسبب تسخيناً مفرطاً خطيراً!"),
    pin("mc_k3_neg", "K3-", "K3- (Zone 3 TC Negative)", "ثيرموكبل المنطقة 3 — القطب السالب (-)", "THERMOCOUPLE", "ANALOG", "MACHINE_FIELD", "0 mV Ref (K-Type -)", [-0.475,-1.82,0.28], "bottom", "القطب السالب (-) للمزدوجة الحرارية نوع K (أزرق/ألوميل)؛ يجب إحكام ربطه لمنع قراءة خاطئة.", "عكس القطب السالب مع الموجب يعطي قراءة حرارة متناقصة ويدفع السخانات للعمل المستمر!"),
    pin("mc_k4_pos", "K4+", "K4+ (Zone 4 TC Positive)", "ثيرموكبل المنطقة 4 — القطب الموجب (+)", "THERMOCOUPLE", "ANALOG", "MACHINE_FIELD", "+0–45 mV (K-Type +)", [-0.345,-1.82,0.28], "bottom", "القطب الموجب (+) للمزدوجة الحرارية نوع K (أحمر/كروميل)؛ أرّض الدرع الخارجي (<4Ω ص 7).", "انقطاع الثيرموكبل يعرض 999.9°C ويمنع الحقن؛ عكس القطبية يسبب تسخيناً مفرطاً خطيراً!"),
    pin("mc_k4_neg", "K4-", "K4- (Zone 4 TC Negative)", "ثيرموكبل المنطقة 4 — القطب السالب (-)", "THERMOCOUPLE", "ANALOG", "MACHINE_FIELD", "0 mV Ref (K-Type -)", [-0.255,-1.82,0.28], "bottom", "القطب السالب (-) للمزدوجة الحرارية نوع K (أزرق/ألوميل)؛ يجب إحكام ربطه لمنع قراءة خاطئة.", "عكس القطب السالب مع الموجب يعطي قراءة حرارة متناقصة ويدفع السخانات للعمل المستمر!"),
    pin("mc_k5_pos", "K5+", "K5+ (Zone 5 / Oil TC Positive)", "ثيرموكبل المنطقة 5 / حرارة الزيت — القطب الموجب (+)", "THERMOCOUPLE", "ANALOG", "MACHINE_FIELD", "+0–45 mV (K-Type +)", [-0.125,-1.82,0.28], "bottom", "القطب الموجب (+) للمزدوجة الحرارية نوع K (أحمر/كروميل)؛ أرّض الدرع الخارجي (<4Ω ص 7).", "انقطاع الثيرموكبل يعرض 999.9°C ويمنع الحقن؛ عكس القطبية يسبب تسخيناً مفرطاً خطيراً!"),
    pin("mc_k5_neg", "K5-", "K5- (Zone 5 / Oil TC Negative)", "ثيرموكبل المنطقة 5 / حرارة الزيت — القطب السالب (-)", "THERMOCOUPLE", "ANALOG", "MACHINE_FIELD", "0 mV Ref (K-Type -)", [-0.035,-1.82,0.28], "bottom", "القطب السالب (-) للمزدوجة الحرارية نوع K (أزرق/ألوميل)؛ يجب إحكام ربطه لمنع قراءة خاطئة.", "عكس القطب السالب مع الموجب يعطي قراءة حرارة متناقصة ويدفع السخانات للعمل المستمر!"),
    pin("mc_br_24v", "+24V", "BR +24V (Heater/Motor Com)", "تغذية +24V مشتركة لمخارج السخانات والمحرك", "DC_POS", "SUPPLY", "MACHINE_FIELD", "+24V DC", [0.522,-1.82,0.28], "bottom", "نقطة +24V المشتركة لتغذية عوازل السخانات T0–T5 ومخارج المحرك."),
    pin("mc_t0", "T0", "T0 (Mold/Zone 0 Heater Call → EK112T X00)", "مخرج تسخين المنطقة 0 / القالب الثابت (T0 → EK112T X00)", "HEATER_MOTOR", "OUTPUT", "CABINET_PACK", "24V Opto → EK112T", [0.607,-1.82,0.28], "bottom", "موصول في الورشة بمدخل X00 في EK112T؛ يقود مخرج 24V NPN (T00) ويستدعي ريليه 220V AC (R1) لكونتاكتور KM1.", "لا توصل 220V AC مباشرة على T0؛ يجب المرور دائماً عبر عزل EK112T."),
    pin("mc_t1", "T1", "T1 (Heater Zone 1 → EK112T X01)", "مخرج سخان المنطقة 1 (T1 → EK112T X01)", "HEATER_MOTOR", "OUTPUT", "CABINET_PACK", "24V Opto → EK112T", [0.693,-1.82,0.28], "bottom", "موصول في الورشة بمدخل X01 في EK112T لقيادة مخرج العزل T01 (24V NPN)."),
    pin("mc_t2", "T2", "T2 (Heater Zone 2 → EK112T X02)", "مخرج سخان المنطقة 2 (T2 → EK112T X02)", "HEATER_MOTOR", "OUTPUT", "CABINET_PACK", "24V Opto → EK112T", [0.778,-1.82,0.28], "bottom", "موصول في الورشة بمدخل X02 في EK112T لقيادة مخرج العزل T02 (24V NPN)."),
    pin("mc_t3", "T3", "T3 (Mold Heater Bank 2 Call → EK112T X03)", "مخرج تسخين القالب المتحرك (T3 → EK112T X03)", "HEATER_MOTOR", "OUTPUT", "CABINET_PACK", "24V Opto → EK112T", [0.863,-1.82,0.28], "bottom", "موصول في الورشة بمدخل X03 في EK112T لتفعيل مخرج R2 (220V AC) وقيادة كونتاكتور مقاومات نصف القالب المتحرك KM2.", "تلف سخان القالب يسبب عدم تصلب الباكيليت؛ افحص استجابة KM2 عبر EK112T R2."),
    pin("mc_t4", "T4", "T4 (Heater Zone 4 → EK112T X04)", "مخرج سخان المنطقة 4 (T4 → EK112T X04)", "HEATER_MOTOR", "OUTPUT", "CABINET_PACK", "24V Opto → EK112T", [0.948,-1.82,0.28], "bottom", "موصول في الورشة بمدخل X04 في EK112T لقيادة مخرج العزل T04 (24V NPN)."),
    pin("mc_t5", "T5", "T5 (Heater Zone 5 → EK112T X05)", "مخرج سخان المنطقة 5 (T5 → EK112T X05)", "HEATER_MOTOR", "OUTPUT", "CABINET_PACK", "24V Opto → EK112T", [1.032,-1.82,0.28], "bottom", "موصول في الورشة بمدخل X05 في EK112T لقيادة مخرج العزل T05 (24V NPN)."),
    pin("mc_nc", "NC", "NC (Spare / Alarm Aux → EK112T X10)", "الطرف الاحتياطي / قناة الإنذار (NC → EK112T X10)", "HEATER_MOTOR", "OUTPUT", "CABINET_PACK", "24V Opto → EK112T", [1.118,-1.82,0.28], "bottom", "موصول في الورشة بمدخل X10 في EK112T (ذو المؤشر الأحمر ضمن مجموعة قيادة الريليهات X07–X10)."),
    pin("mc_oil", "OIL", "OIL (Central Lube Pump → EK112T X07 → R3 220V AC)", "مخرج مضخة التشحيم المركزي OIL (→ EK112T X07 → R3 220V AC)", "HEATER_MOTOR", "OUTPUT", "CABINET_PACK", "24V Opto → EK112T", [1.203,-1.82,0.28], "bottom", "موصول في الورشة بمدخل X07 في EK112T ليُغلق ريليه الجهد العالي R3 (220V AC) الذي يغذي مضخة التشحيم المركزي (Pompe de Graissage 3L 220V AC)."),
    pin("mc_delta", "Δ", "Δ (Delta Relay Channel → EK112T X08)", "أمر المثلث / قناة الريليه Δ (→ EK112T X08)", "HEATER_MOTOR", "OUTPUT", "CABINET_PACK", "24V Opto → EK112T", [1.288,-1.82,0.28], "bottom", "موصول في الورشة بمدخل X08 في EK112T ضمن مجموعة القنوات X07–X10 القائدة لمخارج الريليهات 220V AC (R0–R3).", "يشترط تعشيق كهربائي وميكانيكي بين Y و Δ عند استخدام إقلاع نجمة/مثلث."),
    pin("mc_star", "Y", "Y (Star Relay Channel → EK112T X09)", "أمر النجمة / قناة الريليه Y (→ EK112T X09)", "HEATER_MOTOR", "OUTPUT", "CABINET_PACK", "24V Opto → EK112T", [1.373,-1.82,0.28], "bottom", "موصول في الورشة بمدخل X09 في EK112T ضمن مجموعة القنوات X07–X10 القائدة لمخارج 220V AC (R0–R3)."),
    pin("mc_motor_m", "M", "M (Main Motor Run → EK112T X06 → VFD-VJ Interface)", "أمر تشغيل المحرك الرئيسي M (عبر EK112T X06 وليس مباشرة إلى VFD-VJ)", "HEATER_MOTOR", "OUTPUT", "CABINET_PACK", "24V Opto → EK112T", [1.458,-1.82,0.28], "bottom", "في التركيب الفعلي للورشة لا تتصل MC600AM مباشرة بـ DELTA VFD-VJ؛ يذهب أمر M إلى X06 في EK112T ومنها عبر مخرج العزل T06/R0 إلى VFD-VJ (مع عودة إشارة العطل RA/RC إلى X27)."),
  );

  return pins;
}

/**
 * Generates all 28 physical terminals of the real EK112T isolation module.
 */
function buildEk112tPins(): CabinetPin[] {
  return [
    pin("ek_ac_l", "L", "相线/L (220V AC Live / Phase)", "مدخل الطور الحي 220V AC (相线/L) لمخارج الريليهات R0–R3", "HEATER_MOTOR", "AC_DRIVE", "CABINET_PACK", "220V AC HV", [-1.5,0.81,0.26], "top", "مدخل الطور الحي 220V AC (Phase / Live) المغذي لتلامسات الريليهات الداخلية R0 و R1 و R2 و R3؛ معزول غلفانياً بالكامل عن دائرة 24V DC (+24V و 24VG و +TCOM و +YCOM).", "高压危险 HIGH VOLTAGE (220V AC) — افصل القاطع الرئيسي وتأكد من غياب الجهد قبل الفحص."),
    pin("ek_r3", "R3", "R3 (220V AC → Pompe de Graissage · ← OIL/X07)", "مخرج ريليه 220V AC R3 → مضخة التشحيم المركزي (بأمر OIL/X07)", "HEATER_MOTOR", "AC_DRIVE", "CABINET_PACK", "220V AC HV", [-1.305,0.81,0.26], "top", "مخرج تلامس 220V AC المعزول الذي تغلقه قناة X07 (القادمة من MC600AM OIL) لتغذية مضخة التشحيم المركزي الأوتوماتيكية 3L (Pompe de Graissage 220V AC).", "يحمل 220V AC عند تفعيل نبضة التشحيم — يمنع ربطه مع خطوط 24V DC."),
    pin("ek_r2", "R2", "R2 (220V AC → Contactor KM2 Mold Mobile ★)", "مخرج 220V AC R2 لقيادة كونتاكتور نصف القالب المتحرك KM2", "HEATER_MOTOR", "AC_DRIVE", "CABINET_PACK", "220V AC HV", [-1.11,0.81,0.26], "top", "مخرج تلامس معزول 220V AC يشغّل ملف A1 لكونتاكتور مقاومات نصف القالب المتحرك KM2 (نجمة 380V ★) استجابةً لأمر T3 عبر X03.", "خطر صعق كهربائي 220V AC — قس الجهد بين R2 و N بمقياس CAT III."),
    pin("ek_r1", "R1", "R1 (220V AC → Contactor KM1 Mold Fixe ★)", "مخرج 220V AC R1 لقيادة كونتاكتور نصف القالب الثابت KM1", "HEATER_MOTOR", "AC_DRIVE", "CABINET_PACK", "220V AC HV", [-0.915,0.81,0.26], "top", "مخرج تلامس معزول 220V AC يشغّل ملف A1 لكونتاكتور مقاومات نصف القالب الثابت KM1 (نجمة 380V ★) استجابةً لأمر T0 عبر X00.", "خطر صعق كهربائي 220V AC — افصل القاطع قبل فحص أطراف الكونتاكتور."),
    pin("ek_ac_out", "R0", "R0 (220V AC → VFD-VJ Interlock / Main Drive)", "مخرج ريليه القدرة 220V AC R0 (تمكين وترابط DELTA VFD-VJ)", "HEATER_MOTOR", "AC_DRIVE", "CABINET_PACK", "220V AC HV", [-0.72,0.81,0.26], "top", "مخرج تلامس 220V AC المعزول المتجه إلى دائرة واجهة وتمكين مغير السيرفو DELTA VFD-VJ (بديلاً عن الربط المباشر مع MC600AM).", "高压危险 HIGH VOLTAGE (220V AC) — التلامس المباشر مميت؛ التزم بالعزل LOTO."),
    pin("ek_ac_n", "N", "零线/N (220V AC Neutral)", "مدخل الحيادي 220V AC (零线/N) — معزول عن 24VG", "HEATER_MOTOR", "AC_DRIVE", "CABINET_PACK", "220V AC HV", [-0.525,0.81,0.26], "top", "خط الحيادي 220V AC (Neutral) الذي يغلق دائرة التغذية المتناوبة مع الطور L للريليهات الداخلية R0–R3؛ معزول تماماً عن دائرة 24V DC.", "لا تخلط الحيادي N مع السالب 24VG مطلقاً!"),
    pin("ek_t06", "T06", "T06 (24V NPN Out ← X06/M → VFD-VJ MI1/RUN)", "مخرج 24V NPN المعزول T06 (من X06 ← M → إلى VFD-VJ MI1/RUN)", "HEATER_MOTOR", "OUTPUT", "CABINET_PACK", "24V NPN Out", [-0.18,0.81,0.26], "top", "المخرج المعزول للقناة X06 (أمر تشغيل المحرك M من MC600AM)؛ يمرّر أمر التمكين الآمن إلى مدخل MI1/RUN في DELTA VFD-VJ دون ربط مباشر مع MC600AM."),
    pin("ek_t05", "T05", "T05 (24V NPN Out ← X05 / T5)", "مخرج 24V NPN المعزول T05 (من X05 ← T5)", "HEATER_MOTOR", "OUTPUT", "MACHINE_FIELD", "24V NPN Out", [0.015,0.81,0.26], "top", "مخرج 24V NPN المعزول المقابل لمدخل X05 القادم من T5 في MC600AM (لقيادة مرحّل صلب SSR أو كونتاكتور 24V)."),
    pin("ek_t04", "T04", "T04 (24V NPN Out ← X04 / T4)", "مخرج 24V NPN المعزول T04 (من X04 ← T4)", "HEATER_MOTOR", "OUTPUT", "MACHINE_FIELD", "24V NPN Out", [0.21,0.81,0.26], "top", "مخرج 24V NPN المعزول المقابل لمدخل X04 القادم من T4 في MC600AM."),
    pin("ek_t03", "T03", "T03 (24V NPN Out ← X03 / T3 Mold Heat 2)", "مخرج 24V NPN المعزول T03 (من X03 ← T3 تسخين القالب المتحرك)", "HEATER_MOTOR", "OUTPUT", "MACHINE_FIELD", "24V NPN Out", [0.405,0.81,0.26], "top", "مخرج 24V NPN المعزول المقابل لقناة X03 (أمر T3 من MC600AM)؛ يعمل بالتوازي مع مخرج الريليه R2 نحو KM2."),
    pin("ek_t02", "T02", "T02 (24V NPN Out ← X02 / T2)", "مخرج 24V NPN المعزول T02 (من X02 ← T2)", "HEATER_MOTOR", "OUTPUT", "MACHINE_FIELD", "24V NPN Out", [0.6,0.81,0.26], "top", "مخرج 24V NPN المعزول المقابل لمدخل X02 القادم من T2 في MC600AM."),
    pin("ek_t01", "T01", "T01 (24V NPN Out ← X01 / T1)", "مخرج 24V NPN المعزول T01 (من X01 ← T1)", "HEATER_MOTOR", "OUTPUT", "MACHINE_FIELD", "24V NPN Out", [0.795,0.81,0.26], "top", "مخرج 24V NPN المعزول المقابل لمدخل X01 القادم من T1 في MC600AM."),
    pin("ek_tbus", "T00", "T00 (24V NPN Out ← X00 / T0 Mold Heat 1)", "مخرج 24V NPN المعزول T00 (من X00 ← T0 تسخين القالب الثابت)", "HEATER_MOTOR", "OUTPUT", "MACHINE_FIELD", "24V NPN Out", [0.99,0.81,0.26], "top", "مخرج 24V NPN المعزول المقابل لقناة X00 (أمر T0 من MC600AM)؛ يعمل بالتوازي مع مخرج الريليه R1 نحو KM1."),
    pin("ek_tcom", "+TCOM", "+TCOM (24V DC Common for T00–T06)", "المرجع الموجب المشترك +TCOM لمخارج 24V NPN (T00–T06)", "DC_POS", "SUPPLY", "MACHINE_FIELD", "+24V DC Common", [1.185,0.81,0.26], "top", "نقطة التغذية المشتركة +24V DC لمجموعة مخارج الترانزستور T00–T06 (معزولة تماماً عن 220V AC L/N)."),
    pin("ek_24v", "+24V", "INPUT POWER +24V", "تغذية وحدة العزل +24V DC", "DC_POS", "SUPPLY", "CABINET_PACK", "+24V DC", [1.38,0.81,0.26], "top", "التغذية الرئيسية القادمة من +V في مزود MEAN WELL LRS-350-24؛ تؤكد سلامتها إضاءة مؤشر POW الأحمر.", "تأكد من عدم تجاوز 26V DC لتجنب تلف ملفات الريليهات الداخلية."),
    pin("ek_24vg", "24VG", "INPUT POWER 24VG", "مرجع السالب 24VG لوحدة EK112T", "DC_GND", "SUPPLY", "CABINET_PACK", "0V DC", [1.575,0.81,0.26], "top", "خط الصفر المرجعي لتغذية بطاقة EK112T القادم من -V في مزود MEAN WELL LRS-350-24 (معزول عن N 220V AC)."),
    pin("ek_x10", "X10", "X10 ← MC600AM NC (HV Relay Group R0–R3)", "مدخل العزل X10 ← MC600AM NC (مؤشر أحمر · مجموعة ريليهات R0–R3)", "COIL", "COIL_IN", "CABINET_PACK", "24V DC Relay", [-1.42,-0.81,0.26], "bottom", "القناة ذات المؤشر الأحمر المميز؛ تستقبل الطرف NC أسفل يمين MC600AM ضمن مجموعة X07–X10 القائدة لمخارج 220V AC (R0–R3).", "مؤشر أحمر مميز — راجع حالة الريليه المقابل قبل إعادة التشغيل."),
    pin("ek_x09", "X09", "X09 ← MC600AM Y (Star · HV Relay Group R0–R3)", "مدخل العزل X09 ← MC600AM Y (مجموعة ريليهات 220V AC R0–R3)", "COIL", "COIL_IN", "CABINET_PACK", "24V DC Relay", [-1.205,-0.81,0.26], "bottom", "تستقبل مخرج Y أسفل يمين MC600AM ضمن القنوات X07–X10 القائدة لمخارج الريليهات 220V AC (R0–R3)."),
    pin("ek_x08", "X08", "X08 ← MC600AM Δ (Delta · HV Relay Group R0–R3)", "مدخل العزل X08 ← MC600AM Δ (مجموعة ريليهات 220V AC R0–R3)", "COIL", "COIL_IN", "CABINET_PACK", "24V DC Relay", [-0.99,-0.81,0.26], "bottom", "تستقبل مخرج Δ أسفل يمين MC600AM ضمن القنوات X07–X10 القائدة لمخارج الريليهات 220V AC (R0–R3)."),
    pin("ek_x07", "X07", "X07 ← MC600AM OIL (→ R3 220V Pompe de Graissage)", "مدخل العزل X07 ← MC600AM OIL (يقود ريليه R3 220V لمضخة التشحيم)", "COIL", "COIL_IN", "CABINET_PACK", "24V DC Relay", [-0.775,-0.81,0.26], "bottom", "الربط الفعلي بالورشة: تستقبل إشارة التشحيم OIL من أسفل يمين MC600AM وتغلق ريليه الجهد العالي R3 (220V AC) لتشغيل مضخة التشحيم المركزي 3L (Pompe de Graissage)."),
    pin("ek_y06", "X06", "X06 ← MC600AM M (Main Motor → T06/R0 → VFD-VJ)", "مدخل العزل X06 ← MC600AM M (تمكين المحرك إلى VFD-VJ عبر T06/R0)", "COIL", "COIL_IN", "CABINET_PACK", "24V DC Relay", [-0.56,-0.81,0.26], "bottom", "الربط الفعلي بالورشة: تستقبل أمر تشغيل المحرك M من MC600AM وتقود مخرج T06 (24V NPN) و R0 لتمكين مغير السيرفو DELTA VFD-VJ دون ربط مباشر."),
    pin("ek_y17", "X05", "X05 ← MC600AM T5 (Heater Zone 5 → T05 24V NPN)", "مدخل العزل X05 ← MC600AM T5 (يقود مخرج T05 24V NPN)", "COIL", "COIL_IN", "CABINET_PACK", "24V DC Relay", [-0.345,-0.81,0.26], "bottom", "تستقبل إشارة التسخين T5 من أسفل يمين MC600AM وتقود مخرج العزل 24V NPN رقم T05."),
    pin("ek_y16", "X04", "X04 ← MC600AM T4 (Heater Zone 4 → T04 24V NPN)", "مدخل العزل X04 ← MC600AM T4 (يقود مخرج T04 24V NPN)", "COIL", "COIL_IN", "CABINET_PACK", "24V DC Relay", [-0.13,-0.81,0.26], "bottom", "تستقبل إشارة التسخين T4 من أسفل يمين MC600AM وتقود مخرج العزل 24V NPN رقم T04."),
    pin("ek_y03", "X03", "X03 ← MC600AM T3 (Mold Mobile Heat → T03 & R2 → KM2)", "مدخل العزل X03 ← MC600AM T3 (يقود T03 وريليه R2 → KM2 القالب المتحرك)", "COIL", "COIL_IN", "CABINET_PACK", "24V DC Relay", [0.085,-0.81,0.26], "bottom", "تستقبل أمر تسخين القالب المتحرك T3 من أسفل يمين MC600AM وتفعّل مخرج 24V NPN T03 مع ريليه 220V AC R2 لشدّ الكونتاكتور KM2."),
    pin("ek_y02", "X02", "X02 ← MC600AM T2 (Heater Zone 2 → T02 24V NPN)", "مدخل العزل X02 ← MC600AM T2 (يقود مخرج T02 24V NPN)", "COIL", "COIL_IN", "CABINET_PACK", "24V DC Relay", [0.3,-0.81,0.26], "bottom", "تستقبل إشارة التسخين T2 من أسفل يمين MC600AM وتقود مخرج العزل 24V NPN رقم T02."),
    pin("ek_y01", "X01", "X01 ← MC600AM T1 (Heater Zone 1 → T01 24V NPN)", "مدخل العزل X01 ← MC600AM T1 (يقود مخرج T01 24V NPN)", "COIL", "COIL_IN", "CABINET_PACK", "24V DC Relay", [0.515,-0.81,0.26], "bottom", "تستقبل إشارة التسخين T1 من أسفل يمين MC600AM وتقود مخرج العزل 24V NPN رقم T01."),
    pin("ek_y00", "X00", "X00 ← MC600AM T0 (Mold Fixe Heat → T00 & R1 → KM1)", "مدخل العزل X00 ← MC600AM T0 (يقود T00 وريليه R1 → KM1 القالب الثابت)", "COIL", "COIL_IN", "CABINET_PACK", "24V DC Relay", [0.73,-0.81,0.26], "bottom", "تستقبل أمر تسخين القالب الثابت T0 من أسفل يمين MC600AM وتفعّل مخرج 24V NPN T00 مع ريليه 220V AC R1 لشدّ الكونتاكتور KM1."),
    pin("ek_ycom", "+YCOM", "+YCOM (24V Common for X00–X10)", "المشترك الموجب +YCOM لمداخل X00–X10 (معزول عن 220V AC)", "DC_POS", "SUPPLY", "MACHINE_FIELD", "+24V Common", [0.945,-0.81,0.26], "bottom", "النقطة المشتركة +24V DC لمداخل العزل الضوئي X00–X10 (معزولة غلفانياً عن دائرة L/N 220V AC)."),
  ];
}

/**
 * Generates all 16 physical control & 380V power terminals of the DELTA VFD-VJ Hybrid Servo Controller.
 */
function buildDeltaVfdPins(): CabinetPin[] {
  return [
    pin("pv_p1", "AUI1/P1", "AUI1 / P1 (0–10V / 800mA Press)", "مدخل أمر الضغط التناسبي AUI1 / P1 (على المربط الأخضر الداخلي)", "PROP_DAC", "COIL_IN", "CABINET_PACK", "0–10V / 0–800mA", [-0.48,-0.64,0.3], "bottom", "يقع في الصف العلوي للمربط الأخضر داخل غطاء VFD-VJ (لوحة 2945487804). تحقّق عند القياس بالملتيميتر من مطابقة المرجع الفعلي على البوردة (AUI1/P1 أو CANopen) حسب نمط إخراج MC600AM.", "معايرة خاطئة أو إشارة ثابتة 10V ترفع الضغط الهيدروليكي فوراً إلى 160 Bar."),
    pin("pv_f1", "AUI2/F1", "AUI2 / F1 (0–10V / 800mA Flow)", "مدخل أمر السرعة والتدفق AUI2 / F1 (على المربط الأخضر الداخلي)", "PROP_DAC", "COIL_IN", "CABINET_PACK", "0–10V / 0–800mA", [-0.24,-0.64,0.3], "bottom", "مدخل السرعة/التدفق F1 على المربط الأخضر الداخلي؛ المطبوع الفعلي على اللوحة (AUI2/ACI) هو المرجع النهائي عند القياس بالملتيميتر."),
    pin("pv_p2", "AUI/P2", "AUI / P2 Back-Press (Contre-Pression)", "قناة الضغط العكسي للباكيليت AUI / P2", "PROP_DAC", "COIL_IN", "CABINET_PACK", "0–800mA (12Ω)", [0,-0.64,0.3], "bottom", "ضبط الضغط العكسي أثناء التعبئة Y03 لدمك مادة الباكيليت ومنع الفراغات الهوائية."),
    pin("pv_acm", "ACM/10VG", "ACM / 10VG (Analog & Prop Common -)", "مرجع الصفر التماثلي والراجع السالب ACM (-P1/-F1/-P2)", "DC_GND", "SUPPLY", "CABINET_PACK", "0V Analog GND", [0.24,-0.64,0.3], "bottom", "المرجع المشترك ACM على المربط الأخضر لخطوط العودة السالبة (-P1/-F1/-P2) و 10VG بكابل محصّن ومؤرّض من جهة واحدة."),
    pin("pv_prs", "PS/PRS", "PS / PRS IN (Oil Pressure Transducer)", "مدخل حساس ضغط الزيت PS / PRS IN (تغذية راجعة PID من الآلة)", "ANALOG_IN", "ANALOG", "CABINET_PACK", "0–10V / 4–20mA", [0.48,-0.64,0.3], "bottom", "موصول مباشرة عبر سلك W-46 بحساس ضغط الزيت (PRS) على مجمع الزيت الهيدروليكي لإغلاق حلقة PID داخل VFD-VJ.", "انقطاع إشارة PS / PRS IN يؤدي لفقدان التنظيم المغلق وارتفاع الضغط فجأة أو توقف السيرفو."),
    pin("pv_can", "T+/T- CAN", "T+ / T- CANopen / RS485 (L/A IN·OUT)", "ناقل اتصال السيرفو الرقمي T+ / T- (CANopen / RS485)", "COMM_BUS", "COMM", "CABINET_PACK", "CAN Differential", [-0.36,-1.04,0.3], "bottom", "أطراف الاتصال التفاضلي T+/T- على المربط الأخضر السفلي (تظهر حالتها عبر مؤشري L/A IN و L/A OUT بجانب الشاشة الرقمية)."),
    pin("pv_mi1", "MI1/RUN", "MI1 / DCM (Servo Enable ← EK112T T06 ← MC600AM M)", "مدخل تمكين وتشغيل السيرفو MI1/RUN (عبر EK112T T06 وليس مباشرة من MC600AM)", "IN_NPN", "INPUT", "CABINET_PACK", "24V DC Isolated", [-0.06,-1.04,0.3], "bottom", "يتلقى أمر التمكين المعزول عبر EK112T (M → X06 → T06 → MI1/RUN) لإضاءة مؤشر RUN على DELTA VFD-VJ، دون توصيل مباشر من MC600AM."),
    pin("pv_ac_drive", "R0/CMD", "220V Interlock & Drive Enable (← EK112T R0)", "ترابط القدرة والتمكين المعزول (من ريليه EK112T R0)", "HEATER_MOTOR", "AC_DRIVE", "CABINET_PACK", "220V AC Control", [0.24,-1.04,0.3], "bottom", "أمر العزل القادم من ريليه EK112T R0 لتأكيد جاهزية دائرة القدرة والواجهة قبل إقلاع المحرك.", "جهد متناوب 220V AC — افحص العزل قبل الصيانة."),
    pin("pv_ol", "RA/RB/RC", "RA / RB / RC Servo Fault Relay → X27", "مربط ريليه العطل المستقل RA/RB/RC (أسفل يمين اللوحة → X27)", "IN_NPN", "OUTPUT", "CABINET_PACK", "Fault Dry Contact", [0.8,-0.78,0.3], "bottom", "المربط الأخضر الثلاثي المستقل (RA, RB, RC) أسفل الريليه الأسود على يمين اللوحة 2945487804؛ يرسل إشارة عطل المحرك إلى X27.", "لا تتجاهل إنذار ERR أو X27 — افحص رمز العطل على الشاشة قبل الضغط على STOP/RESET."),
    pin("pv_pg", "PG/RES", "PG / Resolver DB15 (Motor Encoder)", "منفذ DB15 الأسود للريزولفر وتشفير محرك السيرفو (أسفل يسار اللوحة)", "ANALOG_IN", "ANALOG", "MACHINE_FIELD", "Shielded Resolver", [-0.86,-1.24,0.3], "bottom", "منفذ DB15 الأسود المزوّد ببرغيَي تثبيت أسفل يسار اللوحة الخضراء 2945487804 لقراءة زاوية دوار محرك السيرفو.", "افصل كابل PG بعيداً عن كابلات U/V/W لمنع التداخل وفقدان التزامن."),
    pin("pv_r_l1", "R/L1", "R/L1 (380V AC Phase R)", "مدخل القدرة 380V AC — الطور R (POWER / 电源)", "HEATER_MOTOR", "AC_DRIVE", "MACHINE_FIELD", "380V AC 3Ph 50Hz", [-0.92,-2.28,0.3], "bottom", "تأكد أن جهد الشبكة يطابق الجهد الاسمي لمغير التردد DELTA VFD-VJ.", "خطر صعق مميت 380V AC! افصل القاطع الرئيسي وانتظر 10 دقائق كاملة قبل اللمس."),
    pin("pv_s_l2", "S/L2", "S/L2 (380V AC Phase S)", "مدخل القدرة 380V AC — الطور S (POWER / 电源)", "HEATER_MOTOR", "AC_DRIVE", "MACHINE_FIELD", "380V AC 3Ph 50Hz", [-0.56,-2.28,0.3], "bottom", "الطور الثاني للتغذية ثلاثية الطور من القاطع الرئيسي MCCB.", "خطر صعق مميت 380V AC — انتظر 10 دقائق لتفريغ مكثفات DC Bus."),
    pin("pv_t_l3", "T/L3", "T/L3 (380V AC Phase T)", "مدخل القدرة 380V AC — الطور T (POWER / 电源)", "HEATER_MOTOR", "AC_DRIVE", "MACHINE_FIELD", "380V AC 3Ph 50Hz", [-0.2,-2.28,0.3], "bottom", "الطور الثالث للتغذية ثلاثية الطور (380V / 50Hz).", "خطر صعق مميت 380V AC — التزم بإجراءات LOTO."),
    pin("pv_b1_b2", "DC/B1-B2", "DC+ / DC- / B1 / B2 (Braking Resistor)", "أطراف مقاومة الكبح الخارجية وجهد DC Bus (الوسط أسفل ملصق CAUTION)", "HEATER_MOTOR", "AC_DRIVE", "MACHINE_FIELD", "~540V DC Bus", [0.2,-2.28,0.3], "bottom", "موصولة بمقاومة الكبح المصنوعة من الألمنيوم أسفل المحرك لتبديد طاقة تباطؤ السيرفو.", "تحذير ملصق DELTA: خطر صدمة كهربائية قاتلة (~540V DC) وحرارة عالية! انتظر 10 دقائق بعد فصل الطاقة وتأكد من هبوط الجهد <30V."),
    pin("pv_uvw", "U/V/W", "U/T1 · V/T2 · W/T3 (MOTOR / 马达)", "مخارج محرك مضخة السيرفو 18.5kW (عبر حلقات الفيريت الخضراء)", "HEATER_MOTOR", "AC_DRIVE", "MACHINE_FIELD", "0–380V PWM 3Ph", [0.62,-2.28,0.3], "bottom", "تتجه إلى محرك مضخة الزيت عبر حلقات الفيريت الخضراء (EMI Ferrite Cores الظاهرة أسفل الوحدة في الصورتين الحقيقيتين).", "تحذير ملصق DELTA: يُمنع نهائياً توصيل جهد الشبكة AC على أطراف الخرج U/T1, V/T2, W/T3 وإلا تحترق وحدة IGBT فوراً!"),
    pin("pv_pe", "PE ⏚", "PE Earth Ground (<4Ω)", "مربط التأريض الرئيسي للهيكل (يمين شريط المحرك)", "DC_GND", "SUPPLY", "MACHINE_FIELD", "0V PE (<4Ω)", [0.96,-2.28,0.3], "bottom", "التأريض الإلزامي لهيكل DELTA VFD-VJ (مع مفتاح RFI SWITCH على اليسار) لتصريف ضوضاء التبديل وحماية الفنيين.", "غياب التأريض يرفع تيار التسريب على هيكل الآلة ويشوّش المساطر AD1–AD6."),
  ];
}

export const CABINET_SCHEMA: CabinetSchema = {
  project: {
      "title": "BILLION H 485/140 — MC600AM (120-PIN) + LRS-350-24 + EK112T + KM1/KM2 + DELTA VFD-VJ",
      "machine": "BILLION H 485/140 (Bakelite / Thermoset)",
      "controller": "PORCHESON MC600AM + MEAN WELL LRS-350-24 + EK112T + KM1/KM2 + DELTA VFD-VJ"
  },
  machineSpec: {
      "model": "BILLION H 485/140",
      "materialProcess": "Bakelite / Thermosets (اللدائن المتصلدة بالحرارة)",
      "hydraulicMotorPower": "18.5 kW — DELTA VFD-VJ Hybrid Servo Drive (油電伺服)",
      "supplyVoltage": "380V AC — 3Ph — 50Hz (LRS-350-24: 100–240V AC → 24V DC / 14.6A)",
      "maxSystemPressure": "160 Bar (Closed-Loop Hybrid Servo PID)",
      "hydraulicOil": "HM 46 (ISO VG 46 · Alarm Limit 60°C)",
      "controllerUpgrade": "PORCHESON MC600AM (120 Physical Screws: 32 IN X00–X37 / 27 OUT Y00–Y32)",
      "relayInterface": "EK112T (28-Pin Isolation) + Dual CJX2-3210 Contactors KM1 (Moule Fixe ★) & KM2 (Moule Mobile ★)",
      "hmiLink": "RS422 (DB-15F) + CANopen (CAH/CAL/CGND → VFD-VJ) + RS485 (A+/B-/DGND)",
      "earthingRequirement": "تأريض هيكل LRS-350-24 و VFD-VJ ودرع الثيرموكبل بمقاومة < 4Ω + حلقات فيريت",
      "proportionalSpecs": "VFD-VJ: ±P1 · ±F1 · ±P2 · BILLION Valves: YV3, YV4, YV5, YV8, YV9, YV10, YV11, YV14, YV15, YV18, YV27",
      "bakeliteNotes": [
          "الفرق الجوهري بين الباكيليت (Thermodur) والبلاستيك: قالب الباكيليت يكون ساخناً (165–185°C) لأن الحرارة هي التي تُصلّب المادة وتفصلها؛ لذلك يغذّي الكونتاكتوران CJX2-3210 (KM1 لنصف القالب الثابت و KM2 لنصف القالب المتحرك) مجموعتين من المقاومات الكهربائية بجهد 380V ثلاثي الطور، كل مجموعة تضم 3 مقاومات موصولة على شكل نجمة (Étoile ★ / Y) بنقطة تجميع مشتركة.",
          "أما الحاقن والأسطوانة (Fourreau) واللولب والفوهة فيتم تسخينها عبر زيت حراري ساخن يمرّ داخل أنابيب نحاسية ملفوفة حول الأسطوانة والفوهة، وتضخّه وحدة تسخين زيت خارجية مستقلة (Chaudière d’huile autonome) ذات تحكم وضبط خاص بها وغير موصولة بالخزانة الكهربائية.",
          "تطابق مخارج Porcheson MC600AM مع جدول صمامات الورشة BILLION: Y00→YV3 (غلق)، Y17→YV4 (قفل)، Y02→YV5/YV5-1 (حقن)، Y03→YV11 (دوران البريمة)، Y06-Y14→YV10 (فتح)، Y14→YV18 (فك القفل)، Y01→YV8 (تقدم الحاقن)، Y05→YV9 (تراجع الحاقن)، Y07→YV14 و Y10→YV15 (طاردة)، Y04→YV27 (سحب البريمة).",
          "انتظر 10 دقائق كاملة بعد فصل الكهرباء عن DELTA VFD-VJ قبل لمس أطراف U/V/W أو B1/B2 لتفريغ مكثفات DC Bus."
      ]
  },
  channels: {
      "trunkY": {
          "upperPower": 3.56,
          "upperRuler": 3.3,
          "midControl": 0.35,
          "lowerActuator": -1.04,
          "bottomBus": -3.52
      },
      "trunkX": {
          "leftFieldBus": -3.22,
          "midSplitChannel": -2.68,
          "rightOutputChannel": 2.08,
          "emcBridgeChannel": 2.9
      }
  },
  components: [
    {
      id: "lrs350_24",
      name: "MEAN WELL LRS-350-24 (24V DC / 14.6A)",
      arabicTitle: "مزود الطاقة الفعلي MEAN WELL LRS-350-24",
      zone: "قسم التيار الضعيف — التغذية المستمرة (24V / 14.6A)",
      circuitDomain: "CONTROL_WEAK",
      spec: "IN: 100–120V / 200–240V AC (L/N/PE) → OUT: 3× +V (+24V YE) / 3× -V (0V GY) · 350.4W · +V ADJ · DC OK LED",
      notes: "الوحدة الفعلية المصوّرة داخل خزانة BILLION H 485/140 (MEAN WELL LRS-350-24 · كود PORCHESON D2602C01233): هيكل ألمنيوم مثقب بمروحة تبريد علوية دائرية، ملصقان تحذيريان أصفران (مفتاح اختيار الجهد 115/230V والتأريض الإلزامي)، ومربط سفلي من 9 براغٍ (3× +V صفراء، 3× -V رمادية، PE ⏚، N، L) ومؤشر DC OK أخضر يفصل عند الحمل الزائد أو الالتماس.",
      safetyWarning: "تحذير الملصق الأصفر: تأكد من مفتاح اختيار الجهد (230V AC) وتأريض PE ⏚ قبل التشغيل؛ عند الالتماس يفصل المزود خرجه تلقائياً (Hiccup / Overload Protection).",
      roleInBakelite: "يؤمّن تياراً مستقراً 24V DC / 14.6A لبطاقة MC600AM ووحدة EK112T وملفات الصمامات الهيدروليكية YV ومفاتيح نهاية الشوط LS1–LS4 دون هبوط جهد أثناء تفعيل عدة صمامات معاً.",
      dimensionsMm: "215 × 115 × 30 mm (MEAN WELL LRS-350-24)",
      position: [-4.65,1.98,0.24],
      size: [1.96,2.52,0.56],
      color: "#cbd5e1",
      accent: "#22c55e",
      hardwareKind: "PSU",
      pins: [
        pin("lrs_vpos_1", "+V 1", "+V (1) — Main +24V DC to MC600AM (Yellow)", "مخرج +24V DC الأول (سلك أصفر إلى مقبس POWER في MC600AM)", "DC_POS", "SUPPLY", "CABINET_PACK", "+24V DC (14.6A Bus)", [-0.72,-1.26,0.29], "bottom", "السلك الأصفر الرئيسي المغذي لطرف +24V (YE) في أعلى يمين MC600AM؛ القيمة السليمة 24.0V ± 0.3V DC.", "افحص خلو دائرة التحكم من الالتماس قبل إعادة التشغيل في حال انطفاء مؤشر DC OK."),
        pin("lrs_vpos_2", "+V 2", "+V (2) — +24V DC to MC600AM Input Rail (Yellow)", "مخرج +24V DC الثاني (سلك أصفر لتغذية شريط المداخل +24V / الحساسات)", "DC_POS", "SUPPLY", "CABINET_PACK", "+24V DC", [-0.54,-1.26,0.29], "bottom", "يغذي طرف +24V في أعلى الشريط الأيسر لـ MC600AM لتوزيع التغذية على حساس البريمة B5 ومفاتيح الحدود."),
        pin("lrs_vpos_3", "+V 3", "+V (3) — +24V DC to EK112T Solenoid & Relay Supply (Yellow)", "مخرج +24V DC الثالث (سلك أصفر لتغذية وحدة العزل EK112T)", "DC_POS", "SUPPLY", "CABINET_PACK", "+24V DC", [-0.36,-1.26,0.29], "bottom", "يغذي طرف +24V في أعلى يمين EK112T لتشغيل مؤشر POW وملفات الريليهات الداخلية."),
        pin("lrs_vneg_1", "-V 1", "-V (1) — 0V DC Common to MC600AM 24VG (Gray)", "مخرج السالب -V الأول (سلك رمادي إلى 24VG في MC600AM)", "DC_GND", "SUPPLY", "CABINET_PACK", "0V DC (Gray)", [-0.18,-1.26,0.29], "bottom", "السلك الرمادي المرجعي 24VG المغذي للبطاقة الأم MC600AM."),
        pin("lrs_vneg_2", "-V 2", "-V (2) — 0V DC Common to MC600AM XCOM Rail (Gray)", "مخرج السالب -V الثاني (سلك رمادي لمرجع المداخل المشترك XCOM)", "DC_GND", "SUPPLY", "CABINET_PACK", "0V DC (XCOM)", [0,-1.26,0.29], "bottom", "يؤمّن المرجع الصفري المشترك XCOM لمفاتيح أبواب الأمان LS1–LS4 وحساس سرعة البريمة B5."),
        pin("lrs_vneg_3", "-V 3", "-V (3) — 0V DC Common to EK112T 24VG (Gray)", "مخرج السالب -V الثالث (سلك رمادي إلى 24VG في EK112T)", "DC_GND", "SUPPLY", "CABINET_PACK", "0V DC (Gray)", [0.18,-1.26,0.29], "bottom", "يغلق دائرة التغذية المستمرة لوحدة EK112T؛ انقطاعه يطفئ مؤشر POW ويعطل جميع الصمامات YV."),
        pin("lrs_pe", "PE ⏚", "PE ⏚ — Protective Earth Chassis Ground", "مربط التأريض الوقائي للهيكل المعدني (<4Ω)", "DC_GND", "SUPPLY", "MACHINE_FIELD", "0V PE (<4Ω)", [0.36,-1.26,0.29], "bottom", "التأريض الإلزامي الموضح في الملصق الأصفر (Dangerous: Make sure ground connection) لتفريغ تيارات التسريب والـ EMI.", "ترك التأريض مفصولاً قد يسبب صعقاً كهربائياً على هيكل الخزانة وتشويشاً على المساطر AD1/AD2."),
        pin("lrs_ac_n", "AC N", "AC N — 220V AC Neutral Bus", "مدخل ومرجع الحيادي 220V AC (يغذي المزود و EK112T وملفات A2 لـ KM1/KM2)", "HEATER_MOTOR", "AC_DRIVE", "CABINET_PACK", "220V AC Neutral", [0.54,-1.26,0.29], "bottom", "خط الحيادي 220V AC (سلك أزرق) المرجعي للمزود ولطرف N في EK112T وملفات A2 في الكونتاكتورين KM1/KM2."),
        pin("lrs_ac_l", "AC L", "AC L — 220V AC Live Phase", "مدخل الطور 220V AC (محمي بقاطع تحكم ويغذي EK112T L)", "HEATER_MOTOR", "AC_DRIVE", "CABINET_PACK", "220V AC Live (50Hz)", [0.72,-1.26,0.29], "bottom", "خط الطور 220V AC (سلك أحمر) القادم من قاطع التحكم 6A والموزع نحو الطرف L في أعلى يسار EK112T.", "خطر صعق كهربائي 220V AC — افصل القاطع الرئيسي وتأكد من غياب الجهد بمقياس CAT III قبل لمس المربط."),
      ],
    },
    {
      id: "mc600am",
      name: "PORCHESON MC600AM Main Controller (120-Pin)",
      arabicTitle: "وحدة المعالج الرئيسية PORCHESON MC600AM",
      zone: "قسم التيار الضعيف — العقل المركزي (Ebb Electricity)",
      circuitDomain: "CONTROL_WEAK",
      spec: "120 Physical Screws: 32 IN (X00–X37) + 4 Rails (+24V/3×XCOM) | 27 OUT (Y00–Y32) + 3×YCOM + 6 Prop (±P1/±F1/±P2) | 14 Top-Left (REF+/动模/螺杆/托模/座台..10VG) | 10 Top-Right (CAN/RS485/POWER) | 12 TC (K0±–K5±) | 12 Bottom-Right (+24V/T0–T5/NC/OIL/Δ/Y/M)",
      notes: "مطابقة بنسبة 100% للصور الميدانية لبطاقة PORCHESON MC600AM (120 برغياً فعلياً): تشمل صف المساطر العلوي (动模 AD1 / 螺杆 AD2 / 托模 AD3 / 座台 AD4 مع مخطط المقاومات المتغيرة)، براغي CAN الـ 3 و RS485 الـ 3 ومقبس POWER الـ 4، شريط المداخل X00–X37 مع قضبان +24V و 3×XCOM، شريط المخارج Y00–Y32 مع 3×YCOM والأزواج التناسبية ±P1/±F1/±P2، الـ 12 برغياً للثيرموكبلات K0±–K5±، والـ 12 برغياً لمخارج التسخين والزيت والمحرك (+24V/T0–T5/NC/OIL/Δ/Y/M).",
      safetyWarning: "تحذير الدليل (ص 7): افصل أسلاك التحكم تماماً عن خطوط 380V AC، وتأكد من إحكام ربط النقطة المشتركة XCOM/YCOM وتأريض الدرع (<4Ω).",
      roleInBakelite: "تدير كامل دورة الباكيليت: حماية أبواب الأمان X00/X01/X15، الإغلاق بضغط منخفض Y16 ثم عالٍ Y17، الحقن Y02، الضغط العكسي ±P2 ونبضات البريمة X05، وتنظيم حرارة الأسطوانة والقالب (K0± → T0/T3 → EK112T → KM1/KM2).",
      dimensionsMm: "170 × 220 × 47 mm (120-Screw Authentic Layout)",
      position: [-0.35,1.15,0.2],
      size: [3.9,3.85,0.52],
      color: "#c8a14c",
      accent: "#facc15",
      hardwareKind: "PLC",
      pins: buildMc600amPins(),
    },
    {
      id: "ek112t",
      name: "EK112T Relay & Heater Isolation Module (28-Pin)",
      arabicTitle: "وحدة العزل والريليهات EK112T (مطابقة للوحدة الفعلية)",
      zone: "قسم العزل والريليهات (High-Voltage Interface)",
      circuitDomain: "POWER_RELAY",
      spec: "TOP HV (220V AC Isolated): L (Phase) · R3 (Lube Pump) · R2 (KM2) · R1 (KM1) · R0 (VFD) · N (Neutral) | TOP 24V NPN: T06–T00 · +TCOM · +24V · 24VG | BOT IN: X00–X05 (← T0–T5) · X06–X10 (← M, OIL, Δ, Y, NC) · +YCOM",
      notes: "الربط الفعلي بالورشة على EK112T: تستقبل المداخل السفلية X00–X05 مخارج التسخين T0–T5 من أسفل يمين MC600AM، وتستقبل X06–X10 مخارج M و OIL و Δ و Y و NC. تقود القنوات X00–X06 مخارج 24V NPN (T00–T06 بما فيها T06 نحو واجهة VFD-VJ)، بينما تقود X07–X10 مخارج الريليهات 220V AC (R0–R3 المغذّاة بـ L و N المعزولين تماماً عن 24V DC)، وتشمل قيادة KM1 و KM2 ومضخة التشحيم المركزي 220V AC (OIL → X07 → R3).",
      safetyWarning: "高压危险 HIGH VOLTAGE: دائرة L (الطور) و N (الحيادي) ومخارج R0–R3 تعمل بجهد 220V AC ومعزولة غلفانياً عن دائرة 24V DC (+24V و 24VG و +TCOM و +YCOM). افصل القاطع الرئيسي قبل الفحص.",
      roleInBakelite: "واجهة العزل المركزية بين MC600AM وأحمال القدرة: تعزل أوامر التسخين T0–T5 (X00–X05 → KM1/KM2)، وأمر تشغيل المحرك M نحو VFD-VJ (X06 → T06/R0 دون ربط مباشر)، وأمر مضخة التشحيم OIL نحو 220V AC (X07 → R3 → Pompe de Graissage).",
      dimensionsMm: "195 × 125 × 52 mm (3 Pluggable Phoenix Strips)",
      position: [-0.35,-2.25,0.2],
      size: [3.9,1.62,0.48],
      color: "#4b5563",
      accent: "#22c55e",
      hardwareKind: "EK112T",
      pins: buildEk112tPins(),
    },
    {
      id: "heater_contactors",
      name: "Dual CJX2-3210 / LT4-D3210 Mold Heater Contactors (KM1 & KM2)",
      arabicTitle: "الكونتاكتوران الصناعيان لسخانات القالب KM1 و KM2 (CJX2-3210 · 380V Étoile)",
      zone: "قسم قدرة تسخين القالب — 380V 3Ph نجمة (Étoile ★) + ملف 220V 50Hz",
      circuitDomain: "POWER_RELAY",
      spec: "2× CJX2-3210 (LT4-D3210): 20 Screws · Coil A1/A2 (220V 50Hz M5) · Power 380V 3Ph → 2×3 Mold Resistors in Star (Étoile ★): KM1 Moule Fixe / KM2 Moule Mobile",
      notes: "في آلة حقن الباكيليت يغذّي كل كونتاكتور CJX2-3210 (380V ثلاثي الطور عبر 2/T1، 4/T2، 6/T3) مجموعة من 3 مقاومات حرارية مركّبة في أحد نصفي القالب وموصولة على شكل نجمة (Étoile ★): كل فاز إلى طرف مقاومة وتُربط الأطراف الثلاثة المقابلة معاً كنقطة نجمة مشتركة. KM1 لنصف القالب الثابت (Moule Fixe) و KM2 لنصف القالب المتحرك (Moule Mobile).",
      safetyWarning: "خطر صعق وحرق حراري 380V AC: افصل القاطع الرئيسي DPX³ 160 وتأكد من غياب الجهد على 1/L1–5/L3 و 2/T1–6/T3 ومجموعتي مقاومات القالب قبل أي صيانة.",
      roleInBakelite: "توصيل وفصل قدرة 380V ثلاثية الطور لمجموعتي مقاومات قالب الباكيليت (KM1: نصف القالب الثابت ★ · KM2: نصف القالب المتحرك ★) لإبقاء القالب ساخناً (165–185°C) لإتمام التصلب الحراري، بينما تُسخّن الأسطوانة والفوهة بالزيت الساخن من Chaudière مستقلة.",
      dimensionsMm: "Dual CJX2-3210 / LT4-D3210 (118 × 85 × 96 mm)",
      position: [-4.65,-1.92,0.3],
      size: [2.16,2.34,0.72],
      color: "#1f242c",
      accent: "#2563eb",
      hardwareKind: "CONTACTORS",
      pins: [
        pin("km1_a1", "KM1 A1", "KM1 A1 — Coil 220V 50Hz Live (from EK112T R1)", "طرف ملف الكونتاكتور KM1 (A1 · نصف القالب الثابت) القادم من EK112T R1", "HEATER_MOTOR", "COIL_IN", "CABINET_PACK", "220V 50Hz Coil (M5)", [-0.84,1.05,0.24], "top", "يُفعّل ملف KM1 (220V 50Hz M5) ويسحب اللسان الأزرق للداخل فور إغلاق ريليه R1 لتغذية مقاومات نصف القالب الثابت ★.", "جهد ملف 220V AC — قِس الجهد بين A1 و A2 للتأكد من وصول أمر التفعيل."),
        pin("km1_a2", "KM1 A2", "KM1 A2 — Coil 220V 50Hz Neutral", "طرف الحيادي لملف الكونتاكتور KM1 (A2 · 220V 50Hz)", "HEATER_MOTOR", "COIL_IN", "CABINET_PACK", "220V 50Hz Neutral", [-0.24,1.05,0.24], "top", "مرتبط بخط الحيادي المشترك AC N (سلك أزرق) لإغلاق دائرة ملف KM1."),
        pin("km1_l1", "KM1 1/L1", "KM1 1/L1 — Phase L1 Power Input (380V)", "مدخل الطور الأول 1/L1 لكونتاكتور نصف القالب الثابت KM1", "HEATER_MOTOR", "AC_DRIVE", "CABINET_PACK", "380V AC (L1)", [-0.87,0.72,0.36], "top", "مغذّى من قضيب L1 في Répartiteur 4P ومجسّر إلى KM2 1/L1 ضمن دائرة القدرة 380V.", "جهد طور L1 مميت 380V AC — التزم بإجراءات العزل LOTO."),
        pin("km1_l2", "KM1 3/L2", "KM1 3/L2 — Phase L2 Power Input (380V)", "مدخل الطور الثاني 3/L2 لكونتاكتور نصف القالب الثابت KM1", "HEATER_MOTOR", "AC_DRIVE", "CABINET_PACK", "380V AC (L2)", [-0.65,0.72,0.36], "top", "مغذّى من قضيب L2 في Répartiteur 4P ومجسّر إلى KM2 3/L2 ضمن دائرة القدرة 380V.", "جهد طور L2 مميت 380V AC."),
        pin("km1_l3", "KM1 5/L3", "KM1 5/L3 — Phase L3 Power Input (380V)", "مدخل الطور الثالث 5/L3 لكونتاكتور نصف القالب الثابت KM1", "HEATER_MOTOR", "AC_DRIVE", "CABINET_PACK", "380V AC (L3)", [-0.43,0.72,0.36], "top", "مغذّى من قضيب L3 في Répartiteur 4P ومجسّر إلى KM2 5/L3 ضمن دائرة القدرة 380V.", "جهد طور L3 مميت 380V AC."),
        pin("km1_13no", "KM1 13NO", "KM1 13NO — Auxiliary Normally Open Contact In", "مدخل التلامس المساعد المفتوح عادة 13NO في KM1", "COIL", "INPUT", "MACHINE_FIELD", "Aux NO (10A)", [-0.2,0.59,0.36], "top", "يُغلق ميكانيكياً مع 14NO فور انجذاب اللسان الأزرق لـ KM1 لتأكيد حالة تشغيل سخانات نصف القالب الثابت."),
        pin("km1_t1", "KM1 2/T1", "KM1 2/T1 → Mold Fixed Half Star R1a (380V)", "مخرج الطور 2/T1 نحو المقاومة الأولى R1a في مجموعة نجمة القالب الثابت ★", "HEATER_MOTOR", "AC_DRIVE", "CABINET_PACK", "380V AC Switched (T1 → ★)", [-0.87,-0.82,0.36], "bottom", "يربط الطور الأول الخارج من KM1 مباشرة بطرف المقاومة R1a في نصف القالب الثابت (توصيل نجمة Étoile)."),
        pin("km1_t2", "KM1 4/T2", "KM1 4/T2 → Mold Fixed Half Star R1b (380V)", "مخرج الطور 4/T2 نحو المقاومة الثانية R1b في مجموعة نجمة القالب الثابت ★", "HEATER_MOTOR", "AC_DRIVE", "CABINET_PACK", "380V AC Switched (T2 → ★)", [-0.65,-0.82,0.36], "bottom", "يربط الطور الثاني الخارج من KM1 مباشرة بطرف المقاومة R1b في نصف القالب الثابت (توصيل نجمة Étoile)."),
        pin("km1_t3", "KM1 6/T3", "KM1 6/T3 → Mold Fixed Half Star R1c (380V)", "مخرج الطور 6/T3 نحو المقاومة الثالثة R1c في مجموعة نجمة القالب الثابت ★", "HEATER_MOTOR", "AC_DRIVE", "CABINET_PACK", "380V AC Switched (T3 → ★)", [-0.43,-0.82,0.36], "bottom", "يربط الطور الثالث الخارج من KM1 مباشرة بطرف المقاومة R1c؛ وتُجمع الأطراف المقابلة للثلاث مقاومات في نقطة نجمة مشتركة."),
        pin("km1_14no", "KM1 14NO", "KM1 14NO — Auxiliary Normally Open Contact Out", "مخرج التلامس المساعد المفتوح عادة 14NO في KM1", "COIL", "OUTPUT", "MACHINE_FIELD", "Aux NO (10A)", [-0.2,-0.69,0.36], "bottom", "مخرج إشارة التحقق الميكانيكي (13NO–14NO) عند انجذاب كونتاكتور نصف القالب الثابت KM1."),
        pin("km2_a1", "KM2 A1", "KM2 A1 — Coil 220V 50Hz Live (from EK112T R2)", "طرف ملف الكونتاكتور KM2 (A1 · نصف القالب المتحرك) القادم من EK112T R2", "HEATER_MOTOR", "COIL_IN", "CABINET_PACK", "220V 50Hz Coil (M5)", [0.24,1.05,0.24], "top", "يُفعّل ملف KM2 (220V 50Hz M5) ويسحب اللسان الأزرق للداخل لتغذية مقاومات نصف القالب المتحرك ★.", "جهد ملف 220V AC — افحص مقاومة الملف (~450Ω) عند عدم انجذاب KM2."),
        pin("km2_a2", "KM2 A2", "KM2 A2 — Coil 220V 50Hz Neutral", "طرف الحيادي لملف الكونتاكتور KM2 (A2 · 220V 50Hz)", "HEATER_MOTOR", "COIL_IN", "CABINET_PACK", "220V 50Hz Neutral", [0.84,1.05,0.24], "top", "مرتبط بخط الحيادي المشترك AC N لإغلاق دائرة ملف KM2."),
        pin("km2_l1", "KM2 1/L1", "KM2 1/L1 — Phase L1 Power Input (380V Bridge)", "مدخل الطور الأول 1/L1 لكونتاكتور نصف القالب المتحرك KM2", "HEATER_MOTOR", "AC_DRIVE", "CABINET_PACK", "380V AC (L1)", [0.21,0.72,0.36], "top", "مغذّى بجسر Pontage 380V من KM1 1/L1.", "جهد طور L1 مميت 380V AC."),
        pin("km2_l2", "KM2 3/L2", "KM2 3/L2 — Phase L2 Power Input (380V Bridge)", "مدخل الطور الثاني 3/L2 لكونتاكتور نصف القالب المتحرك KM2", "HEATER_MOTOR", "AC_DRIVE", "CABINET_PACK", "380V AC (L2)", [0.43,0.72,0.36], "top", "مغذّى بجسر Pontage 380V من KM1 3/L2.", "جهد طور L2 مميت 380V AC."),
        pin("km2_l3", "KM2 5/L3", "KM2 5/L3 — Phase L3 Power Input (380V Bridge)", "مدخل الطور الثالث 5/L3 لكونتاكتور نصف القالب المتحرك KM2", "HEATER_MOTOR", "AC_DRIVE", "CABINET_PACK", "380V AC (L3)", [0.65,0.72,0.36], "top", "مغذّى بجسر Pontage 380V من KM1 5/L3.", "جهد طور L3 مميت 380V AC."),
        pin("km2_13no", "KM2 13NO", "KM2 13NO — Auxiliary Normally Open Contact In", "مدخل التلامس المساعد المفتوح عادة 13NO في KM2", "COIL", "INPUT", "MACHINE_FIELD", "Aux NO (10A)", [0.88,0.59,0.36], "top", "يُغلق ميكانيكياً مع 14NO عند انجذاب اللسان الأزرق لكونتاكتور نصف القالب المتحرك KM2."),
        pin("km2_t1", "KM2 2/T1", "KM2 2/T1 → Mold Moving Half Star R2a (380V)", "مخرج الطور 2/T1 نحو المقاومة الأولى R2a في مجموعة نجمة القالب المتحرك ★", "HEATER_MOTOR", "AC_DRIVE", "CABINET_PACK", "380V AC Switched (T1 → ★)", [0.21,-0.82,0.36], "bottom", "يربط الطور الأول الخارج من KM2 مباشرة بطرف المقاومة R2a في نصف القالب المتحرك (توصيل نجمة Étoile)."),
        pin("km2_t2", "KM2 4/T2", "KM2 4/T2 → Mold Moving Half Star R2b (380V)", "مخرج الطور 4/T2 نحو المقاومة الثانية R2b في مجموعة نجمة القالب المتحرك ★", "HEATER_MOTOR", "AC_DRIVE", "CABINET_PACK", "380V AC Switched (T2 → ★)", [0.43,-0.82,0.36], "bottom", "يربط الطور الثاني الخارج من KM2 مباشرة بطرف المقاومة R2b في نصف القالب المتحرك (توصيل نجمة Étoile)."),
        pin("km2_t3", "KM2 6/T3", "KM2 6/T3 → Mold Moving Half Star R2c (380V)", "مخرج الطور 6/T3 نحو المقاومة الثالثة R2c في مجموعة نجمة القالب المتحرك ★", "HEATER_MOTOR", "AC_DRIVE", "CABINET_PACK", "380V AC Switched (T3 → ★)", [0.65,-0.82,0.36], "bottom", "يربط الطور الثالث الخارج من KM2 مباشرة بطرف المقاومة R2c؛ وتُجمع الأطراف المقابلة للثلاث مقاومات في نقطة نجمة مشتركة."),
        pin("km2_14no", "KM2 14NO", "KM2 14NO — Auxiliary Normally Open Contact Out", "مخرج التلامس المساعد المفتوح عادة 14NO في KM2", "COIL", "OUTPUT", "MACHINE_FIELD", "Aux NO (10A)", [0.88,-0.69,0.36], "bottom", "مخرج التلامس المساعد (13NO–14NO) لإشارة حالة تسخين نصف القالب المتحرك KM2."),
      ],
    },
    {
      id: "power_valves",
      name: "DELTA VFD-VJ Hybrid Servo Controller (油電伺服控制器)",
      arabicTitle: "مغير السرعة السيرفو الهجين DELTA VFD-VJ (18.5kW)",
      zone: "قسم التيار القوي 380V (Strong Electricity — EMC Isolated)",
      circuitDomain: "STRONG_ELECTRIC",
      spec: "IN: R/L1·S/L2·T/L3 380V 3Ph → OUT: U/V/W + B1/B2 Braking | CTRL: ±P1 · ±F1 · ±P2 · CAN (CAH/CAL) · PRS IN · PG/RES · RA/RC→X27",
      notes: "الوحدة الفعلية المصوّرة في الخزانة: مغير السرعة السيرفو الهجين DELTA VFD-VJ (بمروحتي تبريد علويتين، لوحة مفاتيح وشاشة 7-Segment رقمية، حلقات فيريت EMI ومقاومة كبح ألمنيوم سفلية). يقود مضخة السيرفو الهيدروليكية بحلقة ضغط وتدفق مغلقة.",
      safetyWarning: "⚠ DELTA WARNING: خطر صعق كهربائي مميت! انتظر 10 دقائق كاملة بعد فصل الكهرباء لتفريغ مكثفات DC Bus قبل الصيانة، ويُمنع نهائياً توصيل جهد الشبكة AC على أطراف الخرج U/T1, V/T2, W/T3.",
      roleInBakelite: "يضبط ضغط الحقن والضغط العكسي بدقة رقمية عالية مع خفض استهلاك الطاقة حتى 60% أثناء مرحلة التصلب الحراري (Curing) دون تسخين مفرط للزيت HM 46.",
      dimensionsMm: "DELTA VFD-VJ Hybrid Servo + Braking Resistor",
      position: [4.55,0.15,0.2],
      size: [2.45,5.2,0.6],
      color: "#464b53",
      accent: "#f43f5e",
      hardwareKind: "STRONG_POWER",
      pins: buildDeltaVfdPins(),
    },
    {
      id: "dpx3_160",
      name: "Legrand DPX³ 160 Main MCCB (4P 63A · 36kA · 400V~)",
      arabicTitle: "القاطع الرئيسي رباعي الأقطاب Legrand DPX³ 160 (Disjoncteur 4P 63A)",
      zone: "قسم التيار القوي 380V — الحماية والقطع الرئيسي (Circuit de Puissance)",
      circuitDomain: "STRONG_ELECTRIC",
      spec: "Legrand DPX³ 160 (Ref. 4 200 83) · 4P (N, L1, L2, L3) · In = 63A (Ir 0.8–1 × In: 50–63A) · Icu = 36kA @ 380/415V~ · IEC/EN 60947-2",
      notes: "قاطع قدرة مغنطيسي حراري رباعي الأقطاب Legrand DPX³ 160 بعيار رئيسي In = 63A (الحد الأدنى الهندسي للآلة كاملةً: محرك 18.5 kW ≈ 37A + سخانات KM1/KM2 ≈ 15–20A + تحكم ≈ 2A = 54–59A، ويُرفع إلى 80A للقوالب الكبيرة): 4 قنوات عازلة علوية وسفلية (N، L1، L2، L3)، غطاء أمامي أزرق شفاف بجدول سعة القطع (Icu 36kA)، قرص الضبط الحراري Ir، زر اختبار الفصل الأحمر، ومقبض التشغيل الأسود المتصل بكابلات التوزيع نحو Répartiteur 4P.",
      safetyWarning: "⚠ خطر صعق كهربائي مميت 400V 3Ph+N: القطب العلوي للقاطع DPX³ 160 يحمل جهد الشبكة الرئيسي بشكل دائم؛ استخدم القفل التحذيري LOTO على مقبض التشغيل قبل فتح الخزانة.",
      roleInBakelite: "يؤمّن الحماية المغنطيسية الحرارية الرئيسية (In = 63A / Icu = 36kA) لكامل دائرة القدرة في آلة BILLION H 485/140 (المحرك 18.5kW عبر DELTA VFD-VJ ≈ 37A + سخانات KM1/KM2 ≈ 15–20A + مزود LRS-350-24) دون فصل حراري خاطئ أثناء القفل العالي والتسخين المتزامن.",
      dimensionsMm: "130 × 108 × 70 mm (Legrand DPX³ 160 4P · 63A)",
      position: [7.88,1.55,0.36],
      size: [2.24,2.86,0.72],
      color: "#b8c1cc",
      accent: "#dc2626",
      hardwareKind: "BREAKER_DPX",
      pins: [
        pin("dpx_in_n", "IN N", "DPX³ IN N — Main Supply Neutral Input", "مدخل الحيادي الرئيسي N أعلى القاطع DPX³ 160", "DC_GND", "AC_DRIVE", "MACHINE_FIELD", "230/400V AC Neutral", [-0.78,1.18,0.22], "top", "القطب الأيسر المعنون بحرف N على الواجهة الأمامية لـ Legrand DPX³ 160."),
        pin("dpx_in_l1", "IN L1", "DPX³ IN L1 — Main Supply Phase L1", "مدخل الطور الأول L1 أعلى القاطع DPX³ 160", "HEATER_MOTOR", "AC_DRIVE", "MACHINE_FIELD", "400V AC (L1)", [-0.26,1.18,0.22], "top", "مدخل الطور الأول القادم من شبكة الورشة الرئيسية (380/400V 50Hz).", "خط شبكة رئيسي حي 400V AC — افصل المنبع الرئيسي قبل الفك."),
        pin("dpx_in_l2", "IN L2", "DPX³ IN L2 — Main Supply Phase L2", "مدخل الطور الثاني L2 أعلى القاطع DPX³ 160", "HEATER_MOTOR", "AC_DRIVE", "MACHINE_FIELD", "400V AC (L2)", [0.26,1.18,0.22], "top", "مدخل الطور الثاني القادم من شبكة الورشة الرئيسية.", "خط شبكة رئيسي حي 400V AC."),
        pin("dpx_in_l3", "IN L3", "DPX³ IN L3 — Main Supply Phase L3", "مدخل الطور الثالث L3 أعلى القاطع DPX³ 160", "HEATER_MOTOR", "AC_DRIVE", "MACHINE_FIELD", "400V AC (L3)", [0.78,1.18,0.22], "top", "مدخل الطور الثالث القادم من شبكة الورشة الرئيسية.", "خط شبكة رئيسي حي 400V AC."),
        pin("dpx_out_n", "OUT N", "DPX³ OUT N — Protected Neutral to Répartiteur N", "مخرج الحيادي المحمي N نحو قضيب N في Répartiteur 4P", "DC_GND", "AC_DRIVE", "CABINET_PACK", "230/400V AC Neutral", [-0.78,-1.18,0.22], "bottom", "موصول بكابل أزرق مقطعه 16mm² نحو برغي الدخول الرئيسي N IN في Répartiteur 4P."),
        pin("dpx_out_l1", "OUT L1", "DPX³ OUT L1 — Protected Phase L1 to Répartiteur L1", "مخرج الطور المحمي L1 نحو قضيب L1 في Répartiteur 4P", "HEATER_MOTOR", "AC_DRIVE", "CABINET_PACK", "400V AC (L1 · 63A)", [-0.26,-1.18,0.22], "bottom", "موصول بكابل قدرة L1 (بني 16mm²) نحو القضيب النحاسي الأول في Répartiteur."),
        pin("dpx_out_l2", "OUT L2", "DPX³ OUT L2 — Protected Phase L2 to Répartiteur L2", "مخرج الطور المحمي L2 نحو قضيب L2 في Répartiteur 4P", "HEATER_MOTOR", "AC_DRIVE", "CABINET_PACK", "400V AC (L2 · 63A)", [0.26,-1.18,0.22], "bottom", "موصول بكابل قدرة L2 (رمادي داكن 16mm²) نحو القضيب النحاسي الثاني في Répartiteur."),
        pin("dpx_out_l3", "OUT L3", "DPX³ OUT L3 — Protected Phase L3 to Répartiteur L3", "مخرج الطور المحمي L3 نحو قضيب L3 في Répartiteur 4P", "HEATER_MOTOR", "AC_DRIVE", "CABINET_PACK", "400V AC (L3 · 63A)", [0.78,-1.18,0.22], "bottom", "موصول بكابل قدرة L3 (فضي 16mm²) نحو القضيب النحاسي الثالث في Répartiteur."),
      ],
    },
    {
      id: "repartiteur_4p",
      name: "Répartiteur Électrique 4P 250A/400A (L1 · L2 · L3 · N)",
      arabicTitle: "الموزّع النحاسي المدرّج رباعي القضبان Répartiteur 4P (L1, L2, L3, N)",
      zone: "قسم التيار القوي 380V — توزيع الأطوار والحيادي (Busbar Distribution)",
      circuitDomain: "STRONG_ELECTRIC",
      spec: "4 Stepped Bare Electrolytic Copper Busbars (L1, L2, L3, N) · 250A / 400A · 1 Main Incomer Bolt + 10 Outgoing Screws per Bar (44 Bolts) · Dual Glass-Reinforced Insulating Towers",
      notes: "موزّع قدرة نحاسي مدرّج رباعي الأقطاب (Répartiteur 250A/400A) مطابق تماماً للصور المرفقة: أربعة قضبان نحاسية مكشوفة مرتبة بشكل سلمي بارز للأمام (L1 في الأعلى ثم L2 ثم L3 ثم N في الأسفل) محمولة على برجين عازلين رماديين، مع برغي دخول رئيسي كبير متناوب (يسار/يمين) وعشرة براغي توزيع مع حلقات تثبيت على كل قضيب — جاهز لتغذية VFD-VJ و KM1/KM2 و LRS-350-24 في مرحلة ربط دائرة القدرة.",
      safetyWarning: "⚠ قضبان نحاسية مكشوفة بجهد 400V AC: يمنع لمس القضبان نهائياً قبل فصل DPX³ 160 والتحقق من غياب الجهد (VAT)، مع وجوب شد براغي التوزيع بعزم مناسب لمنع السخونة والشرر.",
      roleInBakelite: "يوزع الأطوار الثلاثة والحيادي (L1, L2, L3, N) بتنظيم هندسي نظيف من مخرج القاطع الرئيسي DPX³ 160 إلى مغير السيرفو DELTA VFD-VJ، وكونتاكتورات التسخين KM1/KM2، ودائرة التحكم 220V.",
      dimensionsMm: "165 × 125 × 82 mm (4P Stepped Copper Busbar 250A/400A)",
      position: [7.88,-1.78,0.3],
      size: [2.96,2.24,0.64],
      color: "#aeb6c0",
      accent: "#c97b4b",
      hardwareKind: "REPARTITEUR",
      pins: [
        pin("rep_l1_in", "L1 IN", "L1 MAIN IN — Phase L1 Bar Incomer Bolt", "برغي الدخول الرئيسي للطور الأول L1 (من مخرج DPX³ OUT L1)", "HEATER_MOTOR", "AC_DRIVE", "MACHINE_FIELD", "400V AC Bus L1", [-1.14,0.72,0.13], "top", "البرغي السداسي الكبير يسار القضيب النحاسي الأول L1 لاستقبال كابل القدرة الرئيسي.", "قضيب نحاسي حي مكشوف 400V AC (L1)."),
        pin("rep_l1_out1", "L1 → VFD", "L1 OUT 1 — Phase L1 Tap to VFD-VJ R/L1", "مخرج توزيع الطور L1 نحو مغير السيرفو DELTA VFD-VJ", "HEATER_MOTOR", "AC_DRIVE", "MACHINE_FIELD", "400V AC Bus L1", [-0.28,0.72,0.11], "top", "جاهز لربط خط الطور L1 المتجه إلى R/L1 في DELTA VFD-VJ."),
        pin("rep_l1_out2", "L1 → KM", "L1 OUT 2 — Phase L1 Tap to KM1/KM2 & Control", "مخرج توزيع الطور L1 نحو كونتاكتورات السخانات KM1/KM2 والتحكم", "HEATER_MOTOR", "AC_DRIVE", "MACHINE_FIELD", "400V AC Bus L1", [0.64,0.72,0.11], "top", "جاهز لتغذية 1/L1 في KM1 و KM2 ومزود 220V (عبر قاطع فرعي)."),
        pin("rep_l2_in", "L2 IN", "L2 MAIN IN — Phase L2 Bar Incomer Bolt", "برغي الدخول الرئيسي للطور الثاني L2 (من مخرج DPX³ OUT L2)", "HEATER_MOTOR", "AC_DRIVE", "MACHINE_FIELD", "400V AC Bus L2", [1.14,0.24,0.23], "top", "البرغي السداسي الكبير يمين القضيب النحاسي الثاني L2 (بتوزيع متناوب مطابق للواقع).", "قضيب نحاسي حي مكشوف 400V AC (L2)."),
        pin("rep_l2_out1", "L2 → VFD", "L2 OUT 1 — Phase L2 Tap to VFD-VJ S/L2", "مخرج توزيع الطور L2 نحو مغير السيرفو DELTA VFD-VJ", "HEATER_MOTOR", "AC_DRIVE", "MACHINE_FIELD", "400V AC Bus L2", [-0.28,0.24,0.21], "top", "جاهز لربط خط الطور L2 المتجه إلى S/L2 في DELTA VFD-VJ."),
        pin("rep_l2_out2", "L2 → KM", "L2 OUT 2 — Phase L2 Tap to KM1/KM2 Heaters", "مخرج توزيع الطور L2 نحو 3/L2 في كونتاكتورات السخانات KM1/KM2", "HEATER_MOTOR", "AC_DRIVE", "MACHINE_FIELD", "400V AC Bus L2", [0.46,0.24,0.21], "top", "جاهز لتغذية 3/L2 في KM1 و KM2."),
        pin("rep_l3_in", "L3 IN", "L3 MAIN IN — Phase L3 Bar Incomer Bolt", "برغي الدخول الرئيسي للطور الثالث L3 (من مخرج DPX³ OUT L3)", "HEATER_MOTOR", "AC_DRIVE", "MACHINE_FIELD", "400V AC Bus L3", [-1.14,-0.24,0.33], "bottom", "البرغي السداسي الكبير يسار القضيب النحاسي الثالث L3.", "قضيب نحاسي حي مكشوف 400V AC (L3)."),
        pin("rep_l3_out1", "L3 → VFD", "L3 OUT 1 — Phase L3 Tap to VFD-VJ T/L3", "مخرج توزيع الطور L3 نحو مغير السيرفو DELTA VFD-VJ", "HEATER_MOTOR", "AC_DRIVE", "MACHINE_FIELD", "400V AC Bus L3", [-0.28,-0.24,0.31], "bottom", "جاهز لربط خط الطور L3 المتجه إلى T/L3 في DELTA VFD-VJ."),
        pin("rep_l3_out2", "L3 → KM", "L3 OUT 2 — Phase L3 Tap to KM1/KM2 Heaters", "مخرج توزيع الطور L3 نحو 5/L3 في كونتاكتورات السخانات KM1/KM2", "HEATER_MOTOR", "AC_DRIVE", "MACHINE_FIELD", "400V AC Bus L3", [0.64,-0.24,0.31], "bottom", "جاهز لتغذية 5/L3 في KM1 و KM2."),
        pin("rep_n_in", "N IN", "N MAIN IN — Neutral Bar Incomer Bolt", "برغي الدخول الرئيسي للحيادي N (من مخرج DPX³ OUT N)", "DC_GND", "AC_DRIVE", "MACHINE_FIELD", "230V AC Neutral Bus", [1.14,-0.72,0.43], "bottom", "البرغي السداسي الكبير يمين القضيب النحاسي الرابع (الحيادي N)."),
        pin("rep_n_out1", "N → CTRL", "N OUT 1 — Neutral Tap to LRS-350-24 & EK112T", "مخرج توزيع الحيادي N نحو مزود الطاقة LRS-350-24 ووحدة EK112T", "DC_GND", "AC_DRIVE", "MACHINE_FIELD", "230V AC Neutral Bus", [-0.46,-0.72,0.41], "bottom", "جاهز لتغذية الحيادي AC N لمزود LRS-350-24 ودائرة التحكم 220V."),
        pin("rep_n_out2", "N → KM", "N OUT 2 — Neutral Tap to KM1/KM2 Coils (A2)", "مخرج توزيع الحيادي N نحو ملفات الكونتاكتورات A2", "DC_GND", "AC_DRIVE", "MACHINE_FIELD", "230V AC Neutral Bus", [0.46,-0.72,0.41], "bottom", "جاهز لربط خط الحيادي المرجعي لملفات الكونتاكتورات والإنارة الداخلية."),
      ],
    },
    {
      id: "mold_star_heaters",
      name: "Bakelite Mold 380V 3-Phase Star (Étoile ★) Resistor Banks (2×3)",
      arabicTitle: "مجموعتا مقاومات قالب الباكيليت (نجمة ★ Étoile · 380V 3Ph)",
      zone: "خارج الخزانة — نصفي قالب الباكيليت الساخن (Moule Fixe & Moule Mobile)",
      circuitDomain: "STRONG_ELECTRIC",
      spec: "2 Independent 380V 3Ph Star (Y / Étoile) Banks: Groupe 1 (Moule Fixe ← KM1: R1a/R1b/R1c + ★) & Groupe 2 (Moule Mobile ← KM2: R2a/R2b/R2c + ★) · 165–185°C",
      notes: "على خلاف حقن البلاستيك ذي القالب البارد، يتطلب حقن الباكيليت قالباً ساخناً (165–185°C) لكي تتصلب المادة حرارياً. يحتوي القالب على نصفين، في كل نصف مجموعة من 3 مقاومات موصولة على شكل نجمة (Étoile ★): كل فاز من مخارج KM1 أو KM2 (2/T1، 4/T2، 6/T3) يدخل إلى طرف مقاومة، وتُربط الأطراف المقابلة للثلاث مقاومات معاً في قضيب نحاسي مشترك (Point Étoile ★) دون الحاجة للحيادي.",
      safetyWarning: "جهد 380V AC وحرارة سطحية عالية (185°C): افصل القاطع الرئيسي DPX³ 160 وتأكد من برودة القالب قبل فك أو قياس مقاومات النجمة (Ω).",
      roleInBakelite: "توليد حرارة متوازنة تماماً على نصفي القالب الثابت والمتحرك لتصلب الباكيليت؛ بينما يتم تسخين الفوهة والأسطوانة عبر أنابيب نحاسية بزيت ساخن من وحدة Chaudière خارجية مستقلة عن الخزانة.",
      dimensionsMm: "2 × (3× Cartridge/Band Heaters in Star Y · 380V 3Ph)",
      position: [-4.65,-5.06,0.26],
      size: [2.76,1.44,0.44],
      color: "#1e2430",
      accent: "#f97316",
      hardwareKind: "MOLD_STAR_HEATERS",
      pins: [
        pin("m1_u", "M1-U T1", "M1-U (T1) · Fixed Mold Star Resistor R1a (← KM1 2/T1)", "طور T1 للمقاومة الأولى R1a في نصف القالب الثابت (نجمة ★)", "HEATER_MOTOR", "COIL_IN", "CABINET_PACK", "380V 3Ph (220V Phase-★)", [-0.87,0.72,0.22], "top", "موصول مباشرة بمخرج KM1 2/T1؛ الطرف الثاني للمقاومة R1a مربوط بنقطة النجمة المشتركة ★1."),
        pin("m1_v", "M1-V T2", "M1-V (T2) · Fixed Mold Star Resistor R1b (← KM1 4/T2)", "طور T2 للمقاومة الثانية R1b في نصف القالب الثابت (نجمة ★)", "HEATER_MOTOR", "COIL_IN", "CABINET_PACK", "380V 3Ph (220V Phase-★)", [-0.65,0.72,0.22], "top", "موصول مباشرة بمخرج KM1 4/T2؛ الطرف الثاني للمقاومة R1b مربوط بنقطة النجمة المشتركة ★1."),
        pin("m1_w", "M1-W T3", "M1-W (T3) · Fixed Mold Star Resistor R1c (← KM1 6/T3)", "طور T3 للمقاومة الثالثة R1c في نصف القالب الثابت (نجمة ★)", "HEATER_MOTOR", "COIL_IN", "CABINET_PACK", "380V 3Ph (220V Phase-★)", [-0.43,0.72,0.22], "top", "موصول مباشرة بمخرج KM1 6/T3؛ قِس تساوي المقاومة بالأوم بين U/V/W للتحقق من عدم احتراق أي مقاومة."),
        pin("m2_u", "M2-U T1", "M2-U (T1) · Moving Mold Star Resistor R2a (← KM2 2/T1)", "طور T1 للمقاومة الأولى R2a في نصف القالب المتحرك (نجمة ★)", "HEATER_MOTOR", "COIL_IN", "CABINET_PACK", "380V 3Ph (220V Phase-★)", [0.21,0.72,0.22], "top", "موصول مباشرة بمخرج KM2 2/T1؛ الطرف الثاني للمقاومة R2a مربوط بنقطة النجمة المشتركة ★2."),
        pin("m2_v", "M2-V T2", "M2-V (T2) · Moving Mold Star Resistor R2b (← KM2 4/T2)", "طور T2 للمقاومة الثانية R2b في نصف القالب المتحرك (نجمة ★)", "HEATER_MOTOR", "COIL_IN", "CABINET_PACK", "380V 3Ph (220V Phase-★)", [0.43,0.72,0.22], "top", "موصول مباشرة بمخرج KM2 4/T2؛ الطرف الثاني للمقاومة R2b مربوط بنقطة النجمة المشتركة ★2."),
        pin("m2_w", "M2-W T3", "M2-W (T3) · Moving Mold Star Resistor R2c (← KM2 6/T3)", "طور T3 للمقاومة الثالثة R2c في نصف القالب المتحرك (نجمة ★)", "HEATER_MOTOR", "COIL_IN", "CABINET_PACK", "380V 3Ph (220V Phase-★)", [0.65,0.72,0.22], "top", "موصول مباشرة بمخرج KM2 6/T3؛ تأكد من إحكام ربط نقطة التجميع النجمية ★2 لمنع انحياز الجهد."),
      ],
    },
    {
      id: "billion_machine",
      name: "BILLION H 485/140 Direct Machine Field Harness (YV3–YV18 & Lube 220V)",
      arabicTitle: "عناصر آلة BILLION H 485/140 الميدانية (صمامات YV3–YV18 ومضخة التشحيم 220V)",
      zone: "خارج الخزانة — حزمة كابلات جسم الآلة (Direct Machine Harness)",
      circuitDomain: "CONTROL_WEAK",
      spec: "LS1–LS4 · B5 RPM · AD1/AD2 Rulers · TC K0± · BILLION Solenoids: Y00/YV3 · Y17/YV4 · Y01/YV8 · Y02/YV5 · Y03/YV11 · Y06/YV10 · Y14/YV18 · LUBE 220V (R3 ← OIL) · PRS 0-10V",
      notes: "يمثل هذا الشريط السفلي خارج جسم الخزانة حزم الكابلات الخارجة عبر الجلاندات المعدنية مباشرة إلى جسم آلة BILLION H 485/140 مطابقة لجدول مخارج الورشة: مفاتيح نهاية الشوط LS1–LS4، حساس سرعة البريمة B5، المساطر الخطية AD1/AD2، الثيرموكبل K0±، ملفات الصمامات الهيدروليكية BILLION (YV3–YV18)، مضخة التشحيم المركزي 220V AC (من EK112T R3 ← OIL)، وحساس الضغط PRS.",
      safetyWarning: "قاعدة السلامة (دليل ص 9): جميع مفاتيح نهاية الشوط LS1–LS4 تتصل مباشرة بمرابط X00/X01/X15؛ كما يحمل طرف LUBE 220V جهداً متناوباً 220V AC من EK112T R3.",
      roleInBakelite: "يوفر التتبع المغلق الكامل للإشارة من الحساسات على جسم الآلة إلى المعالج MC600AM، ومنه إلى ملفات الصمامات الهيدروليكية BILLION (YV3–YV18) وإلى مضخة التشحيم المركزي 220V AC عبر EK112T.",
      dimensionsMm: "External Cabinet Bottom Cable-Gland Manifold (19 Field Channels)",
      position: [3.85,-4.68,0.24],
      size: [13.8,0.72,0.42],
      color: "#1e293b",
      accent: "#38bdf8",
      hardwareKind: "MACHINE_FIELD",
      pins: [
        pin("bm_ls1", "X00 LS1", "X00 · LS1 Front Safety Door Limit Switch", "مفتاح نهاية الشوط للباب الأمامي LS1 (مباشرة إلى X00)", "IN_NPN", "INPUT", "CABINET_PACK", "0V Active (XCOM)", [-6.36,0.36,0.22], "top", "مفتاح ميكانيكي مباشر على سكة الباب الأمامي؛ يُغلق نحو XCOM عند إغلاق الباب بالكامل.", "دائرة سلامة حرجة — افحص الذراع والتلامس دورياً ولا تقم بقصره مطلقاً."),
        pin("bm_ls3", "X01 LS3", "X01 · LS3 Front Safety Door Redundant Switch", "مفتاح نهاية الشوط الثاني للباب الأمامي LS3 (مباشرة إلى X01)", "IN_NPN", "INPUT", "CABINET_PACK", "0V Active (XCOM)", [-5.66,0.36,0.22], "top", "القناة المزدوجة للتحقق من إغلاق الباب الأمامي؛ أي تباين > 2s مع LS1 يطلق إنذار Fault of Safe Door."),
        pin("bm_ls24", "X15 LS2/4", "X15 · LS2/LS4 Rear Safety Door Limit Switches", "مفتاحا نهاية الشوط للباب الخلفي LS2/LS4 (مباشرة إلى X15)", "IN_NPN", "INPUT", "CABINET_PACK", "0V Active (XCOM)", [-4.96,0.36,0.22], "top", "يوقفان المحرك الهيدروليكي والدورة فوراً عند فتح الباب الخلفي لآلة BILLION."),
        pin("bm_b5_rpm", "X05 B5", "X05 · B5 Inductive Screw RPM Sensor", "حساس سرعة دوران البريمة الحثي B5 (مباشرة إلى X05)", "IN_NPN", "INPUT", "CABINET_PACK", "0V / 24V NPN Pulse", [-4.26,0.36,0.22], "top", "مثبّت أمام ترس البريمة بفجوة هوائية 1.5–2.5mm؛ يرسل نبضات عدّ الدوران إلى X05."),
        pin("bm_ref", "REF+ +5V", "REF+ · Linear Rulers +5V/+10V Excitation", "التغذية المرجعية الموجبة للمساطر الخطية (من طرف 01 REF+)", "DC_POS", "SUPPLY", "CABINET_PACK", "+5V / +10V Ref", [-3.48,0.36,0.22], "top", "يغذي الطرف العلوي للمساطر المقاومية الخطية (动模 للقالب و 螺杆 للبريمة) بكابل محصّن."),
        pin("bm_ad1", "AD1 MOLD", "AD1 · Mold Linear Ruler 动模 Wiper", "إشارة مسطرة موضع القالب 动模 (مباشرة إلى 02 AD1)", "ANALOG_IN", "ANALOG", "CABINET_PACK", "0–10V Linear Wiper", [-2.78,0.36,0.22], "top", "تحدد موضع الفتح/الإغلاق ونقطة التحول من الضغط المنخفض Y16 إلى القفل العالي Y17 (YV4) بدقة 0.015mm."),
        pin("bm_ad2", "AD2 SCREW", "AD2 · Screw Linear Ruler 螺杆 Wiper", "إشارة مسطرة موضع البريمة 螺杆 (مباشرة إلى 03 AD2)", "ANALOG_IN", "ANALOG", "CABINET_PACK", "0–10V Linear Wiper", [-2.08,0.36,0.22], "top", "تقيس شوط الحقن ومستوى جرعة الباكيليت (Cushion / Charge Stroke) لحظياً."),
        pin("bm_adg", "ADG 0V", "ADG · Linear Rulers Analog Ground", "مرجع الصفر التماثلي المعزول للمساطر (إلى طرف 08 ADG)", "DC_GND", "SUPPLY", "CABINET_PACK", "0V Analog Ref", [-1.38,0.36,0.22], "top", "يُوصل مع درع المساطر بطرف 08 ADG دون خلطه بأرضي المحركات لمنع اهتزاز القراءة."),
        pin("bm_k0_pos", "K0+ TC+", "K0+ · Thermocouple K0 Positive (+ Chromel)", "القطب الموجب (+) للمزدوجة الحرارية K0 (قالب الباكيليت)", "THERMOCOUPLE", "ANALOG", "CABINET_PACK", "+0–45 mV (K-Type)", [-0.62,0.36,0.22], "top", "كابل تعويض حراري مجدول ومحصّن من حساس K0 على القالب مباشرة إلى برغي K0+ أسفل MC600AM."),
        pin("bm_k0_neg", "K0- TC-", "K0- · Thermocouple K0 Negative (- Alumel)", "القطب السالب (-) للمزدوجة الحرارية K0", "THERMOCOUPLE", "ANALOG", "CABINET_PACK", "0 mV Ref (K-Type)", [0.08,0.36,0.22], "top", "الطرف الراجع للمزدوجة الحرارية K0؛ عكس القطبية يسبب انخفاض القراءة كلما ارتفعت الحرارة!"),
        pin("bm_yv00", "Y00/YV3 CLOSE", "Y00 / YV3 · Fermeture moule (Mold Close Solenoid)", "ملف الصمام الهيدروليكي BILLION YV3 لإغلاق القالب (من Y00 في MC600AM)", "OUT_24V", "COIL_IN", "CABINET_PACK", "24V DC Solenoid (~1.2A)", [0.88,0.36,0.22], "top", "جدول الورشة: Y00 ↔ YV3 (Fermeture moule). تأكد من سلامة دايود الإخماد وعدم التصاق المكبس."),
        pin("bm_yv17", "Y17/YV4 LOCK", "Y17 / YV4 · Verrouillage moule 140T (HP Lock Solenoid)", "ملف الصمام الهيدروليكي BILLION YV4 لقفل القالب 140 طن (من Y17 في MC600AM)", "OUT_24V", "COIL_IN", "CABINET_PACK", "24V DC Solenoid (~1.2A)", [1.51,0.36,0.22], "top", "جدول الورشة: Y17 ↔ YV4 (Verrouillage moule) مع مراقبة مانوستات BP03."),
        pin("bm_yv01", "Y01/YV8 ADV", "Y01 / YV8 · Avance groupe injecteur (Nozzle Adv Solenoid)", "ملف الصمام الهيدروليكي BILLION YV8 لتقدم وحدة الحقن (من Y01 في MC600AM)", "OUT_24V", "COIL_IN", "CABINET_PACK", "24V DC Solenoid (~1.2A)", [2.14,0.36,0.22], "top", "جدول الورشة: Y01 ↔ YV8 (Avance groupe injecteur)؛ وتراجعها عبر Y05 ↔ YV9."),
        pin("bm_yv02", "Y02/YV5 INJ", "Y02 / YV5 · Injection (Bakelite Inject Solenoid + YV5-1)", "ملف الصمام الهيدروليكي BILLION YV5 لحقن الباكيليت (من Y02 في MC600AM)", "OUT_24V", "COIL_IN", "CABINET_PACK", "24V DC Solenoid (~1.2A)", [2.77,0.36,0.22], "top", "جدول الورشة: Y02 ↔ YV5 (Injection) و YV5-1 (Injection grande vitesse) تحت تحكم VFD-VJ."),
        pin("bm_yv03", "Y03/YV11 VIS", "Y03 / YV11 · Rotation vis (Screw Feed/Charge Solenoid)", "ملف الصمام الهيدروليكي BILLION YV11 لدوران البريمة والتعبئة (من Y03 في MC600AM)", "OUT_24V", "COIL_IN", "CABINET_PACK", "24V DC Solenoid (~1.2A)", [3.4,0.36,0.22], "top", "جدول الورشة: Y03 ↔ YV11 (Rotation vis) مع الضغط العكسي ±P2 ومراقبة نبضات B5 (X05)."),
        pin("bm_yv06", "Y06/YV10 OPEN", "Y06-Y14 / YV10 · Ouverture moule (Mold Open Solenoid)", "ملف الصمام الهيدروليكي BILLION YV10 لفتح القالب (من Y06-Y14 في MC600AM)", "OUT_24V", "COIL_IN", "CABINET_PACK", "24V DC Solenoid (~1.2A)", [4.03,0.36,0.22], "top", "جدول الورشة: Y06-Y14 ↔ YV10 (Ouverture moule) لفتح ركبة V بعد فك القفل YV18."),
        pin("bm_yv18", "Y14/YV18 DEV", "Y14 / YV18 · Déverrouillage (Unlock Main Cylinder Solenoid)", "ملف الصمام الهيدروليكي BILLION YV18 لفك القفل (من Y14 في MC600AM)", "OUT_24V", "COIL_IN", "CABINET_PACK", "24V DC Solenoid (~1.2A)", [4.66,0.36,0.22], "top", "جدول الورشة: Y14 ↔ YV18 (Déverrouillage) يسحب الأسطوانة الكبيرة أولاً قبل انثناء الركبة أثناء التنفيس أو الفتح."),
        pin("bm_lube_pump", "R3/OIL LUBE", "R3 / OIL · Pompe de Graissage Centralisée 3L (220V AC ← EK112T R3)", "مضخة التشحيم المركزي 3L (220V AC) — تغذية من EK112T R3 بأمر MC600AM OIL", "HEATER_MOTOR", "AC_DRIVE", "CABINET_PACK", "220V AC 50Hz (3L Pump)", [5.51,0.36,0.22], "top", "تُغذّى بجهد 220V AC من مخرج الريليه R3 في EK112T عند تفعيل أمر التشحيم OIL (عبر X07)، وتضخ زيت Mobil Vactra 3 إلى مفاصل ركبة V تحت مراقبة عوامة المستوى X10 وحساس الضغط X11.", "خطر صعق كهربائي 220V AC داخل علبة توصيل مضخة التشحيم (Domino + Relay + Micro-switch 83106)."),
        pin("bm_prs", "PRS 0-10V", "PRS · Manifold Oil Pressure Transducer (BP01/BP02/BP03 → VFD-VJ)", "حساس ضغط الزيت الهيدروليكي PRS ومراقبة BP01/BP02/BP03 (إلى VFD-VJ)", "ANALOG_IN", "ANALOG", "CABINET_PACK", "0–10V / 0–250 Bar", [6.36,0.36,0.22], "top", "مثبّت على مجمع الزيت الرئيسي بجانب مانوستاتات BP01 (ضغط عام)، BP02 (gava)، و BP03 (قفل) ويرسل إشارة PID إلى VFD-VJ.", "انقطاع كابل PRS يسبب فقدان حلقة PID للضغط وارتفاع الضغط الهيدروليكي فجأة."),
      ],
    },
  ],
  wires: [
    wire("w_p1", "W-01", "W-01: +V(1) +24V Yellow → MC600AM POWER", ["lrs350_24","lrs_vpos_1"], ["mc600am","mc_24v"], "#facc15", "POWER", "+24V DC (Yellow)", 1, [1,2,3,4,5,6], 0.14, 0, "LRS_TO_UPPER_TRUNK", "التغذية الرئيسية +24V DC (السلك الأصفر من الطرف +V 1 في MEAN WELL LRS-350-24) إلى مقبس POWER العلوي لـ MC600AM.", "قِس الجهد بين +V و -V على LRS-350-24؛ يجب أن يثبت عند 24.0V DC مع إضاءة LED الأخضر (DC OK)."),
    wire("w_p2", "W-02", "W-02: -V(1) 24VG Gray → MC600AM POWER", ["lrs350_24","lrs_vneg_1"], ["mc600am","mc_24vg"], "#94a3b8", "POWER", "0V DC (Gray)", 1, [1,2,3,4,5,6], 0.02, 0, "LRS_TO_UPPER_TRUNK", "خط السالب المرجعي -V (السلك الرمادي) بين MEAN WELL LRS-350-24 وطرف 24VG في البطاقة الأم MC600AM.", "تحقق من مقاومة الاستمرارية (<0.5Ω) بين -V في LRS-350-24 و 24VG في MC600AM."),
    wire("w_s1", "W-03", "W-03: +V(2) +24V → MC600AM Left +24V Rail", ["lrs350_24","lrs_vpos_2"], ["mc600am","mc_left_24v"], "#fde047", "POWER", "+24V DC (Yellow)", 1, [1,2,3,4,5,6], 0.08, 1, "LRS_TO_LEFT_BARRIER", "توزيع +24V DC من +V 2 في LRS-350-24 إلى قضيب التغذية العلوي (+24V) في الشريط الأيسر لـ MC600AM.", "انقطاع هذا الخط أو قصره يوقف حساس البريمة B5 ويطلق إنذار Short Circuit of Input Terminal."),
    wire("w_s2", "W-04", "W-04: -V(2) 0V → MC600AM XCOM Common Rail", ["lrs350_24","lrs_vneg_2"], ["mc600am","mc_xcom_1"], "#64748b", "POWER", "0V DC (XCOM Gray)", 1, [1,2,3,4,5,6], -0.06, 1, "LRS_TO_LEFT_BARRIER", "خط السالب المرجعي -V 2 (سلك رمادي) المغذي لقضبان XCOM المشتركة على الجانب الأيسر لـ MC600AM.", "انفصال XCOM يعطل قراءة مفاتيح نهاية الشوط LS1–LS4 وحساس البريمة B5 دفعة واحدة."),
    wire("w_ek_pwr", "W-05", "W-05: +V(3) +24V → EK112T +24V", ["lrs350_24","lrs_vpos_3"], ["ek112t","ek_24v"], "#facc15", "POWER", "+24V DC (Yellow)", 1, [1,2,3,4,5,6], 0.12, 1, "LRS_TO_EK_TRUNK", "تغذية +24V DC من الطرف +V 3 في LRS-350-24 إلى وحدة العزل والريليهات EK112T (تضيء مؤشر POW).", "إذا انطفأ مصباح POW على واجهة EK112T افحص جهد +24V/24VG وتأكد من سلامة LRS-350-24."),
    wire("w_ek_24vg", "W-06", "W-06: -V(3) 24VG → EK112T 24VG", ["lrs350_24","lrs_vneg_3"], ["ek112t","ek_24vg"], "#94a3b8", "POWER", "0V DC Return (Gray)", 1, [1,2,3,4,5,6], 0.04, 1, "LRS_TO_EK_TRUNK", "خط السالب المرجعي 24VG من الطرف -V 3 في LRS-350-24 لإغلاق دائرة تغذية EK112T.", "انقطاع 24VG يطفئ مؤشر POW ويعطل كامل صف الريليهات X00–X10."),
    wire("w_ek_ac_l", "W-07", "W-07: 220V AC Live (L) → EK112T HV L", ["lrs350_24","lrs_ac_l"], ["ek112t","ek_ac_l"], "#dc2626", "PROP_POWER", "220V AC Live (L)", 1, [1,2,3,4,5,6], -0.06, 0, "LRS_TO_EK_TRUNK", "خط الطور 220V AC (相线/L) المغذي لتلامسات مخارج الجهد العالي R0–R3 في وحدة العزل EK112T.", "⚠ جهد مميت 220V AC: قس الجهد بين L و N باستخدام مقياس CAT III مع الالتزام بـ LOTO."),
    wire("w_ek_ac_n", "W-08", "W-08: 220V AC Neutral (N) → EK112T HV N", ["lrs350_24","lrs_ac_n"], ["ek112t","ek_ac_n"], "#3b82f6", "PROP_POWER", "220V AC Neutral (N)", 1, [1,2,3,4,5,6], -0.14, 0, "LRS_TO_EK_TRUNK", "خط الحيادي 220V AC (零线/N) المرجعي لدائرة الجهد العالي داخل وحدة EK112T.", "تأكد من عزل الحيادي N تماماً عن خطوط الصفر 24VG و ADG."),
    wire("w_t0_cmd", "W-09", "W-09: MC600AM T0 → EK112T X00 (Fixed Mold Heat → R1/KM1)", ["mc600am","mc_t0"], ["ek112t","ek_y00"], "#fb7185", "PROP_POWER", "24V Opto Cmd", 1, [1,2,3,4,5,6], 0.25, 2, "MC_BOTTOM_TO_EK_X", "الربط الفعلي بالورشة: مخرج التسخين T0 أسفل يمين MC600AM → مدخل X00 في EK112T لتفعيل T00 وريليه 220V AC R1 لكونتاكتور القالب الثابت KM1.", "تحقق من إضاءة مؤشر X00 على واجهة EK112T عند طلب تسخين نصف القالب الثابت."),
    wire("w_t1_cmd", "W-73", "W-73: MC600AM T1 → EK112T X01 (Zone 1 → T01 24V NPN)", ["mc600am","mc_t1"], ["ek112t","ek_y01"], "#f43f5e", "PROP_POWER", "24V Opto Cmd", 1, [1,2,3,4,5,6], 0.2, 2, "MC_BOTTOM_TO_EK_X", "الربط الفعلي بالورشة: مخرج التسخين T1 أسفل يمين MC600AM → مدخل X01 في EK112T (يقود مخرج 24V NPN T01).", "افحص استمرارية الخط بين T1 في MC600AM والطرف X01 أسفل EK112T."),
    wire("w_t2_cmd", "W-74", "W-74: MC600AM T2 → EK112T X02 (Zone 2 → T02 24V NPN)", ["mc600am","mc_t2"], ["ek112t","ek_y02"], "#fb923c", "PROP_POWER", "24V Opto Cmd", 1, [1,2,3,4,5,6], 0.15, 2, "MC_BOTTOM_TO_EK_X", "الربط الفعلي بالورشة: مخرج التسخين T2 أسفل يمين MC600AM → مدخل X02 في EK112T (يقود مخرج 24V NPN T02).", "تحقق من إضاءة LED X02 على واجهة EK112T عند تفعيل منطقة التسخين الثانية."),
    wire("w_t3_cmd", "W-10", "W-10: MC600AM T3 → EK112T X03 (Moving Mold Heat → R2/KM2)", ["mc600am","mc_t3"], ["ek112t","ek_y03"], "#f97316", "PROP_POWER", "24V Opto Cmd", 1, [1,2,3,4,5,6], 0.1, 2, "MC_BOTTOM_TO_EK_X", "الربط الفعلي بالورشة: مخرج تسخين القالب المتحرك T3 أسفل يمين MC600AM → مدخل X03 في EK112T لتفعيل T03 وريليه R2 لكونتاكتور KM2.", "يُفصل تلقائياً عند تجاوز حرارة القالب أو عند انقطاع الثيرموكبل K0±."),
    wire("w_t4_cmd", "W-75", "W-75: MC600AM T4 → EK112T X04 (Zone 4 → T04 24V NPN)", ["mc600am","mc_t4"], ["ek112t","ek_y16"], "#f59e0b", "PROP_POWER", "24V Opto Cmd", 1, [1,2,3,4,5,6], 0.05, 2, "MC_BOTTOM_TO_EK_X", "الربط الفعلي بالورشة: مخرج التسخين T4 أسفل يمين MC600AM → مدخل X04 في EK112T (يقود مخرج 24V NPN T04).", "تأكد من وصول إشارة 24V Opto من T4 إلى X04 عند تفعيل المنطقة الرابعة."),
    wire("w_t5_cmd", "W-76", "W-76: MC600AM T5 → EK112T X05 (Zone 5 → T05 24V NPN)", ["mc600am","mc_t5"], ["ek112t","ek_y17"], "#eab308", "PROP_POWER", "24V Opto Cmd", 1, [1,2,3,4,5,6], 0, 2, "MC_BOTTOM_TO_EK_X", "الربط الفعلي بالورشة: مخرج التسخين T5 أسفل يمين MC600AM → مدخل X05 في EK112T (يقود مخرج 24V NPN T05).", "افحص استجابة قناة X05 ومخرجها T05 في وحدة العزل EK112T."),
    wire("w_m_to_ek", "W-77", "W-77: MC600AM M (Motor Run) → EK112T X06 (→ T06/R0 VFD-VJ)", ["mc600am","mc_motor_m"], ["ek112t","ek_y06"], "#84cc16", "PROP_POWER", "24V Opto Cmd", 1, [1,2,3,4,5,6], -0.05, 3, "MC_BOTTOM_TO_EK_X", "الربط الفعلي بالورشة: يذهب أمر تشغيل المحرك M من أسفل يمين MC600AM إلى X06 في EK112T (وليس مباشرةً إلى DELTA VFD-VJ) لتمريره معزولاً عبر T06/R0 إلى مغير التردد.", "تأكد من إضاءة مؤشر X06 على EK112T عند الضغط على تشغيل المحرك قبل فحص MI1/RUN على VFD-VJ."),
    wire("w_oil_to_ek", "W-78", "W-78: MC600AM OIL → EK112T X07 (→ R3 220V Pompe de Graissage)", ["mc600am","mc_oil"], ["ek112t","ek_x07"], "#10b981", "PROP_POWER", "24V Opto Cmd", 5, [1,5,6], -0.1, 3, "MC_BOTTOM_TO_EK_X", "الربط الفعلي بالورشة: مخرج التشحيم المركزي OIL أسفل يمين MC600AM → مدخل X07 في EK112T لإغلاق ريليه الجهد العالي R3 (220V AC) وتغذية مضخة التشحيم المركزي 3L.", "عند الضغط على زر التشحيم اليدوي (Lubrication) يجب أن يضيء LED X07 على EK112T ويخرج 220V AC من R3."),
    wire("w_delta_to_ek", "W-79", "W-79: MC600AM Δ → EK112T X08 (HV Relay Group R0–R3)", ["mc600am","mc_delta"], ["ek112t","ek_x08"], "#14b8a6", "PROP_POWER", "24V Opto Cmd", 1, [1], -0.15, 3, "MC_BOTTOM_TO_EK_X", "الربط الفعلي بالورشة: مخرج Δ أسفل يمين MC600AM → مدخل X08 في EK112T ضمن قنوات X07–X10 القائدة لمخارج 220V AC (R0–R3).", "تحقق من وصول الإشارة إلى X08 في حال استخدام مرحّل إقلاع إضافي."),
    wire("w_star_to_ek", "W-80", "W-80: MC600AM Y → EK112T X09 (HV Relay Group R0–R3)", ["mc600am","mc_star"], ["ek112t","ek_x09"], "#06b6d4", "PROP_POWER", "24V Opto Cmd", 1, [1], -0.2, 3, "MC_BOTTOM_TO_EK_X", "الربط الفعلي بالورشة: مخرج Y أسفل يمين MC600AM → مدخل X09 في EK112T ضمن قنوات X07–X10 القائدة لمخارج 220V AC (R0–R3).", "افحص استمرارية الخط بين Y أسفل MC600AM ومدخل X09 في EK112T."),
    wire("w_nc_to_ek", "W-81", "W-81: MC600AM NC → EK112T X10 (Red-LED Channel)", ["mc600am","mc_nc"], ["ek112t","ek_x10"], "#ef4444", "PROP_POWER", "24V Opto Cmd", 1, [1], -0.25, 3, "MC_BOTTOM_TO_EK_X", "الربط الفعلي بالورشة: الطرف NC أسفل يمين MC600AM → مدخل X10 (ذو المؤشر الأحمر) في EK112T ضمن قنوات X07–X10.", "مؤشر X10 الأحمر يميّز آخر قناة ريليه على واجهة EK112T."),
    wire("w_ac_drive", "W-11", "W-11: EK112T R0 → VFD-VJ 220V Interlock", ["ek112t","ek_ac_out"], ["power_valves","pv_ac_drive"], "#e11d48", "PROP_POWER", "220V AC Interlock", 1, [1,2,3,4,5,6], 0, 3, "STRONG_POWER_BRIDGE", "مخرج العزل 220V AC (R0) من EK112T عبر الحاجز الكهرومغناطيسي EMC لتمكين دائرة قدرة السيرفو DELTA VFD-VJ.", "افحص تلامس R0 في EK112T عند عدم استجابة مغير التردد لأمر الإقلاع."),
    wire("w_km1_a1", "W-12", "W-12: EK112T R1 → KM1 Barrel Contactor A1", ["ek112t","ek_r1"], ["heater_contactors","km1_a1"], "#ef4444", "PROP_POWER", "220V AC Coil Drive", 1, [1,2,3,4,5,6], 0.1, 3, "EK_TO_CONTACTOR_TRUNK", "أمر 220V AC المعزول من مخرج R1 في EK112T إلى ملف A1 للكونتاكتور الرئيسي لسخانات الأسطوانة KM1.", "قِس 220V AC بين A1 و A2 على KM1؛ غياب الجهد رغم تفعيل T0 يشير لتلف ريليه R1 في EK112T."),
    wire("w_km2_a1", "W-13", "W-13: EK112T R2 → KM2 Mold Contactor A1", ["ek112t","ek_r2"], ["heater_contactors","km2_a1"], "#fb923c", "PROP_POWER", "220V AC Coil Drive", 1, [1,2,3,4,5,6], -0.06, 3, "EK_TO_CONTACTOR_TRUNK", "أمر 220V AC المعزول من مخرج R2 في EK112T إلى ملف A1 للكونتاكتور الرئيسي لسخانات قالب الباكيليت KM2.", "تأكد من انجذاب المؤشر الميكانيكي في KM2 وسلامة تلامسات القدرة T1–T3 نحو القالب."),
    wire("w_km1_a2", "W-14", "W-14: AC Neutral (N) → KM1 Coil A2", ["lrs350_24","lrs_ac_n"], ["heater_contactors","km1_a2"], "#2563eb", "PROP_POWER", "220V AC Neutral", 1, [1,2,3,4,5,6], 0.08, 0, "LRS_TO_CONTACTOR_DIRECT", "خط الحيادي 220V AC (سلك أزرق) المكمل لدائرة ملف الكونتاكتور الرئيسي KM1 (A2).", "انقطاع الحيادي A2 يمنع انجذاب KM1 حتى مع وصول 220V على الطرف A1."),
    wire("w_km2_a2", "W-15", "W-15: AC Neutral (N) → KM2 Coil A2", ["lrs350_24","lrs_ac_n"], ["heater_contactors","km2_a2"], "#60a5fa", "PROP_POWER", "220V AC Neutral", 1, [1,2,3,4,5,6], -0.06, 0, "LRS_TO_CONTACTOR_DIRECT", "خط الحيادي 220V AC المكمل لدائرة ملف الكونتاكتور الرئيسي لسخانات القالب KM2 (A2).", "تحقق من إحكام ربط جسر الحيادي بين A2 في KM1 و A2 في KM2."),
    wire("w_x27", "W-16", "W-16: VFD-VJ Fault Relay (RA/RC) → X27", ["power_valves","pv_ol"], ["mc600am","mc_x27"], "#f59e0b", "INPUT_X", "0V Fault Trip", 1, [1,2,3,4,5,6], -0.06, 2, "OVERLOAD_RETURN_TRUNK", "حلقة حماية محرك السيرفو (RA/RC في DELTA VFD-VJ → X27) لإيقاف الدورة فوراً عند زيادة الحمل أو عطل السيرفو.", "عند ظهور إنذار Motor Malfunction اقرأ رمز الخطأ على شاشة VFD-VJ قبل الضغط على RESET."),
    wire("w_can_h", "W-17", "W-17: CAN High (CAH) MC600AM ↔ VFD-VJ", ["mc600am","mc_cah"], ["power_valves","pv_can"], "#10b981", "PROP_POWER", "CAN_H Differential", 1, [1,2,3,4,5,6], 0.08, 1, "CAN_SERVO_BRIDGE", "خط CAN High (CAH) ضمن الزوج المجدول للاتصال الرقمي CANopen بين MC600AM و DELTA VFD-VJ.", "تأكد من وميض L/A IN و L/A OUT ومقاومة الإنهاء ~60Ω بين CAH و CAL عند فصل التغذية."),
    wire("w_can_l", "W-18", "W-18: CAN Low (CAL) MC600AM ↔ VFD-VJ", ["mc600am","mc_cal"], ["power_valves","pv_can"], "#34d399", "PROP_POWER", "CAN_L Differential", 1, [1,2,3,4,5,6], -0.06, 1, "CAN_SERVO_BRIDGE", "خط CAN Low (CAL) المكمل للزوج التفاضلي السريع بين MC600AM و DELTA VFD-VJ.", "عكس CAH/CAL يوقف اتصال السيرفو فوراً ويطفئ مؤشر L/A IN على VFD-VJ."),
    wire("w_x00", "W-19", "W-19: Machine LS1 Front Door 1 → X00", ["billion_machine","bm_ls1"], ["mc600am","mc_x00"], "#eab308", "INPUT_X", "0V Active (LS1)", 2, [2,3,4,5], 0.14, 2, "MACHINE_TO_LEFT_X", "ربط مباشر من مفتاح نهاية الشوط للباب الأمامي LS1 على جسم آلة BILLION إلى المدخل X00 في MC600AM.", "يجب أن تتطابق حالة X00 و X01 معاً وإلا يصدر إنذار Fault of Safe Door بعد ثانيتين."),
    wire("w_x01", "W-20", "W-20: Machine LS3 Front Door 2 → X01", ["billion_machine","bm_ls3"], ["mc600am","mc_x01"], "#fde047", "INPUT_X", "0V Active (LS3)", 2, [2,3,4,5], 0.05, 2, "MACHINE_TO_LEFT_X", "ربط مباشر من مفتاح نهاية الشوط الثاني LS3 للباب الأمامي إلى X01 للتحقق المزدوج (Mode 1).", "تحقق من إضاءة مؤشري LED لـ X00 و X01 معاً على واجهة MC600AM وفي صفحة Input Check 1."),
    wire("w_x15", "W-21", "W-21: Machine LS2/4 Rear Door → X15", ["billion_machine","bm_ls24"], ["mc600am","mc_x15"], "#ca8a04", "INPUT_X", "0V Active (LS2/4)", 2, [2,3,4,5], -0.04, 2, "MACHINE_TO_LEFT_X", "ربط مباشر من مفتاحي نهاية الشوط للباب الخلفي LS2/LS4 إلى المدخل X15 لحماية المحرك والدورة.", "فتح الباب الخلفي يطلق إنذار Rear Safe Door Unclosed ويوقف مضخة السيرفو."),
    wire("w_x05", "W-22", "W-22: Machine B5 Screw RPM → X05", ["billion_machine","bm_b5_rpm"], ["mc600am","mc_x05"], "#f97316", "INPUT_X", "0V / 24V NPN Pulse", 5, [5], -0.13, 2, "MACHINE_TO_LEFT_X", "ربط مباشر لنبضات حساس سرعة دوران البريمة B5 على جسم الآلة إلى المدخل X05.", "اضبط عدد أسنان الترس في Feed Single Ring Teeth Number وتأكد من المسافة 1.5–2.5mm."),
    wire("w_ref_pos", "W-23", "W-23: Machine Rulers REF+ → 01 REF+", ["billion_machine","bm_ref"], ["mc600am","mc_ref"], "#fb923c", "ANALOG_TEMP", "+5V / +10V Ref", 2, [2,3,4,5,6], 0.14, 1, "MACHINE_TO_UPPER_RULER", "خط التغذية المرجعية الموجبة REF+ (طرف 01) المغذي لمساطر الموضع الخطية 动模 و 螺杆 على جسم الآلة.", "تحقق من ثبات جهد REF+ بالنسبة لـ ADG لمنع انجراف قراءات شوط القالب والبريمة."),
    wire("w_ad1", "W-24", "W-24: Mold Linear Ruler 动模 → 02 AD1", ["billion_machine","bm_ad1"], ["mc600am","mc_ad1"], "#06b6d4", "ANALOG_TEMP", "0–10V (V1/V2)", 2, [2,3,4,5,6], 0.04, 1, "MACHINE_TO_UPPER_RULER", "إشارة مسطرة موضع القالب الخطية (动模) من جسم آلة BILLION مباشرة إلى الطرف 02 AD1 في أعلى يسار MC600AM.", "نفّذ تصفير المسطرة (Set Zero ص 69) بعد كل تعديل ميكانيكي لسمك القالب."),
    wire("w_ad2", "W-25", "W-25: Screw Linear Ruler 螺杆 → 03 AD2", ["billion_machine","bm_ad2"], ["mc600am","mc_ad2"], "#22d3ee", "ANALOG_TEMP", "0–10V (V1/V2)", 4, [2,3,4,5,6], -0.06, 1, "MACHINE_TO_UPPER_RULER", "إشارة مسطرة شوط البريمة الخطية (螺杆) من وحدة الحقن مباشرة إلى الطرف 03 AD2 في MC600AM.", "تراقب شوط الحقن ومقدار وسادة الباكيليت (Cushion) ونهاية التعبئة Y03."),
    wire("w_adg", "W-26", "W-26: Machine Rulers ADG → 08 ADG", ["billion_machine","bm_adg"], ["mc600am","mc_adg"], "#64748b", "ANALOG_TEMP", "0V Analog Ref", 2, [2,3,4,5,6], -0.16, 1, "MACHINE_TO_UPPER_RULER", "مرجع الصفر التماثلي المعزول ADG (طرف 08) لإغلاق دائرة المساطر الخطية 动模/螺杆 دون ضوضاء.", "يجب ألا يتشارك ADG مع خطوط قدرة المحرك؛ افحص المقاومة <0.5Ω نحو طرف 08."),
    wire("w_k0", "W-27", "W-27: Machine TC K0+ → MC600AM K0+", ["billion_machine","bm_k0_pos"], ["mc600am","mc_k0_pos"], "#fbbf24", "ANALOG_TEMP", "+0–45 mV (K-Type +)", 1, [1,2,3,4,5,6], 0.08, 2, "MACHINE_TO_BOTTOM_TC", "القطب الموجب (+) للمزدوجة الحرارية المحصّنة K0 من جسم الآلة مباشرة إلى البرغي K0+ أسفل MC600AM.", "يجب تأريض الدرع الخارجي (<4Ω). قراءة 999.9°C تعني انقطاع الثيرموكبل (TC Open)."),
    wire("w_k0_neg", "W-28", "W-28: Machine TC K0- → MC600AM K0-", ["billion_machine","bm_k0_neg"], ["mc600am","mc_k0_neg"], "#d97706", "ANALOG_TEMP", "0 mV Ref (K-Type -)", 1, [1,2,3,4,5,6], -0.06, 2, "MACHINE_TO_BOTTOM_TC", "القطب السالب (-) للمزدوجة الحرارية K0 الموصول بالبرغي K0- المجاور لـ K0+ أسفل MC600AM.", "تحقق من تطابق قطبية +/- وعدم عكس الكروميل/الألوميل عند تبديل الحساس."),
    wire("w_y00", "W-29", "W-29: MC600AM Y00 → BILLION YV3 (Fermeture moule)", ["mc600am","mc_y00"], ["billion_machine","bm_yv00"], "#38bdf8", "OUTPUT_Y", "24V DC Solenoid", 2, [2], 0.24, 3, "MC_Y_TO_MACHINE_YV", "جدول الورشة: مخرج إغلاق القالب Y00 في MC600AM → ملف الصمام الهيدروليكي BILLION YV3 (Fermeture moule).", "يعتمد على سلامة X00/X01/X15 وتراجع القاذف (X14) قبل التفعيل."),
    wire("w_y17", "W-31", "W-31: MC600AM Y17 → BILLION YV4 (Verrouillage 140T)", ["mc600am","mc_y17"], ["billion_machine","bm_yv17"], "#0284c7", "OUTPUT_Y", "24V DC Solenoid", 3, [3,4], 0.16, 3, "MC_Y_TO_MACHINE_YV", "جدول الورشة: مخرج قفل الضغط العالي Y17 في MC600AM → ملف الصمام BILLION YV4 (Verrouillage moule — 140 طن).", "تأكد من ضبط نقطة التحول على المسطرة 动模 AD1 ومن سلامة مانوستات القفل BP03."),
    wire("w_y01", "W-32", "W-32: MC600AM Y01 → BILLION YV8 (Avance groupe injecteur)", ["mc600am","mc_y01"], ["billion_machine","bm_yv01"], "#a855f7", "OUTPUT_Y", "24V DC Solenoid", 3, [3,4], 0.08, 3, "MC_Y_TO_MACHINE_YV", "جدول الورشة: مخرج تقدم وحدة الحقن Y01 في MC600AM → ملف الصمام BILLION YV8 (Avance groupe injecteur).", "يتحول للتقدم البطيء عند ملامسة مفتاح X06 لحماية فوهة القالب."),
    wire("w_y02", "W-33", "W-33: MC600AM Y02 → BILLION YV5 / YV5-1 (Injection)", ["mc600am","mc_y02"], ["billion_machine","bm_yv02"], "#ec4899", "OUTPUT_Y", "24V DC Solenoid", 4, [4], 0, 3, "MC_Y_TO_MACHINE_YV", "جدول الورشة: مخرج حقن الباكيليت Y02 في MC600AM → ملف الصمام BILLION YV5 (Injection / YV5-1 grande vitesse).", "لا يعمل الحقن إذا كانت حرارة نصفي القالب (KM1/KM2 ★) خارج المجال المضبوط."),
    wire("w_y03", "W-34", "W-34: MC600AM Y03 → BILLION YV11 (Rotation vis)", ["mc600am","mc_y03"], ["billion_machine","bm_yv03"], "#22c55e", "OUTPUT_Y", "24V DC Solenoid", 5, [5], -0.08, 3, "MC_Y_TO_MACHINE_YV", "جدول الورشة: مخرج دوران البريمة Y03 في MC600AM → ملف الصمام BILLION YV11 (Rotation vis) مع نبضات B5 (X05).", "تجاوز زمن Feed Limit دون وصول البريمة للموضع يطلق إنذار Feeding Not Done Within Fixed Time."),
    wire("w_y06", "W-35", "W-35: MC600AM Y06-Y14 → BILLION YV10 (Ouverture moule)", ["mc600am","mc_y06"], ["billion_machine","bm_yv06"], "#14b8a6", "OUTPUT_Y", "24V DC Solenoid", 6, [6], -0.16, 3, "MC_Y_TO_MACHINE_YV", "جدول الورشة: مخرج فتح القالب Y06-Y14 في MC600AM → ملف الصمام BILLION YV10 (Ouverture moule) بعد فك القفل YV18.", "في حال تلف مخرج Y06، يمكن تحويله برمجياً إلى Y26 من صفحة Standby ص 77."),
    wire("w_y14", "W-63", "W-63: MC600AM Y14 → BILLION YV18 (Déverrouillage)", ["mc600am","mc_y14"], ["billion_machine","bm_yv18"], "#f59e0b", "OUTPUT_Y", "24V DC Solenoid", 6, [4,6], -0.24, 4, "MC_Y_TO_MACHINE_YV", "جدول الورشة: مخرج فك القفل Y14 في MC600AM → ملف الصمام BILLION YV18 (Déverrouillage) لتراجع الأسطوانة الكبيرة قبل انثناء الركبة.", "تحقق من تفعيل Y14 (YV18) أولاً قبل Y06 (YV10) عند بدء التنفيس أو الفتح الكامل."),
    wire("w_p1_dac", "W-36", "W-36: +P1 Pressure Valve (+) → VFD-VJ", ["mc600am","mc_p1_pos"], ["power_valves","pv_p1"], "#c084fc", "PROP_POWER", "0–800mA + (10–20Ω)", 3, [2,3,4,5,6], 0.14, 3, "STRONG_PROP_BRIDGE", "القطب الموجب للتيار التناسبي للضغط الرئيسي (+P1) من MC600AM إلى AVI/P1 في DELTA VFD-VJ.", "عايِر جدول 10–160 Bar في صفحة Pressure Pre-Adjustment وقس الممانعة 10–20Ω."),
    wire("w_p1_neg", "W-37", "W-37: -P1 Return (-) → VFD-VJ ACM", ["mc600am","mc_p1_neg"], ["power_valves","pv_acm"], "#a855f7", "PROP_POWER", "0V Prop Return (-)", 3, [2,3,4,5,6], 0.21, 2, "STRONG_PROP_BRIDGE", "القطب السالب الراجع (-P1) المكمل لحلقة تيار الضغط الرئيسي نحو ACM في VFD-VJ.", "تأكد من إحكام ربط -P1 في الشريط الأيمن لـ MC600AM لمنع فقدان الضغط."),
    wire("w_f1_dac", "W-38", "W-38: +F1 Flow/Speed Valve (+) → VFD-VJ", ["mc600am","mc_f1_pos"], ["power_valves","pv_f1"], "#818cf8", "PROP_POWER", "0–800mA + (40Ω)", 3, [2,3,4,5,6], 0.04, 3, "STRONG_PROP_BRIDGE", "القطب الموجب للتيار التناسبي للتدفق والسرعة (+F1) نحو ACI/F1 للتحكم السلس في سرعات الحركة.", "المقاومة القياسية لملف التدفق 40Ω؛ تحقق من عدم وجود تقطع في السلك."),
    wire("w_f1_neg", "W-39", "W-39: -F1 Return (-) → VFD-VJ ACM", ["mc600am","mc_f1_neg"], ["power_valves","pv_acm"], "#6366f1", "PROP_POWER", "0V Prop Return (-)", 3, [2,3,4,5,6], -0.1, 2, "STRONG_PROP_BRIDGE", "القطب السالب الراجع (-F1) المكمل لحلقة تيار التدفق والسرعة نحو ACM في VFD-VJ.", "انقطاع -F1 يوقف حركة المحاور الهيدروليكية رغم وجود الضغط P1."),
    wire("w_p2_dac", "W-40", "W-40: +P2 Back-Pressure (+) → VFD-VJ", ["mc600am","mc_p2_pos"], ["power_valves","pv_p2"], "#f472b6", "PROP_POWER", "0–800mA + (12Ω)", 5, [5], -0.04, 3, "STRONG_PROP_BRIDGE", "القطب الموجب للصمام التناسبي للضغط العكسي (+P2) لدمك عجينة الباكيليت ومنع الفراغات الهوائية.", "عايِر جدول P2 (0–160 Bar، مقاومة الملف 12Ω قياسياً) من صفحة Back Pressure Pre-Adjustment."),
    wire("w_p2_neg", "W-41", "W-41: -P2 Return (-) → VFD-VJ ACM", ["mc600am","mc_p2_neg"], ["power_valves","pv_acm"], "#be185d", "PROP_POWER", "0V Prop Return (-)", 5, [5], -0.19, 2, "STRONG_PROP_BRIDGE", "القطب السالب الراجع (-P2) المكمل لحلقة الضغط العكسي أثناء التعبئة Y03.", "افحص استمرارية -P2 عند عدم استجابة الضغط العكسي (Contre-Pression)."),
    wire("w_lube_pump_220v", "W-42", "W-42: EK112T R3 (220V AC ← OIL/X07) → Pompe de Graissage 3L", ["ek112t","ek_r3"], ["billion_machine","bm_lube_pump"], "#10b981", "PROP_POWER", "220V AC 50Hz", 5, [1,5,6], 0, 4, "EK_R3_TO_LUBE_220V", "تغذية مضخة التشحيم المركزي الأوتوماتيكية 3L (Pompe de Graissage 220V AC) من مخرج الريليه المعزول R3 في EK112T عند استقبال إشارة OIL من MC600AM عبر X07.", "قِس 220V AC بين R3 و N (أو على الدومينو داخل علبة توصيل المضخة) أثناء نبضة التشحيم، وتأكد من ارتفاع الضغط على المانومتر إلى ~20–25 kg/cm²."),
    wire("w_prs_in", "W-46", "W-46: Manifold PRS Oil Pressure → VFD-VJ PS/PRS IN", ["billion_machine","bm_prs"], ["power_valves","pv_prs"], "#06b6d4", "ANALOG_TEMP", "0–10V PID Feedback", 3, [2,3,4,5,6], 0.08, 2, "MACHINE_TO_VFD_PRS", "كابل محصّن ينقل إشارة حساس ضغط الزيت الهيدروليكي PRS مباشرة من مجمع الآلة إلى طرف PS / PRS IN على المربط الأخضر الداخلي لـ DELTA VFD-VJ لإغلاق حلقة PID.", "قِس الجهد بين PS و ACM عند الضغط الصفري (~0.5V) وعند القفل 160 Bar (~6.4V) وتأكد من سلامة الدرع."),
    wire("w_mi1_run", "W-47", "W-47: EK112T T06 (← X06/M) → VFD-VJ MI1/RUN (Isolated)", ["ek112t","ek_t06"], ["power_valves","pv_mi1"], "#84cc16", "PROP_POWER", "24V NPN Isolated Enable", 1, [1,2,3,4,5,6], -0.18, 3, "STRONG_POWER_BRIDGE", "تمكين السيرفو المعزول الخارج من مخرج T06 في EK112T (الذي يقوده أمر M عبر X06) إلى مدخل MI1/RUN على DELTA VFD-VJ — بدون توصيل مباشر بين MC600AM و VFD-VJ.", "افحص تفعيل X06 وخرج T06 في EK112T قبل التحقق من إضاءة LED RUN على VFD-VJ."),
    wire("w_dpx_rep_l1", "W-48", "W-48: DPX³ 160 OUT L1 → Répartiteur L1 IN (380V)", ["dpx3_160","dpx_out_l1"], ["repartiteur_4p","rep_l1_in"], "#c26a2b", "PROP_POWER", "380V AC L1 (63A)", 1, [1,2,3,4,5,6], -0.22, 1, "DPX_TO_REPARTITEUR", "كابل القدرة الرئيسي للطور الأول L1 (16mm² بني) من مخرج القاطع الرئيسي Legrand DPX³ 160 (63A) إلى برغي الدخول الكبير في قضيب L1 داخل Répartiteur 4P.", "تأكد من وجود 380V–400V AC بين L1 و L2 وبين L1 و L3 بعد إغلاق مقبض DPX³ 160 (وضع I)."),
    wire("w_dpx_rep_l2", "W-49", "W-49: DPX³ 160 OUT L2 → Répartiteur L2 IN (380V)", ["dpx3_160","dpx_out_l2"], ["repartiteur_4p","rep_l2_in"], "#64748b", "PROP_POWER", "380V AC L2 (63A)", 1, [1,2,3,4,5,6], 0.04, 1, "DPX_TO_REPARTITEUR", "كابل القدرة الرئيسي للطور الثاني L2 (16mm² رمادي داكن) من مخرج DPX³ 160 إلى برغي الدخول الرئيسي يمين قضيب L2 في Répartiteur 4P.", "قِس الجهد بين L2 و N (220V–230V AC) وبين L2 و L1/L3 (380V–400V AC)."),
    wire("w_dpx_rep_l3", "W-50", "W-50: DPX³ 160 OUT L3 → Répartiteur L3 IN (380V)", ["dpx3_160","dpx_out_l3"], ["repartiteur_4p","rep_l3_in"], "#cbd5e1", "PROP_POWER", "380V AC L3 (63A)", 1, [1,2,3,4,5,6], 0.24, 2, "DPX_TO_REPARTITEUR", "كابل القدرة الرئيسي للطور الثالث L3 (16mm² فضي) من مخرج DPX³ 160 عبر القناة الجانبية اليسرى إلى برغي الدخول يسار قضيب L3 في Répartiteur 4P.", "تحقق من توازن تيار الأطوار الثلاثة (L1/L2/L3) ببنسة أمبير عند تشغيل المحرك 18.5 kW والسخانات معاً."),
    wire("w_dpx_rep_n", "W-51", "W-51: DPX³ 160 OUT N → Répartiteur N IN (Neutral)", ["dpx3_160","dpx_out_n"], ["repartiteur_4p","rep_n_in"], "#3b82f6", "PROP_POWER", "230V AC Neutral", 1, [1,2,3,4,5,6], -0.44, 2, "DPX_TO_REPARTITEUR", "كابل الحيادي المحمي N (أزرق 16mm²) من القطب الأيسر في DPX³ 160 إلى قضيب الحيادي السفلي N في Répartiteur 4P.", "تأكد من إحكام ربط الحيادي N لمنع ارتفاع الجهد غير المتوازن على دائرة التحكم 220V."),
    wire("w_rep_vfd_l1", "W-52", "W-52: Répartiteur L1 → DELTA VFD-VJ R/L1 (380V)", ["repartiteur_4p","rep_l1_out1"], ["power_valves","pv_r_l1"], "#c26a2b", "PROP_POWER", "380V AC 3Ph (R/L1)", 1, [1,2,3,4,5,6], -0.22, 1, "REP_TO_VFD_380V", "تغذية الطور الأول R/L1 لمغير السيرفو DELTA VFD-VJ (18.5 kW · تيار الذروة 35–38A) من قضيب L1 في Répartiteur 4P.", "افحص شدّ برغي R/L1 أسفل DELTA VFD-VJ وتأكد من غياب آثار السخونة على العروة النحاسية."),
    wire("w_rep_vfd_l2", "W-53", "W-53: Répartiteur L2 → DELTA VFD-VJ S/L2 (380V)", ["repartiteur_4p","rep_l2_out1"], ["power_valves","pv_s_l2"], "#64748b", "PROP_POWER", "380V AC 3Ph (S/L2)", 1, [1,2,3,4,5,6], 0, 2, "REP_TO_VFD_380V", "تغذية الطور الثاني S/L2 لمغير السيرفو DELTA VFD-VJ من قضيب L2 في Répartiteur 4P.", "قِس جهد التغذية بين R/L1 و S/L2 عند مدخل VFD-VJ (المقبول 380V ±10%)."),
    wire("w_rep_vfd_l3", "W-54", "W-54: Répartiteur L3 → DELTA VFD-VJ T/L3 (380V)", ["repartiteur_4p","rep_l3_out1"], ["power_valves","pv_t_l3"], "#cbd5e1", "PROP_POWER", "380V AC 3Ph (T/L3)", 1, [1,2,3,4,5,6], 0.22, 3, "REP_TO_VFD_380V", "تغذية الطور الثالث T/L3 لمغير السيرفو DELTA VFD-VJ من قضيب L3 في Répartiteur 4P.", "انقطاع أحد الأطوار R/S/T يطلق عطل Phase Loss (PHL) على شاشة DELTA VFD-VJ."),
    wire("w_rep_km1_l1", "W-55", "W-55: Répartiteur L1 → KM1 1/L1 (380V Heaters)", ["repartiteur_4p","rep_l1_out2"], ["heater_contactors","km1_l1"], "#c26a2b", "PROP_POWER", "380V AC L1 (Heaters)", 1, [1,2,3,4,5,6], -0.24, 0, "REP_TO_KM_380V", "خط القدرة ثلاثي الطور L1 القادم من Répartiteur 4P عبر القناة العلوية المحيطية المنظمة إلى مدخل 1/L1 في الكونتاكتور KM1 (سخانات الأسطوانة).", "تأكد من وجود 380V AC على 1/L1 ووصولها إلى 2/T1 فور انجذاب اللسان الأزرق لـ KM1."),
    wire("w_rep_km1_l2", "W-56", "W-56: Répartiteur L2 → KM1 3/L2 (380V Heaters)", ["repartiteur_4p","rep_l2_out2"], ["heater_contactors","km1_l2"], "#64748b", "PROP_POWER", "380V AC L2 (Heaters)", 1, [1,2,3,4,5,6], 0, 1, "REP_TO_KM_380V", "خط القدرة ثلاثي الطور L2 القادم من Répartiteur 4P عبر القناة العلوية المنظمة إلى مدخل 3/L2 في الكونتاكتور KM1.", "افحص تلامسات القطب الأوسط 3/L2–4/T2 ضد التأكسد أو السخونة عند أحمال التسخين المستمرة."),
    wire("w_rep_km1_l3", "W-57", "W-57: Répartiteur L3 → KM1 5/L3 (380V Heaters)", ["repartiteur_4p","rep_l3_out2"], ["heater_contactors","km1_l3"], "#cbd5e1", "PROP_POWER", "380V AC L3 (Heaters)", 1, [1,2,3,4,5,6], 0.24, 2, "REP_TO_KM_380V", "خط القدرة ثلاثي الطور L3 القادم من Répartiteur 4P عبر القناة العلوية المنظمة إلى مدخل 5/L3 في الكونتاكتور KM1.", "تأكد من تساوي التيار المسحوب عبر الأقطاب الثلاثة في KM1 عند تسخين الأسطوانة."),
    wire("w_km1_km2_l1", "W-58", "W-58: KM1 1/L1 → KM2 1/L1 (380V Phase L1 Bridge)", ["heater_contactors","km1_l1"], ["heater_contactors","km2_l1"], "#c26a2b", "PROP_POWER", "380V AC L1 (Pontage)", 1, [1,2,3,4,5,6], -0.22, 2, "KM1_TO_KM2_JUMPER", "جسر توصيل طور L1 (Pontage 6mm²) بين 1/L1 في KM1 و 1/L1 في KM2 لتغذية كونتاكتور سخانات القالب.", "تحقق من شدّ برغي 1/L1 في كلا الكونتاكتورين لمنع هبوط الجهد أو الشرر."),
    wire("w_km1_km2_l2", "W-59", "W-59: KM1 3/L2 → KM2 3/L2 (380V Phase L2 Bridge)", ["heater_contactors","km1_l2"], ["heater_contactors","km2_l2"], "#64748b", "PROP_POWER", "380V AC L2 (Pontage)", 1, [1,2,3,4,5,6], 0, 3, "KM1_TO_KM2_JUMPER", "جسر توصيل طور L2 (Pontage 6mm²) بين 3/L2 في KM1 و 3/L2 في KM2 لتغذية كونتاكتور سخانات القالب.", "قِس 380V AC بين 1/L1 و 3/L2 على مدخل KM2 قبل تفعيل تسخين القالب."),
    wire("w_km1_km2_l3", "W-60", "W-60: KM1 5/L3 → KM2 5/L3 (380V Phase L3 Bridge)", ["heater_contactors","km1_l3"], ["heater_contactors","km2_l3"], "#cbd5e1", "PROP_POWER", "380V AC L3 (Pontage)", 1, [1,2,3,4,5,6], 0.22, 4, "KM1_TO_KM2_JUMPER", "جسر توصيل طور L3 (Pontage 6mm²) بين 5/L3 في KM1 و 5/L3 في KM2 لتغذية كونتاكتور سخانات القالب.", "تأكد من سلامة التوصيل ثلاثي الطور الكامل نحو 2/T1–4/T2–6/T3 في KM2 عند تسخين قالب الباكيليت."),
    wire("w_rep_lrs_ac_l", "W-61", "W-61: Répartiteur L1 → LRS-350-24 AC L (220V Control)", ["repartiteur_4p","rep_l1_out2"], ["lrs350_24","lrs_ac_l"], "#ef4444", "PROP_POWER", "220V AC Live (50Hz)", 1, [1,2,3,4,5,6], 0.14, 3, "REP_TO_LRS_220V", "تغذية طور التحكم 220V AC (من قضيب L1 في Répartiteur 4P — أو عبر محوّل العزل 380V/220V في الشبكات دون حيادي) إلى مدخل AC L في مزود الطاقة MEAN WELL LRS-350-24.", "قِس 220V–230V AC بين AC L و AC N على LRS-350-24 وتأكد من ضبط مفتاح 230V الجانبي."),
    wire("w_rep_lrs_ac_n", "W-62", "W-62: Répartiteur N → LRS-350-24 AC N (220V Neutral)", ["repartiteur_4p","rep_n_out1"], ["lrs350_24","lrs_ac_n"], "#3b82f6", "PROP_POWER", "220V AC Neutral", 1, [1,2,3,4,5,6], -0.14, 3, "REP_TO_LRS_220V", "خط الحيادي 220V AC القادم من قضيب N (N → CTRL) في Répartiteur 4P إلى مدخل AC N في مزود الطاقة MEAN WELL LRS-350-24 لإغلاق دائرة تغذية 220V AC.", "تحقق من استمرارية الحيادي من DPX³ OUT N → Répartiteur N → LRS-350-24 AC N → EK112T N و KM1/KM2 A2."),
    wire("w_km1_m1_t1", "W-67", "W-67: KM1 2/T1 → Mold Fixed Half Star R1a (380V ★)", ["heater_contactors","km1_t1"], ["mold_star_heaters","m1_u"], "#c26a2b", "PROP_POWER", "380V 3Ph (T1 → Étoile ★1)", 1, [1,2,3,4,5,6], -0.12, 1, "KM_TO_MOLD_STAR", "خرج الطور الأول 2/T1 من الكونتاكتور KM1 مباشرة إلى المقاومة الأولى R1a في مجموعة مقاومات نصف القالب الثابت الموصولة نجمة (Étoile ★).", "قِس 380V AC بين T1 و T2 و 220V AC بين T1 ونقطة النجمة المشتركة ★1 عند انجذاب KM1."),
    wire("w_km1_m1_t2", "W-68", "W-68: KM1 4/T2 → Mold Fixed Half Star R1b (380V ★)", ["heater_contactors","km1_t2"], ["mold_star_heaters","m1_v"], "#64748b", "PROP_POWER", "380V 3Ph (T2 → Étoile ★1)", 1, [1,2,3,4,5,6], 0, 2, "KM_TO_MOLD_STAR", "خرج الطور الثاني 4/T2 من الكونتاكتور KM1 مباشرة إلى المقاومة الثانية R1b في نصف القالب الثابت (توصيل نجمة Étoile ★).", "تحقق ببنسة الأمبير من تساوي تيار T2 مع T1 و T3 للتأكد من سلامة المقاومات الثلاث."),
    wire("w_km1_m1_t3", "W-69", "W-69: KM1 6/T3 → Mold Fixed Half Star R1c (380V ★)", ["heater_contactors","km1_t3"], ["mold_star_heaters","m1_w"], "#cbd5e1", "PROP_POWER", "380V 3Ph (T3 → Étoile ★1)", 1, [1,2,3,4,5,6], 0.12, 3, "KM_TO_MOLD_STAR", "خرج الطور الثالث 6/T3 من الكونتاكتور KM1 مباشرة إلى المقاومة الثالثة R1c في نصف القالب الثابت، وتتجمع الأطراف المقابلة للثلاث مقاومات في نقطة نجمة مشتركة ★1.", "افحص إحكام قضيب التجميع النجمي ★1 عند ملاحظة سخونة غير متساوية في نصف القالب الثابت."),
    wire("w_km2_m2_t1", "W-70", "W-70: KM2 2/T1 → Mold Moving Half Star R2a (380V ★)", ["heater_contactors","km2_t1"], ["mold_star_heaters","m2_u"], "#c26a2b", "PROP_POWER", "380V 3Ph (T1 → Étoile ★2)", 1, [1,2,3,4,5,6], -0.12, 1, "KM_TO_MOLD_STAR", "خرج الطور الأول 2/T1 من الكونتاكتور KM2 مباشرة إلى المقاومة الأولى R2a في مجموعة مقاومات نصف القالب المتحرك الموصولة نجمة (Étoile ★).", "قِس 380V AC بين T1 و T2 و 220V AC بين T1 ونقطة النجمة ★2 عند انجذاب KM2."),
    wire("w_km2_m2_t2", "W-71", "W-71: KM2 4/T2 → Mold Moving Half Star R2b (380V ★)", ["heater_contactors","km2_t2"], ["mold_star_heaters","m2_v"], "#64748b", "PROP_POWER", "380V 3Ph (T2 → Étoile ★2)", 1, [1,2,3,4,5,6], 0, 2, "KM_TO_MOLD_STAR", "خرج الطور الثاني 4/T2 من الكونتاكتور KM2 مباشرة إلى المقاومة الثانية R2b في نصف القالب المتحرك (توصيل نجمة Étoile ★).", "تحقق من توازن تيار الأطوار الثلاثة على كابل القالب المتحرك وتأكد من مرونة الكابل المقاوم للحرارة."),
    wire("w_km2_m2_t3", "W-72", "W-72: KM2 6/T3 → Mold Moving Half Star R2c (380V ★)", ["heater_contactors","km2_t3"], ["mold_star_heaters","m2_w"], "#cbd5e1", "PROP_POWER", "380V 3Ph (T3 → Étoile ★2)", 1, [1,2,3,4,5,6], 0.12, 3, "KM_TO_MOLD_STAR", "خرج الطور الثالث 6/T3 من الكونتاكتور KM2 مباشرة إلى المقاومة الثالثة R2c في نصف القالب المتحرك، وتتجمع الأطراف المقابلة في نقطة النجمة المشتركة ★2.", "قِس مقاومة العزل (Megohm) بين المقاومات وهيكل القالب لتفادي فصل القاطع عند الرطوبة."),
  ],
  faultScenarios: [
    fault("fault_psu_overload", "ALM-PSU", "فصل حماية الحمل الزائد / الالتماس في LRS-350-24 (24V DC)", "MEAN WELL LRS-350-24 Overload / Short-Circuit Protection Trip (Hiccup Mode)", ["w_p1","w_p2","w_s1","w_s2","w_ek_pwr","w_ek_24vg"], "lrs350_24", "انطفاء مؤشر DC OK الأخضر وتحوله لحالة حماية (أحمر) وهبوط جهد +24V إلى 0V، مما يوقف MC600AM و EK112T وجميع الصمامات YV فوراً.", "الجهد بين +V و -V متذبذب (0–3V Hiccup) أو 0V DC مع وجود 220V AC سليمة على L و N.", ["افصل أسلاك الخرج الصفراء (+V 1/2/3) تدريجياً وحدد الدائرة التي بها التماس (غالباً ملف صمام هيدروليكي YV أو كابل حساس مقطوع).","قِس جهد الخرج على MEAN WELL LRS-350-24 بدون حمل وتأكد من إضاءة LED الأخضر وثبات 24.0V عبر برغي +V ADJ.","تأكد من عمل المروحة العلوية لـ LRS-350-24 ونظافة فتحات التهوية لمنع الفصل الحراري (OTP)."]),
    fault("fault_safe_door", "ALM-DOOR", "عدم تطابق مفاتيح نهاية الشوط لأبواب الأمان (LS1–LS4 → X00/X01/X15)", "Fault of Safe Door / Rear Safe Door Unclosed (Manual p.9 & p.21)", ["w_x00","w_x01","w_x15"], "billion_machine", "توقف فوري لجميع المخارج بعد ثانيتين عند اختلاف حالة LS1/LS3 (X00/X01) أو فتح الباب الخلفي LS2/LS4 (X15).", "أحد المفاتيح يقرأ +24V (مفتوح) بينما الآخر 0V (مغلق) بالنسبة لقضيب XCOM في MC600AM.", ["ادخل لصفحة Input Check 1 وتأكد من إضاءة مؤشرات LED لـ X00 و X01 و X15 معاً على واجهة MC600AM عند غلق الأبواب.","افحص ميكانيكياً مفاتيح نهاية الشوط LS1 و LS3 (أمامي) و LS2/LS4 (خلفي) وتأكد من زمن الغلق > 0.5s.","تحقق من استمرارية خط -V 2 (السلك الرمادي) المغذي لقضبان XCOM على الجانب الأيسر لـ MC600AM."], "تحويل طوارئ (ص 77): إذا تلف مدخل X00 في البطاقة، يمكن نقله إلى X25 عبر Standby Function."),
    fault("fault_rpm_x05", "ALM-FEED", "انقطاع نبضات حساس سرعة البريمة B5 أثناء التعبئة (X05)", "Feeding Is Not Done Within Fixed Time / Screw RPM = 0 (Manual p.21)", ["w_x05","w_y03","w_p2_dac"], "mc600am", "تفعيل أمر التعبئة Y03 وملف الصمام BILLION YV11 (Rotation vis) دون قراءة سرعة R/M على الشاشة أو توقف التعبئة بإنذار انتهاء الزمن.", "جهد ثابت على X05 (+24V أو 0V) بدلاً من تذبذب نبضي منتظم أثناء دوران البريمة.", ["افحص المسافة الهوائية للحساس الحثي B5 أمام ترس البريمة (1.5–2.5mm) وتأكد من إضاءة LED الحساس.","تأكد من عدم تصلب مادة الباكيليت داخل الأسطوانة (راجع حرارة الزيت الساخن من وحدة Chaudière المستقلة وضبط الضغط العكسي ±P2).","راجع معامل Feed Single Ring Teeth Number في صفحة Special Function 1 (ص 70)."]),
    fault("fault_motor_ol", "ALM-MTR", "فصل عطل مغير السيرفو DELTA VFD-VJ (RA/RC → X27)", "Motor Is Malfunction / VFD-VJ ERR Trip (Manual p.21)", ["w_x27","w_m_to_ek","w_ac_drive","w_mi1_run","w_can_h","w_can_l","w_prs_in"], "power_valves", "توقف مضخة السيرفو 18.5 kW فوراً وظهور إنذار ERR على شاشة VFD-VJ وإنذار Motor Malfunction على MC600AM.", "تفعيل المدخل X27 (إضاءة LED على الجانب الأيسر لـ MC600AM) وانقطاع تلامس RA/RC في VFD-VJ.", ["اقرأ رمز العطل على الشاشة السباعية لـ DELTA VFD-VJ وافحص أطوار 380V (R/S/T) ومقاومة الكبح B1/B2.","تحقق من مسار التمكين المعزول عبر EK112T (M → X06 → T06/R0 → VFD-VJ) وحلقة الضغط ±P1 و PRS IN.","افحص رابط CANopen (CAH/CAL) ومؤشري L/A IN و L/A OUT قبل إعادة التشغيل."]),
    fault("fault_lp_protect", "ALM-LP", "تجاوز زمن حماية القالب بالضغط المنخفض (Y00/YV3 → Y17/YV4)", "Low-Pressure Protection Time Is Up (Manual p.21 & p.24)", ["w_y00","w_y17","w_ad1","w_ref_pos","w_adg"], "mc600am", "توقف القالب قبل القفل العالي Y17 (YV4) وإطلاق إنذار حماية القالب.", "ثبات قراءة مسطرة القالب 动模 AD1 قبل نقطة التحول (2.0mm) وعدم خروج Y17/YV4.", ["تأكد من خلو تجويف القالب من أي بقايا باكيليت متصلبة (Sundries in mold).","تحقق من استقرار قراءة مسطرة القالب 动模 AD1 وثبات تغذيتها المرجعية REF+ / ADG.","راجع ضغط الحماية المنخفض (صمام YP1 · 20 Bar) وتدفقها وزمن الحماية في شاشة Mold Close ص 24."], "تحويل طوارئ (ص 77): إذا تلف مخرج Y06 (الفتح YV10) يمكن نقله إلى Y26 مع تبديل السلك."),
    fault("fault_tc_open", "ALM-TEMP", "انقطاع الثيرموكبل K0± أو توقف كونتاكتورات القالب KM1/KM2 (★ Étoile)", "Temperature Short Circuit / Mold Star Heater Contactor Trip", ["w_k0","w_k0_neg","w_t0_cmd","w_t3_cmd","w_km1_a1","w_km2_a1","w_km1_m1_t1","w_km2_m2_t1"], "heater_contactors", "ظهور قراءة شاذة (**** أو 999.9°C) وفصل الكونتاكتورين KM1/KM2 عن مجموعتي مقاومات النجمة بالقالب ومنع الحقن Y02/YV5 تلقائياً.", "مقاومة لا نهائية (Open) على K0+/K0- أو غياب 220V AC على A1/A2 أو اختلال جهد 380V على مخارج 2/T1–6/T3 نحو النجمة ★.", ["تحقق من قطبية الثيرموكبل (+/-) في الشريط السفلي لـ MC600AM ومن مقاومة تأريض الدرع (<4Ω).","افحص أوامر T0/T3 الخارجة من MC600AM نحو EK112T (T00/T03) ووجود 220V AC على R1/R2 وملفات KM1/KM2.","افحص سلامة المقاومات الثلاث الموصولة نجمة (Étoile ★) في نصف القالب الثابت (KM1) ونصف القالب المتحرك (KM2) ونقطة التجميع المشتركة."]),
  ],
  referenceAssets: [
    refAsset("ref_lrs350_real", "الصورة الميدانية الحقيقية لمزود الطاقة MEAN WELL LRS-350-24", "الغلاف المعدني المثقب، المروحة الدائرية العلوية، الملصقان التحذيريان الأصفران، ومربط الـ 9 براغٍ السفلي (+V×3 صفراء، -V×3 رمادية، PE، N، L).", "/assets/aistudio/Screenshot_20261203-025955_Gallery_593d59aa.jpg"),
    refAsset("ref_mc600_top_left", "صورة مقربة لمقبس المساطر العلوي 动模/螺杆/托模/座台 في MC600AM", "توثيق مباشر لأسماء المحاور الـ 14 (REF+، 动模 AD1، 螺杆 AD2، 托模 AD3، 座台 AD4.. 10VG) ومخطط المقاومات المتغيرة المطبوع أسفلها.", "/assets/aistudio/Screenshot_20261203-025939_Gallery_dbac58fc.jpg"),
    refAsset("ref_mc600_front", "الواجهة الكاملة لبطاقة PORCHESON MC600 (المرجع القياسي)", "توزيع كامل الـ 120 برغياً: X00–X37، Y00–Y32، RULER/PRESSURE/DAC، CAN/RS485/POWER، الثيرموكبلات K0–K5، و +24V/T0–T5/NC/OIL/Δ/Y/M.", "/assets/aistudio/Screenshot_20261202-205640_Gallery_d38b2624.jpg"),
    refAsset("ref_ek112t_front", "الصورة الحقيقية الكاملة لوحدة العزل EK112T (28 طرفاً)", "جميع أطراف EK112T الفعلية: علوي يسار L/R3–R0/N (جهد عالٍ 220V)، علوي يمين T06–T00/+TCOM/+24V/24VG، وسفلي X10–X00/+YCOM مع مؤشر POW.", "/assets/aistudio/ek112t_real_front.jpg"),
    refAsset("ref_delta_vfd_vj", "مغير السرعة السيرفو الهجين الفعلي DELTA VFD-VJ (الغطاء المغلق)", "وحدة DELTA VFD-VJ Hybrid Servo Controller (油電伺服控制器) داخل الخزانة مع المروحتين العلويتين والشاشة الرقمية وحلقات الفيريت ومقاومة الكبح.", "/assets/aistudio/delta_vfd_vj_real.jpg"),
    refAsset("ref_delta_vfd_open_pcb", "اللوحة الخضراء الداخلية لـ DELTA VFD-VJ (غطاء مفتوح — 2945487804)", "صورة ميدانية حقيقية بعد فتح الغطاء: اللوحة الخضراء 2945487804، المربط الأخضر المزدوج بالمنتصف السفلي (AUI1/AUI2/PS/MI1/ACM/T+/T-)، مربط RA/RB/RC أسفل اليمين، منفذ DB15 PG/RES أسفل اليسار، مفتاح RFI SWITCH، وشريط القدرة R/S/T · DC/B2 · U/V/W.", "/assets/aistudio/delta_vfd_vj_open_pcb.jpg"),
    refAsset("ref_mc600_brand", "الواجهة الفعلية — PORCHESON MC600AM و K2–K5", "صورة حقيقية من الخزانة تظهر طراز MC600AM ومنافذ الثيرموكبل السفلية K2–K5 بقطبية (+/-).", "/assets/aistudio/Screenshot_20261202-201942_Gallery_cfb1d266.jpg"),
    refAsset("ref_mc600_x", "شريط المداخل الرقمية X00–X37 (اليسار)", "التوصيل الفعلي لمصابيح ومرابط المداخل X00–X37 ومجموعات XCOM و +24V و RUN LED.", "/assets/aistudio/Screenshot_20261202-201934_Gallery_24e915a1.jpg"),
    refAsset("ref_mc600_y", "شريط المخارج Y00–Y32 والتناسبيات P1/F1/P2 (اليمين)", "التوصيل الفعلي لمخارج الصمامات Y00–Y32 ومرابط YCOM وقنوات التناسبي ±P1/±F1/±P2.", "/assets/aistudio/Screenshot_20261202-201924_Gallery_0b140030.jpg"),
    refAsset("ref_ek112t", "لقطة قريبة لوحدة العزل EK112T داخل الخزانة", "لقطة ميدانية إضافية لوحدة EK112T توضح الشبك السداسي والمؤشرات الضوئية الداخلية.", "/assets/aistudio/Screenshot_20261202-201918_Gallery_a9085060.jpg"),
    refAsset("ref_mc600_full", "مخطط منافذ سلسلة PORCHESON MC600", "توزيع المنافذ العلوية (AD1–AD8 / CAN / RS485 / POWER YE-GY) ومنفذ RS422 والثيرموكبلات.", "/assets/aistudio/Screenshot_20261202-202212_Google_719228ef.jpg"),
    refAsset("ref_cjx2_contactor", "الكونتاكتور الفعلي CJX2-3210 / LT4-D3210 (KM1 و KM2)", "الواجهة الفعلية بملف 220V 50Hz (البطاقة الزرقاء M5)، مرابط A1/A2، مرابط القدرة 1/L1–6/T3، التلامس المساعد 13NO/14NO، واللسان الميكانيكي الأزرق.", "/assets/aistudio/20261203_155332_197b211d.jpg"),
    refAsset("ref_dpx3_160", "القاطع الرئيسي رباعي الأقطاب Legrand DPX³ 160 (4P 63A 36kA)", "قاطع القدرة المغنطيسي الحراري Legrand DPX³ 160 (4 200 83 · In=63A) ذو الأربعة أقطاب (N، L1، L2، L3) والغطاء الأمامي الشفاف وقرص الضبط الحراري Ir.", "/assets/aistudio/Screenshot_20261203-153104_Chrome_Dev_aeedf8f1.jpg"),
    refAsset("ref_repartiteur_4p", "الموزّع النحاسي المدرّج Répartiteur 4P 250A/400A (L1, L2, L3, N)", "أربعة قضبان نحاسية مكشوفة مدرجة للأمام مع برغي دخول رئيسي كبير وعشرة براغي توزيع مع حلقات على كل قضيب.", "/assets/aistudio/20261203_155306_159d6dea.jpg"),
    refAsset("ref_billion_outputs_table", "جدول مخارج الورشة الأصلي — Porcheson ↔ Référence BILLION (YV3–BP03)", "الجدول الميداني المعتمد لمخارج Porcheson ومقابلاتها على آلة BILLION: Y00→YV3، Y17→YV4، Y02→YV5/YV5-1، Y06-Y14→YV10، Y03→YV11، Y01→YV8، Y05→YV9، Y14→YV18، Y07→YV14، Y10→YV15، Y04→YV27، وصمامات الضغط YP1/YV16/YV17 ومانوستاتات BP01–BP03.", "/assets/aistudio/billion_outputs_table.jpg"),
    refAsset("ref_lube_pump_front", "مضخة التشحيم المركزي 3L 220V AC (منظور أمامي — MIRAN)", "الخزان الشفاف المدرّج HIGH/LOW بسعة 3 لتر، غطاء التعبئة الأصفر بسلسلة الكرات ومصفاة الشبكة، محرك 220V AC المضلع، المانومتر 0–50 kg/cm²، وصمام المخرج النحاسي.", "/assets/aistudio/Screenshot_20261205-115000_Google_263d053c.jpg"),
    refAsset("ref_lube_pump_digital", "مضخة التشحيم المركزي 3L (لوحة رقمية RUN/INT وعوامة المستوى)", "عرض ثلاثي الأبعاد للواجهة الرقمية الزرقاء مع شاشات RUN/INT، المضخة الترسية/المكبسية الداخلية المغمورة، وعوامة مستوى الزيت OIL HI / OIL LL.", "/assets/aistudio/Screenshot_20261205-114931_Google_2a6f9ac5.jpg"),
    refAsset("ref_lube_pump_iglan", "مرجع إضافي لمضخة التشحيم المركزي 3L (IGLAN / IDRON)", "تفاصيل شاشة LUBE sec / INT min ولوحة المواصفات ومخرج الزيت النحاسي الجانبي.", "/assets/aistudio/Screenshot_20261205-114811_Google_c75384dd.jpg"),
    refAsset("ref_lube_pump_junction_box", "الصورة الميدانية الحقيقية لعلبة توصيل مضخة التشحيم بالورشة", "علبة الألمنيوم الداخلية الحقيقية: مربط التوصيل الخماسي (Domino 5P)، الريليه الشفاف ذو الملف النحاسي، الميكروسويتش الأسود (83106)، أسلاك التغذية والتأريض، وجلاند الكابل.", "/assets/aistudio/lube_pump_junction_box.jpg"),
  ],
};

// Pre-built O(1) lookup maps for clean, zero-scan runtime queries
const COMPONENT_BY_ID = new Map<string, CabinetComponent>();
const PIN_BY_KEY = new Map<string, { component: CabinetComponent; pin: CabinetPin }>();
const WIRE_BY_ID = new Map<string, CabinetWire>();
const WIRES_BY_PIN_KEY = new Map<string, CabinetWire[]>();

for (const comp of CABINET_SCHEMA.components) {
  COMPONENT_BY_ID.set(comp.id, comp);
  for (const pin of comp.pins) {
    const key = `${comp.id}::${pin.id}`;
    PIN_BY_KEY.set(key, { component: comp, pin });
    WIRES_BY_PIN_KEY.set(key, []);
  }
}

for (const wire of CABINET_SCHEMA.wires) {
  WIRE_BY_ID.set(wire.id, wire);
  const fromKey = `${wire.from[0]}::${wire.from[1]}`;
  const toKey = `${wire.to[0]}::${wire.to[1]}`;
  WIRES_BY_PIN_KEY.get(fromKey)?.push(wire);
  WIRES_BY_PIN_KEY.get(toKey)?.push(wire);
}

export function getPinWorldPosition(
  component: CabinetComponent,
  pin: CabinetPin,
): Vec3Tuple {
  return [
    component.position[0] + pin.offset[0],
    component.position[1] + pin.offset[1],
    component.position[2] + pin.offset[2],
  ];
}

export function findComponentById(id: string): CabinetComponent | undefined {
  return COMPONENT_BY_ID.get(id);
}

export function findPin(
  componentId: string,
  pinId: string,
): { component: CabinetComponent; pin: CabinetPin } | undefined {
  return PIN_BY_KEY.get(`${componentId}::${pinId}`);
}

export function findWireById(wireId: string): CabinetWire | undefined {
  return WIRE_BY_ID.get(wireId);
}

export function getWiresForPin(componentId: string, pinId: string): CabinetWire[] {
  return WIRES_BY_PIN_KEY.get(`${componentId}::${pinId}`) ?? [];
}

export const CATEGORY_LABELS_AR: Record<SignalCategory, string> = {
  POWER: 'تغذية DC (YE/GY)',
  INPUT_X: 'مداخل رقمية (X)',
  OUTPUT_Y: 'مخارج صمامات (Y)',
  ANALOG_TEMP: 'مساطر وحرارة (AD/K)',
  PROP_POWER: 'تناسبي وقدرة (P/F/AC)',
};

export const PIN_DIRECTION_LABELS_AR: Record<CabinetPin['direction'], string> = {
  SUPPLY: 'تغذية طاقة (Power Supply)',
  INPUT: 'مدخل رقمي (Digital Input X)',
  OUTPUT: 'مخرج تحكم (Digital Output Y)',
  ANALOG: 'مدخل تماثلي / حراري (AD / K)',
  COIL_IN: 'مدخل ملف / عزل (Relay / Valve)',
  DAC_OUT: 'خرج تناسبي تياري/جهدي (DAC)',
  COMM: 'ناقل اتصال صناعي (CAN / RS485)',
  AC_DRIVE: 'دائرة جهد عالٍ (220/380V AC)',
};
