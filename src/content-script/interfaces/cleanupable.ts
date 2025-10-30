/**
 * Interface for components that modify the DOM and need cleanup capabilities.
 * Provides explicit contracts for cleanup and restoration operations.
 */
export interface Cleanupable {
  /**
   * Clean up all DOM modifications made by this component.
   * This includes removing elements, attributes, and styles added by the component.
   */
  cleanup(): void;

  /**
   * Restore elements to their original state before cleanup.
   * This is primarily used for single-node strategies that modify existing elements in-place.
   * Should be called BEFORE cleanup() to ensure access to necessary state/contracts.
   */
  restore?(): void;
}