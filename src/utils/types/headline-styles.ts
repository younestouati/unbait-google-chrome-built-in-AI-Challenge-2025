/**
 * Describes the aggregate styling characteristics of a complete headline
 * 
 * This type analyzes multiple text nodes that form a headline and determines
 * the dominant visual formatting properties. It's used for generating AI headlines
 * that visually match the original headline's appearance.
 */
export type HeadlineStyles = {
    primaryColor: string;
    primaryFontFamily: string;
    primaryFontSize: string;
    primaryFontWeight: string;
    primaryLineHeight: string;
    primaryLetterSpacing: string;
    primaryFontStretch: string;
    firstTextNodeDisplay: string; // Display property of the first text node's parent (for SingleTextNodeStrategy)
    varyingFontSize: boolean;
    highlightColor: string | null; // The second most used color, if any
    totalCharacterCount: number;
    textNodes: Text[];
    textBoundingBox: DOMRect;
    containerDimensions: { width: number; height: number }; // Computed from textBoundingBox
}