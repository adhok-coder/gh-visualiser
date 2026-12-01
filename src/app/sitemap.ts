import type { MetadataRoute } from 'next';

const BASE_URL = 'https://ghviz.vercel.app';

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date('2026-12-01T00:00:00.000Z');
  const routes = ['', '/viewer', '/about', '/contact', '/privacy', '/terms'];

  return routes.map((route) => ({
    url: `${BASE_URL}${route}`,
    lastModified,
    changeFrequency: route === '' ? 'weekly' : 'monthly',
    priority: route === '' ? 1.0 : route === '/viewer' ? 0.9 : 0.6,
  }));
}
