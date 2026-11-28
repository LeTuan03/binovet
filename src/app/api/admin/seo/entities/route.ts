import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import prisma from '@/lib/prisma';
import { requireAdminAuth } from '@/lib/admin-auth';
import { analyzeArticleSeo, analyzeEntitySeo, slugifyVietnamese } from '@/lib/seo-analyzer';
import { EntitySeoData } from '@/types/seo';

export async function GET(request: Request) {
  const auth = await requireAdminAuth(request, ['SuperAdmin', 'SEO', 'Editor']);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const url = new URL(request.url);
  const type = url.searchParams.get('type') || 'all';
  const id = url.searchParams.get('id');

  try {
    if (id && type === 'article') {
      const article = await prisma.article.findUnique({ where: { id: BigInt(id) } });
      if (!article) return NextResponse.json({ error: 'Not found' }, { status: 404 });
      return NextResponse.json(article);
    }

    if (type === 'categories') {
      const categories = await prisma.category.findMany({ orderBy: { id: 'asc' } });
      return NextResponse.json(categories);
    }

    if (type === 'products') {
      const products = await prisma.product.findMany({
        orderBy: { id: 'asc' },
        select: {
          id: true,
          slug: true,
          name: true,
          nameEn: true,
          categoryId: true,
          image: true,
          description: true,
          descriptionEn: true,
          featured: true,
          seoData: true,
          seoScore: true,
        },
      });
      return NextResponse.json(products);
    }

    if (type === 'articles') {
      const articles = await prisma.article.findMany({
        orderBy: { id: 'desc' },
        select: {
          id: true,
          slug: true,
          title: true,
          titleEn: true,
          category: true,
          publishDate: true,
          thumbnail: true,
          excerpt: true,
          excerptEn: true,
          featured: true,
          isDraft: true,
          seoData: true,
          seoScore: true,
          updatedAt: true,
        },
      });
      return NextResponse.json(articles);
    }

    const [categories, products, articles] = await Promise.all([
      prisma.category.findMany({ orderBy: { id: 'asc' } }),
      prisma.product.findMany({
        orderBy: { id: 'asc' },
        select: {
          id: true,
          slug: true,
          name: true,
          nameEn: true,
          categoryId: true,
          image: true,
          description: true,
          seoData: true,
          seoScore: true,
        },
      }),
      prisma.article.findMany({
        orderBy: { id: 'desc' },
        select: {
          id: true,
          slug: true,
          title: true,
          titleEn: true,
          category: true,
          publishDate: true,
          thumbnail: true,
          excerpt: true,
          isDraft: true,
          seoData: true,
          seoScore: true,
        },
      }),
    ]);

    return NextResponse.json({ categories, products, articles });
  } catch (error: any) {
    console.error('GET /api/admin/seo/entities error:', error);
    return NextResponse.json({ error: error.message || 'Failed to fetch entities' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const auth = await requireAdminAuth(request, ['SuperAdmin', 'SEO', 'Editor']);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await request.json();
    const { entityType, id, slug, seoData } = body as {
      entityType: 'category' | 'product' | 'article';
      id: string | number;
      slug?: string;
      seoData: EntitySeoData;
    };

    if (!entityType || !id) {
      return NextResponse.json({ error: 'Thiếu entityType hoặc id' }, { status: 400 });
    }

    const targetId = BigInt(id);
    const cleanSlug = slug ? slugifyVietnamese(slug) : undefined;
    const mergedSeo: EntitySeoData = {
      ...(seoData || {}),
      lastAuditedAt: new Date().toISOString(),
    };

    if (entityType === 'category') {
      const existing = await prisma.category.findUnique({ where: { id: targetId } });
      if (!existing) return NextResponse.json({ error: 'Danh mục không tồn tại' }, { status: 404 });
      const nextSlug = cleanSlug || existing.slug;
      const audit = analyzeEntitySeo({
        title: existing.name,
        slug: nextSlug,
        metaTitle: mergedSeo.metaTitle || existing.name,
        metaDescription: mergedSeo.metaDescription,
        focusKeyword: mergedSeo.focusKeyword,
        keywords: mergedSeo.keywords,
        ogImage: mergedSeo.ogImage,
        canonicalUrl: mergedSeo.canonicalUrl,
        schemaType: mergedSeo.schemaType || 'CollectionPage',
      });

      await prisma.category.update({
        where: { id: targetId },
        data: {
          slug: nextSlug,
          seoData: mergedSeo as any,
          seoScore: audit.score,
        },
      });
      revalidatePath('/', 'layout');
      revalidatePath('/sitemap.xml');
      return NextResponse.json({ success: true, seoScore: audit.score });
    }

    if (entityType === 'product') {
      const existing = await prisma.product.findUnique({ where: { id: targetId } });
      if (!existing) return NextResponse.json({ error: 'Sản phẩm không tồn tại' }, { status: 404 });
      const nextSlug = cleanSlug || existing.slug;
      const audit = analyzeEntitySeo({
        title: existing.name,
        slug: nextSlug,
        metaTitle: mergedSeo.metaTitle || existing.name,
        metaDescription: mergedSeo.metaDescription || existing.description || '',
        focusKeyword: mergedSeo.focusKeyword,
        keywords: mergedSeo.keywords,
        ogImage: mergedSeo.ogImage || existing.image,
        canonicalUrl: mergedSeo.canonicalUrl,
        schemaType: mergedSeo.schemaType || 'Product',
      });

      await prisma.product.update({
        where: { id: targetId },
        data: {
          slug: nextSlug,
          seoData: mergedSeo as any,
          seoScore: audit.score,
        },
      });
      revalidatePath('/', 'layout');
      revalidatePath('/sitemap.xml');
      return NextResponse.json({ success: true, seoScore: audit.score });
    }

    if (entityType === 'article') {
      const existing = await prisma.article.findUnique({ where: { id: targetId } });
      if (!existing) return NextResponse.json({ error: 'Bài viết không tồn tại' }, { status: 404 });
      const nextSlug = cleanSlug || existing.slug;
      const analysis = analyzeArticleSeo({
        title: existing.title,
        slug: nextSlug,
        excerpt: existing.excerpt,
        content: existing.content,
        metaTitle: mergedSeo.metaTitle,
        metaDescription: mergedSeo.metaDescription,
        focusKeyword: mergedSeo.focusKeyword,
        secondaryKeywords: mergedSeo.secondaryKeywords,
        thumbnail: existing.thumbnail,
        thumbnailAlt: mergedSeo.thumbnailAlt,
        thumbnailFilename: mergedSeo.thumbnailFilename,
        thumbnailDescription: mergedSeo.thumbnailDescription,
        canonicalUrl: mergedSeo.canonicalUrl,
        faqItems: mergedSeo.faqItems,
      });

      await prisma.article.update({
        where: { id: targetId },
        data: {
          slug: nextSlug,
          seoData: mergedSeo as any,
          seoScore: analysis.score,
        },
      });
      revalidatePath('/', 'layout');
      revalidatePath('/sitemap.xml');
      return NextResponse.json({ success: true, seoScore: analysis.score });
    }

    return NextResponse.json({ error: 'Invalid entityType' }, { status: 400 });
  } catch (error: any) {
    console.error('POST /api/admin/seo/entities error:', error);
    if (error?.code === 'P2002') {
      return NextResponse.json({ error: 'URL Slug này đã tồn tại trên hệ thống' }, { status: 409 });
    }
    return NextResponse.json({ error: error.message || 'Lỗi lưu dữ liệu SEO' }, { status: 500 });
  }
}

