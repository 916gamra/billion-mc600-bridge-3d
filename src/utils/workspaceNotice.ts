import type { WorkspaceMode } from '../components/TopWorkspaceBar';

/**
 * The 3 core workspaces that are complete and focused — they MUST NOT display
 * the sub-assembly development notice.
 */
export const COMPLETED_CORE_WORKSPACES: readonly WorkspaceMode[] = [
  'ARMOIRE',
  'MACHINE',
  'CABLING_WORKSPACE',
] as const;

/**
 * The 6 individual sub-assembly tabs whose 3D designs are still actively being
 * refined and expanded — they display the subtle One UI 8 development notice.
 */
export const SUB_ASSEMBLY_WIP_WORKSPACES: readonly WorkspaceMode[] = [
  'LUBE_PUMP',
  'RADIAL_MOTOR',
  'BAKELITE_SCREW',
  'HYDRAULIC_CENTRAL',
  'DISTRIBUTOR',
  'OIL_THERMOREGULATOR',
] as const;

const WIP_SET: ReadonlySet<WorkspaceMode> = new Set(SUB_ASSEMBLY_WIP_WORKSPACES);

export function isSubAssemblyWipWorkspace(mode: WorkspaceMode): boolean {
  return WIP_SET.has(mode);
}

export const SUB_ASSEMBLY_WIP_NOTICE_AR = {
  badge: 'قيد التطوير والتحسين',
  message:
    'ما زلنا نطوّر ونحسّن تصاميم الأجزاء التفصيلية في هذا التبويب. التبويبات المكتملة بالكامل حالياً هي: الخزانة 3D، الآلة 3D، ومحرر الكابلاج.',
  dismissAriaLabel: 'إغلاق إشعار التطوير',
} as const;

export const SUB_ASSEMBLY_WIP_NOTICE_FR = {
  badge: 'En cours de développement',
  message:
    'Nous continuons à développer et affiner les sous-ensembles 3D de cet onglet. Les espaces complets actuellement sont : Armoire 3D, Machine 3D et Éditeur Câblage.',
  dismissAriaLabel: 'Fermer l’avis de développement',
} as const;

export function getSubAssemblyWipNotice(locale: 'ar' | 'fr') {
  return locale === 'fr' ? SUB_ASSEMBLY_WIP_NOTICE_FR : SUB_ASSEMBLY_WIP_NOTICE_AR;
}

