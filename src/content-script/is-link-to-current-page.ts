export function isLinkToCurrentPage(anchor: HTMLAnchorElement): boolean {
    const anchorUrl = new URL(anchor.href);
    const currentUrl = new URL(window.location.href);
  
    // Compare the protocol, host, and pathname to check if they are the same.
    // Query parameters and hash fragments are ignored.
    return anchorUrl.protocol === currentUrl.protocol &&
           anchorUrl.host === currentUrl.host &&
           anchorUrl.pathname === currentUrl.pathname;
}