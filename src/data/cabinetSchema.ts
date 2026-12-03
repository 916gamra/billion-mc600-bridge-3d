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
  | 'MC_MOTOR_TO_VFD_MI1';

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
    | 'STRONG_POWER';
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

/**
 * Generates the complete, physically accurate PORCHESON MC600AM pinout (Appendix 7,
 * Input/Output Inspection pages 82-85, and authentic hardware front-panel photos).
 * Every terminal (all 32 X inputs, 27 Y outputs, P1/F1/P2 DAC, AD1-AD8, 10V P/F,
 * CAN/RS485, POWER YE/GY, K0-K5, T0-T5/OIL/Δ-Y-M) is modeled with exact panel coordinates.
 */
function buildMc600amPins(): CabinetPin[] {
  const pins: CabinetPin[] = [];

  // 1. TOP-LEFT 14-PIN GREEN PLUGGABLE HEADER (01..14: RULER / PRESSURE / DAC)
  const topLeftDefs: Array<{
    id: string;
    code: string;
    label: string;
    ar: string;
    type: PinType;
    dir: CabinetPin['direction'];
    scope: PinWiringScope;
    v: string;
    note: string;
    hazard?: string;
  }> = [
    {
      id: 'mc_ref',
      code: 'REF+',
      label: '01 REF+ (+5V/+24V)',
      ar: 'مرجع تغذية المساطر الخطية',
      type: 'DC_POS',
      dir: 'SUPPLY',
      scope: 'CABINET_PACK',
      v: '+5V / +24V Ref',
      note: 'تغذية مرجعية للمساطر الخطية (Potentiometer / Double-Channel V1-V2 Appendix 10).',
      hazard: 'تجنب قصر REF+ مع ADG وإلا تنهار قراءات جميع المساطر AD1–AD6.',
    },
    {
      id: 'mc_ad1',
      code: 'AD1',
      label: '02 动模 / AD1 (Mold Ruler)',
      ar: 'مسطرة القالب المتحرك (动模) — مباشرة من الآلة',
      type: 'ANALOG_IN',
      dir: 'ANALOG',
      scope: 'CABINET_PACK',
      v: '0–10V (0–600mm)',
      note: 'مسطرة القالب المتحرك موصولة مباشرة بآلة BILLION بدقة 0.015mm لتحديد نقاط الإغلاق والحماية Y16 والفتح Y06.',
    },
    {
      id: 'mc_ad2',
      code: 'AD2',
      label: '03 螺杆 / AD2 (Screw Ruler)',
      ar: 'مسطرة البريمة (螺杆) — مباشرة من الآلة',
      type: 'ANALOG_IN',
      dir: 'ANALOG',
      scope: 'CABINET_PACK',
      v: '0–10V (Injection Stroke)',
      note: 'مسطرة شوط البريمة (螺杆) الموصولة مباشرة لضبط مراحل الحقن الخمس ونقطة التثبيت والجرعة (كما في الصورة الميدانية).',
    },
    {
      id: 'mc_ad3',
      code: 'AD3',
      label: '04 托模 / AD3 (Ejector Ruler)',
      ar: 'مسطرة القاذف (托模) — مباشرة من الآلة',
      type: 'ANALOG_IN',
      dir: 'ANALOG',
      scope: 'MACHINE_FIELD',
      v: '0–10V (Ejector Stroke)',
      note: 'مسطرة شوط القاذف (托模 / Thimble Position) للتحكم في موضع إخراج قطعة الباكيليت.',
    },
    {
      id: 'mc_ad4',
      code: 'AD4',
      label: '05 座台 / AD4 (Nozzle/Carriage Ruler)',
      ar: 'مسطرة عربة الفوهة (座台)',
      type: 'ANALOG_IN',
      dir: 'ANALOG',
      scope: 'MACHINE_FIELD',
      v: '0–10V (Carriage)',
      note: 'مسطرة موضع عربة الفوهة (座台) لمراقبة التقدم والتراجع الميكانيكي لوحدة الحقن.',
    },
    {
      id: 'mc_ad5',
      code: 'AD5',
      label: '06 AD5 (Aux Ruler 5)',
      ar: 'مدخل مسطرة تماثلية إضافية AD5',
      type: 'ANALOG_IN',
      dir: 'ANALOG',
      scope: 'MACHINE_FIELD',
      v: '0–10V Analog',
      note: 'قناة مسطرة احتياطية أو تعويض تفاضلي V2 وفق إعدادات المساطر.',
    },
    {
      id: 'mc_ad6',
      code: 'AD6',
      label: '07 AD6 (Ejector Ruler V2)',
      ar: 'مسطرة القاذف — قناة V2',
      type: 'ANALOG_IN',
      dir: 'ANALOG',
      scope: 'MACHINE_FIELD',
      v: '0–10V / V2',
      note: 'القناة الثانية لمسطرة القاذف أو مدخل مسطرة السحب المغناطيسي.',
    },
    {
      id: 'mc_adg',
      code: 'ADG',
      label: '08 ADG (Analog GND)',
      ar: 'أرضي المساطر التماثلية',
      type: 'DC_GND',
      dir: 'SUPPLY',
      scope: 'CABINET_PACK',
      v: '0V Analog Ref',
      note: 'مرجع الصفر المعزول لقنوات AD1–AD8؛ يُربط بأرضي المساطر فقط.',
    },
    {
      id: 'mc_ad7',
      code: 'AD7',
      label: '09 AD7 (Nozzle / Press 1)',
      ar: 'حساس ضغط الزيت / مسطرة الفوهة',
      type: 'ANALOG_IN',
      dir: 'ANALOG',
      scope: 'MACHINE_FIELD',
      v: '0–10V / 4–20mA',
      note: 'مدخل حساس ضغط النظام الهيدروليكي (Servo Pressure Feedback) أو مسطرة الفوهة (ص 69).',
    },
    {
      id: 'mc_ad8',
      code: 'AD8',
      label: '10 AD8 (Pressure Sensor 2)',
      ar: 'حساس الضغط الخلفي / الاحتياطي',
      type: 'ANALOG_IN',
      dir: 'ANALOG',
      scope: 'MACHINE_FIELD',
      v: '0–10V',
      note: 'قناة قراءة الضغط الثانية أو تغذية راجعة لضغط الحقن.',
    },
    {
      id: 'mc_p24',
      code: '+24V',
      label: '11 +24V (Sensor Aux)',
      ar: 'تغذية +24V لحساسات الضغط',
      type: 'DC_POS',
      dir: 'SUPPLY',
      scope: 'MACHINE_FIELD',
      v: '+24V DC',
      note: 'مخرج تغذية حساسات الضغط التماثلية والمساطر المغناطيسية (Appendix 11).',
    },
    {
      id: 'mc_dac_p',
      code: '10V P',
      label: '12 10V P (Servo Press DAC)',
      ar: 'خرج 0–10V لضغط السيرفو',
      type: 'PROP_DAC',
      dir: 'DAC_OUT',
      scope: 'MACHINE_FIELD',
      v: '0–10V DC',
      note: 'إشارة أمر الضغط التماثلي نحو محرك السيرفو درايفر (في وضع 0~10V ص 75).',
    },
    {
      id: 'mc_dac_f',
      code: '10V F',
      label: '13 10V F (Servo Flow DAC)',
      ar: 'خرج 0–10V لتدفق السيرفو',
      type: 'PROP_DAC',
      dir: 'DAC_OUT',
      scope: 'MACHINE_FIELD',
      v: '0–10V DC',
      note: 'إشارة أمر السرعة/التدفق نحو السيرفو درايفر (0–10V).',
    },
    {
      id: 'mc_dac_g',
      code: '10VG',
      label: '14 10VG (DAC Common)',
      ar: 'مرجع الصفر لقناتي 10V P/F',
      type: 'DC_GND',
      dir: 'SUPPLY',
      scope: 'MACHINE_FIELD',
      v: '0V Analog',
      note: 'خط الصفر المرجعي المرافق لمخرجي 10V P و 10V F.',
    },
  ];
  topLeftDefs.forEach((d, idx) => {
    pins.push({
      id: d.id,
      code: d.code,
      label: d.label,
      arabicFunction: d.ar,
      type: d.type,
      direction: d.dir,
      wiringScope: d.scope,
      voltage: d.v,
      offset: [-1.56 + idx * 0.108, 1.82, 0.28],
      side: 'top',
      maintenanceNote: d.note,
      hazardNote: d.hazard,
    });
  });

  // 2. TOP-RIGHT 10-PIN GREEN PLUGGABLE HEADER: CAN (3) + RS485 (3) + POWER YE/GY (4)
  pins.push(
    {
      id: 'mc_cgnd',
      code: 'CGND',
      label: 'CAN CGND (Shield / GND)',
      arabicFunction: 'أرضي ودرع ناقل السيرفو CAN (CGND)',
      type: 'COMM_BUS',
      direction: 'COMM',
      wiringScope: 'MACHINE_FIELD',
      voltage: '0V CAN Ref',
      offset: [0.198, 1.82, 0.28],
      side: 'top',
      maintenanceNote: 'تأريض درع كابل الاتصال المجدول CANopen من جهة واحدة لتفادي الحلقات الأرضية.',
    },
    {
      id: 'mc_cal',
      code: 'CAL',
      label: 'CAN Low (CAL)',
      arabicFunction: 'خط الاتصال التفاضلي المنخفض CAN-L',
      type: 'COMM_BUS',
      direction: 'COMM',
      wiringScope: 'CABINET_PACK',
      voltage: 'CAN-L Differential',
      offset: [0.315, 1.82, 0.28],
      side: 'top',
      maintenanceNote: 'الخط السالب التفاضلي لناقل CANopen المتصل بوحدة DELTA VFD-VJ (مقاومة إنهاء 120Ω).',
      hazardNote: 'افصل كابل CAN تماماً عن كابلات 380V AC لمنع أخطاء الاتصال على السيرفو.',
    },
    {
      id: 'mc_cah',
      code: 'CAH',
      label: 'CAN High (CAH)',
      arabicFunction: 'خط الاتصال التفاضلي المرتفع CAN-H',
      type: 'COMM_BUS',
      direction: 'COMM',
      wiringScope: 'CABINET_PACK',
      voltage: 'CAN-H Differential',
      offset: [0.432, 1.82, 0.28],
      side: 'top',
      maintenanceNote: 'الخط الموجب التفاضلي لناقل CANopen نحو DELTA VFD-VJ لإرسال أوامر الضغط والتدفق الرقمي.',
    },
    {
      id: 'mc_rs485_b',
      code: 'B-',
      label: 'RS485 B- (Data -)',
      arabicFunction: 'خط البيانات السالب RS485 (B-)',
      type: 'COMM_BUS',
      direction: 'COMM',
      wiringScope: 'MACHINE_FIELD',
      voltage: 'RS485 ±5V',
      offset: [0.568, 1.82, 0.28],
      side: 'top',
      maintenanceNote: 'طرف البيانات السالب لاتصال RS485 مع الملحقات الصناعية أو شبكة المراقبة.',
    },
    {
      id: 'mc_rs485_a',
      code: 'A+',
      label: 'RS485 A+ (Data +)',
      arabicFunction: 'خط البيانات الموجب RS485 (A+)',
      type: 'COMM_BUS',
      direction: 'COMM',
      wiringScope: 'MACHINE_FIELD',
      voltage: 'RS485 ±5V',
      offset: [0.685, 1.82, 0.28],
      side: 'top',
      maintenanceNote: 'طرف البيانات الموجب لاتصال RS485 التسلسلي.',
    },
    {
      id: 'mc_dgnd',
      code: 'DGND',
      label: 'RS485 DGND (Digital GND)',
      arabicFunction: 'المرجع الرقمي لناقل RS485 (DGND)',
      type: 'COMM_BUS',
      direction: 'COMM',
      wiringScope: 'MACHINE_FIELD',
      voltage: '0V Digital Ref',
      offset: [0.802, 1.82, 0.28],
      side: 'top',
      maintenanceNote: 'مرجع الصفر الرقمي المرافق لخطي A+ و B- في منفذ RS485.',
    },
    {
      id: 'mc_24v',
      code: '+24V',
      label: '+24V POWER #1 (Yellow)',
      arabicFunction: 'تغذية المعالج الرئيسية +24V — طرف 1 (أصفر)',
      type: 'DC_POS',
      direction: 'SUPPLY',
      wiringScope: 'CABINET_PACK',
      voltage: '+24V DC',
      offset: [0.98, 1.82, 0.28],
      side: 'top',
      maintenanceNote: 'السلك الأصفر القادم من طرف +V في مزود MEAN WELL LRS-350-24 (24.0V ± 0.4V DC).',
      hazardNote: 'عكس القطبية أو تجاوز 28V يتلف منظمات الطاقة الداخلية لـ MC600AM.',
    },
    {
      id: 'mc_24v_2',
      code: '+24V',
      label: '+24V POWER #2 (Yellow Parallel)',
      arabicFunction: 'تغذية المعالج +24V — طرف 2 (توازي أصفر)',
      type: 'DC_POS',
      direction: 'SUPPLY',
      wiringScope: 'CABINET_PACK',
      voltage: '+24V DC',
      offset: [1.14, 1.82, 0.28],
      side: 'top',
      maintenanceNote: 'المربط الثاني المزدوج لـ +24V في مقبس POWER لتقليل هبوط الجهد وتوزيع التيار.',
      hazardNote: 'موصول داخلياً على التوازي مع +24V #1 — احذر القصر مع 24VG.',
    },
    {
      id: 'mc_24vg',
      code: '24VG',
      label: '24VG POWER #1 (Gray)',
      arabicFunction: 'مرجع السالب الرئيسي 24VG — طرف 1 (رمادي)',
      type: 'DC_GND',
      direction: 'SUPPLY',
      wiringScope: 'CABINET_PACK',
      voltage: '0V DC',
      offset: [1.3, 1.82, 0.28],
      side: 'top',
      maintenanceNote: 'السلك الرمادي القادم من طرف -V في مزود MEAN WELL LRS-350-24؛ مقاومته <0.5Ω.',
    },
    {
      id: 'mc_24vg_2',
      code: '24VG',
      label: '24VG POWER #2 (Gray Parallel)',
      arabicFunction: 'مرجع السالب 24VG — طرف 2 (توازي رمادي)',
      type: 'DC_GND',
      direction: 'SUPPLY',
      wiringScope: 'CABINET_PACK',
      voltage: '0V DC',
      offset: [1.46, 1.82, 0.28],
      side: 'top',
      maintenanceNote: 'المربط الثاني المزدوج للسالب 24VG في مقبس POWER لتأمين مرجع صفري صلب.',
    },
  );

  // 3. COMPLETE LEFT DUAL-ROW BARRIER STRIP: ALL 32 DIGITAL INPUTS (X00–X37)
  // Exact mapping from Manual p.82 (Input Check 1 & 2) + Photo 1 & newly uploaded faceplate
  const xSpecs: Array<{
    code: string;
    en: string;
    ar: string;
    scope: PinWiringScope;
    note: string;
    hazard?: string;
  }> = [
    // Group 0: X00–X07
    {
      code: 'X00',
      en: 'Front Door 1 (LS1)',
      ar: 'باب الأمان الأمامي 1',
      scope: 'CABINET_PACK',
      note: 'مفتاح LS1؛ عدم تطابقه مع X01 يطلق Fault of Safe Door بعد 2s (قابل للنقل إلى X25 ص 77).',
      hazard: 'خطر سحق! يُمنع نهائياً عمل قصر (Jumper) على مفاتيح باب الأمان.',
    },
    {
      code: 'X01',
      en: 'Front Door 2 (LS3)',
      ar: 'باب الأمان الأمامي 2',
      scope: 'CABINET_PACK',
      note: 'مفتاح التحقق المزدوج LS3 للباب الأمامي في Safety Door Mode 1 (ص 9).',
      hazard: 'إلغاء القناة المزدوجة يبطل كشف تعطل المفتاح الأول LS1.',
    },
    {
      code: 'X02',
      en: 'Injector Protective Cover',
      ar: 'غطاء حماية وحدة الحقن',
      scope: 'MACHINE_FIELD',
      note: 'يمنع الحقن والتعبئة عند فتح غطاء الفوهة عند تفعيله في Special Fn 2 (ص 71).',
      hazard: 'خطر تناثر باكيليت ساخن وحروق في حال فتح غطاء الفوهة أثناء الحقن.',
    },
    {
      code: 'X03',
      en: 'Mold Close Stop',
      ar: 'نهاية إغلاق القالب',
      scope: 'MACHINE_FIELD',
      note: 'مفتاح نهاية الإغلاق الميكانيكي (تأكيد قفل الركبة بالكامل).',
    },
    {
      code: 'X04',
      en: 'Electric Eye Enter',
      ar: 'مدخل العين الكهربائية',
      scope: 'MACHINE_FIELD',
      note: 'يكشف سقوط القطعة في وضع Senr-Auto؛ عدم وصوله يطلق Failure of Sensor Inspection (ص 21).',
    },
    {
      code: 'X05',
      en: 'Feed Rotation Speed (RPM)',
      ar: 'حساس سرعة دوران البريمة',
      scope: 'CABINET_PACK',
      note: 'نبضات الحساس الحثي أمام ترس البريمة (1.5–2.5mm) لحساب R/M وكشف توقف الدوران.',
    },
    {
      code: 'X06',
      en: 'Before Nozzle Stop',
      ar: 'نهاية تقدم الفوهة',
      scope: 'MACHINE_FIELD',
      note: 'يحوّل تقدم الفوهة إلى السرعة البطيئة لحماية فوهة القالب عند تعطيل مسطرة الفوهة (ص 30).',
    },
    {
      code: 'X07',
      en: 'After Nozzle Stop',
      ar: 'نهاية تراجع الفوهة',
      scope: 'MACHINE_FIELD',
      note: 'مفتاح إيقاف تراجع وحدة الحقن للخلف في وضع الشوط (Travel Mode ص 30).',
    },
    // Group 1: X10–X17
    {
      code: 'X10',
      en: 'Lubricating Oil Low',
      ar: 'انخفاض مستوى زيت التشحيم',
      scope: 'MACHINE_FIELD',
      note: 'حساس عوامة خزان التشحيم المركزي؛ يمنع تآكل مفاصل الركبة.',
      hazard: 'التشغيل دون تشحيم يؤدي لتلف سريع في أعمدة الركبة (Tie-Bars & Toggle).',
    },
    {
      code: 'X11',
      en: 'Lubricating Press Low',
      ar: 'انخفاض ضغط التشحيم',
      scope: 'MACHINE_FIELD',
      note: 'حساس ضغط خط التشحيم أثناء نبضة OIL؛ غيابه يطلق إنذار Lubrication Failure (ص 36).',
    },
    {
      code: 'X12',
      en: 'Safe Valve Detection',
      ar: 'فحص صمام الأمان الهيدروليكي',
      scope: 'MACHINE_FIELD',
      note: 'مراقبة صمام الأمان الهيدروليكي للباب (أو نهاية فتح القالب عند تعطيل المسطرة ص 21).',
      hazard: 'عطل صمام الأمان يسمح ببقاء الضغط الهيدروليكي على أسطوانة الغلق عند فتح الباب.',
    },
    {
      code: 'X13',
      en: 'Ejection Before Stop',
      ar: 'نهاية تقدم القاذف',
      scope: 'MACHINE_FIELD',
      note: 'مفتاح نهاية شوط تقدم القاذف (عند العمل بنمط Stroke بدل المسطرة AD5).',
    },
    {
      code: 'X14',
      en: 'Ejection Return Stop',
      ar: 'نهاية تراجع القاذف',
      scope: 'MACHINE_FIELD',
      note: 'شرط أمان إلزامي قبل إغلاق القالب (ص 15) لمنع اصطدام القالب بدبابيس القاذف.',
      hazard: 'تجاهل X14 يسبب كسر دبابيس القاذف وتلف القالب عند الغلق!',
    },
    {
      code: 'X15',
      en: 'Back Door 1 (LS2)',
      ar: 'باب الأمان الخلفي 1',
      scope: 'CABINET_PACK',
      note: 'مفتاح الباب الخلفي LS2؛ فتحه يطلق Rear Safe Door Unclosed ويوقف المحرك في Mode 1.',
      hazard: 'خطر ميكانيكي جسيم خلف القالب؛ يجب أن يوقف المحرك فوراً.',
    },
    {
      code: 'X16',
      en: 'Back Door 2 (LS4)',
      ar: 'باب الأمان الخلفي 2',
      scope: 'MACHINE_FIELD',
      note: 'القناة الثانية للباب الخلفي LS4 في نظام التحقق المزدوج (ص 9 و ص 72).',
    },
    {
      code: 'X17',
      en: 'Safe Door Relay',
      ar: 'تلامس ريليه الأمان الخارجي',
      scope: 'MACHINE_FIELD',
      note: 'مراقبة تلامس ريليه الأمان الصلب (External Safety Relay Feedback).',
    },
    // Group 2: X20–X27
    {
      code: 'X20',
      en: 'Fine Adjust Teeth Count',
      ar: 'حساس عدّ أسنان ضبط القالب',
      scope: 'MACHINE_FIELD',
      note: 'نبضات ترس ضبط سمك القالب الأوتوماتيكي (Auto Mold Adjust ص 31).',
    },
    {
      code: 'X21',
      en: 'Front Mold Adjust Stop',
      ar: 'نهاية ضبط القالب للأمام (ترقيق)',
      scope: 'MACHINE_FIELD',
      note: 'حد نهاية شوط ترقيق القالب (Mold Thin Limit).',
    },
    {
      code: 'X22',
      en: 'Back Mold Adjust Stop',
      ar: 'نهاية ضبط القالب للخلف (تسميك)',
      scope: 'MACHINE_FIELD',
      note: 'حد نهاية شوط تسميك القالب (Mold Thick Limit).',
    },
    {
      code: 'X23',
      en: 'Robot Mold Close Permit',
      ar: 'سماح الذراع الميكانيكي بالغلق',
      scope: 'MACHINE_FIELD',
      note: 'إشارة الأمان من الروبوت (Euromap) للسماح ببدء إغلاق القالب (ص 15).',
    },
    {
      code: 'X24',
      en: 'Robot Ejector Permit',
      ar: 'سماح الذراع الميكانيكي بالقذف',
      scope: 'MACHINE_FIELD',
      note: 'إشارة من الروبوت تسمح بخروج القاذف بعد الإمساك بالقطعة.',
    },
    {
      code: 'X25',
      en: 'Mold Area / Standby X00',
      ar: 'حماية منطقة القالب / بديل X00',
      scope: 'MACHINE_FIELD',
      note: 'إشارة منطقة القالب؛ وتُستخدم كنقطة بديلة لـ X00 عند تفعيل Standby Function (ص 77).',
    },
    {
      code: 'X26',
      en: 'Auto Door Open Stop',
      ar: 'نهاية فتح باب الأمان الأوتوماتيكي',
      scope: 'MACHINE_FIELD',
      note: 'حد نهاية فتح الباب الأوتوماتيكي (Special Fn 4 ص 73).',
    },
    {
      code: 'X27',
      en: 'Motor Thermal Fault (O.L.)',
      ar: 'عطل المحرك الهيدروليكي O.L.',
      scope: 'CABINET_PACK',
      note: 'مدخل تلامس الريليه الحراري لمحرك المضخة 18.5kW؛ يطلق Motor Is Malfunction (ص 21).',
      hazard: 'لا تُعد التشغيل قبل فحص تيار الأطوار R/S/T 380V وسبب الحمل الزائد.',
    },
    // Group 3: X30–X37
    {
      code: 'X30',
      en: 'Core A Advance / Count',
      ar: 'دخول القلب A / عداد اللولبة',
      scope: 'MACHINE_FIELD',
      note: 'نهاية شوط دخول القلب A أو نبضات عدّ اللولبة (ص 33).',
    },
    {
      code: 'X31',
      en: 'Core A Return Limit',
      ar: 'تراجع القلب A',
      scope: 'MACHINE_FIELD',
      note: 'نهاية شوط تراجع القلب A (شرط قبل القذف عند تفعيل Core A).',
    },
    {
      code: 'X32',
      en: 'Core B Advance / Oil Lack',
      ar: 'دخول القلب B / نقص زيت',
      scope: 'MACHINE_FIELD',
      note: 'نهاية دخول القلب B أو إنذار نقص الزيت المؤخر (Lack of Oil Delay Alarm ص 72).',
    },
    {
      code: 'X33',
      en: 'Core B Return Limit',
      ar: 'تراجع القلب B',
      scope: 'MACHINE_FIELD',
      note: 'نهاية شوط تراجع القلب B.',
    },
    {
      code: 'X34',
      en: 'Door Open Key / Core C In',
      ar: 'زر فتح الباب / دخول القلب C',
      scope: 'MACHINE_FIELD',
      note: 'زر فتح الباب الأوتوماتيكي (Photo 1) أو نهاية دخول القلب C (ص 82).',
    },
    {
      code: 'X35',
      en: 'Door Close Key / Core C Out',
      ar: 'زر غلق الباب / تراجع القلب C',
      scope: 'MACHINE_FIELD',
      note: 'زر غلق الباب الأوتوماتيكي (Photo 1) أو نهاية تراجع القلب C.',
    },
    {
      code: 'X36',
      en: 'Accumulator Low / Core D In',
      ar: 'الحد الأدنى للمركم / قلب D',
      scope: 'MACHINE_FIELD',
      note: 'حد الضغط الأدنى لمركم النيتروجين (Photo 1) أو دخول القلب D.',
    },
    {
      code: 'X37',
      en: 'Accumulator High / Core D Out',
      ar: 'الحد الأعلى للمركم / قلب D',
      scope: 'MACHINE_FIELD',
      note: 'حد الضغط الأعلى لمركم النيتروجين لإيقاف الشحن (Photo 1) أو تراجع القلب D.',
    },
  ];

  // Position all 32 X terminals in 4 exact visual groups matching the uploaded faceplate photo
  xSpecs.forEach((spec, i) => {
    const groupIdx = Math.floor(i / 8); // 0..3
    const inGroupIdx = i % 8; // 0..7
    const groupBaseY = -1.42 + groupIdx * 0.69;
    const y = Number((groupBaseY + inGroupIdx * 0.072).toFixed(3));
    pins.push({
      id: `mc_${spec.code.toLowerCase()}`,
      code: spec.code,
      label: `${spec.code} (${spec.en})`,
      arabicFunction: spec.ar,
      type: 'IN_NPN',
      direction: 'INPUT',
      wiringScope: spec.scope,
      voltage: '0V Active (XCOM)',
      offset: [-1.78, y, 0.28],
      side: 'left',
      maintenanceNote: spec.note,
      hazardNote: spec.hazard,
    });
  });

  // 3b. LEFT BARRIER GROUP-BAR PHYSICAL SCREWS (+24V top + 3 XCOM commons matching real photo)
  pins.push(
    {
      id: 'mc_left_24v',
      code: '+24V',
      label: '+24V Input Barrier Feed',
      arabicFunction: 'تغذية +24V لحساسات ومفاتيح الشريط الأيسر',
      type: 'DC_POS',
      direction: 'SUPPLY',
      wiringScope: 'CABINET_PACK',
      voltage: '+24V DC',
      offset: [-1.78, 1.245, 0.28],
      side: 'left',
      maintenanceNote: 'برغي تغذية +24V أعلى شريط المداخل لتغذية الحساسات الحثية (مثل B5 X05) ومفاتيح الحدود.',
      hazardNote: 'تجنب تلامس +24V مع XCOM وإلا تفعل حماية القصر في MEAN WELL LRS-350-24.',
    },
    {
      id: 'mc_xcom_3',
      code: 'XCOM',
      label: 'XCOM Bank 3 (X20–X27)',
      arabicFunction: 'المشترك السالب XCOM للمجموعة X20–X27',
      type: 'DC_GND',
      direction: 'SUPPLY',
      wiringScope: 'MACHINE_FIELD',
      voltage: '0V DC (XCOM)',
      offset: [-1.78, 0.555, 0.28],
      side: 'left',
      maintenanceNote: 'برغي السالب المشترك لمجموعة مداخل X20–X27 (بما فيها إنذار المحرك X27).',
    },
    {
      id: 'mc_xcom_2',
      code: 'XCOM',
      label: 'XCOM Bank 2 (X10–X17)',
      arabicFunction: 'المشترك السالب XCOM للمجموعة X10–X17',
      type: 'DC_GND',
      direction: 'SUPPLY',
      wiringScope: 'MACHINE_FIELD',
      voltage: '0V DC (XCOM)',
      offset: [-1.78, -0.135, 0.28],
      side: 'left',
      maintenanceNote: 'برغي السالب المشترك لمفاتيح الباب الخلفي X15/X16 وقاذف القالب X13/X14.',
    },
    {
      id: 'mc_xcom_1',
      code: 'XCOM',
      label: 'XCOM Bank 1 (X00–X07)',
      arabicFunction: 'المشترك السالب XCOM للمجموعة X00–X07',
      type: 'DC_GND',
      direction: 'SUPPLY',
      wiringScope: 'CABINET_PACK',
      voltage: '0V DC (XCOM)',
      offset: [-1.78, -0.825, 0.28],
      side: 'left',
      maintenanceNote: 'برغي السالب المشترك الرئيسي لمفاتيح الأمان الأمامية X00/X01 وحساس البريمة X05؛ متصل بـ -V من LRS-350-24.',
    },
  );

  // 4. COMPLETE RIGHT DUAL-ROW BARRIER STRIP: ALL 27 Y OUTPUTS (Y00–Y32) + P2/F1/P1
  const ySpecs: Array<{
    code: string;
    en: string;
    ar: string;
    scope: PinWiringScope;
    note: string;
    hazard?: string;
  }> = [
    // Group 0: Y00–Y07
    {
      code: 'Y00',
      en: 'Mold Close',
      ar: 'صمام إغلاق القالب',
      scope: 'CABINET_PACK',
      note: 'يغذي ملف صمام إغلاق القالب عبر وحدة العزل EK112T.',
      hazard: 'تأكد من سلامة X00/X01 وتراجع القاذف X14 قبل تفعيل Y00.',
    },
    {
      code: 'Y01',
      en: 'Nozzle Advance',
      ar: 'صمام تقدم الفوهة',
      scope: 'CABINET_PACK',
      note: 'تقدم وحدة الحقن نحو القالب عبر EK112T.',
    },
    {
      code: 'Y02',
      en: 'Inject',
      ar: 'صمام حقن الباكيليت',
      scope: 'CABINET_PACK',
      note: 'تنفيذ مراحل الحقن الخمس (1–5) والضغط المستمر (Hold Pressure 1–4).',
      hazard: 'تُمنع الحركة إذا لم تصل الحرارة للمجال أو لم ينتهِ مؤقت Cool Boot.',
    },
    {
      code: 'Y03',
      en: 'Feed / Charge',
      ar: 'صمام تدوير البريمة للتعبئة',
      scope: 'CABINET_PACK',
      note: 'تدوير المحرك الهيدروليكي للبريمة مع الضغط العكسي P2 ومراقبة X05.',
    },
    {
      code: 'Y04',
      en: 'Suck Back (Decompression)',
      ar: 'صمام سحب البريمة للخلف',
      scope: 'MACHINE_FIELD',
      note: 'سحب البريمة خطياً لتفريغ الضغط ومنع سيلان المادة من الفوهة (ص 28).',
    },
    {
      code: 'Y05',
      en: 'Nozzle Return',
      ar: 'صمام تراجع الفوهة',
      scope: 'MACHINE_FIELD',
      note: 'تراجع وحدة الحقن للخلف بعد التعبئة أو التبريد (ص 30).',
    },
    {
      code: 'Y06',
      en: 'Mold Open',
      ar: 'صمام فتح القالب',
      scope: 'CABINET_PACK',
      note: 'فتح القالب بأربع سرعات متدرجة؛ قابل للنقل الطارئ إلى Y26 (ص 77).',
    },
    {
      code: 'Y07',
      en: 'Ejector Advance',
      ar: 'صمام تقدم القاذف',
      scope: 'MACHINE_FIELD',
      note: 'إخراج قطعة الباكيليت المتصلبة بعد وصول القالب لنهاية الفتح (ص 32).',
    },
    // Group 1: Y10–Y17
    {
      code: 'Y10',
      en: 'Ejector Return',
      ar: 'صمام تراجع القاذف',
      scope: 'MACHINE_FIELD',
      note: 'إرجاع القاذف لموضع الخلف حتى تفعيل مفتاح X14.',
    },
    {
      code: 'Y11',
      en: 'Mold Thin (Adjust Fwd)',
      ar: 'ضبط القالب للأمام (ترقيق)',
      scope: 'MACHINE_FIELD',
      note: 'تدوير محرك ضبط ارتفاع القالب لتقليل السماكة (ص 31).',
    },
    {
      code: 'Y12',
      en: 'Differential Mold Lock',
      ar: 'صمام الإغلاق التفاضلي السريع',
      scope: 'MACHINE_FIELD',
      note: 'يعمل أثناء شوط الغلق السريع عند تفعيل Differential Mold Close (ص 24).',
    },
    {
      code: 'Y13',
      en: 'Mold Thick (Adjust Back)',
      ar: 'ضبط القالب للخلف (تسميك)',
      scope: 'MACHINE_FIELD',
      note: 'تدوير محرك ضبط القالب لزيادة السماكة.',
    },
    {
      code: 'Y14',
      en: 'Mold Open Buffer',
      ar: 'صمام تخميد فتح القالب',
      scope: 'MACHINE_FIELD',
      note: 'تخفيف الصدمة الهيدروليكية عند بدء ونهاية فتح القالب.',
    },
    {
      code: 'Y15',
      en: 'Fault Alarm Bell',
      ar: 'جرس ومنبه الأعطال',
      scope: 'MACHINE_FIELD',
      note: 'يُفعّل منبه الإنذار الخارجي خلال زمن Fault Alarm Time (ص 36).',
    },
    {
      code: 'Y16',
      en: 'Low-Press Mold Protect',
      ar: 'صمام حماية القالب بالضغط المنخفض',
      scope: 'CABINET_PACK',
      note: 'حماية القالب بضغط منخفض (20 Bar) قبل القفل العالي لتفادي تلفه عند وجود عائق.',
    },
    {
      code: 'Y17',
      en: 'High-Press Mold Lock',
      ar: 'صمام قفل الضغط العالي 160 Bar',
      scope: 'CABINET_PACK',
      note: 'تطبيق قوة الإغلاق الكاملة بعد اجتياز نقطة الحماية على المسطرة AD1.',
      hazard: 'توليد قوة قفل كاملة (140 طن) — يشترط خلو القالب تماماً.',
    },
    // Group 2: Y20–Y27
    {
      code: 'Y20',
      en: 'Mold Open Finished (Robot)',
      ar: 'إشارة اكتمال الفتح للروبوت',
      scope: 'MACHINE_FIELD',
      note: 'مخرج جاف/24V يُعلم الذراع الميكانيكي بأن القالب مفتوح بالكامل (ص 25).',
    },
    {
      code: 'Y21',
      en: 'Ejector Finished (Robot)',
      ar: 'إشارة اكتمال القذف للروبوت',
      scope: 'MACHINE_FIELD',
      note: 'يُعلم الروبوت بانتهاء شوط القذف.',
    },
    {
      code: 'Y22',
      en: 'Fully Auto Status (Robot)',
      ar: 'إشارة الوضع الأوتوماتيكي للروبوت',
      scope: 'MACHINE_FIELD',
      note: 'يُفعّل عند تشغيل الآلة في الوضع الأوتوماتيكي الكامل.',
    },
    {
      code: 'Y23',
      en: 'Male Mold Air Blow',
      ar: 'نفخ هواء القالب المتحرك (ذكر)',
      scope: 'MACHINE_FIELD',
      note: 'صمام هواء لفصل القطعة عن القالب المتحرك (ص 35 و Photo 2).',
    },
    {
      code: 'Y24',
      en: 'Female Mold Air Blow',
      ar: 'نفخ هواء القالب الثابت (أنثى)',
      scope: 'MACHINE_FIELD',
      note: 'صمام هواء لفصل القطعة عن القالب الثابت (ص 35 و Photo 2).',
    },
    {
      code: 'Y25',
      en: 'Core A In',
      ar: 'صمام دخول القلب A',
      scope: 'MACHINE_FIELD',
      note: 'تحريك القلب الجانبي A للداخل قبل الإغلاق أو الحقن (ص 33).',
    },
    {
      code: 'Y26',
      en: 'Core A Out / Standby Y06',
      ar: 'خروج القلب A / بديل طوارئ Y06',
      scope: 'MACHINE_FIELD',
      note: 'تحريك القلب A للخارج؛ كما يُستخدم بديلاً طارئاً لـ Y06 من صفحة Standby (ص 77).',
    },
    {
      code: 'Y27',
      en: 'Core B In',
      ar: 'صمام دخول القلب B',
      scope: 'MACHINE_FIELD',
      note: 'تحريك القلب الجانبي B للداخل (Photo 2).',
    },
    // Group 3: Y30–Y32
    {
      code: 'Y30',
      en: 'Core B Out',
      ar: 'صمام خروج القلب B',
      scope: 'MACHINE_FIELD',
      note: 'تحريك القلب الجانبي B للخارج (Photo 2).',
    },
    {
      code: 'Y31',
      en: 'Nitrogen Recharge',
      ar: 'شحن مركم النيتروجين',
      scope: 'MACHINE_FIELD',
      note: 'شحن المركم الهيدروليكي عند تفعيل Nitrogen Function (ص 73 و Photo 2).',
    },
    {
      code: 'Y32',
      en: 'Nitrogen Release',
      ar: 'تفريغ مركم النيتروجين',
      scope: 'MACHINE_FIELD',
      note: 'تفريغ ضغط مركم النيتروجين بأمان (ص 18 و Photo 2).',
    },
  ];

  ySpecs.forEach((spec, i) => {
    const groupIdx = Math.floor(i / 8); // 0..3
    const inGroupIdx = i % 8; // 0..7
    const groupBaseY = -1.42 + groupIdx * 0.69;
    const y = Number((groupBaseY + inGroupIdx * 0.072).toFixed(3));
    pins.push({
      id: `mc_${spec.code.toLowerCase()}`,
      code: spec.code,
      label: `${spec.code} (${spec.en})`,
      arabicFunction: spec.ar,
      type: 'OUT_24V',
      direction: 'OUTPUT',
      wiringScope: spec.scope,
      voltage: '24V DC (YCOM)',
      offset: [1.78, y, 0.28],
      side: 'right',
      maintenanceNote: spec.note,
      hazardNote: spec.hazard,
    });
  });

  // 4b. RIGHT BARRIER 3 PHYSICAL YCOM COMMON SCREWS (matching real photo)
  pins.push(
    {
      id: 'mc_ycom_3',
      code: 'YCOM',
      label: 'YCOM Bank 3 (Y20–Y32)',
      arabicFunction: 'المشترك الموجب +24V YCOM للمجموعة Y20–Y32',
      type: 'DC_POS',
      direction: 'SUPPLY',
      wiringScope: 'MACHINE_FIELD',
      voltage: '+24V DC Common',
      offset: [1.78, 0.555, 0.28],
      side: 'right',
      maintenanceNote: 'الطرف المشترك YCOM لمخارج القلوب الجانبية ونفخ الهواء والمركم Y20–Y32.',
    },
    {
      id: 'mc_ycom_2',
      code: 'YCOM',
      label: 'YCOM Bank 2 (Y10–Y17)',
      arabicFunction: 'المشترك الموجب +24V YCOM للمجموعة Y10–Y17',
      type: 'DC_POS',
      direction: 'SUPPLY',
      wiringScope: 'MACHINE_FIELD',
      voltage: '+24V DC Common',
      offset: [1.78, -0.135, 0.28],
      side: 'right',
      maintenanceNote: 'الطرف المشترك YCOM لمخارج حماية القالب Y16 والقفل العالي Y17 وضبط سماكة القالب.',
    },
    {
      id: 'mc_ycom_1',
      code: 'YCOM',
      label: 'YCOM Bank 1 (Y00–Y07)',
      arabicFunction: 'المشترك الموجب +24V YCOM للمجموعة Y00–Y07',
      type: 'DC_POS',
      direction: 'SUPPLY',
      wiringScope: 'MACHINE_FIELD',
      voltage: '+24V DC Common',
      offset: [1.78, -0.825, 0.28],
      side: 'right',
      maintenanceNote: 'الطرف المشترك YCOM لمخارج الدورة الرئيسية Y00–Y07 (إغلاق/حقن/تعبئة/فتح).',
    },
  );

  // Top-right Proportional Valves: 6 separate +/- poles (+P2/-P2, +F1/-F1, +P1/-P1) matching Photo 2
  pins.push(
    {
      id: 'mc_p2_pos',
      code: '+P2',
      label: '+P2 (Back Pressure +)',
      arabicFunction: 'القطب الموجب لتناسبي الضغط العكسي (+P2)',
      type: 'PROP_DAC',
      direction: 'DAC_OUT',
      wiringScope: 'CABINET_PACK',
      voltage: '0–800mA + (10–20Ω)',
      offset: [1.78, 0.9, 0.28],
      side: 'right',
      maintenanceNote: 'معايرة خطية 0–160 Bar في Back Pressure Pre-Adjustment (ص 68 · 12Ω قياسياً).',
    },
    {
      id: 'mc_p2_neg',
      code: '-P2',
      label: '-P2 (Back Pressure Return -)',
      arabicFunction: 'القطب السالب الراجع لتناسبي الضغط العكسي (-P2)',
      type: 'PROP_DAC',
      direction: 'DAC_OUT',
      wiringScope: 'CABINET_PACK',
      voltage: '0–800mA Return (-)',
      offset: [1.78, 0.972, 0.28],
      side: 'right',
      maintenanceNote: 'خط العودة السالب لملف الضغط العكسي P2 نحو المرجع ACM / السالب المشترك.',
    },
    {
      id: 'mc_f1_pos',
      code: '+F1',
      label: '+F1 (Speed / Flow +)',
      arabicFunction: 'القطب الموجب لتناسبي التدفق والسرعة (+F1)',
      type: 'PROP_DAC',
      direction: 'DAC_OUT',
      wiringScope: 'CABINET_PACK',
      voltage: '0–800mA + (40Ω)',
      offset: [1.78, 1.08, 0.28],
      side: 'right',
      maintenanceNote: 'معايرة خطية 0–99% في Flux Pre-Adjustment (ص 67 · مقاومة الملف 40Ω).',
    },
    {
      id: 'mc_f1_neg',
      code: '-F1',
      label: '-F1 (Speed / Flow Return -)',
      arabicFunction: 'القطب السالب الراجع لتناسبي التدفق والسرعة (-F1)',
      type: 'PROP_DAC',
      direction: 'DAC_OUT',
      wiringScope: 'CABINET_PACK',
      voltage: '0–800mA Return (-)',
      offset: [1.78, 1.152, 0.28],
      side: 'right',
      maintenanceNote: 'خط العودة السالب لقناة التدفق F1 لإغلاق دائرة التيار التناسبي.',
    },
    {
      id: 'mc_p1_pos',
      code: '+P1',
      label: '+P1 (System Pressure +)',
      arabicFunction: 'القطب الموجب لتناسبي الضغط الرئيسي (+P1)',
      type: 'PROP_DAC',
      direction: 'DAC_OUT',
      wiringScope: 'CABINET_PACK',
      voltage: '0–800mA + (10–20Ω)',
      offset: [1.78, 1.26, 0.28],
      side: 'right',
      maintenanceNote: 'معايرة خطية 0–160 Bar في Pressure Pre-Adjustment (ص 66 · 10–20Ω).',
      hazardNote: 'قصر ملف P1 يرفع ضغط النظام للحد الأقصى 160 Bar فجأة — افحص مقاومة الملف قبل التشغيل.',
    },
    {
      id: 'mc_p1_neg',
      code: '-P1',
      label: '-P1 (System Pressure Return -)',
      arabicFunction: 'القطب السالب الراجع لتناسبي الضغط الرئيسي (-P1)',
      type: 'PROP_DAC',
      direction: 'DAC_OUT',
      wiringScope: 'CABINET_PACK',
      voltage: '0–800mA Return (-)',
      offset: [1.78, 1.332, 0.28],
      side: 'right',
      maintenanceNote: 'خط العودة السالب لقناة الضغط P1 نحو المرجع التماثلي ACM في VFD-VJ.',
    },
  );

  // 5. BOTTOM-LEFT 6 THERMOCOUPLES AS 12 PHYSICAL POLES (K0+ / K0- .. K5+ / K5-)
  // Horizontal spacing between + and - screws = 0.09 units matching the real green header!
  const kChannels = [
    { base: 'k0', code: 'K0', en: 'Nozzle TC', ar: 'ثيرموكبل الفوهة (Nozzle)', scope: 'CABINET_PACK' as PinWiringScope },
    { base: 'k1', code: 'K1', en: 'Zone 1 TC', ar: 'ثيرموكبل المنطقة 1', scope: 'MACHINE_FIELD' as PinWiringScope },
    { base: 'k2', code: 'K2', en: 'Zone 2 TC', ar: 'ثيرموكبل المنطقة 2', scope: 'MACHINE_FIELD' as PinWiringScope },
    { base: 'k3', code: 'K3', en: 'Zone 3 TC', ar: 'ثيرموكبل المنطقة 3', scope: 'MACHINE_FIELD' as PinWiringScope },
    { base: 'k4', code: 'K4', en: 'Zone 4 TC', ar: 'ثيرموكبل المنطقة 4', scope: 'MACHINE_FIELD' as PinWiringScope },
    { base: 'k5', code: 'K5', en: 'Zone 5 / Oil TC', ar: 'ثيرموكبل المنطقة 5 / حرارة الزيت', scope: 'MACHINE_FIELD' as PinWiringScope },
  ];
  kChannels.forEach((k, idx) => {
    const centerX = -1.18 + idx * 0.22;
    pins.push(
      {
        id: `mc_${k.base}_pos`,
        code: `${k.code}+`,
        label: `${k.code}+ (${k.en} Positive)`,
        arabicFunction: `${k.ar} — القطب الموجب (+)`,
        type: 'THERMOCOUPLE',
        direction: 'ANALOG',
        wiringScope: k.scope,
        voltage: '+0–45 mV (K-Type +)',
        offset: [Number((centerX - 0.045).toFixed(3)), -1.82, 0.28],
        side: 'bottom',
        maintenanceNote:
          'القطب الموجب (+) للمزدوجة الحرارية نوع K (أحمر/كروميل)؛ أرّض الدرع الخارجي (<4Ω ص 7).',
        hazardNote: 'انقطاع الثيرموكبل يعرض 999.9°C ويمنع الحقن؛ عكس القطبية يسبب تسخيناً مفرطاً خطيراً!',
      },
      {
        id: `mc_${k.base}_neg`,
        code: `${k.code}-`,
        label: `${k.code}- (${k.en} Negative)`,
        arabicFunction: `${k.ar} — القطب السالب (-)`,
        type: 'THERMOCOUPLE',
        direction: 'ANALOG',
        wiringScope: k.scope,
        voltage: '0 mV Ref (K-Type -)',
        offset: [Number((centerX + 0.045).toFixed(3)), -1.82, 0.28],
        side: 'bottom',
        maintenanceNote:
          'القطب السالب (-) للمزدوجة الحرارية نوع K (أزرق/ألوميل)؛ يجب إحكام ربطه لمنع قراءة خاطئة.',
        hazardNote: 'عكس القطب السالب مع الموجب يعطي قراءة حرارة متناقصة ويدفع السخانات للعمل المستمر!',
      },
    );
  });

  // 6. BOTTOM-RIGHT 12-PIN HEATER, LUBE & STAR-DELTA HEADER (+24V, T0–T5, NC, OIL, Δ, Y, M)
  const brDefs: Array<{
    id: string;
    code: string;
    label: string;
    ar: string;
    type: PinType;
    dir: CabinetPin['direction'];
    scope: PinWiringScope;
    note: string;
    hazard?: string;
  }> = [
    {
      id: 'mc_br_24v',
      code: '+24V',
      label: 'BR +24V (Heater/Motor Com)',
      ar: 'تغذية +24V مشتركة لمخارج السخانات والمحرك',
      type: 'DC_POS',
      dir: 'SUPPLY',
      scope: 'MACHINE_FIELD',
      note: 'نقطة +24V المشتركة لتغذية عوازل السخانات T0–T5 ومخارج المحرك.',
    },
    {
      id: 'mc_t0',
      code: 'T0',
      label: 'T0 (Nozzle/Barrel Heater Call)',
      ar: 'مخرج تسخين الفوهة / الأسطوانة T0 → EK112T',
      type: 'HEATER_MOTOR',
      dir: 'OUTPUT',
      scope: 'CABINET_PACK',
      note: 'يستدعي مدخل T00 في EK112T لتشغيل الكونتاكتور الرئيسي KM1 الخاص بمقاومات التسخين الأولى.',
      hazard: 'لا توصل 220V AC مباشرة على T0؛ يجب المرور دائماً عبر عزل EK112T.',
    },
    {
      id: 'mc_t1',
      code: 'T1',
      label: 'T1 (Heater Zone 1)',
      ar: 'مخرج سخان المنطقة 1 (T1)',
      type: 'HEATER_MOTOR',
      dir: 'OUTPUT',
      scope: 'MACHINE_FIELD',
      note: 'أمر تحكم PID لمنطقة التسخين الأولى عبر EK112T T01.',
    },
    {
      id: 'mc_t2',
      code: 'T2',
      label: 'T2 (Heater Zone 2)',
      ar: 'مخرج سخان المنطقة 2 (T2)',
      type: 'HEATER_MOTOR',
      dir: 'OUTPUT',
      scope: 'MACHINE_FIELD',
      note: 'أمر تحكم PID لمنطقة التسخين الثانية عبر EK112T T02.',
    },
    {
      id: 'mc_t3',
      code: 'T3',
      label: 'T3 (Mold Heater Bank Call)',
      ar: 'مخرج تسخين القالب T3 → EK112T',
      type: 'HEATER_MOTOR',
      dir: 'OUTPUT',
      scope: 'CABINET_PACK',
      note: 'يستدعي مدخل T03 في EK112T لتشغيل الكونتاكتور الرئيسي KM2 الخاص بمقاومات تسخين قالب الباكيليت.',
      hazard: 'تلف سخان القالب يسبب عدم تصلب الباكيليت؛ افحص استجابة KM2 عبر EK112T R2.',
    },
    {
      id: 'mc_t4',
      code: 'T4',
      label: 'T4 (Heater Zone 4)',
      ar: 'مخرج سخان المنطقة 4 (T4)',
      type: 'HEATER_MOTOR',
      dir: 'OUTPUT',
      scope: 'MACHINE_FIELD',
      note: 'أمر تحكم PID لمنطقة تسخين القالب الرابعة عبر EK112T T04.',
    },
    {
      id: 'mc_t5',
      code: 'T5',
      label: 'T5 (Heater Zone 5)',
      ar: 'مخرج سخان المنطقة 5 (T5)',
      type: 'HEATER_MOTOR',
      dir: 'OUTPUT',
      scope: 'MACHINE_FIELD',
      note: 'أمر تحكم PID لمنطقة تسخين القالب الخامسة عبر EK112T T05.',
    },
    {
      id: 'mc_nc',
      code: 'NC',
      label: 'NC (Spare / Not Connected)',
      ar: 'طرف احتياطي غير موصول (NC)',
      type: 'HEATER_MOTOR',
      dir: 'OUTPUT',
      scope: 'MACHINE_FIELD',
      note: 'طرف عزل احتياطي غير مستخدم في الشريط السفلي الأيمن.',
    },
    {
      id: 'mc_oil',
      code: 'OIL',
      label: 'OIL (Central Lubrication Pump)',
      ar: 'مخرج مضخة التشحيم المركزي (OIL)',
      type: 'HEATER_MOTOR',
      dir: 'OUTPUT',
      scope: 'MACHINE_FIELD',
      note: 'يشغّل مضخة التشحيم الأوتوماتيكية لمفاصل الركبة بعد عدد محدد من الدورات (ص 36).',
    },
    {
      id: 'mc_delta',
      code: 'Δ',
      label: 'Δ (Delta Motor Contactor)',
      ar: 'أمر تحويل المحرك إلى مثلث (Δ)',
      type: 'HEATER_MOTOR',
      dir: 'OUTPUT',
      scope: 'MACHINE_FIELD',
      note: 'مخرج تحويل نجمة/مثلث (MΔ) في الآلات غير السيرفو بعد 2.0s من الإقلاع.',
      hazard: 'يشترط تعشيق كهربائي وميكانيكي بين Y و Δ لمنع قصر 380V ثلاثي الطور!',
    },
    {
      id: 'mc_star',
      code: 'Y',
      label: 'Y (Star Motor Contactor)',
      ar: 'أمر إقلاع المحرك نجمة (Y)',
      type: 'HEATER_MOTOR',
      dir: 'OUTPUT',
      scope: 'MACHINE_FIELD',
      note: 'مخرج إقلاع نجمة (MY) لتخفيض تيار البدء للمحرك الهيدروليكي.',
    },
    {
      id: 'mc_motor_m',
      code: 'M',
      label: 'M (Main Motor Run → VFD-VJ MI1/RUN)',
      ar: 'أمر تشغيل المحرك الرئيسي M (إلى VFD-VJ MI1/RUN)',
      type: 'HEATER_MOTOR',
      dir: 'OUTPUT',
      scope: 'CABINET_PACK',
      note: 'أمر التمكين والتشغيل الرئيسي للمضخة الهيدروليكية 18.5kW المتصل مباشرة بمدخل MI1/RUN على لوحة DELTA VFD-VJ.',
    },
  ];
  brDefs.forEach((d, idx) => {
    const x = Number((0.48 + (idx + 0.5) * 0.085).toFixed(3));
    pins.push({
      id: d.id,
      code: d.code,
      label: d.label,
      arabicFunction: d.ar,
      type: d.type,
      direction: d.dir,
      wiringScope: d.scope,
      voltage: d.type === 'DC_POS' ? '+24V DC' : '24V Opto → EK112T',
      offset: [x, -1.82, 0.28],
      side: 'bottom',
      maintenanceNote: d.note,
      hazardNote: d.hazard,
    });
  });

  return pins;
}

/**
 * Generates all 28 physical terminals of the real EK112T isolation module
 * matching the uploaded front hardware photo (20261130_155314_60617d96.heic):
 * - Top-Left 6-pin HV AC Phoenix block: L, R3, R2, R1, R0, N
 * - Top-Right 10-pin Control/Power Phoenix block: T06..T00, +TCOM, +24V, 24VG
 * - Bottom 12-pin Isolated Relay/Solenoid block: X10..X00, +YCOM
 */
function buildEk112tPins(): CabinetPin[] {
  const pins: CabinetPin[] = [];

  // 1. TOP-LEFT 6-PIN HIGH VOLTAGE AC HEADER (L, R3, R2, R1, R0, N)
  const topHv: Array<{
    id: string;
    code: string;
    label: string;
    ar: string;
    scope: PinWiringScope;
    note: string;
    hazard: string;
  }> = [
    {
      id: 'ek_ac_l',
      code: 'L',
      label: '相线/L (220V AC Live)',
      ar: 'مدخل الطور 220V AC (مشترك الريليهات)',
      scope: 'CABINET_PACK',
      note: 'خط الطور 220V AC المغذي لتلامسات الجهد العالي R0–R3 داخل وحدة EK112T.',
      hazard: '高压危险 HIGH VOLTAGE (220V AC) — افصل القاطع الرئيسي قبل الفحص أو التبديل.',
    },
    {
      id: 'ek_r3',
      code: 'R3',
      label: 'R3 (HV Relay Out 3)',
      ar: 'مخرج ريليه الجهد العالي R3 (تسخين/ملحق)',
      scope: 'MACHINE_FIELD',
      note: 'مخرج تلامس 220V AC المعزول لقيادة كونتاكتورات التسخين أو الملحقات.',
      hazard: 'يحمل 220V AC عند تفعيل القناة — يمنع ربطه مع خطوط 24V DC.',
    },
    {
      id: 'ek_r2',
      code: 'R2',
      label: 'R2 (220V AC → Contactor KM2)',
      ar: 'مخرج 220V AC لقيادة كونتاكتور سخانات القالب KM2',
      scope: 'CABINET_PACK',
      note: 'مخرج تلامس معزول 220V AC يشغّل ملف A1 لكونتاكتور مقاومات تسخين القالب KM2 (عند أمر T03).',
      hazard: 'خطر صعق كهربائي 220V AC — قس الجهد بين R2 و N بمقياس CAT III.',
    },
    {
      id: 'ek_r1',
      code: 'R1',
      label: 'R1 (220V AC → Contactor KM1)',
      ar: 'مخرج 220V AC لقيادة كونتاكتور سخانات الأسطوانة KM1',
      scope: 'CABINET_PACK',
      note: 'مخرج تلامس معزول 220V AC يشغّل ملف A1 لكونتاكتور مقاومات التسخين KM1 (عند أمر T00).',
      hazard: 'خطر صعق كهربائي 220V AC — افصل القاطع قبل فحص أطراف الكونتاكتور.',
    },
    {
      id: 'ek_ac_out',
      code: 'R0',
      label: 'R0 (HV Main Drive / HC)',
      ar: 'مخرج ريليه القدرة الرئيسي R0 (محرك/تسخين)',
      scope: 'CABINET_PACK',
      note: 'المخرج الرئيسي 220V AC المتجه إلى قسم القدرة (DELTA VFD-VJ / كونتاكتورات التسخين HC0–HC5).',
      hazard: '高压危险 HIGH VOLTAGE (220V AC) — التلامس المباشر مميت؛ التزم بالعزل LOTO.',
    },
    {
      id: 'ek_ac_n',
      code: 'N',
      label: '零线/N (220V AC Neutral)',
      ar: 'خط الحيادي 220V AC (Neutral)',
      scope: 'CABINET_PACK',
      note: 'مرجع الحيادي 220V AC لدوائر مخارج الجهد العالي R0–R3.',
      hazard: 'لا تخلط الحيادي N مع السالب 24VG مطلقاً!',
    },
  ];
  topHv.forEach((d, i) => {
    pins.push({
      id: d.id,
      code: d.code,
      label: d.label,
      arabicFunction: d.ar,
      type: 'HEATER_MOTOR',
      direction: 'AC_DRIVE',
      wiringScope: d.scope,
      voltage: '220V AC HV',
      offset: [Number((-1.5 + i * 0.195).toFixed(3)), 0.81, 0.26],
      side: 'top',
      maintenanceNote: d.note,
      hazardNote: d.hazard,
    });
  });

  // 2. TOP-RIGHT 10-PIN INPUT POWER & HEATER CONTROL BLOCK (T06..T00, +TCOM, +24V, 24VG)
  const topCtrl: Array<{
    id: string;
    code: string;
    label: string;
    ar: string;
    type: PinType;
    dir: CabinetPin['direction'];
    scope: PinWiringScope;
    v: string;
    note: string;
    hazard?: string;
  }> = [
    {
      id: 'ek_t06',
      code: 'T06',
      label: 'T06 (Motor/Oil Opto-In)',
      ar: 'مدخل عزل التشحيم / المحرك T06',
      type: 'HEATER_MOTOR',
      dir: 'COIL_IN',
      scope: 'MACHINE_FIELD',
      v: '24V Opto-In',
      note: 'مدخل معزول ضوئياً لاستقبال إشارة التشحيم OIL أو أوامر إقلاع المحرك.',
    },
    {
      id: 'ek_t05',
      code: 'T05',
      label: 'T05 (Zone 5 Heater In)',
      ar: 'مدخل عزل سخان المنطقة 5',
      type: 'HEATER_MOTOR',
      dir: 'COIL_IN',
      scope: 'MACHINE_FIELD',
      v: '24V Opto-In',
      note: 'يستقبل إشارة T5 من MC600AM لقيادة كونتاكتور التسخين الخامس.',
    },
    {
      id: 'ek_t04',
      code: 'T04',
      label: 'T04 (Zone 4 Heater In)',
      ar: 'مدخل عزل سخان المنطقة 4',
      type: 'HEATER_MOTOR',
      dir: 'COIL_IN',
      scope: 'MACHINE_FIELD',
      v: '24V Opto-In',
      note: 'يستقبل إشارة T4 من MC600AM لقيادة سخان المنطقة الرابعة.',
    },
    {
      id: 'ek_t03',
      code: 'T03',
      label: 'T03 (Mold Heater Opto-In → KM2)',
      ar: 'مدخل عزل تسخين القالب T03 (يشغّل R2 → KM2)',
      type: 'HEATER_MOTOR',
      dir: 'COIL_IN',
      scope: 'CABINET_PACK',
      v: '24V Opto-In',
      note: 'يستقبل إشارة T3 من MC600AM لتفعيل مخرج الجهد العالي R2 وقيادة كونتاكتور القالب KM2.',
    },
    {
      id: 'ek_t02',
      code: 'T02',
      label: 'T02 (Zone 2 Heater In)',
      ar: 'مدخل عزل سخان المنطقة 2',
      type: 'HEATER_MOTOR',
      dir: 'COIL_IN',
      scope: 'MACHINE_FIELD',
      v: '24V Opto-In',
      note: 'يستقبل إشارة T2 من MC600AM لقيادة سخان المنطقة الثانية.',
    },
    {
      id: 'ek_t01',
      code: 'T01',
      label: 'T01 (Zone 1 Heater In)',
      ar: 'مدخل عزل سخان المنطقة 1',
      type: 'HEATER_MOTOR',
      dir: 'COIL_IN',
      scope: 'MACHINE_FIELD',
      v: '24V Opto-In',
      note: 'يستقبل إشارة T1 من MC600AM لقيادة سخان المنطقة الأولى.',
    },
    {
      id: 'ek_tbus',
      code: 'T00',
      label: 'T00 (Barrel Heater Opto-In → KM1)',
      ar: 'مدخل عزل تسخين الفوهة/الأسطوانة T00 (يشغّل R1 → KM1)',
      type: 'HEATER_MOTOR',
      dir: 'COIL_IN',
      scope: 'CABINET_PACK',
      v: '24V Opto-In',
      note: 'يستقبل أمر التسخين T0 من MC600AM لتفعيل تلامس الجهد العالي R1 وقيادة كونتاكتور KM1.',
    },
    {
      id: 'ek_tcom',
      code: '+TCOM',
      label: '+TCOM (T00–T06 Common)',
      ar: 'المرجع الموجب المشترك لمداخل T00–T06',
      type: 'DC_POS',
      dir: 'SUPPLY',
      scope: 'MACHINE_FIELD',
      v: '+24V DC Common',
      note: 'نقطة التغذية المشتركة +24V لمجموعة العوازل الضوئية T00–T06.',
    },
    {
      id: 'ek_24v',
      code: '+24V',
      label: 'INPUT POWER +24V',
      ar: 'تغذية وحدة العزل +24V DC',
      type: 'DC_POS',
      dir: 'SUPPLY',
      scope: 'CABINET_PACK',
      v: '+24V DC',
      note: 'التغذية الرئيسية القادمة من +V في مزود MEAN WELL LRS-350-24؛ تؤكد سلامتها إضاءة مؤشر POW الأحمر.',
      hazard: 'تأكد من عدم تجاوز 26V DC لتجنب تلف ملفات الريليهات الداخلية.',
    },
    {
      id: 'ek_24vg',
      code: '24VG',
      label: 'INPUT POWER 24VG',
      ar: 'مرجع السالب 24VG لوحدة EK112T',
      type: 'DC_GND',
      dir: 'SUPPLY',
      scope: 'CABINET_PACK',
      v: '0V DC',
      note: 'خط الصفر المرجعي لتغذية بطاقة EK112T القادم من -V في مزود MEAN WELL LRS-350-24.',
    },
  ];
  topCtrl.forEach((d, i) => {
    pins.push({
      id: d.id,
      code: d.code,
      label: d.label,
      arabicFunction: d.ar,
      type: d.type,
      direction: d.dir,
      wiringScope: d.scope,
      voltage: d.v,
      offset: [Number((-0.18 + i * 0.195).toFixed(3)), 0.81, 0.26],
      side: 'top',
      maintenanceNote: d.note,
      hazardNote: d.hazard,
    });
  });

  // 3. BOTTOM 12-PIN SOLENOID & ISOLATED RELAY CHANNEL BLOCK (X10..X00, +YCOM)
  // Exact left-to-right physical pinout from uploaded EK112T photo
  const botChannels: Array<{
    id: string;
    code: string;
    label: string;
    ar: string;
    type: PinType;
    dir: CabinetPin['direction'];
    scope: PinWiringScope;
    note: string;
    hazard?: string;
  }> = [
    {
      id: 'ek_x10',
      code: 'X10',
      label: 'X10 (Alarm / Safety Aux Ch)',
      ar: 'قناة العزل X10 (مؤشر أحمر — إنذار/سلامة)',
      type: 'COIL',
      dir: 'COIL_IN',
      scope: 'MACHINE_FIELD',
      note: 'القناة ذات المؤشر الأحمر المميز على واجهة EK112T؛ مخصصة لملف الإنذار أو صمام الأمان.',
      hazard: 'مؤشر أحمر مميز — راجع حالة دائرة الإنذار قبل إعادة التشغيل.',
    },
    {
      id: 'ek_x09',
      code: 'X09',
      label: 'X09 (Core B / Aux Valve)',
      ar: 'قناة العزل X09 (قلب B / صمام إضافي)',
      type: 'COIL',
      dir: 'COIL_IN',
      scope: 'MACHINE_FIELD',
      note: 'قناة ريليه معزولة للصمامات الإضافية أو حركة القلب الجانبي.',
    },
    {
      id: 'ek_x08',
      code: 'X08',
      label: 'X08 (Core A / Air Blow)',
      ar: 'قناة العزل X08 (قلب A / نفخ هواء)',
      type: 'COIL',
      dir: 'COIL_IN',
      scope: 'MACHINE_FIELD',
      note: 'قناة ريليه معزولة لنفخ الهواء أو تحريك القلب الجانبي A.',
    },
    {
      id: 'ek_x07',
      code: 'X07',
      label: 'X07 (Ejector Valve Ch)',
      ar: 'قناة العزل X07 (صمام القاذف)',
      type: 'COIL',
      dir: 'COIL_IN',
      scope: 'MACHINE_FIELD',
      note: 'قناة عزل صمام تقدم/تراجع القاذف الهيدروليكي.',
    },
    {
      id: 'ek_y06',
      code: 'X06',
      label: 'X06 ← Y06 (Mold Open)',
      ar: 'قناة ريليه فتح القالب (من Y06)',
      type: 'COIL',
      dir: 'COIL_IN',
      scope: 'CABINET_PACK',
      note: 'تستقبل أمر Y06 من MC600AM؛ راقب إضاءة LED القناة في الصف السفلي وعلى اللوحة الداخلية.',
    },
    {
      id: 'ek_y17',
      code: 'X05',
      label: 'X05 ← Y17 (HP Mold Lock)',
      ar: 'قناة ريليه قفل الضغط العالي 160 Bar (من Y17)',
      type: 'COIL',
      dir: 'COIL_IN',
      scope: 'CABINET_PACK',
      note: 'تستقبل أمر Y17 لقفل القالب بضغط عالٍ بعد اجتياز نقطة الحماية.',
      hazard: 'تفعيل هذه القناة يطبق كامل قوة القفل الهيدروليكي 140 طن.',
    },
    {
      id: 'ek_y16',
      code: 'X04',
      label: 'X04 ← Y16 (LP Mold Protect)',
      ar: 'قناة ريليه حماية القالب LP (من Y16)',
      type: 'COIL',
      dir: 'COIL_IN',
      scope: 'CABINET_PACK',
      note: 'تستقبل أمر Y16 لحماية القالب بالضغط المنخفض (20 Bar).',
    },
    {
      id: 'ek_y03',
      code: 'X03',
      label: 'X03 ← Y03 (Feed / Charge)',
      ar: 'قناة ريليه تدوير البريمة للتعبئة (من Y03)',
      type: 'COIL',
      dir: 'COIL_IN',
      scope: 'CABINET_PACK',
      note: 'تستقبل أمر Y03 لتشغيل محرك البريمة الهيدروليكي أثناء التعبئة.',
    },
    {
      id: 'ek_y02',
      code: 'X02',
      label: 'X02 ← Y02 (Bakelite Inject)',
      ar: 'قناة ريليه صمام الحقن (من Y02)',
      type: 'COIL',
      dir: 'COIL_IN',
      scope: 'CABINET_PACK',
      note: 'تستقبل أمر Y02 لتنفيذ شوط حقن الباكيليت.',
    },
    {
      id: 'ek_y01',
      code: 'X01',
      label: 'X01 ← Y01 (Nozzle Advance)',
      ar: 'قناة ريليه تقدم الفوهة (من Y01)',
      type: 'COIL',
      dir: 'COIL_IN',
      scope: 'CABINET_PACK',
      note: 'تستقبل أمر Y01 لتقديم وحدة الحقن نحو القالب.',
    },
    {
      id: 'ek_y00',
      code: 'X00',
      label: 'X00 ← Y00 (Mold Close)',
      ar: 'قناة ريليه إغلاق القالب (من Y00)',
      type: 'COIL',
      dir: 'COIL_IN',
      scope: 'CABINET_PACK',
      note: 'تستقبل أمر Y00 لإغلاق القالب المتحرك.',
    },
    {
      id: 'ek_ycom',
      code: '+YCOM',
      label: '+YCOM (X00–X10 Common)',
      ar: 'المشترك الموجب +YCOM لمجموعة X00–X10',
      type: 'DC_POS',
      dir: 'SUPPLY',
      scope: 'MACHINE_FIELD',
      note: 'النقطة المشتركة +24V لملفات قنوات X00–X10 (تتصل بـ YCOM على MC600AM).',
    },
  ];
  botChannels.forEach((d, i) => {
    pins.push({
      id: d.id,
      code: d.code,
      label: d.label,
      arabicFunction: d.ar,
      type: d.type,
      direction: d.dir,
      wiringScope: d.scope,
      voltage: d.code === '+YCOM' ? '+24V Common' : '24V DC Relay',
      offset: [Number((-1.42 + i * 0.215).toFixed(3)), -0.81, 0.26],
      side: 'bottom',
      maintenanceNote: d.note,
      hazardNote: d.hazard,
    });
  });

  return pins;
}

/**
 * Generates all 16 physical control & 380V power terminals of the real
 * DELTA VFD-VJ Hybrid Servo Controller (油電伺服控制器) matching Photo 2
 * (20261130_155324_6d564f00.heic) and Manual p.74-75 Servo Interface.
 */
function buildDeltaVfdPins(): CabinetPin[] {
  return [
    // 1. LOWER-CENTER GREEN PCB CONTROL BLOCK — UPPER ROW (Matching open-cover PCB 2945487804 photo)
    {
      id: 'pv_p1',
      code: 'AUI1/P1',
      label: 'AUI1 / P1 (0–10V / 800mA Press)',
      arabicFunction: 'مدخل أمر الضغط التناسبي AUI1 / P1 (على المربط الأخضر الداخلي)',
      type: 'PROP_DAC',
      direction: 'COIL_IN',
      wiringScope: 'CABINET_PACK',
      voltage: '0–10V / 0–800mA',
      offset: [-0.48, -0.64, 0.3],
      side: 'bottom',
      maintenanceNote:
        'يقع في الصف العلوي للمربط الأخضر داخل غطاء VFD-VJ (لوحة 2945487804). تحقّق عند القياس بالملتيميتر من مطابقة المرجع الفعلي على البوردة (AUI1/P1 أو CANopen) حسب نمط إخراج MC600AM.',
      hazardNote: 'معايرة خاطئة أو إشارة ثابتة 10V ترفع الضغط الهيدروليكي فوراً إلى 160 Bar.',
    },
    {
      id: 'pv_f1',
      code: 'AUI2/F1',
      label: 'AUI2 / F1 (0–10V / 800mA Flow)',
      arabicFunction: 'مدخل أمر السرعة والتدفق AUI2 / F1 (على المربط الأخضر الداخلي)',
      type: 'PROP_DAC',
      direction: 'COIL_IN',
      wiringScope: 'CABINET_PACK',
      voltage: '0–10V / 0–800mA',
      offset: [-0.24, -0.64, 0.3],
      side: 'bottom',
      maintenanceNote:
        'مدخل السرعة/التدفق F1 على المربط الأخضر الداخلي؛ المطبوع الفعلي على اللوحة (AUI2/ACI) هو المرجع النهائي عند القياس بالملتيميتر.',
    },
    {
      id: 'pv_p2',
      code: 'AUI/P2',
      label: 'AUI / P2 Back-Press (Contre-Pression)',
      arabicFunction: 'قناة الضغط العكسي للباكيليت AUI / P2',
      type: 'PROP_DAC',
      direction: 'COIL_IN',
      wiringScope: 'CABINET_PACK',
      voltage: '0–800mA (12Ω)',
      offset: [0.0, -0.64, 0.3],
      side: 'bottom',
      maintenanceNote: 'ضبط الضغط العكسي أثناء التعبئة Y03 لدمك مادة الباكيليت ومنع الفراغات الهوائية.',
    },
    {
      id: 'pv_acm',
      code: 'ACM/10VG',
      label: 'ACM / 10VG (Analog & Prop Common -)',
      arabicFunction: 'مرجع الصفر التماثلي والراجع السالب ACM (-P1/-F1/-P2)',
      type: 'DC_GND',
      direction: 'SUPPLY',
      wiringScope: 'CABINET_PACK',
      voltage: '0V Analog GND',
      offset: [0.24, -0.64, 0.3],
      side: 'bottom',
      maintenanceNote: 'المرجع المشترك ACM على المربط الأخضر لخطوط العودة السالبة (-P1/-F1/-P2) و 10VG بكابل محصّن ومؤرّض من جهة واحدة.',
    },
    {
      id: 'pv_prs',
      code: 'PS/PRS',
      label: 'PS / PRS IN (Oil Pressure Transducer)',
      arabicFunction: 'مدخل حساس ضغط الزيت PS / PRS IN (تغذية راجعة PID من الآلة)',
      type: 'ANALOG_IN',
      direction: 'ANALOG',
      wiringScope: 'CABINET_PACK',
      voltage: '0–10V / 4–20mA',
      offset: [0.48, -0.64, 0.3],
      side: 'bottom',
      maintenanceNote:
        'موصول مباشرة عبر سلك W-46 بحساس ضغط الزيت (PRS) على مجمع الزيت الهيدروليكي لإغلاق حلقة PID داخل VFD-VJ.',
      hazardNote: 'انقطاع إشارة PS / PRS IN يؤدي لفقدان التنظيم المغلق وارتفاع الضغط فجأة أو توقف السيرفو.',
    },
    // 2. LOWER-CENTER GREEN PCB CONTROL BLOCK — LOWER ROW (Matching open-cover PCB 2945487804 photo)
    {
      id: 'pv_can',
      code: 'T+/T- CAN',
      label: 'T+ / T- CANopen / RS485 (L/A IN·OUT)',
      arabicFunction: 'ناقل اتصال السيرفو الرقمي T+ / T- (CANopen / RS485)',
      type: 'COMM_BUS',
      direction: 'COMM',
      wiringScope: 'CABINET_PACK',
      voltage: 'CAN Differential',
      offset: [-0.36, -1.04, 0.3],
      side: 'bottom',
      maintenanceNote:
        'أطراف الاتصال التفاضلي T+/T- على المربط الأخضر السفلي (تظهر حالتها عبر مؤشري L/A IN و L/A OUT بجانب الشاشة الرقمية).',
    },
    {
      id: 'pv_mi1',
      code: 'MI1/RUN',
      label: 'MI1 / DCM (Servo Enable ← MC600AM M)',
      arabicFunction: 'مدخل تمكين وتشغيل السيرفو MI1/RUN (من طرف M في MC600AM)',
      type: 'IN_NPN',
      direction: 'INPUT',
      wiringScope: 'CABINET_PACK',
      voltage: '24V DC Sink/Source',
      offset: [-0.06, -1.04, 0.3],
      side: 'bottom',
      maintenanceNote:
        'موصول عبر سلك W-47 بمخرج تشغيل المحرك M أسفل يمين MC600AM لتفعيل حالة التشغيل وإضاءة LED RUN على VFD-VJ.',
    },
    {
      id: 'pv_ac_drive',
      code: 'R0/CMD',
      label: '220V Interlock & Heater Bus (← EK112T R0)',
      arabicFunction: 'ترابط القدرة والتمكين الآمن (من ريليه EK112T R0)',
      type: 'HEATER_MOTOR',
      direction: 'AC_DRIVE',
      wiringScope: 'CABINET_PACK',
      voltage: '220V AC Control',
      offset: [0.24, -1.04, 0.3],
      side: 'bottom',
      maintenanceNote:
        'أمر العزل القادم من EK112T R0 لتأكيد جاهزية دائرة القدرة والكونتاكتور الرئيسي.',
      hazardNote: 'جهد متناوب 220V AC — افحص العزل قبل الصيانة.',
    },
    // 3. LOWER-RIGHT 3-PIN GREEN FAULT RELAY BLOCK (RA / RB / RC right under the black relay in photo)
    {
      id: 'pv_ol',
      code: 'RA/RB/RC',
      label: 'RA / RB / RC Servo Fault Relay → X27',
      arabicFunction: 'مربط ريليه العطل المستقل RA/RB/RC (أسفل يمين اللوحة → X27)',
      type: 'IN_NPN',
      direction: 'OUTPUT',
      wiringScope: 'CABINET_PACK',
      voltage: 'Fault Dry Contact',
      offset: [0.8, -0.78, 0.3],
      side: 'bottom',
      maintenanceNote:
        'المربط الأخضر الثلاثي المستقل (RA, RB, RC) أسفل الريليه الأسود على يمين اللوحة 2945487804؛ يرسل إشارة عطل المحرك إلى X27.',
      hazardNote: 'لا تتجاهل إنذار ERR أو X27 — افحص رمز العطل على الشاشة قبل الضغط على STOP/RESET.',
    },
    // 4. LOWER-LEFT BLACK DB15 MOTOR RESOLVER / PG CONNECTOR (Matching open-cover photo)
    {
      id: 'pv_pg',
      code: 'PG/RES',
      label: 'PG / Resolver DB15 (Motor Encoder)',
      arabicFunction: 'منفذ DB15 الأسود للريزولفر وتشفير محرك السيرفو (أسفل يسار اللوحة)',
      type: 'ANALOG_IN',
      direction: 'ANALOG',
      wiringScope: 'MACHINE_FIELD',
      voltage: 'Shielded Resolver',
      offset: [-0.86, -1.24, 0.3],
      side: 'bottom',
      maintenanceNote:
        'منفذ DB15 الأسود المزوّد ببرغيَي تثبيت أسفل يسار اللوحة الخضراء 2945487804 لقراءة زاوية دوار محرك السيرفو.',
      hazardNote: 'افصل كابل PG بعيداً عن كابلات U/V/W لمنع التداخل وفقدان التزامن.',
    },
    // 5. BOTTOM HEAVY 380V POWER, DC BUS / B1-B2, MOTOR U/V/W & PE BAR (Exact photo order!)
    {
      id: 'pv_r_l1',
      code: 'R/L1',
      label: 'R/L1 (380V AC Phase R)',
      arabicFunction: 'مدخل القدرة 380V AC — الطور R (POWER / 电源)',
      type: 'HEATER_MOTOR',
      direction: 'AC_DRIVE',
      wiringScope: 'MACHINE_FIELD',
      voltage: '380V AC 3Ph 50Hz',
      offset: [-0.92, -2.28, 0.3],
      side: 'bottom',
      maintenanceNote: 'تأكد أن جهد الشبكة يطابق الجهد الاسمي لمغير التردد DELTA VFD-VJ.',
      hazardNote: 'خطر صعق مميت 380V AC! افصل القاطع الرئيسي وانتظر 10 دقائق كاملة قبل اللمس.',
    },
    {
      id: 'pv_s_l2',
      code: 'S/L2',
      label: 'S/L2 (380V AC Phase S)',
      arabicFunction: 'مدخل القدرة 380V AC — الطور S (POWER / 电源)',
      type: 'HEATER_MOTOR',
      direction: 'AC_DRIVE',
      wiringScope: 'MACHINE_FIELD',
      voltage: '380V AC 3Ph 50Hz',
      offset: [-0.56, -2.28, 0.3],
      side: 'bottom',
      maintenanceNote: 'الطور الثاني للتغذية ثلاثية الطور من القاطع الرئيسي MCCB.',
      hazardNote: 'خطر صعق مميت 380V AC — انتظر 10 دقائق لتفريغ مكثفات DC Bus.',
    },
    {
      id: 'pv_t_l3',
      code: 'T/L3',
      label: 'T/L3 (380V AC Phase T)',
      arabicFunction: 'مدخل القدرة 380V AC — الطور T (POWER / 电源)',
      type: 'HEATER_MOTOR',
      direction: 'AC_DRIVE',
      wiringScope: 'MACHINE_FIELD',
      voltage: '380V AC 3Ph 50Hz',
      offset: [-0.2, -2.28, 0.3],
      side: 'bottom',
      maintenanceNote: 'الطور الثالث للتغذية ثلاثية الطور (380V / 50Hz).',
      hazardNote: 'خطر صعق مميت 380V AC — التزم بإجراءات LOTO.',
    },
    {
      id: 'pv_b1_b2',
      code: 'DC/B1-B2',
      label: 'DC+ / DC- / B1 / B2 (Braking Resistor)',
      arabicFunction: 'أطراف مقاومة الكبح الخارجية وجهد DC Bus (الوسط أسفل ملصق CAUTION)',
      type: 'HEATER_MOTOR',
      direction: 'AC_DRIVE',
      wiringScope: 'MACHINE_FIELD',
      voltage: '~540V DC Bus',
      offset: [0.2, -2.28, 0.3],
      side: 'bottom',
      maintenanceNote:
        'موصولة بمقاومة الكبح المصنوعة من الألمنيوم أسفل المحرك لتبديد طاقة تباطؤ السيرفو.',
      hazardNote:
        'تحذير ملصق DELTA: خطر صدمة كهربائية قاتلة (~540V DC) وحرارة عالية! انتظر 10 دقائق بعد فصل الطاقة وتأكد من هبوط الجهد <30V.',
    },
    {
      id: 'pv_uvw',
      code: 'U/V/W',
      label: 'U/T1 · V/T2 · W/T3 (MOTOR / 马达)',
      arabicFunction: 'مخارج محرك مضخة السيرفو 18.5kW (عبر حلقات الفيريت الخضراء)',
      type: 'HEATER_MOTOR',
      direction: 'AC_DRIVE',
      wiringScope: 'MACHINE_FIELD',
      voltage: '0–380V PWM 3Ph',
      offset: [0.62, -2.28, 0.3],
      side: 'bottom',
      maintenanceNote:
        'تتجه إلى محرك مضخة الزيت عبر حلقات الفيريت الخضراء (EMI Ferrite Cores الظاهرة أسفل الوحدة في الصورتين الحقيقيتين).',
      hazardNote:
        'تحذير ملصق DELTA: يُمنع نهائياً توصيل جهد الشبكة AC على أطراف الخرج U/T1, V/T2, W/T3 وإلا تحترق وحدة IGBT فوراً!',
    },
    {
      id: 'pv_pe',
      code: 'PE ⏚',
      label: 'PE Earth Ground (<4Ω)',
      arabicFunction: 'مربط التأريض الرئيسي للهيكل (يمين شريط المحرك)',
      type: 'DC_GND',
      direction: 'SUPPLY',
      wiringScope: 'MACHINE_FIELD',
      voltage: '0V PE (<4Ω)',
      offset: [0.96, -2.28, 0.3],
      side: 'bottom',
      maintenanceNote: 'التأريض الإلزامي لهيكل DELTA VFD-VJ (مع مفتاح RFI SWITCH على اليسار) لتصريف ضوضاء التبديل وحماية الفنيين.',
      hazardNote: 'غياب التأريض يرفع تيار التسريب على هيكل الآلة ويشوّش المساطر AD1–AD6.',
    },
  ];
}

export const CABINET_SCHEMA: CabinetSchema = {
  project: {
    title: 'BILLION H 485/140 — MC600AM (120-PIN) + LRS-350-24 + EK112T + KM1/KM2 + DELTA VFD-VJ',
    machine: 'BILLION H 485/140 (Bakelite / Thermoset)',
    controller: 'PORCHESON MC600AM + MEAN WELL LRS-350-24 + EK112T + KM1/KM2 + DELTA VFD-VJ',
  },
  machineSpec: {
    model: 'BILLION H 485/140',
    materialProcess: 'Bakelite / Thermosets (اللدائن المتصلدة بالحرارة)',
    hydraulicMotorPower: '18.5 kW — DELTA VFD-VJ Hybrid Servo Drive (油電伺服)',
    supplyVoltage: '380V AC — 3Ph — 50Hz (LRS-350-24: 100–240V AC → 24V DC / 14.6A)',
    maxSystemPressure: '160 Bar (Closed-Loop Hybrid Servo PID)',
    hydraulicOil: 'HM 46 (ISO VG 46 · Alarm Limit 60°C)',
    controllerUpgrade: 'PORCHESON MC600AM (120 Physical Screws: 32 IN X00–X37 / 27 OUT Y00–Y32)',
    relayInterface: 'EK112T (28-Pin Isolation) + Dual Heater Contactors KM1 (Barrel) & KM2 (Mold)',
    hmiLink: 'RS422 (DB-15F) + CANopen (CAH/CAL/CGND → VFD-VJ) + RS485 (A+/B-/DGND)',
    earthingRequirement: 'تأريض هيكل LRS-350-24 و VFD-VJ ودرع الثيرموكبل بمقاومة < 4Ω + حلقات فيريت',
    proportionalSpecs: 'VFD-VJ: ±P1 (10–20Ω) · ±F1 (40Ω) · ±P2 (12Ω) · Braking B1/B2 · YV 24V DC Solenoids',
    bakeliteNotes: [
      'مزود الطاقة الفعلي MEAN WELL LRS-350-24 (24V DC / 14.6A) يغذي MC600AM و EK112T ومرابط XCOM بأسلاك صفراء (+V) ورمادية (-V) ويفصل تلقائياً عند الحمل الزائد أو الالتماس.',
      'مخارج التسخين T0/T3 في MC600AM تعبر وحدة العزل EK112T (T00/T03 → R1/R2 220V AC) لقيادة الكونتاكتورين الرئيسيين KM1 (سخانات الأسطوانة) و KM2 (سخانات القالب).',
      'الحساسات الميدانية للآلة (مفاتيح نهاية الشوط LS1–LS4، حساس البريمة B5، المساطر الخطية 动模 AD1 و 螺杆 AD2، الثيرموكبل K0±) وملفات الصمامات الهيدروليكية YV تتصل مباشرة بالخزانة عبر كابلات محصّنة دون كتلة وسيطة وهمية.',
      'انتظر 10 دقائق كاملة بعد فصل الكهرباء عن DELTA VFD-VJ قبل لمس أطراف U/V/W أو B1/B2 لتفريغ مكثفات DC Bus.',
    ],
  },
  channels: {
    trunkY: {
      upperPower: 3.56,
      upperRuler: 3.3,
      midControl: 0.35,
      lowerActuator: -1.04,
      bottomBus: -3.52,
    },
    trunkX: {
      leftFieldBus: -3.22,
      midSplitChannel: -2.68,
      rightOutputChannel: 2.08,
      emcBridgeChannel: 2.9,
    },
  },
  components: [
    {
      id: 'lrs350_24',
      name: 'MEAN WELL LRS-350-24 (24V DC / 14.6A)',
      arabicTitle: 'مزود الطاقة الفعلي MEAN WELL LRS-350-24',
      zone: 'قسم التيار الضعيف — التغذية المستمرة (24V / 14.6A)',
      circuitDomain: 'CONTROL_WEAK',
      spec: 'IN: 100–120V / 200–240V AC (L/N/PE) → OUT: 3× +V (+24V YE) / 3× -V (0V GY) · 350.4W · +V ADJ · DC OK LED',
      notes:
        'الوحدة الفعلية المصوّرة داخل خزانة BILLION H 485/140 (MEAN WELL LRS-350-24 · كود PORCHESON D2602C01233): هيكل ألمنيوم مثقب بمروحة تبريد علوية دائرية، ملصقان تحذيريان أصفران (مفتاح اختيار الجهد 115/230V والتأريض الإلزامي)، ومربط سفلي من 9 براغٍ (3× +V صفراء، 3× -V رمادية، PE ⏚، N، L) ومؤشر DC OK أخضر يفصل عند الحمل الزائد أو الالتماس.',
      safetyWarning:
        'تحذير الملصق الأصفر: تأكد من مفتاح اختيار الجهد (230V AC) وتأريض PE ⏚ قبل التشغيل؛ عند الالتماس يفصل المزود خرجه تلقائياً (Hiccup / Overload Protection).',
      roleInBakelite:
        'يؤمّن تياراً مستقراً 24V DC / 14.6A لبطاقة MC600AM ووحدة EK112T وملفات الصمامات الهيدروليكية YV ومفاتيح نهاية الشوط LS1–LS4 دون هبوط جهد أثناء تفعيل عدة صمامات معاً.',
      dimensionsMm: '215 × 115 × 30 mm (MEAN WELL LRS-350-24)',
      position: [-4.65, 1.98, 0.24],
      size: [1.96, 2.52, 0.56],
      color: '#cbd5e1',
      accent: '#22c55e',
      hardwareKind: 'PSU',
      pins: [
        {
          id: 'lrs_vpos_1',
          label: '+V (1) — Main +24V DC to MC600AM (Yellow)',
          code: '+V 1',
          arabicFunction: 'مخرج +24V DC الأول (سلك أصفر إلى مقبس POWER في MC600AM)',
          type: 'DC_POS',
          direction: 'SUPPLY',
          wiringScope: 'CABINET_PACK',
          voltage: '+24V DC (14.6A Bus)',
          offset: [-0.72, -1.26, 0.29],
          side: 'bottom',
          maintenanceNote: 'السلك الأصفر الرئيسي المغذي لطرف +24V (YE) في أعلى يمين MC600AM؛ القيمة السليمة 24.0V ± 0.3V DC.',
          hazardNote: 'افحص خلو دائرة التحكم من الالتماس قبل إعادة التشغيل في حال انطفاء مؤشر DC OK.',
        },
        {
          id: 'lrs_vpos_2',
          label: '+V (2) — +24V DC to MC600AM Input Rail (Yellow)',
          code: '+V 2',
          arabicFunction: 'مخرج +24V DC الثاني (سلك أصفر لتغذية شريط المداخل +24V / الحساسات)',
          type: 'DC_POS',
          direction: 'SUPPLY',
          wiringScope: 'CABINET_PACK',
          voltage: '+24V DC',
          offset: [-0.54, -1.26, 0.29],
          side: 'bottom',
          maintenanceNote: 'يغذي طرف +24V في أعلى الشريط الأيسر لـ MC600AM لتوزيع التغذية على حساس البريمة B5 ومفاتيح الحدود.',
        },
        {
          id: 'lrs_vpos_3',
          label: '+V (3) — +24V DC to EK112T Solenoid & Relay Supply (Yellow)',
          code: '+V 3',
          arabicFunction: 'مخرج +24V DC الثالث (سلك أصفر لتغذية وحدة العزل EK112T)',
          type: 'DC_POS',
          direction: 'SUPPLY',
          wiringScope: 'CABINET_PACK',
          voltage: '+24V DC',
          offset: [-0.36, -1.26, 0.29],
          side: 'bottom',
          maintenanceNote: 'يغذي طرف +24V في أعلى يمين EK112T لتشغيل مؤشر POW وملفات الريليهات الداخلية.',
        },
        {
          id: 'lrs_vneg_1',
          label: '-V (1) — 0V DC Common to MC600AM 24VG (Gray)',
          code: '-V 1',
          arabicFunction: 'مخرج السالب -V الأول (سلك رمادي إلى 24VG في MC600AM)',
          type: 'DC_GND',
          direction: 'SUPPLY',
          wiringScope: 'CABINET_PACK',
          voltage: '0V DC (Gray)',
          offset: [-0.18, -1.26, 0.29],
          side: 'bottom',
          maintenanceNote: 'السلك الرمادي المرجعي 24VG المغذي للبطاقة الأم MC600AM.',
        },
        {
          id: 'lrs_vneg_2',
          label: '-V (2) — 0V DC Common to MC600AM XCOM Rail (Gray)',
          code: '-V 2',
          arabicFunction: 'مخرج السالب -V الثاني (سلك رمادي لمرجع المداخل المشترك XCOM)',
          type: 'DC_GND',
          direction: 'SUPPLY',
          wiringScope: 'CABINET_PACK',
          voltage: '0V DC (XCOM)',
          offset: [0.0, -1.26, 0.29],
          side: 'bottom',
          maintenanceNote: 'يؤمّن المرجع الصفري المشترك XCOM لمفاتيح أبواب الأمان LS1–LS4 وحساس سرعة البريمة B5.',
        },
        {
          id: 'lrs_vneg_3',
          label: '-V (3) — 0V DC Common to EK112T 24VG (Gray)',
          code: '-V 3',
          arabicFunction: 'مخرج السالب -V الثالث (سلك رمادي إلى 24VG في EK112T)',
          type: 'DC_GND',
          direction: 'SUPPLY',
          wiringScope: 'CABINET_PACK',
          voltage: '0V DC (Gray)',
          offset: [0.18, -1.26, 0.29],
          side: 'bottom',
          maintenanceNote: 'يغلق دائرة التغذية المستمرة لوحدة EK112T؛ انقطاعه يطفئ مؤشر POW ويعطل جميع الصمامات YV.',
        },
        {
          id: 'lrs_pe',
          label: 'PE ⏚ — Protective Earth Chassis Ground',
          code: 'PE ⏚',
          arabicFunction: 'مربط التأريض الوقائي للهيكل المعدني (<4Ω)',
          type: 'DC_GND',
          direction: 'SUPPLY',
          wiringScope: 'MACHINE_FIELD',
          voltage: '0V PE (<4Ω)',
          offset: [0.36, -1.26, 0.29],
          side: 'bottom',
          maintenanceNote: 'التأريض الإلزامي الموضح في الملصق الأصفر (Dangerous: Make sure ground connection) لتفريغ تيارات التسريب والـ EMI.',
          hazardNote: 'ترك التأريض مفصولاً قد يسبب صعقاً كهربائياً على هيكل الخزانة وتشويشاً على المساطر AD1/AD2.',
        },
        {
          id: 'lrs_ac_n',
          label: 'AC N — 220V AC Neutral Bus',
          code: 'AC N',
          arabicFunction: 'مدخل ومرجع الحيادي 220V AC (يغذي المزود و EK112T وملفات A2 لـ KM1/KM2)',
          type: 'HEATER_MOTOR',
          direction: 'AC_DRIVE',
          wiringScope: 'CABINET_PACK',
          voltage: '220V AC Neutral',
          offset: [0.54, -1.26, 0.29],
          side: 'bottom',
          maintenanceNote: 'خط الحيادي 220V AC (سلك أزرق) المرجعي للمزود ولطرف N في EK112T وملفات A2 في الكونتاكتورين KM1/KM2.',
        },
        {
          id: 'lrs_ac_l',
          label: 'AC L — 220V AC Live Phase',
          code: 'AC L',
          arabicFunction: 'مدخل الطور 220V AC (محمي بقاطع تحكم ويغذي EK112T L)',
          type: 'HEATER_MOTOR',
          direction: 'AC_DRIVE',
          wiringScope: 'CABINET_PACK',
          voltage: '220V AC Live (50Hz)',
          offset: [0.72, -1.26, 0.29],
          side: 'bottom',
          maintenanceNote: 'خط الطور 220V AC (سلك أحمر) القادم من قاطع التحكم 6A والموزع نحو الطرف L في أعلى يسار EK112T.',
          hazardNote: 'خطر صعق كهربائي 220V AC — افصل القاطع الرئيسي وتأكد من غياب الجهد بمقياس CAT III قبل لمس المربط.',
        },
      ],
    },
    {
      id: 'mc600am',
      name: 'PORCHESON MC600AM Main Controller (120-Pin)',
      arabicTitle: 'وحدة المعالج الرئيسية PORCHESON MC600AM',
      zone: 'قسم التيار الضعيف — العقل المركزي (Ebb Electricity)',
      circuitDomain: 'CONTROL_WEAK',
      spec: '120 Physical Screws: 32 IN (X00–X37) + 4 Rails (+24V/3×XCOM) | 27 OUT (Y00–Y32) + 3×YCOM + 6 Prop (±P1/±F1/±P2) | 14 Top-Left (REF+/动模/螺杆/托模/座台..10VG) | 10 Top-Right (CAN/RS485/POWER) | 12 TC (K0±–K5±) | 12 Bottom-Right (+24V/T0–T5/NC/OIL/Δ/Y/M)',
      notes:
        'مطابقة بنسبة 100% للصور الميدانية لبطاقة PORCHESON MC600AM (120 برغياً فعلياً): تشمل صف المساطر العلوي (动模 AD1 / 螺杆 AD2 / 托模 AD3 / 座台 AD4 مع مخطط المقاومات المتغيرة)، براغي CAN الـ 3 و RS485 الـ 3 ومقبس POWER الـ 4، شريط المداخل X00–X37 مع قضبان +24V و 3×XCOM، شريط المخارج Y00–Y32 مع 3×YCOM والأزواج التناسبية ±P1/±F1/±P2، الـ 12 برغياً للثيرموكبلات K0±–K5±، والـ 12 برغياً لمخارج التسخين والزيت والمحرك (+24V/T0–T5/NC/OIL/Δ/Y/M).',
      safetyWarning:
        'تحذير الدليل (ص 7): افصل أسلاك التحكم تماماً عن خطوط 380V AC، وتأكد من إحكام ربط النقطة المشتركة XCOM/YCOM وتأريض الدرع (<4Ω).',
      roleInBakelite:
        'تدير كامل دورة الباكيليت: حماية أبواب الأمان X00/X01/X15، الإغلاق بضغط منخفض Y16 ثم عالٍ Y17، الحقن Y02، الضغط العكسي ±P2 ونبضات البريمة X05، وتنظيم حرارة الأسطوانة والقالب (K0± → T0/T3 → EK112T → KM1/KM2).',
      dimensionsMm: '170 × 220 × 47 mm (120-Screw Authentic Layout)',
      position: [-0.35, 1.15, 0.2],
      size: [3.9, 3.85, 0.52],
      color: '#c8a14c',
      accent: '#facc15',
      hardwareKind: 'PLC',
      pins: buildMc600amPins(),
    },
    {
      id: 'ek112t',
      name: 'EK112T Relay & Heater Isolation Module (28-Pin)',
      arabicTitle: 'وحدة العزل والريليهات EK112T (مطابقة للوحدة الفعلية)',
      zone: 'قسم العزل والريليهات (High-Voltage Interface)',
      circuitDomain: 'POWER_RELAY',
      spec: 'TOP HV: L · R3–R0 · N (220V AC → KM1/KM2 & VFD) | TOP CTRL: T06–T00 · +TCOM · +24V · 24VG | BOT: X10–X00 · +YCOM (→ YV Solenoids)',
      notes:
        'مطابقة بالكامل لصورة الوحدة الفعلية EK112T (غلاف رمادي فحمي بفتحة تهوية سداسية ومؤشرات LED مربعة أمام X00–X10 ومؤشر POW الأحمر): تستقبل أوامر 24V DC من MC600AM وتقود ملفات الصمامات الهيدروليكية YV في الآلة ومخارج 220V AC المعزولة R0/R1/R2 نحو الكونتاكتورين KM1/KM2 ومغير التردد VFD-VJ.',
      safetyWarning:
        '高压危险 HIGH VOLTAGE: المقبس العلوي الأيسر (相线/L · R3–R0 · 零线/N) يحمل جهداً عالياً 220V AC. افصل القاطع الرئيسي تماماً قبل الفحص.',
      roleInBakelite:
        'تعزل مخارج المعالج MC600AM عن ملفات الصمامات الهيدروليكية 24V DC (YV00–YV17) وعن ملفات الكونتاكتورين الرئيسيين للتسخين KM1 و KM2 (220V AC).',
      dimensionsMm: '195 × 125 × 52 mm (3 Pluggable Phoenix Strips)',
      position: [-0.35, -2.25, 0.2],
      size: [3.9, 1.62, 0.48],
      color: '#4b5563',
      accent: '#22c55e',
      hardwareKind: 'EK112T',
      pins: buildEk112tPins(),
    },
    {
      id: 'heater_contactors',
      name: 'Dual Main Heater Contactors (KM1 Barrel / KM2 Mold)',
      arabicTitle: 'الكونتاكتوران الرئيسيان للسخانات KM1 و KM2 (380V AC)',
      zone: 'قسم قدرة التسخين — الكونتاكتورات (380V 3Ph)',
      circuitDomain: 'POWER_RELAY',
      spec: 'KM1: Barrel Zones T0–T2 (Coil A1/A2 220V AC ← EK112T R1) | KM2: Mold Zones T3–T5 (Coil A1/A2 220V AC ← EK112T R2) · 3P 40A AC-1',
      notes:
        'كونتاكتوران صناعيان ثلاثيا الأقطاب (3-Pole 40A AC-1) مثبّتان على سكة DIN أسفل مزود LRS-350-24: يتولى KM1 توصيل القدرة 380V لمقاومات تسخين الأسطوانة (T0–T2)، بينما يتولى KM2 توصيل القدرة لمقاومات تسخين قالب الباكيليت (T3–T5) بناءً على أوامر العزل R1/R2 من EK112T.',
      safetyWarning:
        'خطر صعق وحرق حراري 380V AC: تأكد من فصل قاطع التسخين الرئيسي (MCCB) وقِس غياب الجهد على L1-L3 و T1-T3 قبل فحص تلامسات KM1/KM2.',
      roleInBakelite:
        'ضبط دقيق لثبات درجة تصلب الباكيليت داخل القالب (160–180°C عبر KM2) وحماية الأسطوانة من التصلب المبكر (عبر KM1) مع فصل فوري عند انقطاع أي ثيرموكبل K0–K5.',
      dimensionsMm: 'Dual 3P 40A DIN Contactors (145 × 120 × 95 mm)',
      position: [-4.65, -1.92, 0.3],
      size: [2.04, 2.28, 0.66],
      color: '#272c35',
      accent: '#f97316',
      hardwareKind: 'CONTACTORS',
      pins: [
        {
          id: 'km1_a1',
          label: 'KM1 Coil A1 (220V AC from EK112T R1)',
          code: 'KM1 A1',
          arabicFunction: 'طرف ملف الكونتاكتور KM1 (A1) القادم من EK112T R1',
          type: 'HEATER_MOTOR',
          direction: 'COIL_IN',
          wiringScope: 'CABINET_PACK',
          voltage: '220V AC Coil',
          offset: [-0.66, 1.14, 0.33],
          side: 'top',
          maintenanceNote: 'يُفعّل ملف KM1 (سخانات الأسطوانة T0–T2) عند إغلاق ريليه R1 في EK112T.',
          hazardNote: 'جهد ملف 220V AC — قِس الجهد بين A1 و A2 للتأكد من وصول أمر التفعيل.',
        },
        {
          id: 'km1_a2',
          label: 'KM1 Coil A2 (220V AC Neutral)',
          code: 'KM1 A2',
          arabicFunction: 'طرف الحيادي لملف الكونتاكتور KM1 (A2)',
          type: 'HEATER_MOTOR',
          direction: 'COIL_IN',
          wiringScope: 'CABINET_PACK',
          voltage: '220V AC Neutral',
          offset: [-0.3, 1.14, 0.33],
          side: 'top',
          maintenanceNote: 'مرتبط بخط الحيادي المشترك AC N (سلك أزرق) لإغلاق دائرة ملف KM1.',
        },
        {
          id: 'km2_a1',
          label: 'KM2 Coil A1 (220V AC from EK112T R2)',
          code: 'KM2 A1',
          arabicFunction: 'طرف ملف الكونتاكتور KM2 (A1) القادم من EK112T R2',
          type: 'HEATER_MOTOR',
          direction: 'COIL_IN',
          wiringScope: 'CABINET_PACK',
          voltage: '220V AC Coil',
          offset: [0.3, 1.14, 0.33],
          side: 'top',
          maintenanceNote: 'يُفعّل ملف KM2 (سخانات قالب الباكيليت T3–T5) عند إغلاق ريليه R2 في EK112T.',
          hazardNote: 'جهد ملف 220V AC — افحص مقاومة الملف (~450Ω) عند عدم انجذاب KM2.',
        },
        {
          id: 'km2_a2',
          label: 'KM2 Coil A2 (220V AC Neutral)',
          code: 'KM2 A2',
          arabicFunction: 'طرف الحيادي لملف الكونتاكتور KM2 (A2)',
          type: 'HEATER_MOTOR',
          direction: 'COIL_IN',
          wiringScope: 'CABINET_PACK',
          voltage: '220V AC Neutral',
          offset: [0.66, 1.14, 0.33],
          side: 'top',
          maintenanceNote: 'مرتبط بخط الحيادي المشترك AC N لإغلاق دائرة ملف KM2.',
        },
        {
          id: 'km1_l123',
          label: 'KM1 L1/L2/L3 — 380V 3Ph Supply In',
          code: 'KM1 L1-3',
          arabicFunction: 'مدخل القدرة 380V ثلاثي الطور لكونتاكتور الأسطوانة KM1',
          type: 'HEATER_MOTOR',
          direction: 'AC_DRIVE',
          wiringScope: 'MACHINE_FIELD',
          voltage: '380V AC 3Ph',
          offset: [-0.48, 0.72, 0.35],
          side: 'top',
          maintenanceNote: 'قادم من قاطع التسخين الفرعي CB-BARREL (3P 32A).',
          hazardNote: 'جهد ثلاثي الطور مميت 380V AC — التزم بإجراءات العزل LOTO.',
        },
        {
          id: 'km1_t123',
          label: 'KM1 T1/T2/T3 — Out to Barrel Heaters HC0–HC2',
          code: 'KM1 T1-3',
          arabicFunction: 'مخرج القدرة إلى سخانات الأسطوانة HC0–HC2',
          type: 'HEATER_MOTOR',
          direction: 'AC_DRIVE',
          wiringScope: 'MACHINE_FIELD',
          voltage: '380V AC Switched',
          offset: [-0.48, -1.14, 0.33],
          side: 'bottom',
          maintenanceNote: 'يغذي أحزمة التسخين للأسطوانة (Fourreau) عبر قواطع الحماية الفرعية.',
        },
        {
          id: 'km2_l123',
          label: 'KM2 L1/L2/L3 — 380V 3Ph Supply In',
          code: 'KM2 L1-3',
          arabicFunction: 'مدخل القدرة 380V ثلاثي الطور لكونتاكتور القالب KM2',
          type: 'HEATER_MOTOR',
          direction: 'AC_DRIVE',
          wiringScope: 'MACHINE_FIELD',
          voltage: '380V AC 3Ph',
          offset: [0.48, 0.72, 0.35],
          side: 'top',
          maintenanceNote: 'قادم من قاطع تسخين القالب CB-MOLD (3P 40A).',
          hazardNote: 'جهد ثلاثي الطور مميت 380V AC — التزم بإجراءات LOTO.',
        },
        {
          id: 'km2_t123',
          label: 'KM2 T1/T2/T3 — Out to Bakelite Mold Heaters HC3–HC5',
          code: 'KM2 T1-3',
          arabicFunction: 'مخرج القدرة إلى سخانات قالب الباكيليت HC3–HC5',
          type: 'HEATER_MOTOR',
          direction: 'AC_DRIVE',
          wiringScope: 'MACHINE_FIELD',
          voltage: '380V AC Switched',
          offset: [0.48, -1.14, 0.33],
          side: 'bottom',
          maintenanceNote: 'يغذي خراطيش التسخين المثبّتة داخل نصفي قالب الباكيليت (160–180°C).',
        },
      ],
    },
    {
      id: 'power_valves',
      name: 'DELTA VFD-VJ Hybrid Servo Controller (油電伺服控制器)',
      arabicTitle: 'مغير السرعة السيرفو الهجين DELTA VFD-VJ (18.5kW)',
      zone: 'قسم التيار القوي 380V (Strong Electricity — EMC Isolated)',
      circuitDomain: 'STRONG_ELECTRIC',
      spec: 'IN: R/L1·S/L2·T/L3 380V 3Ph → OUT: U/V/W + B1/B2 Braking | CTRL: ±P1 · ±F1 · ±P2 · CAN (CAH/CAL) · PRS IN · PG/RES · RA/RC→X27',
      notes:
        'الوحدة الفعلية المصوّرة في الخزانة: مغير السرعة السيرفو الهجين DELTA VFD-VJ (بمروحتي تبريد علويتين، لوحة مفاتيح وشاشة 7-Segment رقمية، حلقات فيريت EMI ومقاومة كبح ألمنيوم سفلية). يقود مضخة السيرفو الهيدروليكية بحلقة ضغط وتدفق مغلقة.',
      safetyWarning:
        '⚠ DELTA WARNING: خطر صعق كهربائي مميت! انتظر 10 دقائق كاملة بعد فصل الكهرباء لتفريغ مكثفات DC Bus قبل الصيانة، ويُمنع نهائياً توصيل جهد الشبكة AC على أطراف الخرج U/T1, V/T2, W/T3.',
      roleInBakelite:
        'يضبط ضغط الحقن والضغط العكسي بدقة رقمية عالية مع خفض استهلاك الطاقة حتى 60% أثناء مرحلة التصلب الحراري (Curing) دون تسخين مفرط للزيت HM 46.',
      dimensionsMm: 'DELTA VFD-VJ Hybrid Servo + Braking Resistor',
      position: [4.55, 0.15, 0.2],
      size: [2.45, 5.2, 0.6],
      color: '#464b53',
      accent: '#f43f5e',
      hardwareKind: 'STRONG_POWER',
      pins: buildDeltaVfdPins(),
    },
    {
      id: 'billion_machine',
      name: 'BILLION H 485/140 Direct Machine Field Harness',
      arabicTitle: 'عناصر آلة BILLION H 485/140 الميدانية (ربط مباشر بدون كتلة وسيطة)',
      zone: 'خارج الخزانة — حزمة كابلات جسم الآلة (Direct Machine Harness)',
      circuitDomain: 'CONTROL_WEAK',
      spec: 'DIRECT TO MACHINE: Limit Switches LS1–LS4 (X00/X01/X15) · B5 Screw RPM (X05) · Linear Rulers 动模 AD1 / 螺杆 AD2 (REF+/ADG) · TC K0± · 24V DC Solenoid Coils YV00–YV06',
      notes:
        'يمثل هذا الشريط السفلي خارج جسم الخزانة حزم الكابلات الخارجة عبر الجلاندات المعدنية مباشرة إلى جسم آلة BILLION H 485/140: مفاتيح نهاية الشوط لأبواب الأمان LS1–LS4، حساس سرعة البريمة الحثي B5، مساطر الموضع الخطية (动模 للقالب و 螺杆 للبريمة)، الثيرموكبل المحصّن K0±، وملفات الصمامات الهيدروليكية YV (24V DC) المقادة عبر وحدة العزل EK112T.',
      safetyWarning:
        'قاعدة السلامة (دليل ص 9): جميع مفاتيح نهاية الشوط LS1–LS4 تتصل مباشرة بمرابط X00/X01/X15؛ يُمنع نهائياً قصرها أو تجاوزها أثناء الصيانة أو التشغيل.',
      roleInBakelite:
        'يوفر التتبع المغلق الكامل للإشارة من الحساس الفعلي على جسم الآلة إلى المعالج MC600AM ومنه عبر EK112T إلى ملفات الصمامات الهيدروليكية YV على مجمع الزيت.',
      dimensionsMm: 'External Cabinet Bottom Cable-Gland Manifold',
      position: [-0.35, -4.54, 0.24],
      size: [11.2, 0.56, 0.42],
      color: '#1e293b',
      accent: '#38bdf8',
      hardwareKind: 'MACHINE_FIELD',
      pins: [
        {
          id: 'bm_ls1',
          label: 'LS1 Front Safety Door Limit Switch → X00',
          code: 'LS1→X00',
          arabicFunction: 'مفتاح نهاية الشوط للباب الأمامي LS1 (مباشرة إلى X00)',
          type: 'IN_NPN',
          direction: 'INPUT',
          wiringScope: 'CABINET_PACK',
          voltage: '0V Active (XCOM)',
          offset: [-4.85, 0.28, 0.22],
          side: 'top',
          maintenanceNote: 'مفتاح ميكانيكي مباشر على سكة الباب الأمامي؛ يُغلق نحو XCOM عند إغلاق الباب بالكامل.',
          hazardNote: 'دائرة سلامة حرجة — افحص الذراع والتلامس دورياً ولا تقم بقصره مطلقاً.',
        },
        {
          id: 'bm_ls3',
          label: 'LS3 Front Safety Door Redundant Switch → X01',
          code: 'LS3→X01',
          arabicFunction: 'مفتاح نهاية الشوط الثاني للباب الأمامي LS3 (مباشرة إلى X01)',
          type: 'IN_NPN',
          direction: 'INPUT',
          wiringScope: 'CABINET_PACK',
          voltage: '0V Active (XCOM)',
          offset: [-4.15, 0.28, 0.22],
          side: 'top',
          maintenanceNote: 'القناة المزدوجة للتحقق من إغلاق الباب الأمامي؛ أي تباين > 2s مع LS1 يطلق إنذار Fault of Safe Door.',
        },
        {
          id: 'bm_ls24',
          label: 'LS2/LS4 Rear Safety Door Limit Switches → X15',
          code: 'LS2/4→X15',
          arabicFunction: 'مفتاحا نهاية الشوط للباب الخلفي LS2/LS4 (مباشرة إلى X15)',
          type: 'IN_NPN',
          direction: 'INPUT',
          wiringScope: 'CABINET_PACK',
          voltage: '0V Active (XCOM)',
          offset: [-3.45, 0.28, 0.22],
          side: 'top',
          maintenanceNote: 'يوقفان المحرك الهيدروليكي والدورة فوراً عند فتح الباب الخلفي لآلة BILLION.',
        },
        {
          id: 'bm_b5_rpm',
          label: 'B5 Inductive Screw RPM Sensor → X05',
          code: 'B5→X05',
          arabicFunction: 'حساس سرعة دوران البريمة الحثي B5 (مباشرة إلى X05)',
          type: 'IN_NPN',
          direction: 'INPUT',
          wiringScope: 'CABINET_PACK',
          voltage: '0V / 24V NPN Pulse',
          offset: [-2.75, 0.28, 0.22],
          side: 'top',
          maintenanceNote: 'مثبّت أمام ترس البريمة بفجوة هوائية 1.5–2.5mm؛ يرسل نبضات عدّ الدوران إلى X05.',
        },
        {
          id: 'bm_ref',
          label: 'Linear Rulers +5V/+10V Excitation (REF+)',
          code: 'REF+',
          arabicFunction: 'التغذية المرجعية الموجبة للمساطر الخطية (من طرف 01 REF+)',
          type: 'DC_POS',
          direction: 'SUPPLY',
          wiringScope: 'CABINET_PACK',
          voltage: '+5V / +10V Ref',
          offset: [-1.85, 0.28, 0.22],
          side: 'top',
          maintenanceNote: 'يغذي الطرف العلوي للمساطر المقاومية الخطية (动模 للقالب و 螺杆 للبريمة) بكابل محصّن.',
        },
        {
          id: 'bm_ad1',
          label: 'Mold Linear Ruler 动模 Wiper → 02 AD1',
          code: '动模 AD1',
          arabicFunction: 'إشارة مسطرة موضع القالب 动模 (مباشرة إلى 02 AD1)',
          type: 'ANALOG_IN',
          direction: 'ANALOG',
          wiringScope: 'CABINET_PACK',
          voltage: '0–10V Linear Wiper',
          offset: [-1.2, 0.28, 0.22],
          side: 'top',
          maintenanceNote: 'تحدد موضع الفتح/الإغلاق ونقطة التحول من الضغط المنخفض Y16 إلى القفل العالي Y17 بدقة 0.015mm.',
        },
        {
          id: 'bm_ad2',
          label: 'Screw Linear Ruler 螺杆 Wiper → 03 AD2',
          code: '螺杆 AD2',
          arabicFunction: 'إشارة مسطرة موضع البريمة 螺杆 (مباشرة إلى 03 AD2)',
          type: 'ANALOG_IN',
          direction: 'ANALOG',
          wiringScope: 'CABINET_PACK',
          voltage: '0–10V Linear Wiper',
          offset: [-0.55, 0.28, 0.22],
          side: 'top',
          maintenanceNote: 'تقيس شوط الحقن ومستوى جرعة الباكيليت (Cushion / Charge Stroke) لحظياً.',
        },
        {
          id: 'bm_adg',
          label: 'Linear Rulers Analog Ground (ADG)',
          code: 'ADG',
          arabicFunction: 'مرجع الصفر التماثلي المعزول للمساطر (إلى طرف 08 ADG)',
          type: 'DC_GND',
          direction: 'SUPPLY',
          wiringScope: 'CABINET_PACK',
          voltage: '0V Analog Ref',
          offset: [0.1, 0.28, 0.22],
          side: 'top',
          maintenanceNote: 'يُوصل مع درع المساطر بطرف 08 ADG دون خلطه بأرضي المحركات لمنع اهتزاز القراءة.',
        },
        {
          id: 'bm_k0_pos',
          label: 'Thermocouple K0 Positive (+ Chromel)',
          code: 'TC K0+',
          arabicFunction: 'القطب الموجب (+) للمزدوجة الحرارية K0 (قالب/أسطوانة)',
          type: 'THERMOCOUPLE',
          direction: 'ANALOG',
          wiringScope: 'CABINET_PACK',
          voltage: '+0–45 mV (K-Type)',
          offset: [0.95, 0.28, 0.22],
          side: 'top',
          maintenanceNote: 'كابل تعويض حراري مجدول ومحصّن من حساس K0 على جسم الآلة مباشرة إلى برغي K0+ أسفل MC600AM.',
        },
        {
          id: 'bm_k0_neg',
          label: 'Thermocouple K0 Negative (- Alumel)',
          code: 'TC K0-',
          arabicFunction: 'القطب السالب (-) للمزدوجة الحرارية K0',
          type: 'THERMOCOUPLE',
          direction: 'ANALOG',
          wiringScope: 'CABINET_PACK',
          voltage: '0 mV Ref (K-Type)',
          offset: [1.55, 0.28, 0.22],
          side: 'top',
          maintenanceNote: 'الطرف الراجع للمزدوجة الحرارية K0؛ عكس القطبية يسبب انخفاض القراءة كلما ارتفعت الحرارة!',
        },
        {
          id: 'bm_yv00',
          label: 'YV00 Mold Close 24V DC Solenoid Coil (← EK112T X00)',
          code: 'YV00 إغلاق',
          arabicFunction: 'ملف الصمام الهيدروليكي YV00 لإغلاق القالب (24V DC عبر EK112T)',
          type: 'OUT_24V',
          direction: 'COIL_IN',
          wiringScope: 'CABINET_PACK',
          voltage: '24V DC Solenoid (~1.2A)',
          offset: [2.55, 0.28, 0.22],
          side: 'top',
          maintenanceNote: 'ملف صمام اتجاهي 24V DC مركّب على مجمع الزيت الهيدروليكي؛ تأكد من سلامة دايود الإخماد وعدم التصاق المكبس.',
        },
        {
          id: 'bm_yv02',
          label: 'YV02 Injection 24V DC Solenoid Coil (← EK112T X02)',
          code: 'YV02 حقن',
          arabicFunction: 'ملف الصمام الهيدروليكي YV02 لحقن الباكيليت (24V DC عبر EK112T)',
          type: 'OUT_24V',
          direction: 'COIL_IN',
          wiringScope: 'CABINET_PACK',
          voltage: '24V DC Solenoid (~1.2A)',
          offset: [3.3, 0.28, 0.22],
          side: 'top',
          maintenanceNote: 'يقود أسطوانة الحقن للأمام تحت إشراف ضغط وتدفق السيرفو DELTA VFD-VJ.',
        },
        {
          id: 'bm_yv03',
          label: 'YV03 Screw Feed/Charge 24V DC Solenoid Coil (← EK112T X03)',
          code: 'YV03 تعبئة',
          arabicFunction: 'ملف الصمام الهيدروليكي YV03 لتدوير البريمة والتعبئة (24V DC عبر EK112T)',
          type: 'OUT_24V',
          direction: 'COIL_IN',
          wiringScope: 'CABINET_PACK',
          voltage: '24V DC Solenoid (~1.2A)',
          offset: [4.05, 0.28, 0.22],
          side: 'top',
          maintenanceNote: 'يُغذي المحرك الهيدروليكي للبريمة مع تفعيل الضغط العكسي ±P2 ومراقبة نبضات B5 (X05).',
        },
        {
          id: 'bm_yv06',
          label: 'YV06 Mold Open 24V DC Solenoid Coil (← EK112T X06)',
          code: 'YV06 فتح',
          arabicFunction: 'ملف الصمام الهيدروليكي YV06 لفتح القالب (24V DC عبر EK112T)',
          type: 'OUT_24V',
          direction: 'COIL_IN',
          wiringScope: 'CABINET_PACK',
          voltage: '24V DC Solenoid (~1.2A)',
          offset: [4.62, 0.28, 0.22],
          side: 'top',
          maintenanceNote: 'يفتح القالب بعد انتهاء زمن التصلب الحراري (Curing) بأربع سرعات متدرجة.',
        },
        {
          id: 'bm_prs',
          label: 'PRS Manifold Hydraulic Oil Pressure Transducer → VFD-VJ PS',
          code: 'PRS 0-10V',
          arabicFunction: 'حساس ضغط الزيت الهيدروليكي PRS (تغذية راجعة PID إلى VFD-VJ)',
          type: 'ANALOG_IN',
          direction: 'ANALOG',
          wiringScope: 'CABINET_PACK',
          voltage: '0–10V / 0–250 Bar',
          offset: [5.24, 0.28, 0.22],
          side: 'top',
          maintenanceNote: 'مثبّت على مجمع الزيت الرئيسي ويرسل إشارة الضغط الفعلي إلى طرف PS / PRS IN في DELTA VFD-VJ.',
          hazardNote: 'انقطاع كابل PRS يسبب فقدان حلقة PID للضغط وارتفاع الضغط الهيدروليكي فجأة.',
        },
      ],
    },
  ],
  wires: [
    // --- Step 1: MEAN WELL LRS-350-24 Power Distribution (+V Yellow / -V Gray / 220V AC) ---
    {
      id: 'w_p1',
      code: 'W-01',
      label: 'W-01: +V(1) +24V Yellow → MC600AM POWER',
      from: ['lrs350_24', 'lrs_vpos_1'],
      to: ['mc600am', 'mc_24v'],
      color: '#facc15',
      category: 'POWER',
      voltage: '+24V DC (Yellow)',
      step: 1,
      activeSteps: [1, 2, 3, 4, 5, 6],
      laneOffset: 0.14,
      zLayer: 0,
      corridor: 'LRS_TO_UPPER_TRUNK',
      info: 'التغذية الرئيسية +24V DC (السلك الأصفر من الطرف +V 1 في MEAN WELL LRS-350-24) إلى مقبس POWER العلوي لـ MC600AM.',
      diagnosticCheck: 'قِس الجهد بين +V و -V على LRS-350-24؛ يجب أن يثبت عند 24.0V DC مع إضاءة LED الأخضر (DC OK).',
    },
    {
      id: 'w_p2',
      code: 'W-02',
      label: 'W-02: -V(1) 24VG Gray → MC600AM POWER',
      from: ['lrs350_24', 'lrs_vneg_1'],
      to: ['mc600am', 'mc_24vg'],
      color: '#94a3b8',
      category: 'POWER',
      voltage: '0V DC (Gray)',
      step: 1,
      activeSteps: [1, 2, 3, 4, 5, 6],
      laneOffset: 0.02,
      zLayer: 0,
      corridor: 'LRS_TO_UPPER_TRUNK',
      info: 'خط السالب المرجعي -V (السلك الرمادي) بين MEAN WELL LRS-350-24 وطرف 24VG في البطاقة الأم MC600AM.',
      diagnosticCheck: 'تحقق من مقاومة الاستمرارية (<0.5Ω) بين -V في LRS-350-24 و 24VG في MC600AM.',
    },
    {
      id: 'w_s1',
      code: 'W-03',
      label: 'W-03: +V(2) +24V → MC600AM Left +24V Rail',
      from: ['lrs350_24', 'lrs_vpos_2'],
      to: ['mc600am', 'mc_left_24v'],
      color: '#fde047',
      category: 'POWER',
      voltage: '+24V DC (Yellow)',
      step: 1,
      activeSteps: [1, 2, 3, 4, 5, 6],
      laneOffset: 0.08,
      zLayer: 1,
      corridor: 'LRS_TO_LEFT_BARRIER',
      info: 'توزيع +24V DC من +V 2 في LRS-350-24 إلى قضيب التغذية العلوي (+24V) في الشريط الأيسر لـ MC600AM.',
      diagnosticCheck: 'انقطاع هذا الخط أو قصره يوقف حساس البريمة B5 ويطلق إنذار Short Circuit of Input Terminal.',
    },
    {
      id: 'w_s2',
      code: 'W-04',
      label: 'W-04: -V(2) 0V → MC600AM XCOM Common Rail',
      from: ['lrs350_24', 'lrs_vneg_2'],
      to: ['mc600am', 'mc_xcom_1'],
      color: '#64748b',
      category: 'POWER',
      voltage: '0V DC (XCOM Gray)',
      step: 1,
      activeSteps: [1, 2, 3, 4, 5, 6],
      laneOffset: -0.06,
      zLayer: 1,
      corridor: 'LRS_TO_LEFT_BARRIER',
      info: 'خط السالب المرجعي -V 2 (سلك رمادي) المغذي لقضبان XCOM المشتركة على الجانب الأيسر لـ MC600AM.',
      diagnosticCheck: 'انفصال XCOM يعطل قراءة مفاتيح نهاية الشوط LS1–LS4 وحساس البريمة B5 دفعة واحدة.',
    },
    {
      id: 'w_ek_pwr',
      code: 'W-05',
      label: 'W-05: +V(3) +24V → EK112T +24V',
      from: ['lrs350_24', 'lrs_vpos_3'],
      to: ['ek112t', 'ek_24v'],
      color: '#facc15',
      category: 'POWER',
      voltage: '+24V DC (Yellow)',
      step: 1,
      activeSteps: [1, 2, 3, 4, 5, 6],
      laneOffset: 0.12,
      zLayer: 1,
      corridor: 'LRS_TO_EK_TRUNK',
      info: 'تغذية +24V DC من الطرف +V 3 في LRS-350-24 إلى وحدة العزل والريليهات EK112T (تضيء مؤشر POW).',
      diagnosticCheck: 'إذا انطفأ مصباح POW على واجهة EK112T افحص جهد +24V/24VG وتأكد من سلامة LRS-350-24.',
    },
    {
      id: 'w_ek_24vg',
      code: 'W-06',
      label: 'W-06: -V(3) 24VG → EK112T 24VG',
      from: ['lrs350_24', 'lrs_vneg_3'],
      to: ['ek112t', 'ek_24vg'],
      color: '#94a3b8',
      category: 'POWER',
      voltage: '0V DC Return (Gray)',
      step: 1,
      activeSteps: [1, 2, 3, 4, 5, 6],
      laneOffset: 0.04,
      zLayer: 1,
      corridor: 'LRS_TO_EK_TRUNK',
      info: 'خط السالب المرجعي 24VG من الطرف -V 3 في LRS-350-24 لإغلاق دائرة تغذية EK112T.',
      diagnosticCheck: 'انقطاع 24VG يطفئ مؤشر POW ويعطل كامل صف الريليهات X00–X10.',
    },
    {
      id: 'w_ek_ac_l',
      code: 'W-07',
      label: 'W-07: 220V AC Live (L) → EK112T HV L',
      from: ['lrs350_24', 'lrs_ac_l'],
      to: ['ek112t', 'ek_ac_l'],
      color: '#dc2626',
      category: 'PROP_POWER',
      voltage: '220V AC Live (L)',
      step: 1,
      activeSteps: [1, 2, 3, 4, 5, 6],
      laneOffset: -0.06,
      zLayer: 0,
      corridor: 'LRS_TO_EK_TRUNK',
      info: 'خط الطور 220V AC (相线/L) المغذي لتلامسات مخارج الجهد العالي R0–R3 في وحدة العزل EK112T.',
      diagnosticCheck: '⚠ جهد مميت 220V AC: قس الجهد بين L و N باستخدام مقياس CAT III مع الالتزام بـ LOTO.',
    },
    {
      id: 'w_ek_ac_n',
      code: 'W-08',
      label: 'W-08: 220V AC Neutral (N) → EK112T HV N',
      from: ['lrs350_24', 'lrs_ac_n'],
      to: ['ek112t', 'ek_ac_n'],
      color: '#3b82f6',
      category: 'PROP_POWER',
      voltage: '220V AC Neutral (N)',
      step: 1,
      activeSteps: [1, 2, 3, 4, 5, 6],
      laneOffset: -0.14,
      zLayer: 0,
      corridor: 'LRS_TO_EK_TRUNK',
      info: 'خط الحيادي 220V AC (零线/N) المرجعي لدائرة الجهد العالي داخل وحدة EK112T.',
      diagnosticCheck: 'تأكد من عزل الحيادي N تماماً عن خطوط الصفر 24VG و ADG.',
    },
    // --- Heater & Motor Isolation Chain: MC600AM (T0/T3) → EK112T (T00/T03 → R0/R1/R2) → KM1/KM2 & VFD-VJ ---
    {
      id: 'w_t0_cmd',
      code: 'W-09',
      label: 'W-09: T0 Barrel Heat Cmd → EK112T T00',
      from: ['mc600am', 'mc_t0'],
      to: ['ek112t', 'ek_tbus'],
      color: '#fb7185',
      category: 'PROP_POWER',
      voltage: '24V Opto Cmd',
      step: 1,
      activeSteps: [1, 2, 3, 4, 5, 6],
      laneOffset: -0.06,
      zLayer: 2,
      corridor: 'CENTER_DROP_TRUNK',
      info: 'أمر تسخين الأسطوانة (T0) من أسفل يمين MC600AM إلى مدخل العزل الضوئي T00 في EK112T لتفعيل مخرج R1 نحو KM1.',
      diagnosticCheck: 'تحقق من إشارة T0 عند طلب التسخين؛ عطل دائرة العزل يمنع تفعيل الكونتاكتور KM1.',
    },
    {
      id: 'w_t3_cmd',
      code: 'W-10',
      label: 'W-10: T3 Mold Heat Cmd → EK112T T03',
      from: ['mc600am', 'mc_t3'],
      to: ['ek112t', 'ek_t03'],
      color: '#f97316',
      category: 'PROP_POWER',
      voltage: '24V Opto Cmd',
      step: 1,
      activeSteps: [1, 2, 3, 4, 5, 6],
      laneOffset: 0.08,
      zLayer: 2,
      corridor: 'CENTER_DROP_TRUNK',
      info: 'أمر تسخين قالب الباكيليت (T3) من أسفل يمين MC600AM إلى مدخل T03 في EK112T لتفعيل مخرج R2 نحو KM2.',
      diagnosticCheck: 'يُفصل تلقائياً عند تجاوز حرارة القالب أو عند حدوث انقطاع في الثيرموكبل K0±.',
    },
    {
      id: 'w_ac_drive',
      code: 'W-11',
      label: 'W-11: EK112T R0 → VFD-VJ 220V Interlock',
      from: ['ek112t', 'ek_ac_out'],
      to: ['power_valves', 'pv_ac_drive'],
      color: '#e11d48',
      category: 'PROP_POWER',
      voltage: '220V AC Interlock',
      step: 1,
      activeSteps: [1, 2, 3, 4, 5, 6],
      laneOffset: 0.0,
      zLayer: 3,
      corridor: 'STRONG_POWER_BRIDGE',
      info: 'مخرج العزل 220V AC (R0) من EK112T عبر الحاجز الكهرومغناطيسي EMC لتمكين دائرة قدرة السيرفو DELTA VFD-VJ.',
      diagnosticCheck: 'افحص تلامس R0 في EK112T عند عدم استجابة مغير التردد لأمر الإقلاع.',
    },
    {
      id: 'w_km1_a1',
      code: 'W-12',
      label: 'W-12: EK112T R1 → KM1 Barrel Contactor A1',
      from: ['ek112t', 'ek_r1'],
      to: ['heater_contactors', 'km1_a1'],
      color: '#ef4444',
      category: 'PROP_POWER',
      voltage: '220V AC Coil Drive',
      step: 1,
      activeSteps: [1, 2, 3, 4, 5, 6],
      laneOffset: 0.1,
      zLayer: 3,
      corridor: 'EK_TO_CONTACTOR_TRUNK',
      info: 'أمر 220V AC المعزول من مخرج R1 في EK112T إلى ملف A1 للكونتاكتور الرئيسي لسخانات الأسطوانة KM1.',
      diagnosticCheck: 'قِس 220V AC بين A1 و A2 على KM1؛ غياب الجهد رغم تفعيل T0 يشير لتلف ريليه R1 في EK112T.',
    },
    {
      id: 'w_km2_a1',
      code: 'W-13',
      label: 'W-13: EK112T R2 → KM2 Mold Contactor A1',
      from: ['ek112t', 'ek_r2'],
      to: ['heater_contactors', 'km2_a1'],
      color: '#fb923c',
      category: 'PROP_POWER',
      voltage: '220V AC Coil Drive',
      step: 1,
      activeSteps: [1, 2, 3, 4, 5, 6],
      laneOffset: -0.06,
      zLayer: 3,
      corridor: 'EK_TO_CONTACTOR_TRUNK',
      info: 'أمر 220V AC المعزول من مخرج R2 في EK112T إلى ملف A1 للكونتاكتور الرئيسي لسخانات قالب الباكيليت KM2.',
      diagnosticCheck: 'تأكد من انجذاب المؤشر الميكانيكي في KM2 وسلامة تلامسات القدرة T1–T3 نحو القالب.',
    },
    {
      id: 'w_km1_a2',
      code: 'W-14',
      label: 'W-14: AC Neutral (N) → KM1 Coil A2',
      from: ['lrs350_24', 'lrs_ac_n'],
      to: ['heater_contactors', 'km1_a2'],
      color: '#2563eb',
      category: 'PROP_POWER',
      voltage: '220V AC Neutral',
      step: 1,
      activeSteps: [1, 2, 3, 4, 5, 6],
      laneOffset: 0.08,
      zLayer: 0,
      corridor: 'LRS_TO_CONTACTOR_DIRECT',
      info: 'خط الحيادي 220V AC (سلك أزرق) المكمل لدائرة ملف الكونتاكتور الرئيسي KM1 (A2).',
      diagnosticCheck: 'انقطاع الحيادي A2 يمنع انجذاب KM1 حتى مع وصول 220V على الطرف A1.',
    },
    {
      id: 'w_km2_a2',
      code: 'W-15',
      label: 'W-15: AC Neutral (N) → KM2 Coil A2',
      from: ['lrs350_24', 'lrs_ac_n'],
      to: ['heater_contactors', 'km2_a2'],
      color: '#60a5fa',
      category: 'PROP_POWER',
      voltage: '220V AC Neutral',
      step: 1,
      activeSteps: [1, 2, 3, 4, 5, 6],
      laneOffset: -0.06,
      zLayer: 0,
      corridor: 'LRS_TO_CONTACTOR_DIRECT',
      info: 'خط الحيادي 220V AC المكمل لدائرة ملف الكونتاكتور الرئيسي لسخانات القالب KM2 (A2).',
      diagnosticCheck: 'تحقق من إحكام ربط جسر الحيادي بين A2 في KM1 و A2 في KM2.',
    },
    // --- Servo Fault Return & Differential CAN Bus (CAH/CAL) ---
    {
      id: 'w_x27',
      code: 'W-16',
      label: 'W-16: VFD-VJ Fault Relay (RA/RC) → X27',
      from: ['power_valves', 'pv_ol'],
      to: ['mc600am', 'mc_x27'],
      color: '#f59e0b',
      category: 'INPUT_X',
      voltage: '0V Fault Trip',
      step: 1,
      activeSteps: [1, 2, 3, 4, 5, 6],
      laneOffset: -0.06,
      zLayer: 2,
      corridor: 'OVERLOAD_RETURN_TRUNK',
      info: 'حلقة حماية محرك السيرفو (RA/RC في DELTA VFD-VJ → X27) لإيقاف الدورة فوراً عند زيادة الحمل أو عطل السيرفو.',
      diagnosticCheck: 'عند ظهور إنذار Motor Malfunction اقرأ رمز الخطأ على شاشة VFD-VJ قبل الضغط على RESET.',
    },
    {
      id: 'w_can_h',
      code: 'W-17',
      label: 'W-17: CAN High (CAH) MC600AM ↔ VFD-VJ',
      from: ['mc600am', 'mc_cah'],
      to: ['power_valves', 'pv_can'],
      color: '#10b981',
      category: 'PROP_POWER',
      voltage: 'CAN_H Differential',
      step: 1,
      activeSteps: [1, 2, 3, 4, 5, 6],
      laneOffset: 0.08,
      zLayer: 1,
      corridor: 'CAN_SERVO_BRIDGE',
      info: 'خط CAN High (CAH) ضمن الزوج المجدول للاتصال الرقمي CANopen بين MC600AM و DELTA VFD-VJ.',
      diagnosticCheck: 'تأكد من وميض L/A IN و L/A OUT ومقاومة الإنهاء ~60Ω بين CAH و CAL عند فصل التغذية.',
    },
    {
      id: 'w_can_l',
      code: 'W-18',
      label: 'W-18: CAN Low (CAL) MC600AM ↔ VFD-VJ',
      from: ['mc600am', 'mc_cal'],
      to: ['power_valves', 'pv_can'],
      color: '#34d399',
      category: 'PROP_POWER',
      voltage: 'CAN_L Differential',
      step: 1,
      activeSteps: [1, 2, 3, 4, 5, 6],
      laneOffset: -0.06,
      zLayer: 1,
      corridor: 'CAN_SERVO_BRIDGE',
      info: 'خط CAN Low (CAL) المكمل للزوج التفاضلي السريع بين MC600AM و DELTA VFD-VJ.',
      diagnosticCheck: 'عكس CAH/CAL يوقف اتصال السيرفو فوراً ويطفئ مؤشر L/A IN على VFD-VJ.',
    },
    // --- Direct BILLION H 485/140 Machine Sensors → MC600AM (Limit Switches LS1–LS4, B5 RPM, Rulers 动模/螺杆, TC K0±) ---
    {
      id: 'w_x00',
      code: 'W-19',
      label: 'W-19: Machine LS1 Front Door 1 → X00',
      from: ['billion_machine', 'bm_ls1'],
      to: ['mc600am', 'mc_x00'],
      color: '#eab308',
      category: 'INPUT_X',
      voltage: '0V Active (LS1)',
      step: 2,
      activeSteps: [2, 3, 4, 5],
      laneOffset: 0.14,
      zLayer: 2,
      corridor: 'MACHINE_TO_LEFT_X',
      info: 'ربط مباشر من مفتاح نهاية الشوط للباب الأمامي LS1 على جسم آلة BILLION إلى المدخل X00 في MC600AM.',
      diagnosticCheck: 'يجب أن تتطابق حالة X00 و X01 معاً وإلا يصدر إنذار Fault of Safe Door بعد ثانيتين.',
    },
    {
      id: 'w_x01',
      code: 'W-20',
      label: 'W-20: Machine LS3 Front Door 2 → X01',
      from: ['billion_machine', 'bm_ls3'],
      to: ['mc600am', 'mc_x01'],
      color: '#fde047',
      category: 'INPUT_X',
      voltage: '0V Active (LS3)',
      step: 2,
      activeSteps: [2, 3, 4, 5],
      laneOffset: 0.05,
      zLayer: 2,
      corridor: 'MACHINE_TO_LEFT_X',
      info: 'ربط مباشر من مفتاح نهاية الشوط الثاني LS3 للباب الأمامي إلى X01 للتحقق المزدوج (Mode 1).',
      diagnosticCheck: 'تحقق من إضاءة مؤشري LED لـ X00 و X01 معاً على واجهة MC600AM وفي صفحة Input Check 1.',
    },
    {
      id: 'w_x15',
      code: 'W-21',
      label: 'W-21: Machine LS2/4 Rear Door → X15',
      from: ['billion_machine', 'bm_ls24'],
      to: ['mc600am', 'mc_x15'],
      color: '#ca8a04',
      category: 'INPUT_X',
      voltage: '0V Active (LS2/4)',
      step: 2,
      activeSteps: [2, 3, 4, 5],
      laneOffset: -0.04,
      zLayer: 2,
      corridor: 'MACHINE_TO_LEFT_X',
      info: 'ربط مباشر من مفتاحي نهاية الشوط للباب الخلفي LS2/LS4 إلى المدخل X15 لحماية المحرك والدورة.',
      diagnosticCheck: 'فتح الباب الخلفي يطلق إنذار Rear Safe Door Unclosed ويوقف مضخة السيرفو.',
    },
    {
      id: 'w_x05',
      code: 'W-22',
      label: 'W-22: Machine B5 Screw RPM → X05',
      from: ['billion_machine', 'bm_b5_rpm'],
      to: ['mc600am', 'mc_x05'],
      color: '#f97316',
      category: 'INPUT_X',
      voltage: '0V / 24V NPN Pulse',
      step: 5,
      activeSteps: [5],
      laneOffset: -0.13,
      zLayer: 2,
      corridor: 'MACHINE_TO_LEFT_X',
      info: 'ربط مباشر لنبضات حساس سرعة دوران البريمة B5 على جسم الآلة إلى المدخل X05.',
      diagnosticCheck: 'اضبط عدد أسنان الترس في Feed Single Ring Teeth Number وتأكد من المسافة 1.5–2.5mm.',
    },
    {
      id: 'w_ref_pos',
      code: 'W-23',
      label: 'W-23: Machine Rulers REF+ → 01 REF+',
      from: ['billion_machine', 'bm_ref'],
      to: ['mc600am', 'mc_ref'],
      color: '#fb923c',
      category: 'ANALOG_TEMP',
      voltage: '+5V / +10V Ref',
      step: 2,
      activeSteps: [2, 3, 4, 5, 6],
      laneOffset: 0.14,
      zLayer: 1,
      corridor: 'MACHINE_TO_UPPER_RULER',
      info: 'خط التغذية المرجعية الموجبة REF+ (طرف 01) المغذي لمساطر الموضع الخطية 动模 و 螺杆 على جسم الآلة.',
      diagnosticCheck: 'تحقق من ثبات جهد REF+ بالنسبة لـ ADG لمنع انجراف قراءات شوط القالب والبريمة.',
    },
    {
      id: 'w_ad1',
      code: 'W-24',
      label: 'W-24: Mold Linear Ruler 动模 → 02 AD1',
      from: ['billion_machine', 'bm_ad1'],
      to: ['mc600am', 'mc_ad1'],
      color: '#06b6d4',
      category: 'ANALOG_TEMP',
      voltage: '0–10V (V1/V2)',
      step: 2,
      activeSteps: [2, 3, 4, 5, 6],
      laneOffset: 0.04,
      zLayer: 1,
      corridor: 'MACHINE_TO_UPPER_RULER',
      info: 'إشارة مسطرة موضع القالب الخطية (动模) من جسم آلة BILLION مباشرة إلى الطرف 02 AD1 في أعلى يسار MC600AM.',
      diagnosticCheck: 'نفّذ تصفير المسطرة (Set Zero ص 69) بعد كل تعديل ميكانيكي لسمك القالب.',
    },
    {
      id: 'w_ad2',
      code: 'W-25',
      label: 'W-25: Screw Linear Ruler 螺杆 → 03 AD2',
      from: ['billion_machine', 'bm_ad2'],
      to: ['mc600am', 'mc_ad2'],
      color: '#22d3ee',
      category: 'ANALOG_TEMP',
      voltage: '0–10V (V1/V2)',
      step: 4,
      activeSteps: [2, 3, 4, 5, 6],
      laneOffset: -0.06,
      zLayer: 1,
      corridor: 'MACHINE_TO_UPPER_RULER',
      info: 'إشارة مسطرة شوط البريمة الخطية (螺杆) من وحدة الحقن مباشرة إلى الطرف 03 AD2 في MC600AM.',
      diagnosticCheck: 'تراقب شوط الحقن ومقدار وسادة الباكيليت (Cushion) ونهاية التعبئة Y03.',
    },
    {
      id: 'w_adg',
      code: 'W-26',
      label: 'W-26: Machine Rulers ADG → 08 ADG',
      from: ['billion_machine', 'bm_adg'],
      to: ['mc600am', 'mc_adg'],
      color: '#64748b',
      category: 'ANALOG_TEMP',
      voltage: '0V Analog Ref',
      step: 2,
      activeSteps: [2, 3, 4, 5, 6],
      laneOffset: -0.16,
      zLayer: 1,
      corridor: 'MACHINE_TO_UPPER_RULER',
      info: 'مرجع الصفر التماثلي المعزول ADG (طرف 08) لإغلاق دائرة المساطر الخطية 动模/螺杆 دون ضوضاء.',
      diagnosticCheck: 'يجب ألا يتشارك ADG مع خطوط قدرة المحرك؛ افحص المقاومة <0.5Ω نحو طرف 08.',
    },
    {
      id: 'w_k0',
      code: 'W-27',
      label: 'W-27: Machine TC K0+ → MC600AM K0+',
      from: ['billion_machine', 'bm_k0_pos'],
      to: ['mc600am', 'mc_k0_pos'],
      color: '#fbbf24',
      category: 'ANALOG_TEMP',
      voltage: '+0–45 mV (K-Type +)',
      step: 1,
      activeSteps: [1, 2, 3, 4, 5, 6],
      laneOffset: 0.08,
      zLayer: 2,
      corridor: 'MACHINE_TO_BOTTOM_TC',
      info: 'القطب الموجب (+) للمزدوجة الحرارية المحصّنة K0 من جسم الآلة مباشرة إلى البرغي K0+ أسفل MC600AM.',
      diagnosticCheck: 'يجب تأريض الدرع الخارجي (<4Ω). قراءة 999.9°C تعني انقطاع الثيرموكبل (TC Open).',
    },
    {
      id: 'w_k0_neg',
      code: 'W-28',
      label: 'W-28: Machine TC K0- → MC600AM K0-',
      from: ['billion_machine', 'bm_k0_neg'],
      to: ['mc600am', 'mc_k0_neg'],
      color: '#d97706',
      category: 'ANALOG_TEMP',
      voltage: '0 mV Ref (K-Type -)',
      step: 1,
      activeSteps: [1, 2, 3, 4, 5, 6],
      laneOffset: -0.06,
      zLayer: 2,
      corridor: 'MACHINE_TO_BOTTOM_TC',
      info: 'القطب السالب (-) للمزدوجة الحرارية K0 الموصول بالبرغي K0- المجاور لـ K0+ أسفل MC600AM.',
      diagnosticCheck: 'تحقق من تطابق قطبية +/- وعدم عكس الكروميل/الألوميل عند تبديل الحساس.',
    },
    // --- MC600AM Digital Outputs (Y) → EK112T Isolation Module ---
    {
      id: 'w_y00',
      code: 'W-29',
      label: 'W-29: Y00 Mold Close → EK112T X00',
      from: ['mc600am', 'mc_y00'],
      to: ['ek112t', 'ek_y00'],
      color: '#38bdf8',
      category: 'OUTPUT_Y',
      voltage: '24V DC',
      step: 2,
      activeSteps: [2],
      laneOffset: 0.18,
      zLayer: 3,
      corridor: 'RIGHT_ACTUATOR_TRUNK',
      info: 'أمر إغلاق القالب (سريع/بطيء) من Y00 إلى قناة العزل X00 في EK112T.',
      diagnosticCheck: 'يعتمد على سلامة X00/X01/X15 وتراجع القاذف (X14) قبل التفعيل.',
    },
    {
      id: 'w_y16',
      code: 'W-30',
      label: 'W-30: Y16 Low-Press Protect → EK112T X09',
      from: ['mc600am', 'mc_y16'],
      to: ['ek112t', 'ek_y16'],
      color: '#7dd3fc',
      category: 'OUTPUT_Y',
      voltage: '24V DC',
      step: 2,
      activeSteps: [2],
      laneOffset: -0.04,
      zLayer: 3,
      corridor: 'LOWER_ACTUATOR_TRUNK',
      info: 'أمر حماية القالب بالضغط المنخفض (Y16) لمنع تحطم القالب في حال بقاء قطعة باكيليت عالقة.',
      diagnosticCheck: 'تجاوز زمن الحماية دون الوصول لنقطة Y17 يطلق إنذار Low-Pressure Protection Time Is Up.',
    },
    {
      id: 'w_y17',
      code: 'W-31',
      label: 'W-31: Y17 High-Press Lock → EK112T X10',
      from: ['mc600am', 'mc_y17'],
      to: ['ek112t', 'ek_y17'],
      color: '#0284c7',
      category: 'OUTPUT_Y',
      voltage: '24V DC',
      step: 3,
      activeSteps: [3, 4],
      laneOffset: -0.14,
      zLayer: 3,
      corridor: 'LOWER_ACTUATOR_TRUNK',
      info: 'أمر قفل الضغط العالي (Y17) لاستقامة الركبة حتى 160 Bar.',
      diagnosticCheck: 'تأكد من ضبط نقطة التحول على المسطرة 动模 AD1 (مثلاً 2.0mm قبل الصفر).',
    },
    {
      id: 'w_y01',
      code: 'W-32',
      label: 'W-32: Y01 Nozzle Advance → EK112T X01',
      from: ['mc600am', 'mc_y01'],
      to: ['ek112t', 'ek_y01'],
      color: '#a855f7',
      category: 'OUTPUT_Y',
      voltage: '24V DC',
      step: 3,
      activeSteps: [3, 4],
      laneOffset: 0.1,
      zLayer: 3,
      corridor: 'RIGHT_ACTUATOR_TRUNK',
      info: 'أمر تقدم الفوهة نحو القالب المسخّن من Y01 إلى EK112T.',
      diagnosticCheck: 'يتحول للتقدم البطيء عند ملامسة مفتاح X06 لحماية فوهة القالب.',
    },
    {
      id: 'w_y02',
      code: 'W-33',
      label: 'W-33: Y02 Bakelite Inject → EK112T X02',
      from: ['mc600am', 'mc_y02'],
      to: ['ek112t', 'ek_y02'],
      color: '#ec4899',
      category: 'OUTPUT_Y',
      voltage: '24V DC',
      step: 4,
      activeSteps: [4],
      laneOffset: 0.02,
      zLayer: 3,
      corridor: 'RIGHT_ACTUATOR_TRUNK',
      info: 'أمر حقن مادة الباكيليت (Y02) عبر 5 مراحل ضغط/سرعة مع مرحلة تنفيس الغازات (Degassing).',
      diagnosticCheck: 'لا يعمل الحقن إذا كانت حرارة أي منطقة خارج المجال أو لم يكتمل مؤقت Cool Boot.',
    },
    {
      id: 'w_y03',
      code: 'W-34',
      label: 'W-34: Y03 Feed / Charge → EK112T X03',
      from: ['mc600am', 'mc_y03'],
      to: ['ek112t', 'ek_y03'],
      color: '#22c55e',
      category: 'OUTPUT_Y',
      voltage: '24V DC',
      step: 5,
      activeSteps: [5],
      laneOffset: -0.06,
      zLayer: 3,
      corridor: 'RIGHT_ACTUATOR_TRUNK',
      info: 'أمر تدوير البريمة للتعبئة (Y03) لتجهيز جرعة الباكيليت التالية.',
      diagnosticCheck: 'تجاوز زمن Feed Limit دون وصول البريمة للموضع يطلق إنذار Feeding Not Done Within Fixed Time.',
    },
    {
      id: 'w_y06',
      code: 'W-35',
      label: 'W-35: Y06 Mold Open → EK112T X06',
      from: ['mc600am', 'mc_y06'],
      to: ['ek112t', 'ek_y06'],
      color: '#14b8a6',
      category: 'OUTPUT_Y',
      voltage: '24V DC',
      step: 6,
      activeSteps: [6],
      laneOffset: -0.22,
      zLayer: 3,
      corridor: 'LOWER_ACTUATOR_TRUNK',
      info: 'أمر فتح القالب (Y06) بأربع سرعات متدرجة بعد اكتمال زمن التصلب الحراري.',
      diagnosticCheck: 'في حال تلف مخرج Y06، يمكن تحويله برمجياً إلى Y26 من صفحة Standby ص 77.',
    },
    // --- Proportional Pressure / Flow / Back-Pressure Differential Pairs (±P1, ±F1, ±P2 → DELTA VFD-VJ) ---
    {
      id: 'w_p1_dac',
      code: 'W-36',
      label: 'W-36: +P1 Pressure Valve (+) → VFD-VJ',
      from: ['mc600am', 'mc_p1_pos'],
      to: ['power_valves', 'pv_p1'],
      color: '#c084fc',
      category: 'PROP_POWER',
      voltage: '0–800mA + (10–20Ω)',
      step: 3,
      activeSteps: [2, 3, 4, 5, 6],
      laneOffset: 0.14,
      zLayer: 3,
      corridor: 'STRONG_PROP_BRIDGE',
      info: 'القطب الموجب للتيار التناسبي للضغط الرئيسي (+P1) من MC600AM إلى AVI/P1 في DELTA VFD-VJ.',
      diagnosticCheck: 'عايِر جدول 10–160 Bar في صفحة Pressure Pre-Adjustment وقس الممانعة 10–20Ω.',
    },
    {
      id: 'w_p1_neg',
      code: 'W-37',
      label: 'W-37: -P1 Return (-) → VFD-VJ ACM',
      from: ['mc600am', 'mc_p1_neg'],
      to: ['power_valves', 'pv_acm'],
      color: '#a855f7',
      category: 'PROP_POWER',
      voltage: '0V Prop Return (-)',
      step: 3,
      activeSteps: [2, 3, 4, 5, 6],
      laneOffset: 0.21,
      zLayer: 2,
      corridor: 'STRONG_PROP_BRIDGE',
      info: 'القطب السالب الراجع (-P1) المكمل لحلقة تيار الضغط الرئيسي نحو ACM في VFD-VJ.',
      diagnosticCheck: 'تأكد من إحكام ربط -P1 في الشريط الأيمن لـ MC600AM لمنع فقدان الضغط.',
    },
    {
      id: 'w_f1_dac',
      code: 'W-38',
      label: 'W-38: +F1 Flow/Speed Valve (+) → VFD-VJ',
      from: ['mc600am', 'mc_f1_pos'],
      to: ['power_valves', 'pv_f1'],
      color: '#818cf8',
      category: 'PROP_POWER',
      voltage: '0–800mA + (40Ω)',
      step: 3,
      activeSteps: [2, 3, 4, 5, 6],
      laneOffset: 0.04,
      zLayer: 3,
      corridor: 'STRONG_PROP_BRIDGE',
      info: 'القطب الموجب للتيار التناسبي للتدفق والسرعة (+F1) نحو ACI/F1 للتحكم السلس في سرعات الحركة.',
      diagnosticCheck: 'المقاومة القياسية لملف التدفق 40Ω؛ تحقق من عدم وجود تقطع في السلك.',
    },
    {
      id: 'w_f1_neg',
      code: 'W-39',
      label: 'W-39: -F1 Return (-) → VFD-VJ ACM',
      from: ['mc600am', 'mc_f1_neg'],
      to: ['power_valves', 'pv_acm'],
      color: '#6366f1',
      category: 'PROP_POWER',
      voltage: '0V Prop Return (-)',
      step: 3,
      activeSteps: [2, 3, 4, 5, 6],
      laneOffset: -0.1,
      zLayer: 2,
      corridor: 'STRONG_PROP_BRIDGE',
      info: 'القطب السالب الراجع (-F1) المكمل لحلقة تيار التدفق والسرعة نحو ACM في VFD-VJ.',
      diagnosticCheck: 'انقطاع -F1 يوقف حركة المحاور الهيدروليكية رغم وجود الضغط P1.',
    },
    {
      id: 'w_p2_dac',
      code: 'W-40',
      label: 'W-40: +P2 Back-Pressure (+) → VFD-VJ',
      from: ['mc600am', 'mc_p2_pos'],
      to: ['power_valves', 'pv_p2'],
      color: '#f472b6',
      category: 'PROP_POWER',
      voltage: '0–800mA + (12Ω)',
      step: 5,
      activeSteps: [5],
      laneOffset: -0.04,
      zLayer: 3,
      corridor: 'STRONG_PROP_BRIDGE',
      info: 'القطب الموجب للصمام التناسبي للضغط العكسي (+P2) لدمك عجينة الباكيليت ومنع الفراغات الهوائية.',
      diagnosticCheck: 'عايِر جدول P2 (0–160 Bar، مقاومة الملف 12Ω قياسياً) من صفحة Back Pressure Pre-Adjustment.',
    },
    {
      id: 'w_p2_neg',
      code: 'W-41',
      label: 'W-41: -P2 Return (-) → VFD-VJ ACM',
      from: ['mc600am', 'mc_p2_neg'],
      to: ['power_valves', 'pv_acm'],
      color: '#be185d',
      category: 'PROP_POWER',
      voltage: '0V Prop Return (-)',
      step: 5,
      activeSteps: [5],
      laneOffset: -0.19,
      zLayer: 2,
      corridor: 'STRONG_PROP_BRIDGE',
      info: 'القطب السالب الراجع (-P2) المكمل لحلقة الضغط العكسي أثناء التعبئة Y03.',
      diagnosticCheck: 'افحص استمرارية -P2 عند عدم استجابة الضغط العكسي (Contre-Pression).',
    },
    // --- EK112T Isolated Outputs → Direct Machine 24V DC Hydraulic Solenoid Coils (YV) ---
    {
      id: 'w_yv00',
      code: 'W-42',
      label: 'W-42: EK112T X00 → YV00 Mold Close Solenoid',
      from: ['ek112t', 'ek_y00'],
      to: ['billion_machine', 'bm_yv00'],
      color: '#38bdf8',
      category: 'OUTPUT_Y',
      voltage: '24V DC Solenoid',
      step: 2,
      activeSteps: [2],
      laneOffset: 0.14,
      zLayer: 3,
      corridor: 'EK_TO_MACHINE_YV',
      info: 'خرج الريليه المعزول X00 من EK112T مباشرة إلى ملف الصمام الهيدروليكي YV00 (إغلاق القالب) على آلة BILLION.',
      diagnosticCheck: 'قِس 24V DC على مقبس الصمام YV00 عند إضاءة مؤشر X00 في EK112T.',
    },
    {
      id: 'w_yv02',
      code: 'W-43',
      label: 'W-43: EK112T X02 → YV02 Inject Solenoid',
      from: ['ek112t', 'ek_y02'],
      to: ['billion_machine', 'bm_yv02'],
      color: '#ec4899',
      category: 'OUTPUT_Y',
      voltage: '24V DC Solenoid',
      step: 4,
      activeSteps: [4],
      laneOffset: 0.05,
      zLayer: 3,
      corridor: 'EK_TO_MACHINE_YV',
      info: 'خرج الريليه المعزول X02 من EK112T مباشرة إلى ملف صمام الحقن الهيدروليكي YV02 على مجمع الزيت.',
      diagnosticCheck: 'تأكد من سماع طقة المكبس المغناطيسي وعدم سخونة ملف YV02 فوق 70°C.',
    },
    {
      id: 'w_yv03',
      code: 'W-44',
      label: 'W-44: EK112T X03 → YV03 Feed Solenoid',
      from: ['ek112t', 'ek_y03'],
      to: ['billion_machine', 'bm_yv03'],
      color: '#22c55e',
      category: 'OUTPUT_Y',
      voltage: '24V DC Solenoid',
      step: 5,
      activeSteps: [5],
      laneOffset: -0.05,
      zLayer: 3,
      corridor: 'EK_TO_MACHINE_YV',
      info: 'خرج الريليه المعزول X03 من EK112T مباشرة إلى ملف صمام تدوير البريمة YV03 أثناء التعبئة.',
      diagnosticCheck: 'تحقق من تزامن تفعيل YV03 مع نبضات الحساس B5 (X05) على الشاشة.',
    },
    {
      id: 'w_yv06',
      code: 'W-45',
      label: 'W-45: EK112T X06 → YV06 Mold Open Solenoid',
      from: ['ek112t', 'ek_y06'],
      to: ['billion_machine', 'bm_yv06'],
      color: '#14b8a6',
      category: 'OUTPUT_Y',
      voltage: '24V DC Solenoid',
      step: 6,
      activeSteps: [6],
      laneOffset: -0.14,
      zLayer: 3,
      corridor: 'EK_TO_MACHINE_YV',
      info: 'خرج الريليه المعزول X06 من EK112T مباشرة إلى ملف صمام فتح القالب YV06 على آلة BILLION.',
      diagnosticCheck: 'تأكد من تراجع الضغط العالي Y17 قبل تفعيل ملف صمام فتح القالب YV06.',
    },
    {
      id: 'w_prs_in',
      code: 'W-46',
      label: 'W-46: Manifold PRS Oil Pressure → VFD-VJ PS/PRS IN',
      from: ['billion_machine', 'bm_prs'],
      to: ['power_valves', 'pv_prs'],
      color: '#06b6d4',
      category: 'ANALOG_TEMP',
      voltage: '0–10V PID Feedback',
      step: 3,
      activeSteps: [2, 3, 4, 5, 6],
      laneOffset: 0.08,
      zLayer: 2,
      corridor: 'MACHINE_TO_VFD_PRS',
      info: 'كابل محصّن ينقل إشارة حساس ضغط الزيت الهيدروليكي PRS مباشرة من مجمع الآلة إلى طرف PS / PRS IN على المربط الأخضر الداخلي لـ DELTA VFD-VJ لإغلاق حلقة PID.',
      diagnosticCheck: 'قِس الجهد بين PS و ACM عند الضغط الصفري (~0.5V) وعند القفل 160 Bar (~6.4V) وتأكد من سلامة الدرع.',
    },
    {
      id: 'w_mi1_run',
      code: 'W-47',
      label: 'W-47: MC600AM M (Motor Run) → VFD-VJ MI1/RUN',
      from: ['mc600am', 'mc_motor_m'],
      to: ['power_valves', 'pv_mi1'],
      color: '#84cc16',
      category: 'PROP_POWER',
      voltage: '24V DC Servo Enable',
      step: 1,
      activeSteps: [1, 2, 3, 4, 5, 6],
      laneOffset: -0.06,
      zLayer: 2,
      corridor: 'MC_MOTOR_TO_VFD_MI1',
      info: 'أمر تمكين وتشغيل السيرفو الخارج من طرف M أسفل يمين MC600AM إلى مدخل MI1/RUN على المربط الأخضر الداخلي لـ DELTA VFD-VJ.',
      diagnosticCheck: 'عند الضغط على زر تشغيل المحرك يغلق M نحو MI1/DCM ويضيء مؤشر RUN الأخضر على لوحة مفاتيح VFD-VJ.',
    },
  ],
  faultScenarios: [
    {
      id: 'fault_psu_overload',
      code: 'ALM-PSU',
      titleAr: 'فصل حماية الحمل الزائد / الالتماس في LRS-350-24 (24V DC)',
      manualAlarmEn: 'MEAN WELL LRS-350-24 Overload / Short-Circuit Protection Trip (Hiccup Mode)',
      affectedWires: ['w_p1', 'w_p2', 'w_s1', 'w_s2', 'w_ek_pwr', 'w_ek_24vg'],
      affectedComponentId: 'lrs350_24',
      symptomAr:
        'انطفاء مؤشر DC OK الأخضر وتحوله لحالة حماية (أحمر) وهبوط جهد +24V إلى 0V، مما يوقف MC600AM و EK112T وجميع الصمامات YV فوراً.',
      meterReadingAr:
        'الجهد بين +V و -V متذبذب (0–3V Hiccup) أو 0V DC مع وجود 220V AC سليمة على L و N.',
      remedyStepsAr: [
        'افصل أسلاك الخرج الصفراء (+V 1/2/3) تدريجياً وحدد الدائرة التي بها التماس (غالباً ملف صمام هيدروليكي YV أو كابل حساس مقطوع).',
        'قِس جهد الخرج على MEAN WELL LRS-350-24 بدون حمل وتأكد من إضاءة LED الأخضر وثبات 24.0V عبر برغي +V ADJ.',
        'تأكد من عمل المروحة العلوية لـ LRS-350-24 ونظافة فتحات التهوية لمنع الفصل الحراري (OTP).',
      ],
    },
    {
      id: 'fault_safe_door',
      code: 'ALM-DOOR',
      titleAr: 'عدم تطابق مفاتيح نهاية الشوط لأبواب الأمان (LS1–LS4 → X00/X01/X15)',
      manualAlarmEn: 'Fault of Safe Door / Rear Safe Door Unclosed (Manual p.9 & p.21)',
      affectedWires: ['w_x00', 'w_x01', 'w_x15'],
      affectedComponentId: 'billion_machine',
      symptomAr:
        'توقف فوري لجميع المخارج بعد ثانيتين عند اختلاف حالة LS1/LS3 (X00/X01) أو فتح الباب الخلفي LS2/LS4 (X15).',
      meterReadingAr:
        'أحد المفاتيح يقرأ +24V (مفتوح) بينما الآخر 0V (مغلق) بالنسبة لقضيب XCOM في MC600AM.',
      remedyStepsAr: [
        'ادخل لصفحة Input Check 1 وتأكد من إضاءة مؤشرات LED لـ X00 و X01 و X15 معاً على واجهة MC600AM عند غلق الأبواب.',
        'افحص ميكانيكياً مفاتيح نهاية الشوط LS1 و LS3 (أمامي) و LS2/LS4 (خلفي) وتأكد من زمن الغلق > 0.5s.',
        'تحقق من استمرارية خط -V 2 (السلك الرمادي) المغذي لقضبان XCOM على الجانب الأيسر لـ MC600AM.',
      ],
      standbyRemapHint:
        'تحويل طوارئ (ص 77): إذا تلف مدخل X00 في البطاقة، يمكن نقله إلى X25 عبر Standby Function.',
    },
    {
      id: 'fault_rpm_x05',
      code: 'ALM-FEED',
      titleAr: 'انقطاع نبضات حساس سرعة البريمة B5 أثناء التعبئة (X05)',
      manualAlarmEn: 'Feeding Is Not Done Within Fixed Time / Screw RPM = 0 (Manual p.21)',
      affectedWires: ['w_x05', 'w_y03', 'w_yv03', 'w_p2_dac'],
      affectedComponentId: 'mc600am',
      symptomAr:
        'تفعيل أمر التعبئة Y03 وملف الصمام YV03 دون قراءة سرعة R/M على الشاشة أو توقف التعبئة بإنذار انتهاء الزمن.',
      meterReadingAr:
        'جهد ثابت على X05 (+24V أو 0V) بدلاً من تذبذب نبضي منتظم أثناء دوران البريمة.',
      remedyStepsAr: [
        'افحص المسافة الهوائية للحساس الحثي B5 أمام ترس البريمة (1.5–2.5mm) وتأكد من إضاءة LED الحساس.',
        'تأكد من عدم تصلب مادة الباكيليت داخل الأسطوانة (راجع حرارة KM1 وضبط الضغط العكسي ±P2).',
        'راجع معامل Feed Single Ring Teeth Number في صفحة Special Function 1 (ص 70).',
      ],
    },
    {
      id: 'fault_motor_ol',
      code: 'ALM-MTR',
      titleAr: 'فصل عطل مغير السيرفو DELTA VFD-VJ (RA/RC → X27)',
      manualAlarmEn: 'Motor Is Malfunction / VFD-VJ ERR Trip (Manual p.21)',
      affectedWires: ['w_x27', 'w_ac_drive', 'w_can_h', 'w_can_l', 'w_mi1_run', 'w_prs_in'],
      affectedComponentId: 'power_valves',
      symptomAr:
        'توقف مضخة السيرفو 18.5 kW فوراً وظهور إنذار ERR على شاشة VFD-VJ وإنذار Motor Malfunction على MC600AM.',
      meterReadingAr:
        'تفعيل المدخل X27 (إضاءة LED على الجانب الأيسر لـ MC600AM) وانقطاع تلامس RA/RC في VFD-VJ.',
      remedyStepsAr: [
        'اقرأ رمز العطل على الشاشة السباعية لـ DELTA VFD-VJ وافحص أطوار 380V (R/S/T) ومقاومة الكبح B1/B2.',
        'تحقق من عدم انسداد فلتر الزيت HM 46 أو تجاوز الضغط الأقصى 160 Bar في حلقة ±P1 و PRS IN.',
        'افحص رابط CANopen (CAH/CAL) ومؤشري L/A IN و L/A OUT قبل إعادة التشغيل.',
      ],
    },
    {
      id: 'fault_lp_protect',
      code: 'ALM-LP',
      titleAr: 'تجاوز زمن حماية القالب بالضغط المنخفض (Y16 → Y17)',
      manualAlarmEn: 'Low-Pressure Protection Time Is Up (Manual p.21 & p.24)',
      affectedWires: ['w_y16', 'w_y17', 'w_ad1', 'w_ref_pos', 'w_adg'],
      affectedComponentId: 'ek112t',
      symptomAr: 'توقف القالب قبل القفل العالي Y17 وإطلاق إنذار حماية القالب.',
      meterReadingAr:
        'ثبات قراءة مسطرة القالب 动模 AD1 قبل نقطة التحول (2.0mm) مع بقاء Y16 مفعلاً وعدم خروج Y17.',
      remedyStepsAr: [
        'تأكد من خلو تجويف القالب من أي بقايا باكيليت متصلبة (Sundries in mold).',
        'تحقق من استقرار قراءة مسطرة القالب 动模 AD1 وثبات تغذيتها المرجعية REF+ / ADG.',
        'راجع ضغط الحماية المنخفض (20 Bar) وتدفقها (30%) وزمن الحماية في شاشة Mold Close ص 24.',
      ],
      standbyRemapHint:
        'تحويل طوارئ (ص 77): إذا تلف مخرج Y06 (الفتح) يمكن نقله إلى Y26 مع تبديل السلك.',
    },
    {
      id: 'fault_tc_open',
      code: 'ALM-TEMP',
      titleAr: 'انقطاع الثيرموكبل K0± أو توقف كونتاكتورات التسخين KM1/KM2',
      manualAlarmEn: 'Temperature Short Circuit / Heater Contactor Trip (Manual p.22 & p.37)',
      affectedWires: ['w_k0', 'w_k0_neg', 'w_t0_cmd', 'w_t3_cmd', 'w_km1_a1', 'w_km2_a1'],
      affectedComponentId: 'heater_contactors',
      symptomAr:
        'ظهور قراءة شاذة (**** أو 999.9°C) وفصل الكونتاكتورين KM1/KM2 ومنع الحقن Y02 والتعبئة Y03 تلقائياً.',
      meterReadingAr:
        'مقاومة لا نهائية (Open) على K0+/K0- أسفل MC600AM أو غياب 220V AC على ملفات A1/A2 في KM1/KM2.',
      remedyStepsAr: [
        'تحقق من قطبية الثيرموكبل (+/-) في الشريط السفلي لـ MC600AM ومن مقاومة تأريض الدرع (<4Ω).',
        'افحص أوامر T0/T3 الخارجة من MC600AM نحو EK112T (T00/T03) ووجود 220V AC على R1/R2.',
        'تأكد من سلامة ملفات وتلامسات الكونتاكتورين الرئيسيين KM1 (الأسطوانة) و KM2 (القالب).',
      ],
    },
  ],
  referenceAssets: [
    {
      id: 'ref_lrs350_real',
      titleAr: 'الصورة الميدانية الحقيقية لمزود الطاقة MEAN WELL LRS-350-24',
      captionAr:
        'الغلاف المعدني المثقب، المروحة الدائرية العلوية، الملصقان التحذيريان الأصفران، ومربط الـ 9 براغٍ السفلي (+V×3 صفراء، -V×3 رمادية، PE، N، L).',
      path: '/assets/aistudio/Screenshot_20261203-025955_Gallery_593d59aa.jpg',
      kind: 'image',
    },
    {
      id: 'ref_mc600_top_left',
      titleAr: 'صورة مقربة لمقبس المساطر العلوي 动模/螺杆/托模/座台 في MC600AM',
      captionAr:
        'توثيق مباشر لأسماء المحاور الـ 14 (REF+، 动模 AD1، 螺杆 AD2، 托模 AD3، 座台 AD4.. 10VG) ومخطط المقاومات المتغيرة المطبوع أسفلها.',
      path: '/assets/aistudio/Screenshot_20261203-025939_Gallery_dbac58fc.jpg',
      kind: 'image',
    },
    {
      id: 'ref_mc600_front',
      titleAr: 'الواجهة الكاملة لبطاقة PORCHESON MC600 (المرجع القياسي)',
      captionAr:
        'توزيع كامل الـ 120 برغياً: X00–X37، Y00–Y32، RULER/PRESSURE/DAC، CAN/RS485/POWER، الثيرموكبلات K0–K5، و +24V/T0–T5/NC/OIL/Δ/Y/M.',
      path: '/assets/aistudio/Screenshot_20261202-205640_Gallery_d38b2624.jpg',
      kind: 'image',
    },
    {
      id: 'ref_ek112t_front',
      titleAr: 'الصورة الحقيقية الكاملة لوحدة العزل EK112T (28 طرفاً)',
      captionAr:
        'جميع أطراف EK112T الفعلية: علوي يسار L/R3–R0/N (جهد عالٍ 220V)، علوي يمين T06–T00/+TCOM/+24V/24VG، وسفلي X10–X00/+YCOM مع مؤشر POW.',
      path: '/assets/aistudio/ek112t_real_front.jpg',
      kind: 'image',
    },
    {
      id: 'ref_delta_vfd_vj',
      titleAr: 'مغير السرعة السيرفو الهجين الفعلي DELTA VFD-VJ (الغطاء المغلق)',
      captionAr:
        'وحدة DELTA VFD-VJ Hybrid Servo Controller (油電伺服控制器) داخل الخزانة مع المروحتين العلويتين والشاشة الرقمية وحلقات الفيريت ومقاومة الكبح.',
      path: '/assets/aistudio/delta_vfd_vj_real.jpg',
      kind: 'image',
    },
    {
      id: 'ref_delta_vfd_open_pcb',
      titleAr: 'اللوحة الخضراء الداخلية لـ DELTA VFD-VJ (غطاء مفتوح — 2945487804)',
      captionAr:
        'صورة ميدانية حقيقية بعد فتح الغطاء: اللوحة الخضراء 2945487804، المربط الأخضر المزدوج بالمنتصف السفلي (AUI1/AUI2/PS/MI1/ACM/T+/T-)، مربط RA/RB/RC أسفل اليمين، منفذ DB15 PG/RES أسفل اليسار، مفتاح RFI SWITCH، وشريط القدرة R/S/T · DC/B2 · U/V/W.',
      path: '/assets/aistudio/delta_vfd_vj_open_pcb.jpg',
      kind: 'image',
    },
    {
      id: 'ref_mc600_brand',
      titleAr: 'الواجهة الفعلية — PORCHESON MC600AM و K2–K5',
      captionAr:
        'صورة حقيقية من الخزانة تظهر طراز MC600AM ومنافذ الثيرموكبل السفلية K2–K5 بقطبية (+/-).',
      path: '/assets/aistudio/Screenshot_20261202-201942_Gallery_cfb1d266.jpg',
      kind: 'image',
    },
    {
      id: 'ref_mc600_x',
      titleAr: 'شريط المداخل الرقمية X00–X37 (اليسار)',
      captionAr:
        'التوصيل الفعلي لمصابيح ومرابط المداخل X00–X37 ومجموعات XCOM و +24V و RUN LED.',
      path: '/assets/aistudio/Screenshot_20261202-201934_Gallery_24e915a1.jpg',
      kind: 'image',
    },
    {
      id: 'ref_mc600_y',
      titleAr: 'شريط المخارج Y00–Y32 والتناسبيات P1/F1/P2 (اليمين)',
      captionAr:
        'التوصيل الفعلي لمخارج الصمامات Y00–Y32 ومرابط YCOM وقنوات التناسبي ±P1/±F1/±P2.',
      path: '/assets/aistudio/Screenshot_20261202-201924_Gallery_0b140030.jpg',
      kind: 'image',
    },
    {
      id: 'ref_ek112t',
      titleAr: 'لقطة قريبة لوحدة العزل EK112T داخل الخزانة',
      captionAr:
        'لقطة ميدانية إضافية لوحدة EK112T توضح الشبك السداسي والمؤشرات الضوئية الداخلية.',
      path: '/assets/aistudio/Screenshot_20261202-201918_Gallery_a9085060.jpg',
      kind: 'image',
    },
    {
      id: 'ref_mc600_full',
      titleAr: 'مخطط منافذ سلسلة PORCHESON MC600',
      captionAr:
        'توزيع المنافذ العلوية (AD1–AD8 / CAN / RS485 / POWER YE-GY) ومنفذ RS422 والثيرموكبلات.',
      path: '/assets/aistudio/Screenshot_20261202-202212_Google_719228ef.jpg',
      kind: 'image',
    },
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
