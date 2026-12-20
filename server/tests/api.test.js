import 'dotenv/config';
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import Subscription from '../src/models/Subscription.js';

let server;
let baseUrl;
let mongoAvailable = false;

function buildTestUri() {
  const raw = process.env.MONGODB_URI;
  if (!raw) return null;
  // Use string replacement instead of new URL() so multi-host mongodb:// replica-set URIs work
  const match = raw.match(/^(mongodb(?:\+srv)?:\/\/[^/]+)(\/[^?]*)?(\?.*)?$/i);
  if (!match) return null;
  const [, origin, , query = ''] = match;
  return `${origin}/subledger_test${query}`;
}

before(async () => {
  const testUri = buildTestUri();
  if (!testUri) return;

  try {
    await mongoose.connect(testUri, { serverSelectionTimeoutMS: 10000 });
    mongoAvailable = true;
    await Subscription.deleteMany({});
    process.env.NODE_ENV = 'test';
    const app = createApp();
    server = app.listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;
  } catch {
    mongoAvailable = false;
  }
});

after(async () => {
  if (mongoAvailable) {
    await Subscription.deleteMany({});
    await mongoose.disconnect();
  }
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('API full lifecycle: health, CRUD, validation, summary, renew, delete', async (t) => {
  if (!mongoAvailable) {
    t.skip('MongoDB is not reachable via MONGODB_URI; skipping integration tests.');
    return;
  }

  // 1. Health endpoint
  const healthRes = await fetch(`${baseUrl}/api/health`);
  assert.equal(healthRes.status, 200);
  const health = await healthRes.json();
  assert.equal(health.status, 'ok');
  assert.equal(health.database, 'connected');

  // 2. Reject invalid subscription payload (negative amount + bad cycle)
  const badRes = await fetch(`${baseUrl}/api/subscriptions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: '',
      amount: -5,
      billingCycle: 'hourly',
      category: 'Entertainment',
      nextRenewalDate: 'not-a-date',
    }),
  });
  assert.equal(badRes.status, 400);
  const badBody = await badRes.json();
  assert.equal(badBody.error.message, 'Validation failed');
  assert.ok(Array.isArray(badBody.error.details));
  assert.ok(badBody.error.details.length >= 3);

  // 3. Create valid monthly subscription
  const tomorrow = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const createRes = await fetch(`${baseUrl}/api/subscriptions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Test Cloud Plan',
      vendor: 'CloudCo',
      amount: 20,
      currency: 'USD',
      billingCycle: 'monthly',
      category: 'Cloud & Dev',
      nextRenewalDate: tomorrow,
      websiteUrl: 'https://example.com',
    }),
  });
  assert.equal(createRes.status, 201);
  const { data: created } = await createRes.json();
  assert.equal(created.name, 'Test Cloud Plan');
  assert.equal(created.monthlyEquivalent, 20);
  assert.equal(created.yearlyEquivalent, 240);

  // 4. Create yearly subscription to verify normalization in summary
  const in10Days = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const yearlyRes = await fetch(`${baseUrl}/api/subscriptions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Annual Notes',
      amount: 120,
      currency: 'USD',
      billingCycle: 'yearly',
      category: 'Productivity',
      nextRenewalDate: in10Days,
    }),
  });
  assert.equal(yearlyRes.status, 201);

  // 5. List with search + filter
  const listRes = await fetch(`${baseUrl}/api/subscriptions?search=Cloud&category=Cloud+%26+Dev`);
  assert.equal(listRes.status, 200);
  const listBody = await listRes.json();
  assert.equal(listBody.data.length, 1);
  assert.equal(listBody.meta.total, 1);

  // 6. Summary normalization (20/mo + 120/yr = 30/mo, 360/yr)
  const summaryRes = await fetch(`${baseUrl}/api/subscriptions/summary`);
  assert.equal(summaryRes.status, 200);
  const { data: summary } = await summaryRes.json();
  assert.equal(summary.counts.active, 2);
  assert.equal(summary.monthlyTotal, 30);
  assert.equal(summary.yearlyTotal, 360);
  assert.equal(summary.categoryBreakdown.length, 2);

  // 7. Invalid ID format returns 400
  const invalidIdRes = await fetch(`${baseUrl}/api/subscriptions/not-an-id`);
  assert.equal(invalidIdRes.status, 400);

  // 8. Pause then renew advances date and reactivates
  const pauseRes = await fetch(`${baseUrl}/api/subscriptions/${created.id}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: 'paused' }),
  });
  assert.equal(pauseRes.status, 200);
  const { data: paused } = await pauseRes.json();
  assert.equal(paused.status, 'paused');

  const renewRes = await fetch(`${baseUrl}/api/subscriptions/${created.id}/renew`, {
    method: 'POST',
  });
  assert.equal(renewRes.status, 200);
  const { data: renewed } = await renewRes.json();
  assert.equal(renewed.status, 'active');
  assert.notEqual(
    renewed.nextRenewalDate.slice(0, 10),
    created.nextRenewalDate.slice(0, 10)
  );

  // 9. Update subscription
  const updateRes = await fetch(`${baseUrl}/api/subscriptions/${created.id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ amount: 25 }),
  });
  assert.equal(updateRes.status, 200);
  const { data: updated } = await updateRes.json();
  assert.equal(updated.amount, 25);

  // 10. Delete subscription and verify 404
  const deleteRes = await fetch(`${baseUrl}/api/subscriptions/${created.id}`, {
    method: 'DELETE',
  });
  assert.equal(deleteRes.status, 200);

  const afterDeleteRes = await fetch(`${baseUrl}/api/subscriptions/${created.id}`);
  assert.equal(afterDeleteRes.status, 404);

  // 11. Bulk CSV import endpoint (partial valid + invalid row reporting)
  const importRes = await fetch(`${baseUrl}/api/subscriptions/import`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      subscriptions: [
        {
          name: 'Imported Plan',
          vendor: 'ImportCo',
          amount: 15,
          currency: 'USD',
          billingCycle: 'monthly',
          category: 'Productivity',
          nextRenewalDate: tomorrow,
        },
        {
          name: 'Imported Plan',
          vendor: 'ImportCo',
          amount: 15,
          currency: 'USD',
          billingCycle: 'monthly',
          category: 'Productivity',
          nextRenewalDate: tomorrow,
        },
        {
          name: 'Broken Row',
          amount: -10,
          billingCycle: 'monthly',
          category: 'Other',
          nextRenewalDate: '2026-02-31',
        },
      ],
    }),
  });
  assert.equal(importRes.status, 201);
  const { data: importResult } = await importRes.json();
  assert.equal(importResult.insertedCount, 1);
  assert.equal(importResult.skippedCount, 2);
  assert.equal(importResult.errors[0].row, 2);
  assert.equal(importResult.errors[0].issues[0].field, 'duplicate');
  assert.equal(importResult.errors[1].row, 3);

  // Empty import payload rejected
  const emptyImportRes = await fetch(`${baseUrl}/api/subscriptions/import`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ subscriptions: [] }),
  });
  assert.equal(emptyImportRes.status, 400);

  // 12. Settings budget cap endpoints (GET, PUT, validation)
  const getSettingsRes = await fetch(`${baseUrl}/api/settings`);
  assert.equal(getSettingsRes.status, 200);

  const badBudgetRes = await fetch(`${baseUrl}/api/settings`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ monthlyBudget: -50 }),
  });
  assert.equal(badBudgetRes.status, 400);

  const putBudgetRes = await fetch(`${baseUrl}/api/settings`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ monthlyBudget: 350, budgetCurrency: 'USD' }),
  });
  assert.equal(putBudgetRes.status, 200);
  const { data: savedSettings } = await putBudgetRes.json();
  assert.equal(savedSettings.monthlyBudget, 350);
  assert.equal(savedSettings.budgetCurrency, 'USD');
});
