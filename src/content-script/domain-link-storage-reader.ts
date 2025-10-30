import { DomainLinkStorage, ChangeCallback } from "../background-script/domain-link-storage";
import { LinkRecord } from '../shared/types';

export class DomainLinkStorageReader {
  private readonly storage: DomainLinkStorage;

  constructor(domain: string) {
    this.storage = new DomainLinkStorage(domain);
  }

  /**
   * Subscribe to storage changes for this domain.
   */
  subscribe(callback: ChangeCallback): void {
    this.storage.subscribe(callback);
  }

  /**
   * Unsubscribe a previously-registered change callback.
   */
  unsubscribe(callback: ChangeCallback): void {
    this.storage.unsubscribe(callback);
  }

  /**
   * Read-only access to current data
   */
  async getAll(): Promise<Record<string, LinkRecord>> {
    return this.storage.getAll();
  }

  /**
   * Get a single record (read-only)
   */
  async get(href: string): Promise<LinkRecord | undefined> {
    return this.storage.get(href);
  }

  /**
   * Get the domain this storage instance manages
   */
  get domainName(): string {
    return this.storage.domainName;
  }

  /**
   * Clean up resources
   */
  cleanup(): void {
    this.storage.cleanup();
  }
}