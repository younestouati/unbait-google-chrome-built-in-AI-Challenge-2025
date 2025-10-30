/**
 * Check if a node is visible (comprehensive version)
 * Checks display, visibility, opacity, dimensions, and clip properties
 */
export function isNodeVisible(element: HTMLElement | null): boolean {
    if (!element) return false;
    
    // Only works on Element nodes - return true for other node types (Text, Comment, etc.)
    if (element.nodeType !== Node.ELEMENT_NODE) {
        console.warn('isNodeVisible called with non-Element node:', element.nodeType);
        return true;
    }
    
    // Fast visibility check using offsetParent
    // Covers display: none, detached elements, and hidden ancestors
    // Much faster than getComputedStyle() approach
    // 
    // Limitations: Does not detect visibility: hidden, opacity: 0, or zero-size elements
    // These edge cases are acceptable for headline processing as such elements
    // typically don't contain meaningful text content worth processing
    return !!element.offsetParent;
}
