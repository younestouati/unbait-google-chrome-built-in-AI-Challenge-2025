export function isAnchorInlineInText(anchor: HTMLAnchorElement): boolean {
    if (typeof window === 'undefined') {
        throw new Error('This function should only be called in the browser context. Are you calling it from the background script?');
    }

    const style = window.getComputedStyle(anchor);

    // Check if the display style is inline or inline-*
    if (!style.display.startsWith('inline')) {
        return false;
    }

    // Check for surrounding text nodes or inline elements
    const previousSibling = anchor.previousSibling;
    const nextSibling = anchor.nextSibling;

    if (previousSibling && previousSibling.nodeType === Node.TEXT_NODE && previousSibling.textContent?.trim()) {
        return true;
    }

    if (nextSibling && nextSibling.nodeType === Node.TEXT_NODE && nextSibling.textContent?.trim()) {
        return true;
    }

    if (previousSibling instanceof HTMLElement) {
        const prevStyle = window.getComputedStyle(previousSibling);
        if (prevStyle.display.startsWith('inline')) {
            return true;
        }
    }

    if (nextSibling instanceof HTMLElement) {
        const nextStyle = window.getComputedStyle(nextSibling);
        if (nextStyle.display.startsWith('inline')) {
            return true;
        }
    }

    return false;
}