// This script fits a given text inside a container using binary search to find the optimal font size.
// Unlike the varying-sizes version, this keeps a uniform font size throughout the text and uses
// word wrapping as needed. It's ideal for single-node and uniform multi-node headlines.

import { FontStyles } from "../types/font-styles";
import { TextMeasurer } from "./text-measurer";
import { 
    MAXIMUM_FONT_SIZE_PX, 
    MINIMUM_FONT_SIZE_PX, 
    FitTextOptions, 
    validateFitTextOptions 
} from "./fit-text-shared";

const FONT_SIZE_PRECISION = 0.5;     // Stop binary search when we're within 0.5px

interface FitTextResult {
    fontSize: number;
    fits: boolean;
}

/**
 * Check if text fits in container at a specific font size using TextMeasurer
 */
function doesTextFitAtFontSize(
    text: string,
    fontSize: number,
    containerDimensions: { width: number; height: number },
    fontStyles: FontStyles,
    textMeasurer: TextMeasurer
): boolean {
    try {
        // Use TextMeasurer to get text dimensions with word wrapping
        const dimensions = textMeasurer.measureTextWithWordWrap(
            text,
            fontSize,
            containerDimensions.width,
            fontStyles
        );
        
        // Check if text fits within container dimensions
        return dimensions.height <= containerDimensions.height && 
               dimensions.width <= containerDimensions.width;
    } catch (error) {
        console.warn('Error testing text fit with TextMeasurer:', error);
        return false;
    }
}

/**
 * Use binary search to find the largest font size that fits the text in the container
 */
function binarySearchOptimalFontSize(
    text: string,
    containerDimensions: { width: number; height: number },
    fontStyles: FontStyles,
    textMeasurer: TextMeasurer
): number {
    let minSize = MINIMUM_FONT_SIZE_PX;
    let maxSize = MAXIMUM_FONT_SIZE_PX;
    let bestFitSize = MINIMUM_FONT_SIZE_PX;

    // Binary search with precision stopping condition
    while (maxSize - minSize > FONT_SIZE_PRECISION) {
        const midSize = (minSize + maxSize) / 2;
        
        if (doesTextFitAtFontSize(text, midSize, containerDimensions, fontStyles, textMeasurer)) {
            bestFitSize = midSize;
            minSize = midSize; // Text fits, try larger
        } else {
            maxSize = midSize; // Text doesn't fit, try smaller
        }
    }

    return Math.floor(bestFitSize);
}

/**
 * Fit text to container using binary search to find optimal single font size
 * 
 * This function finds the largest font size that allows the text to fit within
 * the container dimensions, using word wrapping as needed.
 * 
 * @param options - Configuration object with text, container dimensions, and font styles
 * @returns Result object with optimal font size and whether text fits
 */
export function fitTextToContainer(options: FitTextOptions): FitTextResult {
    validateFitTextOptions(options);
    
    const { fontStyles, containerDimensions, text } = options;
    
    const textMeasurer = new TextMeasurer();

    try {
        // Use binary search to find optimal font size
        const optimalFontSize = binarySearchOptimalFontSize(
            text, 
            containerDimensions, 
            fontStyles,
            textMeasurer
        );

        // Verify the final result fits
        const fits = doesTextFitAtFontSize(
            text, 
            optimalFontSize, 
            containerDimensions, 
            fontStyles,
            textMeasurer
        );

        return {
            fontSize: optimalFontSize,
            fits
        };
    } finally {
        textMeasurer.cleanup();
    }
}