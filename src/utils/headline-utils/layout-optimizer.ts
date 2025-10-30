import { Breakdown } from "../types/breakdown";
import { FontStyles } from "../types/font-styles";
import { TextMeasurer } from "./text-measurer";

/**
 * Layout metrics calculated for a text breakdown
 * Internal type for optimization calculations
 */
interface LayoutMetrics {
    aspectRatio: number;
    substrings: string[];
    totalHeight: number;
    largestWidth: number;
    fontSizes: number[];
}

/**
 * Container dimensions for layout calculations
 */
interface ContainerDimensions {
    width: number;
    height: number;
}

/**
 * Optimizes text layouts for tabloid-style headline integration
 * 
 * Handles the complex logic of finding optimal font sizes, calculating
 * aspect ratios, and selecting the best layout match for seamless
 * integration with existing website designs.
 */
export class LayoutOptimizer {
    private textMeasurer: TextMeasurer;
    private aspectRatioCache: Record<string, { fontSize: number; width: number; height: number }>;
    private fontSizeConstraints: {
        min: number;
        max: number;
        maxVariationRatio: number;
    };

    /**
     * @param textMeasurer - TextMeasurer instance for DOM operations
     * @param minFontSize - Minimum allowed font size (default: 16px)
     * @param maxFontSize - Maximum allowed font size (default: 320px)  
     * @param maxFontVariationRatio - Maximum ratio between largest and smallest font in layout (default: 3)
     */
    constructor(
        textMeasurer: TextMeasurer,
        minFontSize = 16,
        maxFontSize = 320,
        maxFontVariationRatio = 3
    ) {
        this.textMeasurer = textMeasurer;
        this.aspectRatioCache = {};
        this.fontSizeConstraints = {
            min: minFontSize,
            max: maxFontSize,
            maxVariationRatio: maxFontVariationRatio
        };
    }

    /**
     * Find the best text breakdown for tabloid-style headline integration
     * Evaluates all possible line arrangements and selects the one that best
     * matches the container's aspect ratio for seamless visual integration
     */
    findOptimalLayout(
        textBreakdowns: string[][],
        text: string,
        containerDimensions: ContainerDimensions,
        fontStyles: FontStyles
    ): Breakdown {
        if (textBreakdowns.length === 0) {
            throw new Error('LayoutOptimizer: textBreakdowns cannot be empty');
        }

        const containerAspectRatio = containerDimensions.width / containerDimensions.height;
        
        // Calculate layout metrics for each breakdown possibility
        const layoutMetricsList = textBreakdowns.map((breakdown) => 
            this.calculateLayoutMetricsForBreakdown(containerDimensions, breakdown, fontStyles)
        );
        
        // Enrich layout data with metadata and find best aspect ratio match
        const breakdownCandidates = layoutMetricsList.map((layoutMetrics) => 
            this.enrichLayoutDataWithMetadata(text, layoutMetrics, containerAspectRatio, fontStyles)
        );
        
        // Ideally we want to avoid layouts that are too short in height compared to container
        const breakdownCandidatesWithSufficientHeight = breakdownCandidates.filter(b => b.totalHeight > containerDimensions.height * 0.25);

        // If we have candidates that are sufficiently tall, prefer those, otherwise consider all
        const breakdownCandidatesToConsider = breakdownCandidatesWithSufficientHeight.length > 0 ? breakdownCandidatesWithSufficientHeight : breakdownCandidates;

        // Sort by aspect ratio difference and return the best match
        const bestBreakdowns = breakdownCandidatesToConsider
            .sort((a, b) => a.aspectRatioDifference - b.aspectRatioDifference);

        return bestBreakdowns[0];
    }

    /**
     * Check if a breakdown fits within container dimensions
     * Essential validation for tabloid headline integration
     */
    doesLayoutFitContainer(
        containerDimensions: ContainerDimensions, 
        breakdown: Breakdown
    ): boolean {
        return (breakdown.totalHeight <= containerDimensions.height) && 
               (breakdown.largestWidth <= containerDimensions.width);
    }

    /**
     * Analyze how a breakdown fits relative to its container
     * Provides detailed overflow metrics for layout decision making
     */
    analyzeLayoutFit(containerDimensions: ContainerDimensions, breakdown: Breakdown) {
        const widthOverflow = Math.max(0, breakdown.largestWidth - containerDimensions.width);
        const heightOverflow = Math.max(0, breakdown.totalHeight - containerDimensions.height);
        
        return {
            doesFit: this.doesLayoutFitContainer(containerDimensions, breakdown),
            widthOverflow,
            heightOverflow,
            widthPercentageOverflow: widthOverflow > 0 
                ? ((breakdown.largestWidth / containerDimensions.width) - 1) * 100 
                : 0,
            heightPercentageOverflow: heightOverflow > 0 
                ? ((breakdown.totalHeight / containerDimensions.height) - 1) * 100 
                : 0,
        };
    }

    /**
     * Determine if an oversized breakdown can be fixed by font size reduction
     * Uses configurable overflow thresholds and minimum font size constraints
     */
    canLayoutBeFixedByFontReduction(
        containerDimensions: ContainerDimensions, 
        breakdown: Breakdown,
        maxOverflowPercentage = 35
    ): boolean {
        const fitAnalysis = this.analyzeLayoutFit(containerDimensions, breakdown);
        const hasReasonableOverflow = fitAnalysis.widthPercentageOverflow <= maxOverflowPercentage && 
                                     fitAnalysis.heightPercentageOverflow <= maxOverflowPercentage;
        const hasFontSizeHeadroom = breakdown.fontSizes.every((fontSize) => fontSize > this.fontSizeConstraints.min);

        return hasReasonableOverflow && hasFontSizeHeadroom;
    }

    /**
     * Attempt to fix an oversized breakdown by reducing font sizes
     * Iteratively reduces font sizes until layout fits or minimum size is reached
     */
    fixLayoutByFontReduction(
        containerDimensions: ContainerDimensions,
        breakdown: Breakdown,
        fontStyles: FontStyles
    ): Breakdown {
        let fixedBreakdown = { ...breakdown, isFixed: true };

        while (!this.doesLayoutFitContainer(containerDimensions, fixedBreakdown)) {
            const newFontSizes = fixedBreakdown.fontSizes.map((fontSize) => fontSize - 1);

            // Check if we've reached minimum font size
            if (newFontSizes.some((f) => f < this.fontSizeConstraints.min)) {
                throw new Error('Could not fix breakdown - minimum font size reached');
            }

            // Recalculate dimensions with new font sizes
            const { totalHeight, largestWidth } = this.textMeasurer.measureMultipleSubstrings(
                fixedBreakdown.substrings,
                newFontSizes,
                fontStyles
            );

            fixedBreakdown = {
                ...fixedBreakdown,
                totalHeight,
                largestWidth,
                fontSizes: newFontSizes
            };
        }

        return fixedBreakdown;
    }

    /**
     * Clear the aspect ratio cache
     * Useful when font styles change or memory management is needed
     */
    clearCache(): void {
        this.aspectRatioCache = {};
    }

    /**
     * Get cache size for monitoring
     */
    getCacheSize(): number {
        return Object.keys(this.aspectRatioCache).length;
    }

    /**
     * Get current font size constraints
     */
    getFontConstraints(): typeof this.fontSizeConstraints {
        return { ...this.fontSizeConstraints };
    }

    /**
     * Calculate comprehensive layout metrics for a text breakdown
     * Core function for tabloid-style headline optimization - determines
     * optimal font sizes for each line to achieve visual balance
     */
    private calculateLayoutMetricsForBreakdown(
        containerDimensions: ContainerDimensions, 
        substrings: string[], 
        fontStyles: FontStyles
    ): LayoutMetrics {
        // Initialize layout metrics tracking
        const layoutMetrics = {
            totalHeight: 0,
            largestWidth: 0,
            maxFontSize: 0,
            minFontSize: Infinity
        };

        // Calculate optimal font size for each substring
        const fontSizes = substrings.map((substring) => {
            const cacheKey = `${substring}-${containerDimensions.width}`;
            
            // Check cache first for performance
            if (this.aspectRatioCache[cacheKey]) {
                const { fontSize, width, height } = this.aspectRatioCache[cacheKey];
                this.updateLayoutMetrics(layoutMetrics, fontSize, width, height);
                return fontSize;
            }

            // Calculate optimal font size for this substring
            const fontSize = this.textMeasurer.findOptimalFontSize(
                substring, 
                containerDimensions.width, 
                fontStyles,
                this.fontSizeConstraints.min,
                this.fontSizeConstraints.max
            );

            // Get final dimensions at optimal font size
            const { width, height } = this.textMeasurer.calculateSubstringDimensions(
                substring, 
                fontSize, 
                fontStyles
            );

            // Update running metrics and cache the result
            this.updateLayoutMetrics(layoutMetrics, fontSize, width, height);
            this.aspectRatioCache[cacheKey] = { fontSize, width, height };

            return fontSize;
        });

        // Calculate final aspect ratio, rejecting layouts with excessive font size variation
        const fontSizeRatio = layoutMetrics.maxFontSize / layoutMetrics.minFontSize;
        const aspectRatio = (fontSizeRatio > this.fontSizeConstraints.maxVariationRatio) 
            ? Infinity 
            : containerDimensions.width / layoutMetrics.totalHeight;

        return {
            aspectRatio,
            substrings,
            totalHeight: layoutMetrics.totalHeight,
            largestWidth: layoutMetrics.largestWidth,
            fontSizes
        };
    }

    /**
     * Update running totals and extremes during breakdown calculation
     * Tracks the metrics needed for aspect ratio and layout validation
     */
    private updateLayoutMetrics(
        metrics: {
            totalHeight: number;
            largestWidth: number;
            maxFontSize: number;
            minFontSize: number;
        },
        fontSize: number,
        width: number,
        height: number
    ): void {
        metrics.totalHeight += height;
        metrics.largestWidth = Math.max(metrics.largestWidth, width);
        metrics.maxFontSize = Math.max(metrics.maxFontSize, fontSize);
        metrics.minFontSize = Math.min(metrics.minFontSize, fontSize);
    }

    /**
     * Enrich layout data with metadata needed for decision making
     * Adds aspect ratio difference and other decision-making metadata
     * to the calculated layout metrics
     */
    private enrichLayoutDataWithMetadata(
        text: string,
        layoutMetrics: LayoutMetrics,
        containerAspectRatio: number,
        fontStyles: FontStyles
    ): Breakdown {
        return {
            text,
            substrings: layoutMetrics.substrings,
            aspectRatioDifference: Math.abs(containerAspectRatio - layoutMetrics.aspectRatio),
            fontSizes: layoutMetrics.fontSizes,
            totalHeight: layoutMetrics.totalHeight,
            largestWidth: layoutMetrics.largestWidth,
            aspectRatio: layoutMetrics.aspectRatio,
            fontStyles
        } as Breakdown;
    }
}