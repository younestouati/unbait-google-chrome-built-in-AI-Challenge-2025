import { DomainSettings } from '../shared/types';
import { DomainRegistryStorage } from '../background-script/domain-registry-storage';
import { isSameDomainOrSubdomain } from '../utils/domain-utils/domain-matching';

/**
 * Read-only wrapper for DomainRegistryStorage to be used in content scripts.
 * Provides access to domain status and information without write capabilities.
 */
export class DomainRegistryReader {
  private readonly storage: DomainRegistryStorage;

  constructor() {
    this.storage = new DomainRegistryStorage();
  }

  /**
   * Initialize the registry by loading enabled domains
   * Note: This won't create managers in read-only mode, just loads the data
   */
  async initialize(): Promise<void> {
    // For read-only access, we just need to load the enabled domains data
    // We don't create managers since content scripts shouldn't manage domains
    const enabledDomains = await this.getEnabledDomains();
    console.log(`[📖] Initialized domain registry reader with ${Object.keys(enabledDomains).length} enabled domains`);
  }

  /**
   * Get all enabled domains from storage (read-only)
   */
  async getEnabledDomains(): Promise<Record<string, DomainSettings>> {
    return this.storage.getEnabledDomains();
  }

  /**
   * Check if a domain is enabled (read-only)
   */
  async isDomainEnabled(domain: string): Promise<boolean> {
    return this.storage.isDomainEnabled(domain);
  }

  /**
   * Get all enabled domain names (read-only)
   */
  async getEnabledDomainNames(): Promise<string[]> {
    const enabledDomains = await this.getEnabledDomains();
    return Object.keys(enabledDomains);
  }

  /**
   * Check if the current domain (from window.location) is enabled
   */
  async isCurrentDomainEnabled(): Promise<boolean> {
    if (typeof window === 'undefined') {
      console.warn('[⚠️] Window not available, cannot determine current domain');
      return false;
    }
    return this.isDomainEnabled(window.location.hostname);
  }

  /**
   * Get settings for a specific domain (with subdomain support)
   * If exact match not found, looks for parent domain that matches
   */
  async getDomainSettings(domain: string): Promise<DomainSettings | undefined> {
    const enabledDomains = await this.getEnabledDomains();

    for (const [enabledDomain, settings] of Object.entries(enabledDomains)) {
      if (isSameDomainOrSubdomain(domain, enabledDomain)) {
        return settings;
      }
    }

    return undefined;
  }

  /**
   * Get settings for the current domain
   */
  async getCurrentDomainSettings(): Promise<DomainSettings | undefined> {
    if (typeof window === 'undefined') {
      console.warn('[⚠️] Window not available, cannot determine current domain');
      return undefined;
    }
    return this.getDomainSettings(window.location.hostname);
  }


  /**
   * Get the enabled parent domain that matches the given hostname (accounting for subdomains)
   * Returns the enabled domain if found, undefined otherwise
   *
   * @example
   * // If domain.com is enabled:
   * getMatchingEnabledDomain('subdomain.domain.com') // returns 'domain.com'
   * getMatchingEnabledDomain('domain.com') // returns 'domain.com'
   * getMatchingEnabledDomain('anotherdomain.com') // returns undefined
   */
  async getMatchingEnabledDomain(hostname: string): Promise<string | undefined> {
    const enabledDomains = await this.getEnabledDomains();
    const enabledDomainNames = Object.keys(enabledDomains);

    // Check for parent/subdomain match
    for (const enabledDomain of enabledDomainNames) {
      if (isSameDomainOrSubdomain(hostname, enabledDomain)) {
        return enabledDomain;
      }
    }

    return undefined;
  }

  /**
   * Get count of enabled domains
   */
  async getEnabledDomainCount(): Promise<number> {
    const enabledDomains = await this.getEnabledDomains();
    return Object.keys(enabledDomains).length;
  }

  /**
   * Check if any domains are enabled
   */
  async hasEnabledDomains(): Promise<boolean> {
    const count = await this.getEnabledDomainCount();
    return count > 0;
  }

  /**
   * Get domains enabled within a specific time range
   */
  async getDomainsEnabledSince(timestamp: number): Promise<string[]> {
    const enabledDomains = await this.getEnabledDomains();
    return Object.entries(enabledDomains)
      .filter(([_, settings]) => settings.enabledAt >= timestamp)
      .map(([domain, _]) => domain);
  }

  /**
   * Get domains enabled in the last N days
   */
  async getRecentlyEnabledDomains(days: number): Promise<string[]> {
    const cutoffTime = Date.now() - (days * 24 * 60 * 60 * 1000);
    return this.getDomainsEnabledSince(cutoffTime);
  }

  /**
   * Subscribe to storage changes
   */
  subscribe(listener: () => void): void {
    this.storage.subscribe(listener);
  }

  /**
   * Unsubscribe from storage changes
   */
  unsubscribe(listener: () => void): void {
    this.storage.unsubscribe(listener);
  }

  /**
   * Cleanup storage listener
   */
  cleanup(): void {
    this.storage.cleanup();
  }
}