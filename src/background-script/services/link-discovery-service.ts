import { parseHTML } from 'linkedom';
import { getRelevantAnchorsFromPage } from '../../shared/get-relevant-anchors-from-page';
import { LinkRecord } from '../../shared/types';
import { DomainLinkStorage } from '../domain-link-storage';

/**
 * Service responsible for discovering and managing links from various sources
 * 
 * This service handles:
 * - Scraping homepage for relevant links
 * - Processing links reported by content scripts
 * - Link prioritization and filtering
 * - Coordination with storage for atomic updates
 */
export class LinkDiscoveryService {
  private readonly domain: string;
  private readonly linkStorage: DomainLinkStorage;
  private isScrapeLocked = false;

  constructor(domain: string, linkStorage: DomainLinkStorage) {
    this.domain = domain;
    this.linkStorage = linkStorage;
  }

  /**
   * Get the full URL for this domain
   */
  get url(): string {
    return `https://${this.domain}/`;
  }

  /**
   * Check if scraping is currently in progress
   */
  get isScrapingInProgress(): boolean {
    return this.isScrapeLocked;
  }

  /**
   * Scrape this domain's homepage for relevant links (discovery only, does not save)
   * @returns Map of discovered links with their metadata
   */
  async scrapeForRelevantLinks(): Promise<Record<string, LinkRecord>> {
    try {
      console.log(`[🔍] Fetching ${this.url}`);
      const resp = await fetch(this.url);
      const html = await resp.text();
      const { document } = parseHTML(html);
      const { candidateAnchors } = getRelevantAnchorsFromPage(document, this.url);

      const detectedLinks: Record<string, LinkRecord> = {};
      const now = Date.now();

      for (const anchor of candidateAnchors) {
        const href = this.getAbsoluteHref(anchor.href);
        if (!href) {
          console.warn(`[⚠️] Invalid href: ${anchor.href}`);
          continue;
        }
        detectedLinks[href] = {
          href,
          source: 'background',
          relevancy: 'relevant',
          linkText: anchor.textContent,
          lastSeen: now,
          processingStatus: 'pending'
        };
      }

      console.log(`[✅] Discovered ${Object.keys(detectedLinks).length} links for ${this.domain}`);
      return detectedLinks;
    } catch (err) {
      console.error(`[❌] Failed to scrape ${this.domain}:`, err);
      return {};
    }
  }

  /**
   * Scrape this domain's homepage and save the results to storage
   * Combines discovery with atomic merge logic
   */
  async scrapeAndSaveLinks(): Promise<void> {
    if (this.isScrapeLocked) {
      console.log(`[🛑] Scrape already in progress for ${this.domain}, skipping.`);
      return;
    }
    this.isScrapeLocked = true;

    try {
      // Discover links from frontpage
      const detectedLinks = await this.scrapeForRelevantLinks();
      const now = Date.now();

      // Read, transform, and write back the entire map for this domain atomically
      await this.linkStorage.modifyAll((existing) => {
        const merged = { ...detectedLinks };
        let index = Object.keys(detectedLinks).length + 1;

        // Assign priority to detected links
        for (const [href, record] of Object.entries(merged)) {
          merged[href] = { ...record, priority: Object.keys(detectedLinks).length - (merged[href].priority || 0) + 1 };
        }

        // Re-assign priority properly
        index = 1;
        for (const href of Object.keys(detectedLinks)) {
          merged[href] = { ...merged[href], priority: index++ };
        }

        // Merge existing records with newly detected ones
        for (const [href, existingRecord] of Object.entries(existing)) {
          if (detectedLinks[href]) {
            merged[href] = { ...existingRecord, lastSeen: now }; // existing record takes precedence
          } else {
            // If not detected this scrape, keep it but at lower priority (will be cleaned up at some point if we don't see it again)
            merged[href] = { ...existingRecord, priority: index++ };
          }
        }

        return merged;
      });

      console.log(`[✅] Scraped and saved ${Object.keys(detectedLinks).length} links for ${this.domain}`);
    } catch (err) {
      console.error(`[❌] Failed to scrape and save for ${this.domain}:`, err);
    } finally {
      this.isScrapeLocked = false;
    }
  }

  /**
   * Handle links reported by content script for this domain
   */
  async handleLinksDetectedByContentScript(records: LinkRecord[]): Promise<void> {
    try {
      const now = Date.now();
      
      // Filter to only relevant records upfront
      const relevantRecords = records.filter(rec => rec.relevancy === 'relevant');
      
      if (relevantRecords.length === 0) {
        console.log(`[📩] No relevant links to store for ${this.domain}`);
        return;
      }

      // Use atomic modify operation
      await this.linkStorage.modifyAll((existing) => {
        const updated = { ...existing };
        
        // For now links detected by content script (which are dynimically injected and detected by a mutation observer), are not given a priority.
        // This means that they will be processed after all links that were scraped from the homepage. Real world usage will determine if this is the right approach.
        for (const rec of relevantRecords) {
          if (updated[rec.href]) {
            // If already exists, update lastSeen and source
            updated[rec.href] = { ...updated[rec.href], source: 'content', lastSeen: now };
          } else {
            // If not exists, create new record with default processing status
            updated[rec.href] = { ...rec, lastSeen: now, processingStatus: rec.processingStatus || 'pending' };
          }
        }
        
        return updated;
      });

      console.log(`[📩] Stored ${relevantRecords.length} reported links for ${this.domain}`);
    } catch (err) {
      console.error(`[❌] Failed to handle REPORT_LINKS for ${this.domain}:`, err);
    }
  }

  /**
   * Get the next highest priority unprocessed link
   * 
   * @param isProcessing - Function to check if a URL is currently being processed
   * @param isActiveTab - Whether this domain is currently the active tab
   * @returns The highest priority URL ready for processing, or null if none available
   */
  async getNextHighestPriorityLink(
    isProcessing: (href: string) => boolean,
    isActiveTab = false
  ): Promise<string | null> {
    // Get all current link records
    const allRecords = await this.linkStorage.getAll();
    
    // Filter to only unprocessed records
    const unprocessedRecords: Array<[string, LinkRecord]> = [];
    
    for (const [href, record] of Object.entries(allRecords)) {
      if (record.processingStatus !== 'pending' || isProcessing(href)) {
        continue; // Not pending or already being processed
      }
      unprocessedRecords.push([href, record]);
    }

    if (unprocessedRecords.length === 0) {
      return null; // No unprocessed links available
    }

    // Find the highest priority link (lower number = higher priority)
    let bestLink: [string, LinkRecord] | null = null;
    let bestPriority = Infinity;
    
    for (const [href, record] of unprocessedRecords) {
      // Calculate priority with active tab boost
      const priority = (record.priority || Infinity) - (isActiveTab ? 10000 : 0);
      
      if (priority < bestPriority) {
        bestPriority = priority;
        bestLink = [href, record];
      }
    }

    if (bestLink) {
      const [href] = bestLink;
      if (isActiveTab) {
        console.log(`[⭐] Selected priority link from active tab ${this.domain}: ${href}`);
      }
      return href;
    }

    return null;
  }


  /**
   * Utility method to get absolute href from relative href
   */
  private getAbsoluteHref(href: string): string | null {
    try {
      return new URL(href, this.url).href;
    } catch {
      return null;
    }
  }
}