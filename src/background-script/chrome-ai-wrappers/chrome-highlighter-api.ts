// Types for the Chrome AI Language Model (Prompt API)
interface AILanguageModel {
  prompt(input: string, options?: { signal?: AbortSignal }): Promise<string>;
  promptStreaming(input: string, options?: { signal?: AbortSignal }): ReadableStream;
  destroy(): void;
  clone(options?: { signal?: AbortSignal }): Promise<AILanguageModel>;
  inputUsage: number;
  inputQuota: number;
}

interface LanguageModelStatic {
  availability(): Promise<'unavailable' | 'downloadable' | 'downloading' | 'available'>;
  params(): Promise<{
    defaultTopK: number;
    maxTopK: number;
    defaultTemperature: number;
    maxTemperature: number;
  }>;
  create(options?: {
    initialPrompts?: Array<{
      role: 'system' | 'user' | 'assistant';
      content: string;
    }>;
    temperature?: number;
    topK?: number;
    signal?: AbortSignal;
  }): Promise<AILanguageModel>;
}

declare const LanguageModel: LanguageModelStatic | undefined;

export class ChromeHighlighterAPI {
  private static instance: ChromeHighlighterAPI | null = null;

  private baseSession: AILanguageModel | null = null;
  private initializationPromise: Promise<void> | null = null;
  private isShuttingDown = false;

  private constructor() {
    // Private constructor for singleton
  }

  /**
   * Get the singleton instance
   */
  static getInstance() {
    if (!ChromeHighlighterAPI.instance) {
      ChromeHighlighterAPI.instance = new ChromeHighlighterAPI();
    }
    return ChromeHighlighterAPI.instance;
  }

  /**
   * Initialize the highlighter service (call this early in extension lifecycle)
   */
  async initialize() {
    if (this.initializationPromise) {
      return this.initializationPromise;
    }

    this.initializationPromise = this._initialize();
    return this.initializationPromise;
  }

  private async _initialize() {
    try {
      // Check if LanguageModel API is available
      if (!LanguageModel) {
        console.warn('[⚠️] Chrome LanguageModel API not available');
        return;
      }

      const availability = await LanguageModel!.availability();

      if (availability === 'unavailable') {
        console.warn('[⚠️] LanguageModel not available on this device');
        return;
      }

      // Get model parameters for proper configuration
      let params;
      try {
        params = await LanguageModel!.params();
      } catch (error) {
        console.error('[❌] Failed to get LanguageModel parameters:', error);
        throw new Error('Failed to retrieve LanguageModel parameters');
      }

      // Validate and set temperature and topK based on model capabilities
      const desiredTemperature = 0.3;
      const desiredTopK = 10;

      // Ensure params has the expected structure
      if (typeof params.maxTemperature !== 'number' || typeof params.maxTopK !== 'number') {
        console.warn('[⚠️] LanguageModel parameters missing expected values, using defaults');
      }

      const temperature = Math.min(desiredTemperature, params.maxTemperature || 2.0);
      const topK = Math.min(desiredTopK, params.maxTopK || 8);
      
      // Create the base session with initial prompts for highlighting
      try {
        this.baseSession = await LanguageModel!.create({
          initialPrompts: [{
            role: 'system',
            content: `You are an expert at identifying the most shocking and attention-grabbing parts of news headlines.

Your task: Find the 1-2 most dramatic words from the headline that would grab a reader's attention.

Rules:
1. Extract EXACTLY as written (same capitalization, spelling)
2. Focus on ACTIONS, EVENTS, OUTCOMES - not people or places
3. Prioritize: violence, disasters, money, records, emotions, conflicts
4. Return only the exact words from the headline
5. If multiple dramatic elements exist, choose the most shocking

Examples:
"Earthquake kills 50 in Japan" → "kills"
"CEO arrested for $2M fraud" → "arrested"
"BREAKING: Fire destroys school" → "BREAKING"
"Stock market crashes 30%" → "crashes"
"Største angreb i mere end tre år" → "Største"
"Dræbt af pölse" → "Dræbt"
"Rockere fængslet for guldkup" → "fængslet"
"Sigtet for blodigt overfald" → "blodigt"

Extract the most attention-grabbing words:`
          }],
          temperature,
          topK
        });
      } catch (error) {
        console.error('[❌] Failed to create LanguageModel session:', error);
        throw new Error('Failed to create LanguageModel session');
      }

    } catch (err) {
      console.error('[❌] Failed to initialize Highlighter service:', err);
      this.baseSession = null;
    }
  }

  /**
   * Check if highlighter is available
   */
  async isAvailable() {
    try {
      if (!LanguageModel) return false;
      const availability = await LanguageModel!.availability();
      return availability !== 'unavailable';
    } catch {
      return false;
    }
  }

  /**
   * Ensure service is initialized before use
   */
  private async ensureInitialized() {
    if (!this.baseSession && !this.initializationPromise && !this.isShuttingDown) {
      await this.initialize();
    }
  }

  /**
   * Generate a highlight substring using improved free-form prompt
   */
  async generateHighlight(headline: string): Promise<string | null> {
    // Check if service is shutting down
    if (this.isShuttingDown) {
      console.warn('[⚠️] Highlighter service is shutting down, rejecting request');
      return null;
    }

    // Ensure service is initialized
    await this.ensureInitialized();

    // Wait for initialization to complete
    if (this.initializationPromise) {
      await this.initializationPromise;
    }

    if (!this.baseSession || this.isShuttingDown) {
      return null;
    }

    try {
      // Use the base session directly with the improved prompt
      // The context window will automatically manage old requests when full
      const result = await this.baseSession.prompt(headline);
      const highlight = result.trim();

      // Skip empty responses
      if (!highlight) {
        return null;
      }

      // Validate that the result is a substring of the original headline
      // Try exact match first, then case-insensitive match
      if (headline.includes(highlight)) {
        return highlight;
      } else if (headline.toLowerCase().includes(highlight.toLowerCase())) {
        // Find the actual substring with correct case from the original headline
        const lowerHeadline = headline.toLowerCase();
        const lowerHighlight = highlight.toLowerCase();
        const startIndex = lowerHeadline.indexOf(lowerHighlight);
        const correctCaseHighlight = headline.substring(startIndex, startIndex + highlight.length);
        return correctCaseHighlight;
      } else {
        return null;
      }

    } catch (err) {
      console.error('[❌] Failed to generate highlight:', err);
      return null;
    }
  }

  /**
   * Cleanup resources
   */
  cleanup() {
    this.isShuttingDown = true;

    if (this.baseSession) {
      try {
        this.baseSession.destroy();
      } catch (err) {
        console.error('[❌] Error destroying base session:', err);
      }
      this.baseSession = null;
    }

    this.initializationPromise = null;
  }
}