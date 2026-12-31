import { apiRequest } from './hubService.js';
import { apiUrl } from './apiUrl.js';

export async function fetchSession() {
  let response;
  try {
    response = await fetch(apiUrl('/api/auth/me/'), {
      credentials: 'include',
      headers: { Accept: 'application/json' },
    });
  } catch (error) {
    throw new Error(`Unable to check the Django session: ${error.message}`);
  }
  if (response.status === 401 || response.status === 403) return null;
  if (!response.ok) throw new Error(`Unable to check the Django session (HTTP ${response.status}).`);
  const payload = await response.json();
  return payload.user;
}

export async function loginWithDjango(email, password, remember) {
  await apiRequest('/api/auth/login/', {
    method: 'POST',
    body: { email, password, remember },
  });
  const sessionUser = await fetchSession();
  if (!sessionUser) throw new Error('Django did not establish an authenticated session.');
  return sessionUser;
}

export async function logoutFromDjango() {
  return apiRequest('/api/auth/session/', { method: 'DELETE' });
}
