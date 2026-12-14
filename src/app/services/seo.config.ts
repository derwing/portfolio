/** Production domain. Also used in index.html, robots.txt and sitemap.xml. */
export const SITE_URL = 'https://derwing-portfolio.netlify.app';
/** `?v=N` obliga a WhatsApp, LinkedIn y otros a recargar la vista previa al cambiar la imagen. */
export const OG_IMAGE_PATH = '/assets/og-image.jpg?v=2';

export type SeoKey = 'chat' | 'howItWorks' | 'home' | 'education' | 'projects';

export const SEO_PATHS: Record<SeoKey, string> = {
  chat: '/',
  howItWorks: '/how-it-works',
  home: '/home',
  education: '/education',
  projects: '/projects'
};

export const OG_LOCALES: Record<string, string> = {
  en: 'en_US',
  es: 'es_ES',
  fr: 'fr_FR'
};
