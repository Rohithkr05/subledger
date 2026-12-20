import { RefreshCw } from 'lucide-react';
import { formatCurrency, getRenewalBadge } from '../utils/format.js';

function getDateTileParts(dateString) {
  const d = new Date(dateString);
  if (Number.isNaN(d.getTime())) return { month: '—', day: '—' };
  const month = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    timeZone: 'UTC',
  }).format(d);
  const day = String(d.getUTCDate()).padStart(2, '0');
  return { month, day };
}

export default function UpcomingRenewals({ summary, loading, onRenew, busyId, showAll = false }) {
  const overdue = summary?.overdue || [];
  const upcoming = summary?.upcomingNext30 || [];
  const combined = [...overdue, ...upcoming];
  const items = showAll ? combined : combined.slice(0, 5);

  return (
    <section className="sheet" aria-label="Upcoming renewals">
      <div className="sheet-header">
        <div>
          <h3>Renewal Timeline</h3>
          <p className="sheet-subtitle">
            {overdue.length > 0
              ? 'Overdue & scheduled renewals (next 30 days)'
              : 'Scheduled charges over the next 30 days'}
          </p>
        </div>
        {summary?.upcomingByCurrency &&
          Object.keys(summary.upcomingByCurrency).length > 0 && (
            <span className="sheet-tag">
              {Object.entries(summary.upcomingByCurrency)
                .map(([code, amount]) => formatCurrency(amount, code))
                .join(' + ')}{' '}
              next 30d
            </span>
          )}
      </div>

      {loading ? (
        <div className="empty-mini">Loading timeline...</div>
      ) : items.length === 0 ? (
        <div className="empty-mini">
          No renewals due in the next 30 days. Everything is current.
        </div>
      ) : (
        <ul className="timeline-list">
          {items.map((sub) => {
            const badge = getRenewalBadge(sub.daysUntilRenewal, sub.status);
            const tile = getDateTileParts(sub.nextRenewalDate);
            const isBusy = busyId === sub.id;
            const tileClass =
              badge.tone === 'danger'
                ? 'is-danger'
                : badge.tone === 'amber'
                ? 'is-amber'
                : '';

            return (
              <li key={sub.id} className="timeline-item">
                <div className={`date-tile ${tileClass}`} aria-hidden="true">
                  <span className="date-month">{tile.month}</span>
                  <span className="date-day">{tile.day}</span>
                </div>

                <div className="timeline-info">
                  <div className="timeline-name-row">
                    <strong>{sub.name}</strong>
                    <span className={`badge badge-${badge.tone}`}>{badge.label}</span>
                  </div>
                  <div className="timeline-meta">
                    {sub.vendor || sub.category}
                    {sub.paymentMethod ? ` · ${sub.paymentMethod}` : ''}
                  </div>
                </div>

                <div className="timeline-right">
                  <span className="timeline-amount">
                    {formatCurrency(sub.amount, sub.currency)}
                  </span>
                  <button
                    type="button"
                    className="btn-chip-action"
                    onClick={() => onRenew(sub)}
                    disabled={isBusy}
                    title="Mark renewed and advance next renewal date"
                  >
                    <RefreshCw size={11} className={isBusy ? 'spin' : ''} />
                    <span>Renew</span>
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
