import {
  ExternalLink,
  Pause,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import {
  CATEGORY_COLORS,
  cycleShortLabel,
  formatCurrency,
  formatDate,
  getRenewalBadge,
} from '../utils/format.js';

export default function SubscriptionTable({
  items,
  loading,
  busyId,
  hasFilters,
  onAdd,
  onEdit,
  onDelete,
  onToggleStatus,
  onRenew,
}) {
  if (loading) {
    return (
      <div className="table-empty">
        <div className="spinner" aria-hidden="true" />
        <p>Loading ledger entries...</p>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="table-empty">
        <h3>{hasFilters ? 'No matching entries' : 'Your ledger is empty'}</h3>
        <p>
          {hasFilters
            ? 'Try widening your search or clearing active filters.'
            : 'Log your first recurring expense to track renewal dates and monthly burn.'}
        </p>
        {!hasFilters && (
          <button type="button" className="btn btn-primary" onClick={onAdd}>
            <Plus size={16} />
            <span>Add First Subscription</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="table-wrap">
      <table className="sub-table">
        <thead>
          <tr>
            <th>Entry / Vendor</th>
            <th>Category</th>
            <th className="num">Amount</th>
            <th className="num">Monthly Eq.</th>
            <th>Next Charge</th>
            <th>Status</th>
            <th className="actions-col">Actions</th>
          </tr>
        </thead>
        <tbody>
          {items.map((sub) => {
            const color = CATEGORY_COLORS[sub.category] || '#6b655b';
            const badge = getRenewalBadge(sub.daysUntilRenewal, sub.status);
            const isBusy = busyId === sub.id;

            return (
              <tr key={sub.id} className={sub.status !== 'active' ? 'row-muted' : ''}>
                <td>
                  <div className="sub-title-cell">
                    <span
                      className="sub-stamp"
                      style={{ backgroundColor: `${color}18`, color }}
                      aria-hidden="true"
                    >
                      {sub.name.slice(0, 2).toUpperCase()}
                    </span>
                    <div>
                      <div className="sub-name-line">
                        <strong>{sub.name}</strong>
                        {sub.websiteUrl && (
                          <a
                            href={sub.websiteUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="ext-link"
                            title="Open website"
                            aria-label={`Open ${sub.name} website`}
                          >
                            <ExternalLink size={12} />
                          </a>
                        )}
                      </div>
                      <div className="sub-secondary">
                        {sub.vendor || 'No vendor'}
                        {sub.paymentMethod ? ` · ${sub.paymentMethod}` : ''}
                      </div>
                    </div>
                  </div>
                </td>
                <td>
                  <span className="cat-pill">
                    <span className="cat-swatch" style={{ backgroundColor: color }} />
                    {sub.category}
                  </span>
                </td>
                <td className="num">
                  <strong>{formatCurrency(sub.amount, sub.currency)}</strong>
                  <span className="cycle-tag">{cycleShortLabel(sub.billingCycle)}</span>
                </td>
                <td className="num muted-text">
                  {formatCurrency(sub.monthlyEquivalent, sub.currency)}
                </td>
                <td>
                  <div className="renewal-cell">
                    <span>{formatDate(sub.nextRenewalDate)}</span>
                    <span className={`badge badge-${badge.tone}`}>{badge.label}</span>
                  </div>
                </td>
                <td>
                  <span className={`status-pill status-${sub.status}`}>
                    {sub.status}
                  </span>
                </td>
                <td>
                  <div className="row-actions">
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => onRenew(sub)}
                      disabled={isBusy}
                      title="Mark renewed (+1 cycle)"
                      aria-label={`Renew ${sub.name}`}
                    >
                      <RefreshCw size={15} className={isBusy ? 'spin' : ''} />
                    </button>
                    {sub.status !== 'cancelled' && (
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() =>
                          onToggleStatus(
                            sub,
                            sub.status === 'active' ? 'paused' : 'active'
                          )
                        }
                        disabled={isBusy}
                        title={
                          sub.status === 'active'
                            ? 'Pause subscription'
                            : 'Resume subscription'
                        }
                        aria-label={
                          sub.status === 'active'
                            ? `Pause ${sub.name}`
                            : `Resume ${sub.name}`
                        }
                      >
                        {sub.status === 'active' ? <Pause size={15} /> : <Play size={15} />}
                      </button>
                    )}
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => onEdit(sub)}
                      disabled={isBusy}
                      title="Edit subscription"
                      aria-label={`Edit ${sub.name}`}
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn danger"
                      onClick={() => onDelete(sub)}
                      disabled={isBusy}
                      title="Delete subscription"
                      aria-label={`Delete ${sub.name}`}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
