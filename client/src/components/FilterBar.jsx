import { Search, X } from 'lucide-react';
import {
  BILLING_CYCLES,
  SUBSCRIPTION_CATEGORIES,
  SUBSCRIPTION_STATUSES,
} from '../utils/format.js';

export default function FilterBar({ filters, onChange, onReset, totalCount }) {
  const hasActiveFilters =
    Boolean(filters.search) ||
    filters.status !== 'all' ||
    filters.category !== 'all' ||
    filters.billingCycle !== 'all' ||
    filters.dueWithinDays !== 'all';

  return (
    <div className="filter-bar">
      <div className="search-field">
        <Search size={15} className="search-icon" aria-hidden="true" />
        <input
          id="filter-search"
          name="search"
          type="search"
          placeholder="Search name, vendor, card, or notes..."
          value={filters.search}
          onChange={(e) => onChange({ search: e.target.value })}
          aria-label="Search subscriptions"
        />
        {filters.search && (
          <button
            type="button"
            className="search-clear"
            onClick={() => onChange({ search: '' })}
            aria-label="Clear search"
          >
            <X size={14} />
          </button>
        )}
      </div>

      <div className="filter-controls">
        <select
          id="filter-status"
          name="status"
          value={filters.status}
          onChange={(e) => onChange({ status: e.target.value })}
          aria-label="Filter by status"
        >
          <option value="all">All statuses</option>
          {SUBSCRIPTION_STATUSES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>

        <select
          id="filter-category"
          name="category"
          value={filters.category}
          onChange={(e) => onChange({ category: e.target.value })}
          aria-label="Filter by category"
        >
          <option value="all">All categories</option>
          {SUBSCRIPTION_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          id="filter-cycle"
          name="billingCycle"
          value={filters.billingCycle}
          onChange={(e) => onChange({ billingCycle: e.target.value })}
          aria-label="Filter by billing cycle"
        >
          <option value="all">All cycles</option>
          {BILLING_CYCLES.map((b) => (
            <option key={b.value} value={b.value}>
              {b.label}
            </option>
          ))}
        </select>

        <select
          id="filter-due"
          name="dueWithinDays"
          value={filters.dueWithinDays}
          onChange={(e) => onChange({ dueWithinDays: e.target.value })}
          aria-label="Filter by due window"
        >
          <option value="all">Any due date</option>
          <option value="7">Due in 7 days</option>
          <option value="30">Due in 30 days</option>
        </select>

        <select
          id="filter-sort"
          name="sort"
          value={`${filters.sortBy}:${filters.sortOrder}`}
          onChange={(e) => {
            const [sortBy, sortOrder] = e.target.value.split(':');
            onChange({ sortBy, sortOrder });
          }}
          aria-label="Sort subscriptions"
        >
          <option value="nextRenewalDate:asc">Renewal: soonest</option>
          <option value="nextRenewalDate:desc">Renewal: latest</option>
          <option value="amount:desc">Cost: high to low</option>
          <option value="amount:asc">Cost: low to high</option>
          <option value="name:asc">Name: A to Z</option>
          <option value="createdAt:desc">Recently added</option>
        </select>

        {hasActiveFilters && (
          <button type="button" className="btn btn-ghost" onClick={onReset}>
            Clear
          </button>
        )}
      </div>

      <span className="filter-count" aria-live="polite">
        {totalCount} {totalCount === 1 ? 'entry' : 'entries'}
      </span>
    </div>
  );
}
