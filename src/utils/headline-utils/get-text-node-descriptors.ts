import { isNodeVisible } from "../dom-utils/visibility-utils";
import { DOMTreePathDescriptor } from "../types/dom-tree-path-descriptor";
import { TextNodeDescriptor } from "../types/text-node-descriptor";

export function getTextNodeDescriptors(root: Node): TextNodeDescriptor[] {
    const descriptors: TextNodeDescriptor[] = [];
    const commonInlineElements = new Set(['STRONG', 'EM', 'I', 'SPAN', 'ABBR', 'ACRONYM', 'B', 'BIG', 'CITE', 'CODE', 'LABEL', 'Q', 'SMALL', 'SUB', 'SUP', 'TIME', 'TT', 'VAR']);
    
    const excludedNodeNames = ["FIGCAPTION", "STYLE", "SCRIPT", "NOSCRIPT", "TEMPLATE", "SVG", "OBJECT", "EMBED", "IFRAME"];


    function walk(node: Node, headerAncestor: HTMLElement | null, path: DOMTreePathDescriptor[]) {
      // Skip comment nodes early
      if (node.nodeType === Node.COMMENT_NODE) {
        return;
      }

      // Check if the element is one of the excluded types
      if (excludedNodeNames.includes(node.nodeName.toUpperCase())) {
        return; // Early exit if the node is one of the excluded types
      }

      // Only check visibility for Element nodes, skip for Text nodes
      if (node.nodeType === Node.ELEMENT_NODE && !isNodeVisible(node as HTMLElement)) {
        return;
      }

      if (node.nodeType === Node.TEXT_NODE && node.textContent && node.textContent.trim() !== '') {
        const textNode = node as Text;
        const parentElement = textNode.parentElement;
        if (parentElement) {
          const style = getComputedStyle(parentElement);
           
          descriptors.push({
            node: textNode,
            fontSize: style.fontSize,
            fontFamily: style.fontFamily,
            textColor: style.color,
            header: headerAncestor,
            domTreePathDescriptor: [...path]
          });
        }
      } else if (node.nodeType === Node.ELEMENT_NODE) {
        const element = node as HTMLElement;
        let newHeaderAncestor = headerAncestor;
        const newPath = [...path];
  
        if (/^H[1-6]$/i.test(element.tagName)) {
          newHeaderAncestor = element;
        }
  
        if (!commonInlineElements.has(element.tagName)) {
          newPath.push({
            tagName: element.tagName,
            classes: Array.from(element.classList)
          });
        }
  
        for (const child of Array.from(node.childNodes)) {
          walk(child, newHeaderAncestor, newPath);
        }
      }
    }
  
    walk(root, null, []);
    return descriptors;
  }
  