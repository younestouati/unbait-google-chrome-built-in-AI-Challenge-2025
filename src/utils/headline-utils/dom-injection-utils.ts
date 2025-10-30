import { findLatestCommonAncestor } from "../dom-utils/find-latest-common-ancestor";
import { DataAttributeNames } from "../types/data-attribute-names";

/**
 * Mark original text nodes with data attributes so they can be hidden later
 */
export function markOriginalTextNodes(headlineElements: HTMLElement[], dataAttributesNames: DataAttributeNames): void {
    for (const headlineElement of headlineElements) {
        headlineElement.setAttribute(dataAttributesNames.originalContentAttribute, 'true');
    }
}

/**
 * Get the bounding rectangle of a text node for layout calculations
 */
export function getTextNodeBoundingBox(textNode: Text): DOMRect {
    const range = document.createRange();
    range.selectNode(textNode);
    return range.getBoundingClientRect();
}

/**
 * Find the first direct child of ancestor that either is or contains one of the descendants
 * Used to determine the best injection point for AI headlines
 */
function getFirstChildThatIsOrContainsRelevantTextNode(
    ancestor: HTMLElement,
    descendants: Node[]
): HTMLElement | null {
    // Loop through each direct child of the ancestor
    for (const child of ancestor.children) {
        // Check if the child is in the list of descendants
        if (descendants.includes(child as HTMLElement)) {
            return child as HTMLElement;
        }

        // Check if the child is an ancestor to any of the descendants
        for (const descendant of descendants) {
            if (child.contains(descendant)) {
                return child as HTMLElement;
            }
        }
    }

    return null; // Return null if no such element is found
}

/**
 * Find the optimal DOM node to use as injection sibling for AI headline placement
 * 
 * This function determines where in the DOM tree to inject the AI-generated headline
 * by finding the common ancestor of all original text nodes and selecting the
 * appropriate sibling element for injection.
 */
export function findInjectionSiblingNode(textNodes: Node[]): HTMLElement | null {
    const textNodesParentNodes = textNodes.map(textNode => textNode.parentElement!);
    const latestCommonAncestor = findLatestCommonAncestor(textNodesParentNodes) as HTMLElement;

    // Return null if no common ancestor found
    if (!latestCommonAncestor) {
        return null;
    }
    
    // In some cases, the latest common ancestor is one of the text nodes parent nodes. 
    // This typically happens in scenarios like:
    // <h3>
    //     First part
    //     <span>of the headline</span>
    // </h3>
    // In that case, we can just use the common ancestor as the injection sibling node
    if (textNodesParentNodes.includes(latestCommonAncestor)) {
        return latestCommonAncestor;
    }

    // Get the first child of the ancestor that is either a text node or contains a text node. 
    // This allows us to inject the AI generated headline right next to (before) the first text node. 
    // Putting it as close as possible is probably the safest so we don't risk putting it before 
    // - say - an image that is supposed to be placed above the headline
    return getFirstChildThatIsOrContainsRelevantTextNode(latestCommonAncestor, textNodesParentNodes);
}