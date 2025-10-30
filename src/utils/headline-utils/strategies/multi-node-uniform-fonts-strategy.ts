import { DataAttributeNames } from "../../types/data-attribute-names";
import { HeadlineStyles } from "../../types/headline-styles";
import { HeadlineStrategy, HeadlineResult, NodeVisibilityContract } from "../../types/headline-strategy-interfaces";
import { findInjectionSiblingNode, markOriginalTextNodes } from "../dom-injection-utils";
import { fitTextToContainer } from "../fit-text-to-container";
import { DATA_ATTRIBUTES } from "../../../content-script/constants";
import { getButtonSize } from "../../toggle-button";

/**
 * Strategy for handling multi-node headlines with uniform font sizes
 * 
 * This handles cases where the original headline spans multiple DOM elements
 * but uses consistent font styling throughout. Unlike the varying fonts strategy,
 * this uses binary search to find the optimal single font size that fits the container,
 * with word wrapping as needed.
 * 
 * Common scenarios:
 * - Headlines split across multiple spans for styling purposes
 * - Headlines with consistent formatting but separated by other elements
 * - Simple multi-element headlines without tabloid-style varying fonts
 */
export class MultiNodeUniformFontsStrategy implements HeadlineStrategy {
    
    /**
     * Apply optimal styling to the span element using container fitting
     */
    private applyOptimalStyling(
        span: HTMLSpanElement,
        aiGeneratedHeadline: string,
        textFormattingDescriptor: HeadlineStyles
    ): void {
        // Get container dimensions from the text formatting descriptor
        const containerDimensions = textFormattingDescriptor.containerDimensions;

        try {
            // Use binary search to find optimal font size
            const fitResult = fitTextToContainer({
                text: aiGeneratedHeadline,
                containerDimensions,
                fontStyles: {
                    family: textFormattingDescriptor.primaryFontFamily,
                    weight: textFormattingDescriptor.primaryFontWeight,
                    stretch: textFormattingDescriptor.primaryFontStretch,
                }
            });

            const optimalFontSize = fitResult.fontSize;
            
            // Apply all styling properties with optimal font size
            span.style.setProperty("font-size", `${optimalFontSize}px`, "important");
            span.style.setProperty("line-height", "normal", "important");
            span.style.setProperty("font-family", textFormattingDescriptor.primaryFontFamily, "important");
            span.style.setProperty("font-weight", textFormattingDescriptor.primaryFontWeight, "important");
            span.style.setProperty("font-stretch", textFormattingDescriptor.primaryFontStretch, "important");
            span.style.setProperty("letter-spacing", textFormattingDescriptor.primaryLetterSpacing, "important");
            span.style.setProperty("color", textFormattingDescriptor.primaryColor, "important");
            span.style.setProperty("white-space", "normal", "important");
            span.style.setProperty("word-wrap", "break-word", "important");
            span.style.setProperty("overflow-wrap", "break-word", "important");

            // display should not be !important. Otherwise it would not be possible to overwrite it when toggling the ai headline off
            span.style.setProperty("display", "inline-block");

            // Some containers may have a max-height that is dynamically set based on the font-size (e.g. max-height: 1.2em). 
            // This means, that when we a new font-size, we also change the container size, which the font-size calculations were based,
            // rendering the calculations invalid. To avoid this, we lock the max-height to the original container height.
            span.style.setProperty("max-height", `${containerDimensions.height}px`, "important");
            
        } catch (error) {
            console.warn('MultiNodeUniformFontsStrategy: Failed to calculate optimal font size, using original size:', error);
            
            // Fallback to original font size
            span.style.setProperty("font-size", textFormattingDescriptor.primaryFontSize, "important");
            span.style.setProperty("line-height", textFormattingDescriptor.primaryLineHeight, "important");
            span.style.setProperty("font-family", textFormattingDescriptor.primaryFontFamily, "important");
            span.style.setProperty("font-weight", textFormattingDescriptor.primaryFontWeight, "important");
            span.style.setProperty("font-stretch", textFormattingDescriptor.primaryFontStretch, "important");
            span.style.setProperty("letter-spacing", textFormattingDescriptor.primaryLetterSpacing, "important");
            span.style.setProperty("white-space", "normal", "important");
            span.style.setProperty("word-wrap", "break-word", "important");
            span.style.setProperty("overflow-wrap", "break-word", "important");
            span.style.setProperty("color", textFormattingDescriptor.primaryColor, "important");

            // display should not be !important. Otherwise it would not be possible to overwrite it when toggling the ai headline off
            span.style.setProperty("display", "inline-block");
        }
    }

    /**
     * Generate AI headline element for multi-node uniform font scenarios
     * 
     * Creates a simple span element with uniform styling applied. This is used when
     * the original headline spans multiple elements but doesn't use varying font sizes.
     * The styling is taken from the primary font properties and scaled if needed.
     * 
     * @param textFormattingDescriptor - Styling information extracted from original headline
     * @param aiGeneratedHeadline - AI-generated replacement text
     * @param dataAttributesNames - Data attributes for marking content
     * @returns Object containing the AI node and injection point
     */
    generate(
        textFormattingDescriptor: HeadlineStyles, 
        aiGeneratedHeadline: string, 
        dataAttributesNames: DataAttributeNames,
    ): HeadlineResult {
        const injectionSiblingNode = findInjectionSiblingNode(textFormattingDescriptor.textNodes);
        if (!injectionSiblingNode) {
            return {};
        }

        // Create a simple span element to hold the AI-generated headline
        const span = document.createElement('span');
        
        // Apply optimal styling using binary search font fitting
        this.applyOptimalStyling(span, aiGeneratedHeadline, textFormattingDescriptor);
        
        // Set the AI-generated text content
        span.innerHTML = aiGeneratedHeadline;

        // Mark elements for identification
        span.setAttribute(dataAttributesNames.aiGeneratedContentAttribute, 'true');
        span.setAttribute("multinode-single-font-size-node", 'true'); // Only added for debugging purposes
        
        // Mark original content for hiding
        // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
        markOriginalTextNodes(textFormattingDescriptor.textNodes.map(textNode => textNode.parentElement!), dataAttributesNames);

        return {
            aiNode: span,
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
            throw new Error('MultiNodeUniformFontsStrategy requires element references and CSS anchor name for toggle contract');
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