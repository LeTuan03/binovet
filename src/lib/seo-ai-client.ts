import { adminFetch } from '@/lib/api';
import { slugifyVietnamese } from '@/lib/seo-analyzer';
import { FaqItem } from '@/types/seo';

export interface GeneratedArticleDraft {
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  metaTitle: string;
  metaDescription: string;
  focusKeyword: string;
  secondaryKeywords: string[];
  faqItems: FaqItem[];
  thumbnailAlt: string;
  thumbnailFilename: string;
  thumbnailDescription: string;
}

export async function generateArticleFromTitleApi(params: {
  title: string;
  category?: string;
  focusKeyword?: string;
  secondaryKeywords?: string;
  wordCount?: number;
  language?: 'vi' | 'en';
}): Promise<GeneratedArticleDraft> {
  const cleanTitle = params.title.trim();
  if (!cleanTitle) {
    throw new Error('Vui lòng nhập tiêu đề bài viết trước.');
  }

  const res = await adminFetch('/api/admin/seo/ai', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      action: 'generate_article',
      topic: cleanTitle,
      focusKeyword: params.focusKeyword || '',
      secondaryKeywords: params.secondaryKeywords || '',
      category: params.category || 'cam-nang',
      wordCount: params.wordCount || 1200,
      language: params.language || 'vi',
    }),
  });

  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(payload?.error || 'Không thể tạo nội dung bài viết bằng AI');
  }

  const d = payload?.data || {};
  const finalTitle = String(d.title || cleanTitle).trim();
  const content = String(d.content || '').trim();
  if (!content) {
    throw new Error('AI không trả về nội dung chi tiết cho bài viết.');
  }

  return {
    title: finalTitle,
    slug: String(d.slug || slugifyVietnamese(finalTitle)).trim(),
    excerpt: String(d.excerpt || '').trim(),
    content,
    metaTitle: String(d.metaTitle || finalTitle).trim(),
    metaDescription: String(d.metaDescription || d.excerpt || '').trim(),
    focusKeyword: String(d.focusKeyword || params.focusKeyword || '').trim(),
    secondaryKeywords: Array.isArray(d.secondaryKeywords)
      ? d.secondaryKeywords.map((s: any) => String(s).trim()).filter(Boolean)
      : [],
    faqItems: Array.isArray(d.faqItems)
      ? d.faqItems.filter((f: any) => f?.question && f?.answer)
      : [],
    thumbnailAlt: String(d.imageSeo?.recommendedAlt || finalTitle).trim(),
    thumbnailFilename: String(d.imageSeo?.recommendedFilename || '').trim(),
    thumbnailDescription: String(d.imageSeo?.recommendedDescription || finalTitle).trim(),
  };
}
