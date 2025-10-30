import { isNodeVisible } from "./visibility-utils";

export function findSingleTextNode(root: Node): Text | null {
    let textNodeCount = 0;
    let textNode: Text | null = null;
  
    // List of node names to exclude
    const excludedNodeNames = ["FIGCAPTION", "STYLE", "SCRIPT", "NOSCRIPT", "TEMPLATE", "SVG", "OBJECT", "EMBED", "IFRAME"];
  
    function traverse(node: Node) {
      if (textNodeCount > 1) return;  // Early exit if more than one text node is found
  
      // Check if the element is one of the excluded types
      if (excludedNodeNames.includes(node.nodeName.toUpperCase())) {
        return; // Early exit if the node is one of the excluded types
      }
  
      // Check if the node is an element and invisible
      if (node.nodeType === Node.ELEMENT_NODE && !isNodeVisible(node as HTMLElement)) {
        return; // Early exit if the node is an element but not visible
      }
  
      if (node.nodeType === Node.TEXT_NODE && node.textContent?.trim() !== '') {
        textNodeCount++;
        textNode = node as Text;
      }
  
      for (let i = 0; i < node.childNodes.length; i++) {
        traverse(node.childNodes[i]);
      }
    }
  
    traverse(root);
  
    return textNodeCount === 1 ? textNode : null;
}