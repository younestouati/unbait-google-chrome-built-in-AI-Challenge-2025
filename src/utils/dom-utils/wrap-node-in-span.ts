export function wrapTextNodeInSpan(textNode: Text): HTMLSpanElement {
    const parentElement = textNode.parentNode;
    if (!parentElement) {
      throw new Error('Text node has no parent element');
    }
  
    const span = document.createElement('span');
    parentElement.replaceChild(span, textNode);
    span.appendChild(textNode);

    return span;
}