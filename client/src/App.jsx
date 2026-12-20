import { useCallback, useEffect, useState } from 'react';
import { Plus, RefreshCw } from 'lucide-react';
import Header from './components/Header.jsx';
import SummaryCards from './components/SummaryCards.jsx';
import CategoryBreakdown from './components/CategoryBreakdown.jsx';
import UpcomingRenewals from './components/UpcomingRenewals.jsx';
import RenewalCalendar from './components/RenewalCalendar.jsx';
import FilterBar from './components/FilterBar.jsx';
import SubscriptionTable from './components/SubscriptionTable.jsx';
import SubscriptionModal from './components/SubscriptionModal.jsx';
import DeleteConfirmModal from './components/DeleteConfirmModal.jsx';
import ImportResultModal from './components/ImportResultModal.jsx';
import Toast from './components/Toast.jsx';
import {
  createSubscription,
  deleteSubscription,
  fetchHealth,
  fetchSettings,
  fetchSubscriptions,
  fetchSummary,
  importSubscriptions,
  renewSubscription,
  updateSettings,
  updateSubscription,
  updateSubscriptionStatus,
} from './api/subscriptions.js';
import {
  downloadSampleCsv,
  exportSubscriptionsCsv,
  parseSubscriptionsCsv,
} from './utils/format.js';

const DEFAULT_FILTERS = {
  search: '',
  status: 'all',
  category: 'all',
  billingCycle: 'all',
  dueWithinDays: 'all',
  sortBy: 'nextRenewalDate',
  sortOrder: 'asc',
};

const VIEW_META = {
  overview: {
    eyebrow: 'Cashflow Journal',
    title: 'Overview',
    subtitle: 'Your normalized recurring spend, allocation, and upcoming charges.',
  },
  ledger: {
    eyebrow: 'Full Register',
    title: 'All Subscriptions',
    subtitle: 'Search, filter, pause, edit, or mark recurring entries renewed.',
  },
  renewals: {
    eyebrow: 'Charge Calendar',
    title: 'Upcoming Renewals',
    subtitle: 'Review overdue bills and charges scheduled over the next 30 days.',
  },
};

export default function App() {
  const [activeView, setActiveView] = useState('overview');
  const [health, setHealth] = useState(null);
  const [subscriptions, setSubscriptions] = useState([]);
  const [meta, setMeta] = useState({ total: 0 });
  const [summary, setSummary] = useState(null);
  const [settings, setSettings] = useState({ monthlyBudget: 0, budgetCurrency: 'USD' });
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [debouncedSearch, setDebouncedSearch] = useState('');

  const [loadingList, setLoadingList] = useState(true);
  const [loadingSummary, setLoadingSummary] = useState(true);
  const [errorBanner, setErrorBanner] = useState('');
  const [busyId, setBusyId] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingSub, setEditingSub] = useState(null);
  const [deletingSub, setDeletingSub] = useState(null);
  const [importResult, setImportResult] = useState(null);
  const [importing, setImporting] = useState(false);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(filters.search), 250);
    return () => window.clearTimeout(timer);
  }, [filters.search]);

  const loadHealth = useCallback(async () => {
    try {
      const res = await fetchHealth();
      setHealth(res);
    } catch {
      setHealth({ status: 'error', database: 'unreachable' });
    }
  }, []);

  const loadSettings = useCallback(async () => {
    try {
      const res = await fetchSettings();
      if (res?.data) setSettings(res.data);
    } catch {
      // Non-blocking fallback keeps UI usable with budget unset
    }
  }, []);

  const loadSummary = useCallback(async () => {
    setLoadingSummary(true);
    try {
      const res = await fetchSummary();
      setSummary(res.data);
    } catch (err) {
      setErrorBanner(err.message || 'Unable to load summary metrics.');
    } finally {
      setLoadingSummary(false);
    }
  }, []);

  const loadList = useCallback(async () => {
    setLoadingList(true);
    setErrorBanner('');
    try {
      const res = await fetchSubscriptions({
        search: debouncedSearch,
        status: filters.status,
        category: filters.category,
        billingCycle: filters.billingCycle,
        dueWithinDays: filters.dueWithinDays,
        sortBy: filters.sortBy,
        sortOrder: filters.sortOrder,
        limit: 100,
      });
      setSubscriptions(res.data);
      setMeta(res.meta || { total: res.data.length });
    } catch (err) {
      setErrorBanner(err.message || 'Unable to reach the backend API.');
    } finally {
      setLoadingList(false);
    }
  }, [
    debouncedSearch,
    filters.status,
    filters.category,
    filters.billingCycle,
    filters.dueWithinDays,
    filters.sortBy,
    filters.sortOrder,
  ]);

  useEffect(() => {
    loadHealth();
    loadSummary();
    loadSettings();
  }, [loadHealth, loadSummary, loadSettings]);

  useEffect(() => {
    loadList();
  }, [loadList]);

  function handleFilterChange(partial) {
    setFilters((prev) => ({ ...prev, ...partial }));
  }

  function handleResetFilters() {
    setFilters(DEFAULT_FILTERS);
    setDebouncedSearch('');
  }

  function handleOpenAdd() {
    setEditingSub(null);
    setModalOpen(true);
  }

  function handleOpenEdit(sub) {
    setEditingSub(sub);
    setModalOpen(true);
  }

  async function refreshAll() {
    await Promise.all([loadHealth(), loadList(), loadSummary(), loadSettings()]);
  }

  async function handleSaveBudget(payload) {
    try {
      const res = await updateSettings(payload);
      if (res?.data) setSettings(res.data);
      showToast(
        payload.monthlyBudget > 0
          ? `Monthly budget set to ${payload.budgetCurrency} ${payload.monthlyBudget}`
          : 'Monthly budget cleared'
      );
    } catch (err) {
      showToast(err.message || 'Could not save budget target.', 'error');
      throw err;
    }
  }

  async function handleSave(payload, existingId) {
    if (existingId) {
      await updateSubscription(existingId, payload);
      showToast(`Updated "${payload.name}"`);
    } else {
      await createSubscription(payload);
      showToast(`Added "${payload.name}"`);
    }
    await Promise.all([loadList(), loadSummary()]);
  }

  async function handleToggleStatus(sub, nextStatus) {
    setBusyId(sub.id);
    try {
      await updateSubscriptionStatus(sub.id, nextStatus);
      showToast(
        nextStatus === 'active' ? `Resumed "${sub.name}"` : `Paused "${sub.name}"`
      );
      await Promise.all([loadList(), loadSummary()]);
    } catch (err) {
      showToast(err.message || 'Could not update status.', 'error');
    } finally {
      setBusyId(null);
    }
  }

  async function handleRenew(sub) {
    setBusyId(sub.id);
    try {
      await renewSubscription(sub.id);
      showToast(`Renewed "${sub.name}" for the next billing cycle`);
      await Promise.all([loadList(), loadSummary()]);
    } catch (err) {
      showToast(err.message || 'Could not renew subscription.', 'error');
    } finally {
      setBusyId(null);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingSub) return;
    setBusyId(deletingSub.id);
    try {
      await deleteSubscription(deletingSub.id);
      showToast(`Deleted "${deletingSub.name}"`);
      setDeletingSub(null);
      await Promise.all([loadList(), loadSummary()]);
    } catch (err) {
      showToast(err.message || 'Could not delete subscription.', 'error');
    } finally {
      setBusyId(null);
    }
  }

  async function handleImportFile(file) {
    const MAX_FILE_BYTES = 250 * 1024;
    if (file.size > MAX_FILE_BYTES) {
      showToast('CSV file is too large (maximum size is 250 KB).', 'error');
      return;
    }

    setImporting(true);
    try {
      const text = await file.text();
      const rows = parseSubscriptionsCsv(text);
      const res = await importSubscriptions(rows);
      const { insertedCount, skippedCount, errors = [] } = res.data;
      if (skippedCount > 0) {
        setImportResult({
          fileName: file.name,
          insertedCount,
          skippedCount,
          errors,
        });
      } else {
        showToast(
          `Imported ${insertedCount} subscription${insertedCount === 1 ? '' : 's'} from ${
            file.name
          }`
        );
      }
      await Promise.all([loadList(), loadSummary()]);
    } catch (err) {
      showToast(err.message || 'Could not import CSV file.', 'error');
    } finally {
      setImporting(false);
    }
  }

  const hasFilters =
    Boolean(debouncedSearch) ||
    filters.status !== 'all' ||
    filters.category !== 'all' ||
    filters.billingCycle !== 'all' ||
    filters.dueWithinDays !== 'all';

  const currentView = VIEW_META[activeView] || VIEW_META.overview;

  return (
    <div className="shell">
      <Header
        activeView={activeView}
        onChangeView={setActiveView}
        summary={summary}
        onAdd={handleOpenAdd}
        onImportFile={handleImportFile}
        importing={importing}
        onExport={() => {
          exportSubscriptionsCsv(subscriptions);
          showToast(`Exported ${subscriptions.length} subscriptions to CSV`);
        }}
        onDownloadSample={() => {
          downloadSampleCsv();
          showToast('Downloaded sample CSV template');
        }}
        canExport={subscriptions.length > 0}
        health={health}
      />

      <div className="workspace">
        <header className="workspace-header">
          <div>
            <div className="eyebrow">{currentView.eyebrow}</div>
            <h2>{currentView.title}</h2>
            <p className="header-subtitle">{currentView.subtitle}</p>
          </div>
          <div className="header-right-actions">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={refreshAll}
              title="Refresh data from MongoDB"
            >
              <RefreshCw size={14} />
              <span>Sync</span>
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={handleOpenAdd}>
              <Plus size={14} />
              <span>Add Entry</span>
            </button>
          </div>
        </header>

        <main className="workspace-body">
          {errorBanner && (
            <div className="error-banner" role="alert">
              <span>{errorBanner}</span>
              <button type="button" className="btn btn-secondary btn-sm" onClick={refreshAll}>
                <RefreshCw size={14} />
                <span>Retry</span>
              </button>
            </div>
          )}

          {activeView === 'overview' && (
            <>
              <SummaryCards
                summary={summary}
                settings={settings}
                onSaveBudget={handleSaveBudget}
                loading={loadingSummary}
              />

              <div className="split-grid">
                <CategoryBreakdown
                  summary={summary}
                  loading={loadingSummary}
                  activeCategory={filters.category}
                  onSelectCategory={(category) => handleFilterChange({ category })}
                />
                <UpcomingRenewals
                  summary={summary}
                  loading={loadingSummary}
                  onRenew={handleRenew}
                  busyId={busyId}
                />
              </div>
            </>
          )}

          {activeView === 'renewals' && (
            <div className="renewals-stack">
              <RenewalCalendar
                subscriptions={subscriptions}
                onSelectSubscription={handleOpenEdit}
              />
              <UpcomingRenewals
                summary={summary}
                loading={loadingSummary}
                onRenew={handleRenew}
                busyId={busyId}
                showAll
              />
            </div>
          )}

          {(activeView === 'overview' || activeView === 'ledger') && (
            <section className="sheet" aria-label="Subscriptions register">
              <div className="sheet-header">
                <div>
                  <h3>Ledger Register</h3>
                  <p className="sheet-subtitle">
                    Every tracked recurring expense with normalized monthly equivalents.
                  </p>
                </div>
              </div>

              <FilterBar
                filters={filters}
                onChange={handleFilterChange}
                onReset={handleResetFilters}
                totalCount={meta.total ?? subscriptions.length}
              />

              <SubscriptionTable
                items={subscriptions}
                loading={loadingList}
                busyId={busyId}
                hasFilters={hasFilters}
                onAdd={handleOpenAdd}
                onEdit={handleOpenEdit}
                onDelete={setDeletingSub}
                onToggleStatus={handleToggleStatus}
                onRenew={handleRenew}
              />
            </section>
          )}
        </main>

        <footer className="workspace-footer">
          <span>SUBLEDGER · MONGODB / EXPRESS / REACT / NODE</span>
          <span>ALL RENEWAL DATES COMPUTED IN UTC</span>
        </footer>
      </div>

      <SubscriptionModal
        isOpen={modalOpen}
        initialData={editingSub}
        onClose={() => setModalOpen(false)}
        onSave={handleSave}
      />

      <DeleteConfirmModal
        item={deletingSub}
        busy={Boolean(deletingSub && busyId === deletingSub.id)}
        onCancel={() => setDeletingSub(null)}
        onConfirm={handleConfirmDelete}
      />

      <ImportResultModal
        result={importResult}
        onClose={() => setImportResult(null)}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
