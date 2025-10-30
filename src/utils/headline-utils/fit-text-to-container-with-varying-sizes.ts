// This script is designed to fit a given text inside a specified container, such that the text utilizes the
// available space optimally. It generates different text breakdowns (e.g., single-line, two-line, three-line, or - for tall containers - four-line),
// calculates the aspect ratio of these breakdowns, and selects the one that best fits the container. If the best breakdown
// doesn't fit the container, the script will attempt to adjust the font size, and if that is not possible, it will use a
// fallback approach that allows word wrapping.

import { Breakdown } from "../types/breakdown";
import { TextMeasurer } from "./text-measurer";
import { BreakdownGenerator } from "./breakdown-generator";
import { LayoutOptimizer } from "./layout-optimizer";
import { FallbackHandler } from "./fallback-handler";
import { 
    MAXIMUM_FONT_SIZE_PX, 
    MINIMUM_FONT_SIZE_PX, 
    MINIMUM_FALLBACK_FONT_SIZE_PX,
    FitTextOptions, 
    validateFitTextOptions 
} from "./fit-text-shared";


// Layout balance constraints for tabloid-style headline integration
const MAX_LINE_LENGTH_IMBALANCE_RATIO = 10; // Prevents one line from being dramatically longer than others
const MAX_FONT_SIZE_VARIATION_RATIO = 1.7;     // Maintains visual consistency across headline lines
const MAX_FONT_SIZE_VARIATION_RATIO_TALL_CONTAINER = 1.3; // Allows less font size variation in tall containers, beause more lines are permitted, and it easily looks messy

const DEFAULT_MAX_LINES = 3; // Default maximum number of lines to generate for tabloid-style headlines
const DEFAULT_MAX_LINES_TALL_CONTAINER = 4; // Default maximum number of lines for tall containers


export function fitTextToContainerWithVaryingSizes(options: FitTextOptions): Breakdown {
    validateFitTextOptions(options);
    
    const { fontStyles, containerDimensions, text } = options;
    const isTallContainer = containerDimensions.height > containerDimensions.width * 0.7;

    let maxLines = DEFAULT_MAX_LINES
    let maxFontSizeVaritionRatio = MAX_FONT_SIZE_VARIATION_RATIO;

    if (isTallContainer) {
        maxLines = DEFAULT_MAX_LINES_TALL_CONTAINER;
        maxFontSizeVaritionRatio = MAX_FONT_SIZE_VARIATION_RATIO_TALL_CONTAINER;
    }

    // Create the specialized services for text layout optimization
    const textMeasurer = new TextMeasurer();
    const breakdownGenerator = new BreakdownGenerator(
        MAX_LINE_LENGTH_IMBALANCE_RATIO,
        maxLines
    );
    const layoutOptimizer = new LayoutOptimizer(
        textMeasurer,
        MINIMUM_FONT_SIZE_PX,
        MAXIMUM_FONT_SIZE_PX,
        maxFontSizeVaritionRatio
    );
    const fallbackHandler = new FallbackHandler(
        textMeasurer,
        MINIMUM_FALLBACK_FONT_SIZE_PX,
        MAXIMUM_FONT_SIZE_PX
    );

    try {
        // Generate all possible text breakdowns
        const textBreakdowns = breakdownGenerator.generateBreakdowns(text);
        
        let bestBreakdown = layoutOptimizer.findOptimalLayout(
            textBreakdowns,
            text,
            containerDimensions,
            fontStyles
        );

        // Check if the layout fits within container constraints (findOptimalLayout only ensures that the text isn't wider than the container,
        // it could be taller...)
        const doesFit = layoutOptimizer.doesLayoutFitContainer(containerDimensions, bestBreakdown);

        if (!doesFit) {
            // Try to fix by font reduction if reasonable
            if (layoutOptimizer.canLayoutBeFixedByFontReduction(containerDimensions, bestBreakdown)) {
                try {
                    bestBreakdown = layoutOptimizer.fixLayoutByFontReduction(
                        containerDimensions, 
                        bestBreakdown, 
                        fontStyles
                    );
                } catch (e) {
                    // If fixing fails, use fallback approach
                    bestBreakdown = fallbackHandler.createFallbackLayout(
                        containerDimensions, 
                        text, 
                        fontStyles
                    );
                }
            } else {
                // Use fallback approach for excessive overflow
                bestBreakdown = fallbackHandler.createFallbackLayout(
                    containerDimensions, 
                    text, 
                    fontStyles
                );
            }
        }

        return bestBreakdown;
    } finally {
        textMeasurer.cleanup();
    }
}
