import { Mutex } from 'async-mutex';
import { STORAGE_PREFIXES } from '../shared/storage-keys';

/**
 * Persisted data structure for CommonTextDetector
 */
export interface CommonTextData {
  documents: string[][]; // Array of document text arrays
  domain: string;
  timestamp: number;
  version: number; // For future schema migrations
}

/**
 * Handles persistence for CommonTextDetector using chrome.storage.local
 * Similar to DomainLinkStorage but for common text data
 */
export class CommonTextStorage {
  private static readonly CURRENT_VERSION = 1;
  private static readonly MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
  
  private readonly domain: string;
  private readonly storageKey: string;
  private readonly mutex = new Mutex();

  constructor(domain: string) {
    this.domain = domain;
    this.storageKey = CommonTextStorage.createStorageKey(domain);
  }

  /**
   * Create a safe storage key for a domain by sanitizing it
   */
  private static createStorageKey(domain: string): string {
    const sanitizedDomain = domain
      .toLowerCase()
      .replace(/[^a-z0-9.-]/g, '_')
      .replace(/^[.-]|[.-]$/g, '_');
    
    return `${STORAGE_PREFIXES.COMMON_TEXT}${sanitizedDomain}`;
  }

  /**
   * Load persisted common text data for this domain
   */
  async load(): Promise<string[][] | null> {
    try {
      const result = await chrome.storage.local.get(this.storageKey);
      const stored = result[this.storageKey] as CommonTextData | undefined;
      
      if (!stored) {
        return null;
      }

      // Validate data integrity
      if (stored.domain !== this.domain) {
        console.warn(`[💾] Domain mismatch in stored data for ${this.domain}, ignoring`);
        return null;
      }

      if (stored.version !== CommonTextStorage.CURRENT_VERSION) {
        console.warn(`[💾] Version mismatch in stored data for ${this.domain}, ignoring`);
        return null;
      }

      // Check if data is too old
      if (Date.now() - stored.timestamp > CommonTextStorage.MAX_AGE_MS) {
        console.log(`[💾] Stored common text data for ${this.domain} is stale, ignoring`);
        await this.clear(); // Clean up stale data
        return null;
      }

      console.log(`[💾] Loaded ${stored.documents.length} persisted documents for ${this.domain}`);
      return stored.documents;

    } catch (err) {
      console.error(`[❌] Failed to load common text data for ${this.domain}:`, err);
      return null;
    }
  }

  /**
   * Save common text data for this domain
   */
  async save(documents: string[][]): Promise<void> {
    await this.mutex.runExclusive(async () => {
      try {
        const data: CommonTextData = {
          documents,
          domain: this.domain,
          timestamp: Date.now(),
          version: CommonTextStorage.CURRENT_VERSION
        };

        await chrome.storage.local.set({ [this.storageKey]: data });
        console.log(`[💾] Saved ${documents.length} documents for ${this.domain}`);

      } catch (err) {
        console.error(`[❌] Failed to save common text data for ${this.domain}:`, err);
      }
    });
  }

  /**
   * Clear stored data for this domain
   */
  async clear(): Promise<void> {
    try {
      await chrome.storage.local.remove(this.storageKey);
      console.log(`[💾] Cleared stored common text data for ${this.domain}`);
    } catch (err) {
      console.error(`[❌] Failed to clear common text data for ${this.domain}:`, err);
    }
  }

  /**
   * Get the domain this storage instance manages
   */
  get domainName(): string {
    return this.domain;
  }

  /**
   * Get storage statistics (for debugging)
   */
  async getStats(): Promise<{ exists: boolean; documentCount: number; age: number } | null> {
    try {
      const result = await chrome.storage.local.get(this.storageKey);
      const stored = result[this.storageKey] as CommonTextData | undefined;
      
      if (!stored) {
        return { exists: false, documentCount: 0, age: 0 };
      }

      return {
        exists: true,
        documentCount: stored.documents.length,
        age: Date.now() - stored.timestamp
      };
    } catch (err) {
      console.error(`[❌] Failed to get storage stats for ${this.domain}:`, err);
      return null;
    }
  }
}