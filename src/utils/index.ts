// HEADLINE UTILS
export { growHeadline } from "./headline-utils/grow-headline";
export { getTextNodeDescriptors } from "./headline-utils/get-text-node-descriptors";
export { areDOMTreePathsEqual } from "./headline-utils/are-dom-tree-paths-equal";
export { fitTextToContainer } from "./headline-utils/fit-text-to-container";
export { TextMeasurementPool } from "./headline-utils/text-measurement-pool";
export { TextMeasurer } from "./headline-utils/text-measurer";
export { BreakdownGenerator } from "./headline-utils/breakdown-generator";
export { LayoutOptimizer } from "./headline-utils/layout-optimizer";
export { FallbackHandler } from "./headline-utils/fallback-handler";
export { breakdownToDOMNode } from "./headline-utils/breakdown-to-dom-node";
export { keepOnlyBiggestAnchorInNeighbourhood } from "./headline-utils/keep-only-biggest-anchor-in-neighbourhood";
export { HeadlineElementGenerator } from "./headline-utils/headline-element-generator";
export { extractHeadlineStylesFromAnchor as extractHeadlineDescriptorFromAnchor } from "./headline-utils/extract-headline-descriptor-from-anchor";

// DOM UTILS
export { isNodeVisible } from './dom-utils/visibility-utils';
export { findBiggestTextNode } from './dom-utils/find-biggest-text-node';
export { findLatestCommonAncestor } from './dom-utils/find-latest-common-ancestor';
export { findSingleTextNode } from './dom-utils/find-single-text-node';
export { wrapTextNodeInSpan } from './dom-utils/wrap-node-in-span';
export { injectStyleTag, removeStyleTag } from './style-tag';
export { areInSameBlockFlow } from './dom-utils/are-in-same-block-flow';

// MISC UTILS
export { ChromeStorageUtility } from './misc-utils/chrome-storage-utility';

// TYPES
export type { HeadlineStyles } from "./types/headline-styles";
export type { Breakdown } from './types/breakdown';
export type { DataAttributeNames } from './types/data-attribute-names';