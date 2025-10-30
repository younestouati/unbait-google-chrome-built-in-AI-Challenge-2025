import { ChromeHighlighterAPI } from '../chrome-ai-wrappers/chrome-highlighter-api';

/**
 * Service responsible for generating AI highlights for headlines
 * 
 * This service handles the interaction with Chrome's AI Prompt API
 * to generate attention-grabbing highlighted substrings from headlines.
 */
export class HighlightGeneratorService {
  private readonly domain: string;

  constructor(domain: string) {
    this.domain = domain;
  }

  /**
   * Generate highlighting for a single headline
   * 
   * @param headline - The headline text to generate highlighting for
   * @returns Highlighted substring or null if generation fails
   */
  async generateHighlighting(headline: string): Promise<string | null> {
    console.log(`[🎨] Generating highlighting for headline on ${this.domain}:`, headline);

    if (!headline || headline.length < 2) {
      console.log(`[🎨] Headline too short for highlighting on ${this.domain}:`, headline);
      return null;
    }
    
    try {
      const highlighterService = ChromeHighlighterAPI.getInstance();
      
      if (!(await highlighterService.isAvailable())) {
        console.log(`[🎨] Highlighter service unavailable for ${this.domain}, skipping highlighting`);
        return null;
      }

      const highlightedSubstring = await highlighterService.generateHighlight(headline);
      
      if (highlightedSubstring) {
        console.log(`[🎨] Generated highlighting for ${this.domain}: "${highlightedSubstring}"`);
        return highlightedSubstring;
      } else {
        return null;
      }
    } catch (err) {
      console.error(`[❌] Failed to generate highlighting for ${this.domain}:`, err);
      return null;
    }
  }



  /**
   * Check if highlighting generation is available
   */
  async isAvailable(): Promise<boolean> {
    const highlighterService = ChromeHighlighterAPI.getInstance();
    return await highlighterService.isAvailable();
  }

}