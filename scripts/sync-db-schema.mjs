import fs from 'node:fs';
import path from 'node:path';
import pg from 'pg';

const { Pool } = pg;

// Load .env locally if DIRECT_URL / DATABASE_URL are not already injected (Netlify injects them directly)
if (!process.env.DIRECT_URL && !process.env.DATABASE_URL) {
  const envPath = path.resolve(process.cwd(), '.env');
  if (fs.existsSync(envPath)) {
    const raw = fs.readFileSync(envPath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx === -1) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      let val = trimmed.slice(eqIdx + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (!(key in process.env)) {
        process.env[key] = val;
      }
    }
  }
}

const connectionString = process.env.DIRECT_URL || process.env.DATABASE_URL;

if (!connectionString) {
  console.log('[sync-db-schema] No DIRECT_URL or DATABASE_URL found, skipping.');
  process.exit(0);
}

// Additive-only, 100% idempotent DDL matching prisma/schema.prisma.
// Never drops existing or unmanaged tables (e.g. lookup_items, media_gallery).
const statements = [
  // 1. Core tables (CREATE TABLE IF NOT EXISTS)
  `CREATE TABLE IF NOT EXISTS "products" (
    "id" BIGSERIAL NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nameEn" TEXT,
    "categoryId" BIGINT NOT NULL,
    "image" TEXT NOT NULL DEFAULT '',
    "images" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "featured" BOOLEAN NOT NULL DEFAULT false,
    "registrationNumber" TEXT,
    "description" TEXT,
    "descriptionEn" TEXT,
    "specifications" JSONB NOT NULL DEFAULT '[]'::jsonb,
    "specificationsEn" JSONB NOT NULL DEFAULT '[]'::jsonb,
    "seoData" JSONB NOT NULL DEFAULT '{}'::jsonb,
    "seoScore" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "products_pkey" PRIMARY KEY ("id")
  );`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "products_slug_key" ON "products"("slug");`,

  `CREATE TABLE IF NOT EXISTS "categories" (
    "id" BIGSERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "nameEn" TEXT,
    "slug" TEXT NOT NULL,
    "seoData" JSONB NOT NULL DEFAULT '{}'::jsonb,
    "seoScore" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "categories_pkey" PRIMARY KEY ("id")
  );`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "categories_slug_key" ON "categories"("slug");`,

  `CREATE TABLE IF NOT EXISTS "articles" (
    "id" BIGSERIAL NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "titleEn" TEXT,
    "category" TEXT NOT NULL,
    "publishDate" TEXT NOT NULL,
    "thumbnail" TEXT NOT NULL DEFAULT '',
    "excerpt" TEXT NOT NULL DEFAULT '',
    "excerptEn" TEXT,
    "content" TEXT NOT NULL DEFAULT '',
    "contentEn" TEXT,
    "featured" BOOLEAN NOT NULL DEFAULT false,
    "isDraft" BOOLEAN NOT NULL DEFAULT false,
    "seoData" JSONB NOT NULL DEFAULT '{}'::jsonb,
    "seoScore" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "articles_pkey" PRIMARY KEY ("id")
  );`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "articles_slug_key" ON "articles"("slug");`,

  `CREATE TABLE IF NOT EXISTS "jobs" (
    "id" BIGSERIAL NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "titleEn" TEXT,
    "location" TEXT NOT NULL,
    "locationEn" TEXT,
    "date" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "descriptionEn" TEXT,
    "status" TEXT NOT NULL DEFAULT 'active',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "jobs_pkey" PRIMARY KEY ("id")
  );`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "jobs_slug_key" ON "jobs"("slug");`,

  `CREATE TABLE IF NOT EXISTS "banners" (
    "id" BIGSERIAL NOT NULL,
    "image" TEXT NOT NULL DEFAULT '',
    "title" TEXT NOT NULL,
    "titleEn" TEXT,
    "link" TEXT NOT NULL DEFAULT '',
    "status" BOOLEAN NOT NULL DEFAULT true,
    "order" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "banners_pkey" PRIMARY KEY ("id")
  );`,

  `CREATE TABLE IF NOT EXISTS "nav_menus" (
    "id" BIGSERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "nameEn" TEXT,
    "link" TEXT NOT NULL,
    "parent" BIGINT,
    "position" TEXT NOT NULL DEFAULT 'header',
    "order" INTEGER NOT NULL DEFAULT 0,
    "status" BOOLEAN NOT NULL DEFAULT true,
    "hasMega" BOOLEAN NOT NULL DEFAULT false,
    "isButton" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "nav_menus_pkey" PRIMARY KEY ("id")
  );`,

  `CREATE TABLE IF NOT EXISTS "settings" (
    "id" BIGINT NOT NULL DEFAULT 1,
    "data" JSONB NOT NULL DEFAULT '{}'::jsonb,
    CONSTRAINT "settings_pkey" PRIMARY KEY ("id")
  );`,

  `CREATE TABLE IF NOT EXISTS "media_images" (
    "id" BIGSERIAL NOT NULL,
    "url" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "titleEn" TEXT,
    "order" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'active',
    "featured" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "media_images_pkey" PRIMARY KEY ("id")
  );`,

  `CREATE TABLE IF NOT EXISTS "media_videos" (
    "id" BIGSERIAL NOT NULL,
    "url" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "titleEn" TEXT,
    "thumbnail" TEXT NOT NULL DEFAULT '',
    "order" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'active',
    "featured" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "media_videos_pkey" PRIMARY KEY ("id")
  );`,

  `CREATE TABLE IF NOT EXISTS "catalogues" (
    "id" BIGSERIAL NOT NULL,
    "title" TEXT NOT NULL,
    "titleEn" TEXT,
    "size" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "link" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "catalogues_pkey" PRIMARY KEY ("id")
  );`,

  `CREATE TABLE IF NOT EXISTS "contact_requests" (
    "id" BIGSERIAL NOT NULL,
    "fullName" TEXT NOT NULL,
    "phoneNumber" TEXT NOT NULL,
    "emailAddress" TEXT,
    "messageBox" TEXT NOT NULL,
    "locale" TEXT NOT NULL DEFAULT 'vi',
    "status" TEXT NOT NULL DEFAULT 'new',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "contact_requests_pkey" PRIMARY KEY ("id")
  );`,
  `CREATE INDEX IF NOT EXISTS "contact_requests_status_idx" ON "contact_requests"("status");`,

  // 2. Auth & SEO tables
  `CREATE TABLE IF NOT EXISTS "admin_users" (
    "id" BIGSERIAL NOT NULL,
    "username" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'SuperAdmin',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "lastActive" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "admin_users_pkey" PRIMARY KEY ("id")
  );`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "admin_users_username_key" ON "admin_users"("username");`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "admin_users_email_key" ON "admin_users"("email");`,

  `CREATE TABLE IF NOT EXISTS "seo_settings" (
    "id" BIGINT NOT NULL DEFAULT 1,
    "siteUrl" TEXT NOT NULL DEFAULT 'https://binovet.com.vn',
    "siteName" TEXT NOT NULL DEFAULT 'BINOVET',
    "defaultMetaTitle" TEXT NOT NULL DEFAULT 'BINOVET - BIOTECHNOLOGY VETERINARY.,J.S.C',
    "defaultMetaDescription" TEXT NOT NULL DEFAULT 'BINOVET tự hào là đơn vị tiên phong trong sản xuất và phân phối dược thú y trang trại tại Việt Nam với công nghệ tiên tiến từ Hoa Kỳ. Nhà máy đạt tiêu chuẩn GMP-WHO.',
    "defaultKeywords" TEXT NOT NULL DEFAULT 'dược thú y, binovet, chăn nuôi, gmp-who, phòng bệnh vật nuôi, điều trị bệnh thú y',
    "defaultOgImage" TEXT NOT NULL DEFAULT '/images/about.svg',
    "googleVerification" TEXT NOT NULL DEFAULT 'chW742CBbHiq1N1wt4y4l9zpfbcqZhjEOaXaOTVDbcI',
    "bingVerification" TEXT NOT NULL DEFAULT '',
    "robotsTxt" TEXT NOT NULL DEFAULT E'User-agent: *\nAllow: /\nDisallow: /admin/\nDisallow: /api/\n\nSitemap: https://binovet.com.vn/sitemap.xml',
    "sitemapConfig" JSONB NOT NULL DEFAULT '{}'::jsonb,
    "schemaConfig" JSONB NOT NULL DEFAULT '{}'::jsonb,
    "aiProvider" TEXT NOT NULL DEFAULT 'groq',
    "aiAutoFallback" BOOLEAN NOT NULL DEFAULT true,
    "groqApiKey" TEXT,
    "groqModel" TEXT NOT NULL DEFAULT 'openai/gpt-oss-120b',
    "openrouterApiKey" TEXT,
    "openrouterModel" TEXT NOT NULL DEFAULT 'openrouter/free',
    "geminiApiKey" TEXT,
    "geminiModel" TEXT NOT NULL DEFAULT 'gemini-3.8-flash',
    "geminiDefaultTone" TEXT NOT NULL DEFAULT 'Chuyên nghiệp, chuẩn khoa học thú y, dễ hiểu với người chăn nuôi và chủ trang trại',
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "seo_settings_pkey" PRIMARY KEY ("id")
  );`,

  `CREATE TABLE IF NOT EXISTS "seo_pages" (
    "id" BIGSERIAL NOT NULL,
    "pageKey" TEXT NOT NULL,
    "pageName" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "metaTitle" TEXT NOT NULL DEFAULT '',
    "metaTitleEn" TEXT NOT NULL DEFAULT '',
    "metaDescription" TEXT NOT NULL DEFAULT '',
    "metaDescriptionEn" TEXT NOT NULL DEFAULT '',
    "keywords" TEXT NOT NULL DEFAULT '',
    "keywordsEn" TEXT NOT NULL DEFAULT '',
    "focusKeyword" TEXT NOT NULL DEFAULT '',
    "secondaryKeywords" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "canonicalUrl" TEXT NOT NULL DEFAULT '',
    "ogTitle" TEXT NOT NULL DEFAULT '',
    "ogDescription" TEXT NOT NULL DEFAULT '',
    "ogImage" TEXT NOT NULL DEFAULT '',
    "noIndex" BOOLEAN NOT NULL DEFAULT false,
    "schemaType" TEXT NOT NULL DEFAULT 'WebPage',
    "customSchema" JSONB,
    "seoScore" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "seo_pages_pkey" PRIMARY KEY ("id")
  );`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "seo_pages_pageKey_key" ON "seo_pages"("pageKey");`,

  `CREATE TABLE IF NOT EXISTS "ai_generation_logs" (
    "id" BIGSERIAL NOT NULL,
    "action" TEXT NOT NULL,
    "prompt" TEXT NOT NULL,
    "result" JSONB NOT NULL DEFAULT '{}'::jsonb,
    "model" TEXT NOT NULL,
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ai_generation_logs_pkey" PRIMARY KEY ("id")
  );`,

  `CREATE TABLE IF NOT EXISTS "seo_auto_schedules" (
    "id" BIGSERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "frequency" TEXT NOT NULL DEFAULT 'daily',
    "intervalHours" INTEGER NOT NULL DEFAULT 24,
    "runTime" TEXT NOT NULL DEFAULT '08:00',
    "articlesPerRun" INTEGER NOT NULL DEFAULT 1,
    "targetCategory" TEXT NOT NULL DEFAULT 'cam-nang',
    "sourceType" TEXT NOT NULL DEFAULT 'products',
    "targetProductIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "wordCount" INTEGER NOT NULL DEFAULT 1200,
    "language" TEXT NOT NULL DEFAULT 'vi',
    "saveAsDraft" BOOLEAN NOT NULL DEFAULT true,
    "extraPrompt" TEXT NOT NULL DEFAULT '',
    "lastRunAt" TIMESTAMP(3),
    "nextRunAt" TIMESTAMP(3),
    "lastStatus" TEXT NOT NULL DEFAULT 'idle',
    "lastMessage" TEXT NOT NULL DEFAULT '',
    "totalGenerated" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "seo_auto_schedules_pkey" PRIMARY KEY ("id")
  );`,

  // 3. Ensure any newly added columns exist on pre-existing tables
  `ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "nameEn" TEXT;`,
  `ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "descriptionEn" TEXT;`,
  `ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "specificationsEn" JSONB NOT NULL DEFAULT '[]'::jsonb;`,
  `ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "seoData" JSONB NOT NULL DEFAULT '{}'::jsonb;`,
  `ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "seoScore" INTEGER NOT NULL DEFAULT 0;`,

  `ALTER TABLE "categories" ADD COLUMN IF NOT EXISTS "nameEn" TEXT;`,
  `ALTER TABLE "categories" ADD COLUMN IF NOT EXISTS "seoData" JSONB NOT NULL DEFAULT '{}'::jsonb;`,
  `ALTER TABLE "categories" ADD COLUMN IF NOT EXISTS "seoScore" INTEGER NOT NULL DEFAULT 0;`,

  `ALTER TABLE "articles" ADD COLUMN IF NOT EXISTS "titleEn" TEXT;`,
  `ALTER TABLE "articles" ADD COLUMN IF NOT EXISTS "excerptEn" TEXT;`,
  `ALTER TABLE "articles" ADD COLUMN IF NOT EXISTS "contentEn" TEXT;`,
  `ALTER TABLE "articles" ADD COLUMN IF NOT EXISTS "isDraft" BOOLEAN NOT NULL DEFAULT false;`,
  `ALTER TABLE "articles" ADD COLUMN IF NOT EXISTS "seoData" JSONB NOT NULL DEFAULT '{}'::jsonb;`,
  `ALTER TABLE "articles" ADD COLUMN IF NOT EXISTS "seoScore" INTEGER NOT NULL DEFAULT 0;`,

  `ALTER TABLE "banners" ADD COLUMN IF NOT EXISTS "titleEn" TEXT;`,
  `ALTER TABLE "nav_menus" ADD COLUMN IF NOT EXISTS "nameEn" TEXT;`,
  `ALTER TABLE "media_images" ADD COLUMN IF NOT EXISTS "titleEn" TEXT;`,
  `ALTER TABLE "media_videos" ADD COLUMN IF NOT EXISTS "titleEn" TEXT;`,
  `ALTER TABLE "catalogues" ADD COLUMN IF NOT EXISTS "titleEn" TEXT;`,

  `ALTER TABLE "seo_settings" ADD COLUMN IF NOT EXISTS "aiProvider" TEXT NOT NULL DEFAULT 'groq';`,
  `ALTER TABLE "seo_settings" ADD COLUMN IF NOT EXISTS "aiAutoFallback" BOOLEAN NOT NULL DEFAULT true;`,
  `ALTER TABLE "seo_settings" ADD COLUMN IF NOT EXISTS "groqApiKey" TEXT;`,
  `ALTER TABLE "seo_settings" ADD COLUMN IF NOT EXISTS "groqModel" TEXT NOT NULL DEFAULT 'openai/gpt-oss-120b';`,
  `ALTER TABLE "seo_settings" ADD COLUMN IF NOT EXISTS "openrouterApiKey" TEXT;`,
  `ALTER TABLE "seo_settings" ADD COLUMN IF NOT EXISTS "openrouterModel" TEXT NOT NULL DEFAULT 'openrouter/free';`,
];

async function main() {
  const pool = new Pool({
    connectionString,
    max: 1,
    connectionTimeoutMillis: 15_000,
  });

  try {
    console.log('[sync-db-schema] Syncing additive schema changes...');
    for (const sql of statements) {
      await pool.query(sql);
    }
    console.log('[sync-db-schema] Schema is up to date.');
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error('[sync-db-schema] Failed:', err);
  process.exit(1);
});
