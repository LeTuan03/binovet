import { Metadata } from 'next';
import prisma from '@/lib/prisma';
import { SEO_CONFIG } from '@/lib/seo-config';
import { Locale, localePath } from '@/lib/i18n/config';
import {
  AiProvider,
  EntitySeoData,
  SchemaConfig,
  SeoPageDTO,
  SeoSettingsDTO,
  SitemapConfig,
} from '@/types/seo';
import { analyzeArticleSeo, analyzeEntitySeo } from '@/lib/seo-analyzer';

const DEFAULT_SITEMAP_CONFIG: SitemapConfig = {
  enabled: true,
  includeStatic: true,
  includeCategories: true,
  includeProducts: true,
  includeArticles: true,
  includeEnglishLocale: true,
  excludedPaths: [],
  customUrls: [],
  staticPriorities: {
    '/': 1.0,
    '/san-pham': 0.9,
    '/gioi-thieu': 0.8,
    '/tin-tuc': 0.8,
    '/cam-nang-chan-nuoi': 0.8,
    '/thu-vien': 0.7,
    '/lien-he': 0.7,
  },
};

const DEFAULT_SCHEMA_CONFIG: SchemaConfig = {
  organizationEnabled: true,
  localBusinessEnabled: true,
  websiteEnabled: true,
  organization: {
    name: 'BINOVET',
    alternateName: 'BIOTECHNOLOGY VETERINARY.,J.S.C',
    description: 'Tiên phong sản xuất dược thú y công nghệ USA tại Việt Nam. Nhà máy đạt chuẩn GMP-WHO.',
    logo: '/images/logo.png',
    phone: '+84-915-999-831',
    email: 'pkd.binovet@gmail.com',
    facebook: 'https://www.facebook.com/BiotechVietNam1',
    youtube: 'https://www.youtube.com/@Biotech-VET',
  },
  localBusiness: {
    name: 'BINOVET - Nhà máy sản xuất dược thú y GMP-WHO',
    description: 'Nhà máy sản xuất dược thú y đạt chuẩn GMP-WHO công nghệ Hoa Kỳ',
    telephone: '+84-915-999-831',
    streetAddress: 'Cụm CN Liên Phương, Xã Hồng Vân',
    addressLocality: 'Hà Nội',
    addressCountry: 'VN',
  },
};

const DEFAULT_STATIC_PAGES: Array<{
  pageKey: string;
  pageName: string;
  path: string;
  metaTitle: string;
  metaTitleEn: string;
  metaDescription: string;
  metaDescriptionEn: string;
  keywords: string;
  keywordsEn: string;
  focusKeyword: string;
  schemaType: string;
}> = [
  {
    pageKey: 'home',
    pageName: 'Trang chủ',
    path: '/',
    metaTitle: 'BINOVET - Dược Thú Y Công Nghệ USA Chuẩn GMP-WHO',
    metaTitleEn: 'BINOVET - USA Technology Veterinary Pharmaceuticals (GMP-WHO)',
    metaDescription:
      'BINOVET tự hào là đơn vị tiên phong trong sản xuất và phân phối dược thú y trang trại tại Việt Nam với công nghệ tiên tiến từ Hoa Kỳ. Nhà máy đạt tiêu chuẩn GMP-WHO.',
    metaDescriptionEn:
      'BINOVET is a pioneer in manufacturing and distributing GMP-WHO veterinary pharmaceuticals in Vietnam built on advanced USA biotechnology.',
    keywords: 'dược thú y, binovet, thuốc thú y gmp-who, công nghệ usa, chăm sóc vật nuôi',
    keywordsEn: 'binovet, veterinary medicine, gmp-who, livestock health, usa biotech',
    focusKeyword: 'dược thú y binovet',
    schemaType: 'WebPage',
  },
  {
    pageKey: 'gioi-thieu',
    pageName: 'Giới thiệu',
    path: '/gioi-thieu',
    metaTitle: 'Giới Thiệu - BINOVET | BIOTECHNOLOGY VETERINARY.,J.S.C',
    metaTitleEn: 'About Us - BINOVET | Veterinary Biotechnology JSC',
    metaDescription:
      'Tìm hiểu về BINOVET - BIOTECHNOLOGY VETERINARY.,J.S.C, đơn vị tiên phong trong sản xuất dược thú y công nghệ USA tại Việt Nam.',
    metaDescriptionEn:
      'Discover BINOVET - Veterinary Biotechnology JSC, a pioneer in USA-technology veterinary pharmaceutical manufacturing in Vietnam.',
    keywords: 'giới thiệu binovet, nhà máy dược thú y, lịch sử binovet, tầm nhìn sứ mệnh gmp-who',
    keywordsEn: 'about binovet, veterinary pharmaceutical factory, gmp-who, vision mission',
    focusKeyword: 'giới thiệu binovet',
    schemaType: 'AboutPage',
  },
  {
    pageKey: 'san-pham',
    pageName: 'Sản phẩm',
    path: '/san-pham',
    metaTitle: 'Danh mục Sản phẩm Dược Thú Y - BINOVET',
    metaTitleEn: 'Veterinary Products Catalogue - BINOVET',
    metaDescription:
      'Danh mục các loại dược thú y, thuốc bổ trợ, kháng sinh chất lượng cao từ BINOVET. Sản phẩm đạt chuẩn GMP-WHO với công nghệ tiên tiến từ USA.',
    metaDescriptionEn:
      'Catalogue of high-quality veterinary medicines, supplements and antibiotics from BINOVET. GMP-WHO standard products built on advanced USA technology.',
    keywords: 'sản phẩm dược thú y, thuốc tiêm thú y, thuốc bột, premix, sát trùng chuồng trại',
    keywordsEn: 'veterinary medicine, supplements, antibiotics, binovet, livestock products',
    focusKeyword: 'sản phẩm dược thú y',
    schemaType: 'CollectionPage',
  },
  {
    pageKey: 'tin-tuc',
    pageName: 'Tin tức',
    path: '/tin-tuc',
    metaTitle: 'Tin Tức & Sự Kiện Ngành Thú Y - BINOVET',
    metaTitleEn: 'News & Veterinary Industry Updates - BINOVET',
    metaDescription:
      'Cập nhật tin tức mới nhất về các hoạt động của BINOVET, sự kiện ngành thú y và xu hướng chuyển đổi số trong chăn nuôi hiện đại.',
    metaDescriptionEn:
      'The latest news on BINOVET activities, veterinary industry events and modern livestock farming trends.',
    keywords: 'tin tức binovet, bài viết thú y, sự kiện ngành chăn nuôi, thị trường chăn nuôi',
    keywordsEn: 'binovet news, veterinary articles, livestock industry updates',
    focusKeyword: 'tin tức binovet',
    schemaType: 'CollectionPage',
  },
  {
    pageKey: 'cam-nang-chan-nuoi',
    pageName: 'Cẩm nang chăn nuôi',
    path: '/cam-nang-chan-nuoi',
    metaTitle: 'Cẩm Nang Chăn Nuôi - Kiến Thức & Kỹ Thuật - BINOVET',
    metaTitleEn: 'Farming Handbook - Knowledge & Techniques - BINOVET',
    metaDescription:
      'Chia sẻ kiến thức, kỹ thuật và kinh nghiệm chăn nuôi hiệu quả từ các chuyên gia hàng đầu. Hướng dẫn phòng trị bệnh cho gia súc, gia cầm.',
    metaDescriptionEn:
      'Sharing effective farming knowledge, techniques and disease prevention protocols from veterinary experts.',
    keywords: 'cẩm nang chăn nuôi, kỹ thuật chăn nuôi, phòng bệnh gia súc gia cầm, phác đồ thú y',
    keywordsEn: 'farming handbook, livestock techniques, poultry health, veterinary guide',
    focusKeyword: 'cẩm nang chăn nuôi',
    schemaType: 'CollectionPage',
  },
  {
    pageKey: 'thu-vien',
    pageName: 'Thư viện ảnh & Video',
    path: '/thu-vien',
    metaTitle: 'Thư viện ảnh, Video & Catalogue - BINOVET',
    metaTitleEn: 'Photo, Video & Catalogue Gallery - BINOVET',
    metaDescription:
      'Hình ảnh, video về nhà máy đạt chuẩn GMP-WHO, sản phẩm và tài liệu catalogue chính thức của BINOVET.',
    metaDescriptionEn:
      'Photos, videos and official product catalogues of BINOVET GMP-WHO manufacturing plant.',
    keywords: 'thư viện binovet, catalogue binovet, hình ảnh nhà máy gmp-who',
    keywordsEn: 'binovet gallery, product catalogue, gmp-who factory',
    focusKeyword: 'thư viện binovet',
    schemaType: 'CollectionPage',
  },
  {
    pageKey: 'lien-he',
    pageName: 'Liên hệ',
    path: '/lien-he',
    metaTitle: 'Liên Hệ - BINOVET | Hỗ Trợ Kỹ Thuật Thú Y 24/7',
    metaTitleEn: 'Contact Us - BINOVET | 24/7 Veterinary Technical Support',
    metaDescription:
      'Liên hệ với BINOVET – Chúng tôi luôn sẵn sàng lắng nghe và giải đáp mọi thắc mắc của bạn về dược thú y và kỹ thuật chăn nuôi 24/7.',
    metaDescriptionEn:
      'Contact BINOVET — technical support and consultation on veterinary pharmaceuticals and livestock farming, 24/7.',
    keywords: 'liên hệ binovet, hotline binovet, tư vấn kỹ thuật thú y, địa chỉ nhà máy binovet',
    keywordsEn: 'contact binovet, binovet hotline, veterinary technical support',
    focusKeyword: 'liên hệ binovet',
    schemaType: 'ContactPage',
  },
];

function maskApiKey(key?: string | null): string {
  if (!key) return '';
  if (key.length <= 10) return '••••••••';
  return `${key.slice(0, 6)}••••••${key.slice(-4)}`;
}

export class SeoService {
  async ensureDefaults() {
    const existingSetting = await prisma.seoSetting.findUnique({
      where: { id: BigInt(1) },
      select: { id: true },
    });

    if (!existingSetting) {
      await prisma.seoSetting.createMany({
        data: [
          {
            id: BigInt(1),
            sitemapConfig: DEFAULT_SITEMAP_CONFIG as any,
            schemaConfig: DEFAULT_SCHEMA_CONFIG as any,
          },
        ],
        skipDuplicates: true,
      });
    }

    const existingPages = await prisma.seoPage.findMany({ select: { pageKey: true } });
    const existingKeys = new Set(existingPages.map((p) => p.pageKey));

    const missingPages = DEFAULT_STATIC_PAGES.filter((p) => !existingKeys.has(p.pageKey)).map((p) => {
      const audit = analyzeEntitySeo({
        title: p.metaTitle,
        slug: p.path,
        metaTitle: p.metaTitle,
        metaDescription: p.metaDescription,
        focusKeyword: p.focusKeyword,
        keywords: p.keywords,
        ogImage: SEO_CONFIG.DEFAULT_OG_IMAGE,
        canonicalUrl: `${SEO_CONFIG.BASE_URL}${p.path === '/' ? '' : p.path}`,
        schemaType: p.schemaType,
      });
      return {
        ...p,
        ogTitle: p.metaTitle,
        ogDescription: p.metaDescription,
        ogImage: SEO_CONFIG.DEFAULT_OG_IMAGE,
        canonicalUrl: `${SEO_CONFIG.BASE_URL}${p.path === '/' ? '' : p.path}`,
        seoScore: audit.score,
      };
    });

    if (missingPages.length > 0) {
      await prisma.seoPage.createMany({
        data: missingPages,
        skipDuplicates: true,
      });
    }
  }

  async getRawSettings() {
    await this.ensureDefaults();
    const row = await prisma.seoSetting.findUnique({ where: { id: BigInt(1) } });
    return row!;
  }

  async getSettingsDTO(): Promise<SeoSettingsDTO> {
    const row = await this.getRawSettings();

    const groqDb = row.groqApiKey?.trim() || '';
    const groqEnv = process.env.GROQ_API_KEY?.trim() || '';
    const groqActive = groqDb || groqEnv;

    const orDb = row.openrouterApiKey?.trim() || '';
    const orEnv = process.env.OPENROUTER_API_KEY?.trim() || '';
    const orActive = orDb || orEnv;

    const gemDb = row.geminiApiKey?.trim() || '';
    const gemEnv = process.env.GEMINI_API_KEY?.trim() || '';
    const gemActive = gemDb || gemEnv;

    const provider = (['groq', 'openrouter', 'gemini'].includes(row.aiProvider)
      ? row.aiProvider
      : 'groq') as AiProvider;

    return {
      id: String(row.id),
      siteUrl: row.siteUrl,
      siteName: row.siteName,
      defaultMetaTitle: row.defaultMetaTitle,
      defaultMetaDescription: row.defaultMetaDescription,
      defaultKeywords: row.defaultKeywords,
      defaultOgImage: row.defaultOgImage,
      googleVerification: row.googleVerification,
      bingVerification: row.bingVerification,
      robotsTxt: row.robotsTxt,
      sitemapConfig: {
        ...DEFAULT_SITEMAP_CONFIG,
        ...((row.sitemapConfig as Record<string, any>) || {}),
      },
      schemaConfig: {
        ...DEFAULT_SCHEMA_CONFIG,
        ...((row.schemaConfig as Record<string, any>) || {}),
      },
      aiProvider: provider,
      aiAutoFallback: row.aiAutoFallback ?? true,
      hasGroqApiKey: Boolean(groqActive),
      groqApiKeyMasked: maskApiKey(groqActive),
      groqKeySource: groqDb ? 'database' : groqEnv ? 'env' : 'none',
      groqModel: row.groqModel || 'openai/gpt-oss-120b',
      hasOpenrouterApiKey: Boolean(orActive),
      openrouterApiKeyMasked: maskApiKey(orActive),
      openrouterKeySource: orDb ? 'database' : orEnv ? 'env' : 'none',
      openrouterModel: row.openrouterModel || 'openrouter/free',
      hasGeminiApiKey: Boolean(gemActive),
      geminiApiKeyMasked: maskApiKey(gemActive),
      geminiKeySource: gemDb ? 'database' : gemEnv ? 'env' : 'none',
      geminiModel: row.geminiModel || 'gemini-3.8-flash',
      hasAnyAiKey: Boolean(groqActive || orActive || gemActive),
      geminiDefaultTone: row.geminiDefaultTone,
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  async getAiConfig(): Promise<{
    provider: AiProvider;
    autoFallback: boolean;
    defaultTone: string;
    groq: { apiKey: string; model: string };
    openrouter: { apiKey: string; model: string };
    gemini: { apiKey: string; model: string };
  }> {
    const row = await this.getRawSettings();
    const provider = (['groq', 'openrouter', 'gemini'].includes(row.aiProvider)
      ? row.aiProvider
      : 'groq') as AiProvider;

    return {
      provider,
      autoFallback: row.aiAutoFallback ?? true,
      defaultTone: row.geminiDefaultTone || 'Chuyên nghiệp, chuẩn khoa học thú y',
      groq: {
        apiKey: (row.groqApiKey || process.env.GROQ_API_KEY || '').trim(),
        model: row.groqModel || 'openai/gpt-oss-120b',
      },
      openrouter: {
        apiKey: (row.openrouterApiKey || process.env.OPENROUTER_API_KEY || '').trim(),
        model: row.openrouterModel || 'openrouter/free',
      },
      gemini: {
        apiKey: (row.geminiApiKey || process.env.GEMINI_API_KEY || '').trim(),
        model: row.geminiModel || 'gemini-3.8-flash',
      },
    };
  }

  async getGeminiConfig(): Promise<{ apiKey: string; model: string; defaultTone: string }> {
    const cfg = await this.getAiConfig();
    return {
      apiKey: cfg.gemini.apiKey,
      model: cfg.gemini.model,
      defaultTone: cfg.defaultTone,
    };
  }

  async updateSettings(
    payload: Partial<SeoSettingsDTO> & {
      groqApiKey?: string;
      clearGroqApiKey?: boolean;
      openrouterApiKey?: string;
      clearOpenrouterApiKey?: boolean;
      geminiApiKey?: string;
      clearGeminiApiKey?: boolean;
    }
  ) {
    const current = await this.getRawSettings();
    const dataToUpdate: Record<string, any> = {};

    const stringFields = [
      'siteUrl',
      'siteName',
      'defaultMetaTitle',
      'defaultMetaDescription',
      'defaultKeywords',
      'defaultOgImage',
      'googleVerification',
      'bingVerification',
      'robotsTxt',
      'aiProvider',
      'groqModel',
      'openrouterModel',
      'geminiModel',
      'geminiDefaultTone',
    ] as const;

    for (const f of stringFields) {
      if (typeof payload[f] === 'string') {
        dataToUpdate[f] = payload[f];
      }
    }

    if (typeof payload.aiAutoFallback === 'boolean') {
      dataToUpdate.aiAutoFallback = payload.aiAutoFallback;
    }

    if (payload.sitemapConfig) {
      dataToUpdate.sitemapConfig = {
        ...DEFAULT_SITEMAP_CONFIG,
        ...((current.sitemapConfig as Record<string, any>) || {}),
        ...payload.sitemapConfig,
      };
    }

    if (payload.schemaConfig) {
      dataToUpdate.schemaConfig = {
        ...DEFAULT_SCHEMA_CONFIG,
        ...((current.schemaConfig as Record<string, any>) || {}),
        ...payload.schemaConfig,
      };
    }

    if (payload.clearGroqApiKey) {
      dataToUpdate.groqApiKey = null;
    } else if (typeof payload.groqApiKey === 'string' && payload.groqApiKey.trim()) {
      if (!payload.groqApiKey.includes('••••')) {
        dataToUpdate.groqApiKey = payload.groqApiKey.trim();
      }
    }

    if (payload.clearOpenrouterApiKey) {
      dataToUpdate.openrouterApiKey = null;
    } else if (typeof payload.openrouterApiKey === 'string' && payload.openrouterApiKey.trim()) {
      if (!payload.openrouterApiKey.includes('••••')) {
        dataToUpdate.openrouterApiKey = payload.openrouterApiKey.trim();
      }
    }

    if (payload.clearGeminiApiKey) {
      dataToUpdate.geminiApiKey = null;
    } else if (typeof payload.geminiApiKey === 'string' && payload.geminiApiKey.trim()) {
      if (!payload.geminiApiKey.includes('••••')) {
        dataToUpdate.geminiApiKey = payload.geminiApiKey.trim();
      }
    }

    await prisma.seoSetting.update({
      where: { id: BigInt(1) },
      data: dataToUpdate,
    });

    return this.getSettingsDTO();
  }

  async getPages(): Promise<SeoPageDTO[]> {
    await this.ensureDefaults();
    const rows = await prisma.seoPage.findMany({ orderBy: { id: 'asc' } });
    return rows.map((r) => ({
      id: String(r.id),
      pageKey: r.pageKey,
      pageName: r.pageName,
      path: r.path,
      metaTitle: r.metaTitle,
      metaTitleEn: r.metaTitleEn,
      metaDescription: r.metaDescription,
      metaDescriptionEn: r.metaDescriptionEn,
      keywords: r.keywords,
      keywordsEn: r.keywordsEn,
      focusKeyword: r.focusKeyword,
      secondaryKeywords: r.secondaryKeywords || [],
      canonicalUrl: r.canonicalUrl,
      ogTitle: r.ogTitle,
      ogDescription: r.ogDescription,
      ogImage: r.ogImage,
      noIndex: r.noIndex,
      schemaType: r.schemaType,
      customSchema: r.customSchema,
      seoScore: r.seoScore,
      updatedAt: r.updatedAt.toISOString(),
    }));
  }

  async getPageByKey(pageKey: string): Promise<SeoPageDTO | null> {
    try {
      await this.ensureDefaults();
      const r = await prisma.seoPage.findUnique({ where: { pageKey } });
      if (!r) return null;
      return {
        id: String(r.id),
        pageKey: r.pageKey,
        pageName: r.pageName,
        path: r.path,
        metaTitle: r.metaTitle,
        metaTitleEn: r.metaTitleEn,
        metaDescription: r.metaDescription,
        metaDescriptionEn: r.metaDescriptionEn,
        keywords: r.keywords,
        keywordsEn: r.keywordsEn,
        focusKeyword: r.focusKeyword,
        secondaryKeywords: r.secondaryKeywords || [],
        canonicalUrl: r.canonicalUrl,
        ogTitle: r.ogTitle,
        ogDescription: r.ogDescription,
        ogImage: r.ogImage,
        noIndex: r.noIndex,
        schemaType: r.schemaType,
        customSchema: r.customSchema,
        seoScore: r.seoScore,
        updatedAt: r.updatedAt.toISOString(),
      };
    } catch {
      return null;
    }
  }

  async updatePage(pageKey: string, data: Partial<SeoPageDTO>) {
    await this.ensureDefaults();
    const existing = await prisma.seoPage.findUnique({ where: { pageKey } });
    if (!existing) throw new Error(`Page "${pageKey}" not found`);

    const merged = {
      pageName: data.pageName ?? existing.pageName,
      path: data.path ?? existing.path,
      metaTitle: data.metaTitle ?? existing.metaTitle,
      metaTitleEn: data.metaTitleEn ?? existing.metaTitleEn,
      metaDescription: data.metaDescription ?? existing.metaDescription,
      metaDescriptionEn: data.metaDescriptionEn ?? existing.metaDescriptionEn,
      keywords: data.keywords ?? existing.keywords,
      keywordsEn: data.keywordsEn ?? existing.keywordsEn,
      focusKeyword: data.focusKeyword ?? existing.focusKeyword,
      secondaryKeywords: data.secondaryKeywords ?? existing.secondaryKeywords,
      canonicalUrl: data.canonicalUrl ?? existing.canonicalUrl,
      ogTitle: data.ogTitle ?? existing.ogTitle,
      ogDescription: data.ogDescription ?? existing.ogDescription,
      ogImage: data.ogImage ?? existing.ogImage,
      noIndex: data.noIndex ?? existing.noIndex,
      schemaType: data.schemaType ?? existing.schemaType,
      customSchema: data.customSchema !== undefined ? data.customSchema : existing.customSchema,
    };

    const audit = analyzeEntitySeo({
      title: merged.pageName,
      slug: merged.path,
      metaTitle: merged.metaTitle,
      metaDescription: merged.metaDescription,
      focusKeyword: merged.focusKeyword,
      keywords: merged.keywords,
      ogImage: merged.ogImage,
      canonicalUrl: merged.canonicalUrl,
      schemaType: merged.schemaType,
    });

    const updated = await prisma.seoPage.update({
      where: { pageKey },
      data: {
        ...merged,
        seoScore: audit.score,
      },
    });

    return {
      ...updated,
      id: String(updated.id),
      updatedAt: updated.updatedAt.toISOString(),
    };
  }

  async buildStaticPageMetadata(
    pageKey: string,
    locale: Locale,
    fallback: {
      title: string;
      description: string;
      keywords?: string[];
      path: string;
      image?: string;
    }
  ): Promise<Metadata> {
    let settings: SeoSettingsDTO | null = null;
    let page: SeoPageDTO | null = null;
    try {
      [settings, page] = await Promise.all([this.getSettingsDTO(), this.getPageByKey(pageKey)]);
    } catch {
      // Fallback gracefully
    }

    const baseUrl = (settings?.siteUrl || SEO_CONFIG.BASE_URL).replace(/\/+$/, '');
    const isEn = locale === 'en';
    const title = (isEn ? page?.metaTitleEn || page?.metaTitle : page?.metaTitle) || fallback.title;
    const description =
      (isEn ? page?.metaDescriptionEn || page?.metaDescription : page?.metaDescription) ||
      fallback.description;
    const rawKeywords = (isEn ? page?.keywordsEn || page?.keywords : page?.keywords) || '';
    const keywords = rawKeywords
      ? rawKeywords.split(',').map((k) => k.trim()).filter(Boolean)
      : fallback.keywords || [];

    const canonical =
      page?.canonicalUrl?.trim() ||
      `${baseUrl}${localePath(locale, page?.path || fallback.path)}`;
    const ogTitle = page?.ogTitle?.trim() || title;
    const ogDesc = page?.ogDescription?.trim() || description;
    const ogImage = page?.ogImage?.trim() || fallback.image || settings?.defaultOgImage || SEO_CONFIG.DEFAULT_OG_IMAGE;

    return {
      title,
      description,
      keywords,
      robots: page?.noIndex ? { index: false, follow: false } : { index: true, follow: true },
      openGraph: {
        type: 'website',
        locale: isEn ? 'en_US' : 'vi_VN',
        title: ogTitle,
        description: ogDesc,
        url: canonical,
        siteName: settings?.siteName || SEO_CONFIG.SITE_NAME,
        images: [{ url: ogImage, width: 1200, height: 630, alt: ogTitle }],
      },
      twitter: {
        card: 'summary_large_image',
        title: ogTitle,
        description: ogDesc,
        images: [ogImage],
      },
      alternates: {
        canonical,
        languages: {
          vi: `${baseUrl}${localePath('vi', page?.path || fallback.path)}`,
          en: `${baseUrl}${localePath('en', page?.path || fallback.path)}`,
        },
      },
    };
  }

  buildEntityMetadata(opts: {
    locale: Locale;
    seoData?: EntitySeoData | null;
    siteUrl?: string;
    siteName?: string;
    defaultOgImage?: string;
    path: string;
    fallbackTitle: string;
    fallbackDescription: string;
    fallbackKeywords?: string[];
    fallbackImage?: string;
    ogType?: 'website' | 'article';
    publishedTime?: string;
  }): Metadata {
    const isEn = opts.locale === 'en';
    const seo = opts.seoData || {};
    const baseUrl = (opts.siteUrl || SEO_CONFIG.BASE_URL).replace(/\/+$/, '');

    const title = (isEn ? seo.metaTitleEn || seo.metaTitle : seo.metaTitle) || opts.fallbackTitle;
    const description =
      (isEn ? seo.metaDescriptionEn || seo.metaDescription : seo.metaDescription) ||
      opts.fallbackDescription;

    const rawKw = (isEn ? seo.keywordsEn || seo.keywords : seo.keywords) || '';
    const keywords = rawKw
      ? rawKw.split(',').map((k) => k.trim()).filter(Boolean)
      : opts.fallbackKeywords || [];

    const canonical = seo.canonicalUrl?.trim() || `${baseUrl}${localePath(opts.locale, opts.path)}`;
    const ogTitle = (isEn ? seo.ogTitleEn || seo.ogTitle : seo.ogTitle) || title;
    const ogDesc = (isEn ? seo.ogDescriptionEn || seo.ogDescription : seo.ogDescription) || description;
    const ogImage =
      seo.ogImage?.trim() ||
      opts.fallbackImage ||
      opts.defaultOgImage ||
      SEO_CONFIG.DEFAULT_OG_IMAGE;

    return {
      title,
      description,
      keywords,
      robots: seo.noIndex ? { index: false, follow: false } : { index: true, follow: true },
      openGraph: {
        type: opts.ogType || 'website',
        locale: isEn ? 'en_US' : 'vi_VN',
        title: ogTitle,
        description: ogDesc,
        url: canonical,
        siteName: opts.siteName || SEO_CONFIG.SITE_NAME,
        ...(opts.ogType === 'article' && opts.publishedTime ? { publishedTime: opts.publishedTime } : {}),
        images: [{ url: ogImage, width: 1200, height: 630, alt: seo.thumbnailAlt || ogTitle }],
      },
      twitter: {
        card: 'summary_large_image',
        title: ogTitle,
        description: ogDesc,
        images: [ogImage],
      },
      alternates: {
        canonical,
        languages: {
          vi: `${baseUrl}${localePath('vi', opts.path)}`,
          en: `${baseUrl}${localePath('en', opts.path)}`,
        },
      },
    };
  }

  async getDashboardOverview() {
    await this.ensureDefaults();
    const [pages, categories, products, articles, settings] = await Promise.all([
      this.getPages(),
      prisma.category.findMany({ orderBy: { id: 'asc' } }),
      prisma.product.findMany({ orderBy: { id: 'asc' } }),
      prisma.article.findMany({ orderBy: { id: 'desc' } }),
      this.getSettingsDTO(),
    ]);

    const categoryAudits = categories.map((c) => {
      const seo = (c.seoData as EntitySeoData) || {};
      const audit = analyzeEntitySeo({
        title: c.name,
        slug: c.slug,
        metaTitle: seo.metaTitle || c.name,
        metaDescription: seo.metaDescription,
        focusKeyword: seo.focusKeyword,
        keywords: seo.keywords,
        ogImage: seo.ogImage,
        canonicalUrl: seo.canonicalUrl,
        schemaType: seo.schemaType || 'CollectionPage',
      });
      return {
        id: String(c.id),
        type: 'category' as const,
        title: c.name,
        slug: `/san-pham/danh-muc/${c.slug}`,
        score: c.seoScore > 0 ? c.seoScore : audit.score,
        issues: audit.issues,
        focusKeyword: seo.focusKeyword || '',
      };
    });

    const productAudits = products.map((p) => {
      const seo = (p.seoData as EntitySeoData) || {};
      const audit = analyzeEntitySeo({
        title: p.name,
        slug: p.slug,
        metaTitle: seo.metaTitle || p.name,
        metaDescription: seo.metaDescription || p.description || '',
        focusKeyword: seo.focusKeyword,
        keywords: seo.keywords,
        ogImage: seo.ogImage || p.image,
        canonicalUrl: seo.canonicalUrl,
        schemaType: seo.schemaType || 'Product',
      });
      return {
        id: String(p.id),
        type: 'product' as const,
        title: p.name,
        slug: `/san-pham/${p.slug}`,
        score: p.seoScore > 0 ? p.seoScore : audit.score,
        issues: audit.issues,
        focusKeyword: seo.focusKeyword || '',
      };
    });

    const articleAudits = articles.map((a) => {
      const seo = (a.seoData as EntitySeoData) || {};
      const analysis = analyzeArticleSeo({
        title: a.title,
        slug: a.slug,
        excerpt: a.excerpt,
        content: a.content,
        metaTitle: seo.metaTitle,
        metaDescription: seo.metaDescription,
        focusKeyword: seo.focusKeyword,
        secondaryKeywords: seo.secondaryKeywords,
        thumbnail: a.thumbnail,
        thumbnailAlt: seo.thumbnailAlt,
        thumbnailFilename: seo.thumbnailFilename,
        thumbnailDescription: seo.thumbnailDescription,
        canonicalUrl: seo.canonicalUrl,
        faqItems: seo.faqItems,
      });
      return {
        id: String(a.id),
        type: 'article' as const,
        title: a.title,
        category: a.category,
        isDraft: a.isDraft,
        slug: `/bai-viet/${a.slug}`,
        score: a.seoScore > 0 ? a.seoScore : analysis.score,
        wordCount: analysis.wordCount,
        missingAltCount: analysis.images.missingAltCount,
        focusKeyword: seo.focusKeyword || '',
        issues: analysis.checks.filter((c) => c.status !== 'pass').map((c) => c.label),
      };
    });

    const allScores = [
      ...pages.map((p) => p.seoScore),
      ...categoryAudits.map((c) => c.score),
      ...productAudits.map((p) => p.score),
      ...articleAudits.map((a) => a.score),
    ];

    const avgScore =
      allScores.length > 0
        ? Math.round(allScores.reduce((acc, s) => acc + s, 0) / allScores.length)
        : 0;

    const optimizedCount = allScores.filter((s) => s >= 80).length;
    const warningCount = allScores.filter((s) => s >= 50 && s < 80).length;
    const poorCount = allScores.filter((s) => s < 50).length;

    const needsAttention = [
      ...pages.map((p) => ({
        id: p.pageKey,
        type: 'page' as const,
        title: p.pageName,
        slug: p.path,
        score: p.seoScore,
        focusKeyword: p.focusKeyword,
        issues: p.seoScore < 80 ? ['Cần rà soát Meta/Keywords/OG'] : [],
      })),
      ...articleAudits,
      ...productAudits,
      ...categoryAudits,
    ]
      .sort((a, b) => a.score - b.score)
      .slice(0, 12);

    return {
      summary: {
        totalTracked: allScores.length,
        avgScore,
        optimizedCount,
        warningCount,
        poorCount,
        pagesCount: pages.length,
        categoriesCount: categories.length,
        productsCount: products.length,
        articlesCount: articles.length,
        articlesOptimized: articleAudits.filter((a) => a.score >= 80).length,
        hasGeminiKey: settings.hasAnyAiKey,
        aiProvider: settings.aiProvider,
        geminiModel:
          settings.aiProvider === 'groq'
            ? settings.groqModel
            : settings.aiProvider === 'openrouter'
            ? settings.openrouterModel
            : settings.geminiModel,
      },
      needsAttention,
    };
  }
}

export const seoService = new SeoService();
