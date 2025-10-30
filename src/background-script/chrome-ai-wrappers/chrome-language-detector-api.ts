// Types for the Chrome AI Language Detection API
interface AILanguageDetector {
  detect(text: string): Promise<{ detectedLanguage: string; confidence: number; }[]>;
  destroy(): void;
  ready: Promise<void>;
}

interface LanguageDetectorStatic {
  availability(): Promise<'unavailable' | 'downloadable' | 'downloading' | 'available'>;
  create(): Promise<AILanguageDetector>;
}

declare const LanguageDetector: LanguageDetectorStatic | undefined;

export class ChromeLanguageDetectorAPI {
  private static instance: ChromeLanguageDetectorAPI | null = null;

  private detector: AILanguageDetector | null = null;
  private initializationPromise: Promise<void> | null = null;
  private isShuttingDown = false;

  private constructor() {
    // Private constructor for singleton
  }

  /**
   * Get the singleton instance
   */
  static getInstance() {
    if (!ChromeLanguageDetectorAPI.instance) {
      ChromeLanguageDetectorAPI.instance = new ChromeLanguageDetectorAPI();
    }
    return ChromeLanguageDetectorAPI.instance;
  }

  /**
   * Initialize the language detection service (call this early in extension lifecycle)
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
      // Check if LanguageDetector API is available
      if (!LanguageDetector) {
        console.warn('[⚠️] Chrome LanguageDetector API not available');
        return;
      }

      const availability = await LanguageDetector!.availability();

      if (availability === 'unavailable') {
        console.warn('[⚠️] LanguageDetector not available on this device');
        return;
      }

      // Create the detector instance (this will trigger download if needed)
      this.detector = await LanguageDetector!.create();

      if (availability === 'downloadable' || availability === 'downloading') {
        await this.detector.ready;
      }

    } catch (err) {
      console.error('[❌] Failed to initialize Language Detection service:', err);
      this.detector = null;
    }
  }

  /**
   * Check if language detector is available
   */
  async isAvailable() {
    try {
      if (!LanguageDetector) return false;
      const availability = await LanguageDetector!.availability();
      return availability !== 'unavailable';
    } catch {
      return false;
    }
  }

  /**
   * Ensure service is initialized before use
   */
  private async ensureInitialized() {
    if (!this.detector && !this.initializationPromise && !this.isShuttingDown) {
      await this.initialize();
    }
  }

  /**
   * Detect the language of the given text
   */
  async detectLanguage(text: string): Promise<{ language: string; confidence: number } | null> {
    // Check if service is shutting down
    if (this.isShuttingDown) {
      console.warn('[⚠️] Language Detection service is shutting down, rejecting request');
      return null;
    }

    // Ensure service is initialized
    await this.ensureInitialized();
    
    // Wait for initialization to complete
    if (this.initializationPromise) {
      await this.initializationPromise;
    }

    if (!this.detector || this.isShuttingDown) {
      console.warn('[⚠️] Language Detector not initialized, unavailable, or service shutting down');
      return null;
    }

    try {
      // Limit input length to avoid API limits
      const maxLength = 1000; // Reasonable limit for language detection
      const truncatedText = text.length > maxLength 
        ? text.substring(0, maxLength)
        : text;

      const results = await this.detector.detect(truncatedText);
      
      if (!results || results.length === 0) {
        console.warn('[⚠️] No language detection results returned');
        return null;
      }

      // Return the most confident detection result
      const bestResult = results[0];

      return {
        language: bestResult.detectedLanguage,
        confidence: bestResult.confidence
      };

    } catch (err) {
      console.error('[❌] Failed to detect language:', err);
      return null;
    }
  }

  /**
   * Detect languages with all confidence scores
   */
  async detectAllLanguages(text: string): Promise<{ language: string; confidence: number }[] | null> {
    // Check if service is shutting down
    if (this.isShuttingDown) {
      console.warn('[⚠️] Language Detection service is shutting down, rejecting request');
      return null;
    }

    // Ensure service is initialized
    await this.ensureInitialized();
    
    // Wait for initialization to complete
    if (this.initializationPromise) {
      await this.initializationPromise;
    }

    if (!this.detector || this.isShuttingDown) {
      console.warn('[⚠️] Language Detector not initialized, unavailable, or service shutting down');
      return null;
    }

    try {
      // Limit input length to avoid API limits
      const maxLength = 1000; // Reasonable limit for language detection
      const truncatedText = text.length > maxLength 
        ? text.substring(0, maxLength)
        : text;

      const results = await this.detector.detect(truncatedText);
      
      if (!results || results.length === 0) {
        console.warn('[⚠️] No language detection results returned');
        return null;
      }

      // Return all results mapped to our format
      const mappedResults = results.map(result => ({
        language: result.detectedLanguage,
        confidence: result.confidence
      }));

      return mappedResults;

    } catch (err) {
      console.error('[❌] Failed to detect languages:', err);
      return null;
    }
  }

  /**
   * Cleanup resources
   */
  cleanup() {
    this.isShuttingDown = true;

    if (this.detector) {
      try {
        this.detector.destroy();
      } catch (err) {
        console.error('[❌] Error destroying language detector:', err);
      }
      this.detector = null;
    }

    this.initializationPromise = null;
  }
}