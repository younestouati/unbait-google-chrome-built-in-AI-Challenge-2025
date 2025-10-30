// Shared utilities and constants for text fitting functions

import { FontStyles } from "../types/font-styles";

// Shared constants
export const MAXIMUM_FONT_SIZE_PX = 320;     // Upper bound to prevent oversized text  
export const MINIMUM_FONT_SIZE_PX = 16;      // Lower bound to maintain readability
export const MINIMUM_FALLBACK_FONT_SIZE_PX = 12; // Fallback font size for extreme cases

// Shared interfaces
export interface FitTextOptions {
    fontStyles: FontStyles;
    containerDimensions: { width: number, height: number };
    text: string;
}

/**
 * Validate font styles object for essential properties
 */
export function validateFontStyles(fontStyles: FontStyles): void {
    if (!fontStyles?.family?.trim()) {
        throw new Error('FitTextToContainer: fontStyles.family is required for accurate text measurement');
    }
}

/**
 * Validate basic fit text options
 */
export function validateFitTextOptions(options: FitTextOptions): void {
    if (!options?.text?.trim() || !options.containerDimensions || !options.fontStyles) {
        throw new Error('FitTextToContainer: Missing required parameters (text, containerDimensions, fontStyles)');
    }

    if (options.containerDimensions.width <= 0 || options.containerDimensions.height <= 0) {
        throw new Error('FitTextToContainer: Container dimensions must be positive');
    }

    validateFontStyles(options.fontStyles);
}