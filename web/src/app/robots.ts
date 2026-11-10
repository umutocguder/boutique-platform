import { MetadataRoute } from 'next';

export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/admin/', '/admin', '/yonetici-masasi-mb2026/', '/yonetici-masasi-mb2026', '/api/'],
    },
    sitemap: 'https://missbetyy.com/sitemap.xml',
  };
}
