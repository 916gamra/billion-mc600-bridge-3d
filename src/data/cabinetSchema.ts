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
  | 'OVERLOAD_RETURN_TRUNK';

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
  hardwareKind: 'PSU' | 'PLC' | 'EK112T' | 'TERMINAL_BLOCK' | 'STRONG_POWER';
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
      scope: 'MACHINE_FIELD',
      v: '+5V / +24V Ref',
      note: 'تغذية مرجعية للمساطر الخطية (Potentiometer / Double-Channel V1-V2 Appendix 10).',
      hazard: 'تجنب قصر REF+ مع ADG وإلا تنهار قراءات جميع المساطر AD1–AD6.',
    },
    {
      id: 'mc_ad1',
      code: 'AD1',
      label: '02 AD1 (Mold Ruler V1)',
      ar: 'مسطرة القالب — قناة V1',
      type: 'ANALOG_IN',
      dir: 'ANALOG',
      scope: 'CABINET_PACK',
      v: '0–10V / V1',
      note: 'قناة مسطرة القالب المتحرك (دقة 0.015mm في نظام القناتين ص 96).',
    },
    {
      id: 'mc_ad2',
      code: 'AD2',
      label: '03 AD2 (Mold Ruler V2)',
      ar: 'مسطرة القالب — قناة تعويض V2',
      type: 'ANALOG_IN',
      dir: 'ANALOG',
      scope: 'MACHINE_FIELD',
      v: '0–10V / V2',
      note: 'القناة العكسية V2 لتعويض تذبذب الجهد عبر نسبة V1/V2 (Appendix 10).',
    },
    {
      id: 'mc_ad3',
      code: 'AD3',
      label: '04 AD3 (Screw Ruler V1)',
      ar: 'مسطرة البريمة — قناة V1',
      type: 'ANALOG_IN',
      dir: 'ANALOG',
      scope: 'CABINET_PACK',
      v: '0–10V / V1',
      note: 'مسطرة شوط الحقن والتعبئة لتبديل مراحل الحقن الخمس ونقطة الضغط المستمر.',
    },
    {
      id: 'mc_ad4',
      code: 'AD4',
      label: '05 AD4 (Screw Ruler V2)',
      ar: 'مسطرة البريمة — قناة تعويض V2',
      type: 'ANALOG_IN',
      dir: 'ANALOG',
      scope: 'MACHINE_FIELD',
      v: '0–10V / V2',
      note: 'قناة التعويض التفاضلي V2 لمسطرة البريمة ضد التداخل الكهرومغناطيسي.',
    },
    {
      id: 'mc_ad5',
      code: 'AD5',
      label: '06 AD5 (Ejector Ruler V1)',
      ar: 'مسطرة القاذف — قناة V1',
      type: 'ANALOG_IN',
      dir: 'ANALOG',
      scope: 'MACHINE_FIELD',
      v: '0–10V / V1',
      note: 'قياس شوط القاذف (Thimble Position ص 69) عند تفعيل المسطرة الإلكترونية للقاذف.',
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
      scope: 'MACHINE_FIELD',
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

  // 2. TOP-RIGHT GREEN PLUGGABLE HEADER (CAN / RS485 / POWER YE-GY)
  pins.push(
    {
      id: 'mc_can',
      code: 'CAN',
      label: 'CAN (CGND · CAL · CAH)',
      arabicFunction: 'ناقل اتصال السيرفو CAN-Bus',
      type: 'COMM_BUS',
      direction: 'COMM',
      wiringScope: 'MACHINE_FIELD',
      voltage: 'CAN Differential',
      offset: [0.32, 1.82, 0.28],
      side: 'top',
      maintenanceNote:
        'ربط مباشر بمحرك السيرفو (AG2011RA ص 74) أو ربط عدة حواسيب بشاشة واحدة (ص 44).',
      hazardNote: 'استخدم كابلاً مجدولاً محصّناً (Twisted Shielded Pair) بعيداً عن خطوط 380V.',
    },
    {
      id: 'mc_rs485',
      code: 'RS485',
      label: 'RS485 (B- · A+ · DGND)',
      arabicFunction: 'ناقل الاتصال التسلسلي RS485',
      type: 'COMM_BUS',
      direction: 'COMM',
      wiringScope: 'MACHINE_FIELD',
      voltage: 'RS485 ±5V',
      offset: [0.68, 1.82, 0.28],
      side: 'top',
      maintenanceNote: 'اتصال صناعي للملحقات الخارجية أو مراقبة الإنتاج والشبكة.',
    },
    {
      id: 'mc_24v',
      code: '+24V',
      label: '+24V POWER (Yellow)',
      arabicFunction: 'تغذية المعالج الرئيسية +24V (أصفر)',
      type: 'DC_POS',
      direction: 'SUPPLY',
      wiringScope: 'CABINET_PACK',
      voltage: '+24V DC',
      offset: [1.06, 1.82, 0.28],
      side: 'top',
      maintenanceNote: 'السلك الأصفر القادم من PW350؛ القيمة الاسمية 24.0V ± 0.4V DC.',
      hazardNote: 'عكس القطبية أو تجاوز 28V يتلف منظمات الطاقة الداخلية لـ MC600AM.',
    },
    {
      id: 'mc_24vg',
      code: '24VG',
      label: '24VG POWER (Gray)',
      arabicFunction: 'مرجع السالب الرئيسي 24VG (رمادي)',
      type: 'DC_GND',
      direction: 'SUPPLY',
      wiringScope: 'CABINET_PACK',
      voltage: '0V DC',
      offset: [1.38, 1.82, 0.28],
      side: 'top',
      maintenanceNote: 'السلك الرمادي القادم من PW350؛ يجب أن تكون مقاومته <0.5Ω.',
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

  // Top-right Proportional Valves (+P2/-, +F1/-, +P1/-) matching Photo 2 & uploaded faceplate
  pins.push(
    {
      id: 'mc_p2',
      code: 'P2',
      label: '+P2/- (Back Pressure)',
      arabicFunction: 'تناسبي الضغط العكسي (Contre-Pression)',
      type: 'PROP_DAC',
      direction: 'DAC_OUT',
      wiringScope: 'CABINET_PACK',
      voltage: '0–800mA (10–20Ω)',
      offset: [1.78, 0.94, 0.28],
      side: 'right',
      maintenanceNote: 'معايرة خطية 0–160 Bar في Back Pressure Pre-Adjustment (ص 68 · 12Ω قياسياً).',
    },
    {
      id: 'mc_f1',
      code: 'F1',
      label: '+F1/- (Speed / Flow)',
      arabicFunction: 'تناسبي التدفق والسرعة',
      type: 'PROP_DAC',
      direction: 'DAC_OUT',
      wiringScope: 'CABINET_PACK',
      voltage: '0–800mA (40Ω)',
      offset: [1.78, 1.12, 0.28],
      side: 'right',
      maintenanceNote: 'معايرة خطية 0–99% في Flux Pre-Adjustment (ص 67 · مقاومة الملف 40Ω).',
    },
    {
      id: 'mc_p1',
      code: 'P1',
      label: '+P1/- (System Pressure)',
      arabicFunction: 'تناسبي الضغط الهيدروليكي الرئيسي',
      type: 'PROP_DAC',
      direction: 'DAC_OUT',
      wiringScope: 'CABINET_PACK',
      voltage: '0–800mA (10–20Ω)',
      offset: [1.78, 1.3, 0.28],
      side: 'right',
      maintenanceNote: 'معايرة خطية 0–160 Bar في Pressure Pre-Adjustment (ص 66 · 10–20Ω).',
      hazardNote: 'قصر ملف P1 يرفع ضغط النظام للحد الأقصى 160 Bar فجأة — افحص مقاومة الملف قبل التشغيل.',
    },
  );

  // 5. BOTTOM-LEFT 6 THERMOCOUPLES (K0–K5 +/-) matching Photo 3 & uploaded faceplate
  const kLabels = [
    { id: 'mc_k0', code: 'K0', en: 'Nozzle TC (+/-)', ar: 'ثيرموكبل الفوهة (Nozzle)', scope: 'CABINET_PACK' as PinWiringScope },
    { id: 'mc_k1', code: 'K1', en: 'Zone 1 TC (+/-)', ar: 'ثيرموكبل المنطقة 1', scope: 'MACHINE_FIELD' as PinWiringScope },
    { id: 'mc_k2', code: 'K2', en: 'Zone 2 TC (+/-)', ar: 'ثيرموكبل المنطقة 2', scope: 'MACHINE_FIELD' as PinWiringScope },
    { id: 'mc_k3', code: 'K3', en: 'Zone 3 TC (+/-)', ar: 'ثيرموكبل المنطقة 3', scope: 'MACHINE_FIELD' as PinWiringScope },
    { id: 'mc_k4', code: 'K4', en: 'Zone 4 TC (+/-)', ar: 'ثيرموكبل المنطقة 4', scope: 'MACHINE_FIELD' as PinWiringScope },
    { id: 'mc_k5', code: 'K5', en: 'Zone 5 / Oil TC (+/-)', ar: 'ثيرموكبل المنطقة 5 / حرارة الزيت', scope: 'MACHINE_FIELD' as PinWiringScope },
  ];
  kLabels.forEach((k, idx) => {
    pins.push({
      id: k.id,
      code: k.code,
      label: `${k.code} (${k.en})`,
      arabicFunction: k.ar,
      type: 'THERMOCOUPLE',
      direction: 'ANALOG',
      wiringScope: k.scope,
      voltage: '0–45 mV (K-Type)',
      offset: [-1.18 + idx * 0.22, -1.82, 0.28],
      side: 'bottom',
      maintenanceNote:
        'مدخل مزدوجة حرارية من نوع K؛ احترم القطبية (+/-) وأرّض الدرع الخارجي (<4Ω ص 7).',
      hazardNote: 'انقطاع الثيرموكبل يعرض 999.9°C ويمنع الحقن؛ عكس القطبية يسبب تسخيناً مفرطاً خطيراً!',
    });
  });

  // 6. BOTTOM-RIGHT HEATER, LUBE & STAR-DELTA MOTOR BUS (+24V, T0–T5, NC, OIL, Δ, Y, M)
  pins.push(
    {
      id: 'mc_tbus',
      code: 'T0–T5',
      label: '+24V · T0–T5 (Heaters)',
      arabicFunction: 'مخارج مناطق التسخين الستة T0–T5',
      type: 'HEATER_MOTOR',
      direction: 'OUTPUT',
      wiringScope: 'CABINET_PACK',
      voltage: '24V Opto → EK112T',
      offset: [0.68, -1.82, 0.28],
      side: 'bottom',
      maintenanceNote: 'تقود دوائر العزل الضوئي T00–T06 داخل EK112T لتشغيل كونتاكتورات التسخين HC0–HC5.',
      hazardNote: 'لا توصل 220V AC مباشرة على T0–T5 بدون العزل عبر EK112T.',
    },
    {
      id: 'mc_oil',
      code: 'OIL',
      label: 'OIL (Lubrication Pump)',
      arabicFunction: 'مخرج مضخة التشحيم المركزي',
      type: 'HEATER_MOTOR',
      direction: 'OUTPUT',
      wiringScope: 'MACHINE_FIELD',
      voltage: '24V Control',
      offset: [1.02, -1.82, 0.28],
      side: 'bottom',
      maintenanceNote: 'يشغّل مضخة التشحيم كل عدد محدد من القوالب (ص 36).',
    },
    {
      id: 'mc_star_delta',
      code: 'Δ-Y-M',
      label: 'Δ / Y / M (Star-Delta Motor)',
      arabicFunction: 'أوامر إقلاع المحرك 18.5kW (نجمة/مثلث)',
      type: 'HEATER_MOTOR',
      direction: 'OUTPUT',
      wiringScope: 'MACHINE_FIELD',
      voltage: '24V Control → EK112T',
      offset: [1.34, -1.82, 0.28],
      side: 'bottom',
      maintenanceNote: 'تشغيل الكونتاكتور الرئيسي M ثم نجمة Y وتحويل مثلث Δ بعد 2.0s (ص 70 و Appendix 9).',
      hazardNote: 'يجب وجود تعشيق كهربائي وميكانيكي بين كونتاكتوري MY و MΔ لمنع قصر 380V ثلاثي الطور!',
    },
  );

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
      scope: 'MACHINE_FIELD',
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
      label: 'R2 (HV Relay Out 2)',
      ar: 'مخرج ريليه الجهد العالي R2 (كونتاكتور/سخان)',
      scope: 'MACHINE_FIELD',
      note: 'مخرج معزول 220V AC لقيادة كونتاكتور الدلتا أو دائرة التسخين.',
      hazard: 'خطر صعق كهربائي 220V AC — قس الجهد بين R2 و N بمقياس CAT III.',
    },
    {
      id: 'ek_r1',
      code: 'R1',
      label: 'R1 (HV Relay Out 1)',
      ar: 'مخرج ريليه الجهد العالي R1 (تمكين/نجمة)',
      scope: 'MACHINE_FIELD',
      note: 'مخرج معزول 220V AC لقيادة ملف الكونتاكتور المساعد أو إشارة التمكين.',
      hazard: 'خطر صعق كهربائي 220V AC.',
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
      scope: 'MACHINE_FIELD',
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
      label: 'T03 (Zone 3 Heater In)',
      ar: 'مدخل عزل سخان المنطقة 3',
      type: 'HEATER_MOTOR',
      dir: 'COIL_IN',
      scope: 'MACHINE_FIELD',
      v: '24V Opto-In',
      note: 'يستقبل إشارة T3 من MC600AM لقيادة سخان المنطقة الثالثة.',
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
      label: 'T00 (Nozzle / Main T-Bus)',
      ar: 'مدخل عزل سخان الفوهة T00 (ناقل T0–T5)',
      type: 'HEATER_MOTOR',
      dir: 'COIL_IN',
      scope: 'CABINET_PACK',
      v: '24V Opto-In',
      note: 'يستقبل أمر تسخين الفوهة T0 وحزمة أوامر T0–T5 من أسفل MC600AM.',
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
      note: 'التغذية الرئيسية من PW350؛ تؤكد سلامتها إضاءة مؤشر POW الأحمر في الأسفل.',
      hazard: 'تأكد من عدم تجاوز 26V DC لتجنب تلف ملفات الريليهات الداخلية.',
    },
    {
      id: 'ek_24vg',
      code: '24VG',
      label: 'INPUT POWER 24VG',
      ar: 'مرجع السالب 24VG لوحدة EK112T',
      type: 'DC_GND',
      dir: 'SUPPLY',
      scope: 'MACHINE_FIELD',
      v: '0V DC',
      note: 'خط الصفر المرجعي لتغذية بطاقة EK112T.',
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
    // Left Control & Servo Interface Strip (10 terminals)
    {
      id: 'pv_p1',
      code: 'AVI/P1',
      label: 'AVI / P1 (0–10V / 800mA Press)',
      arabicFunction: 'أمر الضغط التناسبي / سيرفو (من MC600AM)',
      type: 'PROP_DAC',
      direction: 'COIL_IN',
      wiringScope: 'CABINET_PACK',
      voltage: '0–10V / 0–800mA',
      offset: [-1.14, 1.94, 0.3],
      side: 'left',
      maintenanceNote:
        'يستقبل أمر الضغط الرئيسي P1/10V P من MC600AM لتنظيم عزم مضخة السيرفو (0–160 Bar).',
      hazardNote: 'معايرة خاطئة أو إشارة ثابتة 10V ترفع الضغط الهيدروليكي فوراً إلى 160 Bar.',
    },
    {
      id: 'pv_f1',
      code: 'ACI/F1',
      label: 'ACI / F1 (0–10V / 800mA Flow)',
      arabicFunction: 'أمر السرعة والتدفق للسيرفو (من MC600AM)',
      type: 'PROP_DAC',
      direction: 'COIL_IN',
      wiringScope: 'CABINET_PACK',
      voltage: '0–10V / 0–800mA',
      offset: [-1.14, 1.44, 0.3],
      side: 'left',
      maintenanceNote:
        'يستقبل أمر السرعة/التدفق F1/10V F لضبط سرعة دوران محرك السيرفو والمضخة بدقة عالية.',
    },
    {
      id: 'pv_p2',
      code: 'P2/AUX',
      label: 'P2 Back-Press (Contre-Pression)',
      arabicFunction: 'قناة الضغط العكسي للباكيليت P2',
      type: 'PROP_DAC',
      direction: 'COIL_IN',
      wiringScope: 'CABINET_PACK',
      voltage: '0–800mA (12Ω)',
      offset: [-1.14, 0.94, 0.3],
      side: 'left',
      maintenanceNote: 'ضبط الضغط العكسي أثناء التعبئة Y03 لدمك مادة الباكيليت ومنع الفراغات.',
    },
    {
      id: 'pv_acm',
      code: 'ACM/10VG',
      label: 'ACM / 10VG (Analog Common)',
      arabicFunction: 'مرجع الصفر التماثلي لقنوات AVI/ACI',
      type: 'DC_GND',
      direction: 'SUPPLY',
      wiringScope: 'MACHINE_FIELD',
      voltage: '0V Analog GND',
      offset: [-1.14, 0.52, 0.3],
      side: 'left',
      maintenanceNote: 'يُربط بـ 10VG على بطاقة MC600AM باستخدام كابل محصّن ومؤرّض من جهة واحدة.',
    },
    {
      id: 'pv_ol',
      code: 'RA/RC→X27',
      label: 'RA/RB/RC Servo Fault → X27',
      arabicFunction: 'ريليه عطل السيرفو / الحمل الحراري إلى X27',
      type: 'IN_NPN',
      direction: 'OUTPUT',
      wiringScope: 'CABINET_PACK',
      voltage: 'Fault Dry Contact',
      offset: [-1.14, 0.08, 0.3],
      side: 'left',
      maintenanceNote:
        'يُغلق/يفتح عند حدوث عطل في VFD-VJ (مؤشر ERR) ويرسل إشارة Motor Malfunction إلى X27.',
      hazardNote: 'لا تتجاهل إنذار ERR أو X27 — افحص رمز العطل على الشاشة السباعية قبل الضغط على RESET.',
    },
    {
      id: 'pv_can',
      code: 'CAN/485',
      label: 'CANopen / RS485 (L/A IN·OUT)',
      arabicFunction: 'ناقل اتصال السيرفو الرقمي CAN / RS485',
      type: 'COMM_BUS',
      direction: 'COMM',
      wiringScope: 'MACHINE_FIELD',
      voltage: 'CAN Differential',
      offset: [-1.14, -0.34, 0.3],
      side: 'left',
      maintenanceNote:
        'تظهر حالته عبر مصباحي L/A IN و L/A OUT على واجهة DELTA VFD-VJ (يدعم الربط الرقمي مع MC600AM CAN).',
    },
    {
      id: 'pv_prs',
      code: 'PRS IN',
      label: 'PRS IN (Oil Pressure Sensor)',
      arabicFunction: 'مدخل حساس ضغط الزيت (تغذية راجعة PID)',
      type: 'ANALOG_IN',
      direction: 'ANALOG',
      wiringScope: 'MACHINE_FIELD',
      voltage: '0–10V / 4–20mA',
      offset: [-1.14, -0.74, 0.3],
      side: 'left',
      maintenanceNote:
        'حساس الضغط المركّب على مجمع الزيت (Manifold) لإغلاق حلقة PID للضغط داخل VFD-VJ.',
      hazardNote: 'انقطاع حساس الضغط يؤدي لفقدان التنظيم المغلق وارتفاع الضغط فجأة.',
    },
    {
      id: 'pv_mi1',
      code: 'MI1/RUN',
      label: 'MI1 / DCM (Servo Enable)',
      arabicFunction: 'مدخل تمكين وتشغيل محرك السيرفو',
      type: 'IN_NPN',
      direction: 'INPUT',
      wiringScope: 'MACHINE_FIELD',
      voltage: '24V DC Sink/Source',
      offset: [-1.14, -1.16, 0.3],
      side: 'left',
      maintenanceNote: 'يفعّل حالة التشغيل (إضاءة LED RUN وخروج التردد عن 0 على الشاشة).',
    },
    {
      id: 'pv_ac_drive',
      code: 'R0/HC-CMD',
      label: '220V Interlock & Heater Bus',
      arabicFunction: 'ترابط القدرة وكونتاكتورات التسخين (من EK112T)',
      type: 'HEATER_MOTOR',
      direction: 'AC_DRIVE',
      wiringScope: 'CABINET_PACK',
      voltage: '220V AC Control',
      offset: [-1.14, -1.62, 0.3],
      side: 'left',
      maintenanceNote:
        'أمر العزل 220V AC القادم من EK112T R0 لتمكين الكونتاكتور الرئيسي وكونتاكتورات السخانات HC0–HC5.',
      hazardNote: 'جهد متناوب 220V AC — افحص العزل قبل الصيانة.',
    },
    {
      id: 'pv_pg',
      code: 'PG/RES',
      label: 'PG / Resolver (Motor Encoder)',
      arabicFunction: 'مدخل التشفير/الريزولفر لمحرك السيرفو',
      type: 'ANALOG_IN',
      direction: 'ANALOG',
      wiringScope: 'MACHINE_FIELD',
      voltage: 'Shielded Resolver',
      offset: [-1.14, -2.06, 0.3],
      side: 'left',
      maintenanceNote:
        'يربط محرك السيرفو ذي المغناطيس الدائم (PM Motor) بـ VFD-VJ لقراءة زاوية الدوار والسرعة.',
      hazardNote: 'افصل كابل PG بعيداً عن كابلات U/V/W لمنع التداخل وفقدان التزامن.',
    },
    // Bottom Heavy 380V Power, Motor Output, Braking Resistor & PE Terminals (6 terminals)
    {
      id: 'pv_r_l1',
      code: 'R/L1',
      label: 'R/L1 (380V AC Phase R)',
      arabicFunction: 'مدخل القدرة 380V AC — الطور R',
      type: 'HEATER_MOTOR',
      direction: 'AC_DRIVE',
      wiringScope: 'MACHINE_FIELD',
      voltage: '380V AC 3Ph 50Hz',
      offset: [-0.9, -2.52, 0.3],
      side: 'bottom',
      maintenanceNote: 'تأكد أن جهد الشبكة يطابق الجهد الاسمي لمغير التردد DELTA VFD-VJ.',
      hazardNote: 'خطر صعق مميت 380V AC! افصل القاطع الرئيسي وانتظر 10 دقائق كاملة قبل اللمس.',
    },
    {
      id: 'pv_s_l2',
      code: 'S/L2',
      label: 'S/L2 (380V AC Phase S)',
      arabicFunction: 'مدخل القدرة 380V AC — الطور S',
      type: 'HEATER_MOTOR',
      direction: 'AC_DRIVE',
      wiringScope: 'MACHINE_FIELD',
      voltage: '380V AC 3Ph 50Hz',
      offset: [-0.54, -2.52, 0.3],
      side: 'bottom',
      maintenanceNote: 'الطور الثاني للتغذية ثلاثية الطور من القاطع الرئيسي MCCB.',
      hazardNote: 'خطر صعق مميت 380V AC — انتظر 10 دقائق لتفريغ مكثفات DC Bus.',
    },
    {
      id: 'pv_t_l3',
      code: 'T/L3',
      label: 'T/L3 (380V AC Phase T)',
      arabicFunction: 'مدخل القدرة 380V AC — الطور T',
      type: 'HEATER_MOTOR',
      direction: 'AC_DRIVE',
      wiringScope: 'MACHINE_FIELD',
      voltage: '380V AC 3Ph 50Hz',
      offset: [-0.18, -2.52, 0.3],
      side: 'bottom',
      maintenanceNote: 'الطور الثالث للتغذية ثلاثية الطور (380V / 50Hz).',
      hazardNote: 'خطر صعق مميت 380V AC — التزم بإجراءات LOTO.',
    },
    {
      id: 'pv_uvw',
      code: 'U/V/W',
      label: 'U/T1 · V/T2 · W/T3 (Servo Motor)',
      arabicFunction: 'مخارج محرك مضخة السيرفو 18.5kW (عبر حلقات فيريت)',
      type: 'HEATER_MOTOR',
      direction: 'AC_DRIVE',
      wiringScope: 'MACHINE_FIELD',
      voltage: '0–380V PWM 3Ph',
      offset: [0.22, -2.52, 0.3],
      side: 'bottom',
      maintenanceNote:
        'تتجه إلى محرك مضخة الزيت عبر حلقات الفيريت الخضراء (EMI Ferrite Cores الظاهرة في الصورة الحقيقية).',
      hazardNote:
        'تحذير ملصق DELTA: يُمنع نهائياً توصيل جهد الشبكة AC على أطراف الخرج U/T1, V/T2, W/T3 وإلا تحترق وحدة IGBT فوراً!',
    },
    {
      id: 'pv_b1_b2',
      code: 'B1/B2',
      label: 'B1 / B2 (+DC Braking Resistor)',
      arabicFunction: 'أطراف مقاومة الكبح الخارجية وجهد DC Bus',
      type: 'HEATER_MOTOR',
      direction: 'AC_DRIVE',
      wiringScope: 'MACHINE_FIELD',
      voltage: '~540V DC Bus',
      offset: [0.62, -2.52, 0.3],
      side: 'bottom',
      maintenanceNote:
        'موصولة بمقاومة الكبح المصنوعة من الألمنيوم أسفل المحرك (الظاهرة في أسفل الصورة) لتبديد طاقة تباطؤ السيرفو.',
      hazardNote:
        'تحذير ملصق DELTA: خطر صدمة كهربائية قاتلة (~540V DC) وحرارة عالية! انتظر 10 دقائق بعد فصل الطاقة وتأكد من هبوط الجهد <30V.',
    },
    {
      id: 'pv_pe',
      code: 'PE ⏚',
      label: 'PE Earth Ground (<4Ω)',
      arabicFunction: 'مربط التأريض الرئيسي للهيكل',
      type: 'DC_GND',
      direction: 'SUPPLY',
      wiringScope: 'MACHINE_FIELD',
      voltage: '0V PE (<4Ω)',
      offset: [0.96, -2.52, 0.3],
      side: 'bottom',
      maintenanceNote: 'التأريض الإلزامي لهيكل DELTA VFD-VJ لتصريف ضوضاء التبديل وحماية الفنيين.',
      hazardNote: 'غياب التأريض يرفع تيار التسريب على هيكل الآلة ويشوّش المساطر AD1–AD6.',
    },
  ];
}

export const CABINET_SCHEMA: CabinetSchema = {
  project: {
    title: 'BILLION H 485/140 — PORCHESON MC600AM + EK112T + DELTA VFD-VJ',
    machine: 'BILLION H 485/140 (Bakelite / Thermoset)',
    controller: 'PORCHESON MC600AM + EK112T + DELTA VFD-VJ + PW350',
  },
  machineSpec: {
    model: 'BILLION H 485/140',
    materialProcess: 'Bakelite / Thermosets (اللدائن المتصلدة بالحرارة)',
    hydraulicMotorPower: '18.5 kW — DELTA VFD-VJ Hybrid Servo Drive (油電伺服)',
    supplyVoltage: '380V AC — 3Ph — 50Hz (PW350: 180–260V AC)',
    maxSystemPressure: '160 Bar (Closed-Loop Hybrid Servo PID)',
    hydraulicOil: 'HM 46 (ISO VG 46 · Alarm Limit 60°C)',
    controllerUpgrade: 'PORCHESON MC600AM (32 IN X00–X37 / 27 OUT Y00–Y32)',
    relayInterface: 'EK112T (28-Pin: L/R3-R0/N + T06-T00/24V + X10-X00/+YCOM)',
    hmiLink: 'RS422 (DB-15F) + CANopen/RS485 (L/A IN·OUT → VFD-VJ)',
    earthingRequirement: 'تأريض هيكل VFD-VJ ودرع الثيرموكبل بمقاومة < 4Ω + حلقات فيريت',
    proportionalSpecs: 'VFD-VJ: AVI/ACI 0–10V · P1/P2 (10–20Ω) · F1 (40Ω) · Braking B1/B2',
    bakeliteNotes: [
      'أسطوانة الحقن (Fourreau) بتبريد مضبوط لمنع تصلب الباكيليت مبكراً داخل البريمة.',
      'القالب مسخّن عبر مخارج T0–T5 وبطاقة EK112T (T00–T06 → L/R0–R3) بمتابعة الثيرموكبلات K0–K5.',
      'محرك السيرفو الهجين DELTA VFD-VJ يضبط الضغط والتدفق بدقة فائقة ويوفر الطاقة أثناء زمن التصلب الحراري (Curing).',
      'انتظر 10 دقائق كاملة بعد فصل الكهرباء عن DELTA VFD-VJ قبل لمس أطراف U/V/W أو B1/B2 لتفريغ مكثفات DC Bus.',
    ],
  },
  channels: {
    trunkY: {
      upperPower: 3.56,
      upperRuler: 3.3,
      midControl: 0.35,
      lowerActuator: -1.04,
      bottomBus: -3.45,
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
      id: 'pw350',
      name: 'PW350 Power Pack (350W)',
      arabicTitle: 'مزود الطاقة PW350 (350W)',
      zone: 'قسم التيار الضعيف — التغذية المستمرة',
      circuitDomain: 'CONTROL_WEAK',
      spec: 'IN: AC 180–260V (L/N/PE) → OUT: +24V (YE) / 24VG (GY) · 350W',
      notes: 'مزود الطاقة الصناعي المعتمد في منظومة MS/MC (Appendix 4 ص 89) لتوليد جهد +24V المستقر للبطاقة الأم و EK112T والحساسات.',
      safetyWarning:
        'تحذير ص 8: افصل مقبس الخرج قبل الفحص الأولي وقس جهد +24V/24VG وتأكد من مصباح الخرج قبل توصيله ببطاقة MC600AM.',
      roleInBakelite:
        'استقرار جهد +24V (السلك الأصفر) و 24VG (السلك الرمادي) يمنع تذبذب قراءات المساطر AD1/AD3 وتوقف نبضات X05.',
      dimensionsMm: '215 × 135.5 mm (Appendix 4)',
      position: [-4.65, 1.85, 0.2],
      size: [1.8, 1.9, 0.48],
      color: '#1e293b',
      accent: '#eab308',
      hardwareKind: 'PSU',
      pins: [
        {
          id: 'pw_ac_l',
          label: 'AC L (180–260V Live)',
          code: 'AC L',
          arabicFunction: 'مدخل الطور المتناوب 220V AC',
          type: 'HEATER_MOTOR',
          direction: 'AC_DRIVE',
          wiringScope: 'MACHINE_FIELD',
          voltage: '180–260V AC 50Hz',
          offset: [-0.68, 0.32, 0.26],
          side: 'left',
          maintenanceNote: 'خط الطور 220V AC المحمي بقاطع تحكم مستقل 6A.',
          hazardNote: 'خطر صعق كهربائي 220V AC — افصل القاطع الرئيسي قبل الفحص.',
        },
        {
          id: 'pw_ac_n',
          label: 'AC N (Neutral)',
          code: 'AC N',
          arabicFunction: 'مدخل الحيادي 220V AC',
          type: 'HEATER_MOTOR',
          direction: 'AC_DRIVE',
          wiringScope: 'MACHINE_FIELD',
          voltage: '220V AC Neutral',
          offset: [-0.68, -0.08, 0.26],
          side: 'left',
          maintenanceNote: 'خط الحيادي المغذي لمحول التبديل الداخلي.',
        },
        {
          id: 'pw_ac_pe',
          label: 'FG / PE (Chassis Earth)',
          code: 'FG ⏚',
          arabicFunction: 'تأريض هيكل مزود الطاقة (<4Ω)',
          type: 'DC_GND',
          direction: 'SUPPLY',
          wiringScope: 'MACHINE_FIELD',
          voltage: '0V PE (<4Ω)',
          offset: [-0.68, -0.48, 0.26],
          side: 'left',
          maintenanceNote: 'تأريض إلزامي لتصفية ضوضاء التبديل (EMC Filter).',
        },
        {
          id: 'pw_24v',
          label: '+24V (Yellow Out 1)',
          code: '+24V YE',
          arabicFunction: 'خرج +24V DC الرئيسي (سلك أصفر)',
          type: 'DC_POS',
          direction: 'SUPPLY',
          wiringScope: 'CABINET_PACK',
          voltage: '+24V DC (14.6A)',
          offset: [0.68, 0.48, 0.26],
          side: 'right',
          maintenanceNote: 'السلك الأصفر المعتمد في Appendix 7؛ القيمة السليمة 24.0V ± 0.4V DC.',
          hazardNote: 'افصل مقبس الخرج وقس الجهد أولاً (ص 8) قبل توصيله بـ MC600AM.',
        },
        {
          id: 'pw_24vg',
          label: '24VG (Gray Out 1)',
          code: '24VG GY',
          arabicFunction: 'المرجع الصفري 24VG (سلك رمادي)',
          type: 'DC_GND',
          direction: 'SUPPLY',
          wiringScope: 'CABINET_PACK',
          voltage: '0V DC',
          offset: [0.68, 0.04, 0.26],
          side: 'right',
          maintenanceNote: 'السلك الرمادي مرجع الصفر المشترك لبطاقة MC600AM و EK112T وكتلة الحساسات.',
        },
        {
          id: 'pw_aux_24v',
          label: '+24V / 24VG Aux Pair',
          code: '+24V AUX',
          arabicFunction: 'زوج تغذية احتياطي للشاشة HMI / الملحقات',
          type: 'DC_POS',
          direction: 'SUPPLY',
          wiringScope: 'MACHINE_FIELD',
          voltage: '+24V DC Aux',
          offset: [0.68, -0.42, 0.26],
          side: 'right',
          maintenanceNote: 'مخرج فرعي لتغذية لوحة التشغيل أو الحساسات الإضافية (محمي بفيوز داخلي).',
        },
      ],
    },
    {
      id: 'mc600am',
      name: 'PORCHESON MC600AM Main Controller',
      arabicTitle: 'وحدة المعالج الرئيسية PORCHESON MC600AM',
      zone: 'قسم التيار الضعيف — العقل المركزي (Ebb Electricity)',
      circuitDomain: 'CONTROL_WEAK',
      spec: '32 IN (X00–X37) | 27 OUT (Y00–Y32) | P1/F1/P2 | AD1–AD8 | 10V P/F | CAN/RS485/RS422 | K0–K5 | T0–T5/OIL/Δ-Y-M',
      notes: 'التصميم المطابق تماماً للبطاقة الحقيقية في الخزانة (PORCHESON MC600AM الذهبية · 170×220×47mm): تعرض كامل المداخل الـ 32 (X00–X37) والمخارج الـ 27 (Y00–Y32) وقنوات التناسبي والمساطر والاتصال والثيرموكبلات — مع تمييز الأطراف الموصولة داخل الخزانة عن الأطراف الميدانية الجاهزة للآلة.',
      safetyWarning:
        'تحذير الدليل (ص 7): افصل أسلاك التحكم تماماً عن خطوط 380V AC، وتأكد من إحكام ربط النقطة المشتركة YCOM وتأريض الدرع (<4Ω).',
      roleInBakelite:
        'تدير كامل دورة الباكيليت: حماية الأبواب X00/X01/X15/X16، الإغلاق بضغط منخفض Y16 ثم عالٍ Y17، الحقن Y02، الضغط العكسي P2 ونبضات X05، وتنظيم حرارة القالب K0–K5.',
      dimensionsMm: '170 × 220 × 47 mm (Appendix 4 & 12)',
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
      spec: 'TOP HV: L · R3–R0 · N (220V AC) | TOP CTRL: T06–T00 · +TCOM · +24V · 24VG | BOT: X10–X00 · +YCOM',
      notes: 'مطابقة بالكامل لصورة الوحدة الفعلية EK112T (غلاف رمادي فحمي بفتحة تهوية سداسية ومؤشرات LED أمام كل قناة X00–X10 ومؤشر POW الأحمر): تضم 28 طرف توصيل حقيقياً على 3 قوابس خضراء قابلة للفصل.',
      safetyWarning:
        '高压危险 HIGH VOLTAGE: المقبس العلوي الأيسر (相线/L · R3–R0 · 零线/N) يحمل جهداً عالياً 220V AC. افصل القاطع الرئيسي تماماً قبل الفحص.',
      roleInBakelite:
        'تعزل مخارج المعالج MC600AM عن ملفات الصمامات الهيدروليكية (X00–X10) وعن كونتاكتورات التسخين والمحرك (T00–T06 → R0–R3).',
      dimensionsMm: '195 × 125 × 52 mm (3 Pluggable Phoenix Strips)',
      position: [-0.35, -2.25, 0.2],
      size: [3.9, 1.62, 0.48],
      color: '#4b5563',
      accent: '#22c55e',
      hardwareKind: 'EK112T',
      pins: buildEk112tPins(),
    },
    {
      id: 'field_io',
      name: 'Field Sensors, Safety Doors & Temp Block',
      arabicTitle: 'كتلة الحساسات الميدانية وأبواب الأمان',
      zone: 'قسم التيار الضعيف — إشارات الميدان',
      circuitDomain: 'CONTROL_WEAK',
      spec: 'LS1–LS4 (X00/X01/X15) | RPM X05 | Rulers AD1/AD3 | TC K0–K5',
      notes: 'تجمع جميع الحساسات القادمة من جسم آلة BILLION H 485/140: مفاتيح أبواب الأمان LS1–LS4، حساس سرعة البريمة X05، مسطرتا القالب والبريمة، والثيرموكبلات المحصّنة.',
      safetyWarning:
        'قاعدة الدليل (ص 9): لا تقصر أبداً مفاتيح LS1–LS4. زمن إغلاق الباب الصالح في شبه الأوتوماتيك يجب أن يتجاوز 0.5s لمنع ارتداد المفاتيح.',
      roleInBakelite:
        'تنقل الإشارات المرجعية الدقيقة لموضع القالب/البريمة ونبضات الدوران X05 ودرجات التصلب الحراري K0–K5 مع عزلها عن خطوط القدرة.',
      dimensionsMm: 'DIN Modular Terminal Assembly',
      position: [-4.65, -1.35, 0.2],
      size: [1.8, 3.2, 0.48],
      color: '#2c394a',
      accent: '#f97316',
      hardwareKind: 'TERMINAL_BLOCK',
      pins: [
        {
          id: 'f_24v',
          label: '+24V Sensor Bus',
          code: '+24V',
          arabicFunction: 'ناقل تغذية +24V للحساسات',
          type: 'DC_POS',
          direction: 'SUPPLY',
          wiringScope: 'CABINET_PACK',
          voltage: '+24V DC',
          offset: [0.68, 1.24, 0.26],
          side: 'right',
          maintenanceNote: 'توزيع +24V DC للحساسات الحثية ومفاتيح الحدود.',
        },
        {
          id: 'f_0v',
          label: '0V / XCOM Bus',
          code: '0V/XCOM',
          arabicFunction: 'خط المرجع المشترك XCOM',
          type: 'DC_GND',
          direction: 'SUPPLY',
          wiringScope: 'CABINET_PACK',
          voltage: '0V DC',
          offset: [0.68, 0.88, 0.26],
          side: 'right',
          maintenanceNote: 'مرجع السالب المشترك XCOM لمفاتيح الأمان وحساسات NPN.',
        },
        {
          id: 'f_x00',
          label: 'LS1 Front Door 1 (X00)',
          code: 'X00',
          arabicFunction: 'مفتاح الباب الأمامي LS1',
          type: 'IN_NPN',
          direction: 'INPUT',
          wiringScope: 'CABINET_PACK',
          voltage: '0V Active',
          offset: [0.68, 0.48, 0.26],
          side: 'right',
          maintenanceNote: 'يغلق نحو XCOM عند غلق الباب الأمامي.',
          hazardNote: 'دائرة سلامة حرجة — افحص التلامس ميكانيكياً وكهربائياً.',
        },
        {
          id: 'f_x01',
          label: 'LS3 Front Door 2 (X01)',
          code: 'X01',
          arabicFunction: 'مفتاح الباب الأمامي LS3',
          type: 'IN_NPN',
          direction: 'INPUT',
          wiringScope: 'CABINET_PACK',
          voltage: '0V Active',
          offset: [0.68, 0.12, 0.26],
          side: 'right',
          maintenanceNote: 'القناة المزدوجة للتحقق من الباب الأمامي.',
        },
        {
          id: 'f_x15',
          label: 'LS2/4 Back Door (X15)',
          code: 'X15',
          arabicFunction: 'مفاتيح الباب الخلفي LS2/LS4',
          type: 'IN_NPN',
          direction: 'INPUT',
          wiringScope: 'CABINET_PACK',
          voltage: '0V Active',
          offset: [0.68, -0.24, 0.26],
          side: 'right',
          maintenanceNote: 'يوقف المحرك الهيدروليكي عند الفتح في Mode 1.',
        },
        {
          id: 'f_x05',
          label: 'Screw RPM Sensor (X05)',
          code: 'X05',
          arabicFunction: 'حساس سرعة دوران البريمة',
          type: 'IN_NPN',
          direction: 'INPUT',
          wiringScope: 'CABINET_PACK',
          voltage: '0V Pulse',
          offset: [0.68, -0.6, 0.26],
          side: 'right',
          maintenanceNote: 'حساس تقارب حثي أمام ترس البريمة (مسافة هوائية 1.5–2.5mm).',
        },
        {
          id: 'f_ad1',
          label: 'Mold & Screw Rulers (AD1/3)',
          code: 'AD1/3',
          arabicFunction: 'مساطر الشوط الخطية AD1/AD3',
          type: 'ANALOG_IN',
          direction: 'ANALOG',
          wiringScope: 'CABINET_PACK',
          voltage: '0–10V V1/V2',
          offset: [0.68, -0.96, 0.26],
          side: 'right',
          maintenanceNote: 'نظام القناتين V1/V2 بدقة 0.015mm (Appendix 10).',
        },
        {
          id: 'f_temp',
          label: 'K0–K5 Shielded TC',
          code: 'K0–K5',
          arabicFunction: 'المزدوجات الحرارية المحصّنة',
          type: 'THERMOCOUPLE',
          direction: 'ANALOG',
          wiringScope: 'CABINET_PACK',
          voltage: 'mV (K-Type)',
          offset: [0.68, -1.32, 0.26],
          side: 'right',
          maintenanceNote: 'كابلات مجدولة محصّنة بدرع مؤرّض (<4Ω).',
        },
      ],
    },
    {
      id: 'power_valves',
      name: 'DELTA VFD-VJ Hybrid Servo Controller (油電伺服控制器)',
      arabicTitle: 'مغير السرعة السيرفو الهجين DELTA VFD-VJ (18.5kW)',
      zone: 'قسم التيار القوي 380V (Strong Electricity — EMC Isolated)',
      circuitDomain: 'STRONG_ELECTRIC',
      spec: 'IN: R/L1·S/L2·T/L3 380V 3Ph → OUT: U/V/W + B1/B2 Braking | CTRL: AVI/P1 · ACI/F1 · P2 · CAN/485 · PRS IN · PG/RES · RA/RC→X27',
      notes: 'الوحدة الفعلية المصوّرة في الخزانة: مغير السرعة السيرفو الهجين DELTA VFD-VJ (بمروحتي تبريد علويتين، لوحة مفاتيح وشاشة 7-Segment رقمية، حلقات فيريت EMI ومقاومة كبح ألمنيوم سفلية). يقود مضخة السيرفو الهيدروليكية بحلقة ضغط وتدفق مغلقة.',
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
  ],
  wires: [
    // --- Step 1: DC Power Distribution (Yellow +24V / Gray 24VG per Appendix 7) ---
    {
      id: 'w_p1',
      code: 'W-01',
      label: 'W-01: +24V Yellow Main',
      from: ['pw350', 'pw_24v'],
      to: ['mc600am', 'mc_24v'],
      color: '#facc15',
      category: 'POWER',
      voltage: '+24V DC (Yellow)',
      step: 1,
      activeSteps: [1, 2, 3, 4, 5, 6],
      laneOffset: 0.14,
      zLayer: 0,
      corridor: 'UPPER_POWER_TRUNK',
      info: 'التغذية الرئيسية +24V DC (السلك الأصفر المعتمد في Appendix 7) من PW350 إلى مقبس POWER العلوي لـ MC600AM.',
      diagnosticCheck: 'قِس الجهد بين +24V (YE) و 24VG (GY)؛ يجب أن يثبت عند 24.0V DC.',
    },
    {
      id: 'w_p2',
      code: 'W-02',
      label: 'W-02: 24VG Gray Common',
      from: ['pw350', 'pw_24vg'],
      to: ['mc600am', 'mc_24vg'],
      color: '#94a3b8',
      category: 'POWER',
      voltage: '0V DC (Gray)',
      step: 1,
      activeSteps: [1, 2, 3, 4, 5, 6],
      laneOffset: 0.04,
      zLayer: 0,
      corridor: 'UPPER_POWER_TRUNK',
      info: 'خط السالب المرجعي 24VG (السلك الرمادي) بين مزود PW350 والبطاقة الأم MC600AM.',
      diagnosticCheck: 'تحقق من مقاومة الاستمرارية (<0.5Ω) بين 24VG في PW350 و MC600AM.',
    },
    {
      id: 'w_s1',
      code: 'W-03',
      label: 'W-03: +24V Field Bus',
      from: ['pw350', 'pw_24v'],
      to: ['field_io', 'f_24v'],
      color: '#ef4444',
      category: 'POWER',
      voltage: '+24V DC',
      step: 1,
      activeSteps: [1, 2, 3, 4, 5, 6],
      laneOffset: -0.06,
      zLayer: 1,
      corridor: 'DIRECT_LEFT_CHANNEL',
      info: 'توزيع +24V DC لتغذية الحساسات الميدانية ومفاتيح الأمان.',
      diagnosticCheck: 'انقطاع +24V هنا يسبب إنذار Short Circuit of Input Terminal (ص 20).',
    },
    {
      id: 'w_s2',
      code: 'W-04',
      label: 'W-04: 0V / XCOM Field Bus',
      from: ['pw350', 'pw_24vg'],
      to: ['field_io', 'f_0v'],
      color: '#64748b',
      category: 'POWER',
      voltage: '0V DC',
      step: 1,
      activeSteps: [1, 2, 3, 4, 5, 6],
      laneOffset: -0.14,
      zLayer: 1,
      corridor: 'DIRECT_LEFT_CHANNEL',
      info: 'توزيع السالب المشترك 0V / XCOM لكتلة الحساسات ومفاتيح LS1–LS4.',
      diagnosticCheck: 'تأكد من إحكام ربط XCOM في جميع مجموعات المداخل X على الجانب الأيسر.',
    },
    {
      id: 'w_ek_pwr',
      code: 'W-05',
      label: 'W-05: +24V to EK112T',
      from: ['pw350', 'pw_24v'],
      to: ['ek112t', 'ek_24v'],
      color: '#f87171',
      category: 'POWER',
      voltage: '+24V DC',
      step: 1,
      activeSteps: [1, 2, 3, 4, 5, 6],
      laneOffset: 0.02,
      zLayer: 1,
      corridor: 'LOWER_ACTUATOR_TRUNK',
      info: 'تغذية +24V DC لوحدة العزل والريليهات EK112T (تضيء مؤشر POW).',
      diagnosticCheck: 'إذا انطفأ مصباح POW على واجهة EK112T افحص جهد +24V/24VG على الطرف العلوي.',
    },
    {
      id: 'w_k0',
      code: 'W-06',
      label: 'W-06: K0–K5 Thermocouples',
      from: ['field_io', 'f_temp'],
      to: ['mc600am', 'mc_k0'],
      color: '#fbbf24',
      category: 'ANALOG_TEMP',
      voltage: '0–45 mV (K-Type)',
      step: 1,
      activeSteps: [1, 2, 3, 4, 5, 6],
      laneOffset: -0.12,
      zLayer: 2,
      corridor: 'BOTTOM_TEMP_TRUNK',
      info: 'إشارات المزدوجات الحرارية المحصّنة K0–K5 (الفوهة + 4 مناطق + الزيت/القالب) الموصولة بالمقبس السفلي لـ MC600AM.',
      diagnosticCheck: 'يجب تأريض الدرع الخارجي (<4Ω). قراءة 999.9°C تعني انقطاع السلك (TC Open).',
    },
    {
      id: 'w_tbus',
      code: 'W-07',
      label: 'W-07: T0–T5 / M-Y-Δ Control',
      from: ['mc600am', 'mc_tbus'],
      to: ['ek112t', 'ek_tbus'],
      color: '#fb7185',
      category: 'PROP_POWER',
      voltage: '24V Opto Control',
      step: 1,
      activeSteps: [1, 2, 3, 4, 5, 6],
      laneOffset: 0.0,
      zLayer: 2,
      corridor: 'CENTER_DROP_TRUNK',
      info: 'ناقل أوامر التسخين (T0–T5) والتشحيم وإقلاع المحرك (M-Y-Δ) من أسفل MC600AM مباشرة إلى مدخل T00–T06 في EK112T.',
      diagnosticCheck: 'يُغذي دوائر العزل الضوئي داخل EK112T لمنع وصول جهد 220/380V للبطاقة الأم.',
    },
    {
      id: 'w_ac_drive',
      code: 'W-08',
      label: 'W-08: R0–R3 HV Contactor Bus',
      from: ['ek112t', 'ek_ac_out'],
      to: ['power_valves', 'pv_ac_drive'],
      color: '#e11d48',
      category: 'PROP_POWER',
      voltage: '220V AC → 380V Star/Delta',
      step: 1,
      activeSteps: [1, 2, 3, 4, 5, 6],
      laneOffset: 0.0,
      zLayer: 3,
      corridor: 'STRONG_POWER_BRIDGE',
      info: 'مخارج الجهد العالي (R0–R3) من EK112T عبر الحاجز الكهرومغناطيسي EMC لقيادة كونتاكتورات المحرك 18.5kW (MC/MY/MΔ) والتسخين HC0–HC5.',
      diagnosticCheck: 'تحقق من زمن تحويل نجمة/مثلث (2.0s ص 70) ومن سلامة قواطع التسخين CB0–CB5.',
    },
    {
      id: 'w_x27',
      code: 'W-09',
      label: 'W-09: Motor Thermal O.L. → X27',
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
      info: 'حلقة حماية المحرك الهيدروليكي (O.L. Thermal Relay → X27) لإيقاف الدورة فوراً عند زيادة الحمل (Motor Malfunction ص 21).',
      diagnosticCheck: 'عند ظهور إنذار Motor is Malfunction افحص تيار المحرك 18.5kW واضغط زر Reset على الريليه الحراري.',
    },
    // --- Step 2: Dual Safety Doors + Rulers + Mold Close + LP Protect ---
    {
      id: 'w_x00',
      code: 'W-10',
      label: 'W-10: Front Door 1 (X00)',
      from: ['field_io', 'f_x00'],
      to: ['mc600am', 'mc_x00'],
      color: '#eab308',
      category: 'INPUT_X',
      voltage: '0V Active (LS1)',
      step: 2,
      activeSteps: [2, 3, 4, 5],
      laneOffset: 0.14,
      zLayer: 2,
      corridor: 'MID_CONTROL_TRUNK',
      info: 'إشارة مفتاح باب الأمان الأمامي الأول (LS1) إلى المدخل X00.',
      diagnosticCheck: 'يجب أن تتطابق حالة X00 و X01 معاً وإلا يصدر إنذار Fault of Safe Door بعد ثانيتين.',
    },
    {
      id: 'w_x01',
      code: 'W-11',
      label: 'W-11: Front Door 2 (X01)',
      from: ['field_io', 'f_x01'],
      to: ['mc600am', 'mc_x01'],
      color: '#fde047',
      category: 'INPUT_X',
      voltage: '0V Active (LS3)',
      step: 2,
      activeSteps: [2, 3, 4, 5],
      laneOffset: 0.06,
      zLayer: 2,
      corridor: 'MID_CONTROL_TRUNK',
      info: 'إشارة مفتاح باب الأمان الأمامي الثاني (LS3) للتحقق المزدوج (Mode 1 ص 9).',
      diagnosticCheck: 'تحقق من إضاءة مؤشري X00 و X01 في صفحة Input Check 1 (ص 82).',
    },
    {
      id: 'w_x15',
      code: 'W-12',
      label: 'W-12: Back Safety Door (X15)',
      from: ['field_io', 'f_x15'],
      to: ['mc600am', 'mc_x15'],
      color: '#ca8a04',
      category: 'INPUT_X',
      voltage: '0V Active (LS2/4)',
      step: 2,
      activeSteps: [2, 3, 4, 5],
      laneOffset: -0.02,
      zLayer: 2,
      corridor: 'MID_CONTROL_TRUNK',
      info: 'إشارة باب الأمان الخلفي (LS2/LS4) إلى المدخل X15 لحماية المحرك والدورة.',
      diagnosticCheck: 'فتح الباب الخلفي يطلق إنذار Rear Safe Door Unclosed ويوقف المحرك.',
    },
    {
      id: 'w_ad1',
      code: 'W-13',
      label: 'W-13: Mold/Screw Rulers AD1/3',
      from: ['field_io', 'f_ad1'],
      to: ['mc600am', 'mc_ad1'],
      color: '#06b6d4',
      category: 'ANALOG_TEMP',
      voltage: '0–10V (V1/V2)',
      step: 2,
      activeSteps: [2, 3, 4, 5, 6],
      laneOffset: -0.1,
      zLayer: 1,
      corridor: 'UPPER_RULER_TRUNK',
      info: 'إشارة المساطر الخطية المزدوجة (AD1 القالب / AD3 البريمة) بنظام تعويض V1/V2 ضد تذبذب الجهد (Appendix 10).',
      diagnosticCheck: 'نفّذ تصفير المسطرة (Set Zero ص 69) بعد كل صيانة ميكانيكية للذراع.',
    },
    {
      id: 'w_y00',
      code: 'W-14',
      label: 'W-14: Y00 Mold Close',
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
      info: 'أمر إغلاق القالب (سريع/بطيء) من Y00 إلى وحدة العزل EK112T.',
      diagnosticCheck: 'يعتمد على سلامة X00/X01/X15 وتراجع القاذف (X14) قبل التفعيل.',
    },
    {
      id: 'w_y16',
      code: 'W-15',
      label: 'W-15: Y16 Low-Press Protect',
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
    // --- Step 3: High-Pressure Lock Y17 + Nozzle Advance Y01 + Proportional P1/F1 ---
    {
      id: 'w_y17',
      code: 'W-16',
      label: 'W-16: Y17 High-Press Lock',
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
      diagnosticCheck: 'تأكد من ضبط نقطة التحول على المسطرة AD1 (مثلاً 2.0mm قبل الصفر ص 24).',
    },
    {
      id: 'w_y01',
      code: 'W-17',
      label: 'W-17: Y01 Nozzle Advance',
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
      diagnosticCheck: 'يتحول للتقدم البطيء عند ملامسة مفتاح X06 (أو مسطرة الفوهة) لحماية القالب.',
    },
    {
      id: 'w_p1_dac',
      code: 'W-18',
      label: 'W-18: +P1/- Pressure Valve',
      from: ['mc600am', 'mc_p1'],
      to: ['power_valves', 'pv_p1'],
      color: '#c084fc',
      category: 'PROP_POWER',
      voltage: '0–800mA (10–20Ω)',
      step: 3,
      activeSteps: [2, 3, 4, 5, 6],
      laneOffset: 0.12,
      zLayer: 3,
      corridor: 'STRONG_PROP_BRIDGE',
      info: 'التيار التناسبي للضغط الرئيسي P1 (0–800mA) من MC600AM مباشرة إلى الصمام التناسبي الهيدروليكي.',
      diagnosticCheck: 'عايِر جدول 10–160 Bar في صفحة Pressure Pre-Adjustment (ص 66) وقس الممانعة 10–20Ω.',
    },
    {
      id: 'w_f1_dac',
      code: 'W-19',
      label: 'W-19: +F1/- Flow/Speed Valve',
      from: ['mc600am', 'mc_f1'],
      to: ['power_valves', 'pv_f1'],
      color: '#818cf8',
      category: 'PROP_POWER',
      voltage: '0–800mA (40Ω)',
      step: 3,
      activeSteps: [2, 3, 4, 5, 6],
      laneOffset: 0.04,
      zLayer: 3,
      corridor: 'STRONG_PROP_BRIDGE',
      info: 'التيار التناسبي للتدفق والسرعة F1 (0–800mA) للتحكم السلس في سرعات الإغلاق والحقن والفتح.',
      diagnosticCheck: 'المقاومة القياسية لملف التدفق 40Ω (ص 67)؛ تحقق من عدم وجود تقطع في السلك.',
    },
    // --- Step 4: Bakelite Injection Y02 ---
    {
      id: 'w_y02',
      code: 'W-20',
      label: 'W-20: Y02 Bakelite Inject',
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
      diagnosticCheck: 'لا يعمل الحقن إذا كانت حرارة أي منطقة خارج المجال أو لم يكتمل مؤقت Cool Boot (ص 15).',
    },
    // --- Step 5: Screw Feed Y03 + Back-Pressure P2 + Screw RPM X05 ---
    {
      id: 'w_y03',
      code: 'W-21',
      label: 'W-21: Y03 Feed / Charge',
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
      id: 'w_p2_dac',
      code: 'W-22',
      label: 'W-22: +P2/- Back-Pressure',
      from: ['mc600am', 'mc_p2'],
      to: ['power_valves', 'pv_p2'],
      color: '#f472b6',
      category: 'PROP_POWER',
      voltage: '0–800mA (10–20Ω)',
      step: 5,
      activeSteps: [5],
      laneOffset: -0.04,
      zLayer: 3,
      corridor: 'STRONG_PROP_BRIDGE',
      info: 'خرج الصمام التناسبي للضغط العكسي P2 (Contre-Pression) لدمك عجينة الباكيليت ومنع الفراغات الهوائية.',
      diagnosticCheck: 'عايِر جدول P2 (0–160 Bar، مقاومة الملف 12Ω قياسياً) من صفحة Back Pressure Pre-Adjustment ص 68.',
    },
    {
      id: 'w_x05',
      code: 'W-23',
      label: 'W-23: Screw RPM Pulse (X05)',
      from: ['field_io', 'f_x05'],
      to: ['mc600am', 'mc_x05'],
      color: '#f97316',
      category: 'INPUT_X',
      voltage: '0V / 24V Pulse',
      step: 5,
      activeSteps: [5],
      laneOffset: -0.1,
      zLayer: 2,
      corridor: 'MID_CONTROL_TRUNK',
      info: 'نبضات حساس سرعة البريمة (X05) للتحقق من الدوران الفعلي وحساب RPM على الشاشة الرئيسية.',
      diagnosticCheck: 'اضبط عدد أسنان الترس في Feed Single Ring Teeth Number (ص 70) وتأكد من المسافة 1.5–2.5mm.',
    },
    // --- Step 6: Mold Open Y06 ---
    {
      id: 'w_y06',
      code: 'W-24',
      label: 'W-24: Y06 Mold Open',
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
      info: 'أمر فتح القالب (Y06) بأربع سرعات متدرجة (بطيء ← سريع ← متوسط ← بطيء) بعد اكتمال زمن التصلب الحراري.',
      diagnosticCheck: 'في حال تلف مخرج الترانزستور Y06، يمكن تحويله برمجياً إلى Y26 من صفحة Standby ص 77.',
    },
  ],
  faultScenarios: [
    {
      id: 'fault_safe_door',
      code: 'ALM-DOOR',
      titleAr: 'عدم تطابق أبواب الأمان (X00 / X01 / X15)',
      manualAlarmEn: 'Fault of Safe Door / Rear Safe Door Unclosed (Manual p.9 & p.21)',
      affectedWires: ['w_x00', 'w_x01', 'w_x15'],
      affectedComponentId: 'field_io',
      symptomAr:
        'توقف فوري لجميع المخارج بعد ثانيتين عند اختلاف حالة X00/X01 أو فتح الباب الخلفي X15.',
      meterReadingAr:
        'أحد المفاتيح يقرأ +24V (مفتوح) بينما الآخر 0V (مغلق) بالنسبة لـ XCOM.',
      remedyStepsAr: [
        'ادخل لصفحة Input Check 1 (مفتاح 2) وتأكد من تفعيل X00 و X01 و X15 معاً عند إغلاق الأبواب.',
        'افحص ميكانيكياً مفاتيح الحدود LS1 و LS3 (أمامي) و LS2 و LS4 (خلفي) وتأكد من زمن الغلق > 0.5s.',
        'تحقق من استمرارية خط XCOM المشترك بين كتلة الحساسات والجانب الأيسر لـ MC600AM.',
      ],
      standbyRemapHint:
        'تحويل طوارئ (ص 77): إذا تلف مدخل X00 في البطاقة، يمكن نقله إلى X25 عبر Standby Function.',
    },
    {
      id: 'fault_rpm_x05',
      code: 'ALM-FEED',
      titleAr: 'انقطاع نبضات سرعة البريمة أثناء التعبئة (X05)',
      manualAlarmEn: 'Feeding Is Not Done Within Fixed Time / Screw RPM = 0 (Manual p.21)',
      affectedWires: ['w_x05', 'w_y03', 'w_p2_dac'],
      affectedComponentId: 'mc600am',
      symptomAr:
        'تفعيل أمر التعبئة Y03 دون قراءة سرعة R/M على الشاشة أو توقف التعبئة بإنذار انتهاء الزمن.',
      meterReadingAr:
        'جهد ثابت على X05 (+24V أو 0V) بدلاً من تذبذب نبضي منتظم أثناء دوران البريمة.',
      remedyStepsAr: [
        'افحص المسافة الهوائية للحساس الحثي X05 أمام ترس البريمة (1.5–2.5mm) وتأكد من إضاءة LED الحساس.',
        'تأكد من عدم تصلب مادة الباكيليت داخل الأسطوانة (راجع تبريد Fourreau وضبط الضغط العكسي P2).',
        'راجع معامل Feed Single Ring Teeth Number في صفحة Special Function 1 (ص 70).',
      ],
    },
    {
      id: 'fault_motor_ol',
      code: 'ALM-MTR',
      titleAr: 'فصل الريليه الحراري للمحرك الهيدروليكي (O.L. → X27)',
      manualAlarmEn: 'Motor Is Malfunction (Manual p.21 & Appendix 9 p.95)',
      affectedWires: ['w_x27', 'w_ac_drive', 'w_tbus'],
      affectedComponentId: 'power_valves',
      symptomAr:
        'توقف مضخة الزيت 18.5 kW فوراً وظهور إنذار Motor Malfunction على الشاشة.',
      meterReadingAr:
        'تفعيل المدخل X27 (إضاءة LED على الجانب الأيسر لـ MC600AM) وانقطاع تلامس O.L. عن ملف MC.',
      remedyStepsAr: [
        'قِس تيار الأطوار الثلاثة (R/S/T 380V) وتأكد من سلامة تحويل نجمة/مثلث (MY → MΔ خلال 2.0s).',
        'تحقق من عدم انسداد فلتر الزيت HM 46 أو تجاوز الضغط الأقصى 160 Bar في الصمام P1.',
        'افحص مخارج الجهد العالي R0–R3 في بطاقة EK112T وتأكد من عدم تلاصق نقاط الكونتاكتور.',
      ],
    },
    {
      id: 'fault_lp_protect',
      code: 'ALM-LP',
      titleAr: 'تجاوز زمن حماية القالب بالضغط المنخفض (Y16 → Y17)',
      manualAlarmEn: 'Low-Pressure Protection Time Is Up (Manual p.21 & p.24)',
      affectedWires: ['w_y16', 'w_y17', 'w_ad1'],
      affectedComponentId: 'ek112t',
      symptomAr: 'توقف القالب قبل القفل العالي Y17 وإطلاق إنذار حماية القالب.',
      meterReadingAr:
        'ثبات قراءة المسطرة AD1 قبل نقطة التحول (2.0mm) مع بقاء Y16 مفعلاً وعدم خروج Y17.',
      remedyStepsAr: [
        'تأكد من خلو تجويف القالب من أي بقايا باكيليت متصلبة (Sundries in mold).',
        'تحقق من استقرار قراءة المسطرة AD1/2 (نظام V1/V2 ص 96) وتأكد من عدم انزياح نقطة الصفر.',
        'راجع ضغط الحماية المنخفض (20 Bar) وتدفقها (30%) وزمن الحماية في شاشة Mold Close ص 24.',
      ],
      standbyRemapHint:
        'تحويل طوارئ (ص 77): إذا تلف مخرج Y06 (الفتح) يمكن نقله إلى Y26 مع تبديل السلك.',
    },
    {
      id: 'fault_tc_open',
      code: 'ALM-TEMP',
      titleAr: 'انقطاع أو قصر دائرة الثيرموكبل (K0–K5)',
      manualAlarmEn: 'Temperature Short Circuit / High-Low Temp Alarm (Manual p.22 & p.37)',
      affectedWires: ['w_k0', 'w_tbus', 'w_ac_drive'],
      affectedComponentId: 'mc600am',
      symptomAr:
        'ظهور قراءة شاذة (**** أو 999.9°C) ومنع الحقن Y02 والتعبئة Y03 تلقائياً لحماية البريمة.',
      meterReadingAr:
        'مقاومة لا نهائية (Open Circuit) أو 0Ω (Short) على أطراف K0–K5 السفلية لـ MC600AM.',
      remedyStepsAr: [
        'تحقق من قطبية الثيرموكبل (+/-) في الشريط السفلي الأخضر لـ MC600AM (كما في الصورة المرجعية).',
        'قِس مقاومة التأريض لدرع الكابلات الحرارية وتأكد أنها أقل من 4Ω (دليل ص 7).',
        'افحص كونتاكتورات التسخين HC0–HC5 ومخارج T00–T06 في وحدة EK112T.',
      ],
    },
  ],
  referenceAssets: [
    {
      id: 'ref_mc600_front',
      titleAr: 'الواجهة الكاملة لبطاقة PORCHESON MC600 (المرجع القياسي)',
      captionAr:
        'توزيع كامل المداخل X00–X37 والمخارج Y00–Y32 وقنوات RULER/PRESSURE/DAC و CAN/RS485 و K0–K5 و T0–T5/OIL/Δ-Y-M.',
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
      titleAr: 'مغير السرعة السيرفو الهجين الفعلي DELTA VFD-VJ',
      captionAr:
        'وحدة DELTA VFD-VJ Hybrid Servo Controller (油電伺服控制器) داخل الخزانة مع المروحتين العلويتين والشاشة الرقمية وحلقات الفيريت ومقاومة الكبح.',
      path: '/assets/aistudio/delta_vfd_vj_real.jpg',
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
        'التوصيل الفعلي لمخارج الصمامات Y00–Y32 ومرابط YCOM وقنوات التناسبي +P1/+F1/+P2.',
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
