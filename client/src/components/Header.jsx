import { useRef } from 'react';
import {
  BookOpen,
  CalendarClock,
  Download,
  FileSpreadsheet,
  LayoutGrid,
  Plus,
  ReceiptText,
  Upload,
} from 'lucide-react';

export default function Header({
  activeView,
  onChangeView,
  summary,
  onAdd,
  onExport,
  onDownloadSample,
  onImportFile,
  importing,
  canExport,
  health,
}) {
  const fileInputRef = useRef(null);
  const dbConnected = health?.database === 'connected';
  const statusLabel = health
    ? dbConnected
      ? 'Atlas Connected'
      : `DB: ${health.database}`
    : 'Checking API...';

  const dueCount = (summary?.overdueCount || 0) + (summary?.dueSoonCount || 0);

  const navItems = [
    { id: 'overview', label: 'Overview', icon: LayoutGrid, count: null },
    {
      id: 'ledger',
      label: 'All Entries',
      icon: ReceiptText,
      count: summary?.counts?.total ?? 0,
    },
    {
      id: 'renewals',
      label: 'Renewals',
      icon: CalendarClock,
      count: dueCount,
      warn: (summary?.overdueCount || 0) > 0,
    },
  ];

  function handleFileChange(e) {
    const file = e.target.files?.[0];
    if (file) {
      onImportFile(file);
    }
    e.target.value = '';
  }

  return (
    <aside className="sidebar" aria-label="Primary navigation">
      <div className="sidebar-brand">
        <div className="brand-stamp" aria-hidden="true">
          <BookOpen size={18} strokeWidth={2.2} />
        </div>
        <div>
          <h1>SubLedger</h1>
          <p>Cashflow Journal</p>
        </div>
      </div>

      <nav className="sidebar-nav">
        <span className="nav-section-label">Workspace</span>
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              className={`nav-item ${isActive ? 'active' : ''}`}
              onClick={() => onChangeView(item.id)}
              aria-current={isActive ? 'page' : undefined}
            >
              <span className="nav-item-left">
                <Icon size={16} />
                <span>{item.label}</span>
              </span>
              {item.count !== null && item.count !== undefined && (
                <span className={`nav-count ${item.warn ? 'warn' : ''}`}>
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="sidebar-actions">
        <span className="nav-section-label">Actions</span>
        <button type="button" className="btn btn-primary btn-block" onClick={onAdd}>
          <Plus size={16} />
          <span>New Subscription</span>
        </button>

        <input
          ref={fileInputRef}
          id="csv-import-input"
          name="csvImport"
          type="file"
          accept=".csv,text/csv"
          onChange={handleFileChange}
          hidden
        />

        <button
          type="button"
          className="btn btn-dark-ghost btn-block"
          onClick={() => fileInputRef.current?.click()}
          disabled={importing}
        >
          <Upload size={15} />
          <span>{importing ? 'Importing...' : 'Import CSV'}</span>
        </button>

        <button
          type="button"
          className="btn btn-dark-ghost btn-block"
          onClick={onExport}
          disabled={!canExport}
        >
          <Download size={15} />
          <span>Export CSV</span>
        </button>

        <button
          type="button"
          className="btn-text-subtle"
          onClick={onDownloadSample}
          title="Download a ready-to-upload sample CSV template"
        >
          <FileSpreadsheet size={13} />
          <span>Download sample CSV</span>
        </button>
      </div>

      <div className="sidebar-footer">
        <div className={`db-chip ${dbConnected ? 'online' : 'offline'}`}>
          <span className="db-dot" />
          <span>{statusLabel}</span>
        </div>
        <span className="sidebar-meta">MERN · UTC Ledger</span>
      </div>
    </aside>
  );
}
