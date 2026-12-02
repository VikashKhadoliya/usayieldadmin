export const ADMIN_SESSION_COOKIE = 'usayield_admin_session';
const SESSION_TTL_SECONDS = 60 * 60 * 24; // 24 hours

function getSecretKey(): string {
  return (
    process.env.ADMIN_PASSWORD ||
    process.env.ADMIN_SECRET ||
    process.env.CRON_SECRET ||
    (process.env.NODE_ENV === 'development' ? 'usayield-dev-secret-2026' : '')
  );
}

export function getExpectedAdminPassword(): string {
  if (process.env.ADMIN_PASSWORD) return process.env.ADMIN_PASSWORD;
  if (process.env.ADMIN_SECRET) return process.env.ADMIN_SECRET;
  if (process.env.NODE_ENV === 'development') return 'usayield-admin';
  return '';
}

export function isUsingDevDefaultPassword(): boolean {
  return (
    !process.env.ADMIN_PASSWORD &&
    !process.env.ADMIN_SECRET &&
    process.env.NODE_ENV === 'development'
  );
}

export function isAdminAuthConfigured(): boolean {
  return getExpectedAdminPassword().length > 0;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(str: string): Uint8Array {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function signHmac(data: string, secret: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await globalThis.crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await globalThis.crypto.subtle.sign('HMAC', key, encoder.encode(data));
  return toBase64Url(new Uint8Array(sig));
}

export function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function createAdminSessionToken(): Promise<string> {
  const secret = getSecretKey();
  if (!secret) {
    throw new Error('ADMIN_PASSWORD is not configured.');
  }

  const payload = {
    role: 'admin',
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };

  const payloadB64 = toBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const signature = await signHmac(payloadB64, secret);
  return `${payloadB64}.${signature}`;
}

export async function verifyAdminSessionToken(token?: string | null): Promise<boolean> {
  if (!token) return false;
  const secret = getSecretKey();
  if (!secret) return false;

  const parts = token.split('.');
  if (parts.length !== 2) return false;

  const [payloadB64, providedSig] = parts;
  try {
    const expectedSig = await signHmac(payloadB64, secret);
    if (!constantTimeEqual(providedSig, expectedSig)) {
      return false;
    }

    const decoded = new TextDecoder().decode(fromBase64Url(payloadB64));
    const payload = JSON.parse(decoded) as { role?: string; exp?: number };
    if (payload.role !== 'admin') return false;
    if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000)) return false;

    return true;
  } catch {
    return false;
  }
}

export async function verifyAdminApiRequest(req: Request): Promise<boolean> {
  const cookieHeader = req.headers.get('cookie') || '';
  const match = cookieHeader.match(new RegExp(`(?:^|;\\s*)${ADMIN_SESSION_COOKIE}=([^;]+)`));
  if (match && (await verifyAdminSessionToken(decodeURIComponent(match[1])))) {
    return true;
  }

  const configuredSecrets = [
    process.env.ADMIN_PASSWORD,
    process.env.ADMIN_SECRET,
    process.env.CRON_SECRET,
  ].filter(Boolean) as string[];

  if (configuredSecrets.length > 0) {
    const authHeader = req.headers.get('authorization');
    const bearer = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;
    const adminKey = req.headers.get('x-admin-key');
    const cronSecret = req.headers.get('x-cron-secret');
    const provided = bearer || adminKey || cronSecret;
    if (provided && configuredSecrets.some((s) => constantTimeEqual(provided, s))) {
      return true;
    }
  }

  return false;
}

export function verifyPasswordInput(password: string): boolean {
  const expected = getExpectedAdminPassword();
  if (!expected) return false;
  return constantTimeEqual(password, expected);
}
