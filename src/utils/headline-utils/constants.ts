/**
 * Constants used across headline generation strategies
 */
export const HEADLINE_CONSTANTS = {
    /** Minimum allowed font size to maintain readability */
    MIN_ALLOWED_FONT_SIZE: 14,
    
    /** Minimum allowed line height to maintain readability */
    MIN_ALLOWED_LINE_HEIGHT: 14,
    
    /** When AI headline is this many times longer than original, start scaling font size */
    LENGTH_SCALE_THRESHOLD: 1.5,
} as const;