/**
 * TODO(owner): production domain is not decided yet. Replace this placeholder
 * (also in index.html, robots.txt and sitemap.xml: `grep -rn portfolio.example.com src`).
 */
export const SITE_URL = 'https://portfolio.example.com';
export const OG_IMAGE_PATH = '/assets/og-image.jpg';

export type SeoKey = 'home' | 'education' | 'projects';

export const SEO_PATHS: Record<SeoKey, string> = {
  home: '/',
  education: '/education',
  projects: '/projects'
};

export const OG_LOCALES: Record<string, string> = {
  en: 'en_US',
  es: 'es_ES',
  fr: 'fr_FR'
};
