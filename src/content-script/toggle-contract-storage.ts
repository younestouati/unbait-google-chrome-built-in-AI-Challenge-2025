import { ToggleContract } from '../utils/types/headline-strategy-interfaces';

/**
 * WeakMap storage for toggle contracts associated with anchor elements.
 * Using WeakMap ensures proper garbage collection and prevents memory leaks
 * when anchor elements are removed from the DOM.
 */
const toggleContractStorage = new WeakMap<HTMLAnchorElement, ToggleContract>();

/**
 * Store a toggle contract for an anchor element
 */
export function setToggleContract(anchor: HTMLAnchorElement, contract: ToggleContract): void {
    toggleContractStorage.set(anchor, contract);
}

/**
 * Retrieve a toggle contract for an anchor element
 */
export function getToggleContract(anchor: HTMLAnchorElement): ToggleContract | undefined {
    return toggleContractStorage.get(anchor);
}

/**
 * Check if an anchor has an associated toggle contract
 */
export function hasToggleContract(anchor: HTMLAnchorElement): boolean {
    return toggleContractStorage.has(anchor);
}

/**
 * Remove toggle contract for an anchor element (optional - WeakMap handles cleanup automatically)
 */
export function deleteToggleContract(anchor: HTMLAnchorElement): boolean {
    return toggleContractStorage.delete(anchor);
}

export interface XYOffset {
    x: number;
    y: number;
} 

/**
 * Alignment offset data for positioning toggle buttons and spinners
 */
export interface AlignmentOffsets {
    original: XYOffset;  // Offset when showing original content
    ai: XYOffset;        // Offset when showing AI content
}

/**
 * WeakMap storage for alignment offsets associated with anchor elements.
 * Stores positioning offsets for both original and AI content states.
 */
const alignmentOffsetStorage = new WeakMap<HTMLAnchorElement, AlignmentOffsets>();

/**
 * Store alignment offsets for an anchor element
 */
export function setAlignmentOffsets(anchor: HTMLAnchorElement, offsets: AlignmentOffsets): void {
    alignmentOffsetStorage.set(anchor, offsets);
}

/**
 * Store original alignment offset for an anchor element
 */
export function setOriginalAlignmentOffset(anchor: HTMLAnchorElement, originalOffset: XYOffset): void {
    const existing = alignmentOffsetStorage.get(anchor) || { original: { x: 0, y: 0 }, ai: { x: 0, y: 0 } };
    alignmentOffsetStorage.set(anchor, { ...existing, original: originalOffset });
}

/**
 * Store AI alignment offset for an anchor element
 */
export function setAIAlignmentOffset(anchor: HTMLAnchorElement, aiOffset: XYOffset): void {
    const existing = alignmentOffsetStorage.get(anchor) || { original: { x: 0, y: 0 }, ai: { x: 0, y: 0 } };
    alignmentOffsetStorage.set(anchor, { ...existing, ai: aiOffset });
}

/**
 * Retrieve alignment offsets for an anchor element
 */
export function getAlignmentOffsets(anchor: HTMLAnchorElement): AlignmentOffsets | undefined {
    return alignmentOffsetStorage.get(anchor);
}

/**
 * Check if an anchor has associated alignment offsets
 */
export function hasAlignmentOffsets(anchor: HTMLAnchorElement): boolean {
    return alignmentOffsetStorage.has(anchor);
}

/**
 * Remove alignment offsets for an anchor element (optional - WeakMap handles cleanup automatically)
 */
export function deleteAlignmentOffsets(anchor: HTMLAnchorElement): boolean {
    return alignmentOffsetStorage.delete(anchor);
}