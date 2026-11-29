import crypto from 'node:crypto';

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

/**
 * Builds the default SuperAdmin account for initial DB seeding and lazy auth bootstrap.
 */
export function buildDefaultAdminUsers() {
  const adminUsername = process.env.NEXT_PUBLIC_ADMIN_USERNAME || 'admin';
  const adminPassword = process.env.NEXT_PUBLIC_ADMIN_PASSWORD || 'Binovet2026@';

  return [
    {
      username: adminUsername,
      email: 'admin@binovet.com.vn',
      name: 'BINOVET SuperAdmin',
      passwordHash: hashPassword(adminPassword),
      role: 'SuperAdmin',
      isActive: true,
    },
  ];
}
