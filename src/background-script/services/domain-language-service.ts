import { DomainSettingsService } from './domain-settings-service';
import { ChromeLanguageDetectorAPI } from '../chrome-ai-wrappers/chrome-language-detector-api';

/**
 * Service responsible for detecting and managing language for a specific domain.
 * 
 * This service:
 * - Progressively detects language from processed articles
 * - Builds confidence through multiple article samples
 * - Finalizes language when strong consensus is reached (80%+ after at least 3 articles)
 * - Persists the detected language for future sessions
 */
export class DomainLanguageService {
  private readonly domain: string;
  private readonly domainSettings: DomainSettingsService;
  private readonly languageDetectionService: ChromeLanguageDetectorAPI;
  
  private detectionState: 'needed' | 'in_progress' | 'completed' = 'needed';
  private languageVotes = new Map<string, number>();
  private articlesProcessed = 0;
  private readonly maxArticlesForDetection = 10;
  private readonly minArticlesForDetection = 3;
  private readonly consensusThreshold = 0.8; // 80%

  constructor(domain: string, domainSettings: DomainSettingsService) {
    this.domain = domain;
    this.domainSettings = domainSettings;
    this.languageDetectionService = ChromeLanguageDetectorAPI.getInstance();
  }

  /**
   * Initialize the service and determine if language detection is needed
   */
  async initialize(): Promise<void> {
    const existingLanguage = this.domainSettings.getLanguageForDomain();
    if (existingLanguage) {
      this.detectionState = 'completed';
    } else {
      this.detectionState = 'needed';
    }
  }

  /**
   * Process an article for language detection
   * Called by the article processing pipeline for each processed article
   */
  async processArticle(article: { title: string; content: string }): Promise<void> {
    if (this.detectionState === 'completed') {
      return;
    }

    if (this.detectionState === 'needed') {
      this.detectionState = 'in_progress';
    }

    this.articlesProcessed++;
    await this.detectAndUpdateLanguage(article);

    // Finalize if we have enough articles AND strong consensus, OR hit max articles
    const shouldFinalize = (this.articlesProcessed >= this.minArticlesForDetection && this.hasStrongConsensus()) || 
                          this.articlesProcessed >= this.maxArticlesForDetection;
    
    if (shouldFinalize) {
      await this.finalizeLanguageDetection();
      this.detectionState = 'completed';
    }
  }

  /**
   * Get the currently detected language (may be provisional)
   */
  getCurrentLanguage(): string | null {
    // Return persisted language if available
    const persistedLanguage = this.domainSettings.getLanguageForDomain();
    if (persistedLanguage) return persistedLanguage;

    // Return best guess from current voting if in progress
    if (this.languageVotes.size > 0) {
      return this.getMostVotedLanguage();
    }

    return null;
  }

  /**
   * Check if language detection is complete
   */
  isDetectionComplete(): boolean {
    return this.detectionState === 'completed';
  }

  /**
   * Detect language from a single article and update vote counts
   */
  private async detectAndUpdateLanguage(article: { title: string; content: string }): Promise<void> {
    try {
      // Combine title and first 500 chars of content for detection
      const textSample = `${article.title}\n\n${article.content.substring(0, 500)}`;
      
      const languageResult = await this.languageDetectionService.detectLanguage(textSample);
      
      if (languageResult) {
        if (languageResult.confidence > 0.5) { // Only count confident detections
          const currentVotes = this.languageVotes.get(languageResult.language) || 0;
          this.languageVotes.set(languageResult.language, currentVotes + 1);
        } else {
          // Low confidence, do not count
        }
      } else {
        console.log(`[🌐] No language detection result for ${this.domain}`);
      }
    } catch (error) {
      console.error(`[❌] Language detection failed for ${this.domain}:`, error);
    }
  }

  /**
   * Check if we have strong consensus (80%+ agreement)
   */
  private hasStrongConsensus(): boolean {
    if (this.languageVotes.size === 0) return false;
    
    const totalVotes = Array.from(this.languageVotes.values()).reduce((sum, votes) => sum + votes, 0);
    const maxVotes = Math.max(...this.languageVotes.values());
    const consensus = maxVotes / totalVotes;
    
    return consensus >= this.consensusThreshold;
  }

  /**
   * Get the language with the most votes
   */
  private getMostVotedLanguage(): string | null {
    if (this.languageVotes.size === 0) return null;
    
    let maxVotes = 0;
    let topLanguage = null;
    
    for (const [language, votes] of this.languageVotes.entries()) {
      if (votes > maxVotes) {
        maxVotes = votes;
        topLanguage = language;
      }
    }
    
    return topLanguage;
  }

  /**
   * Finalize language detection and persist the result
   */
  private async finalizeLanguageDetection(): Promise<void> {
    const detectedLanguage = this.getMostVotedLanguage();
    
    if (detectedLanguage) {
      const totalVotes = Array.from(this.languageVotes.values()).reduce((sum, votes) => sum + votes, 0);
      const confidence = (this.languageVotes.get(detectedLanguage) || 0) / totalVotes;
      
      console.log(`[🌐] Finalizing language for ${this.domain}: ${detectedLanguage} (${(confidence * 100).toFixed(1)}% confidence from ${this.articlesProcessed} articles)`);
      
      // Persist the detected language
      await this.domainSettings.updateLanguageForDomain(detectedLanguage);
    } else {
      console.log(`[⚠️] No reliable language detected for ${this.domain} after ${this.articlesProcessed} articles`);
    }
  }

  /**
   * Cleanup resources when service is no longer needed
   */
  cleanup(): void {
    this.languageVotes.clear();
    console.log(`[🧹] Cleaned up domain language service for ${this.domain}`);
  }
}