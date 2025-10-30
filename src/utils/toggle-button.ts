import { DATA_ATTRIBUTES, SPINNER_BUTTON_SIZES } from "../content-script/constants";
import { getToggleContract, getAlignmentOffsets, XYOffset } from "../content-script/toggle-contract-storage";

/**
 * Determine toggle button size based on container dimensions
 * Small button (20x20) for smaller containers, large button (24x24) for larger containers
 */
export function getButtonSize(containerDimensions?: { width: number; height: number }): 'small' | 'large' {
    if (!containerDimensions) {
        return 'large'; // Default fallback
    }
    
    const isWideEnough = containerDimensions.width >= 300;
    const isTallEnough = containerDimensions.height >= 130;
    const isLargeEnough = isWideEnough && isTallEnough;

    return isLargeEnough ? 'large' : 'small';
}

/**
 * Find the nearest common offset ancestor between two elements
 */
function findCommonOffsetAncestor(element1: HTMLElement, element2: HTMLElement): HTMLElement | null {
    // Build offset ancestor chain for element1
    const chain1: HTMLElement[] = [];
    let current1: HTMLElement | null = element1;
    while (current1) {
        chain1.push(current1);
        current1 = current1.offsetParent as HTMLElement;
    }

    // Build offset ancestor chain for element2 and find first common element
    let current2: HTMLElement | null = element2;
    while (current2) {
        if (chain1.includes(current2)) {
            return current2; // Found nearest common ancestor
        }
        current2 = current2.offsetParent as HTMLElement;
    }

    return null; // No common offset ancestor found
}

/**
 * Calculate position of element relative to a given ancestor
 */
function calculateRelativePosition(element: HTMLElement, ancestor: HTMLElement): { left: number; width: number } {
    let left = 0;
    let current: HTMLElement | null = element;

    // Accumulate offset positions up to the ancestor
    while (current && current !== ancestor) {
        left += current.offsetLeft;
        current = current.offsetParent as HTMLElement;
    }

    return {
        left,
        width: element.offsetWidth
    };
}

/**
 * Calculate alignment offset for toggle button and spinner. The base position in at the upper right corner of the text node.
 * 
 * However, if we estimate that there is room for it, we add a bit of spacing between the text node and the button (50% of button width).
 * 
 * If there is less space, we will center the button in the available space between the right edge of the text node and the right edge of the anchor.
 *
 * Finally, if there isn't enough space to fit the button at all, we will center it on the top/right edge of the text node, meaning
 * it may slightly overlap with the text and will protrude outside the anchor.
 */
export function calculateAlignmentOffset(anchor: HTMLAnchorElement, textNodeParent: HTMLElement, buttonSize: 'small' | 'large'): { x: number; y: number } {
    const buttonSizePx = buttonSize === 'small' ? SPINNER_BUTTON_SIZES.small : SPINNER_BUTTON_SIZES.large;

    // Note: Current implementation aligns buttons to text position.
    // Future enhancement: Snap buttons to upper-right corner of anchor in list contexts
    // (detected via <li> ancestry or sibling link analysis) to improve vertical alignment.

    try {
        // Find nearest common offset ancestor
        const commonAncestor = findCommonOffsetAncestor(anchor, textNodeParent);
        
        if (!commonAncestor) {
            // No common offset ancestor found - fall back to default positioning
            return { x: 0 - buttonSizePx / 2, y: 0 - buttonSizePx / 2 };
        }

        // Calculate positions relative to common ancestor
        const anchorPos = calculateRelativePosition(anchor, commonAncestor);
        const textNodePos = calculateRelativePosition(textNodeParent, commonAncestor);

        // Calculate right edges
        const anchorRightEdge = anchorPos.left + anchorPos.width;
        const textNodeRightEdge = textNodePos.left + textNodePos.width;

        // Calculate available space between text node and anchor right edge
        const availableSpaceHorizontal = anchorRightEdge - textNodeRightEdge;

        if (availableSpaceHorizontal >= buttonSizePx * 2) {
            // Plenty of space - add margin (50% of button width)
            return { x: buttonSizePx / 2, y: 0 - buttonSizePx / 2 };
        } else if (availableSpaceHorizontal > buttonSizePx) {
            // Some space - center button in available space
            return { x: (availableSpaceHorizontal - buttonSizePx) / 2, y: 0 - buttonSizePx / 2 };
        } else {
            // Not enough space - center button on right edge of text node
            return { x: 0 - buttonSizePx / 2, y: 0 - buttonSizePx / 2 };
        }

    } catch (error) {
        console.warn('Failed to calculate alignment offset:', error);
        // Fall back to default positioning
        return { x: 0 - buttonSizePx / 2, y: 0 - buttonSizePx / 2 };
    }
}

export function createToggleButton(
    callback: () => void, 
    cssAnchorName: string, 
    size: 'small' | 'large' = 'large', 
    alignmentOffset: XYOffset = { x: 0, y: 0 }
): HTMLButtonElement {
    const toggleButton = document.createElement('button');
    toggleButton.addEventListener('click', (e) => {
        e.preventDefault();
        callback();
      });
    
    // Set data attribute to apply base styles via CSS
    toggleButton.setAttribute('data-unbait-toggle-button', 'true');
    toggleButton.setAttribute('data-anchor-id', cssAnchorName);

    toggleButton.style.transform = `translate(${alignmentOffset.x}px, ${alignmentOffset.y}px) translate(0%,100%)`;
    toggleButton.style.width = size === 'small' ? `${SPINNER_BUTTON_SIZES.small}px` : `${SPINNER_BUTTON_SIZES.large}px`;
    toggleButton.style.height = size === 'small' ? `${SPINNER_BUTTON_SIZES.small}px` : `${SPINNER_BUTTON_SIZES.large}px`;

    return toggleButton;
}

export function hasToggleButton(container: Element) {
    return container.querySelector('[data-unbait-toggle-button]');
}

export function showToggleButtonAsOn(anchor: HTMLAnchorElement) {
    const cssAnchorName = anchor.getAttribute(DATA_ATTRIBUTES.CSS_ANCHOR_NAME);
    const toggleButton = (anchor.parentElement as HTMLElement).querySelector(`[${DATA_ATTRIBUTES.TOGGLE_BUTTON}][data-anchor-id="${cssAnchorName}"]`) as HTMLElement;

    if (!toggleButton) {
      return;
    }

    // Get toggle contract to determine correct anchor name
    const toggleContract = getToggleContract(anchor);

    if (!toggleContract?.cssAnchorNames?.showingAI) {
        console.warn('Toggle button or toggle contract missing necessary properties');
        return;
    }

    const anchorName = toggleContract?.cssAnchorNames?.showingAI;
  
    // Use CSS classes for clean state management - all styling handled by CSS
    toggleButton.classList.remove('unbait-toggle-off');
    toggleButton.classList.add('unbait-toggle-on');
    toggleButton.style.setProperty("position-anchor", anchorName);
    
    // Apply alignment offset for AI content
    const alignmentOffsets = getAlignmentOffsets(anchor);
    const alignmentOffset = alignmentOffsets?.ai || { x: 0, y: 0 };
    toggleButton.style.transform = `translate(${alignmentOffset.x}px, ${alignmentOffset.y}px) translate(0,100%)`;

    toggleButton.setAttribute('title', chrome.i18n.getMessage('toggleButtonTooltipOn') || 'Click to see the original headline');
}

export function showToggleButtonAsOff(anchor: HTMLAnchorElement) {
    const cssAnchorName = anchor.getAttribute(DATA_ATTRIBUTES.CSS_ANCHOR_NAME);
    const toggleButton = (anchor.parentElement as HTMLElement).querySelector(`[${DATA_ATTRIBUTES.TOGGLE_BUTTON}][data-anchor-id="${cssAnchorName}"]`) as HTMLElement;

    if (!toggleButton) {
        return;
    }  

    // Get toggle contract to determine correct anchor name
    const toggleContract = getToggleContract(anchor);

    if (!toggleContract?.cssAnchorNames?.showingOriginal) {
        console.warn('Toggle button or toggle contract missing necessary properties');
        return;
    }

    const anchorName = toggleContract?.cssAnchorNames?.showingOriginal;

    // Use CSS classes for clean state management - all styling handled by CSS
    toggleButton.classList.remove('unbait-toggle-on');
    toggleButton.classList.add('unbait-toggle-off');
    toggleButton.style.setProperty("position-anchor", anchorName);
    
    // Apply alignment offset for original content
    const alignmentOffsets = getAlignmentOffsets(anchor);
    const alignmentOffset = alignmentOffsets?.original || { x: 0, y: 0 };
    toggleButton.style.transform = `translate(${alignmentOffset.x}px, ${alignmentOffset.y}px) translate(0,100%)`;

    toggleButton.setAttribute('title', chrome.i18n.getMessage('toggleButtonTooltipOff') || 'Click to see the AI generated headline');
}
