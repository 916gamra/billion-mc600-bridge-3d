import type { WorkspaceMode } from '../components/TopWorkspaceBar';
import type { AppLocale } from '../utils/workspaceLocales';

export interface WorkspaceTabI18nMeta {
  label: Record<AppLocale, string>;
  inspectorLabel: Record<AppLocale, string>;
}

export const WORKSPACE_TAB_I18N: Record<WorkspaceMode, WorkspaceTabI18nMeta> = {
  ARMOIRE: {
    label: { ar: 'الخزانة 3D', fr: 'Armoire 3D' },
    inspectorLabel: { ar: 'المفتش و I/O', fr: 'Inspecteur & I/O' },
  },
  CABLING_WORKSPACE: {
    label: { ar: 'محرر الكابلاج', fr: 'Éditeur Câblage' },
    inspectorLabel: { ar: 'مشهد 3D', fr: 'Vue 3D' },
  },
  MACHINE: {
    label: { ar: 'الآلة 3D', fr: 'Machine 3D' },
    inspectorLabel: { ar: 'أجزاء الآلة', fr: 'Organes Machine' },
  },
  LUBE_PUMP: {
    label: { ar: 'مضخة التشحيم', fr: 'Pompe Graissage' },
    inspectorLabel: { ar: 'المضخة والصور', fr: 'Pompe & Photos' },
  },
  RADIAL_MOTOR: {
    label: { ar: 'محرك الفيس', fr: 'Moteur Vis' },
    inspectorLabel: { ar: 'المحرك والقياسات', fr: 'Moteur & Cotes' },
  },
  BAKELITE_SCREW: {
    label: { ar: 'لولب الحقن', fr: 'Vis Bakélite' },
    inspectorLabel: { ar: 'اللولب والكلابيط', fr: 'Vis & Clapet' },
  },
  HYDRAULIC_CENTRAL: {
    label: { ar: 'المضخة والآزوت', fr: 'Centrale & N2' },
    inspectorLabel: { ar: 'المركزية والآزوت', fr: 'Centrale & Azote' },
  },
  DISTRIBUTOR: {
    label: { ar: 'الموزعات 4/3', fr: 'Distributeurs 4/3' },
    inspectorLabel: { ar: 'المفتش والصور', fr: 'Inspecteur & Photos' },
  },
  OIL_THERMOREGULATOR: {
    label: { ar: 'مسخن الزيت', fr: 'Thermorégulateur' },
    inspectorLabel: { ar: 'المكونات والقياسات', fr: 'Organes & Cotes' },
  },
};

export interface TopBarCopy {
  settingsButtonAria: string;
  settingsButtonTitle: string;
  drawerAriaLabel: string;
  drawerTitle: string;
  drawerSubtitle: string;
  resetSensitivity: string;
  resetSensitivityAria: string;
  moveSensitivityLabel: string;
  zoomSensitivityLabel: string;
  globalLanguageTitle: string;
  globalLanguageSubtitle: string;
  globalLanguageAr: string;
  globalLanguageFr: string;
  globalLanguageNote: string;
  navAriaLabel: string;
  searchAriaLabel: string;
  searchTitle: string;
  searchShortLabel: string;
  searchPlaceholder: string;
  clearSearchAria: string;
  searchResultsAria: string;
  clearFaultPrefix: string;
  tracePrefix: string;
  liveIoTitle: string;
  liveIoShortLabel: string;
  themeToDarkAria: string;
  themeToLightAria: string;
  themeToDarkTitle: string;
  themeToLightTitle: string;
  hideInspector: string;
  show3d: string;
  hide3d: string;
}

export const TOP_BAR_I18N: Record<AppLocale, TopBarCopy> = {
  ar: {
    settingsButtonAria: 'إعدادات الكاميرا واللغة الموحدة',
    settingsButtonTitle: 'البارامترات واللغة',
    drawerAriaLabel: 'ضبط حساسية الكاميرا والترجمة الموحدة',
    drawerTitle: 'البارامترات والترجمة',
    drawerSubtitle: 'الحساسية الافتراضية 50% · لغة موحدة لكل الصفحات',
    resetSensitivity: 'إعادة 50%',
    resetSensitivityAria: 'إعادة الحساسية إلى 50%',
    moveSensitivityLabel: 'حساسية حركة الفأرة والكاميرا',
    zoomSensitivityLabel: 'حساسية التقريب والزوم',
    globalLanguageTitle: 'لغة التطبيق (كل الصفحات)',
    globalLanguageSubtitle: 'ترجمة فورية وشاملة لجميع الواجهات',
    globalLanguageAr: 'العربية',
    globalLanguageFr: 'Français',
    globalLanguageNote: 'يتغير الشريط العلوي، الخزانة 3D، محرر الكابلاج، الآلة 3D، وجميع الأجزاء الفرعية دفعة واحدة.',
    navAriaLabel: 'التبديل بين مساحات العمل ثلاثية الأبعاد',
    searchAriaLabel: 'بحث عن سلك أو نقطة إدخال/إخراج',
    searchTitle: 'بحث عن سلك أو نقطة I/O',
    searchShortLabel: 'بحث I/O',
    searchPlaceholder: 'ابحث عن LRS-350، KM1، X05، YV02، CAN...',
    clearSearchAria: 'مسح البحث',
    searchResultsAria: 'نتائج البحث',
    clearFaultPrefix: 'إنهاء',
    tracePrefix: 'تتبع',
    liveIoTitle: 'شاشة تشخيص المداخل والمخارج الحية MC600AM',
    liveIoShortLabel: 'فحص I/O',
    themeToDarkAria: 'التبديل إلى الوضع الداكن (One UI 8 Dark)',
    themeToLightAria: 'التبديل إلى الوضع الفاتح (One UI 8 Light)',
    themeToDarkTitle: 'الوضع الداكن',
    themeToLightTitle: 'الوضع الفاتح (Light)',
    hideInspector: 'إخفاء المفتش',
    show3d: 'إظهار 3D',
    hide3d: 'إخفاء 3D',
  },
  fr: {
    settingsButtonAria: 'Paramètres caméra et langue globale',
    settingsButtonTitle: 'Paramètres & Langue',
    drawerAriaLabel: 'Réglage sensibilité caméra et langue unifiée',
    drawerTitle: 'Paramètres & Langue',
    drawerSubtitle: 'Sensibilité par défaut 50% · Traduction unifiée',
    resetSensitivity: 'RAZ 50%',
    resetSensitivityAria: 'Réinitialiser la sensibilité à 50%',
    moveSensitivityLabel: 'Sensibilité rotation & déplacement',
    zoomSensitivityLabel: 'Sensibilité du zoom',
    globalLanguageTitle: 'Langue de l’application (Toutes pages)',
    globalLanguageSubtitle: 'Traduction instantanée de tous les espaces',
    globalLanguageAr: 'العربية',
    globalLanguageFr: 'Français',
    globalLanguageNote: 'Traduit simultanément la barre supérieure, l’Armoire 3D, l’Éditeur Câblage, la Machine 3D et tous les sous-ensembles.',
    navAriaLabel: 'Navigation entre les espaces 3D',
    searchAriaLabel: 'Rechercher un fil ou une borne I/O',
    searchTitle: 'Rechercher fil ou I/O',
    searchShortLabel: 'Chercher I/O',
    searchPlaceholder: 'Rechercher LRS-350, KM1, X05, YV02, CAN...',
    clearSearchAria: 'Effacer la recherche',
    searchResultsAria: 'Résultats de recherche',
    clearFaultPrefix: 'Effacer',
    tracePrefix: 'Trace',
    liveIoTitle: 'Matrice diagnostic I/O temps réel MC600AM',
    liveIoShortLabel: 'I/O Live',
    themeToDarkAria: 'Passer en mode sombre (One UI 8 Dark)',
    themeToLightAria: 'Passer en mode clair (One UI 8 Light)',
    themeToDarkTitle: 'Mode Sombre',
    themeToLightTitle: 'Mode Clair',
    hideInspector: 'Masquer',
    show3d: 'Vue 3D',
    hide3d: 'Masquer 3D',
  },
};
