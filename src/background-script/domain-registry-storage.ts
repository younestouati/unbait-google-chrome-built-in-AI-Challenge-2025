import { DomainSettings } from '../shared/types';
import { STORAGE_KEYS } from '../shared/storage-keys';
import { isSameDomainOrSubdomain } from '../utils/domain-utils/domain-matching';

export class DomainRegistryStorage {
  private listeners: Set<() => void> = new Set();
  private storageListener: (changes: Record<string, chrome.storage.StorageChange>, areaName: string) => void;

  constructor() {
    // Set up Chrome storage listener
    this.storageListener = (changes, areaName) => {
      if (areaName === 'local' && changes[STORAGE_KEYS.ENABLED_DOMAINS]) {
        this.notifyListeners();
      }
    };
    chrome.storage.onChanged.addListener(this.storageListener);
  }

  /**
   * Get all enabled domains from storage
   */
  async getEnabledDomains(): Promise<Record<string, DomainSettings>> {
    const result = await chrome.storage.local.get(STORAGE_KEYS.ENABLED_DOMAINS);
    return (result[STORAGE_KEYS.ENABLED_DOMAINS] as Record<string, DomainSettings>) || {};
  }

  /**
   * Enable a domain in storage
   */
  async enableDomain(domain: string): Promise<DomainSettings> {
    const map = await this.getEnabledDomains();
    if (!map[domain]) {
      map[domain] = {
        enabled: true,
        enabledAt: Date.now(),
        usesHeadlineHighlights: 'undetermined'
      };
      await chrome.storage.local.set({ [STORAGE_KEYS.ENABLED_DOMAINS]: map });
      console.log(`[🔔] Domain enabled in storage: ${domain} (at ${new Date(map[domain].enabledAt).toLocaleString()})`);
    } else {
      // Re-enabling existing domain (preserves all settings)
      map[domain].enabled = true;
      await chrome.storage.local.set({ [STORAGE_KEYS.ENABLED_DOMAINS]: map });
      console.log(`[🔔] Domain re-enabled in storage: ${domain}`);
    }
    return map[domain];
  }

  /**
   * Disable a domain in storage (preserves settings for quick re-enable)
   */
  async disableDomain(domain: string): Promise<void> {
    const map = await this.getEnabledDomains();
    if (map[domain]) {
      map[domain].enabled = false;
      await chrome.storage.local.set({ [STORAGE_KEYS.ENABLED_DOMAINS]: map });
      console.log(`[🔕] Domain disabled in storage: ${domain} (settings preserved)`);
    }
  }

  /**
   * Check if a domain is enabled in storage
   */
  async isDomainEnabled(domain: string): Promise<boolean> {
    const enabledMap = await this.getEnabledDomains();

    // Direct match or subdomain match, and check enabled flag
    const matchingDomain = Object.keys(enabledMap).find(d =>
      isSameDomainOrSubdomain(domain, d)
    );

    // Check enabled flag (undefined treated as true for backwards compatibility)
    return matchingDomain ? enabledMap[matchingDomain].enabled !== false : false;
  }

  /**
   * Update domain settings in storage
   */
  async updateDomainSettings(domain: string, updates: Partial<DomainSettings>): Promise<void> {
    const map = await this.getEnabledDomains();
    if (map[domain]) {
      map[domain] = { ...map[domain], ...updates };
      await chrome.storage.local.set({ [STORAGE_KEYS.ENABLED_DOMAINS]: map });
      console.log(`[⚙️] Updated settings for ${domain}:`, updates);
    } else {
      console.warn(`[⚠️] Cannot update settings for disabled domain: ${domain}`);
    }
  }

  /**
   * Get settings for a specific domain
   */
  async getDomainSettings(domain: string): Promise<DomainSettings | null> {
    const map = await this.getEnabledDomains();
    return map[domain] || null;
  }

  /**
   * Update the headline highlighting setting for a domain
   */
  async updateHighlightingSetting(domain: string, setting: 'yes' | 'no'): Promise<void> {
    await this.updateDomainSettings(domain, { usesHeadlineHighlights: setting });
  }

  /**
   * Update the language setting for a domain
   */
  async updateLanguageSetting(domain: string, language: string): Promise<void> {
    await this.updateDomainSettings(domain, { language });
  }

  /**
   * Get the language setting for a domain
   */
  async getLanguageSetting(domain: string): Promise<string | null> {
    const settings = await this.getDomainSettings(domain);
    return settings?.language || null;
  }

  /**
   * Update the headline settings for a domain
   */
  async updateHeadlineSettings(domain: string, headlineOptions: { length: 'short' | 'medium' | 'long'; customContext?: string }): Promise<void> {
    await this.updateDomainSettings(domain, { headlineOptions });
  }

  /**
   * Subscribe to storage changes
   */
  subscribe(listener: () => void): void {
    this.listeners.add(listener);
  }

  /**
   * Unsubscribe from storage changes
   */
  unsubscribe(listener: () => void): void {
    this.listeners.delete(listener);
  }

  /**
   * Notify all listeners of storage changes
   */
  private notifyListeners(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }

  /**
   * Cleanup storage listener
   */
  cleanup(): void {
    chrome.storage.onChanged.removeListener(this.storageListener);
    this.listeners.clear();
  }
}