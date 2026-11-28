import { ContentImageMeta, FaqItem, SeoAnalysisResult, SeoCheckItem } from '@/types/seo';

export function slugifyVietnamese(input: string): string {
  if (!input) return '';
  return input
    .toLowerCase()
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function stripHtmlToText(html: string): string {
  if (!html) return '';
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeForMatch(text: string): string {
  return text
    .toLowerCase()
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function countOccurrences(haystack: string, needle: string): number {
  const h = haystack.toLowerCase().trim();
  const n = needle.toLowerCase().trim();
  if (!h || !n) return 0;

  let count = 0;
  let pos = 0;
  while ((pos = h.indexOf(n, pos)) !== -1) {
    count++;
    pos += n.length;
  }
  if (count > 0) return count;

  const hNorm = normalizeForMatch(haystack);
  const nNorm = normalizeForMatch(needle);
  if (!nNorm) return 0;
  pos = 0;
  while ((pos = hNorm.indexOf(nNorm, pos)) !== -1) {
    count++;
    pos += nNorm.length;
  }
  return count;
}

function containsKeyword(haystack: string, keyword: string): boolean {
  if (!haystack || !keyword) return false;
  return (
    haystack.toLowerCase().includes(keyword.toLowerCase().trim()) ||
    normalizeForMatch(haystack).includes(normalizeForMatch(keyword))
  );
}

export function isSeoFriendlyFilename(urlOrName: string): boolean {
  if (!urlOrName) return false;
  const clean = urlOrName.split('?')[0].split('#')[0];
  const file = clean.split('/').pop() || '';
  if (!file) return false;
  const base = file.replace(/\.[^.]+$/, '');
  if (!base) return false;
  if (/^(img|dsc|screenshot|image|photo|z\d+|unnamed|untitled)[_-]?\d*$/i.test(base)) {
    return false;
  }
  if (/^\d{10,}$/.test(base)) return false;
  return /^[a-z0-9-]+$/i.test(base) && /[a-z]{3,}/i.test(base);
}

export function extractFilename(url: string): string {
  if (!url) return '';
  return (url.split('?')[0].split('#')[0].split('/').pop() || '').trim();
}

export function extractContentImages(html: string): ContentImageMeta[] {
  if (!html) return [];
  const results: ContentImageMeta[] = [];
  const imgRegex = /<img\b([^>]*)>/gi;
  let match: RegExpExecArray | null;

  while ((match = imgRegex.exec(html)) !== null) {
    const attrs = match[1];
    const srcMatch = attrs.match(/\bsrc\s*=\s*["']([^"']*)["']/i);
    const altMatch = attrs.match(/\balt\s*=\s*["']([^"']*)["']/i);
    const titleMatch = attrs.match(/\btitle\s*=\s*["']([^"']*)["']/i);

    const src = srcMatch?.[1] || '';
    const alt = (altMatch?.[1] || '').trim();
    const title = (titleMatch?.[1] || '').trim();
    const filename = extractFilename(src);

    results.push({
      src,
      alt,
      title,
      filename,
      description: title,
      hasAlt: alt.length > 0,
      isSeoFilename: isSeoFriendlyFilename(src),
    });
  }

  return results;
}

export function updateContentImageAttributes(
  html: string,
  updates: { src: string; newSrc?: string; alt: string; title?: string }[]
): string {
  if (!html || updates.length === 0) return html;
  let indexCounter = 0;

  return html.replace(/<img\b([^>]*)>/gi, (full, attrs: string) => {
    const srcMatch = attrs.match(/\bsrc\s*=\s*["']([^"']*)["']/i);
    const currentSrc = srcMatch?.[1] || '';
    const update = updates[indexCounter] || updates.find((u) => u.src === currentSrc);
    indexCounter++;
    if (!update) return full;

    let nextAttrs = attrs;
    const targetSrc = update.newSrc || currentSrc;

    if (/\bsrc\s*=\s*["'][^"']*["']/i.test(nextAttrs)) {
      nextAttrs = nextAttrs.replace(/\bsrc\s*=\s*["'][^"']*["']/i, `src="${targetSrc}"`);
    } else if (targetSrc) {
      nextAttrs += ` src="${targetSrc}"`;
    }

    const escapedAlt = update.alt.replace(/"/g, '&quot;');
    if (/\balt\s*=\s*["'][^"']*["']/i.test(nextAttrs)) {
      nextAttrs = nextAttrs.replace(/\balt\s*=\s*["'][^"']*["']/i, `alt="${escapedAlt}"`);
    } else {
      nextAttrs += ` alt="${escapedAlt}"`;
    }

    if (update.title !== undefined) {
      const escapedTitle = update.title.replace(/"/g, '&quot;');
      if (/\btitle\s*=\s*["'][^"']*["']/i.test(nextAttrs)) {
        nextAttrs = nextAttrs.replace(/\btitle\s*=\s*["'][^"']*["']/i, `title="${escapedTitle}"`);
      } else if (escapedTitle) {
        nextAttrs += ` title="${escapedTitle}"`;
      }
    }

    return `<img${nextAttrs}>`;
  });
}

export interface AnalyzeArticleInput {
  title?: string;
  slug?: string;
  excerpt?: string;
  content?: string;
  metaTitle?: string;
  metaDescription?: string;
  focusKeyword?: string;
  secondaryKeywords?: string[];
  thumbnail?: string;
  thumbnailAlt?: string;
  thumbnailFilename?: string;
  thumbnailDescription?: string;
  canonicalUrl?: string;
  faqItems?: FaqItem[];
}

export function analyzeArticleSeo(input: AnalyzeArticleInput): SeoAnalysisResult {
  const title = (input.title || '').trim();
  const slug = (input.slug || '').trim();
  const contentHtml = input.content || '';
  const plainText = stripHtmlToText(contentHtml);
  const words = plainText ? plainText.split(/\s+/).filter(Boolean) : [];
  const wordCount = words.length;
  const readingTimeMinutes = Math.max(1, Math.ceil(wordCount / 220));

  const effectiveMetaTitle = (input.metaTitle || title).trim();
  const effectiveMetaDesc = (input.metaDescription || input.excerpt || '').trim();
  const focusKeyword = (input.focusKeyword || '').trim();
  const secondaryKeywords = (input.secondaryKeywords || [])
    .map((k) => k.trim())
    .filter(Boolean);

  const headingOutline: { level: number; text: string }[] = [];
  const headingRegex = /<(h[1-6])\b[^>]*>([\s\S]*?)<\/\1>/gi;
  let hMatch: RegExpExecArray | null;
  while ((hMatch = headingRegex.exec(contentHtml)) !== null) {
    const level = Number(hMatch[1].slice(1));
    const text = stripHtmlToText(hMatch[2]);
    if (text) headingOutline.push({ level, text });
  }

  const h1Count = headingOutline.filter((h) => h.level === 1).length;
  const h2Count = headingOutline.filter((h) => h.level === 2).length;
  const h3Count = headingOutline.filter((h) => h.level === 3).length;
  const h4Count = headingOutline.filter((h) => h.level === 4).length;

  let hasHierarchyIssue = h1Count > 0;
  for (let i = 1; i < headingOutline.length; i++) {
    if (headingOutline[i].level - headingOutline[i - 1].level > 1) {
      hasHierarchyIssue = true;
      break;
    }
  }

  const firstPMatch = contentHtml.match(/<p\b[^>]*>([\s\S]*?)<\/p>/i);
  const firstParagraphText = firstPMatch ? stripHtmlToText(firstPMatch[1]) : plainText.slice(0, 260);

  const kwWordLen = focusKeyword ? focusKeyword.split(/\s+/).filter(Boolean).length : 0;
  const primaryCount = focusKeyword ? countOccurrences(plainText, focusKeyword) : 0;
  const densityPercent =
    wordCount > 0 && primaryCount > 0
      ? Number((((primaryCount * Math.max(1, kwWordLen)) / wordCount) * 100).toFixed(2))
      : 0;

  const inTitle = focusKeyword ? containsKeyword(title, focusKeyword) : false;
  const inMetaTitle = focusKeyword ? containsKeyword(effectiveMetaTitle, focusKeyword) : false;
  const inMetaDescription = focusKeyword ? containsKeyword(effectiveMetaDesc, focusKeyword) : false;
  const inSlug = focusKeyword
    ? slug.toLowerCase().includes(slugifyVietnamese(focusKeyword))
    : false;
  const inFirstParagraph = focusKeyword ? containsKeyword(firstParagraphText, focusKeyword) : false;
  const inHeadings = focusKeyword
    ? headingOutline.some((h) => containsKeyword(h.text, focusKeyword))
    : false;

  let kwStatus: 'optimal' | 'low' | 'high' | 'missing' = 'missing';
  if (focusKeyword) {
    if (primaryCount === 0) kwStatus = 'low';
    else if (densityPercent >= 0.5 && densityPercent <= 2.8) kwStatus = 'optimal';
    else if (densityPercent < 0.5) kwStatus = 'low';
    else kwStatus = 'high';
  }

  const secondaryStats = secondaryKeywords.map((kw) => {
    const cnt = countOccurrences(plainText, kw);
    const len = kw.split(/\s+/).filter(Boolean).length;
    const dens = wordCount > 0 && cnt > 0 ? Number((((cnt * Math.max(1, len)) / wordCount) * 100).toFixed(2)) : 0;
    return {
      keyword: kw,
      count: cnt,
      densityPercent: dens,
      inHeadings: headingOutline.some((h) => containsKeyword(h.text, kw)),
    };
  });

  const contentImages = extractContentImages(contentHtml);
  const missingAltCount = contentImages.filter((i) => !i.hasAlt).length;
  const hasThumbnail = Boolean(input.thumbnail);
  const hasThumbnailAlt = Boolean(input.thumbnailAlt?.trim());
  const thumbFileRef = input.thumbnailFilename?.trim() || input.thumbnail || '';
  const thumbnailFilenameSeoFriendly = isSeoFriendlyFilename(thumbFileRef);
  const hasThumbnailDesc = Boolean(input.thumbnailDescription?.trim());

  const linkRegex = /<a\b[^>]*\bhref\s*=\s*["']([^"']*)["'][^>]*>/gi;
  let internalCount = 0;
  let externalCount = 0;
  let lMatch: RegExpExecArray | null;
  while ((lMatch = linkRegex.exec(contentHtml)) !== null) {
    const href = lMatch[1].trim();
    if (!href || href.startsWith('#')) continue;
    if (href.startsWith('/') || href.includes('binovet.com')) internalCount++;
    else if (/^https?:\/\//i.test(href)) externalCount++;
  }

  const checks: SeoCheckItem[] = [];

  checks.push({
    id: 'focus-keyword',
    category: 'keyword',
    status: focusKeyword ? 'pass' : 'fail',
    label: 'Từ khóa chính (Focus Keyword)',
    detail: focusKeyword
      ? `Đã thiết lập từ khóa chính: "${focusKeyword}".`
      : 'Chưa thiết lập từ khóa chính để đánh giá tối ưu.',
    points: focusKeyword ? 10 : 0,
    maxPoints: 10,
  });

  const mtLen = effectiveMetaTitle.length;
  const mtIdeal = mtLen >= 45 && mtLen <= 65;
  const mtOk = mtLen >= 25 && mtLen <= 75;
  checks.push({
    id: 'meta-title',
    category: 'meta',
    status: mtIdeal && (inMetaTitle || !focusKeyword) ? 'pass' : mtOk ? 'warning' : 'fail',
    label: 'Meta Title chuẩn độ dài (45–65 ký tự) & chứa từ khóa',
    detail:
      mtLen === 0
        ? 'Chưa có Meta Title.'
        : `Độ dài hiện tại: ${mtLen} ký tự${focusKeyword && !inMetaTitle ? ' (chưa chứa từ khóa chính)' : ''}.`,
    points: mtIdeal ? (inMetaTitle || !focusKeyword ? 12 : 8) : mtOk ? 6 : 2,
    maxPoints: 12,
  });

  const mdLen = effectiveMetaDesc.length;
  const mdIdeal = mdLen >= 115 && mdLen <= 165;
  const mdOk = mdLen >= 70 && mdLen <= 185;
  checks.push({
    id: 'meta-description',
    category: 'meta',
    status: mdIdeal && (inMetaDescription || !focusKeyword) ? 'pass' : mdOk ? 'warning' : 'fail',
    label: 'Meta Description chuẩn (115–165 ký tự) & chứa từ khóa',
    detail:
      mdLen === 0
        ? 'Chưa có Meta Description.'
        : `Độ dài hiện tại: ${mdLen} ký tự${focusKeyword && !inMetaDescription ? ' (nên bổ sung từ khóa chính)' : ''}.`,
    points: mdIdeal ? (inMetaDescription || !focusKeyword ? 12 : 8) : mdOk ? 6 : mdLen > 0 ? 3 : 0,
    maxPoints: 12,
  });

  const slugOk = slug.length >= 4 && /^[a-z0-9-]+$/.test(slug);
  checks.push({
    id: 'url-slug',
    category: 'technical',
    status: slugOk && (!focusKeyword || inSlug) ? 'pass' : slugOk ? 'warning' : 'fail',
    label: 'URL Slug ngắn gọn, không dấu & chứa từ khóa',
    detail: !slugOk
      ? 'URL Slug chưa hợp lệ hoặc còn ký tự đặc biệt.'
      : focusKeyword && !inSlug
      ? `Slug "/bai-viet/${slug}" chưa chứa từ khóa chính.`
      : `Slug chuẩn SEO: /bai-viet/${slug}`,
    points: slugOk ? (inSlug || !focusKeyword ? 8 : 5) : 0,
    maxPoints: 8,
  });

  const lenPass = wordCount >= 600;
  const lenWarn = wordCount >= 300;
  checks.push({
    id: 'content-length',
    category: 'content',
    status: lenPass ? 'pass' : lenWarn ? 'warning' : 'fail',
    label: 'Độ dài nội dung (khuyến nghị ≥ 600 từ)',
    detail: `Bài viết hiện có ${wordCount} từ (~${readingTimeMinutes} phút đọc).${!lenPass ? ' Nên mở rộng thêm thông tin chuyên môn.' : ''}`,
    points: lenPass ? 14 : lenWarn ? 8 : wordCount > 100 ? 4 : 0,
    maxPoints: 14,
  });

  const kwPlacementScore =
    focusKeyword && kwStatus === 'optimal' && inFirstParagraph
      ? 12
      : focusKeyword && primaryCount > 0
      ? 7
      : 0;
  checks.push({
    id: 'keyword-density',
    category: 'keyword',
    status:
      !focusKeyword || primaryCount === 0
        ? 'fail'
        : kwStatus === 'optimal' && inFirstParagraph
        ? 'pass'
        : 'warning',
    label: 'Mật độ từ khóa (0.5%–2.8%) & đoạn mở bài',
    detail: !focusKeyword
      ? 'Cần nhập từ khóa chính để phân tích mật độ.'
      : `Xuất hiện ${primaryCount} lần (${densityPercent}%). ${
          inFirstParagraph ? 'Đã có trong đoạn mở đầu.' : 'Nên đưa từ khóa vào đoạn đầu tiên.'
        }`,
    points: kwPlacementScore,
    maxPoints: 12,
  });

  const headingPass = h2Count >= 2 && !hasHierarchyIssue && (!focusKeyword || inHeadings);
  const headingWarn = h2Count >= 1;
  checks.push({
    id: 'heading-structure',
    category: 'heading',
    status: headingPass ? 'pass' : headingWarn ? 'warning' : 'fail',
    label: 'Cấu trúc Heading (H2/H3) rõ ràng & chứa từ khóa',
    detail:
      h2Count === 0
        ? 'Chưa có thẻ H2 trong nội dung bài viết. Hãy chia bài viết thành các mục H2/H3.'
        : `Có ${h2Count} H2, ${h3Count} H3.${hasHierarchyIssue ? ' Lưu ý: Tránh dùng H1 trong nội dung hoặc nhảy cấp Heading.' : ''}${
            focusKeyword && !inHeadings ? ' Nên chèn từ khóa vào ít nhất 1 thẻ H2/H3.' : ''
          }`,
    points: headingPass ? 12 : headingWarn ? 7 : 0,
    maxPoints: 12,
  });

  const imgPts =
    (hasThumbnail ? 3 : 0) +
    (hasThumbnailAlt ? 3 : 0) +
    (thumbnailFilenameSeoFriendly ? 2 : 0) +
    (contentImages.length === 0 || missingAltCount === 0 ? 4 : 1);
  const imgPass = hasThumbnail && hasThumbnailAlt && missingAltCount === 0 && thumbnailFilenameSeoFriendly;
  checks.push({
    id: 'image-seo',
    category: 'image',
    status: imgPass ? 'pass' : imgPts >= 6 ? 'warning' : 'fail',
    label: 'Tối ưu hình ảnh (Thumbnail, ALT, tên file chuẩn SEO)',
    detail: [
      !hasThumbnail ? 'Thiếu ảnh đại diện.' : null,
      !hasThumbnailAlt ? 'Chưa nhập ALT cho ảnh đại diện.' : null,
      !thumbnailFilenameSeoFriendly ? 'Tên file ảnh đại diện chưa thân thiện SEO.' : null,
      missingAltCount > 0 ? `${missingAltCount}/${contentImages.length} ảnh trong bài viết thiếu thuộc tính ALT.` : null,
    ]
      .filter(Boolean)
      .join(' ') || 'Tất cả hình ảnh đã có ALT và tên file tối ưu.',
    points: imgPts,
    maxPoints: 12,
  });

  const hasLinks = internalCount + externalCount > 0;
  const hasFaq = Array.isArray(input.faqItems) && input.faqItems.length > 0;
  const techPts = (hasLinks ? 4 : 0) + (hasFaq ? 4 : input.canonicalUrl ? 2 : 0);
  checks.push({
    id: 'links-and-schema',
    category: 'technical',
    status: hasLinks && hasFaq ? 'pass' : hasLinks || hasFaq ? 'warning' : 'fail',
    label: 'Liên kết nội bộ & Dữ liệu cấu trúc FAQ Schema',
    detail: `Internal links: ${internalCount}, External links: ${externalCount}. FAQ Schema: ${
      hasFaq ? `${input.faqItems!.length} câu hỏi` : 'Chưa có'
    }.`,
    points: techPts,
    maxPoints: 8,
  });

  const score = Math.min(
    100,
    checks.reduce((sum, c) => sum + c.points, 0)
  );
  const grade: 'good' | 'fair' | 'poor' = score >= 80 ? 'good' : score >= 50 ? 'fair' : 'poor';

  return {
    score,
    grade,
    wordCount,
    readingTimeMinutes,
    primaryKeyword: {
      keyword: focusKeyword,
      count: primaryCount,
      densityPercent,
      inTitle,
      inMetaTitle,
      inMetaDescription,
      inSlug,
      inFirstParagraph,
      inHeadings,
      status: kwStatus,
    },
    secondaryKeywords: secondaryStats,
    headings: {
      h1Count,
      h2Count,
      h3Count,
      h4Count,
      outline: headingOutline,
      hasHierarchyIssue,
    },
    images: {
      hasThumbnail,
      thumbnailAlt: hasThumbnailAlt,
      thumbnailFilenameSeoFriendly,
      thumbnailDescription: hasThumbnailDesc,
      contentImages,
      totalContentImages: contentImages.length,
      missingAltCount,
    },
    links: {
      internalCount,
      externalCount,
    },
    checks,
  };
}

export function analyzeEntitySeo(input: {
  title?: string;
  slug?: string;
  metaTitle?: string;
  metaDescription?: string;
  focusKeyword?: string;
  keywords?: string;
  ogImage?: string;
  canonicalUrl?: string;
  schemaType?: string;
  descriptionText?: string;
  thumbnailAlt?: string;
}): { score: number; grade: 'good' | 'fair' | 'poor'; issues: string[] } {
  let score = 0;
  const issues: string[] = [];

  const mt = (input.metaTitle || input.title || '').trim();
  const md = (input.metaDescription || '').trim();
  const fk = (input.focusKeyword || '').trim();
  const slug = (input.slug || '').trim();

  if (mt.length >= 35 && mt.length <= 68) {
    score += 20;
  } else if (mt.length > 0) {
    score += 10;
    issues.push('Meta Title nên dài 35–68 ký tự');
  } else {
    issues.push('Thiếu Meta Title');
  }

  if (md.length >= 100 && md.length <= 165) {
    score += 20;
  } else if (md.length > 0) {
    score += 10;
    issues.push('Meta Description nên dài 100–165 ký tự');
  } else {
    issues.push('Thiếu Meta Description');
  }

  if (fk) {
    score += 15;
    if (containsKeyword(mt, fk)) score += 5;
    else issues.push('Meta Title chưa chứa từ khóa chính');
  } else {
    issues.push('Chưa đặt Từ khóa chính');
  }

  if (input.keywords?.trim()) {
    score += 10;
  } else {
    issues.push('Chưa khai báo Keywords');
  }

  if (slug && /^[a-z0-9/-]+$/i.test(slug)) {
    score += 10;
  } else {
    issues.push('URL Slug chưa tối ưu');
  }

  if (input.ogImage?.trim()) {
    score += 10;
  } else {
    issues.push('Chưa thiết lập ảnh Open Graph');
  }

  if (input.canonicalUrl?.trim() || input.schemaType?.trim()) {
    score += 10;
  } else {
    issues.push('Nên cấu hình Canonical URL / Schema Markup');
  }

  const finalScore = Math.min(100, score);
  const grade = finalScore >= 80 ? 'good' : finalScore >= 50 ? 'fair' : 'poor';
  return { score: finalScore, grade, issues };
}
