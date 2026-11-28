import { MetadataRoute } from 'next';
import { productService, articleService, categoryService, seoService } from '@/services';
import { EntitySeoData } from '@/types/seo';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const settings = await seoService.getSettingsDTO();
  const cfg = settings.sitemapConfig;

  if (!cfg.enabled) {
    return [];
  }

  const baseUrl = (settings.siteUrl || 'https://binovet.com.vn').replace(/\/+$/, '');
  const excluded = new Set((cfg.excludedPaths || []).map((p) => p.trim()));
  const entries: MetadataRoute.Sitemap = [];

  const pushRoute = (
    path: string,
    opts: {
      priority: number;
      changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency'];
      lastModified?: Date;
    }
  ) => {
    if (excluded.has(path)) return;
    entries.push({
      url: `${baseUrl}${path === '/' ? '' : path}`,
      lastModified: opts.lastModified || new Date(),
      changeFrequency: opts.changeFrequency,
      priority: opts.priority,
    });
    if (cfg.includeEnglishLocale) {
      const enPath = path === '/' ? '/en' : `/en${path}`;
      if (!excluded.has(enPath)) {
        entries.push({
          url: `${baseUrl}${enPath}`,
          lastModified: opts.lastModified || new Date(),
          changeFrequency: opts.changeFrequency,
          priority: Number(Math.max(0.1, opts.priority - 0.1).toFixed(1)),
        });
      }
    }
  };

  if (cfg.includeStatic) {
    const pages = await seoService.getPages();
    for (const p of pages) {
      if (p.noIndex) continue;
      const priority = cfg.staticPriorities?.[p.path] ?? (p.path === '/' ? 1.0 : 0.8);
      pushRoute(p.path, {
        priority,
        changeFrequency: p.path === '/' ? 'daily' : 'weekly',
        lastModified: p.updatedAt ? new Date(p.updatedAt) : new Date(),
      });
    }
  }

  if (cfg.includeCategories) {
    const categories = await categoryService.getAll();
    for (const cat of categories as any[]) {
      const seo = (cat.seoData as EntitySeoData) || {};
      if (seo.noIndex) continue;
      pushRoute(`/san-pham/danh-muc/${cat.slug}`, {
        priority: 0.6,
        changeFrequency: 'weekly',
      });
    }
  }

  if (cfg.includeProducts) {
    const products = await productService.getAllSummary();
    for (const product of products as any[]) {
      const seo = (product.seoData as EntitySeoData) || {};
      if (seo.noIndex) continue;
      pushRoute(`/san-pham/${product.slug}`, {
        priority: 0.7,
        changeFrequency: 'weekly',
      });
    }
  }

  if (cfg.includeArticles) {
    const articles = await articleService.getAllSummary();
    for (const article of articles as any[]) {
      if (article.isDraft) continue;
      const seo = (article.seoData as EntitySeoData) || {};
      if (seo.noIndex) continue;
      pushRoute(`/bai-viet/${article.slug}`, {
        priority: 0.7,
        changeFrequency: 'daily',
      });
    }
  }

  for (const custom of cfg.customUrls || []) {
    if (!custom.url) continue;
    const fullUrl = custom.url.startsWith('http')
      ? custom.url
      : `${baseUrl}${custom.url.startsWith('/') ? '' : '/'}${custom.url}`;
    entries.push({
      url: fullUrl,
      lastModified: new Date(),
      changeFrequency: custom.changeFrequency || 'weekly',
      priority: custom.priority ?? 0.5,
    });
  }

  return entries;
}
