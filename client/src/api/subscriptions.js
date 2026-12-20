const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

export class ApiError extends Error {
  constructor(message, status, details = []) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  const text = await response.text();
  let json = null;
  if (text) {
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
  }

  if (!response.ok) {
    const message =
      json?.error?.message || `Request failed with status ${response.status}`;
    const details = Array.isArray(json?.error?.details) ? json.error.details : [];
    throw new ApiError(message, response.status, details);
  }

  return json;
}

export async function fetchHealth() {
  return request('/api/health');
}

export async function fetchSubscriptions(params = {}) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '' && value !== 'all') {
      query.set(key, String(value));
    }
  });
  const qs = query.toString();
  return request(`/api/subscriptions${qs ? `?${qs}` : ''}`);
}

export async function fetchSummary() {
  return request('/api/subscriptions/summary');
}

export async function createSubscription(payload) {
  return request('/api/subscriptions', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function importSubscriptions(subscriptions) {
  return request('/api/subscriptions/import', {
    method: 'POST',
    body: JSON.stringify({ subscriptions }),
  });
}

export async function updateSubscription(id, payload) {
  return request(`/api/subscriptions/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function updateSubscriptionStatus(id, status) {
  return request(`/api/subscriptions/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export async function renewSubscription(id) {
  return request(`/api/subscriptions/${id}/renew`, {
    method: 'POST',
  });
}

export async function deleteSubscription(id) {
  return request(`/api/subscriptions/${id}`, {
    method: 'DELETE',
  });
}

export async function fetchSettings() {
  return request('/api/settings');
}

export async function updateSettings(payload) {
  return request('/api/settings', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}
