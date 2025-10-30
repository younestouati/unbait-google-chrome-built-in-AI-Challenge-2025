import { getTextNodeDescriptors } from "./get-text-node-descriptors";
import { areDOMTreePathsEqual } from "./are-dom-tree-paths-equal";
import { TextNodeDescriptor } from "../types/text-node-descriptor";

export // Ideas for checks that can be added in the future if needed
// - same background color?
// - overlapping or touching bounding boxes?
// - same block flow?
// - same width of containers?
// - similar font size (within some tolerance)?
function growHeadline(root: HTMLElement, seedTextNode: Text, debug = false): Text[] {
  const textNodeDescriptors = getTextNodeDescriptors(root);

  const seedTextNodeDescriptor = textNodeDescriptors.find(d => d.node === seedTextNode);

  if (!seedTextNodeDescriptor) {
    throw new Error('Could not find seed text node descriptor');
  }

  function shouldBeIncluded(seedTextNodeDescriptor: TextNodeDescriptor, textNodeDescriptor: TextNodeDescriptor): boolean {    
    // Automatically include text node if font family, size, and color all match the seed text node
    if (seedTextNodeDescriptor.fontFamily === textNodeDescriptor.fontFamily
      && seedTextNodeDescriptor.fontSize === textNodeDescriptor.fontSize
      && seedTextNodeDescriptor.textColor === textNodeDescriptor.textColor
    ) {
      return true;
    }

    // Automatically include text node if it has the same header (non-null) as the seed text node
    // e.g. if they are both contained within the same <h3>-node
    if (
      seedTextNodeDescriptor.header !== null
      && seedTextNodeDescriptor.header === textNodeDescriptor.header) {
      return true;
    }

    // Never include text node if it has a different header than the seed text node,
    // e.g. if the seed text node is in a <h3>-node, but the other text node is not
    if (seedTextNodeDescriptor.header !== textNodeDescriptor.header) {
      return false;
    }

    return areDOMTreePathsEqual(seedTextNodeDescriptor.domTreePathDescriptor, textNodeDescriptor.domTreePathDescriptor);
  }

  const headlineTextNodes: Text[] = [];
  const startIndex = textNodeDescriptors.indexOf(seedTextNodeDescriptor);

  // Iterate forwards from the starting node.
  for (let i = startIndex; i < textNodeDescriptors.length; i++) {
    if (shouldBeIncluded(seedTextNodeDescriptor, textNodeDescriptors[i])) {
      headlineTextNodes.push(textNodeDescriptors[i].node);
    } else {
      break;
    }
  }

  // Iterate backwards from the starting node.
  for (let i = startIndex - 1; i >= 0; i--) {
    if (shouldBeIncluded(seedTextNodeDescriptor, textNodeDescriptors[i])) {
      headlineTextNodes.unshift(textNodeDescriptors[i].node);
    } else {
      break;
    }
  }

  return headlineTextNodes;
}