export interface SanityImage {
  _type?: 'image';
  asset?: {
    _id?: string;
    url: string;
    metadata?: { dimensions?: { width: number; height: number; aspectRatio?: number }; lqip?: string };
  };
  alt: string;
  hotspot?: unknown;
  crop?: unknown;
}

export interface PTBlock {
  _type: string;
  _key: string;
  [key: string]: any;
}

export interface Essay {
  _id: string;
  title: string;
  slug: string;
  summary: string;
  publishedAt: string;
  updatedAt?: string | null;
  status: 'draft' | 'published';
  cover?: (SanityImage & { caption?: string }) | null;
  body: PTBlock[];
  tags?: string[] | null;
  canonicalUrl?: string | null;
  socialImage?: SanityImage | null;
  toc?: 'auto' | 'show' | 'hide' | null;
  /** True only for the bundled sample essay. */
  isPlaceholder?: boolean;
}

export interface EssaySummary
  extends Pick<Essay, '_id' | 'title' | 'slug' | 'summary' | 'publishedAt' | 'isPlaceholder'> {
  readingMinutes: number;
}

export interface AboutPage {
  title: string;
  description?: string | null;
  body: PTBlock[];
  isPlaceholder?: boolean;
}

export interface SiteSettings {
  title: string;
  description: string;
  authorName: string;
  intro: PTBlock[];
  xUrl?: string | null;
  linkedinUrl?: string | null;
  defaultSocialImage?: SanityImage | null;
  isPlaceholder?: boolean;
}
