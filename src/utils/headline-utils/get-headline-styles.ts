import { isNodeVisible } from "../dom-utils/visibility-utils";
import { HeadlineStyles } from "../types/headline-styles";

function sortByFrequency(frequencyMap: any, propertyName: string) {
    return Object.keys(frequencyMap).map((property) => ({
        [propertyName]: property,
        count: frequencyMap[property],
    })).sort((a, b) => b.count - a.count);
}

function getTextNodeBoundingBox(textNode: Text): DOMRect {
    const range = document.createRange();
    range.selectNode(textNode);
    return range.getBoundingClientRect();
}
  
function getEnclosingBoundingBox(textNodes: Text[]): DOMRect {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;

    for (const textNode of textNodes) {
        if (!isNodeVisible(textNode.parentElement)) {
            continue;
        }

        const rect = getTextNodeBoundingBox(textNode);

        minX = Math.min(minX, rect.left);
        minY = Math.min(minY, rect.top);
        maxX = Math.max(maxX, rect.right);
        maxY = Math.max(maxY, rect.bottom);
    }

    // Create and return a DOMRect that represents the smallest bounding box.
    return new DOMRect(minX, minY, maxX - minX, maxY - minY);
}

export function getHeadlineStyles(textNodes: Text[]): HeadlineStyles {
    const colorFrequencyMap: { [color: string]: number } = {};
    const fontWeightFrequencyMap: { [fontWeight: string]: number } = {};
    const fontFamilyFrequencyMap: { [fontFamily: string]: number } = {};
    const fontSizeFrequencyMap: { [fontSize: string]: number } = {};
    const lineHeightFrequencyMap: { [lineHeight: string]: number } = {};
    const letterSpacingFrequencyMap: { [letterSpacing: string]: number } = {};
    const fontStretchFrequencyMap: { [fontStretch: string]: number } = {};

    let totalCharacterCount = 0;
    let firstTextNodeDisplay = 'inline'; // Default fallback
  
    textNodes.forEach((node, index) => {
        totalCharacterCount += node.textContent?.length || 0;
        const parentElement = node.parentElement;
        if (parentElement) {
            const computedStyle = window.getComputedStyle(parentElement);
            const { color, fontFamily, fontWeight, fontSize, lineHeight, letterSpacing, fontStretch, display } = computedStyle;
            const characterCount = (node.textContent || "").length;
    
            // Capture display property of the first text node's parent
            if (index === 0) {
                firstTextNodeDisplay = display;
            }
    
            colorFrequencyMap[color] = (colorFrequencyMap[color] || 0) + characterCount;
            fontFamilyFrequencyMap[fontFamily] = (fontFamilyFrequencyMap[fontFamily] || 0) + characterCount;
            fontWeightFrequencyMap[fontWeight] = (fontWeightFrequencyMap[fontWeight] || 0) + characterCount;
            fontSizeFrequencyMap[fontSize] = (fontSizeFrequencyMap[fontSize] || 0) + characterCount;
            lineHeightFrequencyMap[lineHeight] = (lineHeightFrequencyMap[lineHeight] || 0) + characterCount;
            letterSpacingFrequencyMap[letterSpacing] = (letterSpacingFrequencyMap[letterSpacing] || 0) + characterCount;
            fontStretchFrequencyMap[fontStretch] = (fontStretchFrequencyMap[fontStretch] || 0) + characterCount;
        }
    });
  
    const sortedFontSizes = sortByFrequency(fontSizeFrequencyMap, 'fontSize');
    const sortedFontFamilies = sortByFrequency(fontFamilyFrequencyMap, 'fontFamily');
    const sortedFontWeights = sortByFrequency(fontWeightFrequencyMap, 'fontWeight');
    const sortedLineHeights = sortByFrequency(lineHeightFrequencyMap, 'lineHeight');
    const sortedLetterSpacings = sortByFrequency(letterSpacingFrequencyMap, 'letterSpacing');
    const sortedFontStretches = sortByFrequency(fontStretchFrequencyMap, 'fontStretch');
    const sortedColors = sortByFrequency(colorFrequencyMap, 'color');
  
    // Determine the highlight color (second most used color)
    const highlightColor = sortedColors.length > 1 ? sortedColors[1]?.color : null;

    return {
        primaryColor: sortedColors[0]?.color || 'black',
        primaryFontSize: sortedFontSizes[0]?.fontSize || '16px',
        primaryFontFamily: sortedFontFamilies[0]?.fontFamily || 'Arial',
        primaryFontWeight: sortedFontWeights[0]?.fontWeight || 'normal',
        primaryLineHeight: sortedLineHeights[0]?.lineHeight || 'normal',
        primaryLetterSpacing: sortedLetterSpacings[0]?.letterSpacing || 'normal',
        primaryFontStretch: sortedFontStretches[0]?.fontStretch || 'normal',
        firstTextNodeDisplay,
        varyingFontSize: sortedFontSizes.length > 1,
        highlightColor,
        totalCharacterCount,
        textNodes,
        textBoundingBox: getEnclosingBoundingBox(textNodes),
        containerDimensions: (() => {
            const textBoundingBox = getEnclosingBoundingBox(textNodes);
            return {
                width: Math.round(textBoundingBox.right - textBoundingBox.left),
                height: Math.round(textBoundingBox.bottom - textBoundingBox.top),
            };
        })()
    }; 
}
