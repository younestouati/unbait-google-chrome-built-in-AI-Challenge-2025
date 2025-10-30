export function findLatestCommonAncestor(nodes: Node[]): Node | null {
    if (nodes.length === 0) return null;
  
    let currentAncestor: Node | null = nodes[0];
  
    while (currentAncestor) {
      if (nodes.every(node => currentAncestor?.contains(node))) {
        return currentAncestor;
      }
      currentAncestor = currentAncestor.parentNode;
    }
  
    return null;
}