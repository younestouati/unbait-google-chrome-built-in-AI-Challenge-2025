import { FontStyles } from "./font-styles";

export interface Breakdown {
    aspectRatio: number;
    aspectRatioDifference: number;
    substrings: string[];
    totalHeight: number;
    largestWidth: number;
    fontSizes: number[];
    isFixed?: boolean;
    isFallback?: boolean;
    allowWordWrap?: boolean;
    fontStyles: FontStyles;
}