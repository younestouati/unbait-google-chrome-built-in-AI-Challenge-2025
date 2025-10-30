import { parseHTML } from 'linkedom';
import { Readability } from '@mozilla/readability';
import { RateLimiter } from '../rate-limiter';
import { stripHTML } from '../strip-html';

/**
 * Service responsible for extracting individual articles
 * 
 * This service handles fetching HTML content, extracting article data,
 * and cleaning text content. It focuses purely on article extraction
 * without handling ai headline generation, storage or coordination concerns.
 */
export class ArticleExtractionService {
  private readonly rateLimiter: RateLimiter;

  constructor(rateLimiter: RateLimiter) {
    this.rateLimiter = rateLimiter;
  }

  /**
   * Fetch HTML content for a URL
   * 
   * @param href - The URL to fetch
   * @returns Raw HTML content or null if fetch fails
   */
  async fetchHtml(href: string): Promise<string | null> {
    try {
      console.log(`[📄] Fetching HTML for ${href}`);
      const response = await this.rateLimiter.fetch(href);
      
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      
      const html = await response.text();
      console.log(`[📄] Successfully fetched HTML for ${href}`);
      return html;
    } catch (err) {
      if (this.isCorsError(err)) {
        console.log(`[📄] CORS error (expected) for ${href}`);
      } else {
        console.error(`[❌] Failed to fetch HTML for ${href}:`, err);
      }
      return null;
    }
  }

  /**
   * Extract article content from HTML using Readability
   * 
   * @param html - Raw HTML content
   * @param url - The URL for context (used by Readability)
   * @returns Extracted article data or null if extraction fails
   */
  extractArticle(html: string, url: string, charThreshold = 500): { title: string; textContent: string } | null {
    try {
      console.log(`[📰] Extracting article content from ${url}`);
      
      const { document } = parseHTML(html);
      
      // Create a Readability instance
      const reader = new Readability(document, {
        debug: false,
        maxElemsToParse: 0, // No limit
        nbTopCandidates: 5,
        charThreshold,
        classesToPreserve: [], // Remove default preserved classes for cleaner output
        keepClasses: false
      });
      
      const article = reader.parse();
      
      if (!article) {
        console.warn(`[📰] Failed to extract article content from ${url}`);
        return null;
      }
      
      const result = {
        title: article.title || '',
        textContent: article.textContent || ''
      };
      
      console.log(`[📰] Successfully extracted article from ${url} (title: "${result.title}")`);
      return result;
    } catch (err) {
      console.error(`[❌] Error extracting article from ${url}:`, err);
      return null;
    }
  }


  /**
   * Fetches the Html from the given url and strips it for irrelavant content such as nav's, scripts, styles, videos, etc.
   * 
   * @param href - The URL to process
   * @returns Returns fetched Html stripped for irrelavant content
   */
  async fetchAndStripHtml(href: string): Promise<string | null> {
    try {
      console.log(`[🔄] Processing article ${href}`);
      
      // Fetch HTML
      const html = await this.fetchHtml(href);
      if (!html) {
        console.log(`[🔄] Failed to fetch HTML for ${href}`);
        return null;
      }
      
      // Strip HTML for common text detection
      const strippedHtml = stripHTML(html);
      
      console.log(`[🔄] Successfully processed article ${href}`);
      return strippedHtml;
    } catch (err) {
      console.error(`[❌] Error processing article ${href}:`, err);
      return null;
    }
  }

  /**
   * Check if an error is a CORS-related error that should be silently ignored
   */
  private isCorsError(error: any): boolean {
    return error.name === 'TypeError' && 
           (error.message.includes('Failed to fetch') || 
            error.message.includes('CORS') ||
            error.message.includes('blocked by CORS policy'));
  }
}