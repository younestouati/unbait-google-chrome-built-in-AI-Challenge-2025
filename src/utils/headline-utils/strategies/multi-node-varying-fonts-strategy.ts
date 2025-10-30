import { ChromeStorageUtility } from "../../misc-utils/chrome-storage-utility";
import { Breakdown } from "../../types/breakdown";
import { DataAttributeNames } from "../../types/data-attribute-names";
import { HeadlineStyles } from "../../types/headline-styles";
import { HeadlineStrategy, HeadlineResult, NodeVisibilityContract } from "../../types/headline-strategy-interfaces";
import { breakdownToDOMNode } from "../breakdown-to-dom-node";
import { fitTextToContainerWithVaryingSizes } from "../fit-text-to-container-with-varying-sizes";
import { findInjectionSiblingNode, markOriginalTextNodes } from "../dom-injection-utils";
import { DATA_ATTRIBUTES } from "../../../content-script/constants";
import { getButtonSize } from "../../toggle-button";

/**
 * Strategy for handling multi-node headlines with varying font sizes (tabloid style)
 * 
 * This is the most complex scenario where the original headline spans multiple DOM elements
 * with different font sizes per line, commonly found on tabloid-style news websites.
 * Uses the sophisticated fitTextToContainer algorithm to match the original layout precisely.
 * 
 * The strategy:
 * 1. Extracts container dimensions from the original text bounding box
 * 2. Uses fitTextToContainer to create optimal multi-line layout with varying font sizes
 * 3. Caches results for performance (headline fitting is computationally expensive)
 * 4. Creates complex DOM structure that matches original visual appearance
 */
export class MultiNodeVaryingFontsStrategy implements HeadlineStrategy {
    
    /**
     * Get cached breakdown from Chrome storage if available
     */
    private async getCachedBreakdown(cacheKey: string): Promise<Breakdown | null> {
        const breakdownCache = new ChromeStorageUtility<Breakdown>(cacheKey);
        return await breakdownCache.get();
    }

    /**
     * Create and cache a new text breakdown using the sophisticated fitting algorithm
     */
    private async createAndCacheBreakdown(
        textFormattingDescriptor: HeadlineStyles,
        aiGeneratedHeadline: string,
        containerDimensions: { width: number; height: number },
        cacheKey: string
    ): Promise<Breakdown> {
        const breakdown = fitTextToContainerWithVaryingSizes({
            fontStyles: {
                weight: textFormattingDescriptor.primaryFontWeight,
                family: textFormattingDescriptor.primaryFontFamily,
                stretch: textFormattingDescriptor.primaryFontStretch,
            },
            containerDimensions, // Note: This assumes the container only contains text. Additional elements (images, etc.) would affect available space.
            text: aiGeneratedHeadline,
        });

        // Cache the result for future use
        const breakdownCache = new ChromeStorageUtility<Breakdown>(cacheKey);
        breakdownCache.set(breakdown);

        return breakdown;
    }

    /**
     * Generate AI headline element for multi-node varying font scenarios
     * 
     * This handles complex tabloid-style headlines where different lines use different
     * font sizes. The algorithm attempts to recreate the original visual layout with
     * the AI-generated text by using sophisticated text fitting algorithms.
     * 
     * @param textFormattingDescriptor - Styling information extracted from original headline
     * @param aiGeneratedHeadline - AI-generated replacement text
     * @param dataAttributesNames - Data attributes for marking content
     * @returns Object containing the AI node and injection point
     */
    async generate(
        textFormattingDescriptor: HeadlineStyles, 
        aiGeneratedHeadline: string, 
        dataAttributesNames: DataAttributeNames,
    ): Promise<HeadlineResult> {
        const injectionSiblingNode = findInjectionSiblingNode(textFormattingDescriptor.textNodes);
        if (!injectionSiblingNode) {
            return {};
        }

        // Using the textBoundingBox probably means that the ai generated text can never go wider than the original text, even if that
        // is perfectly acceptable (may look into using the container bounding box or at least the width of a block level component at this place)
        const containerDimensions = textFormattingDescriptor.containerDimensions;

        // Create cache key for this specific headline and container combination
        const cacheKey = `dynamic-text-breakdown_${aiGeneratedHeadline}_${containerDimensions.width}x${containerDimensions.height}`;
        
        // Try to get cached result first (text fitting is expensive)
        let breakdown = await this.getCachedBreakdown(cacheKey);
        
        if (!breakdown) {
            // No cached result, compute new breakdown using sophisticated algorithm
            breakdown = await this.createAndCacheBreakdown(
                textFormattingDescriptor,
                aiGeneratedHeadline,
                containerDimensions,
                cacheKey
            );
        }

        // Convert breakdown to actual DOM nodes with proper styling
        const aiNode = breakdownToDOMNode(breakdown);
        
        aiNode.setAttribute(dataAttributesNames.aiGeneratedContentAttribute, 'true');
        aiNode.setAttribute("unbait-varying-font-size-node", 'true'); // Only added for debugging purposes
        
        // Mark original content for hiding
        // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
        markOriginalTextNodes(textFormattingDescriptor.textNodes.map(textNode => textNode.parentElement!), dataAttributesNames);

        return {
            aiNode,
            injectionSiblingNode
        };
    }

    /**
     * Get the toggle contract for this strategy
     * Multi-node strategies use node-visibility approach
     */
    getToggleContract(elementReferences?: {
        aiNode?: HTMLElement;
        originalTextNodes?: Text[];
        cssAnchorName?: string;
        containerDimensions?: { width: number; height: number };
    }): NodeVisibilityContract {
        if (!elementReferences?.aiNode || !elementReferences?.originalTextNodes || !elementReferences?.cssAnchorName) {
            throw new Error('MultiNodeVaryingFontsStrategy requires element references and CSS anchor name for toggle contract');
        }

        const { aiNode, originalTextNodes, cssAnchorName, containerDimensions } = elementReferences;

        return {
            type: 'node-visibility',
            cssAnchorNames: {
                showingAI: cssAnchorName + DATA_ATTRIBUTES.CSS_ANCHOR_NAME_AI_GENERATED_CONTENT_APPENDIX,
                showingOriginal: cssAnchorName
            },
            buttonSize: getButtonSize(containerDimensions),
            showAI: () => {
                // Show AI node, hide original text node parents
                aiNode.removeAttribute(DATA_ATTRIBUTES.HIDE);
                originalTextNodes.forEach(textNode => {
                    const parentElement = textNode.parentElement;
                    if (parentElement) {
                        parentElement.setAttribute(DATA_ATTRIBUTES.HIDE, 'true');
                    }
                });
            },
            showOriginal: () => {
                // Hide AI node, show original text node parents
                aiNode.setAttribute(DATA_ATTRIBUTES.HIDE, 'true');
                originalTextNodes.forEach(textNode => {
                    const parentElement = textNode.parentElement;
                    if (parentElement) {
                        parentElement.removeAttribute(DATA_ATTRIBUTES.HIDE);
                    }
                });
            },
            isShowingAI: () => {
                // Check if AI node is visible (not hidden)
                return !aiNode.hasAttribute(DATA_ATTRIBUTES.HIDE) || aiNode.getAttribute(DATA_ATTRIBUTES.HIDE) !== 'true';
            }
        };
    }
}