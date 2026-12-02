import { cookies } from 'next/headers';
import {
  ADMIN_SESSION_COOKIE,
  createAdminSessionToken,
  getExpectedAdminPassword,
  isAdminAuthConfigured,
  isUsingDevDefaultPassword,
  verifyAdminApiRequest,
  verifyAdminSessionToken,
  verifyPasswordInput,
} from '@/lib/admin-token';

export {
  ADMIN_SESSION_COOKIE,
  createAdminSessionToken,
  getExpectedAdminPassword,
  isAdminAuthConfigured,
  isUsingDevDefaultPassword,
  verifyAdminApiRequest,
  verifyAdminSessionToken,
  verifyPasswordInput,
};

export async function isAdminAuthenticated(): Promise<boolean> {
  try {
    const cookieStore = cookies();
    const token = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
    return await verifyAdminSessionToken(token);
  } catch {
    return false;
  }
}

export async function requireAdminSession(): Promise<void> {
  const ok = await isAdminAuthenticated();
  if (!ok) {
    throw new Error('Unauthorized: Valid admin session required.');
  }
}
