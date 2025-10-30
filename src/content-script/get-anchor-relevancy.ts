import { isSlugBasedUrl } from '../shared/article-url-heuristics';
import { Relevancy } from '../shared/types';

/**
 * Evaluates whether an anchor is relevant, and if not, returns the reason why.
 * 
 * @param anchor - The anchor element to evaluate
 * @param doc - The document the anchor belongs to
 * @returns ExcludeReason
 */
export function getAnchorRelevancy(anchor: HTMLAnchorElement, doc: Document, requireSlugBased: boolean, base: string): Relevancy {
  const headers = doc.getElementsByTagName("header");
  // Some pages wrap every link in a header. But for most pages (those with only a sane number of headers - ideally 1), the fact
  // that a link is in a header is a good reason to exclude it.
  const requireNotInHeader = headers.length < 5;

  if (requireNotInHeader && anchor.closest('header')) return 'irrelevant-in-header';
  if (anchor.closest('nav')) return 'irrelevant-in-nav';
  if (anchor.closest('menu')) return 'irrelevant-in-menu';
  if (anchor.closest('footer')) return 'irrelevant-in-footer';
  if (requireSlugBased && !isSlugBasedUrl(new URL(anchor.href, base).href, base)) return 'irrelevant-not-slug-based';

  const cloned = anchor.cloneNode(true) as HTMLElement;
  cloned.querySelectorAll(
    'script, style, noscript, svg, iframe, object, embed, template, figcaption'
  ).forEach(el => el.remove());

  if ((cloned.textContent?.trim() ?? '').length === 0) return 'irrelevant-no-text';

  return 'relevant';
}