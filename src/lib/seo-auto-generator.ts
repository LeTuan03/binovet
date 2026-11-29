import fs from 'node:fs';
import path from 'node:path';
import prisma from '@/lib/prisma';
import { AiImageInput, callAi } from '@/lib/gemini';
import { analyzeArticleSeo, slugifyVietnamese } from '@/lib/seo-analyzer';
import { EntitySeoData } from '@/types/seo';
import { revalidatePath } from 'next/cache';

function formatPublishDateVN(date = new Date()): string {
  const vn = new Date(date.getTime() + 7 * 60 * 60 * 1000);
  const dd = String(vn.getUTCDate()).padStart(2, '0');
  const mm = String(vn.getUTCMonth() + 1).padStart(2, '0');
  const yyyy = vn.getUTCFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export function computeNextRunAt(
  opts: { frequency: string; intervalHours?: number; runTime?: string },
  from = new Date()
): Date {
  const freq = opts.frequency || 'daily';
  if (freq === 'hourly') {
    return new Date(from.getTime() + 60 * 60 * 1000);
  }
  if (freq === 'custom_hours') {
    const hrs = Math.max(1, Number(opts.intervalHours || 24));
    return new Date(from.getTime() + hrs * 60 * 60 * 1000);
  }

  // Daily or Weekly using runTime (HH:mm in UTC+7 / Asia/Ho_Chi_Minh)
  const [hhRaw, mmRaw] = String(opts.runTime || '08:00').split(':');
  const hh = Math.min(23, Math.max(0, Number(hhRaw) || 8));
  const mm = Math.min(59, Math.max(0, Number(mmRaw) || 0));

  const vnOffsetMs = 7 * 60 * 60 * 1000;
  const vnNow = new Date(from.getTime() + vnOffsetMs);
  const targetVn = new Date(
    Date.UTC(vnNow.getUTCFullYear(), vnNow.getUTCMonth(), vnNow.getUTCDate(), hh, mm, 0, 0)
  );
  let targetUtc = new Date(targetVn.getTime() - vnOffsetMs);

  const stepDays = freq === 'weekly' ? 7 : 1;
  if (targetUtc.getTime() <= from.getTime() + 30_000) {
    targetUtc = new Date(targetUtc.getTime() + stepDays * 24 * 60 * 60 * 1000);
  }
  return targetUtc;
}

async function ensureUniqueArticleSlug(baseSlug: string): Promise<string> {
  const clean = slugifyVietnamese(baseSlug) || `bai-viet-${Date.now()}`;
  const existing = await prisma.article.findUnique({ where: { slug: clean }, select: { id: true } });
  if (!existing) return clean;

  for (let i = 2; i <= 20; i++) {
    const candidate = `${clean}-${i}`;
    const found = await prisma.article.findUnique({ where: { slug: candidate }, select: { id: true } });
    if (!found) return candidate;
  }
  return `${clean}-${Date.now().toString().slice(-5)}`;
}

async function collectSystemContext() {
  const [products, categories, articles, settingRow] = await Promise.all([
    prisma.product.findMany({ orderBy: { id: 'asc' } }),
    prisma.category.findMany({ orderBy: { id: 'asc' } }),
    prisma.article.findMany({
      orderBy: { id: 'desc' },
      select: {
        id: true,
        slug: true,
        title: true,
        category: true,
        isDraft: true,
        seoData: true,
      },
    }),
    prisma.setting.findUnique({ where: { id: BigInt(1) } }),
  ]);

  const settingData = (settingRow?.data as Record<string, any>) || {};
  return { products, categories, articles, settingData };
}

function pickAutoTarget(
  ctx: Awaited<ReturnType<typeof collectSystemContext>>,
  opts: {
    sourceType: 'products' | 'categories' | 'mixed';
    productId?: string;
    categoryId?: string;
    targetProductIds?: string[];
  }
): {
  kind: 'product' | 'category';
  product?: any;
  category?: any;
} {
  if (opts.productId) {
    const found = ctx.products.find((p) => String(p.id) === String(opts.productId));
    if (found) {
      const cat = ctx.categories.find((c) => String(c.id) === String(found.categoryId));
      return { kind: 'product', product: found, category: cat };
    }
  }

  if (opts.categoryId) {
    const foundCat = ctx.categories.find((c) => String(c.id) === String(opts.categoryId));
    if (foundCat) {
      return { kind: 'category', category: foundCat };
    }
  }

  // Count how many existing articles already reference each product/category
  const productCounts = new Map<string, number>();
  const categoryCounts = new Map<string, number>();

  for (const a of ctx.articles) {
    const seo = (a.seoData as EntitySeoData) || {};
    if (seo.sourceProductId) {
      productCounts.set(seo.sourceProductId, (productCounts.get(seo.sourceProductId) || 0) + 1);
    }
    if (seo.sourceCategoryId) {
      categoryCounts.set(seo.sourceCategoryId, (categoryCounts.get(seo.sourceCategoryId) || 0) + 1);
    }
  }

  const useCategory =
    opts.sourceType === 'categories' ||
    (opts.sourceType === 'mixed' && ctx.articles.length % 3 === 2 && ctx.categories.length > 0);

  if (!useCategory && ctx.products.length > 0) {
    const pool =
      opts.targetProductIds && opts.targetProductIds.length > 0
        ? ctx.products.filter((p) => opts.targetProductIds!.includes(String(p.id)))
        : ctx.products;
    const candidatePool = pool.length > 0 ? pool : ctx.products;

    const sorted = [...candidatePool].sort((a, b) => {
      const ca = productCounts.get(String(a.id)) || 0;
      const cb = productCounts.get(String(b.id)) || 0;
      if (ca !== cb) return ca - cb;
      // Prefer featured products first when tied
      return Number(Boolean(b.featured)) - Number(Boolean(a.featured));
    });
    const chosen = sorted[0];
    const cat = ctx.categories.find((c) => String(c.id) === String(chosen.categoryId));
    return { kind: 'product', product: chosen, category: cat };
  }

  if (ctx.categories.length > 0) {
    const sortedCats = [...ctx.categories].sort((a, b) => {
      const ca = categoryCounts.get(String(a.id)) || 0;
      const cb = categoryCounts.get(String(b.id)) || 0;
      return ca - cb;
    });
    return { kind: 'category', category: sortedCats[0] };
  }

  throw new Error('Hệ thống chưa có Sản phẩm hoặc Danh mục để làm dữ liệu tạo bài viết.');
}

export interface UploadedImageInput {
  url: string;
  note?: string;
}

export interface UploadedDocumentInput {
  name: string;
  content: string;
}

export interface AutoGenerateOptions {
  sourceType?: 'products' | 'categories' | 'mixed' | 'custom';
  productId?: string;
  categoryId?: string;
  targetProductIds?: string[];
  targetCategory?: string;
  wordCount?: number;
  language?: 'vi' | 'en';
  saveAsDraft?: boolean;
  extraPrompt?: string;
  uploadedImages?: UploadedImageInput[];
  documents?: UploadedDocumentInput[];
  referenceInfo?: string;
  createdBy?: string;
  scheduleId?: string;
}

const MAX_REFERENCE_CHARS = 24_000;
const MAX_MULTIMODAL_IMAGES = 4;
const MAX_IMAGE_BYTES = 3 * 1024 * 1024;

function guessImageMimeType(urlOrPath: string): string {
  const clean = urlOrPath.split('?')[0].split('#')[0].toLowerCase();
  if (clean.endsWith('.png')) return 'image/png';
  if (clean.endsWith('.webp')) return 'image/webp';
  if (clean.endsWith('.gif')) return 'image/gif';
  return 'image/jpeg';
}

async function loadUploadedImagesForAi(images: UploadedImageInput[]): Promise<AiImageInput[]> {
  const results: AiImageInput[] = [];
  const publicRoot = path.normalize(path.join(process.cwd(), 'public') + path.sep);

  for (const img of images.slice(0, MAX_MULTIMODAL_IMAGES)) {
    const url = String(img.url || '').trim();
    if (!url) continue;

    try {
      if (url.startsWith('/uploads/')) {
        const targetPath = path.normalize(path.join(process.cwd(), 'public', url));
        if (!targetPath.startsWith(publicRoot) || !fs.existsSync(targetPath)) continue;
        const stat = fs.statSync(targetPath);
        if (stat.size > MAX_IMAGE_BYTES) continue;
        const buf = fs.readFileSync(targetPath);
        results.push({
          mimeType: guessImageMimeType(url),
          data: buf.toString('base64'),
        });
      } else if (/^https?:\/\//i.test(url)) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 4000);
        try {
          const res = await fetch(url, { signal: controller.signal });
          if (!res.ok) continue;
          const contentType = res.headers.get('content-type') || guessImageMimeType(url);
          if (!contentType.startsWith('image/')) continue;
          const buf = Buffer.from(await res.arrayBuffer());
          if (buf.length > MAX_IMAGE_BYTES) continue;
          results.push({
            mimeType: contentType.split(';')[0].trim(),
            data: buf.toString('base64'),
          });
        } finally {
          clearTimeout(timer);
        }
      }
    } catch {
      // Non-fatal: text prompt still carries image URLs and notes
    }
  }

  return results;
}

function buildUserReferenceBlock(options: AutoGenerateOptions): string {
  const sections: string[] = [];
  const refInfo = String(options.referenceInfo || '').trim();
  if (refInfo) {
    sections.push(`THÔNG TIN BỔ SUNG TỪ NGƯỜI DÙNG:\n${refInfo}`);
  }

  const docs = Array.isArray(options.documents) ? options.documents : [];
  for (const doc of docs) {
    const name = String(doc?.name || 'Tài liệu').trim();
    const content = String(doc?.content || '').trim();
    if (!content) continue;
    sections.push(`--- TÀI LIỆU ĐÍNH KÈM: ${name} ---\n${content}`);
  }

  if (sections.length === 0) return '';
  const combined = sections.join('\n\n');
  if (combined.length <= MAX_REFERENCE_CHARS) return combined;
  return `${combined.slice(0, MAX_REFERENCE_CHARS)}\n\n[...Tài liệu đã được rút gọn để vừa ngữ cảnh AI...]`;
}

export async function generateArticleFromSystemData(options: AutoGenerateOptions = {}) {
  const ctx = await collectSystemContext();
  const isCustomMode = options.sourceType === 'custom';
  const uploadedImages = Array.isArray(options.uploadedImages)
    ? options.uploadedImages.filter((img) => Boolean(img?.url?.trim()))
    : [];
  const documents = Array.isArray(options.documents)
    ? options.documents.filter((d) => Boolean(d?.content?.trim()))
    : [];
  const extraPrompt = String(options.extraPrompt || '').trim();
  const referenceInfo = String(options.referenceInfo || '').trim();

  if (
    isCustomMode &&
    !extraPrompt &&
    !referenceInfo &&
    documents.length === 0 &&
    uploadedImages.length === 0
  ) {
    throw new Error(
      'Vui lòng nhập prompt, tải lên hình ảnh hoặc cung cấp tài liệu/thông tin liên quan để AI tạo bài viết.'
    );
  }

  const target = isCustomMode
    ? null
    : pickAutoTarget(ctx, {
        sourceType: (options.sourceType as 'products' | 'categories' | 'mixed') || 'products',
        productId: options.productId,
        categoryId: options.categoryId,
        targetProductIds: options.targetProductIds,
      });

  const lang = options.language === 'en' ? 'English' : 'Tiếng Việt';
  const targetCategory = options.targetCategory || 'cam-nang';
  const wordCount = Math.max(600, Math.min(3000, Number(options.wordCount || 1200)));
  const saveAsDraft = options.saveAsDraft !== false;

  const existingTitles = ctx.articles.slice(0, 25).map((a) => `- ${a.title} (/bai-viet/${a.slug})`).join('\n');
  const relatedLinks = ctx.articles
    .filter((a) => !a.isDraft)
    .slice(0, 4)
    .map((a) => `- ${a.title}: /bai-viet/${a.slug}`)
    .join('\n');

  let sourceBlock = '';
  let sourceLabel = '';
  let defaultThumbnail = '/images/default-article.svg';

  if (target?.kind === 'product' && target.product) {
    const p = target.product;
    const cat = target.category;
    const specs = Array.isArray(p.specifications) ? p.specifications : [];
    const specsText = specs
      .map((s: any) => `  + ${s.title}: ${s.content}`)
      .join('\n');

    sourceLabel = `Sản phẩm: ${p.name}`;
    if (p.image && !p.image.includes('default-product')) {
      defaultThumbnail = p.image;
    }

    sourceBlock = `NGUỒN DỮ LIỆU SẢN PHẨM THỰC TẾ TRONG HỆ THỐNG:
- Tên sản phẩm: ${p.name}
- Danh mục: ${cat?.name || 'Dược thú y'} (Link danh mục: /san-pham/danh-muc/${cat?.slug || ''})
- Link sản phẩm: /san-pham/${p.slug}
- Số đăng ký: ${p.registrationNumber || 'Đạt chuẩn GMP-WHO BINOVET'}
- Mô tả sản phẩm: ${p.description || ''}
- Thông số kỹ thuật từ hệ thống:
${specsText || '  + Sản phẩm thú y chất lượng cao từ BINOVET'}`;
  } else if (target?.category) {
    const c = target.category;
    const catProducts = ctx.products
      .filter((p) => String(p.categoryId) === String(c.id))
      .slice(0, 5)
      .map((p) => `  + ${p.name} (/san-pham/${p.slug}): ${p.description || ''}`)
      .join('\n');

    sourceLabel = `Danh mục: ${c.name}`;
    sourceBlock = `NGUỒN DỮ LIỆU DANH MỤC SẢN PHẨM TRONG HỆ THỐNG:
- Tên danh mục: ${c.name}
- Link danh mục: /san-pham/danh-muc/${c.slug}
- Các sản phẩm tiêu biểu thuộc danh mục này:
${catProducts || '  + Các dòng dược thú y đạt chuẩn GMP-WHO của BINOVET'}`;
  } else {
    const sysCats = ctx.categories
      .slice(0, 8)
      .map((c) => `  + ${c.name}: /san-pham/danh-muc/${c.slug}`)
      .join('\n');
    const sysProds = ctx.products
      .slice(0, 8)
      .map((p) => `  + ${p.name}: /san-pham/${p.slug}`)
      .join('\n');

    sourceLabel =
      documents.length > 0 || uploadedImages.length > 0
        ? `Tổng hợp dữ liệu riêng (${[
            documents.length > 0 ? `${documents.length} tài liệu` : '',
            uploadedImages.length > 0 ? `${uploadedImages.length} ảnh` : '',
          ]
            .filter(Boolean)
            .join(', ')})`
        : 'Prompt & Thông tin tùy chỉnh';

    sourceBlock = `DANH MỤC & SẢN PHẨM BINOVET CÓ SẴN ĐỂ THAM CHIẾU / CHÈN INTERNAL LINK NẾU PHÙ HỢP:
- Danh mục:
${sysCats || '  + /san-pham'}
- Sản phẩm tiêu biểu:
${sysProds || '  + /san-pham'}`;
  }

  if (uploadedImages.length > 0) {
    defaultThumbnail = uploadedImages[0].url;
    if (target) {
      sourceLabel = `${sourceLabel} (+${uploadedImages.length} ảnh)`;
    }
  }
  if (target && (documents.length > 0 || referenceInfo)) {
    sourceLabel = `${sourceLabel} (+tài liệu)`;
  }

  const userRefBlock = buildUserReferenceBlock({ ...options, documents, referenceInfo });
  const imagesPromptBlock =
    uploadedImages.length > 0
      ? `HÌNH ẢNH NGƯỜI DÙNG ĐÃ TẢI LÊN (BẮT BUỘC sử dụng đúng URL dưới đây, KHÔNG tự bịa URL ảnh):
${uploadedImages
  .map(
    (img, idx) =>
      `  ${idx + 1}. URL: ${img.url}${img.note ? ` | Mô tả/ngữ cảnh từ người dùng: ${img.note}` : ''}`
  )
  .join('\n')}
Yêu cầu xử lý hình ảnh:
- Chèn trực tiếp các ảnh trên vào các vị trí phù hợp trong HTML "content" bằng thẻ <figure><img src="URL_CHÍNH_XÁC" alt="Mô tả chuẩn SEO chứa từ khóa" /><figcaption>Chú thích ngắn gọn, giá trị</figcaption></figure>.
- Chọn 1 URL trong danh sách trên phù hợp nhất làm ảnh đại diện ở trường "selectedThumbnail" (mặc định ảnh #1).`
      : '';

  const companyInfo = `THÔNG TIN DOANH NGHIỆP:
- Công ty: ${ctx.settingData.companyName || 'BINOVET - BIOTECHNOLOGY VETERINARY.,J.S.C'}
- Slogan: ${ctx.settingData.intro_slogan || 'Đồng hành cùng ngành chăn nuôi toàn cầu'}
- Hotline kỹ thuật: ${ctx.settingData.hotline1 || '0915 999 831'}`;

  const prompt = `Hãy phân tích và tổng hợp TOÀN BỘ dữ liệu đầu vào dưới đây (dữ liệu hệ thống, prompt mục tiêu, tài liệu/thông tin liên quan và hình ảnh người dùng cung cấp) để xây dựng một bài viết hoàn chỉnh, đúng mục tiêu và chuẩn SEO (KHÔNG trùng lặp chủ đề với các bài đã có).

${companyInfo}

${sourceBlock}

${extraPrompt ? `PROMPT / MỤC TIÊU & YÊU CẦU TỪ NGƯỜI DÙNG:\n${extraPrompt}\n` : ''}
${userRefBlock ? `TÀI LIỆU & THÔNG TIN LIÊN QUAN NGƯỜI DÙNG CUNG CẤP (ƯU TIÊN PHÂN TÍCH & TỔNG HỢP CHÍNH XÁC):\n${userRefBlock}\n` : ''}
${imagesPromptBlock ? `${imagesPromptBlock}\n` : ''}
CÁC BÀI VIẾT ĐÃ CÓ TRONG HỆ THỐNG (tránh trùng tiêu đề/góc viết; có thể chọn 1-2 link phù hợp để chèn internal link tự nhiên):
${existingTitles || '- Chưa có bài viết'}

LIÊN KẾT NỘI BỘ GỢI Ý:
${relatedLinks || '- Trang sản phẩm: /san-pham'}

CẤU HÌNH ĐẦU RA:
- Chuyên mục bài viết: ${targetCategory === 'cam-nang' ? 'Cẩm nang chăn nuôi (hướng dẫn kỹ thuật, phòng trị bệnh, quy trình thực tế)' : targetCategory === 'tin-nganh' ? 'Tin ngành thú y & chăn nuôi' : 'Tin nội bộ / Giải pháp BINOVET'}
- Ngôn ngữ: ${lang}
- Độ dài mục tiêu: khoảng ${wordCount} từ

YÊU CẦU KỸ THUẬT SEO BẮT BUỘC:
1. Phân tích sâu và bám sát thông tin thực tế từ dữ liệu hệ thống và tài liệu người dùng cung cấp (không bịa đặt số liệu hoặc tên thuốc ngoài dữ liệu).
2. Chèn ít nhất 1-2 liên kết nội bộ (<a href="/san-pham/...">...</a> hoặc <a href="/san-pham/danh-muc/...">...</a> hoặc <a href="/bai-viet/...">...</a>) có thật ở trên một cách tự nhiên.
3. Đoạn mở bài đầu tiên (<p>) phải chứa từ khóa chính.
4. Dùng thẻ <h2> và <h3> rõ ràng (KHÔNG dùng thẻ <h1> trong content HTML), kết hợp <p>, <ul><li>, <strong>${uploadedImages.length > 0 ? ', và <figure><img ... /><figcaption>...</figcaption></figure> cho các ảnh đã tải lên' : ''}.
5. Meta Title 50-62 ký tự; Meta Description 130-158 ký tự đều chứa từ khóa chính.
6. Sinh kèm 3-4 câu hỏi FAQ thực tế và gợi ý ALT + tên file ảnh chuẩn SEO.

Trả về duy nhất 1 JSON hợp lệ theo cấu trúc:
{
  "title": "...",
  "slug": "url-slug-khong-dau",
  "excerpt": "...",
  "metaTitle": "...",
  "metaDescription": "...",
  "focusKeyword": "...",
  "secondaryKeywords": ["...", "...", "..."],
  "selectedThumbnail": "${uploadedImages[0]?.url || ''}",
  "content": "<h2>...</h2><p>...</p>...",
  "faqItems": [
    { "question": "...", "answer": "..." }
  ],
  "imageSeo": {
    "recommendedAlt": "...",
    "recommendedFilename": "ten-file-chuan-seo.webp",
    "recommendedDescription": "..."
  }
}`;

  const aiImages = uploadedImages.length > 0 ? await loadUploadedImagesForAi(uploadedImages) : [];
  const aiRes = await callAi({ prompt, jsonMode: true, temperature: 0.7, images: aiImages });
  const generated = aiRes.json || {};

  const title = String(generated.title || '').trim();
  if (!title || !generated.content) {
    throw new Error('AI không trả về đầy đủ tiêu đề và nội dung bài viết.');
  }

  const selectedThumbCandidate = String(generated.selectedThumbnail || '').trim();
  const finalThumbnail =
    uploadedImages.find((img) => img.url === selectedThumbCandidate)?.url || defaultThumbnail;

  const uniqueSlug = await ensureUniqueArticleSlug(generated.slug || title);
  const secondaryKeywords = Array.isArray(generated.secondaryKeywords)
    ? generated.secondaryKeywords.map((s: any) => String(s).trim()).filter(Boolean)
    : [];
  const faqItems = Array.isArray(generated.faqItems)
    ? generated.faqItems.filter((f: any) => f?.question && f?.answer)
    : [];

  const seoData: EntitySeoData = {
    metaTitle: String(generated.metaTitle || title).trim(),
    metaDescription: String(generated.metaDescription || generated.excerpt || '').trim(),
    focusKeyword: String(generated.focusKeyword || '').trim(),
    secondaryKeywords,
    keywords: [generated.focusKeyword, ...secondaryKeywords].filter(Boolean).join(', '),
    ogTitle: String(generated.metaTitle || title).trim(),
    ogDescription: String(generated.metaDescription || generated.excerpt || '').trim(),
    ogImage: finalThumbnail,
    schemaType: targetCategory === 'cam-nang' ? 'HowTo' : 'NewsArticle',
    faqItems,
    thumbnailAlt: String(generated.imageSeo?.recommendedAlt || uploadedImages[0]?.note || title).trim(),
    thumbnailFilename: String(generated.imageSeo?.recommendedFilename || `${uniqueSlug}.webp`).trim(),
    thumbnailDescription: String(generated.imageSeo?.recommendedDescription || title).trim(),
    ...(uploadedImages.length > 0
      ? {
          imagesMeta: uploadedImages.map((img, i) => ({
            url: img.url,
            alt: img.note || (i === 0 ? String(generated.imageSeo?.recommendedAlt || title).trim() : title),
            description: img.note || undefined,
          })),
        }
      : {}),
    autoGenerated: true,
    sourceProductId: target?.product ? String(target.product.id) : undefined,
    sourceCategoryId: target?.category ? String(target.category.id) : undefined,
    sourceLabel,
    scheduleId: options.scheduleId,
    lastAuditedAt: new Date().toISOString(),
  };

  const analysis = analyzeArticleSeo({
    title,
    slug: uniqueSlug,
    excerpt: generated.excerpt || '',
    content: generated.content || '',
    metaTitle: seoData.metaTitle,
    metaDescription: seoData.metaDescription,
    focusKeyword: seoData.focusKeyword,
    secondaryKeywords,
    thumbnail: finalThumbnail,
    thumbnailAlt: seoData.thumbnailAlt,
    thumbnailFilename: seoData.thumbnailFilename,
    thumbnailDescription: seoData.thumbnailDescription,
    faqItems,
  });

  const created = await prisma.article.create({
    data: {
      slug: uniqueSlug,
      title,
      category: targetCategory,
      publishDate: formatPublishDateVN(),
      thumbnail: finalThumbnail,
      excerpt: String(generated.excerpt || '').trim(),
      content: String(generated.content || '').trim(),
      featured: false,
      isDraft: saveAsDraft,
      seoData: seoData as any,
      seoScore: analysis.score,
    },
  });

  await prisma.aiGenerationLog.create({
    data: {
      action: 'auto_generate_from_data',
      prompt: `${sourceLabel}${extraPrompt ? ` | ${extraPrompt.slice(0, 120)}` : ''} -> ${title}`,
      result: {
        articleId: String(created.id),
        slug: created.slug,
        isDraft: created.isDraft,
        seoScore: created.seoScore,
        sourceLabel,
        imageCount: uploadedImages.length,
        documentCount: documents.length,
        hasReferenceInfo: Boolean(referenceInfo),
      },
      model: aiRes.model,
      createdBy: options.createdBy || 'auto-scheduler',
    },
  });

  if (!saveAsDraft) {
    revalidatePath('/', 'layout');
    revalidatePath('/sitemap.xml');
  }

  return {
    id: String(created.id),
    slug: created.slug,
    title: created.title,
    category: created.category,
    isDraft: created.isDraft,
    seoScore: created.seoScore,
    sourceLabel,
    model: aiRes.model,
  };
}

const runningScheduleIds = new Set<string>();

export async function executeScheduleById(scheduleId: string, triggeredBy = 'scheduler') {
  if (runningScheduleIds.has(scheduleId)) {
    return { skipped: true, reason: 'Schedule is already running' };
  }
  runningScheduleIds.add(scheduleId);

  try {
    const schedule = await prisma.seoAutoSchedule.findUnique({
      where: { id: BigInt(scheduleId) },
    });
    if (!schedule) throw new Error('Không tìm thấy lịch tự động');

    await prisma.seoAutoSchedule.update({
      where: { id: schedule.id },
      data: { lastStatus: 'running', lastMessage: 'Đang tạo bài viết...' },
    });

    const count = Math.max(1, Math.min(5, schedule.articlesPerRun || 1));
    const createdArticles = [];

    for (let i = 0; i < count; i++) {
      const art = await generateArticleFromSystemData({
        sourceType: (schedule.sourceType as any) || 'products',
        targetProductIds: schedule.targetProductIds || [],
        targetCategory: schedule.targetCategory || 'cam-nang',
        wordCount: schedule.wordCount || 1200,
        language: (schedule.language as 'vi' | 'en') || 'vi',
        saveAsDraft: schedule.saveAsDraft !== false,
        extraPrompt: schedule.extraPrompt || '',
        createdBy: triggeredBy,
        scheduleId: String(schedule.id),
      });
      createdArticles.push(art);
    }

    const now = new Date();
    const nextRun = computeNextRunAt(
      {
        frequency: schedule.frequency,
        intervalHours: schedule.intervalHours,
        runTime: schedule.runTime,
      },
      now
    );

    await prisma.seoAutoSchedule.update({
      where: { id: schedule.id },
      data: {
        lastRunAt: now,
        nextRunAt: nextRun,
        lastStatus: 'success',
        lastMessage: `Đã tạo ${createdArticles.length} bài (${createdArticles.map((a) => a.title).join('; ')})`,
        totalGenerated: { increment: createdArticles.length },
      },
    });

    return { success: true, articles: createdArticles };
  } catch (error: any) {
    const now = new Date();
    await prisma.seoAutoSchedule
      .update({
        where: { id: BigInt(scheduleId) },
        data: {
          lastRunAt: now,
          lastStatus: 'error',
          lastMessage: error?.message || 'Lỗi khi chạy lịch tự động',
        },
      })
      .catch(() => {});
    throw error;
  } finally {
    runningScheduleIds.delete(scheduleId);
  }
}

export async function runDueSchedules() {
  const now = new Date();
  const dueSchedules = await prisma.seoAutoSchedule.findMany({
    where: {
      isActive: true,
      OR: [{ nextRunAt: { lte: now } }, { nextRunAt: null }],
    },
    orderBy: { id: 'asc' },
  });

  const results = [];
  for (const sch of dueSchedules) {
    try {
      const res = await executeScheduleById(String(sch.id), 'cron-scheduler');
      results.push({ scheduleId: String(sch.id), ...res });
    } catch (e: any) {
      results.push({ scheduleId: String(sch.id), error: e?.message || 'Failed' });
    }
  }
  return results;
}
