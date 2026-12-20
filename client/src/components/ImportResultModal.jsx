import { AlertTriangle, CheckCircle2, X } from 'lucide-react';

export default function ImportResultModal({ result, onClose }) {
  if (!result) return null;

  const { fileName, insertedCount, skippedCount, errors = [] } = result;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-result-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-sm import-modal">
        <div className="import-modal-head">
          <div>
            <h2 id="import-result-title">CSV Import Summary</h2>
            <p className="sheet-subtitle">{fileName}</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="import-stats">
          <div className="import-stat ok">
            <CheckCircle2 size={16} />
            <span>
              <strong>{insertedCount}</strong> imported
            </span>
          </div>
          <div className="import-stat bad">
            <AlertTriangle size={16} />
            <span>
              <strong>{skippedCount}</strong> skipped
            </span>
          </div>
        </div>

        {errors.length > 0 && (
          <div className="import-error-list">
            {errors.map((err) => (
              <div key={`${err.row}-${err.name}`} className="import-error-row">
                <div className="import-error-title">
                  Row {err.row} · <strong>{err.name}</strong>
                </div>
                <ul>
                  {err.issues.map((issue, idx) => (
                    <li key={idx}>
                      <code>{issue.field}</code>: {issue.message}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}

        <div className="modal-footer">
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

