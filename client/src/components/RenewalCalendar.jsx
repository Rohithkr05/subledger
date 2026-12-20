import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { CATEGORY_COLORS, formatCurrency } from '../utils/format.js';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function RenewalCalendar({ subscriptions, onSelectSubscription }) {
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return { year: now.getUTCFullYear(), month: now.getUTCMonth() };
  });

  const { year, month } = cursor;

  const monthLabel = useMemo(
    () =>
      new Intl.DateTimeFormat('en-US', {
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
      }).format(new Date(Date.UTC(year, month, 1))),
    [year, month]
  );

  const calendarData = useMemo(() => {
    const firstWeekday = new Date(Date.UTC(year, month, 1)).getUTCDay();
    const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    const today = new Date();
    const todayKey = `${today.getUTCFullYear()}-${today.getUTCMonth()}-${today.getUTCDate()}`;

    const byDay = new Map();
    const totalsByCurrency = {};

    for (const sub of subscriptions) {
      if (sub.status === 'cancelled') continue;
      const d = new Date(sub.nextRenewalDate);
      if (Number.isNaN(d.getTime())) continue;
      if (d.getUTCFullYear() === year && d.getUTCMonth() === month) {
        const day = d.getUTCDate();
        if (!byDay.has(day)) byDay.set(day, []);
        byDay.get(day).push(sub);
        if (sub.status === 'active') {
          const code = sub.currency || 'USD';
          totalsByCurrency[code] = Math.round(((totalsByCurrency[code] || 0) + (Number(sub.amount) || 0)) * 100) / 100;
        }
      }
    }

    const cells = [];
    for (let i = 0; i < firstWeekday; i += 1) {
      cells.push({ empty: true, key: `pad-start-${i}` });
    }
    for (let day = 1; day <= daysInMonth; day += 1) {
      const key = `${year}-${month}-${day}`;
      cells.push({
        empty: false,
        key,
        day,
        isToday: key === todayKey,
        items: byDay.get(day) || [],
      });
    }

    return { cells, totalsByCurrency };
  }, [subscriptions, year, month]);

  function shiftMonth(delta) {
    setCursor((prev) => {
      const nextDate = new Date(Date.UTC(prev.year, prev.month + delta, 1));
      return { year: nextDate.getUTCFullYear(), month: nextDate.getUTCMonth() };
    });
  }

  function jumpToday() {
    const now = new Date();
    setCursor({ year: now.getUTCFullYear(), month: now.getUTCMonth() });
  }

  return (
    <section className="sheet" aria-label="Renewal calendar">
      <div className="sheet-header">
        <div>
          <h3>{monthLabel}</h3>
          <p className="sheet-subtitle">
            Scheduled active &amp; paused charges — click any chip to edit
          </p>
        </div>

        <div className="calendar-controls">
          {Object.keys(calendarData.totalsByCurrency).length > 0 && (
            <span className="sheet-tag">
              {Object.entries(calendarData.totalsByCurrency)
                .map(([code, amount]) => formatCurrency(amount, code))
                .join(' + ')}{' '}
              due
            </span>
          )}
          <div className="cal-btn-group">
            <button
              type="button"
              className="icon-btn"
              onClick={() => shiftMonth(-1)}
              aria-label="Previous month"
            >
              <ChevronLeft size={16} />
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={jumpToday}>
              Today
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={() => shiftMonth(1)}
              aria-label="Next month"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>

      <div className="cal-weekdays" aria-hidden="true">
        {WEEKDAYS.map((day) => (
          <span key={day}>{day}</span>
        ))}
      </div>

      <div className="cal-grid">
        {calendarData.cells.map((cell) =>
          cell.empty ? (
            <div key={cell.key} className="cal-cell is-empty" />
          ) : (
            <div
              key={cell.key}
              className={`cal-cell ${cell.isToday ? 'is-today' : ''}`}
            >
              <div className="cal-day-num">{cell.day}</div>
              <div className="cal-items">
                {cell.items.map((sub) => {
                  const color = CATEGORY_COLORS[sub.category] || '#6b655b';
                  const isOverdue = sub.status === 'active' && sub.daysUntilRenewal < 0;
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      className={`cal-chip ${isOverdue ? 'overdue' : ''} ${
                        sub.status === 'paused' ? 'paused' : ''
                      }`}
                      style={!isOverdue ? { borderLeftColor: color } : undefined}
                      onClick={() => onSelectSubscription(sub)}
                      title={`${sub.name} — ${formatCurrency(sub.amount, sub.currency)} (${sub.status})`}
                    >
                      <span className="cal-chip-name">{sub.name}</span>
                      <span className="cal-chip-amt">
                        {formatCurrency(sub.amount, sub.currency)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )
        )}
      </div>
    </section>
  );
}
