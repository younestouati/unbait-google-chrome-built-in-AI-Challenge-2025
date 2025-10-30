import { LinkRecord } from '../../shared/types';
import { getAnchorRelevancy } from '../get-anchor-relevancy';

/**
 * Pure utility function to convert anchor element to LinkRecord
 */
export function anchorToLinkRecord(anchor: HTMLAnchorElement): LinkRecord {
  const href = new URL(anchor.href, location.origin).href;
  return {
    href,
    source: 'content',
    relevancy: getAnchorRelevancy(anchor, document, false, location.origin), // Consider passing value from settings, rather than hardcoding false
    lastSeen: Date.now(),
    processingStatus: 'pending',
  };
}

/**
 * Pure utility function to check if a link record represents a relevant link
 */
export function isLinkRecordRelevant(linkRecord: LinkRecord): boolean {
  return linkRecord.relevancy === 'relevant';
}

/**
 * Link observer service for detecting new anchors via mutation observer
 */
export class LinkObserver {
  private mutationObserver?: MutationObserver;
  private onNewLinksCallback?: (links: LinkRecord[]) => void;

  /**
   * Start observing DOM mutations for new anchors
   */
  startObserving(onNewLinks: (links: LinkRecord[]) => void): void {
    this.onNewLinksCallback = onNewLinks;
    
    this.mutationObserver = new MutationObserver(records => {
      // Extract new anchors directly in callback - no need for separate method
      const newAnchors: HTMLAnchorElement[] = [];
      
      records.forEach(record => {
        record.addedNodes.forEach(node => {
          if (node instanceof HTMLAnchorElement && node.href) {
            newAnchors.push(node);
          } else if (node instanceof Element) {
            const anchorsInNode = Array.from(
              node.querySelectorAll('a[href]') as NodeListOf<HTMLAnchorElement>
            );
            newAnchors.push(...anchorsInNode);
          }
        });
      });
      
      if (!newAnchors.length) return;
      
      // Convert to link records and filter for relevant ones
      const linkRecords = newAnchors
        .map(anchorToLinkRecord)
        .filter(isLinkRecordRelevant);
      
      if (linkRecords.length > 0 && this.onNewLinksCallback) {
        this.onNewLinksCallback(linkRecords);
      }
    });
    
    this.mutationObserver.observe(document.body, { 
      childList: true, 
      subtree: true 
    });
  }

  /**
   * Stop observing DOM mutations
   */
  stopObserving(): void {
    if (this.mutationObserver) {
      this.mutationObserver.disconnect();
      this.mutationObserver = undefined;
    }
    this.onNewLinksCallback = undefined;
  }

  /**
   * Cleanup observer
   */
  cleanup(): void {
    this.stopObserving();
  }
}