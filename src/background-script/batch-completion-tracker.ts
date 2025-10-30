/**
 * Tracks completion of async batch operations
 * Each domain should have its own tracker instance
 */
export class BatchCompletionTracker {
  private pendingBatches: Map<string, Set<string>> = new Map();
  private batchId = 0;
  private processingInProgress = false;
  private onBatchCompleteCallback?: () => Promise<void>;
  private readonly domain: string;

  constructor(domain: string) {
    this.domain = domain;
  }

  /**
   * Set the callback function to call when a batch is complete
   */
  setOnBatchCompleteCallback(callback: () => Promise<void>): void {
    this.onBatchCompleteCallback = callback;
  }

  /**
   * Check if tracker has been properly initialized with a callback
   */
  private ensureCallbackSet(): boolean {
    if (!this.onBatchCompleteCallback) {
      console.warn(`[📊] Batch tracker callback not set for ${this.domain}, cannot trigger batch completion`);
      return false;
    }
    return true;
  }

  /**
   * Start tracking a new batch of items
   */
  startBatch(items: string[]): void {
    if (items.length === 0) {
      return;
    }

    const id = `batch_${++this.batchId}`;
    this.pendingBatches.set(id, new Set(items));
  }

  /**
   * Mark an item as complete (success or failure)
   */
  completeItem(item: string): void {
    let foundInBatch = false;
    
    // Remove from all batches containing this item
    for (const [batchId, pending] of this.pendingBatches) {
      if (pending.has(item)) {
        pending.delete(item);
        foundInBatch = true;
        
        // Check if this batch is now complete
        if (pending.size === 0) {
          this.pendingBatches.delete(batchId);
          this.triggerBatchCompleteCallback();
        }
      }
    }

    if (!foundInBatch) {
      console.log(`[📊] Item ${item} not found in any tracked batch for ${this.domain}`);
    }
  }

  /**
   * Trigger batch completion callback (with race condition protection)
   */
  private async triggerBatchCompleteCallback(): Promise<void> {
    if (this.processingInProgress) {
      return;
    }

    if (!this.ensureCallbackSet()) {
      return;
    }

    this.processingInProgress = true;
    
    try {
      console.log(`[📊] Starting batch completion processing for ${this.domain}...`);
      await this.onBatchCompleteCallback?.();
      console.log(`[📊] Batch completion processing complete for ${this.domain}`);
    } catch (err) {
      console.error(`[❌] Error during batch completion processing for ${this.domain}:`, err);
    } finally {
      this.processingInProgress = false;
    }
  }

  /**
   * Get current tracking status (for debugging)
   */
  getStatus(): { activeBatches: number; totalPendingItems: number } {
    const totalPendingItems = Array.from(this.pendingBatches.values())
      .reduce((sum, batch) => sum + batch.size, 0);
    
    return {
      activeBatches: this.pendingBatches.size,
      totalPendingItems
    };
  }

  /**
   * Cleanup resources
   */
  cleanup(): void {
    this.pendingBatches.clear();
    this.processingInProgress = false;
    this.onBatchCompleteCallback = undefined;
  }
}