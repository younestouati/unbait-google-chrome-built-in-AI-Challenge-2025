import { Breakdown } from "../types/breakdown";

export function breakdownToDOMNode(breakdown: Breakdown) {
    const containerNode = document.createElement('div');

    containerNode.style.lineHeight = "1";

    breakdown.substrings.forEach((substring, index) => {
        const div = document.createElement('div');
        div.style.fontSize = `${breakdown.fontSizes[index]}px`;
        div.style.whiteSpace = breakdown.allowWordWrap ? "normal" : "nowrap";

        // APPLY THE FONT STYLES
        div.style.fontFamily = breakdown.fontStyles.family;
        div.style.fontWeight = breakdown.fontStyles.weight;
        if (breakdown.fontStyles.lineHeight) {
            div.style.lineHeight = breakdown.fontStyles.lineHeight;
        }

        if (breakdown.fontStyles.letterSpacing) {
            div.style.letterSpacing = breakdown.fontStyles.letterSpacing;
        }

        if (breakdown.fontStyles.stretch) {
            div.style.fontStretch = breakdown.fontStyles.stretch;
        }

        div.innerHTML = substring;
        containerNode.appendChild(div);
    });

    return containerNode;
}