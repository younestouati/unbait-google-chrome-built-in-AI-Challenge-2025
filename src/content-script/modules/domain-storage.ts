import { LinkRecord } from '../../shared/types';
import { DomainLinkStorageReader } from '../domain-link-storage-reader';
import { DomainRegistryReader } from '../domain-registry-reader';

/**
 * Domain storage operations and subscriptions
 */
export class DomainStorage {
  private domainLinkStorageReader!: DomainLinkStorageReader;
  private domainRegistryReader: DomainRegistryReader;
  private onStorageChangeCallback?: (links: Record<string, LinkRecord>) => void;
  private enabledDomain!: string;
  private storageKey!: string;
  private initialized = false;

  constructor() {
    this.domainRegistryReader = new DomainRegistryReader();
  }

  /**
   * Initialize storage by finding the matching enabled parent domain
   * Must be called before using other methods
   */
  async initialize(): Promise<void> {
    if (this.initialized) return;

    const currentHostname = window.location.hostname;
    const matchingDomain = await this.domainRegistryReader.getMatchingEnabledDomain(currentHostname);

    if (!matchingDomain) {
      throw new Error(`No enabled domain found for ${currentHostname}`);
    }

    this.enabledDomain = matchingDomain;
    this.storageKey = `linkRecords__${this.enabledDomain}`;
    this.domainLinkStorageReader = new DomainLinkStorageReader(this.enabledDomain);
    this.initialized = true;

    console.log(`[🔧] DomainStorage initialized: ${currentHostname} → ${this.enabledDomain} (storage: ${this.storageKey})`);
  }

  /**
   * Ensure this instance has been initialized
   * @throws Error if initialize() has not been called
   */
  private ensureInitialized(): void {
    if (!this.initialized) {
      throw new Error('DomainStorage not initialized. Call initialize() first.');
    }
  }

  /**
   * Check if current domain is enabled for processing
   */
  async isCurrentDomainEnabled(): Promise<boolean> {
    return await this.domainRegistryReader.isCurrentDomainEnabled();
  }

  /**
   * Get the headline highlights setting for the current domain
   */
  async getCurrentDomainHighlightsSetting(): Promise<'undetermined' | 'yes' | 'no' | null> {
    const settings = await this.domainRegistryReader.getCurrentDomainSettings();
    return settings?.usesHeadlineHighlights || null;
  }

  /**
   * Get the language setting for the current domain
   */
  async getCurrentDomainLanguage(): Promise<string | null> {
    const settings = await this.domainRegistryReader.getCurrentDomainSettings();
    return settings?.language || null;
  }

  /**
   * Subscribe to storage changes for this domain's links
   */
  subscribeToStorageChanges(callback: (links: Record<string, LinkRecord>) => void): void {
    this.ensureInitialized();
    this.onStorageChangeCallback = callback;
    this.domainLinkStorageReader.subscribe(callback);
  }

  /**
   * Get all stored links for current domain
   */
  async getAllStoredLinks(): Promise<Record<string, LinkRecord>> {
    this.ensureInitialized();
    return await this.domainLinkStorageReader.getAll();
  }

  /**
   * Get links from storage directly (for debugging/highlights)
   */
  async getLinksFromStorage(): Promise<Record<string, LinkRecord> | undefined> {
    this.ensureInitialized();
    const result = await chrome.storage.local.get(this.storageKey);
    return result[this.storageKey] as Record<string, LinkRecord> | undefined;
  }

  /**
   * Cleanup storage resources
   */
  cleanup(): void {
    if (this.onStorageChangeCallback) {
      this.onStorageChangeCallback = undefined;
    }
  }
}