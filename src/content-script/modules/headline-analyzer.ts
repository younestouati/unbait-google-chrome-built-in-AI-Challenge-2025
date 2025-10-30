import { getRelevantAnchorsFromPage } from '../../shared/get-relevant-anchors-from-page';
import { extractHeadlineStylesFromAnchor } from '../../utils/headline-utils/extract-headline-descriptor-from-anchor';
import { DATA_ATTRIBUTES } from '../constants';

/**
 * Analyzes headline characteristics on the current page
 */
export class HeadlineAnalyzer {
  
  /**
   * Analyze links on the page to determine if domain uses highlighting in headlines
   * @returns number of links found with highlighting (second most used color)
   */
  analyzeColorUsage(): number {
    const { candidateAnchors } = getRelevantAnchorsFromPage(document, location.origin);
    let highlightLinkCount = 0;

    for (const anchor of candidateAnchors) {
      // Skip links that already have AI content injected
      if (anchor.querySelector(`[${DATA_ATTRIBUTES.AI_GENERATED_CONTENT}]`)) {
        continue;
      }

      // Extract formatting information to check for highlighting
      const headlineFormattingDescriptor = extractHeadlineStylesFromAnchor(anchor);
      if (headlineFormattingDescriptor?.highlightColor) {
        highlightLinkCount++;
      }
    }

    console.log(`[🔍] Analyzed ${candidateAnchors.length} links, found ${highlightLinkCount} with highlighting`);
    return highlightLinkCount;
  }
}