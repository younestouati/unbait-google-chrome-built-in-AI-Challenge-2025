import { MULTI_PART_TLDS } from '../../content-script/multi-part-tlds';

/**
 * Extract the root domain accounting for multi-part TLDs
 */
export function extractRootDomain(hostname: string): string {
  const parts = hostname.split('.');
  if (parts.length < 2) return hostname;
  
  // Check for multi-part TLD (e.g., co.uk, com.au)
  if (parts.length >= 3) {
    const twoPartTld = parts.slice(-2).join('.');
    if (MULTI_PART_TLDS.has(twoPartTld)) {
      // For multi-part TLD, root domain is domain.co.uk
      return parts.slice(-3).join('.');
    }
  }
  
  // For simple TLD, root domain is domain.com
  return parts.slice(-2).join('.');
}

/**
 * Check if the anchor's hostname is from the same domain or subdomain
 * Allows subdomains while preventing cross-domain matches
 */
export function isSameDomainOrSubdomain(anchorHostname: string, currentHostname: string): boolean {
  // Exact match
  if (anchorHostname === currentHostname) return true;
  
  // Check if anchor hostname is a subdomain of current hostname
  if (anchorHostname.endsWith('.' + currentHostname)) return true;
  
  // Check if current hostname is a subdomain of anchor hostname  
  if (currentHostname.endsWith('.' + anchorHostname)) return true;
  
  // For sibling subdomains, compare root domains
  const anchorRoot = extractRootDomain(anchorHostname);
  const currentRoot = extractRootDomain(currentHostname);
  
  return anchorRoot === currentRoot;
}