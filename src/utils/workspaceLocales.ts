import type { WorkspaceMode } from '../components/TopWorkspaceBar';
import {
  CABLING_LOCALE_STORAGE_KEY,
  CablingLocale,
  parseStoredCablingLocale,
  persistCablingLocale,
} from './cablingLocale';

export type AppLocale = CablingLocale; // 'fr' | 'ar'

export type LocalePageKey = 'armoire' | 'machine' | 'cabling' | 'subAssembly';

export interface WorkspaceLocalesState {
  armoire: AppLocale;
  machine: AppLocale;
  cabling: AppLocale;
  subAssembly: AppLocale;
}

export const WORKSPACE_LOCALES_STORAGE_KEY = 'billion_h485_workspace_locales_v1';
export const GLOBAL_LOCALE_STORAGE_KEY = 'billion_h485_global_locale_v2';

export const DEFAULT_WORKSPACE_LOCALES: WorkspaceLocalesState = {
  armoire: 'ar',
  machine: 'ar',
  cabling: 'ar',
  subAssembly: 'ar',
};

function parseLocale(raw: unknown, fallback: AppLocale): AppLocale {
  if (raw === 'fr' || raw === 'ar') return raw;
  return fallback;
}

export function resolveInitialGlobalLocale(): AppLocale {
  if (typeof window === 'undefined') return 'ar';
  try {
    const rawGlobal = window.localStorage.getItem(GLOBAL_LOCALE_STORAGE_KEY);
    if (rawGlobal === 'fr' || rawGlobal === 'ar') return rawGlobal;
    const raw = window.localStorage.getItem(WORKSPACE_LOCALES_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Record<LocalePageKey, unknown>>;
      if (parsed.armoire === 'fr' || parsed.machine === 'fr') return 'fr';
    }
  } catch {
    // Ignore storage errors
  }
  return 'ar';
}

export function persistGlobalLocale(locale: AppLocale): void {
  persistCablingLocale(locale);
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(GLOBAL_LOCALE_STORAGE_KEY, locale);
    window.localStorage.setItem(
      WORKSPACE_LOCALES_STORAGE_KEY,
      JSON.stringify(setAllWorkspaceLocales(locale)),
    );
  } catch {
    // Ignore storage errors
  }
}

export function resolveInitialWorkspaceLocales(): WorkspaceLocalesState {
  if (typeof window === 'undefined') {
    return { ...DEFAULT_WORKSPACE_LOCALES };
  }
  let cabling = DEFAULT_WORKSPACE_LOCALES.cabling;
  try {
    cabling = parseStoredCablingLocale(
      window.localStorage.getItem(CABLING_LOCALE_STORAGE_KEY),
    );
  } catch {
    cabling = DEFAULT_WORKSPACE_LOCALES.cabling;
  }

  try {
    const rawGlobal = window.localStorage.getItem(GLOBAL_LOCALE_STORAGE_KEY);
    if (rawGlobal === 'fr' || rawGlobal === 'ar') {
      return setAllWorkspaceLocales(rawGlobal);
    }
    const raw = window.localStorage.getItem(WORKSPACE_LOCALES_STORAGE_KEY);
    if (!raw) {
      return {
        ...DEFAULT_WORKSPACE_LOCALES,
        cabling,
      };
    }
    const parsed = JSON.parse(raw) as Partial<Record<LocalePageKey, unknown>>;
    return {
      armoire: parseLocale(parsed.armoire, DEFAULT_WORKSPACE_LOCALES.armoire),
      machine: parseLocale(parsed.machine, DEFAULT_WORKSPACE_LOCALES.machine),
      cabling,
      subAssembly: parseLocale(
        parsed.subAssembly,
        DEFAULT_WORKSPACE_LOCALES.subAssembly,
      ),
    };
  } catch {
    return {
      ...DEFAULT_WORKSPACE_LOCALES,
      cabling,
    };
  }
}

export function persistWorkspaceLocales(state: WorkspaceLocalesState): void {
  persistCablingLocale(state.cabling);
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      WORKSPACE_LOCALES_STORAGE_KEY,
      JSON.stringify({
        armoire: state.armoire,
        machine: state.machine,
        subAssembly: state.subAssembly,
      }),
    );
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

export function getLocalePageKey(workspace: WorkspaceMode): LocalePageKey {
  if (workspace === 'ARMOIRE') return 'armoire';
  if (workspace === 'MACHINE') return 'machine';
  if (workspace === 'CABLING_WORKSPACE') return 'cabling';
  return 'subAssembly';
}

export function getLocaleForWorkspace(
  state: WorkspaceLocalesState,
  workspace: WorkspaceMode,
): AppLocale {
  return state[getLocalePageKey(workspace)];
}

export function toggleWorkspacePageLocale(
  state: WorkspaceLocalesState,
  page: LocalePageKey,
): WorkspaceLocalesState {
  const next: AppLocale = state[page] === 'ar' ? 'fr' : 'ar';
  return {
    ...state,
    [page]: next,
  };
}

export function setAllWorkspaceLocales(locale: AppLocale): WorkspaceLocalesState {
  return {
    armoire: locale,
    machine: locale,
    cabling: locale,
    subAssembly: locale,
  };
}

export function getMasterAllLocalesState(
  state: WorkspaceLocalesState,
): AppLocale | 'MIXED' {
  const values: AppLocale[] = [
    state.armoire,
    state.machine,
    state.cabling,
    state.subAssembly,
  ];
  if (values.every((v) => v === 'fr')) return 'fr';
  if (values.every((v) => v === 'ar')) return 'ar';
  return 'MIXED';
}
