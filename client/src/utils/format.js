export const BILLING_CYCLES = [
  { value: 'weekly', label: 'Weekly', short: '/wk' },
  { value: 'monthly', label: 'Monthly', short: '/mo' },
  { value: 'quarterly', label: 'Quarterly', short: '/qtr' },
  { value: 'yearly', label: 'Yearly', short: '/yr' },
];

export const SUBSCRIPTION_STATUSES = [
  { value: 'active', label: 'Active' },
  { value: 'paused', label: 'Paused' },
  { value: 'cancelled', label: 'Cancelled' },
];

export const SUBSCRIPTION_CATEGORIES = [
  'Entertainment',
  'Productivity',
  'Cloud & Dev',
  'Health',
  'Utilities',
  'Finance',
  'Other',
];

export const CURRENCIES = ['USD', 'INR', 'EUR', 'GBP', 'CAD', 'AUD'];

export const CATEGORY_COLORS = {
  'Cloud & Dev': '#0f5132',
  Entertainment: '#9a3412',
  Productivity: '#1e4e5f',
  Health: '#3f6212',
  Utilities: '#b45309',
  Finance: '#334155',
  Other: '#6b655b',
};

export function formatCurrency(amount, currency = 'USD') {
  const num = Number(amount);
  const safeNum = Number.isFinite(num) ? num : 0;
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency || 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(safeNum);
  } catch {
    return `${currency || 'USD'} ${safeNum.toFixed(2)}`;
  }
}

export function calculateCostPreview(amount, billingCycle) {
  const num = Number(amount);
  if (!Number.isFinite(num) || num <= 0) {
    return null;
  }

  let monthly = num;
  let yearly = num;
  switch (billingCycle) {
    case 'weekly':
      monthly = (num * 52) / 12;
      yearly = num * 52;
      break;
    case 'monthly':
      monthly = num;
      yearly = num * 12;
      break;
    case 'quarterly':
      monthly = num / 3;
      yearly = num * 4;
      break;
    case 'yearly':
      monthly = num / 12;
      yearly = num;
      break;
    default:
      return null;
  }

  return {
    monthly: Math.round((monthly + Number.EPSILON) * 100) / 100,
    yearly: Math.round((yearly + Number.EPSILON) * 100) / 100,
  };
}

export function formatDate(dateString) {
  if (!dateString) return '—';
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

export function toInputDateValue(dateString) {
  if (!dateString) {
    return new Date().toISOString().slice(0, 10);
  }
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) {
    return new Date().toISOString().slice(0, 10);
  }
  return date.toISOString().slice(0, 10);
}

export function cycleShortLabel(cycle) {
  return BILLING_CYCLES.find((item) => item.value === cycle)?.short || '';
}

export function getRenewalBadge(daysUntilRenewal, status) {
  if (status === 'cancelled') {
    return { label: 'Cancelled', tone: 'muted' };
  }
  if (status === 'paused') {
    return { label: 'Paused', tone: 'amber' };
  }
  if (daysUntilRenewal < 0) {
    const overdueDays = Math.abs(daysUntilRenewal);
    return {
      label: overdueDays === 1 ? '1 day overdue' : `${overdueDays} days overdue`,
      tone: 'danger',
    };
  }
  if (daysUntilRenewal === 0) {
    return { label: 'Due today', tone: 'danger' };
  }
  if (daysUntilRenewal === 1) {
    return { label: 'Due tomorrow', tone: 'amber' };
  }
  if (daysUntilRenewal <= 7) {
    return { label: `In ${daysUntilRenewal} days`, tone: 'amber' };
  }
  return { label: `In ${daysUntilRenewal} days`, tone: 'neutral' };
}

export function escapeCsvCell(value) {
  let str = String(value ?? '');
  // Neutralize spreadsheet formula injection (=, +, -, @, tab, CR) on export
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportSubscriptionsCsv(subscriptions) {
  const headers = [
    'Name',
    'Vendor',
    'Category',
    'Amount',
    'Currency',
    'Billing Cycle',
    'Monthly Equivalent',
    'Yearly Equivalent',
    'Next Renewal Date',
    'Status',
    'Auto Renew',
    'Payment Method',
    'Website URL',
    'Notes',
  ];

  const rows = subscriptions.map((sub) => [
    sub.name,
    sub.vendor,
    sub.category,
    sub.amount,
    sub.currency,
    sub.billingCycle,
    sub.monthlyEquivalent,
    sub.yearlyEquivalent,
    toInputDateValue(sub.nextRenewalDate),
    sub.status,
    sub.autoRenew ? 'Yes' : 'No',
    sub.paymentMethod,
    sub.websiteUrl,
    sub.notes,
  ]);

  const csvContent = [headers, ...rows]
    .map((row) => row.map(escapeCsvCell).join(','))
    .join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `subledger-export-${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

const MAX_CSV_ROWS = 200;
const MAX_CSV_CELL_LENGTH = 1000;

function parseCsvRows(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let inQuotes = false;
  let justClosedQuote = false;
  let lineNumber = 1;

  const normalized = String(text || '').replace(/^\uFEFF/, '');

  for (let i = 0; i < normalized.length; i += 1) {
    const ch = normalized[i];
    const next = normalized[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
        justClosedQuote = true;
      } else {
        if (ch === '\n') lineNumber += 1;
        cell += ch;
      }
      if (cell.length > MAX_CSV_CELL_LENGTH) {
        throw new Error(`Row ${lineNumber} exceeds maximum cell length (${MAX_CSV_CELL_LENGTH} chars).`);
      }
      continue;
    }

    if (justClosedQuote && ch !== ',' && ch !== '\r' && ch !== '\n') {
      throw new Error(`Malformed CSV near line ${lineNumber}: unexpected character after closing quote.`);
    }
    justClosedQuote = false;

    if (ch === '"') {
      if (cell.length > 0) {
        throw new Error(`Malformed CSV near line ${lineNumber}: unexpected quote inside unquoted field.`);
      }
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
      i += 1;
      lineNumber += 1;
    } else if (ch === '\n' || ch === '\r') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
      lineNumber += 1;
    } else {
      cell += ch;
      if (cell.length > MAX_CSV_CELL_LENGTH) {
        throw new Error(`Row ${lineNumber} exceeds maximum cell length (${MAX_CSV_CELL_LENGTH} chars).`);
      }
    }

    if (rows.length > MAX_CSV_ROWS + 1) {
      throw new Error(`CSV exceeds the maximum limit of ${MAX_CSV_ROWS} subscription rows.`);
    }
  }

  if (inQuotes) {
    throw new Error(`Malformed CSV: unterminated quoted field starting before line ${lineNumber}.`);
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }

  const nonEmpty = rows.filter((r) => r.some((value) => value.trim() !== ''));
  if (nonEmpty.length > MAX_CSV_ROWS + 1) {
    throw new Error(`CSV exceeds the maximum limit of ${MAX_CSV_ROWS} subscription rows.`);
  }
  return nonEmpty;
}

const CSV_HEADER_MAP = {
  name: 'name',
  vendor: 'vendor',
  category: 'category',
  amount: 'amount',
  currency: 'currency',
  'billing cycle': 'billingCycle',
  billingcycle: 'billingCycle',
  'next renewal date': 'nextRenewalDate',
  nextrenewaldate: 'nextRenewalDate',
  status: 'status',
  'auto renew': 'autoRenew',
  autorenew: 'autoRenew',
  'payment method': 'paymentMethod',
  paymentmethod: 'paymentMethod',
  'website url': 'websiteUrl',
  websiteurl: 'websiteUrl',
  notes: 'notes',
};

const TRUE_VALUES = new Set(['yes', 'true', '1', 'y']);
const FALSE_VALUES = new Set(['no', 'false', '0', 'n']);

export function parseSubscriptionsCsv(text) {
  const rows = parseCsvRows(text);
  if (rows.length < 2) {
    throw new Error('CSV file must include a header row and at least one subscription row.');
  }

  const headers = rows[0].map((h) => CSV_HEADER_MAP[h.trim().toLowerCase()] || null);
  if (!headers.includes('name') || !headers.includes('amount')) {
    throw new Error('CSV header must include at least "Name" and "Amount" columns.');
  }

  return rows.slice(1).map((values, rowIdx) => {
    const obj = {};
    headers.forEach((key, idx) => {
      if (!key) return;
      const raw = (values[idx] ?? '').trim();
      if (key === 'amount') {
        obj.amount = raw === '' ? '' : Number(raw);
      } else if (key === 'billingCycle' || key === 'status') {
        obj[key] = raw.toLowerCase();
      } else if (key === 'currency') {
        obj.currency = raw ? raw.toUpperCase() : 'USD';
      } else if (key === 'autoRenew') {
        if (raw === '') {
          obj.autoRenew = true;
        } else {
          const normalized = raw.toLowerCase();
          if (TRUE_VALUES.has(normalized)) {
            obj.autoRenew = true;
          } else if (FALSE_VALUES.has(normalized)) {
            obj.autoRenew = false;
          } else {
            throw new Error(
              `Row ${rowIdx + 2}: invalid "Auto Renew" value "${raw}". Use Yes/No or true/false.`
            );
          }
        }
      } else {
        obj[key] = raw;
      }
    });
    return obj;
  });
}

export function downloadSampleCsv() {
  const sampleRows = [
    [
      'Name',
      'Vendor',
      'Category',
      'Amount',
      'Currency',
      'Billing Cycle',
      'Next Renewal Date',
      'Status',
      'Auto Renew',
      'Payment Method',
      'Website URL',
      'Notes',
    ],
    [
      'AWS Lightsail',
      'Amazon Web Services',
      'Cloud & Dev',
      '12',
      'USD',
      'monthly',
      '2027-01-05',
      'active',
      'Yes',
      'Visa •• 4242',
      'https://aws.amazon.com/lightsail',
      'Personal blog VPS',
    ],
    [
      '1Password Individual',
      'AgileBits',
      'Productivity',
      '35.88',
      'USD',
      'yearly',
      '2027-06-15',
      'active',
      'Yes',
      'Visa •• 4242',
      'https://1password.com',
      'Password manager',
    ],
    [
      'Vercel Pro',
      'Vercel',
      'Cloud & Dev',
      '20',
      'USD',
      'monthly',
      '2027-01-10',
      'paused',
      'No',
      'Amex •• 1004',
      'https://vercel.com',
      'Paused between launches',
    ],
  ];

  const csvContent = sampleRows
    .map((row) => row.map(escapeCsvCell).join(','))
    .join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', 'subledger-sample-import.csv');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
