export type CablingLocale = 'fr' | 'ar';

export const CABLING_LOCALE_STORAGE_KEY = 'billion_h485_cabling_locale_v1';

export function parseStoredCablingLocale(raw: string | null | undefined): CablingLocale {
  return raw === 'ar' ? 'ar' : 'fr';
}

export function resolveInitialCablingLocale(): CablingLocale {
  if (typeof window === 'undefined') return 'fr';
  try {
    return parseStoredCablingLocale(
      window.localStorage.getItem(CABLING_LOCALE_STORAGE_KEY),
    );
  } catch {
    return 'fr';
  }
}

export function persistCablingLocale(locale: CablingLocale): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CABLING_LOCALE_STORAGE_KEY, locale);
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

export function toggleCablingLocale(current: CablingLocale): CablingLocale {
  return current === 'fr' ? 'ar' : 'fr';
}
