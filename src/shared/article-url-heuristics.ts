/**
 * Check if a string is a slug (contains 2+ non-adjacent hyphens or underscores)
 */
  function isSlug(segment: string) {
    // Count hyphens and underscores, ensuring they're not adjacent
    const slugChars = segment.match(/[-_]/g);
    if (!slugChars || slugChars.length < 2) return false;
    
    // Check that slug characters are not adjacent
    // This prevents URLs like "some--thing" or "test___page" from being considered valid slugs
    return !/([-_]){2,}/.test(segment);
  }
  
  /**
   * Check if a URL is pointing to a subdomain (not the base domain itself)
   */
  function isSubdomain(url: string, baseDomain: string): boolean {
    try {
      const urlHostname = new URL(url).hostname;
      const baseHostname = new URL(baseDomain).hostname;

      // If they're the same, it's not a subdomain
      if (urlHostname === baseHostname) return false;

      // Check if urlHostname ends with .baseDomain (e.g., subdomain.domain.com ends with .domain.com)
      return urlHostname.endsWith('.' + baseHostname);
    } catch {
      return false;
    }
  }

  /**
   * Check if a URL follows slug-based structure:
   * - Must have at least 2 path segments OR be a subdomain
   * - At least one segment must be a slug (2+ non-adjacent hyphens/underscores)
   */
  export function isSlugBasedUrl(url: string, baseDomain?: string) {
    try {
      const urlObj = new URL(url);

      // Get path segments, filtering out empty ones
      const pathSegments = urlObj.pathname
        .split('/')
        .filter(segment => segment.length > 0);

      // Must have at least 2 path segments OR be a subdomain
      const hasEnoughSegments = pathSegments.length >= 2;
      const isSubdomainLink = baseDomain ? isSubdomain(url, baseDomain) : false;

      if (!hasEnoughSegments && !isSubdomainLink) return false;

      // At least one segment must be a slug
      return pathSegments.some(segment => isSlug(segment));

    } catch {
        console.error('Invalid URL:', url);
      // Invalid URL
      return false;
    }
  }
  
  /**
   * Determine if a collection of URLs indicates the site uses slug-based URLs
   * Returns true if at least 20 URLs OR 30% of URLs follow the slug pattern
   */
  export function urlsIndicateSlugBasedUrlsAreUsed(urls: string[]) {
    if (urls.length === 0) return false;
    
    const slugBasedCount = urls.filter(url => isSlugBasedUrl(url)).length;
    const percentage = slugBasedCount / urls.length;
    
    // At least 20 URLs follow the pattern OR at least 30% follow the pattern
    return slugBasedCount >= 20 || percentage >= 0.30;
  }
  