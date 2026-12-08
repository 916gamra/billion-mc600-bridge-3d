import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_UI_THEME,
  UI_THEME_STORAGE_KEY,
  parseStoredUiTheme,
  persistUiTheme,
  resolveInitialUiTheme,
  toggleUiTheme,
} from './uiTheme';

test('parseStoredUiTheme accepts valid values and defaults safely to light', () => {
  assert.equal(parseStoredUiTheme('dark'), 'dark');
  assert.equal(parseStoredUiTheme('light'), 'light');
  assert.equal(parseStoredUiTheme(null), DEFAULT_UI_THEME);
  assert.equal(parseStoredUiTheme('invalid'), DEFAULT_UI_THEME);
});

test('toggleUiTheme flips cleanly between light and dark', () => {
  assert.equal(toggleUiTheme('light'), 'dark');
  assert.equal(toggleUiTheme('dark'), 'light');
});

test('resolveInitialUiTheme and persistUiTheme round-trip via storage safely', () => {
  const mem = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => {
      mem.set(k, v);
    },
  };

  assert.equal(resolveInitialUiTheme(mockStorage), 'light');
  persistUiTheme('dark', mockStorage);
  assert.equal(mem.get(UI_THEME_STORAGE_KEY), 'dark');
  assert.equal(resolveInitialUiTheme(mockStorage), 'dark');
  persistUiTheme('light', mockStorage);
  assert.equal(resolveInitialUiTheme(mockStorage), 'light');
});
