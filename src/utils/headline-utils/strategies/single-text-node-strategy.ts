import { DataAttributeNames } from "../../types/data-attribute-names";
import { HeadlineStyles } from "../../types/headline-styles";
import { HeadlineStrategy, HeadlineResult, TextContentContract } from "../../types/headline-strategy-interfaces";
import { markOriginalTextNodes } from "../dom-injection-utils";
import { fitTextToContainer } from "../fit-text-to-container";
import { getButtonSize } from "../../toggle-button";

/**
 * Strategy for handling headlines that exist within a single text node
 * 
 * This is the simplest case where the original headline is contained entirely
 * within one text node. The strategy replaces text in-place with optional font fitting.
 * 
 * Uses binary search to find the optimal font size that fits the container 
 * with word wrapping as needed when font fitting is enabled.
 */
export class SingleTextNodeStrategy implements HeadlineStrategy {
    /**
     * Capture relevant inline CSS styles that may be modified during font fitting
     * Only captures existing inline styles so they can be restored when toggling back
     */
    private captureOriginalStyles(element: HTMLElement, usesFontFitting: boolean): Record<string, string> {
        const styles: Record<string, string> = {};
        
        // Only capture styles that font fitting might change
        const relevantProperties = [
            'white-space', 
            'word-wrap',
            'overflow-wrap',
        ];

        if (usesFontFitting) {
            relevantProperties.push('font-size');
            relevantProperties.push('line-height');
            relevantProperties.push('display');
        }

        for (const property of relevantProperties) {
            // Capture inline styles - store the actual value if present, or empty string if not
            const inlineValue = element.style.getPropertyValue(property);
            styles[property] = inlineValue || '';
            // Empty string will trigger removeProperty() in applyState, removing the inline style
        }
        
        return styles;
    }

    /**
     * Apply optimal styling to an element using container fitting
     * @returns The CSS styles that were applied
     */
    private getAIStyling(
        aiGeneratedHeadline: string, 
        textFormattingDescriptor: HeadlineStyles,
        usesFontFitting: boolean
    ): Record<string, string> {
        // Get container dimensions from the text formatting descriptor
        const containerDimensions = textFormattingDescriptor.containerDimensions;

        const aiStyles: Record<string, string> = {};

        aiStyles["white-space"] = "normal";
        aiStyles["word-wrap"] = "break-word";
        aiStyles["overflow-wrap"] = "break-word";
        
        if (!usesFontFitting) {
            return aiStyles;
        }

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
            
            // Track the applied styles
            aiStyles["font-size"] = `${fitResult.fontSize}px`;
            aiStyles["line-height"] = "normal";

            // When changing the line-height, it doesn't work properly if the element is display inline. A common scenario is this:
            //
            // <div style="line-height:3em">
            //     <strong>This is the headline</strong>
            // </div>
            //
            // In this case, the inline <strong> element is the parent of the headline text node. Applying line-height to the <strong> element will not affect 
            // the spacing of the text as expected (as it can only increase the line-height - not make it smaller than the 3em set on the block level container).
            // This is a problem and creates huge line gaps in the typically scaled down font.
            //
            // There are two obvious ways to address this:
            //
            // 1. Try to identify the block nearest block level ancestor, and set line-height here instead
            //     Problems:
            //         1. Is cunmbersome to deal with. Needs to remember to reset value as headline is toggled on/off
            //         2. Unclear if this can have unwanted knock off effects, as the line height on the block level container may
            //            also impact other unrelated elements.
            // 2. Change the display property of the <strong> element to inline-block
            //     Problems:
            //        1. Will impact layout in other ways. As an example, if the ancestor has list type, the bullets vertical alignment relative to the
            //           headline container, may be affected. Other changes could happen
            //
            // We are going with option 2. Note, that this happens only when font fitting is used (for headlines with large font size). Be aware of the potential problems
            // it can cause, though, and if needed, revisit this decision in the future.
            if (textFormattingDescriptor.firstTextNodeDisplay === 'inline') {
                aiStyles["display"] = "inline-block";
            }
        } catch (error) {
            console.warn('SingleTextNodeStrategy: Failed to calculate optimal font size, using original size:', error);
        }
        
        return aiStyles;
    }

    /**
     * Generate AI headline element for single text node scenarios
     * 
     * @param textFormattingDescriptor - Styling information extracted from original headline
     * @param aiGeneratedHeadline - AI-generated replacement text
     * @param dataAttributesNames - Data attributes for marking content
     * @returns Object containing modified element
     */
    generate(
        textFormattingDescriptor: HeadlineStyles, 
        aiGeneratedHeadline: string, 
        dataAttributesNames: DataAttributeNames,
    ): HeadlineResult {
        const firstTextNode = textFormattingDescriptor.textNodes[0];
        if (!firstTextNode?.parentElement) {
            throw new Error('No valid parent element found for text node');
        }

        const originalTextNodeParent = firstTextNode.parentElement;
        const originalText = originalTextNodeParent.textContent || '';

        // Capture original state (text + styles if font fitting will be used)
        const originalState: { text: string; styles?: Record<string, string> } = {
            text: originalText
        };

         // Create AI state with applied styles (no need for expensive re-capture)
        const aiState: { text: string; styles?: Record<string, string> } = {
            text: aiGeneratedHeadline,
        };

        const isVeryLargeText = parseInt(textFormattingDescriptor.primaryFontSize) > 60;
        const isLongerMediumSizeText = aiGeneratedHeadline.length / originalText.length > 2 && parseInt(textFormattingDescriptor.primaryFontSize) > 30;
        const useFontFitting = isVeryLargeText || isLongerMediumSizeText;
        
        originalState.styles = this.captureOriginalStyles(originalTextNodeParent, useFontFitting);
        aiState.styles = this.getAIStyling(aiGeneratedHeadline, textFormattingDescriptor, useFontFitting);
        
        // Mark as AI-generated content
        originalTextNodeParent.setAttribute(dataAttributesNames.aiGeneratedContentAttribute, 'true');

        // Mark original text nodes for identification
        markOriginalTextNodes([originalTextNodeParent], dataAttributesNames);

        // Apply AI state immediately (text is already set, now apply styles if needed)
        if (aiState.styles) {
            for (const [property, value] of Object.entries(aiState.styles)) {
                if (value) {
                    originalTextNodeParent.style.setProperty(property, value, "important");
                } else {
                    originalTextNodeParent.style.removeProperty(property);
                }
            }
        }

        // Return the state data needed for contract creation
        return {
            element: originalTextNodeParent,
            states: {
                original: originalState,
                ai: aiState
            }
        };
    }

    /**
     * Get the toggle contract for this strategy
     */
    getToggleContract(elementReferences?: {
        aiNode?: HTMLElement;
        originalTextNodes?: Text[];
        cssAnchorName?: string;
        element?: HTMLElement;
        states?: {
            original: { text: string; styles?: Record<string, string> };
            ai: { text: string; styles?: Record<string, string> };
        };
        containerDimensions?: { width: number; height: number };
    }): TextContentContract {
        if (!elementReferences?.element || !elementReferences?.states || !elementReferences?.cssAnchorName) {
            throw new Error('SingleTextNodeStrategy requires element, states, and CSS anchor name for toggle contract');
        }

        const { element, states, cssAnchorName, containerDimensions } = elementReferences;

        return {
            type: 'text-content',
            cssAnchorNames: {
                showingAI: cssAnchorName,
                showingOriginal: cssAnchorName
            },
            buttonSize: getButtonSize(containerDimensions),
            showAI: () => {
                // Apply AI state: set text and styles
                element.textContent = states.ai.text;
                if (states.ai.styles) {
                    for (const [property, value] of Object.entries(states.ai.styles)) {
                        if (value) {
                            element.style.setProperty(property, value, "important");
                        } else {
                            element.style.removeProperty(property);
                        }
                    }
                }
            },
            showOriginal: () => {
                // Apply original state: restore text and styles
                element.textContent = states.original.text;
                if (states.original.styles) {
                    for (const [property, value] of Object.entries(states.original.styles)) {
                        if (value) {
                            element.style.setProperty(property, value, "important");
                        } else {
                            element.style.removeProperty(property);
                        }
                    }
                }
            },
            isShowingAI: () => {
                // Check if currently showing AI content by comparing text
                const currentText = element.textContent || '';
                return currentText === states.ai.text;
            }
        };
    }
}