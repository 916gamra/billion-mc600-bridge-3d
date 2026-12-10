import type {
  MachineAssemblyGroupId,
  MachinePartId,
  MachinePartSpec,
} from './machineSchema';
import type {
  JunctionBoxId,
  JunctionBoxSpec,
  MachineFieldSensorSpec,
  MachinePowerCircuitSpec,
  MachineSolenoidCircuitSpec,
} from './machineSensorWiring';
import type { PreventiveLubricantSpec } from './preventiveMaintenanceCatalog';
import type { MachineTopAlert } from '../three/machineAlerts';
import type {
  MachineControlState,
  MachineKinematicSnapshot,
} from '../three/machineKinematics';
import type { AppLocale } from '../utils/workspaceLocales';

export const MACHINE_GROUP_FR: Record<
  MachineAssemblyGroupId,
  { titleFr: string; summaryFr: string }
> = {
  baseGroup: {
    titleFr: '1. Bâti, Plateaux Fixes & Centrale Hydraulique',
    summaryFr:
      'Châssis mécano-soudé fixe supportant le réservoir d’huile HM 46, le groupe moteur-pompe 18,5 kW, la centrale de graissage centralisé, les plateaux fixes, les 4 colonnes et les portes de sécurité rouges.',
  },
  clampingGroup: {
    titleFr: '2. Fermeture Hydro-Mécanique (Vérin Plongeur 140T & Genouillère V)',
    summaryFr:
      'Cinématique hydro-mécanique BILLION : le vérin d’approche rapide déplie la genouillère V jusqu’à FC1, puis le vérin plongeur 140T verrouille l’ensemble jusqu’à BP03 (160 Bar) avec clapet anti-retour piloté.',
  },
  injectionGroup: {
    titleFr: '3. Unité d’Injection, Fourreau Huile Chaude & Vis Bakélite',
    summaryFr:
      'Chariot d’injection coulissant sur glissières : fourreau chauffé par circulation d’huile thermique (Chaudière autonome), trémie conique à gorge refroidie, vis Bakélite et moteur hydraulique radial 5 pistons.',
  },
};

export const MACHINE_PART_FR: Record<
  MachinePartId,
  {
    specFr: string;
    bakeliteRoleFr: string;
    kinematicRoleFr: string;
    phase2ReadyNoteFr: string;
    maintenancePointsFr: string[];
  }
> = {
  base_frame: {
    specFr:
      'Bâti acier mécano-soudé haute rigidité · 8 patins antivibratoires · Glissières trempées',
    bakeliteRoleFr:
      'Absorbe la force de verrouillage 140T et la poussée d’injection Bakélite tout en garantissant l’alignement coaxial fermeture/injection.',
    kinematicRoleFr: 'Structure de référence fixe au niveau Y = 0.',
    phase2ReadyNoteFr:
      'Supporte les glissières de guidage (repères 19 & 26) du plateau mobile et du chariot d’injection.',
    maintenancePointsFr: [
      'Nettoyer et maintenir propres les glissières côté fermeture (19).',
      'Nettoyer et maintenir propres les glissières côté injection (26).',
    ],
  },
  hydraulic_power_pack: {
    specFr:
      'Moteur 18,5 kW + Lanterne & Accouplement · Pompe à palettes · Vanne d’aspiration à contact (SOLDO) · Accumulateur N2 horizontal + Bloc sécurité · Limiteur 160–200 Bar',
    bakeliteRoleFr:
      'La pompe génère le débit hydraulique pendant que l’accumulateur azote (N2 uniquement, O2 interdit !) libère l’énergie instantanée lors de l’injection Bakélite et protège contre les coups de bélier.',
    kinematicRoleFr:
      'Groupe motopompe et lanterne dans le bâti central ; bouteille N2 bleue montée à l’arrière du châssis.',
    phase2ReadyNoteFr:
      'Studio 3D « Pompe & Azote » disponible pour inspecter l’accumulateur N2, la vanne d’aspiration et la purge.',
    maintenancePointsFr: [
      'Faire contrôler réglementairement l’accumulateur de pression N2.',
      'Vérifier périodiquement le bon fonctionnement de la pompe sans cavitation.',
      'Graisser les roulements du moteur 18,5 kW selon la plaque constructeur.',
      'Remplacer la cartouche du filtre pression dès apparition du témoin de colmatage.',
    ],
  },
  hydraulic_oil_tank: {
    specFr:
      'Réservoir intégré ISO HM 46 (Mobil DTE 25) · Voyant SG-127 (40–55°C nominal) · Flotteur magnétique <35% · Échangeur tubulaire eau/huile · Témoin colmatage ΔP',
    bakeliteRoleFr:
      'Maintient la viscosité de l’huile entre 40 et 55°C ; au-delà de 60°C les fuites internes chutent la pression de verrouillage, tandis que le flotteur protège contre la cavitation.',
    kinematicRoleFr:
      'Cuve fixe intégrée à droite du bâti avec échangeur cuivre eau/huile et niveau SG-127.',
    phase2ReadyNoteFr:
      'Relié aux sécurités thermiques, contact flotteur bas niveau et indicateur de colmatage retour.',
    maintenancePointsFr: [
      'Contrôler le niveau d’huile hydraulique toutes les 8h (MOBIL DTE 25).',
      'Nettoyer/remplacer la crépine d’aspiration interne toutes les 3000h.',
      'Effectuer un prélèvement d’huile pour analyse laboratoire (3000h).',
      'Vidanger et remplacer intégralement l’huile hydraulique à 15000h.',
    ],
  },
  lubrication_unit: {
    specFr:
      'Réservoir translucide 3L (HIGH/LOW) Mobil Vactra 3 · Bouchon jaune à crépine · Moteur 220V AC · Manomètre 0–50 kg/cm² · Domino 5P + Relais + Microrupteur Crouzet 83106',
    bakeliteRoleFr:
      'Assure le graissage sous pression (~24,5 kg/cm²) des axes de genouillère et bagues du plateau mobile sous charge 140T.',
    kinematicRoleFr:
      'Module autonome monté à l’avant-gauche du bâti avec tube cuivre vers la genouillère.',
    phase2ReadyNoteFr:
      'Câblage atelier : MC600AM OIL → EK112T X07 → Relais R3 (220V AC) → Pompe 3L, retour alarme niveau X10 et pression X11.',
    maintenancePointsFr: [
      'Vérifier quotidiennement le niveau du réservoir de graissage centralisé.',
      'Observer la montée en pression au manomètre pendant l’impulsion.',
      'Compléter le réservoir avec MOBIL VACTRA 3 (ISO G 150) toutes les 50h.',
      'Vidanger et nettoyer complètement le réservoir toutes les 3000h.',
    ],
  },
  hydraulic_manifold: {
    specFr:
      'Bloc acier usiné CNC · 6 stations CETOP NG6/NG10 · Manomètre glycérine · Capteur PRS 0–10V & Manostats BP01–BP03',
    bakeliteRoleFr:
      'Distribue l’huile sous pression vers le vérin plongeur, l’injection, le moteur vis et l’éjection selon les commandes YV.',
    kinematicRoleFr:
      'Bloc fixe monté sur la face avant du bâti pour accès direct maintenance.',
    phase2ReadyNoteFr:
      'Équipé des 6 stations CETOP d’atelier (YV3/YV10, YV4/YV18, YV8/YV9, YV5/YV27, YV11/YV16, YV14/YV15), YP1/YV17 et PRS.',
    maintenancePointsFr: [
      'Contrôler l’étanchéité des embases CETOP et cartouches filtrantes.',
    ],
  },
  rear_platen: {
    specFr:
      'Plateau fonte/acier épais · 4 écrous de colonnes · Logement Vérin Plongeur 140T & joints bronze · Support FC2 · Bride à 4 vis de la Barre L',
    bakeliteRoleFr:
      'Point d’appui arrière du vérin plongeur 140T ; porte la bride à 4 vis permettant de régler la course de fermeture selon l’épaisseur moule depuis l’extérieur.',
    kinematicRoleFr:
      'Fixe sur le bâti gauche ; traversé axialement par le piston chromé du Plongeur.',
    phase2ReadyNoteFr:
      'Supporte le palier bronze du plongeur, le fin de course sécurité FC2 et la bride de réglage Barre L.',
    maintenancePointsFr: [
      'Graisser les graisseurs du sommier arrière (avant + arrière) au MOBILUX EP1.',
      'Vérifier périodiquement le serrage des 4 écrous de colonnes.',
    ],
  },
  fixed_platen: {
    specFr:
      'Bloc acier nervuré · Alésage central pour buse d’injection · Perçages normalisés porte-moule',
    bakeliteRoleFr:
      'Sépare la zone fermeture de la zone injection, porte le demi-moule fixe et guide la buse au contact.',
    kinematicRoleFr: 'Plateau central fixe à X = +0,25.',
    phase2ReadyNoteFr:
      'Supporte le demi-moule fixe (KM1 ★) et reçoit l’appui de buse lors de l’avance chariot.',
    maintenancePointsFr: [
      'Contrôler le serrage des colonnes et l’alignement axial buse/moule.',
    ],
  },
  tie_bars: {
    specFr:
      '4 colonnes acier forgé chromé dur · Tenue traction 140T (1400 kN) · Écrous de blocage',
    bakeliteRoleFr:
      'Garantissent le parallélisme micrométrique entre plateaux pour éviter tout bavurage (flash) de Bakélite au plan de joint.',
    kinematicRoleFr: 'Colonnes de guidage horizontales entre sommier et plateau fixe.',
    phase2ReadyNoteFr:
      'Guident la translation pure du plateau mobile selon l’axe X.',
    maintenancePointsFr: [
      'Essuyer les 4 colonnes toutes les 8h (éliminer poussière Bakélite).',
      'Contrôler l’équilibrage du serrage sur les 4 colonnes.',
    ],
  },
  safety_doors: {
    specFr:
      'Porte avant Rouge BILLION à grande vitre · Porte arrière asymétrique carénage sombre + verrou maintenance · Rails acier fixes & 4 galets coulissants/porte · Double sécurité LS1–LS4 & came hydraulique',
    bakeliteRoleFr:
      'Sécurité redondante : guidage fluide sur galets et rails fixes, et l’ouverture de la porte avant relâche le distributeur à came pour couper l’hydraulique.',
    kinematicRoleFr:
      'Portes et galets coulissent (ou se masquent) tandis que les rails acier restent fixés sur le bâti.',
    phase2ReadyNoteFr:
      'Couplées aux fins de course X00/X01 (avant) et X15/X16 (arrière) + matrice Live I/O MC600AM.',
    maintenancePointsFr: [
      'Contrôler quotidiennement les galets coulissants, la propreté des rails et les contacts LS1–LS4.',
    ],
  },
  rear_enclosure: {
    specFr:
      'Capotage complet en tôle gris anthracite (#222730) couvrant l’arrière du vérin plongeur 140T et le flanc arrière avec deux capots supérieurs BILLION',
    bakeliteRoleFr:
      'Protège opérateurs et organes arrière contre projections d’huile et chaleur tout en laissant un accès dégagé à l’accumulateur N2, boîtes JB-04..06 et porte arrière.',
    kinematicRoleFr:
      'Carénage fixe sur châssis, masquable indépendamment des portes de sécurité.',
    phase2ReadyNoteFr:
      'Bouton dédié « Masquer Carénage Arrière » permettant d’inspecter librement le vérin 140T ou les portes.',
    maintenancePointsFr: [
      'Vérifier mensuellement la fixation des tôles arrière et le dégagement avec la porte coulissante arrière.',
    ],
  },
  moving_platen: {
    specFr:
      'Plateau acier à 4 bagues bronze sur colonnes · Patins bronze inférieurs · Table porte-moule',
    bakeliteRoleFr:
      'Porte le demi-moule mobile ; approche rapide par genouillère V puis serrage 140T par plongeur pour empêcher l’ouverture sous pression d’injection.',
    kinematicRoleFr:
      'Translation en 2 phases séquentielles sur l’axe X (approche genouillère + verrouillage plongeur).',
    phase2ReadyNoteFr:
      'Piloté par solveHydroMechanicalClamping en synchronisme avec YV3/YV4/YV18/YV10.',
    maintenancePointsFr: [
      'Graisser les 8 graisseurs du plateau mobile (avant/arrière) toutes les 300h au MOBILUX EP1.',
    ],
  },
  plunger_lock_cylinder: {
    specFr:
      'Vérin Plongeur arrière 140T (YV4/YV18) à purgeurs d’air · Palier joints bronze · Piston chromé Ø0,46 & plaque de poussée 4 bagues · Clapet anti-retour piloté',
    bakeliteRoleFr:
      'Applique la force de verrouillage 140T après dépliage FC1 et maintient la pression 160 Bar (BP03) via le clapet piloté pour interdire tout décollement pendant l’injection.',
    kinematicRoleFr:
      'Translate solidairement avec la plaque de poussée et porte les contacteurs mobiles FC_VER / FC_DEVER face à la Barre L fixe.',
    phase2ReadyNoteFr:
      'Sélectionnable indépendamment de la genouillère V ; lié à YV4/YV18, BP03, FC_VER, FC_DEVER et FC2.',
    maintenancePointsFr: [
      'Contrôler l’étanchéité des joints bronze du plongeur, purger l’air et vérifier le clapet piloté toutes les 300h.',
      'Tester mensuellement le fin de course sécurité FC2 avant sortie des joints.',
    ],
  },
  toggle_mechanism: {
    specFr:
      'Vérin d’approche rapide (YV3/YV10) · Bras de genouillère V forgés & axe central · Fin de course direct ZCP21 (FC1)',
    bakeliteRoleFr:
      'Déplie rapidement le plateau mobile jusqu’à l’alignement complet FC1 ; si la Barre L est trop avancée (+12 mm), le choc mécanique survient avant FC1 sans surveillance BP03.',
    kinematicRoleFr:
      'Sous-ensemble indépendant pour le vérin d’approche rapide et les bras articulés en V jusqu’à FC1.',
    phase2ReadyNoteFr:
      'Réglage d’or Barre L : genouillère dépliée à FC1 avec jeu 2–5 mm, puis réglage 4 vis au contact de FC_VER.',
    maintenancePointsFr: [
      'Graisser les axes de genouillère et le plateau d’embiellage (repères 6, 8–10) au MOBILUX EP1 toutes les 300h.',
      'À chaque changement de moule, vérifier l’alignement FC1 et la bride 4 vis de la Barre L.',
    ],
  },
  bakelite_mold: {
    specFr:
      'Acier traité · Plaques isolantes thermiques · Chauffage par cartouches Étoile ★ 380V (KM1 + KM2 · 160–185°C) · Carotte, canaux, seuil & Évents (0,02–0,05 mm) · Batterie d’éjection & ressorts de rappel',
    bakeliteRoleFr:
      'La Bakélite (Thermodur) réticule à chaud (165–185°C). Les plaques isolantes protègent les plateaux et l’huile ; les évents évacuent les gaz sans fuite matière.',
    kinematicRoleFr:
      'Séparé en demi-moule fixe (KM1) et demi-moule mobile (KM2 + batterie d’éjection interne).',
    phase2ReadyNoteFr:
      'Alimenté par les sorties 2/T1–6/T3 de KM1 & KM2 avec contrôle thermocouples K4/K5.',
    maintenancePointsFr: [
      'Nettoyer le plan de joint et les évents (0,02–0,05 mm) et contrôler les résistances Étoile ★ / plaques isolantes.',
    ],
  },
  ejector_unit: {
    specFr:
      'Vérin d’éjection hydraulique (YV14/YV15) · Accouplement rapide · Batterie d’éjection interne · 4 éjecteurs · Ressorts de rappel · Fin de course X14',
    bakeliteRoleFr:
      'Pousse la batterie d’éjection pour démouler la pièce Bakélite réticulée ; les ressorts de rappel ramènent les broches et X14 verrouille la fermeture (ALM-EJECT) tant que l’éjecteur n’est pas rentré.',
    kinematicRoleFr:
      'Translation synchronisée entre le vérin arrière et la batterie du moule mobile.',
    phase2ReadyNoteFr:
      'Verrouillé matériellement avec l’alarme ALM-EJECT et les voies X13/X14, Y07/Y10.',
    maintenancePointsFr: [
      'Graisser les guides d’éjection (repères 11–12, 16) au MOBILUX EP1 et contrôler les ressorts de rappel.',
    ],
  },
  injection_carriage: {
    specFr:
      'Chariot coulissant · 2 vérins d’injection symétriques (YV5/YV27) avec purgeurs d’air laiton · 2 vérins de ponton / recul buse (YV8/YV9)',
    bakeliteRoleFr:
      'Plaque la buse au moule durant l’injection (YV8) puis la recule aussitôt (Recul buse YV9) pour l’isoler thermiquement du moule à 175°C et éviter le durcissement dans la buse.',
    kinematicRoleFr:
      'Coulisse sur X entre FC_BUSE_AV (X06) et FC_BUSE_AR (X07).',
    phase2ReadyNoteFr:
      'Supporte le bloc de régulation hydraulique et la réglette graduée de dosage.',
    maintenancePointsFr: [
      'Graisser les points groupe injecteur (27, 31) toutes les 300h au MOBILUX EP1.',
      'Graisser le palier de butée (28) avec purge bouchon (30) toutes les 1000h.',
    ],
  },
  barrel_hopper: {
    specFr:
      'Fourreau serpentin cuivre huile chaude (80–100°C) · Gorge refroidie à l’eau à rainures longitudinales (Zone froide) · Trémie · Racleurs arrière & Lumière de purge',
    bakeliteRoleFr:
      'La poudre Bakélite adhère légèrement aux rainures froides et glisse sur la vis polie (friction différentielle) ; la lumière de purge évacue toute poussière avant les roulements.',
    kinematicRoleFr:
      'Fixé à l’avant du chariot ; les filets de vis restent engagés sous la trémie sur toute la course.',
    phase2ReadyNoteFr:
      'Chauffé par la chaudière d’huile autonome et contrôlé par thermocouples K0–K3.',
    maintenancePointsFr: [
      'Contrôler hebdomadairement le débit d’eau zone froide, nettoyer la lumière de purge et inspecter les racleurs.',
    ],
  },
  screw_hyd_motor: {
    specFr:
      'Vis Bakélite faible compression (~1,15:1, pas à droite, pointe courte) · Rotation anti-horaire vue de buse · Moteur hydraulique radial 5 pistons (INTERMOT) + capteur B5 (X05)',
    bakeliteRoleFr:
      'Contrairement au plastique, le profil faible compression évite l’échauffement par cisaillement. Interdiction de faire tourner la vis à l’arrêt (risque de prise en masse instantanée : effectuer une purge à l’air et reculer la buse).',
    kinematicRoleFr:
      'Tourne en sens anti-horaire sous YV11 avec pistons radiaux animés ; reste immobile pendant l’injection YV5.',
    phase2ReadyNoteFr:
      'Vitesse réglée par vanne Vitesse Vis et contrôlée par le capteur inductif B5 (X05).',
    maintenancePointsFr: [
      'Contrôler l’absence de fuites sur le drain moteur radial et purger à l’air avant tout arrêt prolongé.',
    ],
  },
  injection_valves: {
    specFr:
      'Bloc 3 vannes manuelles sur chariot : Contre-pression (0–35 Bar + manomètre 0–40 Bar) · Débit d’injection (15–100%) · Vitesse rotation vis (20–100%)',
    bakeliteRoleFr:
      '1) La contre-pression compacte la pâte et chasse l’air vers la trémie (alerte > 22 Bar : risque prise en masse). 2) Le débit d’injection évite le figeage (<30%) ou les brûlures (>85%).',
    kinematicRoleFr:
      'Solidaire du chariot d’injection avec aiguille de manomètre et molettes animées en temps réel.',
    phase2ReadyNoteFr:
      'Raccordé directement aux retours de vérins d’injection et au moteur hydraulique radial.',
    maintenancePointsFr: [
      'Contrôler mensuellement le zéro du manomètre (0–40 Bar) et l’étanchéité des molettes.',
    ],
  },
  injection_reglettes: {
    specFr:
      'Réglette graduée supérieure de vis (0–180 mm) avec FC_INJ fixe et cale réglable FC_DOS + Réglette inférieure fixe portant X06 (FC_BUSE_AV) & X07 (FC_BUSE_AR) · 4 contacteurs ZCY45',
    bakeliteRoleFr:
      'Le volume de dosage Bakélite se règle mécaniquement via la cale mobile FC_DOS sur la réglette graduée, tandis que X06/X07 sécurisent l’accostage et le recul de buse.',
    kinematicRoleFr:
      'La cale FC_DOS suit le curseur du panneau et les leviers à galet ZCY45 basculent au contact physique exact.',
    phase2ReadyNoteFr:
      'Transmet les états FC_INJ, FC_DOS, X06 et X07 vers les entrées automate MC600AM.',
    maintenancePointsFr: [
      'Nettoyer la poussière Bakélite sur les glissières graduées et vérifier le blocage de cale FC_DOS toutes les 300h.',
    ],
  },
  field_sensors: {
    specFr:
      'Fins de course Telemecanique ZCP21 (FC1) & ZCY45 (FC_VER, FC_DEVER, FC2, FC_INJ, FC_DOS, X06, X07) · Pressostat BP03 (160 Bar) · LS1–LS4 · Règles AD1/AD2 · B5 · K0–K5',
    bakeliteRoleFr:
      'Distingue les cames de production (FC_VER / FC_DEVER sur Barre L) de la sécurité critique ultime FC2 qui coupe YV4 avant déboîtement du plongeur.',
    kinematicRoleFr:
      'Basculement physique instantané des galets ZCP21/ZCY45 au contact mécanique des cames.',
    phase2ReadyNoteFr:
      'Couvre toutes les boucles sécurité et synchronisation du cycle BILLION H 485/140.',
    maintenancePointsFr: [
      'Contrôler le serrage des 4 vis Barre L, les contacts FC_VER/FC_DEVER et le test de sécurité FC2.',
    ],
  },
  manifold_solenoids: {
    specFr:
      'Correspondance atelier : Y00→YV3 · Y17→YV4 · Y02→YV5/YV5-1 · Y06-Y14→YV10 · Y03→YV11 · Y01→YV8 · Y05→YV9 · Y14→YV18 · Y07→YV14 · Y10→YV15 · Y04→YV27 + YP1 · YV16 · YV17 · BP01–BP03',
    bakeliteRoleFr:
      'Convertit les commandes 24V DC issues d’EK112T en pilotage hydraulique immédiat (dont déverrouillage YV18 avant ouverture YV10 au dégazage).',
    kinematicRoleFr:
      'Chaque bobine DIN s’illumine en direct dès que la phase correspondante est active.',
    phase2ReadyNoteFr:
      'Conforme à 100 % au tableau de correspondance atelier API Presse (MC600AM ↔ BILLION).',
    maintenancePointsFr: [
      'Contrôler mensuellement le serrage des connecteurs DIN 43650 YV3–YV27 et les seuils BP01–BP03.',
    ],
  },
  oil_thermoregulator: {
    specFr:
      'Unité autonome 380V à huile caloporteuse en boucle fermée : pompe engrenages → thermoplongeurs 380V → fourreau & buse → vase + flotteur FC externe → serpentin eau + électrovanne',
    bakeliteRoleFr:
      'Préchauffe le fourreau au démarrage puis évacue l’excès de chaleur généré par le cisaillement de la vis Bakélite via le serpentin d’eau froide.',
    kinematicRoleFr:
      'Groupe au sol raccordé par deux flexibles thermiques dédiés, séparés du circuit eau froide trémie.',
    phase2ReadyNoteFr:
      'Studio 3D « Réchauffeur Huile » disponible pour tester niveau flotteur, coupure 380V et refroidissement serpentin.',
    maintenancePointsFr: [
      'Utiliser uniquement de l’huile caloporteuse (≤200°C), tester le flotteur FC supérieur et l’électrovanne d’eau froide.',
    ],
  },
};

export const JUNCTION_BOX_FR: Record<
  JunctionBoxId,
  { subtitleFr: string; enclosureSpecFr: string }
> = {
  'JB-01': {
    subtitleFr:
      'Reçoit 9 gaines noires annelées à bagues couleur et répartit 2 fils par capteur : Noir (IN) & Jaune (OUT).',
    enclosureSpecFr:
      'IP65 ABS/PC RAL 7035 · Couvercle transparent · Rail DIN 35mm · 9 Presse-étoupes M20 + 1 M32',
  },
  'JB-02': {
    subtitleFr:
      'Reçoit 6 gaines noires annelées à bagues couleur et répartit 2 fils par capteur : Noir (IN) & Jaune (OUT).',
    enclosureSpecFr:
      'IP65 ABS/PC RAL 7035 · Support acier externe · Rail DIN · 6 Presse-étoupes M20 + 1 M25',
  },
  'JB-03': {
    subtitleFr:
      'Reçoit 7 gaines noires annelées à bagues couleur et répartit 2 fils par capteur : Noir (IN) & Jaune (OUT).',
    enclosureSpecFr:
      'IP65 ABS/PC RAL 7035 · Montée sur montant central · Rail DIN · 7 Presse-étoupes M20 + 1 M25',
  },
  'JB-04': {
    subtitleFr:
      'Placée face arrière pour dégager la vue, dédiée aux sondes thermiques XV-31..XV-33 : Noir (IN / +) & Jaune (OUT / -).',
    enclosureSpecFr:
      'IP65 ABS/PC RAL 7035 (Face Arrière) · Support dédié sondes thermiques · Rail DIN · 3 M20 + 1 M25',
  },
  'JB-05': {
    subtitleFr:
      'Placée face arrière avec 2 grandes rangées DIN (8 sup. + 7 inf.) pour chaque bobine YV & YV-LUBE : Rouge (+V) & Bleu (-V).',
    enclosureSpecFr:
      'IP65 Grand Format · Couvercle transparent · 2 Rangées DIN (+V Rouge / -V Bleu) · 15 M20 + 1 M32',
  },
  'JB-06': {
    subtitleFr:
      'Boîte puissance face arrière : gros câbles 380V (U·V·W) moteur 18,5kW & résistances moules (entrée par le haut) + 220V (P1+N) graissage.',
    enclosureSpecFr:
      'IP65 Haute Puissance ⚡ 400V AC (Face Arrière) · Borniers céramique/DIN 16 mm² · 4 M25/M32 + 1 M40',
  },
};

export const FIELD_SENSOR_NOTE_FR: Record<string, string> = {
  'XV-01': 'Gaine noire (IN noir + OUT jaune) bague Rouge vers JB-01.',
  'XV-02': 'Gaine noire bague Bleue suivant le Plongeur à 90° vers JB-01.',
  'XV-03': 'Gaine noire bague Verte parallèle à XV-02 vers JB-01.',
  'XV-04': 'Gaine noire bague Orange longeant le montant FC2 vers JB-01.',
  'XV-05': 'Gaine noire bague Cyan depuis le haut du vérin 140T vers JB-01.',
  'XV-06': 'Gaine noire bague Violette suivant le plateau mobile vers JB-01.',
  'XV-07': 'Gaine noire bague Rose en goulotte châssis porte avant vers JB-01.',
  'XV-08': 'Gaine noire bague Blanche traversant sous le bâti vers JB-01.',
  'XV-09': 'Gaine noire bague Lime reliant l’extrémité règle AD1 à JB-01.',
  'XV-11': 'Gaine noire bague Rouge souple sur chariot d’injection vers JB-02.',
  'XV-12': 'Gaine noire bague Bleue suivant la cale mobile FC_DOS vers JB-02.',
  'XV-13': 'Gaine noire bague Verte sous la table d’injection vers JB-02.',
  'XV-14': 'Gaine noire bague Orange parallèle à XV-13 vers JB-02.',
  'XV-15': 'Gaine noire bague Cyan depuis le moteur radial 5 pistons vers JB-02.',
  'XV-16': 'Gaine noire bague Violette depuis la règle vis AD2 vers JB-02.',
  'XV-21': 'Gaine noire bague Rouge depuis le réservoir graissage 3L vers JB-03.',
  'XV-22': 'Gaine noire bague Bleue depuis le pressostat Crouzet 83106 vers JB-03.',
  'XV-23': 'Gaine noire bague Verte depuis le bloc hydraulique CETOP vers JB-03.',
  'XV-24': 'Gaine noire bague Orange depuis le capteur PRS 0-10V vers JB-03.',
  'XV-25': 'Gaine noire bague Cyan depuis le boîtier SOLDO aspiration vers JB-03.',
  'XV-26': 'Gaine noire bague Violette depuis la jauge SG-127 réservoir vers JB-03.',
  'XV-27': 'Gaine noire bague Rose depuis l’indicateur colmatage ΔP vers JB-03.',
  'XV-31': 'Sonde immersion PT100 tête sphérique DIN B bague Verte vers JB-04.',
  'XV-32': 'Sonde Wzp-291 filetée + tresse métallique moule mobile K4 vers JB-04.',
  'XV-33': 'Sonde Wzp-291 filetée + tresse métallique moule fixe K5 vers JB-04.',
};

export const POWER_CIRCUIT_NOTE_FR: Record<string, string> = {
  'PWR-M1':
    'Câble puissance 4G6 (3 conducteurs 380V U·V·W + PE) du moteur 18,5 kW vers JB-06.',
  'PWR-KM1':
    'Câble 380V U·V·W entrant par le haut du moule fixe au-dessus des portes (y=4,08) vers JB-06.',
  'PWR-KM2':
    'Câble souple silicone 380V U·V·W entrant par le haut du moule mobile au-dessus des portes (y=4,14) vers JB-06.',
  'PWR-LUBE':
    'Câble 3G1,5 monophasé 220V (Phase P1 + Neutre N + PE) du moteur graissage 3L vers JB-06.',
};

export const LUBRICANT_ROLE_FR: Record<PreventiveLubricantSpec['id'], string> = {
  mobilux_ep1:
    'Graisse Extrême Pression (EP1) pour genouillère, plateau mobile, éjecteur et paliers d’injection.',
  mobil_vactra_3:
    'Huile de glissières ISO 150 pour la centrale de graissage centralisé 3L (anti-usure).',
  mobil_dte_25:
    'Huile hydraulique haute performance ISO HM 46 (analyse à 3000h, vidange à 15000h).',
};

export function localizeMachineGroup(
  id: MachineAssemblyGroupId,
  arabicTitle: string,
  frenchTitle: string,
  summaryAr: string,
  locale: AppLocale,
) {
  if (locale === 'ar') {
    return { title: arabicTitle, summary: summaryAr };
  }
  const fr = MACHINE_GROUP_FR[id];
  return {
    title: fr?.titleFr ?? frenchTitle,
    summary: fr?.summaryFr ?? summaryAr,
  };
}

export function localizeMachinePart(part: MachinePartSpec, locale: AppLocale) {
  if (locale === 'ar') {
    return {
      title: part.arabicTitle,
      spec: part.spec,
      bakeliteRole: part.bakeliteRole,
      kinematicRole: part.kinematicRole,
      phase2ReadyNote: part.phase2ReadyNote,
      maintenancePoints: part.maintenancePoints.map((m) => m.taskArabic),
    };
  }
  const fr = MACHINE_PART_FR[part.id];
  return {
    title: part.frenchName,
    spec: fr.specFr,
    bakeliteRole: fr.bakeliteRoleFr,
    kinematicRole: fr.kinematicRoleFr,
    phase2ReadyNote: fr.phase2ReadyNoteFr,
    maintenancePoints: fr.maintenancePointsFr,
  };
}

export function localizeJunctionBox(box: JunctionBoxSpec, locale: AppLocale) {
  if (locale === 'ar') {
    return {
      title: box.arabicTitle,
      subtitle: box.subtitleArabic,
      enclosureSpec: box.enclosureSpec,
    };
  }
  const fr = JUNCTION_BOX_FR[box.id];
  return {
    title: box.frenchTitle,
    subtitle: fr.subtitleFr,
    enclosureSpec: fr.enclosureSpecFr,
  };
}

export function localizeFieldSensor(
  sensor: MachineFieldSensorSpec,
  locale: AppLocale,
) {
  if (locale === 'ar') {
    return {
      name: sensor.arabicName,
      routingNote: sensor.routingNoteArabic,
      wireInColor: sensor.wireIn.colorName,
      wireOutColor: sensor.wireOut.colorName,
      ringColor: sensor.conduitMarker.colorNameAr,
    };
  }
  return {
    name: sensor.frenchName,
    routingNote:
      FIELD_SENSOR_NOTE_FR[sensor.xvCode] ??
      `Gaine noire annelée (${sensor.conduitMarker.ringCode}) vers ${sensor.boxId}.`,
    wireInColor: 'Fil Noir (IN)',
    wireOutColor: 'Fil Jaune (OUT)',
    ringColor: `Bague ${sensor.conduitMarker.ringCode}`,
  };
}

export function localizeSolenoidCircuit(
  sol: MachineSolenoidCircuitSpec,
  locale: AppLocale,
) {
  if (locale === 'ar') {
    return {
      name: sol.arabicName,
      routingNote: sol.routingNoteArabic,
      plusColor: sol.wirePlus.colorName,
      minusColor: sol.wireMinus.colorName,
      ringColor: sol.conduitMarker.colorNameAr,
    };
  }
  return {
    name: sol.frenchName,
    routingNote: `Connecteur DIN ${sol.yvCode} → gaine annelée ${sol.conduitMarker.ringCode} vers JB-05 (+V Rouge / -V Bleu).`,
    plusColor: 'Fil Rouge (+V 24V)',
    minusColor: 'Fil Bleu (-V 0V)',
    ringColor: `Bague ${sol.conduitMarker.ringCode}`,
  };
}

export function localizePowerCircuit(
  pwr: MachinePowerCircuitSpec,
  locale: AppLocale,
) {
  if (locale === 'ar') {
    return {
      name: pwr.arabicName,
      routingNote: pwr.routingNoteArabic,
      ringColor: pwr.conduitMarker.colorNameAr,
      conductorColor: (c: MachinePowerCircuitSpec['conductors'][number]) =>
        c.colorName,
    };
  }
  return {
    name: pwr.frenchName,
    routingNote: POWER_CIRCUIT_NOTE_FR[pwr.circuitId] ?? pwr.cableSectionSpec,
    ringColor: `Repère ${pwr.conduitMarker.ringCode}`,
    conductorColor: (c: MachinePowerCircuitSpec['conductors'][number]) =>
      `Phase ${c.phaseLabel}`,
  };
}

export function localizeMachineAlert(
  alert: MachineTopAlert,
  control: MachineControlState,
  snapshot: MachineKinematicSnapshot,
  locale: AppLocale,
) {
  if (locale === 'ar') {
    return {
      title: alert.titleArabic,
      cause: alert.causeArabic,
      guidance: alert.guidanceArabic,
      quickFixLabel: alert.quickFixLabel,
    };
  }

  switch (alert.id) {
    case 'blocked-motor-off':
      return {
        title: 'Commande bloquée — Moteur 18,5 kW arrêté',
        cause:
          'Cause : le groupe motopompe est arrêté, aucune pression hydraulique disponible.',
        guidance: 'Solution : démarrez le moteur 18,5 kW puis relancez le mouvement.',
        quickFixLabel: 'Démarrer Moteur',
      };
    case 'blocked-doors-open':
      return {
        title: 'Blocage Sécurité X00/X01 — Porte ouverte',
        cause:
          'Cause : la porte de sécurité est ouverte ; les contacts X00/X01 coupent les électrovannes.',
        guidance:
          'Solution : cliquez « Fermer Porte » (ou Masquer pour inspection).',
        quickFixLabel: 'Fermer Porte',
      };
    case 'blocked-ejector-extended':
    case 'live-alm-eject':
      return {
        title: 'Fermeture bloquée — Éjecteurs sortis (X14 / ALM-EJECT)',
        cause:
          'Cause : les broches d’éjection sont avancées ; fermer le moule risque la casse.',
        guidance:
          'Solution : rentrez l’éjecteur (« Rentrer Éject. ») jusqu’à validation X14.',
        quickFixLabel: 'Rentrer Éject.',
      };
    case 'blocked-lbar-crush':
    case 'live-alm-toggle-crush':
      return {
        title: `Alerte Critique — Barre L trop avancée (+${control.lBarOffsetMm} mm)`,
        cause:
          'Cause : Barre L > +12 mm arrête prématurément FC_DEVER et expose le moule à un écrasement avant FC1 (BP03 = 0 Bar).',
        guidance:
          'Solution : ramenez la Barre L à 0 mm (≤ +12 mm) puis ouvrez le moule.',
        quickFixLabel: 'RAZ Barre L (0 mm)',
      };
    case 'blocked-eject-closed-mold':
      return {
        title: 'Éjection interdite — Moule fermé',
        cause:
          'Cause : le moule est encore fermé ou n’a pas atteint FC_DEVER.',
        guidance: 'Solution : ouvrez complètement le moule avant d’éjecter.',
        quickFixLabel: 'Ouvrir Moule',
      };
    case 'live-alm-plong':
      return {
        title: 'Alarme Course Sécurité FC2 (ALM-PLONG)',
        cause:
          'Cause : le vérin Plongeur a atteint FC2 sans résistance moule ; YV4 coupé.',
        guidance: 'Solution : ouvrez le moule pour ramener le Plongeur à FC_DEVER.',
        quickFixLabel: 'Ouvrir Moule',
      };
    case 'warn-motor-off':
      return {
        title: 'Moteur Principal 18,5 kW à l’arrêt',
        cause: 'Cause : aucune pression hydraulique active dans le circuit.',
        guidance: 'Solution : activez « Moteur 18.5kW » pour manœuvrer la presse.',
        quickFixLabel: 'Démarrer Moteur',
      };
    case 'warn-doors-open':
      return {
        title: 'Porte de sécurité ouverte — Mouvements suspendus',
        cause:
          'Cause : le circuit sécurité X00/X01 verrouille les mouvements hydrauliques.',
        guidance: 'Solution : fermez la porte avant fermeture, injection ou cycle.',
        quickFixLabel: 'Fermer Porte',
      };
    case 'warn-heater-off':
      return {
        title: `Chauffe Fourreau & Moule arrêtée (${Math.round(snapshot.barrelTempC)}°C)`,
        cause:
          'Cause : température insuffisante pour plastifier correctement la Bakélite.',
        guidance: 'Solution : activez « Chauffe » pour atteindre 175°C.',
        quickFixLabel: 'Activer Chauffe',
      };
    default:
      if (alert.id.startsWith('warn-lbar-')) {
        return {
          title: `Alerte Réglage Barre L (+${control.lBarOffsetMm} mm)`,
          cause:
            'Cause : avance excessive rapprochant FC_DEVER avec risque choc genouillère.',
          guidance: 'Solution : maintenir la Barre L entre 0 et +12 mm.',
          quickFixLabel: 'Régler à 0 mm',
        };
      }
      if (snapshot.bakeliteWarningCode === 'NOZZLE_HOT_MOLD_CURE_RISK') {
        return {
          title: 'Risque réticulation buse — Reculer la buse (YV9)',
          cause:
            'Cause : la buse reste plaquée au moule chaud à 175°C après injection.',
          guidance:
            'Solution : cliquez « Recul Buse YV9 » pour l’isolation thermique.',
          quickFixLabel: 'Recul Buse YV9',
        };
      }
      return {
        title: `Alerte Process Bakélite (${alert.code})`,
        cause:
          'Cause : paramètre contre-pression ou débit d’injection hors plage optimale.',
        guidance:
          'Solution : ajustez la contre-pression (8–18 Bar) ou le débit (45–75%).',
        quickFixLabel: undefined,
      };
  }
}

export function formatMachineStatusText(
  snap: MachineKinematicSnapshot,
  ctrl: MachineControlState,
  locale: AppLocale,
): string {
  if (locale === 'ar') return snap.statusArabic;

  if (snap.alarmCode === 'ALM-EJECT') {
    return 'ARRÊT SÉCURITÉ (X14) : Éjecteurs sortis — rentrez les broches avant fermeture.';
  }
  if (snap.alarmCode === 'ALM-TOGGLE-CRUSH') {
    return `ALARME ÉCRASEMENT MOULE : Barre L trop avancée (+${ctrl.lBarOffsetMm} mm) · BP03 = 0 Bar.`;
  }
  if (snap.alarmCode === 'ALM-PLONG') {
    return 'ALARME FC2 (ALM-PLONG) : Course maximale Plongeur atteinte — YV4 coupé.';
  }
  if (!ctrl.motorOn) {
    return 'Moteur principal 18,5 kW arrêté — Démarrez le groupe hydraulique.';
  }
  if (ctrl.doorsMode === 'OPEN') {
    return 'Portes de sécurité ouvertes (X00/X01) — Mouvements verrouillés.';
  }
  if (snap.activeSolenoids.length > 0) {
    return `Électrovannes actives : ${snap.activeSolenoids.join(' · ')} · Pression ${snap.systemPressureBar} Bar`;
  }
  if (snap.moldSealStatus === 'LOCKED_HERMETIC') {
    return 'Moule verrouillé 140T (FC_VER + BP03 160 Bar · Clapet fermé).';
  }
  return 'Presse BILLION H 485/140 prête — Sélectionnez un mouvement ou un capteur.';
}

export function localizePhaseLabel(
  snap: MachineKinematicSnapshot,
  locale: AppLocale,
): string {
  if (locale === 'ar') return snap.statusArabic;
  const s = snap.activeSolenoids;
  if (s.includes('YV3')) return 'Fermeture Approche (YV3)';
  if (s.includes('YV4')) return 'Verrouillage 140T (YV4)';
  if (s.includes('YV8')) return 'Avance Buse (YV8)';
  if (s.includes('YV9')) return 'Recul Buse (YV9)';
  if (s.includes('YV5') || s.includes('YV5-1')) return 'Injection Bakélite (YV5)';
  if (s.includes('YV11')) return 'Dosage Rotation Vis (YV11)';
  if (s.includes('YV27')) return 'Décompression Vis (YV27)';
  if (s.includes('YV18')) return 'Déverrouillage 140T (YV18)';
  if (s.includes('YV10')) return 'Ouverture Moule (YV10)';
  if (s.includes('YV14')) return 'Sortie Éjection (YV14)';
  if (s.includes('YV15')) return 'Rentrée Éjection (YV15)';
  return snap.moldSealStatus === 'LOCKED_HERMETIC' ? 'Verrouillé 140T' : 'Prêt / Veille';
}
