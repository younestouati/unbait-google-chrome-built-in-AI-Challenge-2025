import { Relevancy } from "./types";
import { getAnchorRelevancy } from "../content-script/get-anchor-relevancy";
import { urlsIndicateSlugBasedUrlsAreUsed } from "./article-url-heuristics";

export function getRelevantAnchorsFromPage(doc: Document, base: string) {
  const anchors = Array.from(doc.getElementsByTagName("a"));
  const shouldUseUrlHeuristics = urlsIndicateSlugBasedUrlsAreUsed(anchors.map(a => new URL(a.href, base).href));

  const candidateAnchors: HTMLAnchorElement[] = [];
  const nonCandidateAnchors: { anchor: HTMLAnchorElement; excludedReason: Relevancy }[] = [];
  let excludeCount = 0;

  for (const anchor of anchors) {
    try {
      const reason = getAnchorRelevancy(anchor, doc, shouldUseUrlHeuristics, base);
      if (reason === 'relevant') {
        candidateAnchors.push(anchor);
      } else {
        nonCandidateAnchors.push({ anchor, excludedReason: reason });
        excludeCount++;
      }
    } catch (e) {
      console.error('Error processing anchor:', e);
    }
  }

  console.log(`✅ Filtered ${anchors.length} anchors to ${candidateAnchors.length} candidates. Excluded ${excludeCount}.`);

  return { candidateAnchors, nonCandidateAnchors };
}
