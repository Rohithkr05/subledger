import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createSubscriptionSchema,
  updateSubscriptionSchema,
} from '../src/validators/subscriptionValidator.js';
import { errorHandler } from '../src/middleware/errorHandler.js';

function createMockRes() {
  return {
    headersSent: false,
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

test('isoDateSchema accepts strict ISO dates and rejects impossible or naive datetimes', () => {
  const validDate = createSubscriptionSchema.parse({
    name: 'Plan A',
    amount: 10,
    billingCycle: 'monthly',
    category: 'Utilities',
    nextRenewalDate: '2028-02-29',
  });
  assert.equal(validDate.nextRenewalDate.toISOString(), '2028-02-29T00:00:00.000Z');

  const validWithTz = createSubscriptionSchema.parse({
    name: 'Plan B',
    amount: 10,
    billingCycle: 'monthly',
    category: 'Utilities',
    nextRenewalDate: '2026-12-20T23:30:00+05:30',
  });
  assert.equal(validWithTz.nextRenewalDate.toISOString(), '2026-12-20T00:00:00.000Z');

  for (const bad of ['2026-02-31', '2027-02-29', '2026-12-20T23:30:00', 'Dec 20, 2026']) {
    assert.throws(() =>
      createSubscriptionSchema.parse({
        name: 'Bad Date',
        amount: 10,
        billingCycle: 'monthly',
        category: 'Utilities',
        nextRenewalDate: bad,
      })
    );
  }
});

test('updateSubscriptionSchema does not overwrite omitted fields with defaults', () => {
  const parsed = updateSubscriptionSchema.parse({ amount: 25 });
  assert.deepEqual(parsed, { amount: 25 });
  assert.equal('status' in parsed, false);
  assert.equal('currency' in parsed, false);
  assert.equal('notes' in parsed, false);

  assert.throws(() => updateSubscriptionSchema.parse({}), /At least one field/);
});

test('optionalUrlSchema rejects non-http protocols and embedded credentials', () => {
  assert.throws(() =>
    createSubscriptionSchema.parse({
      name: 'Unsafe URL',
      amount: 10,
      billingCycle: 'monthly',
      category: 'Other',
      nextRenewalDate: '2026-12-25',
      websiteUrl: 'javascript:alert(1)',
    })
  );

  assert.throws(() =>
    createSubscriptionSchema.parse({
      name: 'Cred URL',
      amount: 10,
      billingCycle: 'monthly',
      category: 'Other',
      nextRenewalDate: '2026-12-25',
      websiteUrl: 'https://user:pass@example.com',
    })
  );
});

test('errorHandler maps oversized JSON payload errors to 413 and respects headersSent', () => {
  const res = createMockRes();
  errorHandler({ type: 'entity.too.large', status: 413 }, {}, res, () => {});
  assert.equal(res.statusCode, 413);
  assert.equal(res.body.error.message, 'Request payload is too large');

  let nextCalled = false;
  const sentRes = { headersSent: true };
  errorHandler(new Error('late failure'), {}, sentRes, () => {
    nextCalled = true;
  });
  assert.equal(nextCalled, true);
});
