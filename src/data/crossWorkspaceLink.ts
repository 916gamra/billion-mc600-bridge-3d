import type { MachineCameraPresetId, MachinePartId } from '../data/machineSchema';
import type { JunctionBoxId } from '../data/machineSensorWiring';
import type { CameraPresetId } from '../three/cabinetScene';

export interface CabinetTargetRef {
  componentId: string;
  pinId?: string;
  wireId?: string;
  armoirePreset: CameraPresetId;
}

export interface MachineTargetRef {
  partId: MachinePartId;
  sensorXvCode?: string;
  solenoidYvCode?: string;
  powerCircuitId?: string;
  boxId?: JunctionBoxId;
  drawerTab: 'SENSORS' | 'PART' | 'TELEMETRY';
  cameraPreset: MachineCameraPresetId;
  labelAr: string;
  labelFr: string;
}

export const SENSOR_XV_TO_CABINET: Record<string, CabinetTargetRef> = {
  'XV-01': {
    componentId: 'mc600am',
    pinId: 'mc_x03',
    wireId: 'w_x03',
    armoirePreset: 'CONTROL',
  },
  'XV-02': {
    componentId: 'mc600am',
    pinId: 'mc_x02',
    wireId: 'w_x02',
    armoirePreset: 'CONTROL',
  },
  'XV-03': {
    componentId: 'mc600am',
    pinId: 'mc_x04',
    wireId: 'w_x03',
    armoirePreset: 'CONTROL',
  },
  'XV-04': {
    componentId: 'mc600am',
    pinId: 'mc_x02',
    wireId: 'w_x02',
    armoirePreset: 'CONTROL',
  },
  'XV-05': {
    componentId: 'mc600am',
    pinId: 'mc_x03',
    wireId: 'w_x03',
    armoirePreset: 'CONTROL',
  },
  'XV-06': {
    componentId: 'mc600am',
    pinId: 'mc_x14',
    wireId: 'w_x14',
    armoirePreset: 'CONTROL',
  },
  'XV-07': {
    componentId: 'mc600am',
    pinId: 'mc_x00',
    wireId: 'w_x00',
    armoirePreset: 'CONTROL',
  },
  'XV-08': {
    componentId: 'mc600am',
    pinId: 'mc_x15',
    wireId: 'w_x15',
    armoirePreset: 'CONTROL',
  },
  'XV-09': {
    componentId: 'mc600am',
    pinId: 'mc_ad1',
    wireId: 'w_ad1',
    armoirePreset: 'CONTROL',
  },
  'XV-11': {
    componentId: 'mc600am',
    pinId: 'mc_ad2',
    wireId: 'w_ad2',
    armoirePreset: 'CONTROL',
  },
  'XV-12': {
    componentId: 'mc600am',
    pinId: 'mc_ad2',
    wireId: 'w_ad2',
    armoirePreset: 'CONTROL',
  },
  'XV-13': {
    componentId: 'mc600am',
    pinId: 'mc_x06',
    wireId: 'w_x06',
    armoirePreset: 'CONTROL',
  },
  'XV-14': {
    componentId: 'mc600am',
    pinId: 'mc_x07',
    wireId: 'w_y05',
    armoirePreset: 'CONTROL',
  },
  'XV-15': {
    componentId: 'mc600am',
    pinId: 'mc_x05',
    wireId: 'w_x05',
    armoirePreset: 'CONTROL',
  },
  'XV-16': {
    componentId: 'mc600am',
    pinId: 'mc_ad2',
    wireId: 'w_ad2',
    armoirePreset: 'CONTROL',
  },
  'XV-21': {
    componentId: 'mc600am',
    pinId: 'mc_x10',
    wireId: 'w_x10',
    armoirePreset: 'CONTROL',
  },
  'XV-22': {
    componentId: 'mc600am',
    pinId: 'mc_x11',
    wireId: 'w_x11',
    armoirePreset: 'CONTROL',
  },
  'XV-23': {
    componentId: 'power_valves',
    pinId: 'pv_prs',
    wireId: 'w_prs_in',
    armoirePreset: 'STRONG',
  },
  'XV-24': {
    componentId: 'power_valves',
    pinId: 'pv_prs',
    wireId: 'w_prs_in',
    armoirePreset: 'STRONG',
  },
  'XV-25': {
    componentId: 'mc600am',
    pinId: 'mc_x12',
    wireId: 'w_m_to_ek',
    armoirePreset: 'CONTROL',
  },
  'XV-26': {
    componentId: 'mc600am',
    pinId: 'mc_x13',
    wireId: 'w_x10',
    armoirePreset: 'CONTROL',
  },
  'XV-27': {
    componentId: 'mc600am',
    pinId: 'mc_x17',
    wireId: 'w_x11',
    armoirePreset: 'CONTROL',
  },
  'XV-31': {
    componentId: 'mc600am',
    pinId: 'mc_k5_pos',
    wireId: 'w_k0',
    armoirePreset: 'CONTROL',
  },
  'XV-32': {
    componentId: 'mc600am',
    pinId: 'mc_k4_pos',
    wireId: 'w_t3_cmd',
    armoirePreset: 'CONTROL',
  },
  'XV-33': {
    componentId: 'mc600am',
    pinId: 'mc_k0_pos',
    wireId: 'w_k0',
    armoirePreset: 'CONTROL',
  },
};

export const SOLENOID_YV_TO_CABINET: Record<string, CabinetTargetRef> = {
  YV3: {
    componentId: 'mc600am',
    pinId: 'mc_y00',
    wireId: 'w_y00',
    armoirePreset: 'CONTROL',
  },
  YV10: {
    componentId: 'mc600am',
    pinId: 'mc_y06',
    wireId: 'w_y06',
    armoirePreset: 'CONTROL',
  },
  YV4: {
    componentId: 'mc600am',
    pinId: 'mc_y17',
    wireId: 'w_y17',
    armoirePreset: 'CONTROL',
  },
  YV18: {
    componentId: 'mc600am',
    pinId: 'mc_y14',
    wireId: 'w_y14',
    armoirePreset: 'CONTROL',
  },
  YV8: {
    componentId: 'mc600am',
    pinId: 'mc_y01',
    wireId: 'w_y01',
    armoirePreset: 'CONTROL',
  },
  YV9: {
    componentId: 'mc600am',
    pinId: 'mc_y05',
    wireId: 'w_y05',
    armoirePreset: 'CONTROL',
  },
  YV5: {
    componentId: 'mc600am',
    pinId: 'mc_y02',
    wireId: 'w_y02',
    armoirePreset: 'CONTROL',
  },
  YV27: {
    componentId: 'mc600am',
    pinId: 'mc_y04',
    wireId: 'w_y04',
    armoirePreset: 'CONTROL',
  },
  YV11: {
    componentId: 'mc600am',
    pinId: 'mc_y03',
    wireId: 'w_y03',
    armoirePreset: 'CONTROL',
  },
  YV16: {
    componentId: 'mc600am',
    pinId: 'mc_y12',
    wireId: 'w_y16',
    armoirePreset: 'CONTROL',
  },
  YV14: {
    componentId: 'mc600am',
    pinId: 'mc_y07',
    wireId: 'w_y07',
    armoirePreset: 'CONTROL',
  },
  YV15: {
    componentId: 'mc600am',
    pinId: 'mc_y10',
    wireId: 'w_y10',
    armoirePreset: 'CONTROL',
  },
  YP1: {
    componentId: 'mc600am',
    pinId: 'mc_y16',
    wireId: 'w_y16',
    armoirePreset: 'CONTROL',
  },
  YV17: {
    componentId: 'mc600am',
    pinId: 'mc_p1_pos',
    wireId: 'w_p1_dac',
    armoirePreset: 'CONTROL',
  },
  'YV-LUBE': {
    componentId: 'ek112t',
    pinId: 'ek_r3',
    wireId: 'w_lube_pump_220v',
    armoirePreset: 'RELAY',
  },
};

export const POWER_CIRCUIT_TO_CABINET: Record<string, CabinetTargetRef> = {
  'PWR-M1': {
    componentId: 'power_valves',
    pinId: 'pv_uvw',
    wireId: 'w_rep_vfd_l1',
    armoirePreset: 'STRONG',
  },
  'PWR-KM1': {
    componentId: 'heater_contactors',
    pinId: 'km1_t1',
    wireId: 'w_km1_m1_t1',
    armoirePreset: 'FIELD',
  },
  'PWR-KM2': {
    componentId: 'heater_contactors',
    pinId: 'km2_t1',
    wireId: 'w_km2_m2_t1',
    armoirePreset: 'FIELD',
  },
  'PWR-LUBE': {
    componentId: 'ek112t',
    pinId: 'ek_r3',
    wireId: 'w_lube_pump_220v',
    armoirePreset: 'RELAY',
  },
};

export const JUNCTION_BOX_TO_CABINET: Record<JunctionBoxId, CabinetTargetRef> = {
  'JB-01': {
    componentId: 'mc600am',
    pinId: 'mc_x00',
    wireId: 'w_x00',
    armoirePreset: 'CONTROL',
  },
  'JB-02': {
    componentId: 'mc600am',
    pinId: 'mc_x05',
    wireId: 'w_x05',
    armoirePreset: 'CONTROL',
  },
  'JB-03': {
    componentId: 'mc600am',
    pinId: 'mc_x10',
    wireId: 'w_x10',
    armoirePreset: 'CONTROL',
  },
  'JB-04': {
    componentId: 'mc600am',
    pinId: 'mc_k0_pos',
    wireId: 'w_k0',
    armoirePreset: 'CONTROL',
  },
  'JB-05': {
    componentId: 'mc600am',
    pinId: 'mc_y00',
    wireId: 'w_y00',
    armoirePreset: 'CONTROL',
  },
  'JB-06': {
    componentId: 'heater_contactors',
    pinId: 'km1_t1',
    wireId: 'w_km1_m1_t1',
    armoirePreset: 'STRONG',
  },
};

export const MACHINE_PART_TO_CABINET: Partial<Record<MachinePartId, CabinetTargetRef>> = {
  safety_doors: {
    componentId: 'mc600am',
    pinId: 'mc_x00',
    wireId: 'w_x00',
    armoirePreset: 'CONTROL',
  },
  ejector_unit: {
    componentId: 'mc600am',
    pinId: 'mc_x14',
    wireId: 'w_x14',
    armoirePreset: 'CONTROL',
  },
  bakelite_mold: {
    componentId: 'heater_contactors',
    pinId: 'km1_t1',
    wireId: 'w_km1_m1_t1',
    armoirePreset: 'FIELD',
  },
  lubrication_unit: {
    componentId: 'ek112t',
    pinId: 'ek_r3',
    wireId: 'w_lube_pump_220v',
    armoirePreset: 'RELAY',
  },
  hydraulic_power_pack: {
    componentId: 'power_valves',
    pinId: 'pv_uvw',
    wireId: 'w_m_to_ek',
    armoirePreset: 'STRONG',
  },
  hydraulic_manifold: {
    componentId: 'power_valves',
    pinId: 'pv_prs',
    wireId: 'w_prs_in',
    armoirePreset: 'STRONG',
  },
  manifold_solenoids: {
    componentId: 'mc600am',
    pinId: 'mc_y00',
    wireId: 'w_y00',
    armoirePreset: 'CONTROL',
  },
  injection_reglettes: {
    componentId: 'mc600am',
    pinId: 'mc_ad2',
    wireId: 'w_ad2',
    armoirePreset: 'CONTROL',
  },
  screw_hyd_motor: {
    componentId: 'mc600am',
    pinId: 'mc_x05',
    wireId: 'w_x05',
    armoirePreset: 'CONTROL',
  },
  field_sensors: {
    componentId: 'billion_machine',
    pinId: 'bm_ls1',
    wireId: 'w_x00',
    armoirePreset: 'OVERVIEW',
  },
  rear_enclosure: {
    componentId: 'mc600am',
    pinId: 'mc_x15',
    wireId: 'w_x15',
    armoirePreset: 'CONTROL',
  },
  plunger_lock_cylinder: {
    componentId: 'mc600am',
    pinId: 'mc_y17',
    wireId: 'w_y17',
    armoirePreset: 'CONTROL',
  },
  toggle_mechanism: {
    componentId: 'mc600am',
    pinId: 'mc_x03',
    wireId: 'w_x03',
    armoirePreset: 'CONTROL',
  },
  hydraulic_oil_tank: {
    componentId: 'mc600am',
    pinId: 'mc_k5_pos',
    wireId: 'w_k0',
    armoirePreset: 'CONTROL',
  },
};

const CABINET_PIN_TO_MACHINE: Record<string, MachineTargetRef> = {
  'mc600am:mc_x00': {
    partId: 'safety_doors',
    sensorXvCode: 'XV-07',
    boxId: 'JB-01',
    drawerTab: 'SENSORS',
    cameraPreset: 'SIDE_MANUAL',
    labelAr: 'باب الأمان الأمامي 1 (LS1 · X00)',
    labelFr: 'Porte de Sécurité Avant 1 (LS1 · X00)',
  },
  'mc600am:mc_x01': {
    partId: 'safety_doors',
    sensorXvCode: 'XV-07',
    boxId: 'JB-01',
    drawerTab: 'SENSORS',
    cameraPreset: 'SIDE_MANUAL',
    labelAr: 'باب الأمان الأمامي 2 (LS3 · X01)',
    labelFr: 'Porte de Sécurité Avant 2 (LS3 · X01)',
  },
  'mc600am:mc_x15': {
    partId: 'safety_doors',
    sensorXvCode: 'XV-08',
    boxId: 'JB-01',
    drawerTab: 'SENSORS',
    cameraPreset: 'SIDE_MANUAL',
    labelAr: 'باب الأمان الخلفي 1 (LS2 · X15)',
    labelFr: 'Porte de Sécurité Arrière 1 (LS2 · X15)',
  },
  'mc600am:mc_x16': {
    partId: 'safety_doors',
    sensorXvCode: 'XV-08',
    boxId: 'JB-01',
    drawerTab: 'SENSORS',
    cameraPreset: 'SIDE_MANUAL',
    labelAr: 'باب الأمان الخلفي 2 (LS4 · X16)',
    labelFr: 'Porte de Sécurité Arrière 2 (LS4 · X16)',
  },
  'mc600am:mc_x02': {
    partId: 'plunger_lock_cylinder',
    sensorXvCode: 'XV-02',
    boxId: 'JB-01',
    drawerTab: 'SENSORS',
    cameraPreset: 'JB_CLAMPING',
    labelAr: 'قاطع FC_VER / غطاء الفوهة (X02)',
    labelFr: 'Fin de course FC_VER / Capot (X02)',
  },
  'mc600am:mc_x03': {
    partId: 'toggle_mechanism',
    sensorXvCode: 'XV-01',
    boxId: 'JB-01',
    drawerTab: 'SENSORS',
    cameraPreset: 'CLAMPING',
    labelAr: 'قاطع استقامة ركبة V (FC1 · X03)',
    labelFr: 'Fin de course Genouillère FC1 (X03)',
  },
  'mc600am:mc_x05': {
    partId: 'screw_hyd_motor',
    sensorXvCode: 'XV-15',
    boxId: 'JB-02',
    drawerTab: 'SENSORS',
    cameraPreset: 'INJECTION',
    labelAr: 'حساس سرعة دوران البريمة B5 (X05)',
    labelFr: 'Capteur Inductif Vitesse Vis B5 (X05)',
  },
  'mc600am:mc_x06': {
    partId: 'injection_reglettes',
    sensorXvCode: 'XV-13',
    boxId: 'JB-02',
    drawerTab: 'SENSORS',
    cameraPreset: 'INJECTION',
    labelAr: 'قاطع نهاية تقدم الفوهة (X06)',
    labelFr: 'Fin de course Avance Buse (X06)',
  },
  'mc600am:mc_x07': {
    partId: 'injection_reglettes',
    sensorXvCode: 'XV-14',
    boxId: 'JB-02',
    drawerTab: 'SENSORS',
    cameraPreset: 'INJECTION',
    labelAr: 'قاطع تراجع الفوهة (X07)',
    labelFr: 'Fin de course Recul Buse (X07)',
  },
  'mc600am:mc_x10': {
    partId: 'lubrication_unit',
    sensorXvCode: 'XV-21',
    boxId: 'JB-03',
    drawerTab: 'SENSORS',
    cameraPreset: 'JB_HYDRAULIC',
    labelAr: 'عوامة انخفاض زيت التشحيم 3L (X10)',
    labelFr: 'Niveau Bas Graissage 3L (X10)',
  },
  'mc600am:mc_x11': {
    partId: 'lubrication_unit',
    sensorXvCode: 'XV-22',
    boxId: 'JB-03',
    drawerTab: 'SENSORS',
    cameraPreset: 'JB_HYDRAULIC',
    labelAr: 'مفتاح ضغط التشحيم المركزي (X11)',
    labelFr: 'Pressostat Graissage Crouzet (X11)',
  },
  'mc600am:mc_x14': {
    partId: 'ejector_unit',
    sensorXvCode: 'XV-06',
    boxId: 'JB-01',
    drawerTab: 'SENSORS',
    cameraPreset: 'CLAMPING',
    labelAr: 'شرط تراجع القاذف قبل الغلق (X14)',
    labelFr: 'Sécurité Éjecteur Rentré (X14)',
  },
  'mc600am:mc_x27': {
    partId: 'hydraulic_power_pack',
    powerCircuitId: 'PWR-M1',
    boxId: 'JB-06',
    drawerTab: 'SENSORS',
    cameraPreset: 'JB_POWER',
    labelAr: 'حماية المحرك الهيدروليكي 18.5kW (X27)',
    labelFr: 'Défaut Moteur Hydraulique 18.5kW (X27)',
  },
  'mc600am:mc_ad1': {
    partId: 'field_sensors',
    sensorXvCode: 'XV-09',
    boxId: 'JB-01',
    drawerTab: 'SENSORS',
    cameraPreset: 'JB_CLAMPING',
    labelAr: 'مسطرة القالب المتحرك AD1 (XV-09)',
    labelFr: 'Règle Linéaire Moule AD1 (XV-09)',
  },
  'mc600am:mc_ad2': {
    partId: 'injection_reglettes',
    sensorXvCode: 'XV-16',
    boxId: 'JB-02',
    drawerTab: 'SENSORS',
    cameraPreset: 'JB_INJECTION',
    labelAr: 'مسطرة البريمة AD2 (XV-16)',
    labelFr: 'Règle Linéaire Vis AD2 (XV-16)',
  },
  'mc600am:mc_k0_pos': {
    partId: 'bakelite_mold',
    sensorXvCode: 'XV-33',
    boxId: 'JB-04',
    drawerTab: 'SENSORS',
    cameraPreset: 'JB_THERMAL',
    labelAr: 'صوندة حرارة القالب K0 / K5 (XV-33)',
    labelFr: 'Sonde Thermique Moule K0 / K5 (XV-33)',
  },
  'mc600am:mc_k4_pos': {
    partId: 'bakelite_mold',
    sensorXvCode: 'XV-32',
    boxId: 'JB-04',
    drawerTab: 'SENSORS',
    cameraPreset: 'JB_THERMAL',
    labelAr: 'صوندة القالب المتحرك K4 (XV-32)',
    labelFr: 'Sonde Moule Mobile K4 (XV-32)',
  },
  'mc600am:mc_k5_pos': {
    partId: 'hydraulic_oil_tank',
    sensorXvCode: 'XV-31',
    boxId: 'JB-04',
    drawerTab: 'SENSORS',
    cameraPreset: 'JB_THERMAL',
    labelAr: 'صوندة حرارة خزان الزيت (XV-31)',
    labelFr: 'Sonde Température Huile (XV-31)',
  },
  'mc600am:mc_y00': {
    partId: 'manifold_solenoids',
    solenoidYvCode: 'YV3',
    boxId: 'JB-05',
    drawerTab: 'SENSORS',
    cameraPreset: 'HYDRAULIC',
    labelAr: 'بوبينة إغلاق القالب YV3 (Y00)',
    labelFr: 'Bobine Fermeture Moule YV3 (Y00)',
  },
  'mc600am:mc_y01': {
    partId: 'manifold_solenoids',
    solenoidYvCode: 'YV8',
    boxId: 'JB-05',
    drawerTab: 'SENSORS',
    cameraPreset: 'HYDRAULIC',
    labelAr: 'بوبينة تقدم وحدة الحقن YV8 (Y01)',
    labelFr: 'Bobine Avance Buse YV8 (Y01)',
  },
  'mc600am:mc_y02': {
    partId: 'manifold_solenoids',
    solenoidYvCode: 'YV5',
    boxId: 'JB-05',
    drawerTab: 'SENSORS',
    cameraPreset: 'HYDRAULIC',
    labelAr: 'بوبينة حقن الباكيليت YV5 (Y02)',
    labelFr: 'Bobine Injection YV5 (Y02)',
  },
  'mc600am:mc_y03': {
    partId: 'manifold_solenoids',
    solenoidYvCode: 'YV11',
    boxId: 'JB-05',
    drawerTab: 'SENSORS',
    cameraPreset: 'HYDRAULIC',
    labelAr: 'بوبينة دوران الفيس YV11 (Y03)',
    labelFr: 'Bobine Rotation Vis YV11 (Y03)',
  },
  'mc600am:mc_y04': {
    partId: 'manifold_solenoids',
    solenoidYvCode: 'YV27',
    boxId: 'JB-05',
    drawerTab: 'SENSORS',
    cameraPreset: 'HYDRAULIC',
    labelAr: 'بوبينة سحب الفيس YV27 (Y04)',
    labelFr: 'Bobine Retour Vis YV27 (Y04)',
  },
  'mc600am:mc_y05': {
    partId: 'manifold_solenoids',
    solenoidYvCode: 'YV9',
    boxId: 'JB-05',
    drawerTab: 'SENSORS',
    cameraPreset: 'HYDRAULIC',
    labelAr: 'بوبينة تراجع عربة الحقن YV9 (Y05)',
    labelFr: 'Bobine Recul Buse YV9 (Y05)',
  },
  'mc600am:mc_y06': {
    partId: 'manifold_solenoids',
    solenoidYvCode: 'YV10',
    boxId: 'JB-05',
    drawerTab: 'SENSORS',
    cameraPreset: 'HYDRAULIC',
    labelAr: 'بوبينة فتح القالب YV10 (Y06)',
    labelFr: 'Bobine Ouverture Moule YV10 (Y06)',
  },
  'mc600am:mc_y07': {
    partId: 'manifold_solenoids',
    solenoidYvCode: 'YV14',
    boxId: 'JB-05',
    drawerTab: 'SENSORS',
    cameraPreset: 'HYDRAULIC',
    labelAr: 'بوبينة خروج الطاردة YV14 (Y07)',
    labelFr: 'Bobine Sortie Éjection YV14 (Y07)',
  },
  'mc600am:mc_y10': {
    partId: 'manifold_solenoids',
    solenoidYvCode: 'YV15',
    boxId: 'JB-05',
    drawerTab: 'SENSORS',
    cameraPreset: 'HYDRAULIC',
    labelAr: 'بوبينة رجوع الطاردة YV15 (Y10)',
    labelFr: 'Bobine Rentrée Éjection YV15 (Y10)',
  },
  'mc600am:mc_y14': {
    partId: 'manifold_solenoids',
    solenoidYvCode: 'YV18',
    boxId: 'JB-05',
    drawerTab: 'SENSORS',
    cameraPreset: 'HYDRAULIC',
    labelAr: 'بوبينة فك قفل 140T YV18 (Y14)',
    labelFr: 'Bobine Déverrouillage YV18 (Y14)',
  },
  'mc600am:mc_y16': {
    partId: 'manifold_solenoids',
    solenoidYvCode: 'YP1',
    boxId: 'JB-05',
    drawerTab: 'SENSORS',
    cameraPreset: 'HYDRAULIC',
    labelAr: 'صمام حماية القالب YP1 (Y16)',
    labelFr: 'Valve Protection Moule YP1 (Y16)',
  },
  'mc600am:mc_y17': {
    partId: 'manifold_solenoids',
    solenoidYvCode: 'YV4',
    boxId: 'JB-05',
    drawerTab: 'SENSORS',
    cameraPreset: 'HYDRAULIC',
    labelAr: 'بوبينة القفل العالي 140T YV4 (Y17)',
    labelFr: 'Bobine Verrouillage 140T YV4 (Y17)',
  },
  'mc600am:mc_oil': {
    partId: 'lubrication_unit',
    solenoidYvCode: 'YV-LUBE',
    powerCircuitId: 'PWR-LUBE',
    boxId: 'JB-05',
    drawerTab: 'SENSORS',
    cameraPreset: 'JB_HYDRAULIC',
    labelAr: 'مضخة التشحيم المركزي 3L (OIL / R3)',
    labelFr: 'Pompe de Graissage 3L (OIL / R3)',
  },
  'mc600am:mc_motor_m': {
    partId: 'hydraulic_power_pack',
    powerCircuitId: 'PWR-M1',
    boxId: 'JB-06',
    drawerTab: 'SENSORS',
    cameraPreset: 'JB_POWER',
    labelAr: 'المحرك الهيدروليكي الرئيسي 18.5 kW (M)',
    labelFr: 'Moteur Principal 18.5 kW (M)',
  },
  'ek112t:ek_r3': {
    partId: 'lubrication_unit',
    powerCircuitId: 'PWR-LUBE',
    solenoidYvCode: 'YV-LUBE',
    boxId: 'JB-06',
    drawerTab: 'SENSORS',
    cameraPreset: 'JB_HYDRAULIC',
    labelAr: 'مضخة التشحيم 220V AC (R3 → JB-06)',
    labelFr: 'Pompe de Graissage 220V AC (R3)',
  },
  'ek112t:ek_r1': {
    partId: 'bakelite_mold',
    powerCircuitId: 'PWR-KM1',
    boxId: 'JB-06',
    drawerTab: 'SENSORS',
    cameraPreset: 'JB_POWER',
    labelAr: 'تسخين نصف القالب الثابت (KM1 ★)',
    labelFr: 'Chauffage Moule Fixe (KM1 ★)',
  },
  'ek112t:ek_r2': {
    partId: 'bakelite_mold',
    powerCircuitId: 'PWR-KM2',
    boxId: 'JB-06',
    drawerTab: 'SENSORS',
    cameraPreset: 'JB_POWER',
    labelAr: 'تسخين نصف القالب المتحرك (KM2 ★)',
    labelFr: 'Chauffage Moule Mobile (KM2 ★)',
  },
  'heater_contactors:km1_t1': {
    partId: 'bakelite_mold',
    powerCircuitId: 'PWR-KM1',
    boxId: 'JB-06',
    drawerTab: 'SENSORS',
    cameraPreset: 'JB_POWER',
    labelAr: 'مقاومات القالب الثابت 380V (KM1 → JB-06)',
    labelFr: 'Résistances Moule Fixe 380V (KM1)',
  },
  'heater_contactors:km2_t1': {
    partId: 'bakelite_mold',
    powerCircuitId: 'PWR-KM2',
    boxId: 'JB-06',
    drawerTab: 'SENSORS',
    cameraPreset: 'JB_POWER',
    labelAr: 'مقاومات القالب المتحرك 380V (KM2 → JB-06)',
    labelFr: 'Résistances Moule Mobile 380V (KM2)',
  },
  'power_valves:pv_uvw': {
    partId: 'hydraulic_power_pack',
    powerCircuitId: 'PWR-M1',
    boxId: 'JB-06',
    drawerTab: 'SENSORS',
    cameraPreset: 'JB_POWER',
    labelAr: 'المحرك الرئيسي 18.5 kW (U/V/W → JB-06)',
    labelFr: 'Moteur Principal 18.5 kW (U/V/W)',
  },
  'power_valves:pv_prs': {
    partId: 'hydraulic_manifold',
    sensorXvCode: 'XV-24',
    boxId: 'JB-03',
    drawerTab: 'SENSORS',
    cameraPreset: 'HYDRAULIC',
    labelAr: 'حساس الضغط الهيدروليكي PRS (XV-24)',
    labelFr: 'Capteur Pression Hydraulique PRS (XV-24)',
  },
};

const CABINET_WIRE_TO_MACHINE: Record<string, MachineTargetRef> = {
  w_x00: CABINET_PIN_TO_MACHINE['mc600am:mc_x00'],
  w_x01: CABINET_PIN_TO_MACHINE['mc600am:mc_x01'],
  w_x02: CABINET_PIN_TO_MACHINE['mc600am:mc_x02'],
  w_x03: CABINET_PIN_TO_MACHINE['mc600am:mc_x03'],
  w_x05: CABINET_PIN_TO_MACHINE['mc600am:mc_x05'],
  w_x06: CABINET_PIN_TO_MACHINE['mc600am:mc_x06'],
  w_x10: CABINET_PIN_TO_MACHINE['mc600am:mc_x10'],
  w_x11: CABINET_PIN_TO_MACHINE['mc600am:mc_x11'],
  w_x14: CABINET_PIN_TO_MACHINE['mc600am:mc_x14'],
  w_x15: CABINET_PIN_TO_MACHINE['mc600am:mc_x15'],
  w_x16: CABINET_PIN_TO_MACHINE['mc600am:mc_x16'],
  w_x27: CABINET_PIN_TO_MACHINE['mc600am:mc_x27'],
  w_ad1: CABINET_PIN_TO_MACHINE['mc600am:mc_ad1'],
  w_ad2: CABINET_PIN_TO_MACHINE['mc600am:mc_ad2'],
  w_k0: CABINET_PIN_TO_MACHINE['mc600am:mc_k0_pos'],
  w_k0_neg: CABINET_PIN_TO_MACHINE['mc600am:mc_k0_pos'],
  w_y00: CABINET_PIN_TO_MACHINE['mc600am:mc_y00'],
  w_y01: CABINET_PIN_TO_MACHINE['mc600am:mc_y01'],
  w_y02: CABINET_PIN_TO_MACHINE['mc600am:mc_y02'],
  w_y03: CABINET_PIN_TO_MACHINE['mc600am:mc_y03'],
  w_y04: CABINET_PIN_TO_MACHINE['mc600am:mc_y04'],
  w_y05: CABINET_PIN_TO_MACHINE['mc600am:mc_y05'],
  w_y06: CABINET_PIN_TO_MACHINE['mc600am:mc_y06'],
  w_y07: CABINET_PIN_TO_MACHINE['mc600am:mc_y07'],
  w_y10: CABINET_PIN_TO_MACHINE['mc600am:mc_y10'],
  w_y14: CABINET_PIN_TO_MACHINE['mc600am:mc_y14'],
  w_y16: CABINET_PIN_TO_MACHINE['mc600am:mc_y16'],
  w_y17: CABINET_PIN_TO_MACHINE['mc600am:mc_y17'],
  w_lube_pump_220v: CABINET_PIN_TO_MACHINE['ek112t:ek_r3'],
  w_oil_to_ek: CABINET_PIN_TO_MACHINE['mc600am:mc_oil'],
  w_prs_in: CABINET_PIN_TO_MACHINE['power_valves:pv_prs'],
  w_km1_m1_t1: CABINET_PIN_TO_MACHINE['heater_contactors:km1_t1'],
  w_km1_m1_t2: CABINET_PIN_TO_MACHINE['heater_contactors:km1_t1'],
  w_km1_m1_t3: CABINET_PIN_TO_MACHINE['heater_contactors:km1_t1'],
  w_km2_m2_t1: CABINET_PIN_TO_MACHINE['heater_contactors:km2_t1'],
  w_km2_m2_t2: CABINET_PIN_TO_MACHINE['heater_contactors:km2_t1'],
  w_km2_m2_t3: CABINET_PIN_TO_MACHINE['heater_contactors:km2_t1'],
};

const CABINET_COMPONENT_TO_MACHINE: Record<string, MachineTargetRef> = {
  heater_contactors: CABINET_PIN_TO_MACHINE['heater_contactors:km1_t1'],
  mold_star_heaters: CABINET_PIN_TO_MACHINE['heater_contactors:km1_t1'],
  power_valves: CABINET_PIN_TO_MACHINE['power_valves:pv_uvw'],
  billion_machine: {
    partId: 'field_sensors',
    boxId: 'JB-01',
    drawerTab: 'SENSORS',
    cameraPreset: 'ISOMETRIC',
    labelAr: 'جميع الحساسات وصناديق التجميع (JB-01..JB-06)',
    labelFr: 'Faisceau Capteurs & Boîtes JB-01..JB-06',
  },
};

export function findMachineTargetForCabinetPin(
  componentId: string,
  pinId?: string,
): MachineTargetRef | null {
  if (pinId) {
    const exact = CABINET_PIN_TO_MACHINE[`${componentId}:${pinId}`];
    if (exact) return exact;

    if (componentId === 'billion_machine') {
      const bmMap: Record<string, string> = {
        bm_ls1: 'mc600am:mc_x00',
        bm_ls3: 'mc600am:mc_x01',
        bm_x02_cover: 'mc600am:mc_x02',
        bm_x03_close: 'mc600am:mc_x03',
        bm_b5_rpm: 'mc600am:mc_x05',
        bm_x06_noz: 'mc600am:mc_x06',
        bm_x10_lube_low: 'mc600am:mc_x10',
        bm_x11_lube_prs: 'mc600am:mc_x11',
        bm_x14_eject_ret: 'mc600am:mc_x14',
        bm_ls24: 'mc600am:mc_x15',
        bm_ls4_rear2: 'mc600am:mc_x16',
        bm_ad1: 'mc600am:mc_ad1',
        bm_ad2: 'mc600am:mc_ad2',
        bm_k0_pos: 'mc600am:mc_k0_pos',
        bm_k0_neg: 'mc600am:mc_k0_pos',
        bm_yv00: 'mc600am:mc_y00',
        bm_yv01: 'mc600am:mc_y01',
        bm_yv02: 'mc600am:mc_y02',
        bm_yv03: 'mc600am:mc_y03',
        bm_yv04: 'mc600am:mc_y04',
        bm_yv05: 'mc600am:mc_y05',
        bm_yv06: 'mc600am:mc_y06',
        bm_yv07: 'mc600am:mc_y07',
        bm_yv10: 'mc600am:mc_y10',
        bm_yv16: 'mc600am:mc_y16',
        bm_yv17: 'mc600am:mc_y17',
        bm_yv18: 'mc600am:mc_y14',
        bm_lube_pump: 'ek112t:ek_r3',
        bm_prs: 'power_valves:pv_prs',
      };
      const mapped = bmMap[pinId];
      if (mapped && CABINET_PIN_TO_MACHINE[mapped]) {
        return CABINET_PIN_TO_MACHINE[mapped];
      }
    }

    if (componentId === 'mold_star_heaters') {
      return pinId.startsWith('m2_')
        ? CABINET_PIN_TO_MACHINE['heater_contactors:km2_t1']
        : CABINET_PIN_TO_MACHINE['heater_contactors:km1_t1'];
    }
  }
  return CABINET_COMPONENT_TO_MACHINE[componentId] ?? null;
}

export function findMachineTargetForWire(wireId?: string | null): MachineTargetRef | null {
  if (!wireId) return null;
  return CABINET_WIRE_TO_MACHINE[wireId] ?? null;
}

export function getMachinePartSummaryForPin(
  componentId: string,
  pinId?: string,
  locale: 'ar' | 'fr' = 'ar',
): string | null {
  const target = findMachineTargetForCabinetPin(componentId, pinId);
  if (!target) return null;
  return locale === 'fr' ? target.labelFr : target.labelAr;
}
