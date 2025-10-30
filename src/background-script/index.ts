import { LinkRecord } from '../shared/types';
import { DomainRegistry } from './domain-registry';
import { ChromeSummarizerAPI } from './chrome-ai-wrappers/chrome-summarizer-api';
import { ChromeHighlighterAPI } from './chrome-ai-wrappers/chrome-highlighter-api';
import { ChromeLanguageDetectorAPI } from './chrome-ai-wrappers/chrome-language-detector-api';
import { GlobalAIService } from './services/global-ai-service';
import { HeadlineGeneratorService } from './services/headline-generator-service';
import { isSameDomainOrSubdomain } from '../utils/domain-utils/domain-matching';

const SCRAPE_ALARM = 'unbait_periodic_scrape';
const SCRAPE_INTERVAL_MINUTES = 5;
const PRUNE_ALARM = 'unbait_periodic_prune';
const PRUNE_INTERVAL_MINUTES = 7 * 24 * 60; // Once per week
const PRUNE_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

const summarizerServiceShort = ChromeSummarizerAPI.getInstance('short');
const summarizerServiceMedium = ChromeSummarizerAPI.getInstance('medium');
const summarizerServiceLong = ChromeSummarizerAPI.getInstance('long');
const summarizerServiceExtraLong = ChromeSummarizerAPI.getInstance('extra-long');
const highlighterService = ChromeHighlighterAPI.getInstance();
const languageDetectionService = ChromeLanguageDetectorAPI.getInstance();
const globalAIService = GlobalAIService.getInstance();
const globalHeadlineGenerator = new HeadlineGeneratorService(
  summarizerServiceShort,
  summarizerServiceMedium,
  summarizerServiceLong,
  summarizerServiceExtraLong
);
// Rate limiting: 500ms delay between requests (maximum 2 requests per second)
const RATE_LIMIT_DELAY_SECONDS = 0.5;
const domainRegistry = new DomainRegistry(RATE_LIMIT_DELAY_SECONDS);

/**
 * Extract domain from URL
 */
function extractDomain(url: string): string {
  return new URL(url).hostname;
}

/**
 * Perform periodic scraping for all enabled domains
 */
async function performPeriodicScraping(): Promise<void> {
  const managers = domainRegistry.getAllManagers();

  await Promise.allSettled(managers.map(async (manager) => {
    try {
      await manager.scrapeAndSaveLinks();
    } catch (err) {
      console.error(`Periodic scrape failed for ${manager.name}:`, err);
    }
  }));
}

/**
 * Perform periodic pruning of old linkRecords for all domains
 */
async function performPeriodicPruning(): Promise<void> {
  try {
    await domainRegistry.pruneAllDomains(PRUNE_AGE_MS);
  } catch (error) {
    console.error('Periodic pruning failed:', error);
  }
}

// When the extension icon is clicked, open the side panel
async function handleExtensionIconClick(tab: chrome.tabs.Tab) {
  (chrome as any).sidePanel.open({ tabId: tab.id });
}

// Initialize the domain registry and AI services on startup
async function initializeServices(): Promise<void> {
  // Initialize all services in parallel
  // Only summarizerServiceMedium will publish download state (it's the default)
  const results = await Promise.allSettled([
    domainRegistry.initialize(),
    summarizerServiceShort.initialize(),
    summarizerServiceMedium.initialize(true), // Only this one publishes download state
    summarizerServiceLong.initialize(),
    summarizerServiceExtraLong.initialize(),
    highlighterService.initialize(),
    languageDetectionService.initialize()
  ]);

  // Log results and continue even if some services fail
  results.forEach((result, index) => {
    const serviceName = ['domainRegistry', 'summarizerServiceShort', 'summarizerServiceMedium', 'summarizerServiceLong', 'summarizerServiceExtraLong', 'highlighterService', 'languageDetectionService'][index];
    if (result.status === 'rejected') {
      console.error(`[❌] Failed to initialize ${serviceName}:`, result.reason);
    }
  });

  // Only fail if critical services fail
  const [domainRegistryResult, summarizerShortResult, summarizerMediumResult, summarizerLongResult, summarizerExtraLongResult, highlighterResult, languageDetectionResult] = results;

  const criticalFailures = [];
  if (domainRegistryResult.status === 'rejected') {
    criticalFailures.push('domainRegistry (domain management)');
  }
  // At least one summarizer must succeed
  if (summarizerShortResult.status === 'rejected' && summarizerMediumResult.status === 'rejected' && summarizerLongResult.status === 'rejected' && summarizerExtraLongResult.status === 'rejected') {
    criticalFailures.push('all summarizer services (headline generation)');
  }

  if (criticalFailures.length > 0) {
    throw new Error(`Critical services failed to initialize: ${criticalFailures.join(', ')}`);
  }

  // Highlighting and language detection service failures are not critical
  if (highlighterResult.status === 'rejected') {
    console.warn('[⚠️] Highlighting service failed to initialize - headlines will work but highlighting will be disabled');
  }
  if (languageDetectionResult.status === 'rejected') {
    console.warn('[⚠️] Language Detection service failed to initialize - headlines will work but language detection will be disabled');
  }

  // Initialize GlobalAIService with dependencies
  globalAIService.initialize(
    () => domainRegistry,
    globalHeadlineGenerator,
    highlighterService
  );

  // Start global AI processing
  await globalAIService.startProcessingLoop();
}

// Initialize services immediately when module loads (handles service worker resume)
initializeServices().catch(error => {
  console.error('[🚨] Extension initialization failed:', error);
});


chrome.runtime.onInstalled.addListener(async () => {
  try {
    // Create periodic scraping alarm
    chrome.alarms.create(SCRAPE_ALARM, { delayInMinutes: 0.1, periodInMinutes: SCRAPE_INTERVAL_MINUTES });

    // Create periodic pruning alarm (runs once per week)
    chrome.alarms.create(PRUNE_ALARM, { delayInMinutes: PRUNE_INTERVAL_MINUTES, periodInMinutes: PRUNE_INTERVAL_MINUTES });

    console.log('[✅] Extension installed and initialized successfully');
  } catch (error) {
    console.error('[🚨] Extension installation failed:', error);
  }
});

// Event listeners
chrome.action.onClicked.addListener(handleExtensionIconClick);

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  // Handle async messages
  (async () => {
    try {
      switch (msg.type) {
      case 'DOMAIN_VISITED': {
        try {
          const manager = await domainRegistry.getManager(msg.domain);
          await manager?.handleVisit();
        } catch (error) {
          console.error(`[❌] Failed to handle domain visit for ${msg.domain}:`, error);
        }
        break;
      }
      case 'REPORT_LINKS': {
        try {
          const manager = await domainRegistry.getManager(msg.domain);
          await manager?.handleLinksDetectedByContentScript(msg.records as LinkRecord[]);
        } catch (error) {
          console.error(`[❌] Failed to handle reported links for ${msg.domain}:`, error);
        }
        break;
      }
      case 'ENABLE_DOMAIN': {
        try {
          const manager = await domainRegistry.enableDomain(msg.domain);
          // These operations can fail independently, so handle them separately
          try {
            await manager?.injectContentScript(msg.tabId);
          } catch (error) {
            console.error(`[❌] Failed to inject content script for ${msg.domain}:`, error);
          }
          try {
            await manager?.scrapeAndSaveLinks();
          } catch (error) {
            console.error(`[❌] Failed to scrape links for ${msg.domain}:`, error);
          }
        } catch (error) {
          console.error(`[❌] Failed to enable domain ${msg.domain}:`, error);
        }
        break;
      }
      case 'DISABLE_DOMAIN':
        try {
          console.log(`[🔕] Disabling domain ${msg.domain}...`);

          // 1. Notify all content scripts for this domain to clean up DOM
          const tabs = await chrome.tabs.query({});
          for (const tab of tabs) {
            if (tab.id && tab.url) {
              try {
                const tabDomain = new URL(tab.url).hostname;
                // Check if tab is for this domain or subdomain
                if (isSameDomainOrSubdomain(tabDomain, msg.domain)) {
                  try {
                    await chrome.tabs.sendMessage(tab.id, {
                      type: 'DOMAIN_DISABLED',
                      domain: msg.domain
                    });
                  } catch (messageError) {
                    // Content script not loaded in this tab - that's ok, it won't have any headlines
                  }
                }
              } catch (urlError) {
                // Ignore tabs with invalid URLs (chrome:// pages, etc.)
              }
            }
          }

          // 2. Then disable in background (sets enabled: false, cleans up manager)
          await domainRegistry.disableDomain(msg.domain);
          console.log(`[✅] Domain ${msg.domain} disabled successfully`);
        } catch (error) {
          console.error(`[❌] Failed to disable domain ${msg.domain}:`, error);
        }
        break;
      case 'REPORT_HIGHLIGHTING_RESULT':
        try {
          await domainRegistry.updateHighlightingSetting(msg.domain, msg.usesHighlights);
        } catch (error) {
          console.error(`[❌] Failed to update highlighting setting for ${msg.domain}:`, error);
        }
        break;
      case 'ACTIVE_TAB':
        try {
          // Deactivate all domains first (defensive cleanup)
          const allManagers = domainRegistry.getAllManagers();
          await Promise.all(allManagers.map(manager => manager.setInactive()));
          
          // Then activate the requested domain
          const manager = await domainRegistry.getManager(msg.domain);
          await manager?.setActive();
        } catch (error) {
          console.error(`[❌] Failed to set active tab for ${msg.domain}:`, error);
        }
        break;
      case 'INACTIVE_TAB':
        try {
          const manager = await domainRegistry.getManager(msg.domain);
          await manager?.setInactive();
        } catch (error) {
          console.error(`[❌] Failed to set inactive tab for ${msg.domain}:`, error);
        }
        break;
      case 'GET_DOMAIN_SETTINGS':
        try {
          const settings = await domainRegistry.getDomainSettings(msg.domain);
          sendResponse({ settings });
        } catch (error) {
          console.error(`[❌] Failed to get domain settings for ${msg.domain}:`, error);
          sendResponse({ settings: null });
        }
        break;
      case 'CHECK_PREVIEW_AVAILABILITY':
        try {
          const manager = await domainRegistry.getManager(msg.domain);
          if (!manager) {
            sendResponse({ available: false });
            break;
          }

          const allRecords = await manager.getAllLinkRecords();
          const recordsWithHeadlines = Object.values(allRecords)
            .filter(record => record.generatedHeadline && record.processingStatus === 'completed');

          const available = recordsWithHeadlines.length >= 20;
          sendResponse({ available });
        } catch (error) {
          console.error(`[❌] Failed to check preview availability for ${msg.domain}:`, error);
          sendResponse({ available: false });
        }
        break;
      case 'GET_PREVIEW_CANDIDATES':
        try {
          const manager = await domainRegistry.getManager(msg.domain);

          if (!manager) {
            sendResponse({ candidates: [] });
            break;
          }

          const allRecords = await manager.getAllLinkRecords();
          let candidates: Array<{href: string; originalHeadline: string; currentAIHeadline: string; priority: number}> = [];

          // Step 1: Try to get links from active content script
          const activeTab = (await chrome.tabs.query({ active: true, currentWindow: true }))[0];

          if (activeTab?.id && activeTab?.url && activeTab.url.includes(msg.domain)) {
            try {
              const response = await Promise.race([
                chrome.tabs.sendMessage(activeTab.id, { type: 'GET_RELEVANT_LINKS' }),
                new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 3000))
              ]) as { hrefs: string[] };

              if (response?.hrefs && Array.isArray(response.hrefs)) {
                // Filter to only those with AI headlines in storage
                const usableHrefs = response.hrefs.filter(href => {
                  const record = allRecords[href];
                  return record?.generatedHeadline && record?.processingStatus === 'completed';
                });

                // If we have >= 5 usable links, use content script links
                if (usableHrefs.length >= 5) {
                  candidates = usableHrefs.map(href => ({
                    href,
                    originalHeadline: allRecords[href].linkText || '',
                    currentAIHeadline: allRecords[href].generatedHeadline || '',
                    priority: allRecords[href].priority || Infinity
                  }));
                }
              }
            } catch (error) {
              // Content script failed or timed out, will use fallback
            }
          }

          // Step 2: Fallback to stored linkRecords if needed
          if (candidates.length === 0) {
            // Filter to records with completed AI generated headlines
            const recordsWithHeadlines = Object.entries(allRecords)
              .filter(([, record]) => {
                return record.generatedHeadline && record.processingStatus === 'completed';
              });

            // Need at least 10 to use fallback
            if (recordsWithHeadlines.length >= 10) {
              // Sort by href length (longer first) and take top 50
              const fallbackCandidates = recordsWithHeadlines
                .map(([href, record]) => ({
                  href,
                  originalHeadline: record.linkText || '',
                  currentAIHeadline: record.generatedHeadline || '',
                  priority: record.priority || Infinity,
                  hrefLength: href.length
                }))
                .sort((a, b) => b.hrefLength - a.hrefLength)
                .slice(0, 5);

              candidates = fallbackCandidates;
            }
          }

          sendResponse({ candidates });
        } catch (error) {
          console.error(`[❌] Failed to get preview candidates for ${msg.domain}:`, error);
          sendResponse({ candidates: [] });
        }
        break;
      case 'PREVIEW_HEADLINE':
        try {
          const manager = await domainRegistry.getManager(msg.domain);

          if (!manager) {
            sendResponse({ error: 'Domain not found' });
            break;
          }

          const record = await manager.getLinkRecord(msg.href);

          if (!record?.articleText) {
            sendResponse({ error: 'Article not yet processed' });
            break;
          }

          // Generate preview with new settings
          const currentSettings = await manager.getSettings();
          const previewSettings = {
            ...currentSettings,
            headlineOptions: msg.headlineOptions
          };

          const previewHeadline = await globalHeadlineGenerator.generateHeadline(
            record.articleText,
            record.articleTitle,
            previewSettings
          );

          sendResponse({
            previewHeadline,
            href: record.href
          });
        } catch (error) {
          console.error(`[❌] Failed to generate preview headline:`, error);
          sendResponse({ error: 'Failed to generate preview' });
        }
        break;
      case 'UPDATE_HEADLINE_SETTINGS':
        try {
          // Notify all content scripts to clear their headlines immediately
          const tabs = await chrome.tabs.query({});
          for (const tab of tabs) {
            if (tab.id && tab.url) {
              try {
                const tabDomain = new URL(tab.url).hostname;
                // Check if tab is for this domain or subdomain
                if (isSameDomainOrSubdomain(tabDomain, msg.domain)) {
                  chrome.tabs.sendMessage(tab.id, {
                    type: 'HEADLINES_REGENERATING',
                    domain: msg.domain
                  });
                }
              } catch (urlError) {
                // Ignore tabs with invalid URLs (chrome:// pages, etc.)
              }
            }
          }

          // Update domain settings in storage
          await domainRegistry.updateHeadlineSettings(msg.domain, msg.headlineOptions);

          // Scrape frontpage to get current links, then regenerate only those headlines
          const manager = await domainRegistry.getManager(msg.domain);
          if (manager) {
            // Scrape frontpage to get currently visible links
            const frontpageLinks = await manager.scrapeForRelevantLinks();
            const frontpageHrefs = new Set(Object.keys(frontpageLinks));

            const allRecords = await manager.getAllLinkRecords();

            // Reset only completed articles that are currently on the frontpage
            for (const [href, record] of Object.entries(allRecords)) {
              // Note: Failed articles are not reset to avoid repeated failures on permanently broken content.
              if (frontpageHrefs.has(href) && record.processingStatus === 'completed' && record.generatedHeadline) {
                await manager.updateLinkRecord(href, {
                  processingStatus: 'ai-ready',
                  generatedHeadline: undefined,
                  highlightedSubstring: undefined,
                  highlightingAttempted: false
                });
              }
            }
          }
        } catch (error) {
          console.error(`[❌] Failed to update headline settings for ${msg.domain}:`, error);
        }
        break;
      default:
        console.warn(`[⚠️] Unknown message type: ${msg.type}`);
        break;
      }
    } catch (error) {
      console.error(`[🚨] Critical error in message handler:`, error, 'Message:', msg);
    }
  })();

  // Return true to indicate we will respond asynchronously
  return true;
});

// Navigation/refresh
chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  try {
    if (changeInfo.status === 'complete' && tab.url) {
      const domain = extractDomain(tab.url);
      try {
        const manager = await domainRegistry.getManager(domain);
        await manager?.injectContentScript(tabId, tab.url);
      } catch (error) {
        console.error(`[❌] Failed to inject content script on tab update for ${domain}:`, error);
      }
    }
  } catch (error) {
    console.error('[❌] Error in tab update listener:', error);
  }
});

// When user switches tab
chrome.tabs.onActivated.addListener(async (info) => {
  try {
    const tab = await chrome.tabs.get(info.tabId);
    if (tab.url) {
      const domain = extractDomain(tab.url);
      try {
        const manager = await domainRegistry.getManager(domain);
        await manager?.injectContentScript(info.tabId, tab.url);
      } catch (error) {
        console.error(`[❌] Failed to inject content script on tab activation for ${domain}:`, error);
      }
    }
  } catch (error) {
    console.error('[❌] Error in tab activation listener:', error);
  }
});

// Periodic scraping alarm
chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === SCRAPE_ALARM) {
    await performPeriodicScraping();
  } else if (alarm.name === PRUNE_ALARM) {
    await performPeriodicPruning();
  }
});

// Extension cleanup on suspend/shutdown
chrome.runtime.onSuspend.addListener(() => {
  console.log('[🧹] Extension suspending, cleaning up resources...');
  try {
    // Note: globalAIService and domainRegistry don't require explicit cleanup
    // They manage their own resources via storage listeners
    summarizerServiceShort.cleanup();
    summarizerServiceMedium.cleanup();
    summarizerServiceLong.cleanup();
    summarizerServiceExtraLong.cleanup();
    highlighterService.cleanup();
    languageDetectionService.cleanup();
  } catch (err) {
    console.error('[❌] Error during extension cleanup:', err);
  }
});