import { Mutex } from 'async-mutex';
import { LinkRecord } from '../shared/types';
import { STORAGE_PREFIXES } from '../shared/storage-keys';

/**
 * Callback invoked when any domain's link cache changes.
 * @param domain The domain whose records updated
 * @param allRecords The full map of href→LinkRecord
 */
type ChangeCallback = (domain: string, allRecords: Record<string, LinkRecord>) => void;

/**
 * Encapsulates reading, writing, and change-notification for
 * chrome.storage.local under keys "linkRecords__<domain>".
 */
export class LinkStorage {
  private callbacks: ChangeCallback[] = [];
  private domainMutexes: Record<string, Mutex> = {};

  constructor() {
    // Listen for any storage changes and dispatch to subscribers
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'local') return;
      for (const key of Object.keys(changes)) {
        if (!key.startsWith(STORAGE_PREFIXES.LINK_RECORDS)) continue;
        const domain = key.substring(STORAGE_PREFIXES.LINK_RECORDS.length);
        const newVal = changes[key].newValue as Record<string, LinkRecord> | undefined;
        if (newVal) {
          this.callbacks.forEach(cb => cb(domain, newVal));
        }
      }
    });
  }

  /**
   * Compute the chrome.storage key for a given domain.
   */
  private static keyFor(domain: string): string {
    return `${STORAGE_PREFIXES.LINK_RECORDS}${domain}`;
  }

  /**
   * Retrieve the full set of LinkRecords for a domain.
   * Returns an empty object if none exist.
   */
  async getAll(domain: string): Promise<Record<string, LinkRecord>> {
    const key = LinkStorage.keyFor(domain);
    const result = await chrome.storage.local.get(key);
    return (result[key] as Record<string, LinkRecord>) || {};
  }

  /**
   * Overwrite the entire LinkRecord map for a domain.
   */
  async setAll(domain: string, allRecords: Record<string, LinkRecord>): Promise<void> {
    const key = LinkStorage.keyFor(domain);
    await chrome.storage.local.set({ [key]: allRecords });
  }

   /**
   * Atomically read, transform, and write back the entire map for a domain.
   *
   * @param domain    The domain key.
   * @param updater   A sync or async function that receives the current map
   *                  and returns a new one.
   */
   async modifyAll(
    domain: string,
    updater: (current: Record<string, LinkRecord>) => Promise<Record<string, LinkRecord>> | Record<string, LinkRecord>
  ): Promise<void> {
    const key = LinkStorage.keyFor(domain);
    const mutex = this.domainMutexes[domain] ||= new Mutex();

    await mutex.runExclusive(async () => {
      // 1) read
      const stored = await chrome.storage.local.get(key);
      const current = (stored[key] as Record<string, LinkRecord>) || {};

      // 2) let caller transform it
      const next = await updater(current);

      // 3) write it back
      await chrome.storage.local.set({ [key]: next });
    });
  }

  /**
   * Retrieve a single LinkRecord by href, or undefined if not found.
   */
  async get(domain: string, href: string): Promise<LinkRecord | undefined> {
    const all = await this.getAll(domain);
    return all[href];
  }

  async insert(domain: string, _href: string, record: LinkRecord): Promise<void> {
    const key = LinkStorage.keyFor(domain);
    // initialize mutex for this domain if needed
    const mutex = this.domainMutexes[domain] ||= new Mutex();

    await mutex.runExclusive(async () => {
      const result = await chrome.storage.local.get(key);
      const all = (result[key] as Record<string, LinkRecord>) || {};
      all[record.href] = { ...(all[record.href] || {}), ...record };
      await chrome.storage.local.set({ [key]: all });
    });
  }


  /**
   * Update (merge) a single LinkRecord under its href.
   * Uses a per-domain mutex to prevent race conditions.
   */
  async update(domain: string, href: string, record: Partial<LinkRecord>): Promise<void> {
    const key = LinkStorage.keyFor(domain);
    // initialize mutex for this domain if needed
    const mutex = this.domainMutexes[domain] ||= new Mutex();

    await mutex.runExclusive(async () => {
        const result = await chrome.storage.local.get(key);
        const all = (result[key] as Record<string, LinkRecord>) || {};
      
        if (!all[href]) {
            console.warn(`[⚠️] No record found for ${href} in ${domain}`);
            return;
        }
      
        all[href] = { ...all[href], ...record };
        await chrome.storage.local.set({ [key]: all });
    });
  }

  /**
   * Subscribe to storage changes for *all* domains.
   * Callback fires with (domain, allRecords) on each change.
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
}