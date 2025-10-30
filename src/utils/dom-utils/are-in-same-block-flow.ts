const isBlockLevelComputed = (element: Element): boolean => {
    const computedStyle = window.getComputedStyle(element);
    return computedStyle.display === 'block' || computedStyle.display === 'flex' || computedStyle.display === 'grid';
  };
  

const areAdjacentElementSiblings = (element1: Element, element2: Element): boolean => {
  const nextElement = element1.nextElementSibling;
  const prevElement = element1.previousElementSibling;

  return (nextElement === element2) || (prevElement === element2);
};  


export const areInSameBlockFlow = (textNode1: Text, textNode2: Text): boolean => {
  // Find the closest block-level ancestor for each text node
  let closestBlock1: Node | null = textNode1.parentElement;
  let childBelowBlock1 = textNode1 as Node;
  while (closestBlock1 && !isBlockLevelComputed(closestBlock1 as Element)) {
    childBelowBlock1 = closestBlock1;
    closestBlock1 = closestBlock1.parentNode;
  }

  let closestBlock2: Node | null = textNode2.parentElement;
  let childBelowBlock2 = textNode2 as Node;
  while (closestBlock2 && !isBlockLevelComputed(closestBlock2 as Element)) {
    childBelowBlock2 = closestBlock2;
    closestBlock2 = closestBlock2.parentNode;
  }

  if (closestBlock1 !== closestBlock2) return false;

  const _areAdjacentSiblings = areAdjacentElementSiblings(childBelowBlock1 as Element, childBelowBlock2 as Element);

  return _areAdjacentSiblings
};
