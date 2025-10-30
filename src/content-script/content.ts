import { ContentScriptManager } from './managers/content-script-manager';
import { isSameDomainOrSubdomain } from '../utils/domain-utils/domain-matching';
import { STORAGE_KEYS } from '../shared/storage-keys';

// Global content script manager instance
let contentScriptManager: ContentScriptManager;

declare global {
  interface Window {
    __unbait_initialized?: boolean;
  }
}

export async function initializeExecution() {
  try {
    // Create and initialize the content script manager
    contentScriptManager = new ContentScriptManager();

    await contentScriptManager.initialize();
  } catch (error) {
    console.error('❌ Failed to initialize content script execution:', error);
  }
}

// Export manager for external access (debugging, testing)
export function getContentScriptManager(): ContentScriptManager | undefined {
  return contentScriptManager;
}

// Cleanup function for proper teardown
export async function cleanup() {
  if (contentScriptManager) {
    await contentScriptManager.cleanup();
    contentScriptManager = null as unknown as ContentScriptManager;
  }
}

// Listen for domain being re-enabled after disable
chrome.storage.onChanged.addListener(async (changes, areaName) => {
  if (areaName === 'local' && changes[STORAGE_KEYS.ENABLED_DOMAINS]) {
    const currentDomain = window.location.hostname;
    const newEnabledDomains = changes[STORAGE_KEYS.ENABLED_DOMAINS].newValue || {};

    // Find matching enabled parent domain (accounts for subdomains)
    const matchingDomain = Object.keys(newEnabledDomains).find(d =>
      isSameDomainOrSubdomain(currentDomain, d)
    );

    const isNowEnabled = matchingDomain && newEnabledDomains[matchingDomain]?.enabled === true;

    // If domain just became enabled and we're not initialized, re-initialize
    if (isNowEnabled && !window.__unbait_initialized) {
      await initializeExecution();
    }
  }
});
