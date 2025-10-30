import { HeadlineStyles } from "../types/headline-styles";
import { getHeadlineTextNodes } from "./get-headline-text-nodes";
import { getHeadlineStyles } from "./get-headline-styles";


export function extractHeadlineStylesFromAnchor(anchor: HTMLAnchorElement): HeadlineStyles | null {
    const headlineTextNodes = getHeadlineTextNodes(anchor);

    if (!headlineTextNodes) {
      return null;
    }

    return getHeadlineStyles(headlineTextNodes);
}