/**
 * Describes an individual text node and its styling properties
 * 
 * This type captures information about a single DOM text node including its
 * visual styling and structural context. It's used for analyzing and grouping
 * text nodes to identify which ones belong together as a complete headline.
 */
import { DOMTreePathDescriptor } from "./dom-tree-path-descriptor";

export interface TextNodeDescriptor {
    node: Text;
    fontSize: string;
    fontFamily: string;
    textColor: string;
    header: HTMLElement | null;
    domTreePathDescriptor: DOMTreePathDescriptor[];
}