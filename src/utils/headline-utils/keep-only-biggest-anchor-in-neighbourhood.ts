/**
 * SIAMESE TWIN ANCHORS: HANDLING DUPLICATE LINKS
 *
 * The Problem:
 * News websites often create multiple links to the same article that appear consecutively.
 * Without handling this, we'd inject AI headlines into every duplicate link, creating visual clutter.
 *
 * Two Distinct Cases:
 *
 * Case 1: Siamese Twins
 * Definition: Adjacent links with same URL that are visually connected (same font size, same block flow)
 * Example: <a href="/story">🔥 BREAKING:</a> <a href="/story">Major earthquake hits California</a>
 *
 * Handling:
 * - Process only the biggest twin (gets AI headline + toggle button)
 * - Smaller twins left untouched (no AI processing)
 * - Original state: All twins visible - they're part of one semantic headline
 * - AI state: Hide smaller twins, show AI headline only in the biggest twin (avoids duplicate AI content)
 *
 * Case 2: Regular Duplicates
 * Definition: Adjacent links with same URL that are NOT siamese twins (different fonts/layout)
 * Example: <a href="/story">Apple Announces New iPhone</a> <a href="/story">Continue reading...</a>
 *
 * Handling:
 * - Process only the biggest for AI treatment
 * - Discard the rest completely (no processing, left as-is in both original and AI states)
 * - Rationale: "Continue reading..." is not part of the actual headline content
 *
 * Why This Distinction Matters:
 * - Siamese twins: Semantically connected parts of one headline → process main twin, hide smaller ones during AI display
 * - Regular duplicates: Separate UI elements → process only the main content link, ignore navigation elements
 *
 * Key insight: siamese twins are one headline split across multiple links, while regular duplicates
 * are separate functional elements where only the main content link should get AI treatment.
 */

// Don't use element sizes (getBoundingClientRect) because it's too expensive.
// Just assume all elements are roughly the same size, and use the relative area in DOM order.

import { areInSameBlockFlow } from "../dom-utils/are-in-same-block-flow";
import { findBiggestTextNode } from "../dom-utils/find-biggest-text-node";
import { findSingleTextNode } from "../dom-utils/find-single-text-node";

export interface SiameseTwinRelationship {
  mainTwin: HTMLAnchorElement;
  groupId: string;
  smallerTwins: HTMLAnchorElement[];
}

export interface AnchorProcessingResult {
  retainedAnchors: HTMLAnchorElement[];
  siameseTwinRelationships: SiameseTwinRelationship[];
}

interface SameHrefGroupResult {
  retainedAnchors: HTMLAnchorElement[];
  siameseTwinRelationships: SiameseTwinRelationship[];
}

// Siamese twin links are placed right next to each other in the same block flow, and with the
// same font size. This function does not verify that they have the same href - that is assumed to be
// ensured before calling this function!
function areSiameseTwinAnchors(anchor1: HTMLAnchorElement, anchor2: HTMLAnchorElement) {
    const textNode1 = findSingleTextNode(anchor1);
    const textNode2 = findSingleTextNode(anchor2);

    if (!textNode1 || !textNode2) {
        return false;
    }

    const fontSize1 = window.getComputedStyle(textNode1.parentElement!).fontSize;
    const fontSize2 = window.getComputedStyle(textNode2.parentElement!).fontSize;

    return areInSameBlockFlow(textNode1, textNode2) && fontSize1 === fontSize2;
}

function sortDescendingBySize(array: HTMLAnchorElement[]) {
    const mapped = array.map((item, index) => {
        const biggestTextNode = findBiggestTextNode(item);

        return {
            index: index,
            fontSize: biggestTextNode?.fontSize || 0,
            textLength: biggestTextNode?.node.textContent?.length || 0
        }
    });

    // 2. Sort the mapped array
    mapped.sort((a, b) => {
        // First sort by font size
        if (a.fontSize > b.fontSize) return -1;
        if (a.fontSize < b.fontSize) return 1;

        // If same font size, sort by text length
        if (a.textLength > b.textLength) return -1;
        if (a.textLength < b.textLength) return 1;

        return 0;
    });

    // 3. Produce the new sorted array
    return  mapped.map(el => array[el.index]);
}


/**
 * Filters out duplicate URL anchors that appear adjacent in the provided list.
 * Only retains the largest anchor from each adjacent group with the same href.
 * Returns explicit siamese twin relationships for caller to apply.
 *
 * IMPORTANT: Input anchors must be in DOM order (the order they appear in the document tree).
 * This function relies on this ordering to determine which anchors are "adjacent" in the content flow.
 *
 * Typical use case: News ticker sections where the same article is linked multiple times
 * in sequence with different anchor text (e.g., headline + "Read more" + image link).
 *
 * @param anchors - Array of relevant anchor elements, MUST be sorted in DOM order
 * @returns Object with retained anchors and siamese twin relationships
 */
export function keepOnlyBiggestAnchorInNeighbourhood(anchors: HTMLAnchorElement[]): AnchorProcessingResult {
    const retainedAnchors: HTMLAnchorElement[] = [];
    const siameseTwinRelationships: SiameseTwinRelationship[] = [];

    let i = 0;
    while (i < anchors.length) {
        const currentAnchor = anchors[i];

        // Find all consecutive anchors with the same href
        const sameHrefGroup = [currentAnchor];
        let j = i + 1;

        while (j < anchors.length && anchors[j].href === currentAnchor.href) {
            sameHrefGroup.push(anchors[j]);
            j++;
        }

        if (sameHrefGroup.length === 1) {
            // Single anchor with this href - always retain
            retainedAnchors.push(currentAnchor);
        } else {
            // Multiple consecutive anchors with same href - need to decide what to do
            const groupResult = processSameHrefGroup(sameHrefGroup);
            retainedAnchors.push(...groupResult.retainedAnchors);
            siameseTwinRelationships.push(...groupResult.siameseTwinRelationships);
        }

        // Move to next group
        i = j;
    }

    return { retainedAnchors, siameseTwinRelationships };
}

/**
 * Process a group of consecutive anchors with the same href.
 * Determines if they are siamese twins or should be deduplicated.
 * Returns retained anchors and siamese twin relationships.
 */
function processSameHrefGroup(group: HTMLAnchorElement[]): SameHrefGroupResult {
    const retainedAnchors: HTMLAnchorElement[] = [];
    const siameseTwinRelationships: SiameseTwinRelationship[] = [];

    // Identify siamese twin chains
    const siameseTwinChains: HTMLAnchorElement[][] = [];
    const nonSiameseAnchors: HTMLAnchorElement[] = [];

    // Build chains of consecutive siamese twins
    let currentChain: HTMLAnchorElement[] = [group[0]];

    for (let i = 0; i < group.length - 1; i++) {
        if (areSiameseTwinAnchors(group[i], group[i + 1])) {
            // Add next anchor to current chain
            currentChain.push(group[i + 1]);
        } else {
            // Chain broken - finalize current chain
            if (currentChain.length > 1) {
                siameseTwinChains.push(currentChain);
            } else {
                nonSiameseAnchors.push(currentChain[0]);
            }
            currentChain = [group[i + 1]];
        }
    }

    // Handle the last chain
    if (currentChain.length > 1) {
        siameseTwinChains.push(currentChain);
    } else {
        nonSiameseAnchors.push(currentChain[0]);
    }

    // Process siamese twin chains
    for (const chain of siameseTwinChains) {
        // Find the biggest anchor in the chain
        const sortedChain = sortDescendingBySize(chain);
        const biggest = sortedChain[0];

        // Generate unique siamese twin group ID
        const siameseTwinGroupId = `siamese-group-${Date.now()}-${Math.random().toString(36).substring(2, 11)}`;

        // Create relationship object for caller to apply
        const smallerTwins = chain.filter(anchor => anchor !== biggest);
        siameseTwinRelationships.push({
            mainTwin: biggest,
            groupId: siameseTwinGroupId,
            smallerTwins: smallerTwins
        });

        // Retain only the biggest anchor in the chain (the one that gets processed)
        retainedAnchors.push(biggest);
    }

    // For non-siamese anchors in mixed groups: discard them (don't retain)
    // For pure non-siamese groups: keep only the biggest
    if (siameseTwinChains.length === 0 && nonSiameseAnchors.length > 0) {
        // Pure non-siamese group - keep only the biggest
        const sortedBySize = sortDescendingBySize(nonSiameseAnchors);
        retainedAnchors.push(sortedBySize[0]);
    }

    // ASSUMPTION: If there are siamese twin chains, non-siamese anchors are discarded entirely.
    // This assumes that siamese twins represent the "main headline" and other anchors in the
    // same href group are less important navigation elements. This may not always be correct,
    // but works for most common news website patterns.

    return { retainedAnchors, siameseTwinRelationships };
}