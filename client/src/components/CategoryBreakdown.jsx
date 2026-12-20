import { CATEGORY_COLORS, formatCurrency } from '../utils/format.js';

export default function CategoryBreakdown({
  summary,
  loading,
  onSelectCategory,
  activeCategory,
}) {
  const breakdown = summary?.categoryBreakdown || [];
  const currency = summary?.primaryCurrency || 'USD';

  return (
    <section className="sheet" aria-label="Spend by category">
      <div className="sheet-header">
        <div>
          <h3>Spend Allocation</h3>
          <p className="sheet-subtitle">Ranked monthly share — click any row to filter</p>
        </div>
        {activeCategory !== 'all' && (
          <button
            type="button"
            className="link-btn"
            onClick={() => onSelectCategory('all')}
          >
            Reset
          </button>
        )}
      </div>

      {loading ? (
        <div className="empty-mini">Loading allocation...</div>
      ) : breakdown.length === 0 ? (
        <div className="empty-mini">No active subscriptions to analyze yet.</div>
      ) : (
        <ul className="rank-list">
          {breakdown.map((item, idx) => {
            const color = CATEGORY_COLORS[item.category] || '#6b655b';
            const isSelected = activeCategory === item.category;
            return (
              <li key={item.category}>
                <button
                  type="button"
                  className={`rank-row ${isSelected ? 'selected' : ''}`}
                  onClick={() => onSelectCategory(isSelected ? 'all' : item.category)}
                >
                  <div className="rank-top">
                    <span className="rank-label">
                      <span className="rank-index">0{idx + 1}</span>
                      <span className="cat-swatch" style={{ backgroundColor: color }} />
                      <span>{item.category}</span>
                      <span className="rank-count">{item.count}</span>
                    </span>
                    <span className="rank-amount">
                      {formatCurrency(item.monthlyAmount, currency)}
                      <span className="rank-pct">
                        {item.sharePercent < 1 && item.sharePercent > 0
                          ? '(<1%)'
                          : `(${item.sharePercent.toFixed(0)}%)`}
                      </span>
                    </span>
                  </div>
                  <div className="bar-track">
                    <div
                      className="bar-fill"
                      style={{
                        width: `${Math.max(item.sharePercent, 2)}%`,
                        backgroundColor: color,
                      }}
                    />
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
