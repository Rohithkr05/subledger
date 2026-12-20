import { z } from 'zod';
import {
  BILLING_CYCLES,
  SUBSCRIPTION_CATEGORIES,
  SUBSCRIPTION_STATUSES,
  startOfUtcDay,
} from '../utils/billing.js';

export const CURRENCIES = ['USD', 'INR', 'EUR', 'GBP', 'CAD', 'AUD'];

const DATE_ONLY_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_DATETIME_WITH_TZ_REGEX =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/;

function isValidCalendarDate(year, month, day) {
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const candidate = new Date(Date.UTC(year, month - 1, day));
  return (
    candidate.getUTCFullYear() === year &&
    candidate.getUTCMonth() === month - 1 &&
    candidate.getUTCDate() === day
  );
}

const optionalUrlBase = z
  .string()
  .trim()
  .max(250, 'Website URL must be at most 250 characters')
  .refine(
    (value) => {
      if (!value) return true;
      try {
        const parsed = new URL(value);
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
          return false;
        }
        return !parsed.username && !parsed.password;
      } catch {
        return false;
      }
    },
    { message: 'Website URL must be a valid http(s) URL without credentials' }
  );

const isoDateSchema = z
  .string({ required_error: 'Next renewal date is required' })
  .trim()
  .min(1, 'Next renewal date is required')
  .refine(
    (value) => {
      const dateMatch = DATE_ONLY_REGEX.exec(value);
      if (dateMatch) {
        return isValidCalendarDate(
          Number(dateMatch[1]),
          Number(dateMatch[2]),
          Number(dateMatch[3])
        );
      }
      if (ISO_DATETIME_WITH_TZ_REGEX.test(value)) {
        const datePart = value.slice(0, 10).split('-').map(Number);
        if (!isValidCalendarDate(datePart[0], datePart[1], datePart[2])) {
          return false;
        }
        return !Number.isNaN(new Date(value).getTime());
      }
      return false;
    },
    {
      message:
        'Next renewal date must be a valid ISO date (YYYY-MM-DD) or ISO timestamp with timezone (Z or ±HH:MM)',
    }
  )
  .transform((value) => startOfUtcDay(value));

const baseSubscriptionFields = {
  name: z
    .string({ required_error: 'Subscription name is required' })
    .trim()
    .min(1, 'Subscription name is required')
    .max(80, 'Subscription name must be at most 80 characters'),
  vendor: z
    .string()
    .trim()
    .max(80, 'Vendor name must be at most 80 characters'),
  amount: z.coerce
    .number({ invalid_type_error: 'Amount must be a valid number' })
    .finite('Amount must be a finite number')
    .positive('Amount must be greater than 0')
    .max(1000000, 'Amount must be less than or equal to 1,000,000'),
  currency: z
    .string()
    .trim()
    .transform((v) => v.toUpperCase())
    .pipe(z.enum(CURRENCIES, { errorMap: () => ({ message: 'Unsupported currency code' }) })),
  billingCycle: z.enum(BILLING_CYCLES, {
    errorMap: () => ({
      message: 'Billing cycle must be weekly, monthly, quarterly, or yearly',
    }),
  }),
  category: z.enum(SUBSCRIPTION_CATEGORIES, {
    errorMap: () => ({ message: 'Invalid subscription category' }),
  }),
  nextRenewalDate: isoDateSchema,
  status: z.enum(SUBSCRIPTION_STATUSES, {
    errorMap: () => ({ message: 'Status must be active, paused, or cancelled' }),
  }),
  autoRenew: z.boolean(),
  paymentMethod: z
    .string()
    .trim()
    .max(60, 'Payment method must be at most 60 characters'),
  websiteUrl: optionalUrlBase,
  notes: z
    .string()
    .trim()
    .max(500, 'Notes must be at most 500 characters'),
};

export const createSubscriptionSchema = z.object({
  ...baseSubscriptionFields,
  vendor: baseSubscriptionFields.vendor.optional().default(''),
  currency: baseSubscriptionFields.currency.optional().default('USD'),
  status: baseSubscriptionFields.status.optional().default('active'),
  autoRenew: baseSubscriptionFields.autoRenew.optional().default(true),
  paymentMethod: baseSubscriptionFields.paymentMethod.optional().default(''),
  websiteUrl: baseSubscriptionFields.websiteUrl.optional().default(''),
  notes: baseSubscriptionFields.notes.optional().default(''),
});

// Derived from baseSubscriptionFields (without .default()) so partial updates
// never silently overwrite omitted fields back to defaults.
export const updateSubscriptionSchema = z
  .object(baseSubscriptionFields)
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

export const updateStatusSchema = z.object({
  status: baseSubscriptionFields.status,
});

export const listQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  status: z.enum([...SUBSCRIPTION_STATUSES, 'all']).optional(),
  category: z.enum([...SUBSCRIPTION_CATEGORIES, 'all']).optional(),
  billingCycle: z.enum([...BILLING_CYCLES, 'all']).optional(),
  dueWithinDays: z.coerce.number().int().min(1).max(365).optional(),
  sortBy: z
    .enum(['nextRenewalDate', 'amount', 'name', 'createdAt'])
    .optional()
    .default('nextRenewalDate'),
  sortOrder: z.enum(['asc', 'desc']).optional().default('asc'),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(50),
});
