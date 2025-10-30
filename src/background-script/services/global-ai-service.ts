import { LinkRecord, ProcessingStatus } from '../../shared/types';
import { DomainManager } from '../domain-manager';
import { DomainRegistry } from '../domain-registry';
import { ChromeHighlighterAPI } from '../chrome-ai-wrappers/chrome-highlighter-api';
import { HeadlineGeneratorService } from './headline-generator-service';

export interface ArticleForAI {
  href: string;
  domain: string;
  priority: number;
  isFromActiveDomain: boolean;
  articleTitle: string;
  articleText: string;
  linkRecord: LinkRecord;
}

/**
 * Global AI service that processes articles from all domains
 * Handles both headline generation and highlighting with proper prioritization
 */
export class GlobalAIService {
  private static instance: GlobalAIService;
  private isRunning = false;
  private restartRequested = false;
  private getDomainRegistryCallback?: () => DomainRegistry;
  private headlineGeneratorService?: HeadlineGeneratorService;
  private highlighterService?: ChromeHighlighterAPI;
  private storageListener?: (changes: any, area: string) => void;
  
  private constructor() {
    // Private constructor for singleton pattern
    // Set up storage listener immediately to ensure it persists across service worker restarts
    this.setupStorageListener();
  }

  static getInstance(): GlobalAIService {
    if (!GlobalAIService.instance) {
      GlobalAIService.instance = new GlobalAIService();
    }
    return GlobalAIService.instance;
  }

  /**
   * Initialize the service with required dependencies
   */
  initialize(
    getDomainRegistry: () => DomainRegistry,
    headlineGeneratorService: HeadlineGeneratorService,
    highlighterService: ChromeHighlighterAPI
  ): void {
    this.getDomainRegistryCallback = getDomainRegistry;
    this.headlineGeneratorService = headlineGeneratorService;
    this.highlighterService = highlighterService;
  }

  /**
   * Set up Chrome storage listener to wake up on any storage changes
   */
  private setupStorageListener(): void {
    if (this.storageListener) {
      chrome.storage.onChanged.removeListener(this.storageListener);
    }
    
    this.storageListener = (changes, area) => {
      if (area !== 'local') return;

      // Check if any linkRecords keys changed (conservative approach)
      const linkRecordChanges = Object.keys(changes).filter(key => key.startsWith('linkRecords__'));

      if (linkRecordChanges.length > 0) {
        // Only start processing if dependencies have been initialized
        if (this.getDomainRegistryCallback && this.headlineGeneratorService) {
          this.startProcessingLoop();
        }
      }
    };
    
    chrome.storage.onChanged.addListener(this.storageListener);
  }

  /**
   * Start processing loop - idempotent operation that can be called multiple times safely
   * This can be called while a loop is shutting down to ensure it restarts
   */
  async startProcessingLoop(): Promise<void> {
    if (this.isRunning) {
      this.restartRequested = true;
      return;
    }

    this.isRunning = true;
    this.processingLoop();
  }

  /**
   * Stop processing
   */
  stop(): void {
    this.isRunning = false;
  }

  /**
   * Main processing loop that processes available work and terminates when done
   */
  private async processingLoop(): Promise<void> {
    while (this.isRunning) {
      try {
        // Phase 1: Process headlines (high priority)
        const nextHeadlineArticle = await this.getNextHighestPriorityArticle('headlines');
        if (nextHeadlineArticle) {
          await this.processHeadline(nextHeadlineArticle);
          continue; // Keep processing headlines
        }

        // Phase 2: Only process highlights if NO headlines are pending
        const nextHighlightArticle = await this.getNextHighestPriorityArticle('highlights');
        if (nextHighlightArticle) {
          await this.processHighlighting(nextHighlightArticle);
          continue;
        }

        // No work available - do final check before terminating
        const finalHeadlineCheck = await this.getNextHighestPriorityArticle('headlines');
        const finalHighlightCheck = await this.getNextHighestPriorityArticle('highlights');

        if (!finalHeadlineCheck && !finalHighlightCheck) {
          this.isRunning = false;
          break;
        }

        // Found work in final check - continue processing
        if (finalHeadlineCheck) {
          await this.processHeadline(finalHeadlineCheck);
        } else if (finalHighlightCheck) {
          await this.processHighlighting(finalHighlightCheck);
        }

      } catch (error) {
        console.error('[❌] Error in global AI processing loop:', error);
        await new Promise(resolve => setTimeout(resolve, 2000));
      }
    }

    // Check if restart was requested during shutdown
    if (this.restartRequested) {
      this.restartRequested = false;
      this.isRunning = true;
      this.processingLoop();
    }
  }

  /**
   * Get next highest priority article for AI processing
   */
  private async getNextHighestPriorityArticle(phase: 'headlines' | 'highlights'): Promise<ArticleForAI | null> {
    if (!this.getDomainRegistryCallback) return null;

    const domainRegistry = this.getDomainRegistryCallback();
    const allManagers = domainRegistry.getAllManagers();

    let bestArticle: ArticleForAI | null = null;
    let bestPriority = Infinity;

    for (const manager of allManagers) {
      const articles = await this.getArticlesFromDomainForPhase(manager, phase);
      
      for (const article of articles) {
        // Calculate global priority with active tab boost
        const globalPriority = article.priority - (article.isFromActiveDomain ? 10000 : 0);
        
        if (globalPriority < bestPriority) {
          bestPriority = globalPriority;
          bestArticle = article;
        }
      }
    }

    return bestArticle;
  }

  /**
   * Get articles from a domain manager that need processing for the given phase
   */
  private async getArticlesFromDomainForPhase(manager: DomainManager, phase: 'headlines' | 'highlights'): Promise<ArticleForAI[]> {
    const domain = manager.name;
    const isActiveDomain = manager.isCurrentlyActiveTab;
    const articles: ArticleForAI[] = [];

    // Skip highlighting phase if domain doesn't use highlighting
    if (phase === 'highlights' && !manager.shouldUseHeadlineHighlights()) {
      // Domain doesn't use highlighting - skip this phase entirely
      return articles;
    }

    try {
      const allRecords = await manager.getAllLinkRecords();

      for (const [href, record] of Object.entries(allRecords)) {
        const linkRecord = record as LinkRecord;

        // Filter based on phase
        if (phase === 'headlines') {
          // Need headline: status is 'ai-ready' and no generated headline
          // We check both because processingStatus tracks pipeline state, while generatedHeadline
          // is the actual result. This double-check prevents processing the same article twice.
          if (linkRecord.processingStatus === 'ai-ready' && !linkRecord.generatedHeadline) {
            articles.push({
              href,
              domain,
              priority: linkRecord.priority || Infinity,
              isFromActiveDomain: isActiveDomain,
              articleTitle: linkRecord.articleTitle || '',
              articleText: linkRecord.articleText || '',
              linkRecord
            });
          }
        } else {
          // Need highlighting: has headline but no highlighting and hasn't been attempted
          // Note: Not all domains use highlighting, but this will only process articles
          // that have completed headline generation, so it's safe to attempt highlighting.
          // We check both processingStatus=completed and generatedHeadline to ensure
          // headline generation is fully complete before attempting highlighting.
          // We also check !highlightingAttempted to prevent re-processing failed attempts.
          if (linkRecord.processingStatus === 'completed' && 
              linkRecord.generatedHeadline && 
              !linkRecord.highlightedSubstring &&
              !linkRecord.highlightingAttempted) {
            articles.push({
              href,
              domain,
              priority: linkRecord.priority || Infinity,
              isFromActiveDomain: isActiveDomain,
              articleTitle: linkRecord.articleTitle || '',
              articleText: linkRecord.articleText || '',
              linkRecord
            });
          }
        }
      }
    } catch (error) {
      console.error(`[❌] Failed to get articles from domain ${domain}:`, error);
    }

    return articles;
  }

  /**
   * Process headline generation for an article
   */
  private async processHeadline(article: ArticleForAI): Promise<void> {
    try {
      // Mark as processing
      await this.updateArticleStatus(article, 'ai-processing');

      // Check if headline generator is available
      const aiServiceAvailable = this.headlineGeneratorService ? await this.headlineGeneratorService.isAvailable() : false;

      if (!this.headlineGeneratorService || !aiServiceAvailable) {
        console.log(`[🤖] Headline generator unavailable, marking as failed: ${article.href}`);
        await this.updateArticleStatus(article, 'failed', 'Headline generator unavailable', {
          timestamp: Date.now(),
          stage: 'ai-headline',
          errorMessage: 'Headline generator service not available',
          aiServiceAvailable: false
        });
        return;
      }

      // Get domain settings to determine length/context preferences
      const domainSettings = await this.getDomainSettings(article.domain);

      if (!domainSettings) {
        console.error(`[❌] No settings found for ${article.domain}`);
        await this.updateArticleStatus(article, 'failed', 'Domain settings not found', {
          timestamp: Date.now(),
          stage: 'ai-headline',
          errorMessage: 'Could not retrieve domain settings',
          aiServiceAvailable: true
        });
        return;
      }

      const summarizerLength = domainSettings.headlineOptions?.length || 'medium';

      // Generate headline with domain-specific settings
      const generatedHeadline = await this.headlineGeneratorService.generateHeadline(
        article.articleText,
        article.articleTitle,
        domainSettings
      );

      if (generatedHeadline) {
        // Update with generated headline and mark as completed
        await this.updateArticleWithHeadline(article, generatedHeadline);
      } else {
        await this.updateArticleStatus(article, 'failed', 'No headline generated', {
          timestamp: Date.now(),
          stage: 'ai-headline',
          errorMessage: 'Summarizer returned null - may have failed internally or content was unsuitable',
          aiServiceAvailable: true,
          summarizerLength,
          articleLength: article.articleText.length
        });
      }

    } catch (error) {
      console.error(`[❌] Failed to generate headline for ${article.href}:`, error);
      await this.updateArticleStatus(article, 'failed', `Headline generation error: ${(error as Error).message}`, {
        timestamp: Date.now(),
        stage: 'ai-headline',
        errorMessage: (error as Error).message,
        errorType: (error as Error).constructor.name,
        aiServiceAvailable: this.headlineGeneratorService ? await this.headlineGeneratorService.isAvailable() : false,
        articleLength: article.articleText.length
      });
    }
  }

  /**
   * Process highlighting for an article
   */
  private async processHighlighting(article: ArticleForAI): Promise<void> {
    try {
      if (!article.linkRecord.generatedHeadline) {
        return;
      }

      // Check if highlighter service is available
      if (!this.highlighterService) {
        return;
      }

      // Generate highlighting
      const highlightedSubstring = await this.highlighterService.generateHighlight(
        article.linkRecord.generatedHeadline
      );

      if (highlightedSubstring) {
        await this.updateArticleWithHighlighting(article, highlightedSubstring);
      } else {
        // Mark as attempted even if no highlighting was generated to prevent re-processing
        await this.markHighlightingAttempted(article);
      }

    } catch (error) {
      console.error(`[❌] Failed to generate highlighting for ${article.href}:`, (error as Error).message);
      // Mark as attempted even on error to prevent re-processing
      await this.markHighlightingAttempted(article);
    }
  }

  /**
   * Update article status in storage
   */
  private async updateArticleStatus(
    article: ArticleForAI,
    status: ProcessingStatus,
    failureReason?: string,
    failureDetails?: Partial<NonNullable<LinkRecord['failureDetails']>>
  ): Promise<void> {
    if (!this.getDomainRegistryCallback) return;

    try {
      const domainRegistry = this.getDomainRegistryCallback();
      const manager = await domainRegistry.getManager(article.domain);

      if (!manager) {
        console.error(`[❌] No manager found for ${article.domain}`);
        return;
      }

      const updates: Partial<LinkRecord> = { processingStatus: status };
      if (failureReason) {
        updates.failureReason = failureReason;
      }
      if (failureDetails) {
        updates.failureDetails = failureDetails as LinkRecord['failureDetails'];
      }

      await manager.updateLinkRecord(article.href, updates);
    } catch (error) {
      console.error(`[❌] Failed to update status for ${article.href}:`, error);
    }
  }

  /**
   * Update article with generated headline
   */
  private async updateArticleWithHeadline(article: ArticleForAI, headline: string): Promise<void> {
    if (!this.getDomainRegistryCallback) return;

    try {
      const domainRegistry = this.getDomainRegistryCallback();
      const manager = await domainRegistry.getManager(article.domain);

      if (!manager) {
        console.error(`[❌] No manager found for ${article.domain}`);
        return;
      }

      await manager.updateLinkRecord(article.href, {
        generatedHeadline: headline,
        processingStatus: 'completed'
      });
    } catch (error) {
      console.error(`[❌] Failed to update headline for ${article.href}:`, error);
    }
  }

  /**
   * Update article with generated highlighting
   */
  private async updateArticleWithHighlighting(article: ArticleForAI, highlighting: string): Promise<void> {
    if (!this.getDomainRegistryCallback) return;

    try {
      const domainRegistry = this.getDomainRegistryCallback();
      const manager = await domainRegistry.getManager(article.domain);

      if (!manager) {
        console.error(`[❌] No manager found for ${article.domain}`);
        return;
      }

      await manager.updateLinkRecord(article.href, {
        highlightedSubstring: highlighting,
        highlightingAttempted: true
      });
    } catch (error) {
      console.error(`[❌] Failed to update highlighting for ${article.href}:`, error);
    }
  }

  /**
   * Mark highlighting as attempted (for failed attempts)
   */
  private async markHighlightingAttempted(article: ArticleForAI): Promise<void> {
    if (!this.getDomainRegistryCallback) return;

    try {
      const domainRegistry = this.getDomainRegistryCallback();
      const manager = await domainRegistry.getManager(article.domain);

      if (!manager) {
        console.error(`[❌] No manager found for ${article.domain}`);
        return;
      }

      await manager.updateLinkRecord(article.href, {
        highlightingAttempted: true
      });
    } catch (error) {
      console.error(`[❌] Failed to mark highlighting as attempted for ${article.href}:`, error);
    }
  }

  /**
   * Get domain settings for a specific domain
   */
  private async getDomainSettings(domain: string): Promise<import('../../shared/types').DomainSettings | null> {
    if (!this.getDomainRegistryCallback) return null;

    try {
      const domainRegistry = this.getDomainRegistryCallback();
      const settings = await domainRegistry.getDomainSettings(domain);
      return settings || null;
    } catch (error) {
      console.error(`[❌] Failed to get settings for ${domain}:`, error);
      return null;
    }
  }

  /**
   * Cleanup resources
   */
  cleanup(): void {
    this.stop();

    // Remove storage listener
    if (this.storageListener) {
      chrome.storage.onChanged.removeListener(this.storageListener);
      this.storageListener = undefined;
    }
  }
}