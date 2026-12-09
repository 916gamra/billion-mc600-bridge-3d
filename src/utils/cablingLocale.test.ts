import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  parseStoredCablingLocale,
  toggleCablingLocale,
} from './cablingLocale';

describe('cablingLocale', () => {
  it('defaults safely to fr when storage is empty or invalid', () => {
    assert.equal(parseStoredCablingLocale(null), 'fr');
    assert.equal(parseStoredCablingLocale(undefined), 'fr');
    assert.equal(parseStoredCablingLocale('invalid'), 'fr');
    assert.equal(parseStoredCablingLocale('fr'), 'fr');
    assert.equal(parseStoredCablingLocale('ar'), 'ar');
  });

  it('toggles cleanly between fr and ar', () => {
    assert.equal(toggleCablingLocale('fr'), 'ar');
    assert.equal(toggleCablingLocale('ar'), 'fr');
  });
});
