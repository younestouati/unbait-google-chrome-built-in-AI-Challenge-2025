import { STORAGE_KEYS } from '../../shared/storage-keys';
import type { ModelDownloadState } from '../../shared/types';

// Types for the Chrome AI Summarizer API
interface AISummarizer {
  summarize(text: string, options?: { context?: string }): Promise<string>;
  destroy(): void;
  ready: Promise<void>;
  addEventListener(type: 'downloadprogress', listener: (event: { loaded: number }) => void): void;
}

interface SummarizerStatic {
  availability(): Promise<'unavailable' | 'downloadable' | 'downloading' | 'available'>;
  create(options?: {
    type?: 'tldr' | 'key-points' | 'teaser' | 'headline';
    format?: 'markdown' | 'plain-text';
    length?: 'short' | 'medium' | 'long';
    sharedContext?: string;
    monitor?: (m: any) => void;
  }): Promise<AISummarizer>;
}

declare const Summarizer: SummarizerStatic | undefined;

export class ChromeSummarizerAPI {
    private static instances: Map<'short' | 'medium' | 'long' | 'extra-long', ChromeSummarizerAPI> = new Map();

    private summarizer: AISummarizer | null = null;
    private initializationPromise: Promise<void> | null = null;
    private isShuttingDown = false;
    private readonly length: 'short' | 'medium' | 'long' | 'extra-long';
    private shouldPublishDownloadState = false;

    private constructor(length: 'short' | 'medium' | 'long' | 'extra-long') {
      this.length = length;
    }

    /**
     * Publish model download state to chrome.storage for side panel
     */
    private static async publishDownloadState(state: Omit<ModelDownloadState, 'lastUpdated'>) {
      const fullState: ModelDownloadState = {
        ...state,
        lastUpdated: Date.now()
      };

      try {
        await chrome.storage.local.set({
          [STORAGE_KEYS.MODEL_DOWNLOAD_STATE]: fullState
        });
      } catch (error) {
        console.error('[📊] Failed to publish model state to storage:', error);
      }
    }

    /**
     * Get the singleton instance for the specified length
     */
    static getInstance(length: 'short' | 'medium' | 'long' | 'extra-long' = 'medium') {
      if (!ChromeSummarizerAPI.instances.has(length)) {
        ChromeSummarizerAPI.instances.set(length, new ChromeSummarizerAPI(length));
      }
      return ChromeSummarizerAPI.instances.get(length)!;
    }
  
    /**
     * Initialize the summarizer service (call this early in extension lifecycle)
     * @param publishDownloadState - If true, this instance will publish download progress to storage
     */
    async initialize(publishDownloadState = false) {
      if (this.initializationPromise) {
        // Already initializing or initialized - return existing promise
        return this.initializationPromise;
      }

      // Only set this flag once, at the start of initialization
      this.shouldPublishDownloadState = publishDownloadState;
      this.initializationPromise = this._initialize();
      return this.initializationPromise;
    }
  
    private async _initialize() {
      try {
        // Check if another instance is already downloading (in case service worker restarted mid-download)
        let shouldSkipInitialPublish = false;
        if (this.shouldPublishDownloadState) {
          try {
            const result = await chrome.storage.local.get(STORAGE_KEYS.MODEL_DOWNLOAD_STATE);
            const existingState = result[STORAGE_KEYS.MODEL_DOWNLOAD_STATE] as ModelDownloadState | undefined;
            if (existingState?.availability === 'downloading') {
              shouldSkipInitialPublish = true;
            }
          } catch (err) {
            console.error(`Failed to check existing download state:`, err);
          }
        }

        // Check if Summarizer API is available
        if (!Summarizer) {
          console.warn('[⚠️] Chrome Summarizer API not available - this.summarizer will remain null');

          // Publish unavailable state (only if this instance should publish)
          if (this.shouldPublishDownloadState) {
            await ChromeSummarizerAPI.publishDownloadState({
              availability: 'unavailable',
              downloadProgress: 0,
              error: 'Summarizer API not available'
            });
          }
          return;
        }

        const availability = await Summarizer.availability();

        if (availability === 'unavailable') {
          console.warn('[⚠️] Summarizer not available on this device - this.summarizer will remain null');

          // Publish unavailable state (only if this instance should publish)
          if (this.shouldPublishDownloadState) {
            await ChromeSummarizerAPI.publishDownloadState({
              availability: 'unavailable',
              downloadProgress: 0,
              error: 'Model not available on this device'
            });
          }
          return;
        }

        // Publish initial state (only if this instance should publish AND not resuming after restart)
        if (this.shouldPublishDownloadState && !shouldSkipInitialPublish) {
          await ChromeSummarizerAPI.publishDownloadState({
            availability,
            downloadProgress: 0,
            error: null
          });
        }

        // Create the summarizer instance (this will trigger download if needed)
        // Extra-long uses tldr type with short length for more detailed summaries
        const baseOptions = this.length === 'extra-long'
          ? {
              type: 'tldr' as const,
              format: 'plain-text' as const,
              length: 'short' as const,
              sharedContext: 'Make the headlines as factual and non-sensational as possible. Describe who, what, where, when, and why when it makes sense.'
            }
          : {
              type: 'headline' as const,
              format: 'plain-text' as const,
              length: this.length as 'short' | 'medium' | 'long',
              sharedContext: 'Make the headlines as factual and non-sensational as possible. Describe who, what, where, when, and why when it makes sense.'
            };

        // If model needs download, use monitor callback pattern
        if (availability === 'downloadable' || availability === 'downloading') {
          const shouldPublish = this.shouldPublishDownloadState;
          this.summarizer = await Summarizer!.create({
            ...baseOptions,
            monitor(m: any) {
              m.addEventListener('downloadprogress', (e: any) => {
                const progress = Math.round(e.loaded * 100);

                // Publish progress update (only if this instance should publish)
                if (shouldPublish) {
                  ChromeSummarizerAPI.publishDownloadState({
                    availability: 'downloading',
                    downloadProgress: progress,
                    error: null
                  });
                }
              });
            }
          } as any); // Type assertion needed because monitor isn't in our type definitions

          await this.summarizer.ready;
        } else {
          // Model already available, no need for monitor
          this.summarizer = await Summarizer!.create(baseOptions);
        }

        // Publish available state (only if this instance should publish)
        if (this.shouldPublishDownloadState) {
          await ChromeSummarizerAPI.publishDownloadState({
            availability: 'available',
            downloadProgress: 100,
            error: null
          });
        }

      } catch (err) {
        console.error('[❌] Failed to initialize Summarizer service:', err);
        this.summarizer = null;

        // Publish error state (only if this instance should publish)
        if (this.shouldPublishDownloadState) {
          await ChromeSummarizerAPI.publishDownloadState({
            availability: 'unavailable',
            downloadProgress: 0,
            error: err instanceof Error ? err.message : 'Unknown error'
          });
        }
      }
    }
  
    /**
     * Check if summarizer is available
     */
    async isAvailable() {
      try {
        if (!Summarizer) return false;
        const availability = await Summarizer.availability();
        return availability !== 'unavailable';
      } catch {
        return false;
      }
    }

    /**
     * Ensure service is initialized before use
     */
    private async ensureInitialized() {
      if (!this.summarizer && !this.initializationPromise && !this.isShuttingDown) {
        await this.initialize();
      }
    }
  
    /**
     * Generate a headline for the given article text with custom context
     */
    async generateHeadline(articleText: string, context: string) {
      // Check if service is shutting down
      if (this.isShuttingDown) {
        console.warn('[⚠️] Summarizer service is shutting down, rejecting request');
        return null;
      }

      // Ensure service is initialized
      await this.ensureInitialized();

      if (!this.summarizer || this.isShuttingDown) {
        console.warn('[⚠️] Summarizer not initialized, unavailable, or service shutting down');
        console.warn('[🔍] Debug info:', {
          hasOSummarizer: !!this.summarizer,
          isShuttingDown: this.isShuttingDown,
          hasInitPromise: !!this.initializationPromise,
          hasGlobalSummarizer: !!Summarizer
        });
        return null;
      }

      try {
        const headline = await this.summarizer.summarize(articleText, { context });
        return headline.trim();

      } catch (err) {
        console.error('[❌] Failed to generate headline:', err);
        return null;
      }
    }
  
    /**
     * Cleanup resources
     */
    cleanup() {
      this.isShuttingDown = true;

      if (this.summarizer) {
        try {
          this.summarizer.destroy();
        } catch (err) {
          console.error(`Error destroying summarizer:`, err);
        }
        this.summarizer = null;
      }

      // Don't clear initializationPromise - it prevents re-initialization during shutdown
      // and ensures the guard in initialize() continues to work
    }
  }