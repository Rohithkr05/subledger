import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceRenewalDate,
  daysUntil,
  escapeRegex,
  roundCurrency,
  startOfUtcDay,
  toMonthlyAmount,
  toYearlyAmount,
} from '../src/utils/billing.js';

test('toMonthlyAmount normalizes all supported billing cycles', () => {
  assert.equal(toMonthlyAmount(12, 'monthly'), 12);
  assert.equal(toMonthlyAmount(120, 'yearly'), 10);
  assert.equal(toMonthlyAmount(90, 'quarterly'), 30);
  assert.equal(toMonthlyAmount(10, 'weekly'), 43.33);
});

test('toYearlyAmount normalizes all supported billing cycles', () => {
  assert.equal(toYearlyAmount(10, 'monthly'), 120);
  assert.equal(toYearlyAmount(120, 'yearly'), 120);
  assert.equal(toYearlyAmount(25, 'quarterly'), 100);
  assert.equal(toYearlyAmount(10, 'weekly'), 520);
});

test('toMonthlyAmount and toYearlyAmount reject unsupported cycles', () => {
  assert.throws(() => toMonthlyAmount(10, 'daily'), /Unsupported billing cycle/);
  assert.throws(() => toYearlyAmount(10, 'biannual'), /Unsupported billing cycle/);
});

test('roundCurrency handles floating point precision cleanly', () => {
  assert.equal(roundCurrency(1.005), 1.01);
  assert.equal(roundCurrency(0.1 + 0.2), 0.3);
  assert.equal(roundCurrency(Number.NaN), 0);
});

test('daysUntil calculates positive, zero, and negative day offsets in UTC', () => {
  const ref = new Date('2026-12-20T18:30:00Z');
  assert.equal(daysUntil('2026-12-20T01:00:00Z', ref), 0);
  assert.equal(daysUntil('2026-12-25T00:00:00Z', ref), 5);
  assert.equal(daysUntil('2026-12-18T23:59:59Z', ref), -2);
});

test('advanceRenewalDate handles month-end clamping and leap years', () => {
  const jan31NonLeap = advanceRenewalDate('2027-01-31', 'monthly');
  assert.equal(jan31NonLeap.toISOString().slice(0, 10), '2027-02-28');

  const jan31Leap = advanceRenewalDate('2028-01-31', 'monthly');
  assert.equal(jan31Leap.toISOString().slice(0, 10), '2028-02-29');

  const quarterly = advanceRenewalDate('2026-11-30', 'quarterly');
  assert.equal(quarterly.toISOString().slice(0, 10), '2027-02-28');

  const weekly = advanceRenewalDate('2026-12-20', 'weekly');
  assert.equal(weekly.toISOString().slice(0, 10), '2026-12-27');

  const yearlyLeap = advanceRenewalDate('2028-02-29', 'yearly');
  assert.equal(yearlyLeap.toISOString().slice(0, 10), '2029-02-28');
});

test('startOfUtcDay strips time components', () => {
  const res = startOfUtcDay('2026-12-20T14:55:12.345Z');
  assert.equal(res.toISOString(), '2026-12-20T00:00:00.000Z');
});

test('escapeRegex neutralizes regex metacharacters', () => {
  const escaped = escapeRegex('Adobe (Pro)+ $50.00?');
  const re = new RegExp(escaped);
  assert.equal(re.test('Adobe (Pro)+ $50.00?'), true);
  assert.equal(re.test('Adobe Pro 5000'), false);
});

test('toMonthlyAmount and toYearlyAmount reject negative or non-finite amounts', () => {
  assert.throws(() => toMonthlyAmount(-10, 'monthly'), /non-negative finite/);
  assert.throws(() => toMonthlyAmount(Number.NaN, 'monthly'), /non-negative finite/);
  assert.throws(() => toYearlyAmount(-1, 'yearly'), /non-negative finite/);
  assert.throws(() => toYearlyAmount(Number.POSITIVE_INFINITY, 'yearly'), /non-negative finite/);
});

test('daysUntil and advanceRenewalDate consistently reject invalid dates', () => {
  assert.throws(() => startOfUtcDay('not-a-date'), /Invalid date/);
  assert.throws(() => daysUntil('not-a-date', '2026-12-20T00:00:00Z'), /Invalid date/);
  assert.throws(() => daysUntil('2026-12-20T00:00:00Z', 'bad-ref'), /Invalid date/);
  assert.throws(() => advanceRenewalDate('not-a-date', 'monthly'), /Invalid date/);
});

test('advanceRenewalDate documents expected drift on repeated month-end renewals', () => {
  const feb = advanceRenewalDate('2027-01-31', 'monthly');
  const mar = advanceRenewalDate(feb, 'monthly');
  assert.equal(feb.toISOString().slice(0, 10), '2027-02-28');
  assert.equal(mar.toISOString().slice(0, 10), '2027-03-28');
});

test('daysUntil stays accurate across UTC dates spanning DST transitions', () => {
  assert.equal(daysUntil('2026-03-10T00:00:00Z', '2026-03-07T00:00:00Z'), 3);
  assert.equal(daysUntil('2026-11-03T00:00:00Z', '2026-10-31T00:00:00Z'), 3);
});
