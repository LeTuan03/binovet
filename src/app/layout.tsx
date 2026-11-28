import type { Metadata } from "next";
import Script from "next/script";
import { Be_Vietnam_Pro } from 'next/font/google';
import { AntdRegistry } from '@ant-design/nextjs-registry';
import ContentProtection from "@/components/shared/ContentProtection";
import { organizationSchema, localBusinessSchema } from "@/lib/schema";
import { seoService } from "@/services/seo.service";
import NextTopLoader from 'nextjs-toploader';
import Preloader from "@/components/shared/Preloader";
import "./globals.css";

const beVietnamPro = Be_Vietnam_Pro({
  subsets: ['latin', 'vietnamese'],
  display: 'swap',
  weight: ['400', '500', '600', '700', '800'],
  style: ['normal', 'italic'],
  variable: '--font-be-vietnam',
});

export const viewport = {
  width: "device-width",
  initialScale: 1,
};

export async function generateMetadata(): Promise<Metadata> {
  let settings;
  try {
    settings = await seoService.getSettingsDTO();
  } catch {
    settings = null;
  }

  const baseUrl = settings?.siteUrl || "https://binovet.com.vn";
  const siteName = settings?.siteName || "BINOVET";
  const defaultTitle = settings?.defaultMetaTitle || "BINOVET - BIOTECHNOLOGY VETERINARY.,J.S.C";
  const defaultDesc =
    settings?.defaultMetaDescription ||
    "BINOVET tự hào là đơn vị tiên phong trong sản xuất và phân phối dược thú y trang trại tại Việt Nam với công nghệ tiên tiến từ Hoa Kỳ. Nhà máy đạt tiêu chuẩn GMP-WHO.";
  const keywords = (settings?.defaultKeywords || "dược thú y, binovet, chăn nuôi, gmp-who")
    .split(',')
    .map((k) => k.trim())
    .filter(Boolean);
  const defaultOg = settings?.defaultOgImage || "/images/about.svg";

  return {
    title: {
      default: defaultTitle,
      template: `%s | ${siteName}`,
    },
    description: defaultDesc,
    keywords,
    authors: [{ name: `${siteName} Team` }],
    metadataBase: new URL(baseUrl),
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        'max-video-preview': -1,
        'max-image-preview': 'large',
        'max-snippet': -1,
      },
    },
    openGraph: {
      type: "website",
      locale: "vi_VN",
      url: baseUrl,
      siteName,
      title: defaultTitle,
      description: defaultDesc,
      images: [
        {
          url: defaultOg,
          width: 1200,
          height: 630,
          alt: defaultTitle,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: defaultTitle,
      description: defaultDesc,
      images: [defaultOg],
    },
    icons: {
      icon: [
        { url: '/images/favicon-32x32.png', sizes: '32x32', type: 'image/png' },
        { url: '/images/favicon-16x16.png', sizes: '16x16', type: 'image/png' },
        { url: '/images/android-chrome-192x192.png', sizes: '192x192', type: 'image/png' },
        { url: '/images/favicon.ico' },
      ],
      apple: [
        { url: '/images/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
      ],
    },
    manifest: '/images/site.webmanifest',
    verification: {
      google: settings?.googleVerification || 'chW742CBbHiq1N1wt4y4l9zpfbcqZhjEOaXaOTVDbcI',
      ...(settings?.bingVerification ? { other: { 'msvalidate.01': settings.bingVerification } } : {}),
    },
    alternates: {
      canonical: baseUrl,
    },
    category: "veterinary",
    classification: "Pharmaceutical",
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  let settings;
  try {
    settings = await seoService.getSettingsDTO();
  } catch {
    settings = null;
  }

  const baseUrl = (settings?.siteUrl || "https://binovet.com.vn").replace(/\/+$/, '');
  const schemaCfg = settings?.schemaConfig;
  const orgData = schemaCfg?.organization;
  const lbData = schemaCfg?.localBusiness;

  const orgJsonLd = {
    ...organizationSchema,
    "@id": baseUrl,
    url: baseUrl,
    name: orgData?.name || organizationSchema.name,
    alternateName: orgData?.alternateName || organizationSchema.alternateName,
    description: orgData?.description || organizationSchema.description,
    logo: orgData?.logo?.startsWith('http') ? orgData.logo : `${baseUrl}${orgData?.logo || '/images/logo.png'}`,
    sameAs: [orgData?.facebook, orgData?.youtube].filter(Boolean),
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "Customer Support",
      telephone: orgData?.phone || organizationSchema.contactPoint.telephone,
      email: orgData?.email || organizationSchema.contactPoint.email,
    },
  };

  const localBusinessJsonLd = {
    ...localBusinessSchema,
    "@id": `${baseUrl}/#localbusiness`,
    url: baseUrl,
    name: lbData?.name || localBusinessSchema.name,
    description: lbData?.description || localBusinessSchema.description,
    telephone: lbData?.telephone || localBusinessSchema.telephone,
    address: {
      "@type": "PostalAddress",
      streetAddress: lbData?.streetAddress || '',
      addressLocality: lbData?.addressLocality || 'Hà Nội',
      addressCountry: lbData?.addressCountry || 'VN',
    },
  };

  return (
    <html lang="vi" className={beVietnamPro.variable} data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              try {
                var o = new MutationObserver(function(mutations) {
                  mutations.forEach(function(m) {
                    if (m.type === 'attributes' && m.attributeName === 'bis_skin_checked') {
                      m.target.removeAttribute('bis_skin_checked');
                    }
                    if (m.type === 'childList') {
                      m.addedNodes.forEach(function(n) {
                        if (n.nodeType === 1) {
                          if (n.hasAttribute && n.hasAttribute('bis_skin_checked')) n.removeAttribute('bis_skin_checked');
                          if (n.querySelectorAll) n.querySelectorAll('[bis_skin_checked]').forEach(function(el) { el.removeAttribute('bis_skin_checked'); });
                        }
                      });
                    }
                  });
                });
                o.observe(document.documentElement, { attributes: true, attributeFilter: ['bis_skin_checked'], childList: true, subtree: true });
                setTimeout(function() { o.disconnect(); }, 3000);
              } catch(e) {}
            `,
          }}
        />
        {(schemaCfg?.organizationEnabled ?? true) && (
          <Script
            id="organization-schema"
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: JSON.stringify(orgJsonLd) }}
          />
        )}
        {(schemaCfg?.localBusinessEnabled ?? true) && (
          <Script
            id="local-business-schema"
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: JSON.stringify(localBusinessJsonLd) }}
          />
        )}
        {(schemaCfg?.websiteEnabled ?? true) && (
          <Script
            id="website-schema"
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: JSON.stringify({
                "@context": "https://schema.org",
                "@type": "WebSite",
                "url": baseUrl,
                "name": settings?.siteName || "BINOVET",
                "potentialAction": {
                  "@type": "SearchAction",
                  "target": `${baseUrl}/san-pham?search={search_term_string}`,
                  "query-input": "required name=search_term_string"
                }
              })
            }}
          />
        )}
        <meta name="theme-color" content="#0a4d8c" />
      </head>
      <body className={`${beVietnamPro.className} antialiased min-h-screen`} suppressHydrationWarning>
        <NextTopLoader
          color="#d9531f"
          initialPosition={0.08}
          crawlSpeed={200}
          height={3}
          crawl={true}
          showSpinner={false}
          easing="ease"
          speed={200}
          shadow="0 0 10px #d9531f,0 0 5px #d9531f"
        />
        <Preloader />
        <AntdRegistry>
          <ContentProtection />
          <div suppressHydrationWarning>
            {children}
          </div>
        </AntdRegistry>
      </body>
    </html>
  );
}
