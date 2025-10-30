import { DomainSettings } from '../../shared/types';
import { STORAGE_KEYS } from '../../shared/storage-keys';

/**
 * Service responsible for managing domain-specific settings
 * 
 * This service handles:
 * - Loading and caching domain settings
 * - Listening for settings changes
 * - Providing settings policies for other services
 */
export class DomainSettingsService {
  private readonly domain: string;
  private headlineHighlightsSetting: 'undetermined' | 'yes' | 'no' | null = null; // Cached setting
  private languageSetting: string | null = null; // Cached language setting

  // Arrow function as class field - automatically bound
  private readonly handleStorageChange = (changes: Record<string, chrome.storage.StorageChange>, areaName: string): void => {
    if (areaName === 'local' && changes[STORAGE_KEYS.ENABLED_DOMAINS]) {
      console.log(`[⚙️] Storage change detected for enabled domains, reloading settings for ${this.domain}`);
      this.loadDomainSettings();
    }
  };

  constructor(domain: string) {
    this.domain = domain;

    // Load initial settings
    this.loadDomainSettings();

    // Listen for storage changes to update settings
    chrome.storage.onChanged.addListener(this.handleStorageChange);
  }

  /**
   * Check if this domain should use headline highlighting (cached)
   */
  shouldUseHeadlineHighlights(): boolean {
    // If not loaded yet, default to no highlighting
    if (this.headlineHighlightsSetting === null) {
      return false;
    }
    
    return this.headlineHighlightsSetting !== 'no';
  }

  /**
   * Get the language setting for this domain (cached)
   */
  getLanguageForDomain(): string | null {
    return this.languageSetting;
  }

  /**
   * Get all settings for this domain
   */
  async getSettings(): Promise<DomainSettings> {
    const result = await chrome.storage.local.get(STORAGE_KEYS.ENABLED_DOMAINS);
    const enabledDomains = result[STORAGE_KEYS.ENABLED_DOMAINS] as Record<string, DomainSettings> || {};

    // Return stored settings or default
    return enabledDomains[this.domain] || {
      enabledAt: Date.now(),
      usesHeadlineHighlights: 'no'
    };
  }

  /**
   * Update the language setting for this domain
   */
  async updateLanguageForDomain(language: string): Promise<void> {
    try {
      const result = await chrome.storage.local.get(STORAGE_KEYS.ENABLED_DOMAINS);
      const enabledDomains = result[STORAGE_KEYS.ENABLED_DOMAINS] as Record<string, DomainSettings> || {};
      
      if (enabledDomains[this.domain]) {
        enabledDomains[this.domain].language = language;
        await chrome.storage.local.set({ [STORAGE_KEYS.ENABLED_DOMAINS]: enabledDomains });
        
        // Update cached value
        this.languageSetting = language;
        console.log(`[🌐] Updated language setting for ${this.domain}: ${language}`);
      } else {
        console.warn(`[⚠️] Cannot update language setting for disabled domain: ${this.domain}`);
      }
    } catch (err) {
      console.error(`[❌] Failed to update language setting for ${this.domain}:`, err);
    }
  }

  /**
   * Load and cache all domain settings
   */
  private async loadDomainSettings(): Promise<void> {
    try {
      const result = await chrome.storage.local.get(STORAGE_KEYS.ENABLED_DOMAINS);
      const enabledDomains = result[STORAGE_KEYS.ENABLED_DOMAINS] as Record<string, DomainSettings> || {};
      const domainSettings = enabledDomains[this.domain];
      
      if (domainSettings) {
        this.headlineHighlightsSetting = domainSettings.usesHeadlineHighlights;
        this.languageSetting = domainSettings.language || null;
        console.log(`[⚙️] Loaded settings for ${this.domain}: highlighting=${this.headlineHighlightsSetting}, language=${this.languageSetting}`);
      } else {
        this.headlineHighlightsSetting = 'no'; // Domain not enabled
        this.languageSetting = null;
        console.log(`[⚙️] Domain ${this.domain} not enabled, using default settings`);
      }
    } catch (err) {
      console.error(`[❌] Failed to load settings for ${this.domain}:`, err);
      this.headlineHighlightsSetting = 'no'; // Default to no highlighting on error
      this.languageSetting = null;
    }
  }


  /**
   * Cleanup resources when service is no longer needed
   */
  cleanup(): void {
    // Remove storage change listener
    chrome.storage.onChanged.removeListener(this.handleStorageChange);
    console.log(`[🧹] Cleaned up domain settings service for ${this.domain}`);
  }
}