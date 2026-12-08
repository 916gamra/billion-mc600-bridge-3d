export type UiTheme = 'light' | 'dark';

export const UI_THEME_STORAGE_KEY = 'billion_oneui_theme';
export const DEFAULT_UI_THEME: UiTheme = 'light';

export function parseStoredUiTheme(raw: string | null | undefined): UiTheme {
  return raw === 'dark' ? 'dark' : raw === 'light' ? 'light' : DEFAULT_UI_THEME;
}

export function toggleUiTheme(current: UiTheme): UiTheme {
  return current === 'light' ? 'dark' : 'light';
}

export function resolveInitialUiTheme(storage?: Pick<Storage, 'getItem'> | null): UiTheme {
  try {
    const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
    if (!target) return DEFAULT_UI_THEME;
    return parseStoredUiTheme(target.getItem(UI_THEME_STORAGE_KEY));
  } catch {
    return DEFAULT_UI_THEME;
  }
}

export function persistUiTheme(
  theme: UiTheme,
  storage?: Pick<Storage, 'setItem'> | null,
): void {
  try {
    const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
    target?.setItem(UI_THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage restrictions (e.g., private browsing quota)
  }
}

export function applyUiThemeToDocument(theme: UiTheme): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.toggle('dark', theme === 'dark');
  root.dataset.uiTheme = theme;
}
