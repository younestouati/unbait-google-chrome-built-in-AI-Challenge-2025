import { LinkRecord } from '../../shared/types';
import { getRelevantAnchorsFromPage } from '../../shared/get-relevant-anchors-from-page';
import { isAnchorInlineInText } from '../is-anchor-inline-text';
import { isLinkToCurrentPage } from '../is-link-to-current-page';
import { keepOnlyBiggestAnchorInNeighbourhood, SiameseTwinRelationship } from '../../utils/headline-utils/keep-only-biggest-anchor-in-neighbourhood';
import { extractHeadlineStylesFromAnchor } from '../../utils/headline-utils/extract-headline-descriptor-from-anchor';
import { findSingleTextNode } from '../../utils/dom-utils/find-single-text-node';
import { findBiggestTextNode } from '../../utils/dom-utils/find-biggest-text-node';
import { getHeadlineTextNodes } from '../../utils/headline-utils/get-headline-text-nodes';
import { wrapTextNodeInSpan } from '../../utils/dom-utils/wrap-node-in-span';
import { HeadlineElementGenerator } from '../../utils/headline-utils/headline-element-generator';
import { processInChunks } from '../../utils/process-in-chunks';
import { wrapSubstring } from '../../utils/dom-utils/wrap-substring';
import { DATA_ATTRIBUTES, CSS_RULE_IDS } from '../constants';
import { AnchorUIController } from '../ui/anchor-ui-controller';
import { showAIHeadline } from '../ui/headline-visibility';
import { isSameDomainOrSubdomain } from '../../utils/domain-utils/domain-matching';
import { HeadlineStyles } from '../../utils';
import { setToggleContract, setOriginalAlignmentOffset, setAIAlignmentOffset, getToggleContract, deleteToggleContract, deleteAlignmentOffsets } from '../toggle-contract-storage';
import { getButtonSize, calculateAlignmentOffset, showToggleButtonAsOn } from '../../utils/toggle-button';
import { Cleanupable } from '../interfaces/cleanupable';

export class HeadlineInjector implements Cleanupable {
  private anchorUIController: AnchorUIController;
  private headlineGenerator: HeadlineElementGenerator;

  constructor(anchorUIController: AnchorUIController) {
    this.anchorUIController = anchorUIController;
    this.headlineGenerator = new HeadlineElementGenerator();
  }

  /**
   * Process all links - show spinners for processing links, inject headlines for ready links
   */
  async processAllLinks(links: Record<string, LinkRecord>): Promise<void> {
    if (Object.keys(links).length === 0) {
      console.log('No processed links found for current domain:', window.location.hostname);
      return;
    }

    const { candidateAnchors } = getRelevantAnchorsFromPage(document, location.origin);

    // Filter anchors that have corresponding processed links
    const anchorsWithRelevantHref = candidateAnchors.filter(anchor => 
      anchor.href in links
    );
    
    // Siamese twin links are placed right next to each other (pointing to the same url) in the same block flow, and with the same font size.
    // Could be <div><a href="some-url">Breaking news:</a> <a href="some-url">Something just happened</a></div>
    const { retainedAnchors, siameseTwinRelationships } = keepOnlyBiggestAnchorInNeighbourhood(anchorsWithRelevantHref);

    // Apply siamese twin markings to DOM
    this.applySiameseTwinMarkings(siameseTwinRelationships);

    // Process each anchor in chunks for performance
    await processInChunks(retainedAnchors, async (anchor) => {
      await this.processAnchor(anchor, links);
    });
  }

  /**
   * Apply siamese twin markings to DOM elements based on explicit relationships
   */
  private applySiameseTwinMarkings(relationships: SiameseTwinRelationship[]): void {
    for (const relationship of relationships) {
      // Mark the main twin
      relationship.mainTwin.setAttribute(DATA_ATTRIBUTES.SIAMESE_TWIN_MAIN, relationship.groupId);

      // Mark all smaller twins to reference the main twin's group ID
      for (const smallerTwin of relationship.smallerTwins) {
        smallerTwin.setAttribute(DATA_ATTRIBUTES.SIAMESE_TWIN_OF, relationship.groupId);
      }
    }
  }

  // CSS anchor refers to CSS anchor-name applied to an element in order to allow another element to refer to it,
  // for the purpose of positioning itself relative to it. So the anchor here is not the HTML anchor element, but rather a CSS anchor name.
  generateCSSAnchorName(anchor: HTMLAnchorElement): string {
    const url = new URL(anchor.href);
    let pathPart = this.cleanPathForAnchorName(url.pathname);

    // Fallback for empty or very short paths
    if (!pathPart || pathPart.length < 3) {
      pathPart = url.hostname.replace(/[^a-zA-Z0-9]/g, '-') + '-page';
    }

    const randomSuffix = Math.random().toString(36).slice(2, 6);

    // Note that the CSS anchor name must be a dashed-ident (ie. start with --)
    return `--unbait-${pathPart}-${randomSuffix}`;
  }

  cleanPathForAnchorName(pathname: string): string {
    return pathname
      .replace(/^\//, '')
      .replace(/\/$/, '')
      .replace(/[^a-zA-Z0-9-_]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .toLowerCase()
      .slice(0, 30);
  }

  /**
   * Find the text node that should serve as the CSS anchor point for UI positioning.
   * Returns the text node whose parent element is positioned closest to the upper-right 
   * corner of the collective headline text block.
   * 
   * Priority order for "upper-right":
   * 1. Topmost (vertical position takes precedence)
   * 2. Rightmost (horizontal position as tiebreaker)
   * 
   * @param headlineFormattingDescriptor - Contains all text nodes in the headline
   * @returns The parent element of the optimal text node for anchor positioning
   */
  private findOptimalCSSAnchorTextNode(headlineFormattingDescriptor: HeadlineStyles): HTMLElement | null {
    const textNodes = headlineFormattingDescriptor.textNodes;
    
    if (!textNodes || textNodes.length === 0) {
      return null;
    }
    
    if (textNodes.length === 1) {
      return textNodes[0].parentElement as HTMLElement;
    }

    // Get parent elements and filter out invalid ones
    let elements = textNodes
      .map(textNode => textNode.parentElement)
      .filter((element): element is HTMLElement => element !== null);

    // Filter out elements that are contained within other elements in the list
    elements = elements.filter(element => {
      // Check if this element is contained within any other element
      return !elements.some(otherElement =>
        otherElement !== element && otherElement.contains(element)
      );
    });

    if (elements.length === 0) {
      console.warn('No valid parent elements found');
      return null;
    }
    
    if (elements.length === 1) {
      return elements[0];
    }

    return this.findOptimalElementUsingRects(elements);
  }

 

/**
 * Pick the element whose box is nearest to the visual "upper-right"
 * of the headline (topmost first, rightmost as tiebreaker).
 *
 * Perf notes:
 * - Does one measurement pass (one getBoundingClientRect() per element).
 * - Avoids offsetParent math and ignores inline/line-box quirks.
 * - Correct under transforms/zoom and sub-pixel layout.
 *
 * Caveats:
 * - If your “headline” can span multiple lines and you want the very first
 *   fragment on the top line, consider using Range.getClientRects() over the
 *   union element instead.
 */
private findOptimalElementUsingRects(elements: HTMLElement[]): HTMLElement | null {
  // Measure once, filter out fully hidden (0x0) boxes
  const candidates = elements
    .map(el => ({ el, r: el.getBoundingClientRect() }))
    .filter(c => c.r.width > 0 && c.r.height > 0);

  if (candidates.length === 0) return null;
  if (candidates.length === 1) return candidates[0].el;

  // Topmost within tolerance, then rightmost
  const minTop = Math.min(...candidates.map(c => c.r.top));
  const pxTol = Math.max(1, window.devicePixelRatio ? 1 / window.devicePixelRatio : 1); // ~1 CSS px tolerance
  const topRow = candidates.filter(c => Math.abs(c.r.top - minTop) <= pxTol);

  const best = topRow.reduce((best, cur) => {
    const bestRight = best.r.right;
    const curRight  = cur.r.right;
    return curRight > bestRight ? cur : best;
  });

  return best.el;
}

  /**
   * Walks up the DOM tree from a given text element until we reach
   * the highest ancestor that:
   *   - shares the same offsetParent, and
   *   - is positioned above its child.
   *
   * This normalizes inline wrappers (e.g., <span>, <strong>) whose
   * bounding boxes can start below the true top of the headline.
   * The result is a more reliable anchor element for placing
   * UI elements at the top-right of a headline.
   */
  private normalizeAnchorTextNode(optimalCSSAnchorTextNode: HTMLElement): HTMLElement {
    while (optimalCSSAnchorTextNode.offsetParent === optimalCSSAnchorTextNode?.parentElement?.offsetParent && optimalCSSAnchorTextNode.offsetTop < optimalCSSAnchorTextNode.parentElement.offsetTop) {
      optimalCSSAnchorTextNode = optimalCSSAnchorTextNode.parentElement;
    }
    return optimalCSSAnchorTextNode;
  }

  /**
   * Process a single anchor - handles complete lifecycle from spinner to toggle button
   */
  private async processAnchor(
    anchor: HTMLAnchorElement,
    links: Record<string, LinkRecord>
  ): Promise<void> {
    const linkRecord = links[anchor.href];
    let headlineFormattingDescriptor: HeadlineStyles | null;
    
    // Validate anchor eligibility
    if (!this.isEligibleForProcessing(anchor, linkRecord)) return;

    // Check if headline is already injected but may need highlighting update
    const existingAiNode = anchor.querySelector(`[${DATA_ATTRIBUTES.AI_GENERATED_CONTENT}]`);
    if (existingAiNode) {
      // Headline already injected, check if we need to add highlighting
      if (linkRecord.highlightedSubstring && !anchor.hasAttribute(DATA_ATTRIBUTES.HIGHLIGHTING_APPLIED)) {
        // Extract formatting to get highlight color
        headlineFormattingDescriptor = extractHeadlineStylesFromAnchor(anchor);
        if (headlineFormattingDescriptor?.highlightColor) {
          this.applyHighlighting(existingAiNode as HTMLElement, linkRecord.highlightedSubstring, headlineFormattingDescriptor.highlightColor);
          anchor.setAttribute(DATA_ATTRIBUTES.HIGHLIGHTING_APPLIED, 'true');
        }
      }
      return;
    }

    // Measure and cache original DOM state BEFORE any processing
    // This ensures measurements are taken on pristine DOM
    const biggestTextNodeMeasurement = findBiggestTextNode(anchor);
    const headlineTextNodesMeasurement = getHeadlineTextNodes(anchor);

    headlineFormattingDescriptor = extractHeadlineStylesFromAnchor(anchor);

    if (!headlineFormattingDescriptor) return;
    
    // Find the optimal text node for CSS anchor positioning (upper-right corner of headline)
    let optimalCSSAnchorTextNode = this.findOptimalCSSAnchorTextNode(headlineFormattingDescriptor);

    if (!optimalCSSAnchorTextNode) {
      console.warn('No optimal anchor text node found, skipping anchor processing');
      return;
    }

    optimalCSSAnchorTextNode = this.normalizeAnchorTextNode(optimalCSSAnchorTextNode);
    
    const buttonSize = getButtonSize(headlineFormattingDescriptor.containerDimensions);

  
    const originalOffset = calculateAlignmentOffset(anchor, optimalCSSAnchorTextNode, buttonSize);
    setOriginalAlignmentOffset(anchor, originalOffset);
    
    const cssAnchorName = optimalCSSAnchorTextNode.style.getPropertyValue("anchor-name") || this.generateCSSAnchorName(anchor);
    optimalCSSAnchorTextNode.style.setProperty("anchor-name", cssAnchorName);
    optimalCSSAnchorTextNode.setAttribute(DATA_ATTRIBUTES.ANCHOR_NAME_SET, 'true');

    // Saving the CSS anchor names to the anchor element, so toggle button can switch between which one to position itself relative to
    anchor.setAttribute(DATA_ATTRIBUTES.CSS_ANCHOR_NAME, cssAnchorName);
    
    // Handle processing status
    switch (linkRecord.processingStatus) {
      case 'pending':
      case 'fetched':
      case 'ai-ready':
      case 'ai-processing': {
        // Still processing - show spinner with appropriate size

        this.anchorUIController.showSpinner(anchor, buttonSize);
        console.log('📝 Link processing in progress, showing spinner:', anchor.href);
        return;
      }
        
      case 'failed':
        console.log('❌ Processing failed, removing UI for anchor:', anchor.href, linkRecord.failureReason);
        this.anchorUIController.hideUnbaitUI(anchor);
        return;
        
      case 'completed':
        if (!linkRecord.generatedHeadline) {
          console.warn('⚠️ Status completed but no headline found:', anchor.href);
          return;
        }
        // Continue to headline injection
        break;
        
      default:
        console.warn('⚠️ Unknown processing status:', linkRecord.processingStatus);
        return;
    }
    // If headline is ready: inject headline and show toggle button

    // Prepare anchor for headline injection
    const singleTextNode = findSingleTextNode(anchor);
    if (singleTextNode?.parentElement === anchor) {
      wrapTextNodeInSpan(singleTextNode);
    }
    // anchor.style.position = 'relative';

    // Generate AI headline elements with proper styling
    const generetedElementsReturnValue = await this.headlineGenerator.generateAIHeadlineElements(
      headlineFormattingDescriptor,
      linkRecord.generatedHeadline,
      {
        originalContentAttribute: DATA_ATTRIBUTES.ORIGINAL_CONTENT,
        aiGeneratedContentAttribute: DATA_ATTRIBUTES.AI_GENERATED_CONTENT
      },
      cssAnchorName
    );

    if (!generetedElementsReturnValue) {
      console.warn('Generation of headline elements failed');
      this.anchorUIController.hideUnbaitUI(anchor);
      return;
    }

    const { result, toggleContract } = generetedElementsReturnValue;
    
    // HeadlineElementGenerator now provides the final contract - no strategy selection needed
    if (!toggleContract) {
      console.error('No toggle contract provided by HeadlineElementGenerator');
      this.anchorUIController.hideUnbaitUI(anchor);
      return;
    }
    
    // Store toggle contract with cached measurements (taken earlier on pristine DOM)
    toggleContract.cachedOriginalMeasurements = {
        biggestTextNode: biggestTextNodeMeasurement || undefined,
        headlineTextNodes: headlineTextNodesMeasurement || undefined
    };

    setToggleContract(anchor, toggleContract);

    // Handle the two distinct headline generation approaches
    if (result.aiNode && result.injectionSiblingNode) {
      // **DOM Injection Approach** (multi-node strategies)
      // New AI nodes are created and injected alongside existing content
      const { aiNode, injectionSiblingNode } = result;
      
      // Apply highlighting to AI node if available (only supported for injection approach)
      if (linkRecord.highlightedSubstring && headlineFormattingDescriptor.highlightColor) {
        this.applyHighlighting(aiNode, linkRecord.highlightedSubstring, headlineFormattingDescriptor.highlightColor);
        anchor.setAttribute(DATA_ATTRIBUTES.HIGHLIGHTING_APPLIED, 'true');
      }

      // Double-check that headline wasn't injected while we were processing
      if (anchor.querySelector(`[${DATA_ATTRIBUTES.AI_GENERATED_CONTENT}]`)) return;

      // Inject AI headline elements into DOM
      injectionSiblingNode.insertAdjacentElement('beforebegin', aiNode);
      aiNode.style.setProperty("anchor-name", cssAnchorName + DATA_ATTRIBUTES.CSS_ANCHOR_NAME_AI_GENERATED_CONTENT_APPENDIX);
      aiNode.setAttribute(DATA_ATTRIBUTES.ANCHOR_NAME_SET, 'true');

      // Hide original text nodes for injection approach
      for (const textNode of headlineFormattingDescriptor.textNodes) {
        const parentElement = textNode.parentElement;
        if (parentElement) {
          parentElement.setAttribute(DATA_ATTRIBUTES.HIDE, 'true');
        }
      }

    } else if (result.element) {
      // **In-Place Replacement Approach** (single-node strategy)  
      // Existing DOM element was modified directly, no new nodes created
      
      // Set CSS anchor name (same element serves as anchor for both toggle states)
      result.element.style.setProperty("anchor-name", cssAnchorName);
      result.element.setAttribute(DATA_ATTRIBUTES.ANCHOR_NAME_SET, 'true');

      // Note: Highlighting not supported for in-place replacement approach (single-node couldn't have had highlights)
    }

    // Mark anchor as processed with modification type
    const modificationType = result.aiNode ? 'injected' : 'in-place';
    anchor.setAttribute(DATA_ATTRIBUTES.ANCHOR_PROCESSED, modificationType);

    // Set up UI controls and show AI headline
    this.anchorUIController.showToggleButton(anchor);
    showAIHeadline(anchor);

    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
    const aiOffset = calculateAlignmentOffset(anchor, (result.aiNode || result.element)!, buttonSize)

    setAIAlignmentOffset(anchor, aiOffset);

    showToggleButtonAsOn(anchor);
  }


  /**
   * Apply highlighting to an AI headline element using the detected highlight color
   */
  private applyHighlighting(aiNode: HTMLElement, highlightedSubstring: string, highlightColor: string): void {
    if (!highlightedSubstring || !highlightColor) {
      return;
    }

    wrapSubstring(aiNode, highlightedSubstring, {
      styles: {
        color: highlightColor
      }
    });
  }


  /**
   * Check if anchor is eligible for processing
   */
  private isEligibleForProcessing(anchor: HTMLAnchorElement, linkRecord?: LinkRecord): boolean {
    if (!anchor.getAttribute('href')) return false;
    if (!linkRecord) return false;
    if (isAnchorInlineInText(anchor)) return false;
    if (isLinkToCurrentPage(anchor)) return false;
    if (!isSameDomainOrSubdomain(anchor.hostname, location.hostname)) return false;

    return true;
  }

  /**
   * Restore all in-place modified elements to their original state.
   * This should be called BEFORE cleanup() to ensure toggle contracts are accessible.
   */
  restore(): void {
    try {
      // Find all anchors that were processed with in-place modification (need restoration)
      const inPlaceAnchors = document.querySelectorAll(`a[${DATA_ATTRIBUTES.ANCHOR_PROCESSED}="in-place"]`);

      inPlaceAnchors.forEach(anchor => {
        if (anchor instanceof HTMLAnchorElement) {
          const toggleContract = getToggleContract(anchor);
          if (toggleContract) {
            // Restore to original state using the toggle contract
            // This restores both text content and original styles for in-place modifications
            toggleContract.showOriginal();

            // Clear old toggle contracts and alignment offsets to ensure fresh state
            // This prevents stale contracts from interfering with re-injection
            deleteToggleContract(anchor);
            deleteAlignmentOffsets(anchor);
          }
        }
      });
    } catch (error) {
      console.error('❌ HeadlineInjector: Error during restore:', error);
    }
  }

  /**
   * Clean up all DOM modifications made by this HeadlineInjector.
   * This includes removing injected elements, attributes, and clearing storage.
   */
  cleanup(): void {
    try {
      // 1. Remove AI-generated content elements from injected processing
      const aiElements = document.querySelectorAll(`a[${DATA_ATTRIBUTES.ANCHOR_PROCESSED}="injected"] [${DATA_ATTRIBUTES.AI_GENERATED_CONTENT}]`);
      aiElements.forEach(element => element.remove());

      // 2. Show all hidden elements (restore original content visibility)
      const hiddenElements = document.querySelectorAll('[data-unbait-hide="true"]');
      hiddenElements.forEach(element => {
        element.removeAttribute('data-unbait-hide');
      });

      // 3. Clean up in-place modification containers
      const originalContentElements = document.querySelectorAll('[data-unbait-original-content]');
      originalContentElements.forEach(element => {
        element.removeAttribute('data-unbait-original-content');
        element.removeAttribute('data-unbait-ai-generated-content');
      });

      // 4. Remove processing markers and clear contracts from processed anchors
      const processedAnchors = document.querySelectorAll(`a[${DATA_ATTRIBUTES.ANCHOR_PROCESSED}]`);
      processedAnchors.forEach(anchor => {
        if (anchor instanceof HTMLAnchorElement) {
          // Clear toggle contracts and alignment offsets
          deleteToggleContract(anchor);
          deleteAlignmentOffsets(anchor);

          // Remove anchor-related attributes to allow reprocessing
          anchor.removeAttribute(DATA_ATTRIBUTES.ANCHOR_PROCESSED);
          anchor.removeAttribute(DATA_ATTRIBUTES.CSS_ANCHOR_NAME);
          anchor.removeAttribute(DATA_ATTRIBUTES.HIGHLIGHTING_APPLIED);

          // Remove anchor-name CSS property from elements we set
          const unbaitAnchorElements = anchor.querySelectorAll(`[${DATA_ATTRIBUTES.ANCHOR_NAME_SET}]`);
          unbaitAnchorElements.forEach(el => {
            if (el instanceof HTMLElement) {
              el.style.removeProperty('anchor-name');
              el.removeAttribute(DATA_ATTRIBUTES.ANCHOR_NAME_SET);
            }
          });
        }
      });

      // 5. Clean up siamese twin attributes and CSS rules
      const siameseTwinElements = document.querySelectorAll(`[${DATA_ATTRIBUTES.SIAMESE_TWIN_OF}]`);
      siameseTwinElements.forEach(element => {
        element.removeAttribute(DATA_ATTRIBUTES.SIAMESE_TWIN_OF);
      });

      const siameseTwinMainElements = document.querySelectorAll(`[${DATA_ATTRIBUTES.SIAMESE_TWIN_MAIN}]`);
      siameseTwinMainElements.forEach(element => {
        element.removeAttribute(DATA_ATTRIBUTES.SIAMESE_TWIN_MAIN);
      });

      // Remove all siamese twin CSS rules (style elements with id starting with siamese twin prefix)
      const siameseTwinRules = document.querySelectorAll(`style[id^="${CSS_RULE_IDS.SIAMESE_TWIN_HIDE_PREFIX}"]`);
      siameseTwinRules.forEach(rule => rule.remove());

    } catch (error) {
      console.error('❌ HeadlineInjector: Error during cleanup:', error);
    }
  }

}