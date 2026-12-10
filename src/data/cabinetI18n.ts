import type {
  CabinetComponent,
  CabinetPin,
  CabinetWire,
  FaultScenario,
  ReferenceAsset,
  SignalCategory,
} from './cabinetSchema';
import type { CycleStepId } from '../state/cycleMachine';
import type { AppLocale } from '../utils/workspaceLocales';

export const CATEGORY_LABELS_BI: Record<
  AppLocale,
  Record<SignalCategory, string>
> = {
  ar: {
    POWER: 'التغذية 24V DC',
    INPUT_X: 'مدخل رقمي X',
    OUTPUT_Y: 'مخرج صمام Y',
    ANALOG_TEMP: 'إشارة تماثلية / حرارة',
    PROP_POWER: 'تناسبي / قدرة 380V-220V',
  },
  fr: {
    POWER: 'Alimentation 24V DC',
    INPUT_X: 'Entrée Numérique X',
    OUTPUT_Y: 'Sortie Électrovanne Y',
    ANALOG_TEMP: 'Signal Analogique / Thermocouple',
    PROP_POWER: 'Proportionnel / Puissance 380V-220V',
  },
};

export const PIN_DIRECTION_LABELS_BI: Record<
  AppLocale,
  Record<CabinetPin['direction'], string>
> = {
  ar: {
    SUPPLY: 'تغذية',
    INPUT: 'مدخل',
    OUTPUT: 'مخرج',
    COIL_IN: 'ملف / دخل',
    ANALOG: 'تماثلي',
    DAC_OUT: 'مخرج تناسبي',
    COMM: 'اتصال',
    AC_DRIVE: 'تيار متناوب',
  },
  fr: {
    SUPPLY: 'Alimentation',
    INPUT: 'Entrée',
    OUTPUT: 'Sortie',
    COIL_IN: 'Bobine / Entrée',
    ANALOG: 'Analogique',
    DAC_OUT: 'Sortie Prop.',
    COMM: 'Communication',
    AC_DRIVE: 'Courant AC',
  },
};

export const CYCLE_PHASE_FR: Record<
  CycleStepId,
  {
    titleFr: string;
    subtitleFr: string;
    hydraulicContextFr: string;
    bakeliteProcessNoteFr: string;
  }
> = {
  0: {
    titleFr: 'Mode Veille & Diagnostic',
    subtitleFr:
      'Armoire prête pour l’inspection, le traçage de signaux et la simulation de pannes',
    hydraulicContextFr: 'Moteur 18,5 kW (VFD-VJ) arrêté — Pression 0 Bar',
    bakeliteProcessNoteFr:
      'Cliquez sur un composant (MC600AM, LRS-350-24, EK112T, KM1/KM2, VFD-VJ) ou un fil, lancez le cycle Bakélite ou simulez une panne terrain.',
  },
  1: {
    titleFr:
      '1. Alimentation LRS-350-24, Servo & Chauffe Moules KM1/KM2 (Étoile ★ 380V)',
    subtitleFr:
      'DPX³ 160 → Répartiteur → KM1 (Moule Fixe ★) & KM2 (Moule Mobile ★) + CAN + K0±',
    hydraulicContextFr:
      'Alim +24V/14,6A + Appel KM1 & KM2 (2×3 résistances Étoile 380V) & supervision VFD-VJ',
    bakeliteProcessNoteFr:
      'LRS-350-24 alimente MC600AM et EK112T en 24V DC ; R1/R2 pilotent KM1 (moule fixe) et KM2 (moule mobile, 3 résistances en Étoile ★ 380V pour polymériser la Bakélite), tandis que le fourreau est chauffé par la chaudière d’huile autonome.',
  },
  2: {
    titleFr:
      '2. Contrôle Portes Sécurité & Fermeture Moule (Y00 → YV3 · Protection Y16)',
    subtitleFr:
      'Portes LS1–LS4 (X00/X01/X15) + Règle AD1 + Y00 → EK112T → YV3 (Fermeture) + Y16',
    hydraulicContextFr:
      'Fermeture rapide via YV3 (Fermeture moule) puis protection basse pression (20 Bar · Y16)',
    bakeliteProcessNoteFr:
      'Les fins de course LS1–LS4 arrivent directement sur X00/X01/X15 ; si concordants, MC600AM active Y00 via EK112T pour exciter YV3 (Fermeture moule) puis Y16 (YP1 protection moule).',
  },
  3: {
    titleFr:
      '3. Verrouillage Haute Pression Y17→YV4 & Avance Groupe Injection Y01→YV8',
    subtitleFr:
      'Y17 → YV4 (Verrouillage 140T) + Y01 → YV8 (Avance groupe injecteur) + ±P1/±F1',
    hydraulicContextFr:
      'Montée en pression P1 jusqu’à 160 Bar pour extension genouillère YV4 & avance buse YV8',
    bakeliteProcessNoteFr:
      'Après le seuil de règle AD1 (2,0 mm), Y17 active le verrouillage haute pression YV4 (140T) et Y01→YV8 avance le groupe injecteur contre le moule chaud (175°C) sous boucle ±P1/±F1.',
  },
  4: {
    titleFr:
      '4. Injection Bakélite (Y02 → YV5) dans le Moule Chaud (KM1/KM2 ★)',
    subtitleFr:
      'Commande Injection Y02 → EK112T → YV5 + Règle Vis AD2 + ±P1/±F1 + K0±',
    hydraulicContextFr:
      'Injection de la pâte Bakélite via YV5 (+ YV5-1 grande vitesse) suivie par règle AD2',
    bakeliteProcessNoteFr:
      'La pâte Bakélite est injectée via YV5 dans le moule chauffé par les deux jeux Étoile ★ 380V (KM1 & KM2) où elle polymérise (réticulation), avec dégazage possible via Y14→YV18 puis YV10.',
  },
  5: {
    titleFr:
      '5. Dosage / Rotation Vis (Y03 → YV11), Contre-Pression ±P2 & Capteur B5',
    subtitleFr:
      'Y03 → EK112T → YV11 (Rotation vis) + Contre-pression ±P2 + Impulsions B5 (X05)',
    hydraulicContextFr:
      'Rotation vis via YV11 sous contre-pression ±P2 dans le fourreau régulé à l’huile chaude',
    bakeliteProcessNoteFr:
      'Y03 commande YV11 (Rotation vis) pour plastifier la dose suivante dans le fourreau chauffé par la chaudière d’huile, pendant que X05 contrôle les impulsions du capteur inductif B5.',
  },
  6: {
    titleFr:
      '6. Déverrouillage Y14→YV18 & Ouverture Moule Y06→YV10 après Cuisson',
    subtitleFr:
      'Y14 → YV18 (Déverrouillage) puis Y06-Y14 → YV10 (Ouverture moule) sous AD1',
    hydraulicContextFr:
      'Recul du vérin plongeur via YV18 puis ouverture genouillère V via YV10',
    bakeliteProcessNoteFr:
      'En fin de cuisson (Curing), Y14 excite YV18 (Déverrouillage) suivi de YV10 (Y06-Y14 Ouverture moule) pour ouvrir le moule et éjecter la pièce Bakélite (YV14/YV15).',
  },
};

export const CABINET_DOMAIN_SPEC_FR = {
  materialProcess: 'Bakélite / Thermodurcissables (Thermosets)',
  supplyVoltage:
    '380V AC — 3Ph — 50Hz (LRS-350-24 : 220V AC Ctrl 6A → 24V DC / 14,6A)',
  earthingRequirement:
    'Terre PE Jaune/Vert (<4Ω) pour châssis LRS-350-24 (W-87), DELTA VFD-VJ (W-88), blindage CAN unilatéral (W-89) + câbles blindés AD1/AD2/K0±/PRS',
  bakeliteNotesFr: [
    'Différence clé Bakélite (Thermodur) vs Thermoplastique : le moule Bakélite reste chaud (165–185°C) pour réticuler la matière ; KM1 (moule fixe) et KM2 (moule mobile) alimentent chacun 3 résistances en Étoile ★ 380V.',
    'Le fourreau, la vis et la buse sont chauffés par une chaudière d’huile thermique autonome hors armoire électrique.',
    'Correspondance des 12 sorties Porcheson MC600AM ↔ BILLION : Y00→YV3, Y16→YP1, Y17→YV4, Y01→YV8, Y05→YV9, Y02→YV5/YV5-1, Y03→YV11, Y04→YV27, Y14→YV18, Y06→YV10, Y07→YV14, Y10→YV15.',
    'Attendre 10 minutes complètes après coupure du DELTA VFD-VJ avant de toucher U/V/W ou B1/B2 (décharge condensateurs DC Bus).',
  ],
} as const;

export const FAULT_SCENARIO_FR: Record<
  FaultScenario['id'],
  {
    titleFr: string;
    symptomsFr: string;
    diagnosticCheckFr: string;
    checklistFr: string[];
    fallbackAdviceFr?: string;
  }
> = {
  fault_psu_overload: {
    titleFr: 'Déclenchement Surcharge / Court-Circuit LRS-350-24 (24V DC)',
    symptomsFr:
      'Extinction du voyant vert DC OK (passage en mode protection Hiccup) et chute du +24V à 0V, stoppant immédiatement MC600AM, EK112T et toutes les électrovannes YV.',
    diagnosticCheckFr:
      'Tension entre +V et -V instable (0–3V Hiccup) ou 0V DC malgré la présence de 220V AC sur AC L / AC N.',
    checklistFr: [
      'Débrancher progressivement les fils jaunes +V (1/2/3) pour isoler le circuit en court-circuit (souvent une bobine YV ou un câble capteur).',
      'Mesurer la tension à vide sur MEAN WELL LRS-350-24 et vérifier le voyant DC OK vert (24,0V DC via +V ADJ).',
      'Contrôler la mise à la terre PE Jaune/Vert (W-87) et le ventilateur supérieur contre la surchauffe (OTP).',
    ],
  },
  fault_safe_door: {
    titleFr:
      'Discordance Fins de Course Portes Sécurité (LS1–LS4 → X00/X01/X15/X16)',
    symptomsFr:
      'Arrêt immédiat de toutes les sorties après 2s si LS1/LS3 (X00/X01) divergent ou si la porte arrière LS2/LS4 (X15/X16) ou le capot buse X02 s’ouvrent.',
    diagnosticCheckFr:
      'Un contact lit +24V (ouvert) alors que son binôme lit 0V (fermé) par rapport au commun XCOM du MC600AM.',
    checklistFr: [
      'Ouvrir la page Input Check 1 et vérifier l’allumage simultané des LED X00/X01 (avant), X15/X16 (arrière) et X02 portes fermées.',
      'Contrôler mécaniquement les fins de course LS1/LS3 et LS2/LS4 et leur synchronisation double canal.',
      'Vérifier la continuité du fil gris -V 2 (W-04) alimentant les rails XCOM à gauche du MC600AM.',
    ],
    fallbackAdviceFr:
      'Secours (p.77) : si l’entrée X00 de la carte est HS, elle peut être réaffectée sur X25 via Standby Function.',
  },
  fault_rpm_x05: {
    titleFr: 'Perte d’Impulsions Capteur Vitesse Vis B5 pendant Dosage (X05)',
    symptomsFr:
      'Activation du dosage Y03 et de l’électrovanne YV11 (Rotation vis) sans lecture de vitesse R/M à l’écran, suivie de l’alarme Feeding Timeout.',
    diagnosticCheckFr:
      'Tension figée sur X05 (+24V ou 0V fixe) au lieu d’impulsions régulières durant la rotation de vis.',
    checklistFr: [
      'Contrôler l’entrefer du capteur inductif B5 devant la roue dentée (1,5–2,5 mm) et son voyant LED.',
      'Vérifier l’absence de polymérisation Bakélite dans le fourreau (température huile Chaudière & contre-pression ±P2).',
      'Vérifier le paramètre Feed Single Ring Teeth Number dans Special Function 1 (p.70).',
    ],
  },
  fault_motor_ol: {
    titleFr: 'Déclenchement Défaut Servo-Variateur DELTA VFD-VJ (RA/RC → X27)',
    symptomsFr:
      'Arrêt immédiat de la pompe servo 18,5 kW, code ERR sur l’afficheur VFD-VJ et alarme Motor Malfunction sur MC600AM.',
    diagnosticCheckFr:
      'Activation de l’entrée X27 (LED gauche MC600AM) suite à l’ouverture du relais de défaut RA/RC dans le VFD-VJ.',
    checklistFr: [
      'Lire le code défaut sur l’afficheur 7 segments du DELTA VFD-VJ, vérifier les 3 phases 380V (R/S/T), la résistance de freinage B1/B2 et la terre PE (W-88).',
      'Contrôler la chaîne d’autorisation isolée via EK112T (M → X06 → T06/R0 → VFD-VJ), ±P1 et le capteur PRS IN blindé (W-46).',
      'Vérifier le bus différentiel CANopen (CAH→T+ et CAL→T-) et les LED L/A IN / L/A OUT avant réarmement.',
    ],
  },
  fault_lp_protect: {
    titleFr:
      'Dépassement Temps Protection Basse Pression Moule (Y00/YV3 → Y16/YP1 → Y17/YV4)',
    symptomsFr:
      'Blocage du moule juste avant le verrouillage haute pression Y17 (YV4) avec déclenchement de l’alarme Protection Moule.',
    diagnosticCheckFr:
      'La lecture de la règle moule AD1 reste figée avant le point de commutation (2,0 mm) sans sortie Y17/YV4.',
    checklistFr: [
      'Vérifier l’absence totale de résidus Bakélite durcis dans l’empreinte du moule (Sundries in mold).',
      'Contrôler la stabilité du signal règle moule blindée AD1 (W-24) et ses références REF+ / ADG.',
      'Vérifier la pression de protection via Y16/YP1 (W-30 · 20 Bar) et le fin de course fermeture X03 (W-66).',
    ],
    fallbackAdviceFr:
      'Secours (p.77) : si la sortie Y06 (Ouverture YV10) est défectueuse, elle peut être basculée sur Y26.',
  },
  fault_tc_open: {
    titleFr: 'Rupture Thermocouple K0± ou Arrêt Contacteurs Moule KM1/KM2 (★ Étoile)',
    symptomsFr:
      'Affichage aberrant (**** ou 999,9°C), retombée des contacteurs KM1/KM2 (résistances Étoile ★) et blocage automatique de l’injection Y02/YV5.',
    diagnosticCheckFr:
      'Résistance infinie (Open) sur K0+/K0-, absence de 220V AC sur A1/A2 ou coupure du neutre Répartiteur W-14/W-15.',
    checklistFr: [
      'Vérifier la polarité du thermocouple blindé (+/- W-27/W-28) en bas du MC600AM et la mise à la terre du blindage (<4Ω).',
      'Contrôler les sorties T0/T3 du MC600AM vers EK112T (X00/X03), la présence 220V sur R1/R2 et le neutre W-14/W-15.',
      'Tester la continuité des 3 résistances câblées en Étoile ★ sur chaque demi-moule et leur point neutre commun.',
    ],
  },
  fault_broken_miswired_wire: {
    titleFr:
      'Fil Coupé (X14 Éjecteur) ou Polarité Inversée (CAN T+/T- · TC K0±)',
    symptomsFr:
      'Blocage fermeture moule par fil X14 coupé (circuit ouvert), perte de communication Servo L/A IN (CAN T+/T- inversés) ou dérive thermique négative sur K0+/K0-.',
    diagnosticCheckFr:
      'Continuité ∞ Ω sur le fil W-85 (X14), polarité inversée sur bus CAN différentiel (T+/T-) ou tension négative sur K0+/K0-.',
    checklistFr: [
      'Sonner la continuité du fil recul éjecteur W-85 depuis le capteur X14 machine jusqu’à la borne X14 du MC600AM.',
      'Vérifier la concordance CAH → T+ (W-17) et CAL → T- (W-18) sans croisement, ainsi que le blindage CGND (W-89) mis à la terre d’un seul côté.',
      'Contrôler la polarité K0+ (rouge) / K0- (bleu) : la tension mV doit croître à l’échauffement.',
    ],
  },
};

export const CABINET_COMPONENT_FR: Record<
  CabinetComponent['id'],
  {
    nameFr: string;
    zoneFr: string;
    notesFr: string;
    safetyWarningFr: string;
    roleInBakeliteFr: string;
  }
> = {
  lrs350_24: {
    nameFr: 'Alimentation MEAN WELL LRS-350-24 (24V DC / 14,6A)',
    zoneFr: 'Zone Courant Faible — Alimentation Continue (24V / 14,6A)',
    notesFr:
      'Alimentation à découpage réelle de l’armoire BILLION H 485/140 : boîtier perforé avec ventilateur supérieur et bornier 9 vis (3× +V jaunes, 3× -V gris, PE ⏚, N, L) alimenté en 220V AC depuis le barreau de contrôle du Répartiteur.',
    safetyWarningFr:
      'Vérifier le sélecteur 230V AC et la terre PE ⏚ (W-87) avant mise sous tension ; en cas de court-circuit l’alimentation passe en protection Hiccup.',
    roleInBakeliteFr:
      'Fournit un 24V DC / 14,6A régulé au MC600AM, au module EK112T, aux bobines hydrauliques YV et aux fins de course LS1–LS4.',
  },
  mc600am: {
    nameFr: 'Automate Principal PORCHESON MC600AM (120 Bornes)',
    zoneFr: 'Zone Courant Faible — Unité Centrale Automate',
    notesFr:
      'Reproduction exacte à 120 vis de la façade PORCHESON MC600AM : reliée aux 12 électrovannes BILLION (YV3–YV27, YP1) et à l’ensemble des entrées sécurité, graissage et fin de course (X00–X03, X05, X06, X10, X11, X14–X16, X27).',
    safetyWarningFr:
      'Manuel p.7 : séparer strictement les câbles de commande des lignes 380V AC, serrer les communs XCOM/YCOM et raccorder les blindages CAN/AD/TC d’un seul côté (<4Ω).',
    roleInBakeliteFr:
      'Orchestre tout le cycle Bakélite : sécurités X00/X01/X15/X16/X02/X14, fermeture YV3/YP1/YV4, injection YV5, décompression YV27, dosage YV11/±P2/B5, déverrouillage YV18, ouverture YV10 et éjection YV14/YV15.',
  },
  ek112t: {
    nameFr: 'Module d’Isolement & Relais EK112T (28 Bornes)',
    zoneFr: 'Zone Isolement Galvanique & Relais (Interface HT)',
    notesFr:
      'Repérage fidèle au module réel : entrées opto-isolées inférieures X00–X10 recevant T0–T5, M, OIL, Δ, Y, NC du MC600AM ; sorties NPN 24V T00–T06 et sorties relais 220V AC R0–R3 alimentées directement depuis le Répartiteur L1/N.',
    safetyWarningFr:
      'HAUTE TENSION 220V AC sur L, N et R0–R3, isolée galvaniquement du 24V DC (+24V, 24VG, +TCOM, +YCOM). Couper le disjoncteur général avant toute intervention.',
    roleInBakeliteFr:
      'Interface d’isolement centrale entre MC600AM et charges de puissance : isole T0–T5 vers KM1/KM2, la marche moteur M vers VFD-VJ (X06→T06/R0) et la pompe de graissage OIL vers 220V AC (X07→R3).',
  },
  heater_contactors: {
    nameFr: 'Contacteurs Chauffage Moules KM1 & KM2 (Dual CJX2-3210 · 380V ★)',
    zoneFr: 'Zone Puissance Chauffe Moules — 380V 3Ph Étoile ★ + Bobines 220V 50Hz',
    notesFr:
      'Chaque contacteur CJX2-3210 alimente un jeu de 3 résistances câblées en Étoile ★ 380V pour chaque demi-moule Bakélite (KM1 fixe, KM2 mobile). Neutre bobine A2 issu du Répartiteur N (W-14) avec pontage W-15 et filtre RC.',
    safetyWarningFr:
      'Danger électrocution 380V AC & brûlure thermique : consigner DPX³ 160 et vérifier l’absence de tension sur 1/L1–5/L3 et 2/T1–6/T3 avant intervention.',
    roleInBakeliteFr:
      'Commute l’alimentation 380V triphasée des deux demi-moules Bakélite (KM1 Fixe ★ · KM2 Mobile ★) pour maintenir 165–185°C.',
  },
  power_valves: {
    nameFr: 'Variateur Servo Hybride DELTA VFD-VJ (18,5 kW · 380V)',
    zoneFr: 'Zone Courant Fort 380V (Isolement EMC)',
    notesFr:
      'Variateur servo hybride DELTA VFD-VJ réel avec paires différentielles CAN séparées (T+ / T-), mise à la terre châssis PE (W-88) et boucle de pression hydraulique blindée PRS IN (W-46).',
    safetyWarningFr:
      'AVERTISSEMENT DELTA : risque de choc électrique mortel ! Attendre 10 minutes complètes après coupure pour décharger le bus DC avant toute maintenance ; ne jamais raccorder le réseau AC sur U/T1, V/T2, W/T3.',
    roleInBakeliteFr:
      'Régule précisément la pression d’injection et la contre-pression tout en réduisant jusqu’à 60 % la consommation énergétique durant la cuisson sans surchauffer l’huile HM 46.',
  },
  dpx3_160: {
    nameFr: 'Disjoncteur Général Tétrapolaire Legrand DPX³ 160 (4P 63A · 36kA)',
    zoneFr: 'Zone Courant Fort 380V — Coupure & Protection Principale',
    notesFr:
      'Disjoncteur magnéto-thermique tétrapolaire Legrand DPX³ 160 calibré In = 63A (moteur 18,5 kW ≈ 37A + chauffe KM1/KM2 ≈ 15–20A + commande ≈ 2A = 54–59A).',
    safetyWarningFr:
      'Danger mortel 400V 3Ph+N : les bornes amont du DPX³ 160 restent sous tension réseau en permanence ; appliquer la procédure LOTO avant ouverture.',
    roleInBakeliteFr:
      'Assure la protection magnéto-thermique générale (In = 63A / Icu = 36kA) de toute la presse BILLION H 485/140.',
  },
  repartiteur_4p: {
    nameFr: 'Répartiteur Cuivre Étagé 4P 250A/400A (L1 · L2 · L3 · N)',
    zoneFr: 'Zone Courant Fort 380V — Distribution Phases, Neutre & Commande 220V',
    notesFr:
      'Répartiteur à 4 barreaux cuivre étagés distribuant le 380V vers DELTA VFD-VJ et KM1/KM2, avec dérivation dédiée 220V commande (L1→CTRL 6A) et neutres séparés N→CTRL et N→KM.',
    safetyWarningFr:
      'Barreaux cuivre nus sous 400V AC : tout contact est interdit sans coupure DPX³ 160 et Vérification d’Absence de Tension (VAT).',
    roleInBakeliteFr:
      'Distribue proprement L1, L2, L3 et N en séparant la puissance 380V des circuits de contrôle 220V.',
  },
  relays_k_bank: {
    nameFr: 'Banc Relais d’Interface K1–K6 (24V DC · Socles PYF14A)',
    zoneFr: 'Zone Relais d’Interface sur Rail DIN (Prêts au Câblage)',
    notesFr:
      'Six relais industriels 24V DC à 14 broches montés sur socles à vis PYF14A avec diode roue libre intégrée, libres de câblage initial pour extensions ou isolement sur mesure via l’Éditeur Câblage.',
    safetyWarningFr:
      'Séparer la tension bobine (A1+/A2- 24V DC selon polarité diode) des contacts secs COM/NO/NC pouvant commuter 220V AC ou 24V DC.',
    roleInBakeliteFr:
      'Couche d’isolement galvanique modulaire entre sorties EK112T/MC600AM et contacteurs, pompe ou électrovannes.',
  },
  mold_star_heaters: {
    nameFr: 'Résistances Moule Bakélite 380V Étoile ★ (2 × 3 Cartouches)',
    zoneFr: 'Hors Armoire — Demi-Moules Fixe & Mobile (165–185°C)',
    notesFr:
      'Chaque demi-moule intègre 3 résistances chauffantes raccordées en Étoile ★ 380V avec point neutre commun pour polymériser uniformément la Bakélite.',
    safetyWarningFr:
      'Tension 380V AC et température élevée (185°C) : consigner DPX³ 160 et laisser refroidir avant mesure ohmique.',
    roleInBakeliteFr:
      'Fournit une chauffe homogène des deux demi-moules afin d’assurer une réticulation sans défaut.',
  },
  billion_machine: {
    nameFr: 'Faisceau Terrain Complet Machine BILLION H 485/140 (32 Voies + PE ⏚)',
    zoneFr: 'Hors Armoire — Faisceaux Presse & Collecteur de Terre Principal',
    notesFr:
      'Représente l’ensemble des câbles terrain transitant par les presse-étoupes vers la presse BILLION : 11 entrées sécurité/limites/graissage, 4 voies règles blindées, TC K0±, 12 bobines YV, graissage 220V, capteur PRS 0-10V et collecteur PE (<4Ω).',
    safetyWarningFr:
      'Règle sécurité (manuel p.9 & p.15) : LS1–LS4, capot X02, recul éjecteur X14 et graissage X10/X11 sont critiques ; LUBE 220V est alimenté en 220V AC par EK112T R3.',
    roleInBakeliteFr:
      'Assure la traçabilité bout en bout entre chaque capteur ou électrovanne sur la machine et les borniers de l’armoire.',
  },
};

export const REF_ASSET_FR: Record<
  ReferenceAsset['id'],
  { titleFr: string; captionFr: string }
> = {
  ref_lrs350_real: {
    titleFr: 'Photo terrain réelle — Alimentation MEAN WELL LRS-350-24',
    captionFr:
      'Châssis perforé, ventilateur supérieur, doubles étiquettes jaunes et bornier inférieur 9 vis (3× +V jaune, 3× -V gris, PE, N, L).',
  },
  ref_mc600_top_left: {
    titleFr: 'Gros plan connecteur règles supérieur 动模/螺杆/托模/座台 (MC600AM)',
    captionFr:
      'Repérage direct des 14 bornes analogiques (REF+, 动模 AD1, 螺杆 AD2, 托模 AD3, 座台 AD4.. 10VG) et schéma potentiométrique sérigraphié.',
  },
  ref_mc600_front: {
    titleFr: 'Façade complète automate PORCHESON MC600 (Référence usine)',
    captionFr:
      'Répartition complète des 120 vis : X00–X37, Y00–Y32, RULER/PRESSURE/DAC, CAN/RS485/POWER, thermocouples K0–K5 et +24V/T0–T5/NC/OIL/Δ/Y/M.',
  },
  ref_ek112t_front: {
    titleFr: 'Photo réelle complète module d’isolement EK112T (28 bornes)',
    captionFr:
      'Bornier réel EK112T : haut gauche L/R3–R0/N (220V AC), haut droit T06–T00/+TCOM/+24V/24VG, bas X10–X00/+YCOM avec voyant POW.',
  },
  ref_delta_vfd_vj: {
    titleFr: 'Variateur Servo Hybride DELTA VFD-VJ réel (capot fermé)',
    captionFr:
      'Variateur DELTA VFD-VJ dans l’armoire avec double ventilateur supérieur, afficheur 7 segments, tores ferrite et résistance de freinage.',
  },
  ref_delta_vfd_open_pcb: {
    titleFr: 'Carte interne verte DELTA VFD-VJ (capot ouvert — 2945487804)',
    captionFr:
      'Photo terrain interne : bornier vert double (AUI1/AUI2/PS/MI1/ACM/T+/T-), relais RA/RB/RC en bas à droite, DB15 PG/RES, RFI SWITCH et puissance R/S/T · DC/B2 · U/V/W.',
  },
  ref_mc600_brand: {
    titleFr: 'Façade réelle — PORCHESON MC600AM & ports K2–K5',
    captionFr:
      'Photo d’armoire montrant la référence MC600AM et les bornes thermocouples inférieures K2–K5 avec polarité (+/-).',
  },
  ref_mc600_x: {
    titleFr: 'Bornier Entrées Numériques X00–X37 (côté gauche)',
    captionFr:
      'Câblage réel des voyants et bornes X00–X37 avec barres communes XCOM, +24V et voyant RUN.',
  },
  ref_mc600_y: {
    titleFr: 'Bornier Sorties Y00–Y32 & Proportionnelles P1/F1/P2 (côté droit)',
    captionFr:
      'Câblage réel des sorties électrovannes Y00–Y32, communs YCOM et sorties proportionnelles ±P1/±F1/±P2.',
  },
  ref_ek112t: {
    titleFr: 'Vue rapprochée du module EK112T dans l’armoire',
    captionFr:
      'Vue complémentaire du module EK112T montrant la grille hexagonale et les voyants optiques internes.',
  },
  ref_mc600_full: {
    titleFr: 'Schéma des connecteurs série PORCHESON MC600',
    captionFr:
      'Affectation des connecteurs supérieurs (AD1–AD8, CAN, RS485, POWER YE-GY), RS422 HMI et thermocouples.',
  },
  ref_cjx2_contactor: {
    titleFr: 'Contacteur réel CJX2-3210 / LT4-D3210 (KM1 & KM2)',
    captionFr:
      'Bobine 220V 50Hz (étiquette bleue M5), bornes A1/A2, pôles puissance 1/L1–6/T3, contact auxiliaire 13NO/14NO et témoin mécanique bleu.',
  },
  ref_dpx3_160: {
    titleFr: 'Disjoncteur Tétrapolaire Legrand DPX³ 160 (4P 63A 36kA)',
    captionFr:
      'Disjoncteur Legrand DPX³ 160 (Réf. 4 200 83 · In=63A) à 4 pôles (N, L1, L2, L3), capot transparent et molette thermique Ir.',
  },
  ref_repartiteur_4p: {
    titleFr: 'Répartiteur cuivre étagé 4P 250A/400A (L1, L2, L3, N)',
    captionFr:
      'Quatre barreaux cuivre étagés vers l’avant avec vis d’arrivée principale et départs multi-vis sur chaque phase.',
  },
  ref_billion_outputs_table: {
    titleFr: 'Tableau d’atelier d’origine — Porcheson ↔ Référence BILLION (YV3–BP03)',
    captionFr:
      'Correspondance certifiée atelier : Y00→YV3, Y16→YP1, Y17→YV4, Y02→YV5/YV5-1, Y06-Y14→YV10, Y03→YV11, Y01→YV8, Y05→YV9, Y14→YV18, Y07→YV14, Y10→YV15, Y04→YV27.',
  },
  ref_lube_pump_front: {
    titleFr: 'Pompe de graissage centralisé 3L 220V AC (vue frontale — MIRAN)',
    captionFr:
      'Réservoir gradué HIGH/LOW 3L, bouchon jaune à chaînette et crépine, moteur 220V AC à ailettes, manomètre 0–50 kg/cm² et sortie laiton.',
  },
  ref_lube_pump_digital: {
    titleFr: 'Pompe de graissage 3L (afficheur RUN/INT & flotteur niveau)',
    captionFr:
      'Interface numérique bleue RUN/INT, pompe interne immergée et contact flotteur niveau OIL HI / OIL LL.',
  },
  ref_lube_pump_iglan: {
    titleFr: 'Référence complémentaire pompe de graissage 3L (IGLAN / IDRON)',
    captionFr:
      'Détails afficheur LUBE sec / INT min, plaque signalétique et raccord sortie laiton latéral.',
  },
  ref_lube_pump_junction_box: {
    titleFr: 'Photo réelle boîte de connexion pompe de graissage atelier',
    captionFr:
      'Boîtier aluminium interne : domino 5 pôles, relais transparent bobine cuivre, microrupteur noir Crouzet 83106 et presse-étoupe.',
  },
  ref_relay_row_din: {
    titleFr: 'Rangée de relais d’isolement sur rail DIN (référence K1–K6)',
    captionFr:
      'Alignement de 6 relais sur rail DIN avec socles étagés à vis, leviers de test manuel et repérage des fils en goulottes.',
  },
  ref_relay_14pin_socket: {
    titleFr: 'Relais 24V DC transparent (14 Broches) sur socle PYF14A / CZY14A',
    captionFr:
      'Capot bleu transparent montrant bobine et contacts inverseurs avec socle à vis étagé et verrou DIN orange.',
  },
  ref_relay_plc_contactor_diagram: {
    titleFr: 'Schéma raccordement relais 24V DC entre PLC/EK112T et contacteur',
    captionFr:
      'Montre la diode roue libre (Flyback) entre A1 et A2 et l’isolement entre la bobine 24V DC et les contacts COM/NO/NC.',
  },
};

export function localizeCabinetComponent(
  comp: CabinetComponent,
  locale: AppLocale,
) {
  if (locale === 'ar') {
    return {
      title: comp.arabicTitle,
      zone: comp.zone,
      notes: comp.notes,
      safetyWarning: comp.safetyWarning,
      roleInBakelite: comp.roleInBakelite,
    };
  }
  const fr = CABINET_COMPONENT_FR[comp.id];
  return {
    title: fr?.nameFr ?? comp.name,
    zone: fr?.zoneFr ?? comp.zone,
    notes: fr?.notesFr ?? comp.notes,
    safetyWarning: fr?.safetyWarningFr ?? comp.safetyWarning,
    roleInBakelite: fr?.roleInBakeliteFr ?? comp.roleInBakelite,
  };
}

export const WIRE_SCOPE_LABELS_BI: Record<
  AppLocale,
  Record<'INTERNAL_CABINET' | 'MACHINE_FIELD', string>
> = {
  ar: {
    INTERNAL_CABINET: 'داخل الخزانة',
    MACHINE_FIELD: 'ميداني للآلة',
  },
  fr: {
    INTERNAL_CABINET: 'Armoire interne',
    MACHINE_FIELD: 'Terrain machine',
  },
};

export const CONDUCTOR_TYPE_LABELS_BI: Record<
  AppLocale,
  Record<'STANDARD' | 'SHIELDED' | 'TWISTED_PAIR' | 'PE_EARTH', string>
> = {
  ar: {
    STANDARD: 'قياسي',
    SHIELDED: 'محصّن (Shielded)',
    TWISTED_PAIR: 'مجدول (Twisted Pair)',
    PE_EARTH: 'تأريض PE ⏚',
  },
  fr: {
    STANDARD: 'Standard',
    SHIELDED: 'Blindé (Shielded)',
    TWISTED_PAIR: 'Paire torsadée',
    PE_EARTH: 'Terre PE ⏚',
  },
};

export const CIRCUIT_DOMAIN_BI: Record<
  AppLocale,
  Record<'CONTROL_WEAK' | 'POWER_RELAY' | 'STRONG_ELECTRIC', string>
> = {
  ar: {
    CONTROL_WEAK: 'تحكم ضعيف 24V / إشارة',
    POWER_RELAY: 'عزل وريليهات 24V→220V',
    STRONG_ELECTRIC: 'قدرة كهربائية قوية 380V/220V',
  },
  fr: {
    CONTROL_WEAK: 'Contrôle faible 24V / Signal',
    POWER_RELAY: 'Isolement & Relais 24V→220V',
    STRONG_ELECTRIC: 'Puissance forte 380V/220V',
  },
};

export function localizeMachineDomainSpec(
  spec: CabinetComponent['spec'] extends never ? never : import('./cabinet/types').MachineDomainSpec,
  locale: AppLocale,
) {
  if (locale === 'ar') {
    return {
      model: spec.model,
      materialProcess: spec.materialProcess,
      hydraulicMotorPower: spec.hydraulicMotorPower,
      supplyVoltage: spec.supplyVoltage,
      maxSystemPressure: spec.maxSystemPressure,
      hydraulicOil: spec.hydraulicOil,
      controllerUpgrade: spec.controllerUpgrade,
      relayInterface: spec.relayInterface,
      hmiLink: spec.hmiLink,
      earthingRequirement: spec.earthingRequirement,
      proportionalSpecs: spec.proportionalSpecs,
      bakeliteNotes: spec.bakeliteNotes,
    };
  }
  return {
    model: spec.model,
    materialProcess: CABINET_DOMAIN_SPEC_FR.materialProcess,
    hydraulicMotorPower: spec.hydraulicMotorPower,
    supplyVoltage: CABINET_DOMAIN_SPEC_FR.supplyVoltage,
    maxSystemPressure: spec.maxSystemPressure,
    hydraulicOil: spec.hydraulicOil,
    controllerUpgrade: spec.controllerUpgrade,
    relayInterface: spec.relayInterface,
    hmiLink: spec.hmiLink,
    earthingRequirement: CABINET_DOMAIN_SPEC_FR.earthingRequirement,
    proportionalSpecs: spec.proportionalSpecs,
    bakeliteNotes: [...CABINET_DOMAIN_SPEC_FR.bakeliteNotesFr],
  };
}

export function localizeCabinetPin(pin: CabinetPin, locale: AppLocale) {
  if (locale === 'ar') {
    return {
      func: pin.arabicFunction,
      maintenanceNote: pin.maintenanceNote,
      hazardNote: pin.hazardNote,
    };
  }
  return {
    func: pin.label,
    maintenanceNote: `${pin.label} · ${pin.voltage} (${PIN_DIRECTION_LABELS_BI.fr[pin.direction]})`,
    hazardNote: pin.hazardNote
      ? `Attention : vérifier la tension nominale (${pin.voltage}) et appliquer la procédure LOTO avant toute intervention.`
      : undefined,
  };
}

export function localizeCabinetWire(wire: CabinetWire, locale: AppLocale) {
  if (locale === 'ar') {
    return {
      code: wire.code,
      label: wire.label,
      info: wire.info,
      diagnosticCheck: wire.diagnosticCheck,
    };
  }
  return {
    code: wire.code,
    label: wire.label,
    info: `Liaison ${wire.label} · ${wire.from.join(':')} → ${wire.to.join(':')} (${wire.voltage})`,
    diagnosticCheck: `Contrôler continuité et niveau de signal (${wire.voltage}) entre ${wire.from.join(':')} et ${wire.to.join(':')}.`,
  };
}

export function localizeCabinetFault(fault: FaultScenario, locale: AppLocale) {
  if (locale === 'ar') {
    return {
      title: fault.titleAr,
      manualAlarm: fault.manualAlarmEn,
      symptoms: fault.symptomAr,
      diagnosticCheck: fault.meterReadingAr,
      checklist: fault.remedyStepsAr,
      fallbackAdvice: fault.standbyRemapHint,
    };
  }
  const fr = FAULT_SCENARIO_FR[fault.id];
  return {
    title: fr?.titleFr ?? fault.manualAlarmEn,
    manualAlarm: fault.manualAlarmEn,
    symptoms: fr?.symptomsFr ?? fault.manualAlarmEn,
    diagnosticCheck: fr?.diagnosticCheckFr ?? fault.manualAlarmEn,
    checklist: fr?.checklistFr ?? fault.remedyStepsAr,
    fallbackAdvice: fr?.fallbackAdviceFr,
  };
}

export function localizeReferenceAsset(
  asset: ReferenceAsset,
  locale: AppLocale,
) {
  if (locale === 'ar') {
    return {
      title: asset.titleAr,
      caption: asset.captionAr,
    };
  }
  const fr = REF_ASSET_FR[asset.id];
  return {
    title: fr?.titleFr ?? asset.titleAr,
    caption: fr?.captionFr ?? asset.captionAr,
  };
}
