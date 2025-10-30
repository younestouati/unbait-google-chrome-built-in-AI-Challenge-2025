import { ChromeSummarizerAPI } from '../chrome-ai-wrappers/chrome-summarizer-api';
import { DomainSettings } from '../../shared/types';

/**
 * Service responsible for generating AI headlines from article content
 *
 * This service handles the interaction with Chrome's AI Summarizer API
 * to generate factual, non-sensational headlines from extracted article text.
 * Supports per-domain customization of headline length and context.
 */
export class HeadlineGeneratorService {
  private summarizerShort: ChromeSummarizerAPI;
  private summarizerMedium: ChromeSummarizerAPI;
  private summarizerLong: ChromeSummarizerAPI;
  private summarizerExtraLong: ChromeSummarizerAPI;

  constructor(
    summarizerShort: ChromeSummarizerAPI,
    summarizerMedium: ChromeSummarizerAPI,
    summarizerLong: ChromeSummarizerAPI,
    summarizerExtraLong: ChromeSummarizerAPI
  ) {
    this.summarizerShort = summarizerShort;
    this.summarizerMedium = summarizerMedium;
    this.summarizerLong = summarizerLong;
    this.summarizerExtraLong = summarizerExtraLong;
  }

  /**
   * Generate a headline for the given article content
   *
   * @param articleText - The main article content
   * @param articleTitle - The original article title (optional)
   * @param domainSettings - Domain-specific settings for customization
   * @returns Generated headline or null if generation fails
   */
  async generateHeadline(
    articleText: string,
    articleTitle: string | undefined,
    domainSettings: DomainSettings
  ): Promise<string | null> {
    try {
      // Select summarizer based on domain settings
      const length = domainSettings.headlineOptions?.length || 'medium';
      let summarizerService: ChromeSummarizerAPI;

      switch (length) {
        case 'short':
          summarizerService = this.summarizerShort;
          break;
        case 'long':
          summarizerService = this.summarizerLong;
          break;
        case 'extra-long':
          summarizerService = this.summarizerExtraLong;
          break;
        case 'medium':
        default:
          summarizerService = this.summarizerMedium;
          break;
      }

      if (!(await summarizerService.isAvailable())) {
        return null;
      }

      // Get context (custom or default based on language)
      const context = this.getContext(domainSettings);

      // Prepare input text
      const inputText = articleTitle
        ? `Title: ${articleTitle}\n\nContent: ${articleText}`
        : articleText;

      const maxLength = 4000;
      const truncatedText = inputText.length > maxLength
        ? inputText.substring(0, maxLength) + '...'
        : inputText;

      // Generate headline with custom context
      const generatedHeadline = await summarizerService.generateHeadline(
        truncatedText,
        context
      );

      return generatedHeadline || null;
    } catch (err) {
      console.error(`[❌] Failed to generate headline:`, err);
      return null;
    }
  }

  /**
   * Get context prompt for headline generation
   */
  private getContext(domainSettings: DomainSettings): string {
    // Use custom context if provided
    if (domainSettings.headlineOptions?.customContext) {
      return domainSettings.headlineOptions.customContext;
    }

    // Otherwise use language-appropriate default
    const language = domainSettings.language || 'en';

    switch (language) {
      case 'da':
        return 'Lav en informativ og korrekt dansk overskrift til denne artikel. Dobbeltcheck at den er grammatisk korrekt dansk, og at den er i overensstemmelse med artiklens indhold.';
      case 'en':
        return 'Create an informative and accurate English headline for this article. Double-check that it is grammatically correct and consistent with the article content.';
      default:
        return 'Create an informative and accurate headline for this article.';
    }
  }

  /**
   * Check if headline generation is available
   */
  async isAvailable(): Promise<boolean> {
    // Check if at least one summarizer is available
    const availabilities = await Promise.all([
      this.summarizerShort.isAvailable(),
      this.summarizerMedium.isAvailable(),
      this.summarizerLong.isAvailable()
    ]);
    return availabilities.some(available => available);
  }
}