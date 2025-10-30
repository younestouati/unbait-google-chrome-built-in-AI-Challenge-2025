import { Breakdown } from "../types/breakdown";
import { FontStyles } from "../types/font-styles";
import { TextMeasurer } from "./text-measurer";

/**
 * Container dimensions for layout calculations
 */
interface ContainerDimensions {
    width: number;
    height: number;
}

/**
 * Handles fallback text layouts when optimal layouts are not possible
 * 
 * Manages edge cases where precise line breaking cannot achieve the desired
 * fit within container constraints. Uses word-wrapping and font size reduction
 * to ensure headlines always render acceptably, even in challenging layouts.
 * 
 * Essential for tabloid sites where container sizes may be unpredictable
 * and headlines must always display properly.
 */
export class FallbackHandler {
    private textMeasurer: TextMeasurer;
    private fontSizeConstraints: {
        min: number;
        max: number;
    };

    /**
     * @param textMeasurer - TextMeasurer instance for DOM operations
     * @param minFontSize - Minimum allowed font size (default: 16px)
     * @param maxFontSize - Maximum allowed font size (default: 320px)
     */
    constructor(
        textMeasurer: TextMeasurer,
        minFontSize = 16,
        maxFontSize = 320
    ) {
        this.textMeasurer = textMeasurer;
        this.fontSizeConstraints = {
            min: minFontSize,
            max: maxFontSize
        };
    }

    /**
     * Create a fallback word-wrapping layout when precise layouts fail
     * 
     * Uses fixed-width container approach with word wrapping to ensure
     * text always fits, even when optimal line breaking is impossible.
     * Prioritizes readability and container fit over perfect visual design.
     */
    createFallbackLayout(
        containerDimensions: ContainerDimensions,
        text: string,
        fontStyles: FontStyles
    ): Breakdown {
        const trimmedText = text.trim();

        // Calculate safe maximum font size based on longest word
        const maxSafeFontSize = this.textMeasurer.calculateMaximumFallbackFontSize(
            trimmedText,
            containerDimensions.width,
            fontStyles,
            this.fontSizeConstraints.max
        );

        // Find optimal font size using binary search with word wrapping
        const optimalFontSize = this.findOptimalWordWrapFontSize(
            trimmedText,
            containerDimensions,
            fontStyles,
            maxSafeFontSize
        );

        // Get final dimensions at optimal font size
        const { width: largestWidth, height: totalHeight } = this.textMeasurer.measureTextWithWordWrap(
            trimmedText,
            optimalFontSize,
            containerDimensions.width,
            fontStyles
        );

        return {
            aspectRatio: largestWidth / totalHeight,
            substrings: [trimmedText],
            totalHeight,
            largestWidth,
            fontSizes: [optimalFontSize],
            isFallback: true,
            allowWordWrap: true,
            fontStyles,
            text: trimmedText,
            aspectRatioDifference: 0 // Not meaningful for fallback layouts
        } as Breakdown;
    }

    /**
     * Determine if a layout should use fallback approach
     * Based on how difficult it would be to fix with font reduction
     */
    shouldUseFallback(
        containerDimensions: ContainerDimensions,
        breakdown: Breakdown,
        maxOverflowPercentage = 35
    ): boolean {
        const widthOverflow = Math.max(0, breakdown.largestWidth - containerDimensions.width);
        const heightOverflow = Math.max(0, breakdown.totalHeight - containerDimensions.height);
        
        const widthOverflowPercentage = widthOverflow > 0 
            ? ((breakdown.largestWidth / containerDimensions.width) - 1) * 100 
            : 0;
        const heightOverflowPercentage = heightOverflow > 0 
            ? ((breakdown.totalHeight / containerDimensions.height) - 1) * 100 
            : 0;

        // Use fallback if overflow is too large or font sizes are already at minimum
        const hasExcessiveOverflow = widthOverflowPercentage > maxOverflowPercentage || 
                                   heightOverflowPercentage > maxOverflowPercentage;
        const hasNoFontHeadroom = breakdown.fontSizes.some((fontSize) => fontSize <= this.fontSizeConstraints.min);

        return hasExcessiveOverflow || hasNoFontHeadroom;
    }


    /**
     * Validate that a fallback layout will actually fit
     * Provides final safety check before committing to a layout
     */
    validateFallbackLayout(
        containerDimensions: ContainerDimensions,
        fallbackLayout: Breakdown
    ): { isValid: boolean; issues: string[] } {
        const issues: string[] = [];

        if (fallbackLayout.largestWidth > containerDimensions.width) {
            issues.push(`Width overflow: ${fallbackLayout.largestWidth}px > ${containerDimensions.width}px`);
        }

        if (fallbackLayout.totalHeight > containerDimensions.height) {
            issues.push(`Height overflow: ${fallbackLayout.totalHeight}px > ${containerDimensions.height}px`);
        }

        if (fallbackLayout.fontSizes.some(size => size < this.fontSizeConstraints.min)) {
            issues.push(`Font size below minimum: ${Math.min(...fallbackLayout.fontSizes)}px < ${this.fontSizeConstraints.min}px`);
        }

        return {
            isValid: issues.length === 0,
            issues
        };
    }

    /**
     * Get current font size constraints for debugging
     */
    getFontConstraints(): typeof this.fontSizeConstraints {
        return { ...this.fontSizeConstraints };
    }

    /**
     * Find optimal font size using binary search with word wrapping
     * Ensures text fits within both width and height constraints
     */
    private findOptimalWordWrapFontSize(
        text: string,
        containerDimensions: ContainerDimensions,
        fontStyles: FontStyles,
        maxAllowedFontSize: number
    ): number {
        let lowerBound = this.fontSizeConstraints.min;
        let upperBound = maxAllowedFontSize;
        let optimalFontSize = this.fontSizeConstraints.min;

        while (lowerBound <= upperBound) {
            const fontSize = Math.floor((lowerBound + upperBound) / 2);
            const { width, height } = this.textMeasurer.measureTextWithWordWrap(
                text,
                fontSize,
                containerDimensions.width,
                fontStyles
            );

            const fitsWithinConstraints = width <= containerDimensions.width && 
                                         height <= containerDimensions.height;

            if (fitsWithinConstraints) {
                optimalFontSize = fontSize;
                lowerBound = fontSize + 1;
            } else {
                upperBound = fontSize - 1;
            }
        }

        return optimalFontSize;
    }
}