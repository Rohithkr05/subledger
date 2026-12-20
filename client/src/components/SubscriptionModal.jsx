import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  BILLING_CYCLES,
  CURRENCIES,
  SUBSCRIPTION_CATEGORIES,
  SUBSCRIPTION_STATUSES,
  calculateCostPreview,
  formatCurrency,
  toInputDateValue,
} from '../utils/format.js';

const EMPTY_FORM = {
  name: '',
  vendor: '',
  amount: '',
  currency: 'USD',
  billingCycle: 'monthly',
  category: 'Productivity',
  nextRenewalDate: new Date().toISOString().slice(0, 10),
  status: 'active',
  autoRenew: true,
  paymentMethod: '',
  websiteUrl: '',
  notes: '',
};

function validateClient(form) {
  const errors = {};
  if (!form.name.trim()) {
    errors.name = 'Subscription name is required.';
  } else if (form.name.trim().length > 80) {
    errors.name = 'Name must be 80 characters or fewer.';
  }

  const amountNum = Number(form.amount);
  if (form.amount === '' || Number.isNaN(amountNum)) {
    errors.amount = 'Enter a valid amount.';
  } else if (amountNum <= 0) {
    errors.amount = 'Amount must be greater than 0.';
  } else if (amountNum > 1000000) {
    errors.amount = 'Amount must be at most 1,000,000.';
  }

  if (!form.nextRenewalDate) {
    errors.nextRenewalDate = 'Select a renewal date.';
  }

  if (form.websiteUrl.trim()) {
    try {
      const parsed = new URL(form.websiteUrl.trim());
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        errors.websiteUrl = 'URL must start with http:// or https://';
      }
    } catch {
      errors.websiteUrl = 'Enter a valid URL (e.g., https://example.com).';
    }
  }

  if (form.notes.length > 500) {
    errors.notes = 'Notes must be 500 characters or fewer.';
  }

  return errors;
}

export default function SubscriptionModal({ isOpen, initialData, onClose, onSave }) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (initialData) {
      setForm({
        name: initialData.name || '',
        vendor: initialData.vendor || '',
        amount: String(initialData.amount ?? ''),
        currency: initialData.currency || 'USD',
        billingCycle: initialData.billingCycle || 'monthly',
        category: initialData.category || 'Other',
        nextRenewalDate: toInputDateValue(initialData.nextRenewalDate),
        status: initialData.status || 'active',
        autoRenew: Boolean(initialData.autoRenew),
        paymentMethod: initialData.paymentMethod || '',
        websiteUrl: initialData.websiteUrl || '',
        notes: initialData.notes || '',
      });
    } else {
      setForm({
        ...EMPTY_FORM,
        nextRenewalDate: toInputDateValue(null),
      });
    }
    setErrors({});
    setFormError('');
  }, [isOpen, initialData]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isEdit = Boolean(initialData?.id);
  const costPreview = calculateCostPreview(form.amount, form.billingCycle);

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const clientErrors = validateClient(form);
    if (Object.keys(clientErrors).length > 0) {
      setErrors(clientErrors);
      return;
    }

    setSubmitting(true);
    setFormError('');
    try {
      await onSave(
        {
          name: form.name.trim(),
          vendor: form.vendor.trim(),
          amount: Number(form.amount),
          currency: form.currency,
          billingCycle: form.billingCycle,
          category: form.category,
          nextRenewalDate: form.nextRenewalDate,
          status: form.status,
          autoRenew: form.autoRenew,
          paymentMethod: form.paymentMethod.trim(),
          websiteUrl: form.websiteUrl.trim(),
          notes: form.notes.trim(),
        },
        initialData?.id
      );
      onClose();
    } catch (err) {
      setFormError(err.message || 'Unable to save subscription.');
      if (Array.isArray(err.details) && err.details.length > 0) {
        const mapped = {};
        err.details.forEach((item) => {
          mapped[item.field] = item.message;
        });
        setErrors(mapped);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sub-drawer-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="drawer">
        <div className="drawer-header">
          <div>
            <div className="eyebrow">{isEdit ? 'Edit Entry' : 'New Entry'}</div>
            <h2 id="sub-drawer-title">
              {isEdit ? 'Update Subscription' : 'Record Subscription'}
            </h2>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close drawer"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="drawer-form">
          <div className="drawer-body">
            {formError && <div className="form-alert">{formError}</div>}

            <div className="form-grid">
              <label className="field" htmlFor="sub-name">
                <span>
                  Name <em className="req">*</em>
                </span>
                <input
                  id="sub-name"
                  name="name"
                  type="text"
                  value={form.name}
                  onChange={(e) => updateField('name', e.target.value)}
                  placeholder="e.g., GitHub Copilot Pro"
                  maxLength={80}
                  autoFocus
                />
                {errors.name && <small className="field-error">{errors.name}</small>}
              </label>

              <label className="field" htmlFor="sub-vendor">
                <span>Vendor</span>
                <input
                  id="sub-vendor"
                  name="vendor"
                  type="text"
                  value={form.vendor}
                  onChange={(e) => updateField('vendor', e.target.value)}
                  placeholder="e.g., GitHub"
                  maxLength={80}
                />
              </label>

              <label className="field" htmlFor="sub-amount">
                <span>
                  Amount <em className="req">*</em>
                </span>
                <input
                  id="sub-amount"
                  name="amount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={form.amount}
                  onChange={(e) => updateField('amount', e.target.value)}
                  placeholder="15.00"
                />
                {errors.amount && <small className="field-error">{errors.amount}</small>}
              </label>

              <label className="field" htmlFor="sub-currency">
                <span>Currency</span>
                <select
                  id="sub-currency"
                  name="currency"
                  value={form.currency}
                  onChange={(e) => updateField('currency', e.target.value)}
                >
                  {CURRENCIES.map((code) => (
                    <option key={code} value={code}>
                      {code}
                    </option>
                  ))}
                </select>
              </label>

              <label className="field" htmlFor="sub-cycle">
                <span>
                  Billing Cycle <em className="req">*</em>
                </span>
                <select
                  id="sub-cycle"
                  name="billingCycle"
                  value={form.billingCycle}
                  onChange={(e) => updateField('billingCycle', e.target.value)}
                >
                  {BILLING_CYCLES.map((cycle) => (
                    <option key={cycle.value} value={cycle.value}>
                      {cycle.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="field" htmlFor="sub-category">
                <span>
                  Category <em className="req">*</em>
                </span>
                <select
                  id="sub-category"
                  name="category"
                  value={form.category}
                  onChange={(e) => updateField('category', e.target.value)}
                >
                  {SUBSCRIPTION_CATEGORIES.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </label>

              <label className="field" htmlFor="sub-renewal-date">
                <span>
                  Next Renewal Date <em className="req">*</em>
                </span>
                <input
                  id="sub-renewal-date"
                  name="nextRenewalDate"
                  type="date"
                  value={form.nextRenewalDate}
                  onChange={(e) => updateField('nextRenewalDate', e.target.value)}
                />
                {errors.nextRenewalDate && (
                  <small className="field-error">{errors.nextRenewalDate}</small>
                )}
              </label>

              <label className="field" htmlFor="sub-status">
                <span>Status</span>
                <select
                  id="sub-status"
                  name="status"
                  value={form.status}
                  onChange={(e) => updateField('status', e.target.value)}
                >
                  {SUBSCRIPTION_STATUSES.map((status) => (
                    <option key={status.value} value={status.value}>
                      {status.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="field" htmlFor="sub-payment">
                <span>Payment Method</span>
                <input
                  id="sub-payment"
                  name="paymentMethod"
                  type="text"
                  value={form.paymentMethod}
                  onChange={(e) => updateField('paymentMethod', e.target.value)}
                  placeholder="e.g., Visa •• 4242"
                  maxLength={60}
                />
              </label>

              <label className="field" htmlFor="sub-url">
                <span>Website URL</span>
                <input
                  id="sub-url"
                  name="websiteUrl"
                  type="url"
                  value={form.websiteUrl}
                  onChange={(e) => updateField('websiteUrl', e.target.value)}
                  placeholder="https://example.com"
                  maxLength={250}
                />
                {errors.websiteUrl && (
                  <small className="field-error">{errors.websiteUrl}</small>
                )}
              </label>
            </div>

            {costPreview && (
              <div className="cost-preview" aria-live="polite">
                <div className="cost-preview-label">Normalized Cost Preview</div>
                <div className="cost-preview-values">
                  <span>
                    <strong>{formatCurrency(costPreview.monthly, form.currency)}</strong>
                    <small>/ month</small>
                  </span>
                  <span className="cost-preview-divider" aria-hidden="true">
                    ·
                  </span>
                  <span>
                    <strong>{formatCurrency(costPreview.yearly, form.currency)}</strong>
                    <small>/ year</small>
                  </span>
                </div>
              </div>
            )}

            <label className="field" htmlFor="sub-notes">
              <span>Notes</span>
              <textarea
                id="sub-notes"
                name="notes"
                rows="3"
                value={form.notes}
                onChange={(e) => updateField('notes', e.target.value)}
                placeholder="Optional plan details, cancellation reminder, or shared members..."
                maxLength={500}
              />
              {errors.notes && <small className="field-error">{errors.notes}</small>}
            </label>

            <label className="checkbox-field" htmlFor="sub-autorenew">
              <input
                id="sub-autorenew"
                name="autoRenew"
                type="checkbox"
                checked={form.autoRenew}
                onChange={(e) => updateField('autoRenew', e.target.checked)}
              />
              <span>Auto-renew enabled</span>
            </label>
          </div>

          <div className="drawer-footer">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onClose}
              disabled={submitting}
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting
                ? 'Saving...'
                : isEdit
                ? 'Save Changes'
                : 'Add to Ledger'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
