import { DomainSettings } from '../shared/types';
import { DomainManager } from './domain-manager';
import { DomainRegistryStorage } from './domain-registry-storage';
import { DomainLinkStorage } from './domain-link-storage';
import { isSameDomainOrSubdomain } from '../utils/domain-utils/domain-matching';

export class DomainRegistry {
  
  private readonly managers = new Map<string, DomainManager>();
  private readonly defaultRateLimit: number;
  private readonly storage: DomainRegistryStorage;
  private initializationPromise: Promise<void> | null = null;

  constructor(defaultRateLimit = 2) {
    this.defaultRateLimit = defaultRateLimit;
    this.storage = new DomainRegistryStorage();
  }

  /**
   * Initialize the registry by loading enabled domains and creating managers
   */
  async initialize(): Promise<void> {
    if (this.initializationPromise) {
      return this.initializationPromise;
    }

    this.initializationPromise = this._initialize();
    return this.initializationPromise;
  }

  private async _initialize(): Promise<void> {
    const enabledDomains = await this.getEnabledDomains();

    // Only create managers for enabled domains
    for (const [domain, settings] of Object.entries(enabledDomains)) {
      if (settings.enabled !== false) {
        this.createManager(domain);
      }
    }

    console.log(`[✅] Domain registry initialized with ${this.managers.size} domains`);
  }


  /**
   * Get all enabled domains from storage
   */
  async getEnabledDomains(): Promise<Record<string, DomainSettings>> {
    return this.storage.getEnabledDomains();
  }

  /**
   * Enable a domain and create its manager
   */
  async enableDomain(domain: string): Promise<DomainManager> {
    // Update storage
    await this.storage.enableDomain(domain);

    // Create or get manager
    let manager = await this.getManager(domain);
    if (!manager) {
      manager = this.createManager(domain);
    }
    return manager;
  }

  /**
   * Disable a domain and cleanup its manager
   */
  async disableDomain(domain: string): Promise<void> {
    // Update storage
    await this.storage.disableDomain(domain);

    // Cleanup manager
    const manager = this.managers.get(domain);
    if (manager) {
      manager.cleanup();
      this.managers.delete(domain);
      console.log(`[🗑️] Removed manager for ${domain}`);
    }
  }

  /**
   * Check if a domain is enabled
   */
  async isDomainEnabled(domain: string): Promise<boolean> {
    return this.storage.isDomainEnabled(domain);
  }

  /**
   * Update the headline highlighting setting for a domain
   */
  async updateHighlightingSetting(domain: string, setting: 'yes' | 'no'): Promise<void> {
    await this.storage.updateHighlightingSetting(domain, setting);
  }

  /**
   * Update the language setting for a domain
   */
  async updateLanguageSetting(domain: string, language: string): Promise<void> {
    await this.storage.updateLanguageSetting(domain, language);
  }

  /**
   * Get the language setting for a domain
   */
  async getLanguageSetting(domain: string): Promise<string | null> {
    return this.storage.getLanguageSetting(domain);
  }

  /**
   * Update the headline settings for a domain
   */
  async updateHeadlineSettings(domain: string, headlineOptions: { length: 'short' | 'medium' | 'long'; customContext?: string }): Promise<void> {
    await this.storage.updateHeadlineSettings(domain, headlineOptions);
  }

  /**
   * Get domain settings for a specific domain
   */
  async getDomainSettings(domain: string): Promise<DomainSettings | undefined> {
    const enabledDomains = await this.getEnabledDomains();
    return enabledDomains[domain];
  }

  /**
   * Get manager for domain (only if enabled) - with lazy initialization
   * Supports subdomain matching: if domain.com is enabled, subdomain.domain.com will return domain.com's manager
   */
  async getManager(domain: string): Promise<DomainManager | undefined> {
    await this.initialize();

    // Check for parent/subdomain match
    for (const [enabledDomain, manager] of this.managers.entries()) {
      if (isSameDomainOrSubdomain(domain, enabledDomain)) {
        return manager;
      }
    }

    return undefined;
  }

  /**
   * Get all enabled domain names
   */
  getEnabledDomainNames(): string[] {
    return Array.from(this.managers.keys());
  }

  /**
   * Get all managers
   */
  getAllManagers(): DomainManager[] {
    return Array.from(this.managers.values());
  }

  /**
   * Create a new manager for the domain
   */
  private createManager(domain: string): DomainManager {
    const manager = new DomainManager(
      domain, 
      this.defaultRateLimit
    );
    this.managers.set(domain, manager);
    console.log(`[➕] Created manager for ${domain}`);
    return manager;
  }

  /**
   * Prune old linkRecords from all domains (both enabled and disabled)
   * @param maxAgeMs Maximum age in milliseconds for records to keep
   */
  async pruneAllDomains(maxAgeMs: number): Promise<void> {
    console.log(`[🧹] Starting periodic pruning of linkRecords (max age: ${maxAgeMs / (24 * 60 * 60 * 1000)} days)...`);

    // Get all domains that have ever been enabled (both current and disabled)
    const allDomainSettings = await this.getEnabledDomains();
    const allDomainNames = Object.keys(allDomainSettings);

    let totalDeleted = 0;
    let domainsProcessed = 0;

    for (const domain of allDomainNames) {
      try {
        // Create temporary storage instance to access linkRecords
        const storage = new DomainLinkStorage(domain);

        const deletedCount = await storage.pruneOldRecords(maxAgeMs);

        if (deletedCount > 0) {
          console.log(`[🧹] ${domain}: deleted ${deletedCount} old records`);
          totalDeleted += deletedCount;
        }

        domainsProcessed++;

        // Cleanup temporary storage instance
        storage.cleanup();
      } catch (error) {
        console.error(`[❌] Failed to prune ${domain}:`, error);
      }
    }

    console.log(`[✅] Pruning complete: deleted ${totalDeleted} records across ${domainsProcessed} domains`);
  }

  /**
   * Cleanup all managers and storage
   */
  cleanup(): void {
    for (const manager of this.managers.values()) {
      manager.cleanup();
    }
    this.managers.clear();

    // Cleanup storage listeners
    this.storage.cleanup();

    console.log(`[🧹] Cleaned up all domain managers and storage`);
  }
}