import { findBiggestTextNode } from "../dom-utils/find-biggest-text-node";
import { findSingleTextNode } from "../dom-utils/find-single-text-node";
import { growHeadline } from "./grow-headline";
import { getToggleContract } from "../../content-script/toggle-contract-storage";

export function getHeadlineTextNodes(anchor: HTMLAnchorElement): Text[] | null {
    // Check if this anchor has cached headline text nodes
    const toggleContract = getToggleContract(anchor);
    if (toggleContract?.cachedOriginalMeasurements?.headlineTextNodes) {
        return toggleContract.cachedOriginalMeasurements.headlineTextNodes;
    }
    let headlineTextNodes: Text[] = [];
    const singleTextNode = findSingleTextNode(anchor);

    if (singleTextNode) {
      headlineTextNodes = [singleTextNode];
    } else {
      const biggestTextNode = findBiggestTextNode(anchor)?.node;

      if (biggestTextNode) {
        headlineTextNodes = growHeadline(anchor, biggestTextNode);
      } else {
        return null;
      }
    }

    return headlineTextNodes;
}