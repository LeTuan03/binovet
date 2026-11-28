import { NextResponse } from 'next/server';
import { seoService } from '@/services/seo.service';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const settings = await seoService.getSettingsDTO();
    const content =
      settings.robotsTxt?.trim() ||
      `User-agent: *\nAllow: /\nDisallow: /admin/\nDisallow: /api/\n\nSitemap: ${settings.siteUrl.replace(/\/+$/, '')}/sitemap.xml`;

    return new NextResponse(content, {
      status: 200,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'public, max-age=300, s-maxage=300',
      },
    });
  } catch {
    return new NextResponse(
      'User-agent: *\nAllow: /\nDisallow: /admin/\nDisallow: /api/\n\nSitemap: https://binovet.com.vn/sitemap.xml',
      {
        status: 200,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      }
    );
  }
}

