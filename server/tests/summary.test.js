import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSummary } from '../src/controllers/subscriptionController.js';

test('buildSummary excludes paused/cancelled from spend and uses one UTC date snapshot', () => {
  const ref = new Date('2026-12-20T23:59:50Z');
  const summary = buildSummary(
    [
      {
        id: '1',
        name: 'Active Overdue',
        amount: 10,
        currency: 'USD',
        billingCycle: 'monthly',
        category: 'Cloud & Dev',
        nextRenewalDate: '2026-12-19T00:00:00Z',
        status: 'active',
      },
      {
        id: '2',
        name: 'Active Due Today',
        amount: 20,
        currency: 'USD',
        billingCycle: 'monthly',
        category: 'Entertainment',
        nextRenewalDate: '2026-12-20T00:00:00Z',
        status: 'active',
      },
      {
        id: '3',
        name: 'Paused Plan',
        amount: 50,
        currency: 'USD',
        billingCycle: 'monthly',
        category: 'Productivity',
        nextRenewalDate: '2026-12-18T00:00:00Z',
        status: 'paused',
      },
      {
        id: '4',
        name: 'Cancelled Plan',
        amount: 100,
        currency: 'USD',
        billingCycle: 'monthly',
        category: 'Other',
        nextRenewalDate: '2026-12-21T00:00:00Z',
        status: 'cancelled',
      },
    ],
    ref
  );

  assert.deepEqual(summary.counts, { total: 4, active: 2, paused: 1, cancelled: 1 });
  assert.equal(summary.monthlyTotal, 30);
  assert.equal(summary.yearlyTotal, 360);
  assert.equal(summary.overdueCount, 1);
  assert.equal(summary.dueSoonCount, 1);
  assert.equal(summary.upcomingByCurrency.USD, 20);
});

test('buildSummary keeps mixed currencies separated instead of silently adding them', () => {
  const ref = new Date('2026-12-20T00:00:00Z');
  const summary = buildSummary(
    [
      {
        id: '1',
        name: 'USD App 1',
        amount: 10,
        currency: 'USD',
        billingCycle: 'monthly',
        category: 'Productivity',
        nextRenewalDate: '2026-12-25T00:00:00Z',
        status: 'active',
      },
      {
        id: '2',
        name: 'USD App 2',
        amount: 20,
        currency: 'USD',
        billingCycle: 'monthly',
        category: 'Cloud & Dev',
        nextRenewalDate: '2026-12-26T00:00:00Z',
        status: 'active',
      },
      {
        id: '3',
        name: 'INR Streaming',
        amount: 500,
        currency: 'INR',
        billingCycle: 'monthly',
        category: 'Entertainment',
        nextRenewalDate: '2026-12-27T00:00:00Z',
        status: 'active',
      },
    ],
    ref
  );

  assert.equal(summary.hasMixedCurrencies, true);
  assert.equal(summary.primaryCurrency, 'USD');
  assert.equal(summary.monthlyTotal, 30); // USD only, NOT 530!
  assert.equal(summary.currencyTotals.INR.monthly, 500);
  assert.equal(summary.upcomingTotalNext30, 30);
  assert.deepEqual(summary.upcomingByCurrency, { USD: 30, INR: 500 });
});
