import { essay } from './essay';
import { about } from './about';
import { siteSettings } from './siteSettings';
import { blockContent, chart, figure, footnoteText, mermaid, pullQuote } from './blocks';

export const schemaTypes = [essay, about, siteSettings, blockContent, footnoteText, figure, chart, mermaid, pullQuote];
export const singletonTypes = new Set(['about', 'siteSettings']);
