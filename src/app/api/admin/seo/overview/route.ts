import { NextResponse } from 'next/server';
import { requireAdminAuth } from '@/lib/admin-auth';
import { seoService } from '@/services/seo.service';

export async function GET(request: Request) {
  const auth = await requireAdminAuth(request, ['SuperAdmin', 'SEO']);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const overview = await seoService.getDashboardOverview();
    return NextResponse.json(overview);
  } catch (error: any) {
    console.error('SEO overview error:', error);
    return NextResponse.json({ error: error.message || 'Failed to load SEO overview' }, { status: 500 });
  }
}

