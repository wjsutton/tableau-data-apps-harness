import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkFreeze, londonWeekday } from '../../scripts/ci/lib/merge-freeze.mjs';

const at = (iso) => new Date(iso);

test('weekdays in winter (GMT = UTC)', () => {
  // 2026-12-14 is a Monday
  assert.equal(londonWeekday(at('2026-12-14T23:59:00Z')), 'Mon');
  assert.equal(londonWeekday(at('2026-12-15T00:00:00Z')), 'Tue');
  assert.equal(londonWeekday(at('2026-12-17T23:59:00Z')), 'Thu');
  assert.equal(londonWeekday(at('2026-12-18T00:00:00Z')), 'Fri');
});

test('freeze boundaries in summer (BST = UTC+1)', () => {
  // 2026-07-13 is a Monday. Mon 23:30 UTC is Tue 00:30 BST -> frozen.
  assert.equal(checkFreeze(at('2026-07-13T22:59:00Z')).frozen, false); // Mon 23:59 BST
  assert.equal(checkFreeze(at('2026-07-13T23:00:00Z')).frozen, true); // Tue 00:00 BST
  assert.equal(checkFreeze(at('2026-07-16T22:59:00Z')).frozen, true); // Thu 23:59 BST
  assert.equal(checkFreeze(at('2026-07-16T23:00:00Z')).frozen, false); // Fri 00:00 BST
});

test('DST change weekends do not shift freeze days', () => {
  // Clocks go forward Sun 2026-03-29, back Sun 2026-10-25.
  assert.equal(londonWeekday(at('2026-03-30T23:30:00Z')), 'Tue'); // BST already in force
  assert.equal(londonWeekday(at('2026-10-26T23:30:00Z')), 'Mon'); // back on GMT
  assert.equal(londonWeekday(at('2026-10-27T00:30:00Z')), 'Tue');
});

test('every weekday', () => {
  const expect = { Mon: false, Tue: true, Wed: true, Thu: true, Fri: false, Sat: false, Sun: false };
  for (let d = 0; d < 7; d++) {
    const date = new Date(Date.UTC(2026, 11, 14 + d, 12)); // Mon 14 Dec .. Sun 20 Dec
    const r = checkFreeze(date);
    assert.equal(r.blocked, expect[r.weekday], r.weekday);
  }
});

test('emergency-fix label overrides the freeze', () => {
  const wed = at('2026-12-16T10:00:00Z');
  assert.equal(checkFreeze(wed, []).blocked, true);
  assert.equal(checkFreeze(wed, ['documentation']).blocked, true);
  const r = checkFreeze(wed, ['emergency-fix']);
  assert.equal(r.frozen, true);
  assert.equal(r.blocked, false);
  assert.match(r.reason, /emergency-fix/);
});

test('label match is exact', () => {
  assert.equal(checkFreeze(at('2026-12-16T10:00:00Z'), ['Emergency-Fix', 'emergency fix']).blocked, true);
});
