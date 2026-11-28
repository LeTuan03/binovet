import crypto from 'node:crypto';
import prisma from '@/lib/prisma';
import { AdminRole } from '@/types/seo';
import { buildDefaultAdminUsers, hashPassword, verifyPassword } from '@/lib/admin-defaults';

export { hashPassword, verifyPassword };

export const ADMIN_SESSION_COOKIE = 'binovet_admin_session';

export interface AdminSessionPayload {
  userId: string;
  username: string;
  email: string;
  name: string;
  role: AdminRole;
  exp: number;
}

function getAuthSecret(): string {
  return (
    process.env.ADMIN_SECRET_TOKEN ||
    process.env.NEXT_PUBLIC_ACCESS_TOKEN_SECRET ||
    'binovet-dev-secret-key'
  );
}

export function signAdminSession(
  user: Omit<AdminSessionPayload, 'exp'>,
  ttlSeconds = 60 * 60 * 24 * 7
): string {
  const payload: AdminSessionPayload = {
    ...user,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getAuthSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyAdminSession(token: string | undefined | null): AdminSessionPayload | null {
  if (!token || !token.includes('.')) return null;
  const [encoded, sig] = token.split('.');
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getAuthSecret())
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as AdminSessionPayload;
    if (!parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function ensureDefaultAdminUsers() {
  const count = await prisma.adminUser.count();
  if (count > 0) return;

  await prisma.adminUser.createMany({
    data: buildDefaultAdminUsers(),
    skipDuplicates: true,
  });
}

function parseCookie(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    if (key === name) {
      return decodeURIComponent(pair.slice(idx + 1).trim());
    }
  }
  return null;
}

export async function getAdminSessionFromRequest(
  request: Request
): Promise<AdminSessionPayload | null> {
  const headerToken = request.headers.get('x-admin-session');
  const cookieToken = parseCookie(request.headers.get('cookie'), ADMIN_SESSION_COOKIE);
  const rawToken = headerToken || cookieToken;
  const session = verifyAdminSession(rawToken);
  if (session) return session;

  const authHeader = request.headers.get('authorization');
  const expectedBearer = process.env.ADMIN_SECRET_TOKEN || 'binovet-dev-token';
  const expectedPublicBearer = process.env.NEXT_PUBLIC_ADMIN_SECRET_TOKEN || '';
  if (
    authHeader &&
    (authHeader === `Bearer ${expectedBearer}` ||
      (expectedPublicBearer && authHeader === `Bearer ${expectedPublicBearer}`))
  ) {
    return {
      userId: 'legacy-admin',
      username: 'admin',
      email: 'admin@binovet.com.vn',
      name: 'Admin',
      role: 'SuperAdmin',
      exp: Math.floor(Date.now() / 1000) + 3600,
    };
  }

  return null;
}

export async function requireAdminAuth(
  request: Request,
  allowedRoles?: AdminRole[]
): Promise<{ ok: true; session: AdminSessionPayload } | { ok: false; status: number; error: string }> {
  const session = await getAdminSessionFromRequest(request);
  if (!session) {
    return { ok: false, status: 401, error: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn' };
  }
  if (allowedRoles && !allowedRoles.includes(session.role)) {
    return { ok: false, status: 403, error: 'Tài khoản không có quyền thực hiện thao tác này' };
  }
  return { ok: true, session };
}
