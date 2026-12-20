/**
 * Pure billing and date calculation utilities for recurring subscriptions.
 * Kept framework-agnostic so they are easy to unit-test and reuse.
 */

export const BILLING_CYCLES = ['weekly', 'monthly', 'quarterly', 'yearly'];
export const SUBSCRIPTION_STATUSES = ['active', 'paused', 'cancelled'];
export const SUBSCRIPTION_CATEGORIES = [
  'Entertainment',
  'Productivity',
  'Cloud & Dev',
  'Health',
  'Utilities',
  'Finance',
  'Other',
];

const MONTHLY_MULTIPLIERS = {
  weekly: 52 / 12,
  monthly: 1,
  quarterly: 1 / 3,
  yearly: 1 / 12,
};

/**
 * Round a numeric value to 2 decimal places safely.
 */
export function roundCurrency(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.round((num + Number.EPSILON) * 100) / 100;
}

function normalizeValidAmount(amount) {
  const num = Number(amount);
  if (!Number.isFinite(num) || num < 0) {
    throw new Error('Amount must be a non-negative finite number');
  }
  return num;
}

/**
 * Convert an amount on any supported billing cycle to its monthly equivalent.
 */
export function toMonthlyAmount(amount, billingCycle) {
  const multiplier = MONTHLY_MULTIPLIERS[billingCycle];
  if (!multiplier) {
    throw new Error(`Unsupported billing cycle: ${billingCycle}`);
  }
  return roundCurrency(normalizeValidAmount(amount) * multiplier);
}

/**
 * Convert an amount on any supported billing cycle to its annual equivalent.
 */
export function toYearlyAmount(amount, billingCycle) {
  const numericAmount = normalizeValidAmount(amount);
  switch (billingCycle) {
    case 'weekly':
      return roundCurrency(numericAmount * 52);
    case 'monthly':
      return roundCurrency(numericAmount * 12);
    case 'quarterly':
      return roundCurrency(numericAmount * 4);
    case 'yearly':
      return roundCurrency(numericAmount);
    default:
      throw new Error(`Unsupported billing cycle: ${billingCycle}`);
  }
}

/**
 * Return a UTC midnight Date for consistent day-diff calculations across timezones.
 * Throws if the input cannot be parsed as a valid date.
 */
export function startOfUtcDay(dateInput) {
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) {
    throw new Error('Invalid date supplied');
  }
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

/**
 * Calculate whole days from referenceDate (defaults to today UTC) to targetDate.
 * Negative values indicate overdue dates.
 */
export function daysUntil(targetDate, referenceDate = new Date()) {
  const target = startOfUtcDay(targetDate);
  const ref = startOfUtcDay(referenceDate);
  const msPerDay = 24 * 60 * 60 * 1000;
  return Math.round((target.getTime() - ref.getTime()) / msPerDay);
}

/**
 * Add months in UTC while clamping end-of-month dates (e.g., Jan 31 + 1 month -> Feb 28/29).
 */
function addMonthsUtc(date, monthsToAdd) {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth();
  const day = date.getUTCDate();

  const targetMonthIndex = month + monthsToAdd;
  const targetYear = year + Math.floor(targetMonthIndex / 12);
  const normalizedMonth = ((targetMonthIndex % 12) + 12) % 12;

  const lastDayOfTargetMonth = new Date(
    Date.UTC(targetYear, normalizedMonth + 1, 0)
  ).getUTCDate();

  const clampedDay = Math.min(day, lastDayOfTargetMonth);
  return new Date(Date.UTC(targetYear, normalizedMonth, clampedDay));
}

/**
 * Compute the next renewal date after advancing by one billing cycle.
 */
export function advanceRenewalDate(currentDate, billingCycle) {
  const date = startOfUtcDay(currentDate);

  switch (billingCycle) {
    case 'weekly': {
      const next = new Date(date.getTime());
      next.setUTCDate(next.getUTCDate() + 7);
      return next;
    }
    case 'monthly':
      return addMonthsUtc(date, 1);
    case 'quarterly':
      return addMonthsUtc(date, 3);
    case 'yearly':
      return addMonthsUtc(date, 12);
    default:
      throw new Error(`Unsupported billing cycle: ${billingCycle}`);
  }
}

/**
 * Escape special regex characters so user search strings cannot cause regex errors or ReDoS.
 */
export function escapeRegex(input) {
  return String(input).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
