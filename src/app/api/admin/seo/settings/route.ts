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
    const settings = await seoService.getSettingsDTO();
    return NextResponse.json(settings);
  } catch (error: any) {
    console.error('GET /api/admin/seo/settings error:', error);
    return NextResponse.json({ error: error.message || 'Failed to fetch SEO settings' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const auth = await requireAdminAuth(request, ['SuperAdmin', 'SEO']);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await request.json();
    const updated = await seoService.updateSettings(body);
    revalidatePath('/', 'layout');
    revalidatePath('/robots.txt');
    revalidatePath('/sitemap.xml');
    return NextResponse.json({ success: true, settings: updated });
  } catch (error: any) {
    console.error('POST /api/admin/seo/settings error:', error);
    return NextResponse.json({ error: error.message || 'Failed to update SEO settings' }, { status: 500 });
  }
}

