import { FontStyles } from "../types/font-styles";
import { TextMeasurementPool } from "./text-measurement-pool";

/**
 * Handles all DOM measurement operations for text fitting algorithms
 * 
 * Encapsulates the TextMeasurementPool and provides a clean interface
 * for text measurement operations. Essential for tabloid headline integration
 * where precise measurements are critical for seamless visual matching.
 */
export class TextMeasurer {
    private measurementPool: TextMeasurementPool;

    constructor() {
        this.measurementPool = new TextMeasurementPool();
    }

    /**
     * Find the optimal font size for a substring using binary search
     * Essential for tabloid websites where each line needs precise font sizing
     * for visual balance and seamless integration
     */
    findOptimalFontSize(
        substring: string,
        containerWidth: number,
        fontStyles: FontStyles,
        minFontSize = 16,
        maxFontSize = 320
    ): number {
        let lowerBound = minFontSize;
        let upperBound = maxFontSize;
        let fontSize = minFontSize;
        const tempDiv = this.measurementPool.getNormalDiv(fontStyles, lowerBound);

        // Binary search for optimal font size with iteration limit
        let iterations = 0;
        // Prevent infinite loops: log₂(range) iterations expected, +5 buffer for safety
        // DOM measurement inconsistencies or rounding errors could theoretically prevent convergence
        const maxIterations = Math.ceil(Math.log2(maxFontSize - minFontSize)) + 5;

        while (lowerBound <= upperBound && iterations < maxIterations) {
            fontSize = Math.floor((lowerBound + upperBound) / 2);
            tempDiv.style.fontSize = `${fontSize}px`;
            
            const currentWidth = this.measurementPool.measureTextWidth(tempDiv, substring);

            if (currentWidth < containerWidth) {
                lowerBound = fontSize + 1;
            } else if (currentWidth > containerWidth) {
                upperBound = fontSize - 1;
            } else {
                break;
            }

            iterations++;
        }

        // Ensure the final font size fits within container width
        if (this.measurementPool.measureTextWidth(tempDiv, substring) > containerWidth) {
            fontSize = Math.max(minFontSize, fontSize - 1);
        }

        this.measurementPool.releaseNormalDiv(tempDiv);
        return Math.max(minFontSize, Math.min(maxFontSize, fontSize));
    }

    /**
     * Calculate dimensions for a substring at a specific font size
     * Used to build up the total layout dimensions for tabloid-style headlines
     */
    calculateSubstringDimensions(
        substring: string,
        fontSize: number,
        fontStyles: FontStyles
    ): { width: number; height: number } {
        const tempDiv = this.measurementPool.getNormalDiv(fontStyles, fontSize);
        tempDiv.style.fontSize = `${fontSize}px`;
        
        const width = this.measurementPool.measureTextWidth(tempDiv, substring);
        const height = this.measurementPool.measureTextHeight(tempDiv, substring);
        
        this.measurementPool.releaseNormalDiv(tempDiv);
        return { width, height };
    }

    /**
     * Calculate maximum safe font size for fallback word-wrapping layout
     * 
     * When using fixed-width containers for word wrapping, we need to ensure
     * that even the longest single word can fit within the container width.
     * This prevents layout breaking when individual words are too large.
     * 
     * Essential for tabloid sites where headlines may contain long compound words
     * or proper nouns that cannot be broken across lines.
     */
    calculateMaximumFallbackFontSize(
        text: string,
        containerWidth: number,
        fontStyles: FontStyles,
        maxFontSize = 320
    ): number {
        const tempDiv = this.measurementPool.getNormalDiv(fontStyles, 0);
        const words = text.split(' ');
        const longestWord = words.reduce((longerWord, currentWord) => 
            longerWord.length > currentWord.length ? longerWord : currentWord
        );
        
        let minFontSize = 0;
        let maxAllowedFontSize = maxFontSize;
        let optimalFontSize = maxFontSize;

        // Binary search for largest font size that fits the longest word
        while (minFontSize <= maxAllowedFontSize) {
            optimalFontSize = Math.floor((minFontSize + maxAllowedFontSize) / 2);
            tempDiv.style.fontSize = `${optimalFontSize}px`;
            const wordWidth = this.measurementPool.measureTextWidth(tempDiv, longestWord);

            if (wordWidth <= containerWidth) {
                minFontSize = optimalFontSize + 1;
            } else {
                maxAllowedFontSize = optimalFontSize - 1;
            }
        }

        this.measurementPool.releaseNormalDiv(tempDiv);
        return optimalFontSize;
    }

    /**
     * Measure text dimensions with word wrapping in a fixed-width container
     * Used for fallback layouts when precise line breaking isn't possible
     */
    measureTextWithWordWrap(
        text: string,
        fontSize: number,
        containerWidth: number,
        fontStyles: FontStyles
    ): { width: number; height: number } {
        const tempDiv = this.measurementPool.getFixedWidthDiv(fontStyles, fontSize, containerWidth);
        tempDiv.style.fontSize = `${fontSize}px`;
        
        const width = this.measurementPool.measureTextWidth(tempDiv, text);
        const height = this.measurementPool.measureTextHeight(tempDiv, text);
        
        this.measurementPool.releaseFixedWidthDiv(tempDiv);
        return { width, height };
    }

    /**
     * Measure multiple substrings with their respective font sizes
     * Efficiently calculates total layout dimensions for multi-line layouts
     */
    measureMultipleSubstrings(
        substrings: string[],
        fontSizes: number[],
        fontStyles: FontStyles
    ): { totalHeight: number; largestWidth: number } {
        if (substrings.length !== fontSizes.length) {
            throw new Error('Substrings and fontSizes arrays must have the same length');
        }

        const tempDiv = this.measurementPool.getNormalDiv(fontStyles, 0);
        let totalHeight = 0;
        let largestWidth = 0;

        substrings.forEach((substring, i) => {
            tempDiv.style.fontSize = `${fontSizes[i]}px`;
            totalHeight += this.measurementPool.measureTextHeight(tempDiv, substring);
            largestWidth = Math.max(this.measurementPool.measureTextWidth(tempDiv, substring), largestWidth);
        });

        this.measurementPool.releaseNormalDiv(tempDiv);
        return { totalHeight, largestWidth };
    }

    /**
     * Clean up all measurement resources
     * Should be called when the measurer is no longer needed
     */
    cleanup(): void {
        this.measurementPool.cleanup();
    }

    /**
     * Get pool statistics for debugging/monitoring
     */
    getPoolStats(): ReturnType<TextMeasurementPool['getPoolStats']> {
        return this.measurementPool.getPoolStats();
    }
}