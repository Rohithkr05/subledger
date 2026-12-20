import { useState } from 'react';
import { Check, Pencil, X } from 'lucide-react';
import { formatCurrency } from '../utils/format.js';

export default function SummaryCards({ summary, settings, onSaveBudget, loading }) {
  const [editingBudget, setEditingBudget] = useState(false);
  const [budgetInput, setBudgetInput] = useState('');
  const [savingBudget, setSavingBudget] = useState(false);

  const currency = summary?.primaryCurrency || settings?.budgetCurrency || 'USD';
  const budgetCurrency = settings?.budgetCurrency || currency;
  const monthlySpend = summary?.monthlyTotal || 0;
  const monthlyBudget = Number(settings?.monthlyBudget) || 0;
  const hasBudget = monthlyBudget > 0;

  // Always compare the stored budget against active spend in the SAME currency
  const spendInBudgetCurrency =
    summary?.currencyTotals?.[budgetCurrency]?.monthly ??
    (budgetCurrency === currency ? monthlySpend : 0);
  const canCompareBudget =
    hasBudget &&
    (budgetCurrency === currency || Boolean(summary?.currencyTotals?.[budgetCurrency]));

  const utilization = canCompareBudget
    ? Math.round((spendInBudgetCurrency / monthlyBudget) * 100)
    : 0;
  const delta = monthlyBudget - spendInBudgetCurrency;
  const isOverBudget = canCompareBudget && delta < 0;

  const dueCount = (summary?.dueSoonCount || 0) + (summary?.overdueCount || 0);
  const hasOverdue = (summary?.overdueCount || 0) > 0;
  const otherCurrencies = Object.entries(summary?.currencyTotals || {})
    .filter(([code]) => code !== currency)
    .map(([code, totals]) => `${formatCurrency(totals.monthly, code)}`)
    .join(', ');

  function openBudgetEdit() {
    setBudgetInput(hasBudget ? String(monthlyBudget) : '');
    setEditingBudget(true);
  }

  async function handleBudgetSubmit(e) {
    e.preventDefault();
    const num = budgetInput.trim() === '' ? 0 : Number(budgetInput);
    if (!Number.isFinite(num) || num < 0 || num > 10000000) return;

    setSavingBudget(true);
    try {
      await onSaveBudget({ monthlyBudget: num, budgetCurrency });
      setEditingBudget(false);
    } finally {
      setSavingBudget(false);
    }
  }

  return (
    <section className="hero-ledger" aria-label="Recurring cashflow summary">
      <div className="hero-main">
        <span className="hero-kicker">Monthly Burn Rate</span>
        <div className="hero-figure">
          {loading ? '—' : formatCurrency(monthlySpend, currency)}
        </div>
        <div className="hero-sub">
          {summary?.hasMixedCurrencies
            ? `${currency} active plans · Also: ${otherCurrencies}/mo`
            : 'Normalized across active weekly, monthly, quarterly & annual plans'}
        </div>
      </div>

      <div className="hero-metrics">
        <div className="hero-stat">
          <span className="hero-stat-label">Annual Run-Rate</span>
          <div className="hero-stat-value">
            {loading ? '—' : formatCurrency(summary?.yearlyTotal || 0, currency)}
          </div>
          <span className="hero-stat-sub">
            {summary?.hasMixedCurrencies ? `${currency} (unconverted)` : '12-month projection'}
          </span>
        </div>

        <div className="hero-stat">
          <span className="hero-stat-label">Active Plans</span>
          <div className="hero-stat-value">
            {loading ? '—' : String(summary?.counts?.active ?? 0)}
          </div>
          <span className="hero-stat-sub">
            {summary?.counts?.paused ?? 0} paused · {summary?.counts?.cancelled ?? 0} cancelled
          </span>
        </div>

        <div className="hero-stat">
          <span className="hero-stat-label">Action Needed</span>
          <div className={`hero-stat-value ${hasOverdue ? 'is-alert' : ''}`}>
            {loading ? '—' : String(dueCount)}
          </div>
          <span className="hero-stat-sub">
            {hasOverdue
              ? `${summary.overdueCount} overdue · ${summary.dueSoonCount} due ≤7d`
              : `${summary?.dueSoonCount ?? 0} renewing within 7d`}
          </span>
        </div>
      </div>

      <div className="budget-strip">
        {editingBudget ? (
          <form className="budget-edit-form" onSubmit={handleBudgetSubmit}>
            <label htmlFor="monthly-budget-input" className="budget-label">
              Monthly Target ({budgetCurrency})
            </label>
            <input
              id="monthly-budget-input"
              name="monthlyBudget"
              type="number"
              min="0"
              step="1"
              placeholder="e.g., 300 (0 to clear)"
              value={budgetInput}
              onChange={(e) => setBudgetInput(e.target.value)}
              autoFocus
            />
            <button
              type="submit"
              className="budget-icon-btn confirm"
              disabled={savingBudget}
              aria-label="Save monthly budget"
            >
              <Check size={14} />
            </button>
            <button
              type="button"
              className="budget-icon-btn"
              onClick={() => setEditingBudget(false)}
              disabled={savingBudget}
              aria-label="Cancel budget edit"
            >
              <X size={14} />
            </button>
          </form>
        ) : (
          <>
            <div className="budget-top">
              <span className="budget-label">
                {hasBudget
                  ? `Monthly Budget · ${formatCurrency(monthlyBudget, budgetCurrency)}`
                  : 'Monthly Budget Cap'}
              </span>
              <div className="budget-top-right">
                {hasBudget && canCompareBudget && (
                  <span className={`budget-status ${isOverBudget ? 'over' : ''}`}>
                    {isOverBudget
                      ? `Over by ${formatCurrency(Math.abs(delta), budgetCurrency)} (${utilization}%)`
                      : `${formatCurrency(delta, budgetCurrency)} remaining (${utilization}%)`}
                  </span>
                )}
                {hasBudget && !canCompareBudget && (
                  <span className="budget-status">
                    No active {budgetCurrency} plans to compare
                  </span>
                )}
                <button
                  type="button"
                  className="budget-edit-btn"
                  onClick={openBudgetEdit}
                >
                  <Pencil size={12} />
                  <span>{hasBudget ? 'Edit' : 'Set target'}</span>
                </button>
              </div>
            </div>
            {canCompareBudget && (
              <div className="budget-track">
                <div
                  className={`budget-fill ${
                    isOverBudget ? 'over' : utilization >= 85 ? 'warn' : ''
                  }`}
                  style={{ width: `${Math.min(utilization, 100)}%` }}
                />
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
