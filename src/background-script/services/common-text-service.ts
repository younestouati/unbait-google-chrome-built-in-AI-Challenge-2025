import { CommonTextDetector } from '../common-text-detector';
import { stripHTML } from '../strip-html';

/**
 * Service responsible for all common text detection operations
 * 
 * This service encapsulates the CommonTextDetector and handles bootstrapping.
 * It provides a unified interface for building common text patterns and
 * removing them from article content (headers, footers, navigation, etc.).
 */
export class CommonTextService {
  private readonly domain: string;
  private readonly commonTextDetector: CommonTextDetector;
  private readonly htmlCache = new Map<string, string>();
  private isBootstrapping = false;

  constructor(domain: string) {
    this.domain = domain;
    this.commonTextDetector = new CommonTextDetector(domain);
  }

  /**
   * Bootstrap the common text detection by fetching additional documents if needed
   * 
   * @param availableLinks - Array of URLs available for bootstrapping
   * @param desiredCount - Target number of documents for bootstrap (default: 5)
   * @returns Promise that resolves when bootstrap is complete
   */
  async bootstrap(availableLinks: string[], desiredCount = 5): Promise<void> {
    // Avoid multiple concurrent bootstrap attempts
    if (this.isBootstrapping) {
      return;
    }

    // Check if we need to bootstrap
    const currentCount = this.commonTextDetector.getDocumentCount();
    
    if (currentCount >= desiredCount) {
      // already has enough documents
      return;
    }

    this.isBootstrapping = true;
    
    try {
      console.log(`[🚀] Bootstrapping CommonTextDetector for ${this.domain} - have ${currentCount}, want ${desiredCount}`);
      
      // Use the provided links (these are already filtered to be unprocessed)
      const linksToFetch = availableLinks.slice(0, desiredCount - currentCount);

      if (linksToFetch.length === 0) {
        console.log(`[⚠️] No links available for bootstrap on ${this.domain}`);
        return;
      }

      console.log(`[🚀] Bootstrap fetching ${linksToFetch.length} documents for ${this.domain}`);
      
      // Fetch documents in parallel (bypass rate limiting for bootstrap)
      const fetchPromises = linksToFetch.map(href => this.fetchAndCacheDocument(href));
      const results = await Promise.allSettled(fetchPromises);
      
      // Process results and log failures
      const successful: { href: string; success: boolean }[] = [];
      const failed: { href: string; reason: any }[] = [];
      
      results.forEach((result, index) => {
        if (result.status === 'fulfilled') {
          if (result.value.success) {
            successful.push(result.value);
          } else {
            failed.push({ href: linksToFetch[index], reason: 'Fetch failed (likely CORS)' });
          }
        } else {
          failed.push({ href: linksToFetch[index], reason: result.reason });
          console.error(`[❌] Bootstrap promise rejected for ${linksToFetch[index]}:`, result.reason);
        }
      });
      
      console.log(`[🚀] Bootstrap completed for ${this.domain} - successfully fetched ${successful.length}/${linksToFetch.length} documents`);
      if (failed.length > 0) {
        console.log(`[⚠️] Bootstrap failed for ${failed.length} documents on ${this.domain}`);
      }
      
    } catch (err) {
      console.error(`[❌] Bootstrap failed for ${this.domain}:`, err);
    } finally {
      this.isBootstrapping = false;
    }
  }

  /**
   * Add a document to the common text detector
   * 
   * @param strippedHtml - Stripped HTML content
   * @param href - URL of the document
   */
  addDocument(strippedHtml: string, href: string): void {
    this.commonTextDetector.addDocument(strippedHtml, href);
  }

  /**
   * Remove common text from content
   * 
   * @param content - Content to clean
   * @returns Content with common text removed
   */
  removeCommonText(content: string): string {
    return this.commonTextDetector.removeCommonText(content);
  }

  /**
   * Get the number of documents currently processed
   */
  getDocumentCount(): number {
    return this.commonTextDetector.getDocumentCount();
  }

  /**
   * Get cached HTML for a URL (if available from bootstrap)
   * 
   * @param href - URL to get cached HTML for
   * @returns Cached HTML content or null if not available
   */
  getCachedHtml(href: string): string | null {
    return this.htmlCache.get(href) || null;
  }

  /**
   * Remove cached HTML for a URL (to free memory after use)
   * 
   * @param href - URL to remove from cache
   */
  removeCachedHtml(href: string): void {
    this.htmlCache.delete(href);
  }

  /**
   * Check if currently bootstrapping
   */
  get isBootstrappingInProgress(): boolean {
    return this.isBootstrapping;
  }

  /**
   * Get current cache size (for debugging)
   */
  getCacheSize(): number {
    return this.htmlCache.size;
  }

  /**
   * Cleanup resources
   */
  async cleanup(): Promise<void> {
    this.htmlCache.clear();
    await this.commonTextDetector.cleanup();
    console.log(`[🧹] Cleaned up common text service for ${this.domain}`);
  }

  /**
   * Fetch and cache a document for bootstrap, adding it to CommonTextDetector
   * 
   * @param href - URL to fetch
   * @returns Result object indicating success/failure
   */
  private async fetchAndCacheDocument(href: string): Promise<{ href: string; success: boolean }> {
    try {
      console.log(`[🚀] Bootstrap fetching ${href}`);
      
      // Fetch HTML directly (bypass rate limiting for bootstrap)
      const response = await fetch(href);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      const html = await response.text();
      
      // Cache the HTML for reuse
      this.htmlCache.set(href, html);
      
      // Process the HTML and add to CommonTextDetector
      const strippedHtml = stripHTML(html);
      this.commonTextDetector.addDocument(strippedHtml, href);
      
      console.log(`[🚀] Bootstrap cached and processed ${href}`);
      return { href, success: true };
    } catch (err) {
      if (this.isCorsError(err)) {
        console.log(`[🚀] Bootstrap CORS error (expected) for ${href}`);
      } else {
        console.error(`[❌] Bootstrap fetch failed for ${href}:`, err);
      }
      return { href, success: false };
    }
  }

  /**
   * Check if an error is a CORS-related error that should be silently ignored
   * Note: This is a utility method that could be moved to a shared error-handling module if needed elsewhere.
   */
  private isCorsError(error: any): boolean {
    return error.name === 'TypeError' && 
           (error.message.includes('Failed to fetch') || 
            error.message.includes('CORS') ||
            error.message.includes('blocked by CORS policy'));
  }
}