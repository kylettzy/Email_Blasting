const base = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');
export const session = {
  get: () => sessionStorage.getItem('visible-token'),
  set: (token: string) => sessionStorage.setItem('visible-token', token),
  clear: () => sessionStorage.removeItem('visible-token'),
};
export async function api<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const token = session.get();
  const response = await fetch(`${base}${path}`, {
    method,
    headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();
  let data;
  try { data = text ? JSON.parse(text) : undefined; } catch { throw new Error('The API returned an invalid response. Check that the backend is running.'); }
  if (!response.ok) {
    if (response.status === 401 && !path.startsWith('/auth/login')) {
      session.clear();
      window.location.assign('/login');
    }
    throw new Error(Array.isArray(data?.message) ? data.message.join('. ') : data?.message || 'Request failed');
  }
  return data as T;
}

export async function apiBlob(path: string): Promise<Blob> {
  const response = await fetch(`${base}${path}`, { headers: { Authorization: `Bearer ${session.get()}` } });
  if (!response.ok) { const data = await response.json().catch(() => ({})); throw new Error(data.message || 'Download failed'); }
  return response.blob();
}
