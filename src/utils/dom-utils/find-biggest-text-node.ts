import { BiggestTextNodeDescriptor } from "../types/biggest-text-node-descriptor";
import { isNodeVisible } from "./visibility-utils";
import { getToggleContract } from "../../content-script/toggle-contract-storage";

// Find the biggest text node within a given root node. Used to find the actual headline text within an anchor element
// (often the anchor contains other strings as well, like badges, subtitles, etc.). This is based on the assumption that
// the headline is the most prominent text node, typically indicated by the largest font size.
// This is seems to work well in practice for the vast majority of news sites. To make this more robust, however, we might
// consider using the Prompt API, to identify the headline text node based on content rather than just visual prominence.
export const findBiggestTextNode = (root: Node): BiggestTextNodeDescriptor | null => {
    // Check if this is an anchor with a cached measurement
    if (root instanceof HTMLAnchorElement) {
        const toggleContract = getToggleContract(root);
        if (toggleContract?.cachedOriginalMeasurements?.biggestTextNode) {
            return toggleContract.cachedOriginalMeasurements.biggestTextNode;
        }
    }
    let maxFontSizeNode: Text | null = null;
    let maxFontSize = 0;
    let maxTextLength = 0;
  
    const excludedNodeNames = ["FIGCAPTION", "STYLE", "SCRIPT", "NOSCRIPT", "TEMPLATE", "SVG", "OBJECT", "EMBED", "IFRAME"];

    const traverseTree = (node: Node) => {
      if (node.nodeType === Node.ELEMENT_NODE && !isNodeVisible(node as HTMLElement)) {
        return; // Early exit if the node is an element but not visible
      }

      // Check if the element is one of the excluded types
      if (excludedNodeNames.includes(node.nodeName.toUpperCase())) {
        return; // Early exit if the node is one of the excluded types
      }
  
      if (node.nodeType === Node.TEXT_NODE && node.textContent?.trim() !== '') {
        const parentElement = node.parentElement;
        if (parentElement) {
          const style = window.getComputedStyle(parentElement);
          const fontSize = parseInt(style.fontSize, 10);
          const textLength = node.textContent?.trim().length || 0;
          
          if (fontSize > maxFontSize) {
            // Found a text node with larger font size - this takes priority
            maxFontSize = fontSize;
            maxFontSizeNode = node as Text;
            maxTextLength = textLength;
          } else if (fontSize === maxFontSize) {
            // Same font size - prefer longer text (likely the actual headline vs overlay)
            if (textLength > maxTextLength) {
              maxFontSizeNode = node as Text;
              maxTextLength = textLength;
            }
          }
        }
      }
  
      for (let i = 0; i < node.childNodes.length; i++) {
        traverseTree(node.childNodes[i]);
      }
    };
  
    traverseTree(root);

    return maxFontSizeNode ? {
      node: maxFontSizeNode,
      fontSize: maxFontSize
    } : null;
  };