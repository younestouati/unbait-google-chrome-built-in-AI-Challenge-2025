/**
 * Note that this file uses the `htmlparser2` and `domhandler` libraries rather than linkeDOM as the rest of the codebase.
 * This is because linkeDOM seems to have issues with text nodes, in that it sometimes splits text nodes into multiple textnodes, when
 * they contain non english characters, such as ø and å. This breaks the logic of this detector, so we use htmlparser2 instead.
 * 
 * LinkeDOM is used in the rest of the codebase, since it is compatible with Readability.js, which is used to extract the main 
 * content of the page, and its API matches the DOM API, which makes it easier to work with.
 */

import { parseDocument } from 'htmlparser2';
import { Element, Text, Node } from 'domhandler';
import render from 'dom-serializer';
import { CommonTextStorage } from './common-text-storage';

export interface CommonTextStats {
  text: string;
  occurrences: number;
  percentage: number;
}

export class CommonTextDetector {
  private readonly minDocuments: number;
  private readonly maxDocuments: number;
  private readonly documents: Set<string>[] = []; // Each index contains text nodes from one document
  private readonly threshold: number;
  private readonly storage: CommonTextStorage;
  
  private saveScheduled = false;

  constructor(domain: string, options: {
    minDocuments?: number, // Minimum documents to consider common text
    maxDocuments?: number;
    threshold?: number; // Fraction of documents that must contain text (default 0.5)
  } = {}) {
    this.minDocuments = options.minDocuments ?? 5;
    this.maxDocuments = options.maxDocuments ?? 10;
    this.threshold = options.threshold ?? 0.5;
    this.storage = new CommonTextStorage(domain);
    
    // Load persisted data on initialization
    this.loadPersistedData();
  }

  /**
   * Load persisted data from storage
   */
  private async loadPersistedData(): Promise<void> {
    try {
      const storedDocuments = await this.storage.load();
      if (storedDocuments) {
        // Restore documents
        this.documents.length = 0;
        for (const docTexts of storedDocuments) {
          this.documents.push(new Set(docTexts));
        }
      }
    } catch (err) {
      console.error('[❌] Failed to load persisted common text data:', err);
    }
  }

  /**
   * Schedule a save operation (debounced to avoid excessive saves)
   */
  private scheduleSave(): void {
    if (this.saveScheduled) return;
    
    this.saveScheduled = true;
    setTimeout(async () => {
      try {
        const documentsAsArrays = this.documents.map(doc => Array.from(doc));
        await this.storage.save(documentsAsArrays);
      } catch (err) {
        console.error('[❌] Failed to save common text data:', err);
      } finally {
        this.saveScheduled = false;
      }
    }, 1000); // Save after 1 second of inactivity
  }

  /**
   * Get the number of documents currently tracked
   */
  getDocumentCount(): number {
    return this.documents.length;
  }



  /**
   * Add a new document and update common text tracking
   */
  addDocument(html: string, url?: string): void {
    try {
      const textNodes = this.extractTextNodes(html);
      
      // Filter text nodes - only remove truly empty/whitespace ones
      const validTexts = new Set(
        textNodes.filter(text => this.isValidTextNode(text))
      );

      // Add to our rolling window
      this.documents.push(validTexts);

      // Maintain rolling window of maxDocuments
      if (this.documents.length > this.maxDocuments) {
        this.documents.shift();
      }

      if (url) {
        console.log(`[📊] Added document ${url} - tracking ${validTexts.size} text nodes across ${this.documents.length} documents`);
      }

      // Schedule save after changes
      this.scheduleSave();

    } catch (err) {
      console.error('[❌] Failed to process document for common text detection:', err);
    }
  }

  /**
   * Get list of common text strings based on current document set
   */
  getCommonTexts(): CommonTextStats[] {
    // Need at least 2 documents to identify common text
    if (this.documents.length < 2) return [];

    const textCounts = new Map<string, number>();

    // Count occurrences across all documents
    for (const documentTexts of this.documents) {
      for (const text of documentTexts) {
        textCounts.set(text, (textCounts.get(text) ?? 0) + 1);
      }
    }

    // Adjust threshold based on actual document count
    // For small document counts, require at least 2 occurrences
    const effectiveThreshold = Math.max(2, Math.ceil(this.documents.length * this.threshold));
    const commonTexts: CommonTextStats[] = [];

    for (const [text, count] of textCounts.entries()) {
      if (count >= effectiveThreshold) {
        commonTexts.push({
          text,
          occurrences: count,
          percentage: Math.round((count / this.documents.length) * 100)
        });
      }
    }

    return commonTexts;
  }

  /**
   * Remove common text from HTML document
   */
  removeCommonText(html: string): string {
    // Only work if we have at least 2 documents
    if (this.documents.length < 2) {
      return html;
    }

    const commonTexts = this.getCommonTexts();
    if (commonTexts.length === 0) return html;

    const commonTextSet = new Set(commonTexts.map(ct => ct.text));
    
    try {
      const document = parseDocument(html);
      
      // Recursively collect text nodes that match common text
      const nodesToRemove = this.collectNodesToRemove(document, commonTextSet);

      console.log(`[🧹] Removing ${nodesToRemove.length} common text nodes from ${commonTexts.length} common texts`);

      // Remove the identified nodes
      for (const node of nodesToRemove) {
        this.removeNode(node);
      }

      return render(document);

    } catch (err) {
      console.error('[❌] Failed to remove common text:', err);
      return html; // Return original on error
    }
  }

  /**
   * Helper to remove a node from its parent
   */
  private removeNode(node: Node): void {
    if (node.parent && 'children' in node.parent) {
      const parent = node.parent as Element;
      const index = parent.children.findIndex(child => child === node);
      if (index !== -1) {
        parent.children.splice(index, 1);
      }
    }
  }

  /**
   * Recursively collect text nodes that should be removed
   */
  private collectNodesToRemove(node: Node, commonTextSet: Set<string>): Node[] {
    const nodesToRemove: Node[] = [];
    
    if (node.type === 'text') {
      const textNode = node as Text;
      const textContent = textNode.data || '';
      if (this.isValidTextNode(textContent) && commonTextSet.has(textContent.trim())) {
        nodesToRemove.push(node);
      }
    } else if ('children' in node) {
      // Traverse child nodes and collect their results
      const element = node as Element;
      for (const child of element.children) {
        nodesToRemove.push(...this.collectNodesToRemove(child, commonTextSet));
      }
    }
    
    return nodesToRemove;
  }

  /**
   * Extract all text nodes from HTML document
   */
  private extractTextNodes(html: string): string[] {
    const document = parseDocument(html);
    const textNodes: string[] = [];

    const walkNode = (node: Node) => {
      if (node.type === 'text') {
        const textNode = node as Text;
        const text = textNode.data?.trim() || '';
        if (text) {
          textNodes.push(text);
        }
      } else if ('children' in node) {
        // Recursively walk child nodes
        const element = node as Element;
        for (const child of element.children) {
          walkNode(child);
        }
      }
    };

    // Start from the root document
    walkNode(document);
    
    return textNodes;
  }

  /**
   * Check if text node is valid for tracking (not just whitespace)
   */
  private isValidTextNode(text: string): boolean {
    // Only filter out truly empty or pure whitespace nodes
    return text.trim().length > 0;
  }

  /**
   * Get statistics about the current state
   */
  getStats() {
    const commonTexts = this.getCommonTexts();
    const totalUniqueTexts = new Set(
      this.documents.flatMap(doc => Array.from(doc))
    ).size;

    return {
      documentsTracked: this.documents.length,
      totalUniqueTexts,
      commonTextsFound: commonTexts.length,
      threshold: this.threshold,
      topCommonTexts: commonTexts.slice(0, 5) // Top 5 for preview
    };
  }

  /**
   * Clear all stored documents and start fresh
   */
  async clear(): Promise<void> {
    this.documents.length = 0;
    await this.storage.clear();
  }

  /**
   * Cleanup method to persist data when shutting down
   */
  async cleanup(): Promise<void> {
    // Force immediate save
    if (this.documents.length > 0) {
      const documentsAsArrays = this.documents.map(doc => Array.from(doc));
      await this.storage.save(documentsAsArrays);
    }
    console.log('[🧹] CommonTextDetector cleanup completed');
  }
}