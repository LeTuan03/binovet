export const dynamic = 'force-dynamic';

import { Metadata } from 'next';
import { Suspense } from 'react';
import AboutContent from './AboutContent';
import { resolveLocale } from '@/lib/i18n/config';
import { seoService } from '@/services';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const locale = resolveLocale((await params).locale);
  const en = locale === 'en';
  return seoService.buildStaticPageMetadata('gioi-thieu', locale, {
    title: en
      ? 'About - BINOVET | Veterinary Biotechnology JSC'
      : 'Giới Thiệu - BINOVET | BIOTECHNOLOGY VETERINARY.,J.S.C',
    description: en
      ? 'Discover BINOVET - Veterinary Biotechnology JSC, a pioneer in USA-technology veterinary pharmaceutical manufacturing in Vietnam.'
      : 'Tìm hiểu về BINOVET - BIOTECHNOLOGY VETERINARY.,J.S.C, đơn vị tiên phong trong sản xuất dược thú y công nghệ USA tại Việt Nam.',
    keywords: en
      ? ['about binovet', 'veterinary biotechnology', 'veterinary pharmaceutical factory', 'binovet history', 'vision mission']
      : ['giới thiệu binovet', 'công ty việt anh', 'nhà máy dược thú y', 'lịch sử binovet', 'tầm nhìn sứ mệnh'],
    path: '/gioi-thieu',
  });
}

export default function Page() {
  return (
    <Suspense fallback={<div className="h-screen w-full flex items-center justify-center">Loading...</div>}>
      <AboutContent />
    </Suspense>
  );
}
