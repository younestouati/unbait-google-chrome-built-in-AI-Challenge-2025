import { DataAttributeNames } from "../types/data-attribute-names";
import { HeadlineStyles } from "../types/headline-styles";
import { HeadlineResult, ToggleContract } from "../types/headline-strategy-interfaces";
import { SingleTextNodeStrategy } from "./strategies/single-text-node-strategy";
import { MultiNodeVaryingFontsStrategy } from "./strategies/multi-node-varying-fonts-strategy";
import { MultiNodeUniformFontsStrategy } from "./strategies/multi-node-uniform-fonts-strategy";

/**
 * Main orchestrator for generating AI headline elements
 * 
 * This class coordinates between different headline generation strategies based on
 * the structure and styling of the original headline. It automatically selects
 * the appropriate strategy and delegates the generation to the specialized handler.
 */
export class HeadlineElementGenerator {
    public singleNodeStrategy = new SingleTextNodeStrategy();
    public multiNodeVaryingStrategy = new MultiNodeVaryingFontsStrategy();
    public multiNodeUniformStrategy = new MultiNodeUniformFontsStrategy();


    /**
     * Generate AI headline elements using the appropriate strategy
     * 
     * Analyzes the original headline structure and selects one of three strategies:
     * 
     * 1. **Single Text Node**: Original headline exists in one text node
     * 2. **Multi-Node Varying Fonts**: Complex tabloid-style headlines with different font sizes per line
     * 3. **Multi-Node Uniform Fonts**: Headlines spanning multiple elements with consistent styling
     * 
     * This method handles the complete pipeline: strategy selection, element generation, and contract creation.
     * 
     * @param textFormattingDescriptor - Styling and structure information from original headline
     * @param aiGeneratedHeadline - AI-generated replacement text
     * @param dataAttributesNames - Data attributes for marking original/AI content
     * @param cssAnchorName - CSS anchor name for positioning toggle buttons
     * @returns Promise resolving to object with result and toggleContract
     */
    async generateAIHeadlineElements(
        textFormattingDescriptor: HeadlineStyles,
        aiGeneratedHeadline: string,
        dataAttributesNames: DataAttributeNames,
        cssAnchorName: string
    ): Promise<{ result: HeadlineResult; toggleContract: ToggleContract } | null> {
        try {
            if (textFormattingDescriptor.textNodes.length === 1) {
                // **Scenario 1: Single Text Node Headlines**
                // Original headline exists entirely within one text node (simplest case)
                // Strategy: Clone parent element, replace text content, apply font scaling if needed
                // Used for: Basic headlines in simple HTML structures
                try {
                    const result = this.singleNodeStrategy.generate(textFormattingDescriptor, aiGeneratedHeadline, dataAttributesNames);
                    // Create final contract with the state data returned by single-node strategy
                    const toggleContract = this.singleNodeStrategy.getToggleContract({
                        element: result.element,
                        states: result.states,
                        cssAnchorName: cssAnchorName,
                        containerDimensions: textFormattingDescriptor.containerDimensions
                    });
                    return { result, toggleContract };
                } catch (error) {
                    console.warn('HeadlineElementGenerator: Single node strategy failed, falling back to uniform fonts strategy:', error);
                    
                    // Fallback to uniform fonts strategy even for single node case
                    // This handles edge cases where DOM cloning or styling fails
                    const result = this.multiNodeUniformStrategy.generate(textFormattingDescriptor, aiGeneratedHeadline, dataAttributesNames);
                    // Create final contract with the elements returned by multi-node strategy
                    const toggleContract = this.multiNodeUniformStrategy.getToggleContract({
                        aiNode: result.aiNode,
                        originalTextNodes: textFormattingDescriptor.textNodes,
                        cssAnchorName: cssAnchorName,
                        containerDimensions: textFormattingDescriptor.containerDimensions
                    });
                    return { result, toggleContract };
                }
            }

            if (textFormattingDescriptor.varyingFontSize) {
                // **Scenario 2: Multi-Node Headlines with Varying Font Sizes (Tabloid Style)**
                // Original headline spans multiple elements with different font sizes per line
                // Strategy: Use sophisticated fitTextToContainer algorithm to match original layout precisely
                // This handles complex tabloid-style headlines where visual matching is critical
                // Used for: Tabloid websites, complex news layouts with varying typography
                try {
                    const result = await this.multiNodeVaryingStrategy.generate(textFormattingDescriptor, aiGeneratedHeadline, dataAttributesNames);
                    // Create final contract with the elements returned by multi-node strategy
                    const toggleContract = this.multiNodeVaryingStrategy.getToggleContract({
                        aiNode: result.aiNode,
                        originalTextNodes: textFormattingDescriptor.textNodes,
                        cssAnchorName: cssAnchorName,
                        containerDimensions: textFormattingDescriptor.containerDimensions
                    });
                    return { result, toggleContract };
                } catch (error) {
                    console.warn('HeadlineElementGenerator: Varying fonts strategy failed, falling back to uniform fonts strategy:', error);
                    
                    // Fallback to uniform fonts strategy when sophisticated fitting fails
                    // This ensures we still get a headline even if the complex algorithm fails
                    const result = this.multiNodeUniformStrategy.generate(textFormattingDescriptor, aiGeneratedHeadline, dataAttributesNames);
                    // Create final contract with the elements returned by multi-node strategy
                    const toggleContract = this.multiNodeUniformStrategy.getToggleContract({
                        aiNode: result.aiNode,
                        originalTextNodes: textFormattingDescriptor.textNodes,
                        cssAnchorName: cssAnchorName,
                        containerDimensions: textFormattingDescriptor.containerDimensions
                    });
                    return { result, toggleContract };
                }
            } else {
                // **Scenario 3: Multi-Node Headlines with Uniform Font Size**
                // Original headline spans multiple elements but uses consistent styling throughout
                // Strategy: Create simple span with uniform styling and potential font scaling
                // Used for: Headlines split across elements for styling/layout but with consistent fonts
                const result = this.multiNodeUniformStrategy.generate(textFormattingDescriptor, aiGeneratedHeadline, dataAttributesNames);
                // Create final contract with the elements returned by multi-node strategy
                const toggleContract = this.multiNodeUniformStrategy.getToggleContract({
                    aiNode: result.aiNode,
                    originalTextNodes: textFormattingDescriptor.textNodes,
                    cssAnchorName: cssAnchorName,
                    containerDimensions: textFormattingDescriptor.containerDimensions
                });
                return { result, toggleContract };
            }
        } catch (error) {
            // Ultimate fallback: if all strategies fail, return null
            // This ensures the extension never crashes due to headline generation failures
            console.error('HeadlineElementGenerator: All strategies failed', error, textFormattingDescriptor);

            return null;
        }
    }
}

