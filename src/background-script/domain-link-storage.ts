import { Mutex } from 'async-mutex';
import { LinkRecord } from '../shared/types';
import { STORAGE_PREFIXES } from '../shared/storage-keys';

/**
 * Callback invoked when new links are added or changed for this domain.
 * @param newLinks Only the links that were added or modified (not all links)
 */
export type ChangeCallback = (newLinks: Record<string, LinkRecord>) => void;

/**
 * Encapsulates reading, writing, and change-notification for
 * chrome.storage.local under key "linkRecords__<domain>".
 * Each instance handles storage for a single domain.
 */
export class DomainLinkStorage {
  
  private readonly domain: string;
  private readonly storageKey: string;
  private readonly mutex = new Mutex();
  private callbacks: ChangeCallback[] = [];
  private storageListener?: (changes: any, area: string) => void;

  constructor(domain: string) {
    this.domain = domain;
    this.storageKey = DomainLinkStorage.createStorageKey(domain);
    
    // Listen for storage changes specific to this domain
    this.storageListener = (changes, area) => {
      if (area !== 'local') return;
      if (!changes[this.storageKey]) return;
      
      const change = changes[this.storageKey];
      const newVal = change.newValue as Record<string, LinkRecord> | undefined;
      const oldVal = change.oldValue as Record<string, LinkRecord> | undefined;

      if (newVal) {
        // Calculate diff using the oldValue from the change event
        const { newLinks } = this.diffRecords(oldVal || {}, newVal);
        
        // Only fire callbacks if there are actually new links
        if (Object.keys(newLinks).length > 0) {
          console.log(`[🔔] Detected ${Object.keys(newLinks).length} new/changed links for ${this.domain}`);
          this.callbacks.forEach(cb => cb(newLinks));
        }
      }
    };
    
    chrome.storage.onChanged.addListener(this.storageListener);
  }

  /**
   * Create a safe storage key for a domain by sanitizing it
   */
  private static createStorageKey(domain: string): string {
    // Sanitize domain for safe storage key usage
    // Replace problematic characters with safe alternatives
    const sanitizedDomain = domain
      .toLowerCase() // Normalize case
      .replace(/[^a-z0-9.-]/g, '_') // Replace non-alphanumeric chars (except . and -) with _
      .replace(/^[.-]|[.-]$/g, '_'); // Replace leading/trailing dots or dashes
    
    return `${STORAGE_PREFIXES.LINK_RECORDS}${sanitizedDomain}`;
  }

  /**
   * Compare old and new records to find new/changed links only
   */
  private diffRecords(
    oldRecords: Record<string, LinkRecord>, 
    newRecords: Record<string, LinkRecord>
  ): { newLinks: Record<string, LinkRecord> } {
    const newLinks: Record<string, LinkRecord> = {};

    // Find new/changed links
    for (const [href, newRecord] of Object.entries(newRecords)) {
      const oldRecord = oldRecords[href];
      if (!oldRecord || JSON.stringify(oldRecord) !== JSON.stringify(newRecord)) {
        newLinks[href] = newRecord;
      }
    }

    return { newLinks };
  }

  /**
   * Retrieve the full set of LinkRecords for this domain.
   * Returns an empty object if none exist.
   */
  async getAll(): Promise<Record<string, LinkRecord>> {
    try {
      const result = await chrome.storage.local.get(this.storageKey);
      return (result[this.storageKey] as Record<string, LinkRecord>) || {};
    } catch (error) {
      console.error(`[❌] Failed to retrieve records for ${this.domain}:`, error);
      return {};
    }
  }

  /**
   * Overwrite the entire LinkRecord map for this domain.
   */
  async setAll(allRecords: Record<string, LinkRecord>): Promise<void> {
    try {
      await chrome.storage.local.set({ [this.storageKey]: allRecords });
    } catch (error) {
      console.error(`[❌] Failed to set all records for ${this.domain}:`, error);
      throw error; // Re-throw so caller knows it failed
    }
  }

  /**
   * Atomically read, transform, and write back the entire map for this domain.
   *
   * @param updater   A sync or async function that receives the current map
   *                  and returns a new one.
   */
  async modifyAll(
    updater: (current: Record<string, LinkRecord>) => Promise<Record<string, LinkRecord>> | Record<string, LinkRecord>
  ): Promise<void> {
    await this.mutex.runExclusive(async () => {
      try {
        // 1) read
        const stored = await chrome.storage.local.get(this.storageKey);
        const current = (stored[this.storageKey] as Record<string, LinkRecord>) || {};

        // 2) let caller transform it
        const next = await updater(current);

        // 3) write it back
        await chrome.storage.local.set({ [this.storageKey]: next });
      } catch (error) {
        console.error(`[❌] Failed to modify all records for ${this.domain}:`, error);
        throw error; // Re-throw so caller knows it failed
      }
    });
  }

  /**
   * Retrieve a single LinkRecord by href, or undefined if not found.
   */
  async get(href: string): Promise<LinkRecord | undefined> {
    try {
      const all = await this.getAll();
      return all[href];
    } catch (error) {
      console.error(`[❌] Failed to get record for ${href} in ${this.domain}:`, error);
      return undefined;
    }
  }

  /**
   * Insert or merge a LinkRecord for the given href.
   * Uses mutex to prevent race conditions.
   */
  async insert(href: string, record: LinkRecord): Promise<void> {
    await this.mutex.runExclusive(async () => {
      try {
        const result = await chrome.storage.local.get(this.storageKey);
        const all = (result[this.storageKey] as Record<string, LinkRecord>) || {};
        all[record.href] = { ...(all[record.href] || {}), ...record };
        await chrome.storage.local.set({ [this.storageKey]: all });
      } catch (error) {
        console.error(`[❌] Failed to insert record for ${href} in ${this.domain}:`, error);
        throw error; // Re-throw so caller knows it failed
      }
    });
  }

  /**
   * Update (merge) a single LinkRecord under its href.
   * Uses mutex to prevent race conditions.
   */
  async update(href: string, record: Partial<LinkRecord>): Promise<void> {
    await this.mutex.runExclusive(async () => {
      try {
        const result = await chrome.storage.local.get(this.storageKey);
        const all = (result[this.storageKey] as Record<string, LinkRecord>) || {};
      
        if (!all[href]) {
          console.warn(`[⚠️] No record found for ${href} in ${this.domain}`);
          return;
        }
      
        all[href] = { ...all[href], ...record };
        await chrome.storage.local.set({ [this.storageKey]: all });
      } catch (error) {
        console.error(`[❌] Failed to update record for ${href} in ${this.domain}:`, error);
        throw error; // Re-throw so caller knows it failed
      }
    });
  }

  /**
   * Delete a LinkRecord by href.
   */
  async delete(href: string): Promise<void> {
    await this.mutex.runExclusive(async () => {
      try {
        const result = await chrome.storage.local.get(this.storageKey);
        const all = (result[this.storageKey] as Record<string, LinkRecord>) || {};
        
        if (all[href]) {
          delete all[href];
          await chrome.storage.local.set({ [this.storageKey]: all });
        }
      } catch (error) {
        console.error(`[❌] Failed to delete record for ${href} in ${this.domain}:`, error);
        throw error; // Re-throw so caller knows it failed
      }
    });
  }

  /**
   * Subscribe to storage changes for this domain.
   * Callback fires with ONLY new/changed links, not all links.
   */
  subscribe(callback: ChangeCallback): void {
    this.callbacks.push(callback);
  }

  /**
   * Unsubscribe a previously-registered change callback.
   */
  unsubscribe(callback: ChangeCallback): void {
    this.callbacks = this.callbacks.filter(cb => cb !== callback);
  }

  /**
   * Get the domain this storage instance manages
   */
  get domainName(): string {
    return this.domain;
  }

  /**
   * Prune old records based on lastSeen timestamp
   * @param maxAgeMs Maximum age in milliseconds (records older than this will be deleted)
   * @returns Number of records deleted
   */
  async pruneOldRecords(maxAgeMs: number): Promise<number> {
    return await this.mutex.runExclusive(async () => {
      try {
        const result = await chrome.storage.local.get(this.storageKey);
        const all = (result[this.storageKey] as Record<string, LinkRecord>) || {};

        const now = Date.now();
        const initialCount = Object.keys(all).length;

        // Filter out records older than maxAgeMs
        const filtered = Object.fromEntries(
          Object.entries(all).filter(([, record]) =>
            (now - record.lastSeen) <= maxAgeMs
          )
        );

        const deletedCount = initialCount - Object.keys(filtered).length;

        if (deletedCount > 0) {
          await chrome.storage.local.set({ [this.storageKey]: filtered });
          console.log(`[🧹] Pruned ${deletedCount} old records from ${this.domain}`);
        }

        return deletedCount;
      } catch (error) {
        console.error(`[❌] Failed to prune records for ${this.domain}:`, error);
        return 0;
      }
    });
  }

  /**
   * Clean up resources (remove storage listener)
   */
  cleanup(): void {
    if (this.storageListener) {
      chrome.storage.onChanged.removeListener(this.storageListener);
      this.storageListener = undefined;
    }
    this.callbacks = [];
    console.log(`[🧹] Cleaned up storage for ${this.domain}`);
  }
}