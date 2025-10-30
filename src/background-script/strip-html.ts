import { parseHTML } from 'linkedom';

export function stripHTML(html: string): string {
    const { document } = parseHTML(html);

    // Remove scripts
    const scripts = document.querySelectorAll('script');
    scripts.forEach(script => script.remove());

    // Remove styles
    const styles = document.querySelectorAll('style');
    styles.forEach(style => style.remove());

    // Remove noscript
    const noscripts = document.querySelectorAll('noscript');
    noscripts.forEach(noscript => noscript.remove());

    // Remove SVGs
    const svgs = document.querySelectorAll('svg');
    svgs.forEach(svg => svg.remove());

    // Remove videos
    const videos = document.querySelectorAll('video');
    videos.forEach(video => video.remove());
    
    // Remove iframes
    const iframes = document.querySelectorAll('iframe');
    iframes.forEach(iframe => iframe.remove());

    // Remove forms
    const forms = document.querySelectorAll('form');
    forms.forEach(form => form.remove());

    // Remove buttons
    const buttons = document.querySelectorAll('button');
    buttons.forEach(button => button.remove());

    // Remove navigation
    const navs = document.querySelectorAll('nav');
    navs.forEach(nav => nav.remove());

    // Remove aside
    const asides = document.querySelectorAll('aside');
    asides.forEach(aside => aside.remove());

    // Remove figures and figcaptions
    const figures = document.querySelectorAll('figure');
    figures.forEach(figure => figure.remove());
    
    // Remove all figcaption elements
    const figcaptions = document.querySelectorAll('figcaption');
    figcaptions.forEach(fc => fc.remove());

    // Remove footers
    const footers = document.querySelectorAll('footer');
    footers.forEach(footer => footer.remove());

    // Remove all elements with the 'hidden' attribute
    const hiddenElements = document.querySelectorAll('[hidden]');
    hiddenElements.forEach(el => el.remove());

    // Remove elements that have no text content (ignoring white space and line breaks)
    const allElements = document.querySelectorAll('*');

    // We want to keep certain textcontent-less elements, that can provide context for readability.js
    const voidElements = new Set(['meta', 'link', 'img', 'br', 'hr']);
    
    allElements.forEach(el => {
        if (!voidElements.has(el.tagName.toLowerCase()) && (!el.textContent || !el.textContent.trim())) {
            el.remove();
        }
    });


    // Remove all comment nodes (recursively)
    function removeComments(node: Document | ChildNode) {
        for (let i = node.childNodes.length - 1; i >= 0; i--) {
            const child = node.childNodes[i];
            if (child.nodeType === 8) { // Comment node
                node.removeChild(child);
            } else if (child.nodeType === 1) { // Element node
                removeComments(child);
            }
        }
    }
    removeComments(document);

    // Serialize the modified HTML
    const strippedHtml = document.documentElement.outerHTML;
    
    // Clean up whitespace: collapse multiple spaces and trim
    return strippedHtml
        .replace(/\s+/g, ' ')      // Multiple whitespace -> single space
        .replace(/^\s+|\s+$/g, ''); // Trim leading/trailing whitespace
}