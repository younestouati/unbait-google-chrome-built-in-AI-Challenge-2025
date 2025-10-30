import { hasPermissionToAllSubdomains } from '../shared/chrome-permissions';
import { LinkRecord } from '../shared/types';
import { DomainLinkStorage } from './domain-link-storage';
import { RateLimiter } from './rate-limiter';
import { BatchCompletionTracker } from './batch-completion-tracker';
import { ArticleExtractionService } from './services/article-extraction-service';
import { CommonTextService } from './services/common-text-service';
import { ArticleExtractionPipeline } from './services/article-extraction-pipeline';
import { LinkDiscoveryService } from './services/link-discovery-service';
import { DomainSettingsService } from './services/domain-settings-service';
import { DomainLanguageService } from './services/domain-language-service';

export class DomainManager {
  private readonly domain: string;
  private readonly linkStorage: DomainLinkStorage;
  private readonly rateLimiter: RateLimiter;
  private readonly commonTextService: CommonTextService;
  private readonly batchTracker: BatchCompletionTracker; // Per-domain tracker instance
  private readonly articleExtractionService: ArticleExtractionService;
  private readonly articleExtractionPipeline: ArticleExtractionPipeline;
  private readonly linkDiscovery: LinkDiscoveryService;
  private readonly domainSettings: DomainSettingsService;
  private readonly domainLanguageService: DomainLanguageService;
  private isActiveTab = false;

  constructor(
    domain: string, 
    rateLimit = 0.5
  ) {
    this.domain = domain;
    this.linkStorage = new DomainLinkStorage(domain);
    this.rateLimiter = new RateLimiter(rateLimit);
    this.commonTextService = new CommonTextService(domain);
    this.batchTracker = new BatchCompletionTracker(domain);
    this.articleExtractionService = new ArticleExtractionService(this.rateLimiter);
    this.linkDiscovery = new LinkDiscoveryService(domain, this.linkStorage);
    this.domainSettings = new DomainSettingsService(domain);
    this.domainLanguageService = new DomainLanguageService(domain, this.domainSettings);
    this.articleExtractionPipeline = new ArticleExtractionPipeline(
      domain,
      this.linkStorage,
      this.commonTextService,
      this.batchTracker,
      this.articleExtractionService,
      this.domainLanguageService,
      () => this.linkDiscovery.getNextHighestPriorityLink(
        (href) => this.articleExtractionPipeline.isExtracting(href),
        this.isCurrentlyActiveTab
      )
    );
    
    // Subscribe to link storage changes for this domain to trigger HTML fetching
    this.linkStorage.subscribe((newRecords) => {
      this.handleNewLinks(newRecords);
    });
  }

  /**
   * Get the full URL for this domain
   */
  get url(): string {
    return this.linkDiscovery.url;
  }

  /**
   * Get domain name
   */
  get name(): string {
    return this.domain;
  }

  /**
   * Check if scraping is currently in progress
   */
  get isScrapingInProgress(): boolean {
    return this.linkDiscovery.isScrapingInProgress;
  }

  /**
   * Scrape this domain's homepage for relevant links (discovery only, does not save)
   * @returns Map of discovered links with their metadata
   */
  async scrapeForRelevantLinks(): Promise<Record<string, import('../shared/types').LinkRecord>> {
    return this.linkDiscovery.scrapeForRelevantLinks();
  }

  /**
   * Scrape this domain's homepage and save the results to storage
   */
  async scrapeAndSaveLinks(): Promise<void> {
    return this.linkDiscovery.scrapeAndSaveLinks();
  }

  /**
   * Handle domain visit event - triggers scraping
   */
  async handleVisit(): Promise<void> {
    return this.linkDiscovery.scrapeAndSaveLinks();
  }

  /**
   * Inject content script into tab if has permissions and not already injected
   */
  async injectContentScript(tabId: number, url?: string): Promise<void> {
    const targetUrl = url || this.url;
    const hasPerm = await hasPermissionToAllSubdomains(targetUrl);
    if (!hasPerm) {
      console.log(`[⚠️] No permissions for ${this.domain}`);
      return;
    }

    try {
      // Check if content script is already injected by trying to execute a test function
      const results = await chrome.scripting.executeScript({
        target: { tabId },
        func: () => {
          return typeof (window as any).__UNBAIT_CONTENT_SCRIPT_LOADED !== 'undefined';
        }
      });

      const isAlreadyInjected = results?.[0]?.result;
      if (isAlreadyInjected) {
        return;
      }

      // Inject the content script
      await chrome.scripting.executeScript({ target: { tabId }, files: ['content.js'] });
    } catch (e) {
      console.error(`[❌] Auto-injection failed on ${this.domain}`, e);
    }
  }

  /**
   * Handle links reported by content script for this domain
   */
  async handleLinksDetectedByContentScript(records: LinkRecord[]): Promise<void> {
    return this.linkDiscovery.handleLinksDetectedByContentScript(records);
  }

  /**
   * Mark this domain's tab as currently active for priority processing
   */
  async setActive(): Promise<void> {
    this.isActiveTab = true;
  }

  /**
   * Mark this domain's tab as inactive
   */
  async setInactive(): Promise<void> {
    this.isActiveTab = false;
  }

  /**
   * Check if this domain is currently the active tab
   */
  get isCurrentlyActiveTab(): boolean {
    return this.isActiveTab;
  }

  /**
   * Check if this domain should use headline highlighting
   */
  shouldUseHeadlineHighlights(): boolean {
    return this.domainSettings.shouldUseHeadlineHighlights();
  }

  /**
   * Get all link records for this domain (for use by GlobalAIService)
   */
  async getAllLinkRecords(): Promise<Record<string, LinkRecord>> {
    return this.linkStorage.getAll();
  }

  /**
   * Get a single link record by href
   */
  async getLinkRecord(href: string): Promise<LinkRecord | null> {
    const allRecords = await this.linkStorage.getAll();
    return allRecords[href] || null;
  }

  /**
   * Get domain settings
   */
  async getSettings(): Promise<import('../shared/types').DomainSettings> {
    return this.domainSettings.getSettings();
  }

  /**
   * Update a link record (for use by GlobalAIService)
   */
  async updateLinkRecord(href: string, updates: Partial<LinkRecord>): Promise<void> {
    await this.linkStorage.update(href, updates);
  }


  /**
   * Handle new links detected - trigger processing pipeline to start/restart
   */
  private async handleNewLinks(newRecords: Record<string, LinkRecord>): Promise<void> {
    // Get all unprocessed hrefs for bootstrapping common text detection
    const unprocessedHrefs = Object.entries(newRecords)
      .filter(([href, record]) => record.processingStatus === 'pending' && !this.articleExtractionPipeline.isExtracting(href))
      .map(([href]) => href);

    if (unprocessedHrefs.length > 0) {
      // Start or continue processing (this will use dynamic priority selection)
      this.articleExtractionPipeline.processBatchOfURLs(unprocessedHrefs);
    } else {
      // Still restart the loop in case there's other pending work
      await this.articleExtractionPipeline.startExtractionLoop();
    }
  }

  /**
   * Cleanup resources when domain manager is no longer needed
   */
  async cleanup(): Promise<void> {
    // Cleanup the storage instance
    this.linkStorage.cleanup();

    // Cleanup common text service (persist data)
    await this.commonTextService.cleanup();

    // Cleanup the batch tracker
    this.batchTracker.cleanup();

    // Cleanup the processing pipeline
    await this.articleExtractionPipeline.cleanup();

    // Cleanup domain settings service
    this.domainSettings.cleanup();

    // Cleanup domain language service
    this.domainLanguageService.cleanup();

    // Note: AI services don't require cleanup as they're now stateless
    // Note: LinkDiscoveryService doesn't require cleanup as it has no persistent state
  }
}