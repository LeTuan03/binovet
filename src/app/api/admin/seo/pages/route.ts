import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { requireAdminAuth } from '@/lib/admin-auth';
import { seoService } from '@/services/seo.service';

export async function GET(request: Request) {
  const auth = await requireAdminAuth(request, ['SuperAdmin', 'SEO']);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const pages = await seoService.getPages();
    return NextResponse.json(pages);
  } catch (error: any) {
    console.error('GET /api/admin/seo/pages error:', error);
    return NextResponse.json({ error: error.message || 'Failed to load SEO pages' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const auth = await requireAdminAuth(request, ['SuperAdmin', 'SEO']);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await request.json();
    const { pageKey, ...rest } = body;
    if (!pageKey) {
      return NextResponse.json({ error: 'Thiếu pageKey' }, { status: 400 });
    }
    const updated = await seoService.updatePage(pageKey, rest);
    revalidatePath('/', 'layout');
    revalidatePath('/sitemap.xml');
    return NextResponse.json({ success: true, page: updated });
  } catch (error: any) {
    console.error('POST /api/admin/seo/pages error:', error);
    return NextResponse.json({ error: error.message || 'Failed to save SEO page' }, { status: 500 });
  }
}

