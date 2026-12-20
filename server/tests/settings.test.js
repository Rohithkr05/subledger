import test from 'node:test';
import assert from 'node:assert/strict';
import { updateSettingsSchema } from '../src/validators/settingsValidator.js';

test('updateSettingsSchema rejects coerced non-numbers, empty strings, and unknown keys', () => {
  for (const invalid of [null, false, true, '', '300', Number.NaN, -1]) {
    assert.throws(() => updateSettingsSchema.parse({ monthlyBudget: invalid }));
  }

  assert.throws(() =>
    updateSettingsSchema.parse({ monthlyBudget: 300, budgetCurrenc: 'USD' })
  );

  assert.throws(() => updateSettingsSchema.parse({}), /At least one setting/);

  assert.deepEqual(
    updateSettingsSchema.parse({ monthlyBudget: 0, budgetCurrency: 'inr' }),
    { monthlyBudget: 0, budgetCurrency: 'INR' }
  );
});
