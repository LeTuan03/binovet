export const dynamic = 'force-dynamic';

import { Metadata } from 'next';
import ContactContent from './ContactContent';
import { settingService, seoService } from '@/services';
import { resolveLocale } from '@/lib/i18n/config';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const locale = resolveLocale((await params).locale);
  const en = locale === 'en';
  return seoService.buildStaticPageMetadata('lien-he', locale, {
    title: en ? 'Contact - BINOVET | 24/7 Technical Support' : 'Liên Hệ - BINOVET | Hỗ Trợ Kỹ Thuật 24/7',
    description: en
      ? 'Contact BINOVET — we are always ready to listen and answer your questions about veterinary medicines and livestock farming techniques, 24/7.'
      : 'Liên hệ với BINOVET – Chúng tôi luôn sẵn sàng lắng nghe và giải đáp mọi thắc mắc của bạn về dược thú y và kỹ thuật chăn nuôi 24/7.',
    keywords: en
      ? ['contact binovet', 'binovet hotline', 'company address', 'veterinary technical support', 'veterinary consultation']
      : ['liên hệ binovet', 'hotline binovet', 'địa chỉ công ty việt anh', 'hỗ trợ kỹ thuật thú y', 'tư vấn dược thú y'],
    path: '/lien-he',
  });
}

export default async function Page() {
  const settings = (await settingService.get()) as any;
  return <ContactContent settings={settings} />;
}
