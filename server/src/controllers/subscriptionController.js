import mongoose from 'mongoose';
import Subscription from '../models/Subscription.js';
import { AppError } from '../middleware/errorHandler.js';
import {
  createSubscriptionSchema,
  updateSubscriptionSchema,
  updateStatusSchema,
  listQuerySchema,
} from '../validators/subscriptionValidator.js';
import {
  advanceRenewalDate,
  daysUntil,
  escapeRegex,
  roundCurrency,
  startOfUtcDay,
  toMonthlyAmount,
  toYearlyAmount,
} from '../utils/billing.js';

function assertValidObjectId(id) {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError('Invalid subscription ID format', 400);
  }
}

/**
 * GET /api/subscriptions
 * Supports search, filtering, sorting, and pagination.
 */
export async function listSubscriptions(req, res, next) {
  try {
    const query = listQuerySchema.parse(req.query);
    const filter = {};

    if (query.status && query.status !== 'all') {
      filter.status = query.status;
    }
    if (query.category && query.category !== 'all') {
      filter.category = query.category;
    }
    if (query.billingCycle && query.billingCycle !== 'all') {
      filter.billingCycle = query.billingCycle;
    }
    if (query.search) {
      const safe = new RegExp(escapeRegex(query.search), 'i');
      filter.$or = [{ name: safe }, { vendor: safe }, { notes: safe }, { paymentMethod: safe }];
    }
    if (query.dueWithinDays) {
      const end = startOfUtcDay(new Date());
      end.setUTCDate(end.getUTCDate() + query.dueWithinDays);
      end.setUTCHours(23, 59, 59, 999);
      filter.nextRenewalDate = { $lte: end };
      if (!filter.status) {
        filter.status = 'active';
      }
    }

    const sortDir = query.sortOrder === 'desc' ? -1 : 1;
    const sort = { [query.sortBy]: sortDir };
    const skip = (query.page - 1) * query.limit;

    const [items, total] = await Promise.all([
      Subscription.find(filter).sort(sort).skip(skip).limit(query.limit),
      Subscription.countDocuments(filter),
    ]);

    res.json({
      data: items,
      meta: {
        total,
        page: query.page,
        limit: query.limit,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Pure summary aggregator extracted from getSummary for deterministic unit testing.
 * Uses a single UTC reference date snapshot so boundary classifications stay consistent.
 */
export function buildSummary(all, referenceDate = new Date()) {
  const now = startOfUtcDay(referenceDate);
  const counts = { total: all.length, active: 0, paused: 0, cancelled: 0 };
  const currencyTotals = {};
  const upcomingByCurrency = {};
  const categoryMap = new Map();
  const upcomingNext7 = [];
  const upcomingNext30 = [];
  const overdue = [];

  for (const sub of all) {
    counts[sub.status] = (counts[sub.status] || 0) + 1;

    if (sub.status !== 'active') continue;

    const monthly = toMonthlyAmount(sub.amount, sub.billingCycle);
    const yearly = toYearlyAmount(sub.amount, sub.billingCycle);
    const currency = sub.currency || 'USD';

    if (!currencyTotals[currency]) {
      currencyTotals[currency] = { monthly: 0, yearly: 0, count: 0 };
    }
    currencyTotals[currency].monthly = roundCurrency(
      currencyTotals[currency].monthly + monthly
    );
    currencyTotals[currency].yearly = roundCurrency(
      currencyTotals[currency].yearly + yearly
    );
    currencyTotals[currency].count += 1;

    const days = daysUntil(sub.nextRenewalDate, now);
    const serialized = typeof sub.toJSON === 'function' ? { ...sub.toJSON(), daysUntilRenewal: days } : { ...sub, daysUntilRenewal: days };
    if (days < 0) {
      overdue.push(serialized);
    } else {
      if (days <= 7) upcomingNext7.push(serialized);
      if (days <= 30) {
        upcomingNext30.push(serialized);
        upcomingByCurrency[currency] = roundCurrency(
          (upcomingByCurrency[currency] || 0) + Number(sub.amount)
        );
      }
    }

    const existingCat = categoryMap.get(sub.category) || {
      category: sub.category,
      monthlyAmount: 0,
      yearlyAmount: 0,
      count: 0,
      currency,
    };
    existingCat.monthlyAmount = roundCurrency(existingCat.monthlyAmount + monthly);
    existingCat.yearlyAmount = roundCurrency(existingCat.yearlyAmount + yearly);
    existingCat.count += 1;
    categoryMap.set(sub.category, existingCat);
  }

  const currencyEntries = Object.entries(currencyTotals).sort(
    (a, b) => b[1].count - a[1].count
  );
  const hasMixedCurrencies = currencyEntries.length > 1;
  const primaryCurrency = currencyEntries[0]?.[0] || 'USD';

  // Report single aggregate totals scoped to primaryCurrency so distinct currencies
  // are never silently added together without exchange-rate conversion.
  const primaryMonthlyTotal = currencyTotals[primaryCurrency]?.monthly || 0;
  const primaryYearlyTotal = currencyTotals[primaryCurrency]?.yearly || 0;

  const totalCategoryMonthly = hasMixedCurrencies
    ? roundCurrency(
        Array.from(categoryMap.values()).reduce((sum, entry) => sum + entry.monthlyAmount, 0)
      )
    : primaryMonthlyTotal;

  const categoryBreakdown = Array.from(categoryMap.values())
    .map((entry) => ({
      ...entry,
      sharePercent:
        totalCategoryMonthly > 0
          ? roundCurrency((entry.monthlyAmount / totalCategoryMonthly) * 100)
          : 0,
    }))
    .sort((a, b) => b.monthlyAmount - a.monthlyAmount);

  const upcomingTotalNext30 = upcomingByCurrency[primaryCurrency] || 0;

  return {
    counts,
    primaryCurrency,
    monthlyTotal: primaryMonthlyTotal,
    yearlyTotal: primaryYearlyTotal,
    currencyTotals,
    hasMixedCurrencies,
    upcomingTotalNext30,
    upcomingByCurrency,
    dueSoonCount: upcomingNext7.length,
    overdueCount: overdue.length,
    overdue,
    upcomingNext7,
    upcomingNext30: upcomingNext30.slice(0, 6),
    categoryBreakdown,
  };
}

/**
 * GET /api/subscriptions/summary
 * Returns normalized monthly/yearly spend, status counts, category breakdown, and upcoming renewals.
 */
export async function getSummary(_req, res, next) {
  try {
    const all = await Subscription.find({}).sort({ nextRenewalDate: 1 });
    res.json({ data: buildSummary(all) });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/subscriptions/:id
 */
export async function getSubscriptionById(req, res, next) {
  try {
    assertValidObjectId(req.params.id);
    const sub = await Subscription.findById(req.params.id);
    if (!sub) {
      throw new AppError('Subscription not found', 404);
    }
    res.json({ data: sub });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/subscriptions
 */
export async function createSubscription(req, res, next) {
  try {
    const payload = createSubscriptionSchema.parse(req.body);
    const created = await Subscription.create(payload);
    res.status(201).json({ data: created });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/subscriptions/import
 * Bulk-validates and imports subscriptions (max 200 rows per request).
 * Valid rows are inserted; invalid rows are returned with row-level error details.
 */
export async function importSubscriptions(req, res, next) {
  try {
    const rows = req.body?.subscriptions;
    if (!Array.isArray(rows) || rows.length === 0) {
      throw new AppError('Provide a non-empty "subscriptions" array to import', 400);
    }
    if (rows.length > 200) {
      throw new AppError('Import limit is 200 subscriptions per upload', 400);
    }

    const validDocs = [];
    const errors = [];
    const seenKeys = new Set();

    rows.forEach((row, index) => {
      const parsed = createSubscriptionSchema.safeParse(row);
      if (!parsed.success) {
        errors.push({
          row: index + 1,
          name: typeof row?.name === 'string' && row.name.trim() ? row.name.trim() : '(unnamed)',
          issues: parsed.error.issues.map((issue) => ({
            field: issue.path.join('.') || 'row',
            message: issue.message,
          })),
        });
        return;
      }

      const dedupeKey = `${parsed.data.name.toLowerCase()}|${parsed.data.billingCycle}|${parsed.data.nextRenewalDate
        .toISOString()
        .slice(0, 10)}`;
      if (seenKeys.has(dedupeKey)) {
        errors.push({
          row: index + 1,
          name: parsed.data.name,
          issues: [
            {
              field: 'duplicate',
              message: 'Duplicate row in this import batch (same name, cycle, and renewal date)',
            },
          ],
        });
        return;
      }

      seenKeys.add(dedupeKey);
      validDocs.push(parsed.data);
    });

    if (validDocs.length === 0) {
      throw new AppError('No valid subscriptions found to import', 400, errors);
    }

    let inserted = [];
    try {
      inserted = await Subscription.insertMany(validDocs, { ordered: false });
    } catch (insertErr) {
      // Report partial success accurately if MongoDB rejects a subset during unordered insert
      if (Array.isArray(insertErr.insertedDocs) && insertErr.insertedDocs.length > 0) {
        inserted = insertErr.insertedDocs;
        errors.push({
          row: 0,
          name: 'Database write',
          issues: [
            {
              field: 'insert',
              message: `Partial insert: ${inserted.length} saved before database write error (${insertErr.message}).`,
            },
          ],
        });
      } else {
        throw insertErr;
      }
    }

    res.status(201).json({
      data: {
        insertedCount: inserted.length,
        skippedCount: errors.length,
        errors,
        inserted,
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * PUT /api/subscriptions/:id
 */
export async function updateSubscription(req, res, next) {
  try {
    assertValidObjectId(req.params.id);
    const payload = updateSubscriptionSchema.parse(req.body);
    const updated = await Subscription.findByIdAndUpdate(req.params.id, payload, {
      new: true,
      runValidators: true,
    });
    if (!updated) {
      throw new AppError('Subscription not found', 404);
    }
    res.json({ data: updated });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/subscriptions/:id/status
 */
export async function updateSubscriptionStatus(req, res, next) {
  try {
    assertValidObjectId(req.params.id);
    const { status } = updateStatusSchema.parse(req.body);
    const updated = await Subscription.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true, runValidators: true }
    );
    if (!updated) {
      throw new AppError('Subscription not found', 404);
    }
    res.json({ data: updated });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/subscriptions/:id/renew
 * Advances nextRenewalDate forward by one billing cycle and sets status to active.
 */
export async function renewSubscription(req, res, next) {
  try {
    assertValidObjectId(req.params.id);
    const sub = await Subscription.findById(req.params.id);
    if (!sub) {
      throw new AppError('Subscription not found', 404);
    }

    const baseDate =
      daysUntil(sub.nextRenewalDate) < 0 ? new Date() : sub.nextRenewalDate;
    sub.nextRenewalDate = advanceRenewalDate(baseDate, sub.billingCycle);
    if (sub.status === 'paused') {
      sub.status = 'active';
    }
    await sub.save();

    res.json({ data: sub });
  } catch (err) {
    next(err);
  }
}

/**
 * DELETE /api/subscriptions/:id
 */
export async function deleteSubscription(req, res, next) {
  try {
    assertValidObjectId(req.params.id);
    const deleted = await Subscription.findByIdAndDelete(req.params.id);
    if (!deleted) {
      throw new AppError('Subscription not found', 404);
    }
    res.json({ data: { id: deleted.id, deleted: true } });
  } catch (err) {
    next(err);
  }
}
