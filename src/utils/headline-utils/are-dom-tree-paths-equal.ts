import { DOMTreePathDescriptor } from "../types/dom-tree-path-descriptor";

export function areDOMTreePathsEqual(path1: DOMTreePathDescriptor[], path2: DOMTreePathDescriptor[]): boolean {
    if (path1.length !== path2.length) {
      return false;
    }
  
    for (let i = 0; i < path1.length; i++) {
      const desc1 = path1[i];
      const desc2 = path2[i];
  
      if (desc1.tagName !== desc2.tagName) {
        return false;
      }
  
      if (desc1.classes.length !== desc2.classes.length) {
        return false;
      }
  
      const sortedClasses1 = [...desc1.classes].sort();
      const sortedClasses2 = [...desc2.classes].sort();
  
      for (let j = 0; j < sortedClasses1.length; j++) {
        if (sortedClasses1[j] !== sortedClasses2[j]) {
          return false;
        }
      }
    }
  
    return true;
}
  