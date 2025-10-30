/**
 * Options for styling the wrapper element
 */
export interface WrapSubstringOptions {
  tagName?: string;
  styles?: Record<string, string>;
  className?: string;
  attributes?: Record<string, string>;
}

/**
 * Wraps the first occurrence of a substring within a root node's text content
 * with a specified element and styling.
 * 
 * @param rootNode - The root element to search within
 * @param substring - The substring to find and wrap
 * @param options - Styling and element options for the wrapper
 * @returns true if the substring was found and wrapped, false otherwise
 */
export function wrapSubstring(
  rootNode: HTMLElement, 
  substring: string, 
  options: WrapSubstringOptions = {}
): boolean {
  if (!substring || !rootNode) {
    return false;
  }

  const {
    tagName = 'span',
    styles = {},
    className,
    attributes = {}
  } = options;

  // Find all text nodes within the root node
  const walker = document.createTreeWalker(
    rootNode,
    NodeFilter.SHOW_TEXT,
    null,
    false
  );

  const textNodes: Text[] = [];
  let node;
  while ((node = walker.nextNode())) {
    textNodes.push(node as Text);
  }

  // Search for the substring in text nodes
  for (const textNode of textNodes) {
    const text = textNode.textContent || '';
    const substringIndex = text.indexOf(substring);
    
    if (substringIndex !== -1) {
      // Split the text node around the substring
      const beforeText = text.substring(0, substringIndex);
      const substringText = text.substring(substringIndex, substringIndex + substring.length);
      const afterText = text.substring(substringIndex + substring.length);

      // Create the wrapper element
      const wrapperElement = document.createElement(tagName);
      wrapperElement.textContent = substringText;

      // Apply styles
      Object.entries(styles).forEach(([property, value]) => {
        wrapperElement.style.setProperty(property, value);
      });

      // Apply className if provided
      if (className) {
        wrapperElement.className = className;
      }

      // Apply attributes if provided
      Object.entries(attributes).forEach(([attr, value]) => {
        wrapperElement.setAttribute(attr, value);
      });

      // Replace the original text node with the split content
      const parent = textNode.parentNode;
      if (parent) {
        if (beforeText) {
          parent.insertBefore(document.createTextNode(beforeText), textNode);
        }
        parent.insertBefore(wrapperElement, textNode);
        if (afterText) {
          parent.insertBefore(document.createTextNode(afterText), textNode);
        }
        parent.removeChild(textNode);
      }

      return true; // Successfully wrapped
    }
  }

  return false; // Substring not found
}