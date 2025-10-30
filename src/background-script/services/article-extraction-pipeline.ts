import { DomainLinkStorage } from '../domain-link-storage';
import { BatchCompletionTracker } from '../batch-completion-tracker';
import { stripHTML } from '../strip-html';
import { ArticleExtractionService } from './article-extraction-service';
import { CommonTextService } from './common-text-service';
import { DomainLanguageService } from './domain-language-service';
import { LinkRecord } from '../../shared/types';

/**
 * Service responsible for coordinating the complete article extraction pipeline
 * 
 * This service orchestrates the full pipeline: bootstrap → fetch → extract →  store results. It manages batch
 * processing and coordinates between all the specialized services.
 */
export class ArticleExtractionPipeline {
  private readonly domain: string;
  private readonly linkStorage: DomainLinkStorage;
  private readonly commonTextService: CommonTextService;
  private readonly batchTracker: BatchCompletionTracker;
  private readonly articleExtractionService: ArticleExtractionService;
  private readonly domainLanguageService: DomainLanguageService;
  private readonly inFlightFetches: Set<string> = new Set();
  private readonly getPriorityLinkCallback: () => Promise<string | null>;
  private isExtractionActive = false;
  private readonly CHAR_THRESHOLD = 300; // Minimum characters for a valid article

  constructor(
    domain: string,
    linkStorage: DomainLinkStorage,
    commonTextService: CommonTextService,
    batchTracker: BatchCompletionTracker,
    articleExtractionService: ArticleExtractionService,
    domainLanguageService: DomainLanguageService,
    getPriorityLinkCallback: () => Promise<string | null>
  ) {
    this.domain = domain;
    this.linkStorage = linkStorage;
    this.commonTextService = commonTextService;
    this.batchTracker = batchTracker;
    this.articleExtractionService = articleExtractionService;
    this.domainLanguageService = domainLanguageService;
    this.getPriorityLinkCallback = getPriorityLinkCallback;

    // Language detection status will be checked per-article during processing
  }

  /**
   * Start processing loop - idempotent operation that can be called multiple times safely
   */
  async startExtractionLoop(): Promise<void> {
    if (this.isExtractionActive) {
      return;
    }

    this.isExtractionActive = true;

    // Initialize services once
    await this.domainLanguageService.initialize();

    // Start the processing loop
    this.extractionLoop();
  }

  /**
   * Main processing loop that processes available work and terminates when done
   */
  private async extractionLoop(): Promise<void> {
    while (this.isExtractionActive) {
      try {
        // Get the next highest priority link
        const nextHref = await this.getPriorityLinkCallback();
        
        if (!nextHref) {
          // No more work available - do final check before terminating
          const finalCheck = await this.getPriorityLinkCallback();
          if (!finalCheck) {
            this.isExtractionActive = false;
            break;
          }
          // Found work in final check - continue processing
          this.inFlightFetches.add(finalCheck);
          this.extractArticleFromUrl(finalCheck);
        } else {
          // Mark as in-flight and process (don't await - process in parallel)
          this.inFlightFetches.add(nextHref);
          this.extractArticleFromUrl(nextHref);
        }

        // Small delay to prevent overwhelming the system
        await new Promise(resolve => setTimeout(resolve, 50));

      } catch (error) {
        console.error(`[❌] Error in article extraction loop for ${this.domain}:`, error);
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    }
  }

  /**
   * Stop continuous processing
   */
  stopContinuousProcessing(): void {
    this.isExtractionActive = false;
  }

  /**
   * Legacy method for backwards compatibility - now starts event-driven processing
   * 
   * @param hrefs - Array of URLs that are available for processing (used for bootstrapping)
   */
  async processBatchOfURLs(hrefs: string[]): Promise<void> {
    if (hrefs.length === 0) {
      return;
    }

    // Bootstrap common text detection with available links
    await this.commonTextService.bootstrap(hrefs);

    // Start processing loop (idempotent)
    await this.startExtractionLoop();
  }

  /**
   * Process a single link through the complete pipeline
   * 
   * @param href - URL to process
   */
  private async extractArticleFromUrl(href: string): Promise<void> {
    try {
      // Step 1: Get HTML (either from cache or fetch)
      let strippedHtml: string | null;
      let wasFromCache = false;

      const cachedHtml = this.commonTextService.getCachedHtml(href);
      if (cachedHtml) {
        strippedHtml = stripHTML(cachedHtml);
        wasFromCache = true;
        // Remove from cache after use to free memory
        this.commonTextService.removeCachedHtml(href);
      } else {
        // Fetch and process normally
        try {
          strippedHtml = await this.articleExtractionService.fetchAndStripHtml(href);
          if (!strippedHtml) {
            await this.markAsFailed(href, 'fetchFailed', {
              timestamp: Date.now(),
              stage: 'fetch',
              errorMessage: 'fetchAndStripHtml returned null - likely fetch failed or returned empty content'
            });
            return;
          }
        } catch (fetchError) {
          await this.markAsFailed(href, 'fetchFailed', {
            timestamp: Date.now(),
            stage: 'fetch',
            errorMessage: (fetchError as Error).message,
            errorType: (fetchError as Error).constructor.name
          });
          return;
        }
      }

      // Step 2: Add to common text detector (only if not from cache)
      if (!wasFromCache) {
        this.commonTextService.addDocument(strippedHtml, href);
      }

      // Step 3: Remove common text and extract article
      const cleanedHtml = this.commonTextService.removeCommonText(strippedHtml);
      const articleData = this.articleExtractionService.extractArticle(cleanedHtml, href, this.CHAR_THRESHOLD);

      // Even though extractArticle calls Readability with a charThreshold value, it still seems to sometimes return articles shorter than this.
      // We therefore make sure to filter out anything less than CHAR_THRESHOLD characters here as well. This includes pages that are really video pages,
      // paywalled articles, and more
      if (!articleData || articleData.textContent.length < this.CHAR_THRESHOLD) {
        await this.markAsFailed(href, 'extractionFailed', {
          timestamp: Date.now(),
          stage: 'extract',
          errorMessage: articleData
            ? `Extracted content too short: ${articleData.textContent.length} chars (minimum: ${this.CHAR_THRESHOLD})`
            : 'Readability failed to extract article - returned null',
          articleLength: articleData?.textContent.length || 0
        });
        return;
      }

      // Step 4: Store extracted data and mark as ready for AI processing
      await this.linkStorage.update(href, {
        articleTitle: articleData.title,
        articleText: articleData.textContent,
        processingStatus: 'ai-ready'
      });

      // Process article for language detection (will return immediately if domain language has been determined already)
      await this.domainLanguageService.processArticle({
        title: articleData.title,
        content: articleData.textContent
      });

      // Note: AI processing (headline + highlighting) now handled by GlobalAIService
    } catch (err) {
      console.error(`[❌] Article extraction pipeline error for ${href}:`, err);
      await this.markAsFailed(href, 'fetchFailed', {
        timestamp: Date.now(),
        stage: 'fetch',
        errorMessage: (err as Error).message,
        errorType: (err as Error).constructor.name
      });
    } finally {
      this.inFlightFetches.delete(href);
      // Always notify tracker that this item is complete (success or failure)
      this.batchTracker.completeItem(href);
    }
  }


  // Note: Headline generation and highlighting now handled by GlobalAIService

  /**
   * Mark a link as failed in storage
   *
   * @param href - URL that failed
   * @param failureType - Type of failure
   * @param details - Detailed failure information
   */
  private async markAsFailed(
    href: string,
    failureType: 'fetchFailed' | 'extractionFailed',
    details?: Partial<NonNullable<LinkRecord['failureDetails']>>
  ): Promise<void> {
    try {
      const failureReason = failureType === 'fetchFailed' ? 'Failed to fetch article' : 'Failed to extract article content';

      await this.linkStorage.update(href, {
        processingStatus: 'failed',
        failureReason,
        failureDetails: details as LinkRecord['failureDetails']
      });
    } catch (storageErr) {
      console.error(`[❌] Failed to update storage for failed ${href}:`, storageErr);
    }
  }

  /**
   * Check if processing is currently in progress
   */
  get isExtractionInProgress(): boolean {
    return this.inFlightFetches.size > 0;
  }

  /**
   * Check if a specific URL is currently being processed
   * 
   * @param href - URL to check
   * @returns True if the URL is currently being processed
   */
  isExtracting(href: string): boolean {
    return this.inFlightFetches.has(href);
  }

  /**
   * Cleanup resources
   */
  async cleanup(): Promise<void> {
    this.stopContinuousProcessing();
    this.inFlightFetches.clear();
    await this.commonTextService.cleanup();
    this.domainLanguageService.cleanup();
  }
}