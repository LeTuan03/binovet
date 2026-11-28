export const ADMIN_TOKEN = process.env.NEXT_PUBLIC_ADMIN_SECRET_TOKEN || 'binovet-dev-token';

export async function adminFetch(url: string, options: RequestInit = {}) {
  const sessionToken =
    typeof window !== 'undefined' ? localStorage.getItem('admin_session') : null;

  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string> | undefined),
    Authorization: `Bearer ${ADMIN_TOKEN}`,
  };

  if (sessionToken) {
    headers['x-admin-session'] = sessionToken;
  }

  return fetch(url, {
    ...options,
    headers,
    credentials: 'same-origin',
  });
}
