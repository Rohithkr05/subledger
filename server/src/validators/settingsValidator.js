import { z } from 'zod';
import { CURRENCIES } from './subscriptionValidator.js';

export const updateSettingsSchema = z
  .object({
    monthlyBudget: z
      .number({ invalid_type_error: 'Monthly budget must be a valid number' })
      .finite('Monthly budget must be finite')
      .min(0, 'Monthly budget cannot be negative')
      .max(10000000, 'Monthly budget must be at most 10,000,000')
      .optional(),
    budgetCurrency: z
      .string()
      .trim()
      .transform((v) => v.toUpperCase())
      .pipe(z.enum(CURRENCIES, { errorMap: () => ({ message: 'Unsupported currency code' }) }))
      .optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one setting field must be provided',
  });
