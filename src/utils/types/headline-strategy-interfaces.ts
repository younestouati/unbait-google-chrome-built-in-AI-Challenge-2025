import { DataAttributeNames } from "./data-attribute-names";
import { HeadlineStyles } from "./headline-styles";

/**
 * Result returned by headline generation strategies
 */
export interface HeadlineResult {
  // For injection-based strategies (multi-node strategies)
  aiNode?: HTMLElement;
  injectionSiblingNode?: HTMLElement;
  
  // For in-place text replacement strategies (single-node strategy)
  element?: HTMLElement;
  states?: {
    original: { 
      text: string; 
      styles?: Record<string, string>;
    };
    ai: { 
      text: string; 
      styles?: Record<string, string>;
    };
  };
}

/**
 * Base toggle contract interface with common methods and properties
 */
interface BaseToggleContract {
  cssAnchorNames: {
    showingAI: string;      // Anchor name when showing AI content
    showingOriginal: string; // Anchor name when showing original content
  };
  buttonSize: 'small' | 'large'; // Size of toggle button based on container dimensions
  showAI: () => void;
  showOriginal: () => void;
  isShowingAI: () => boolean;

  // Cache of original DOM measurements (taken on pristine DOM before AI injection)
  // These are used to avoid re-measuring after the DOM has been modified by Unbait
  cachedOriginalMeasurements?: {
    biggestTextNode?: { node: Text; fontSize: number }; // Result of findBiggestTextNode()
    headlineTextNodes?: Text[]; // Result of getHeadlineTextNodes()
  };
}

/**
 * Toggle contract for multi-node strategies that use DOM injection
 * These strategies create separate AI nodes and toggle visibility
 */
export interface NodeVisibilityContract extends BaseToggleContract {
  type: 'node-visibility';
}

/**
 * Toggle contract for single-node strategy that uses in-place text replacement
 * This strategy modifies existing DOM elements and may also change CSS styles
 */
export interface TextContentContract extends BaseToggleContract {
  type: 'text-content';
}

/**
 * Discriminated union of all possible toggle contracts
 */
export type ToggleContract = NodeVisibilityContract | TextContentContract;

/**
 * Enhanced headline strategy interface supporting different generation and toggle approaches
 */
export interface HeadlineStrategy {
  /**
   * Generate AI headline elements/content
   */
  generate(
    textFormattingDescriptor: HeadlineStyles, 
    aiGeneratedHeadline: string, 
    dataAttributesNames: DataAttributeNames,
    cssAnchorName: string
  ): Promise<HeadlineResult> | HeadlineResult;
  
  /**
   * Define how toggling should work for this strategy
   * For multi-node strategies, element references and CSS anchor name should be passed to create the contract
   */
  getToggleContract(elementReferences?: {
    aiNode?: HTMLElement;
    originalTextNodes?: Text[];
    cssAnchorName?: string;
  }): ToggleContract;
}