import type { AppLocale } from '../utils/workspaceLocales';

export interface CablingWorkspaceCopy {
  title: string;
  subtitle: string;
  emptyCabinetBadge: string;
  linksMetric: string;
  nodesMetric: string;
  verifiedMetric: string;
  errorsMetric: string;
  warningsMetric: string;
  tabComponent: string;
  tabSpreadsheet: string;
  tabAudit: string;
  expandTable: string;
  collapseTable: string;
  playSim: string;
  pauseSim: string;
  snapshotsBtn: string;
  exportJsonBtn: string;
  exportCsvBtn: string;
  importJsonBtn: string;
  resetBtn: string;
  confirmResetBtn: string;
  cancelBtn: string;
  dismissToastAria: string;
  toastInvalidFile: string;
  toastRestoredPrefix: string;
  toastCreated: string;
  toastUpdated: string;
  toastDeleted: string;
  toastDissolvedNode: string;
  toastSavedSnapshot: string;
  toastImportedLinks: string;
  toastExportedJson: string;
  toastExportedCsv: string;
  toastResetDone: string;
}

export const CABLING_WORKSPACE_I18N: Record<AppLocale, CablingWorkspaceCopy> = {
  ar: {
    title: 'مساحة عمل الكابلاج التفاعلية — جدول الربط + العقد المشتركة',
    subtitle: 'الخزانة 3D في وضع الكابلاج المخصص تُخفي الأسلاك المرجعية تلقائياً وتُبقي المرجع محفوظاً.',
    emptyCabinetBadge: 'خزانة فارغة للتوصيل المخصص',
    linksMetric: 'الروابط',
    nodesMetric: 'العقد المشتركة',
    verifiedMetric: 'موثّق',
    errorsMetric: 'أخطاء',
    warningsMetric: 'تنبيهات',
    tabComponent: 'ربط حسب المكوّن (صف كامل)',
    tabSpreadsheet: 'الجدول الكامل',
    tabAudit: 'تعيين باللمس 3D والتدقيق',
    expandTable: 'توسيع الجدول',
    collapseTable: 'إظهار المشهد 3D',
    playSim: 'محاكاة',
    pauseSim: 'إيقاف مؤقت',
    snapshotsBtn: 'لقطات محفوظة',
    exportJsonBtn: 'تصدير JSON',
    exportCsvBtn: 'تصدير CSV',
    importJsonBtn: 'استيراد JSON',
    resetBtn: 'تفريغ المخطط',
    confirmResetBtn: 'تأكيد التفريغ',
    cancelBtn: 'إلغاء',
    dismissToastAria: 'إغلاق التنبيه',
    toastInvalidFile: 'ملف غير صالح أو تالف.',
    toastRestoredPrefix: 'تمت استعادة',
    toastCreated: 'تم إنشاء سلك كابلاج جديد وعرضه في المجسم 3D.',
    toastUpdated: 'تم تحديث الربط والمزامنة الفورية مع الخزانة 3D.',
    toastDeleted: 'تم حذف السلك.',
    toastDissolvedNode: 'تم تفكيك العقدة المشتركة.',
    toastSavedSnapshot: 'تم حفظ لقطة جديدة للكابلاج.',
    toastImportedLinks: 'تم استيراد روابط الكابلاج بنجاح.',
    toastExportedJson: 'تم تصدير ملف الكابلاج JSON.',
    toastExportedCsv: 'تم تصدير جدول الكابلاج CSV.',
    toastResetDone: 'تم تفريغ مخطط الكابلاج المخصص.',
  },
  fr: {
    title: 'Espace de Câblage Interactif — Table & Nœuds Communs',
    subtitle: 'En mode Éditeur, l’armoire 3D masque automatiquement le faisceau de référence (conservé en mémoire).',
    emptyCabinetBadge: 'Armoire vide (mode câblage custom)',
    linksMetric: 'Fils',
    nodesMetric: 'Nœuds (Node)',
    verifiedMetric: 'Vérifiés',
    errorsMetric: 'Erreurs',
    warningsMetric: 'Alertes',
    tabComponent: 'Par Composant (Lignes)',
    tabSpreadsheet: 'Tableau Complet',
    tabAudit: 'Pick 3D & Audit',
    expandTable: 'Agrandir Tableau',
    collapseTable: 'Afficher Vue 3D',
    playSim: 'Simuler',
    pauseSim: 'Pause',
    snapshotsBtn: 'Snapshots',
    exportJsonBtn: 'Exporter JSON',
    exportCsvBtn: 'Exporter CSV',
    importJsonBtn: 'Importer JSON',
    resetBtn: 'Vider Schéma',
    confirmResetBtn: 'Confirmer Raz',
    cancelBtn: 'Annuler',
    dismissToastAria: 'Fermer notification',
    toastInvalidFile: 'Fichier invalide ou corrompu.',
    toastRestoredPrefix: 'Restauré',
    toastCreated: 'Nouveau fil créé et affiché dans l’armoire 3D.',
    toastUpdated: 'Liaison mise à jour et synchronisée avec la vue 3D.',
    toastDeleted: 'Liaison supprimée.',
    toastDissolvedNode: 'Nœud commun dissous.',
    toastSavedSnapshot: 'Snapshot de câblage enregistré.',
    toastImportedLinks: 'Schéma de câblage importé avec succès.',
    toastExportedJson: 'Fichier JSON exporté.',
    toastExportedCsv: 'Tableau CSV exporté.',
    toastResetDone: 'Schéma de câblage personnalisé réinitialisé.',
  },
};
