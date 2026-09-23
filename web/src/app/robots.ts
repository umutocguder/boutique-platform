import { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/admin/', '/admin', '/yonetici-masasi-mb2026/', '/yonetici-masasi-mb2026', '/api/'],
    },
    sitemap: 'https://misbetyy.vercel.app/sitemap.xml',
  };
}
