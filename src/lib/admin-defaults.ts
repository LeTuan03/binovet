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
 * Builds the default admin/SEO/editor accounts for initial DB seeding and lazy auth bootstrap.
 */
export function buildDefaultAdminUsers() {
  const adminUsername = process.env.NEXT_PUBLIC_ADMIN_USERNAME || 'admin';
  const adminPassword = process.env.NEXT_PUBLIC_ADMIN_PASSWORD || 'Binovet2026@';
  const seoUsername = process.env.SEO_ADMIN_USERNAME || 'seo';
  const seoPassword = process.env.SEO_ADMIN_PASSWORD || 'BinovetSeo2026@';
  const editorUsername = process.env.EDITOR_ADMIN_USERNAME || 'editor';
  const editorPassword = process.env.EDITOR_ADMIN_PASSWORD || 'BinovetEditor2026@';

  return [
    {
      username: adminUsername,
      email: 'admin@binovet.com.vn',
      name: 'BINOVET SuperAdmin',
      passwordHash: hashPassword(adminPassword),
      role: 'SuperAdmin',
      isActive: true,
    },
    {
      username: seoUsername,
      email: 'seo@binovet.com.vn',
      name: 'Chuyên viên SEO',
      passwordHash: hashPassword(seoPassword),
      role: 'SEO',
      isActive: true,
    },
    {
      username: editorUsername,
      email: 'editor@binovet.com.vn',
      name: 'Biên tập viên nội dung',
      passwordHash: hashPassword(editorPassword),
      role: 'Editor',
      isActive: true,
    },
  ];
}
