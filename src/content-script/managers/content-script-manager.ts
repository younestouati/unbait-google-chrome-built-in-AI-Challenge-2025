import { LinkRecord } from '../../shared/types';
import { executeWhenDOMIsReady } from '../execute-when-dom-is-ready';
import { injectStyleTag, removeStyleTag } from '../../utils/style-tag';
import { AnchorUIController } from '../ui/anchor-ui-controller';
import { DomainStorage } from '../modules/domain-storage';
import { HeadlineInjector } from '../modules/headline-injector';
import { HeadlineAnalyzer } from '../modules/headline-analyzer';
import { LinkObserver } from '../modules/link-observer';
import { notifyDomainVisited, reportLinksToBackground, reportHighlightingResult, notifyActiveTab, notifyInactiveTab } from '../messaging/background-messaging';
import { Cleanupable } from '../interfaces/cleanupable';
import { debounceAsync } from '../../utils/debounce';
import { getRelevantAnchorsFromPage } from '../../shared/get-relevant-anchors-from-page';
import { isNodeVisible } from '../../utils';

export class ContentScriptManager {
  private anchorUIController: AnchorUIController;
  private domainStorage: DomainStorage;
  private headlineInjector: HeadlineInjector;
  private headlineAnalyzer: HeadlineAnalyzer;
  private linkObserver: LinkObserver;
  private visibilityListener?: () => void;

  // Window resize handling
  private readonly resizeDebounceDelay = 300; // ms
  private debouncedWindowResize: () => void;

  // Registry for components that need cleanup
  private cleanupableComponents: Cleanupable[] = [];

  constructor() {
    this.anchorUIController = new AnchorUIController();
    this.domainStorage = new DomainStorage();
    this.headlineInjector = new HeadlineInjector(this.anchorUIController);
    this.headlineAnalyzer = new HeadlineAnalyzer();
    this.linkObserver = new LinkObserver();

    // Create debounced window resize handler
    this.debouncedWindowResize = debounceAsync(
      async () => await this.handleWindowResize(),
      this.resizeDebounceDelay
    );

    // Register cleanupable components
    this.registerCleanupableComponent(this.headlineInjector);
    this.registerCleanupableComponent(this.anchorUIController);
  }

  /**
   * Register a component that implements cleanup contracts
   */
  private registerCleanupableComponent(component: Cleanupable): void {
    this.cleanupableComponents.push(component);
  }

  /**
   * Initialize the content script manager and all services
   */
  async initialize(): Promise<void> {
    // Check if domain is enabled before doing anything
    if (!await this.domainStorage.isCurrentDomainEnabled()) {
      return;
    }

    // Initialize domain storage to find matching enabled parent domain
    await this.domainStorage.initialize();

    if (window.__unbait_initialized) {
      return;
    }

    window.__unbait_initialized = true;

    // Execute initialization when DOM is ready
    executeWhenDOMIsReady(async () => {
      await this.performInitialization();
    });
  }

  /**
   * Perform the actual initialization steps (inject styles and initialize services)
   * Extracted to allow re-initialization on domain re-enable
   */
  private async performInitialization(): Promise<void> {
    try {
      injectStyleTag();
      await this.initializeServices();
    } catch (error) {
      console.error('❌ Failed to initialize content script:', error);
      window.__unbait_initialized = false;
    }
  }

  /**
   * Initialize all services and set up event handlers
   */
  private async initializeServices(): Promise<void> {
    // Notify background that we visited this domain
    notifyDomainVisited();

    // Check if we need to determine highlighting usage for this domain
    const highlightsSetting = await this.domainStorage.getCurrentDomainHighlightsSetting();

    // Subscribe to storage changes to re-inject headlines when new data arrives
    this.domainStorage.subscribeToStorageChanges(async (newLinks: Record<string, LinkRecord>) => {
      await this.headlineInjector.processAllLinks(newLinks);
    });

    // Start observing for new links and report them
    this.linkObserver.startObserving((linkRecords: LinkRecord[]) => {
      reportLinksToBackground(linkRecords);
    });

    // Process any existing links
    const existingLinks = await this.domainStorage.getAllStoredLinks();
    await this.headlineInjector.processAllLinks(existingLinks);

    // Start window resize handling for responsive re-injection
    this.startWindowResizeListening();

    // If domain highlighting setting is undetermined, analyze and report once
    // Note: Highlighting detection is performed once per domain on first page load.
    // Future enhancement: Periodically re-evaluate to detect site changes.
    // Can be achieved by resetting the setting to 'undetermined' in background script after a certain time.
    if (highlightsSetting === 'undetermined') {
      const highlightLinkCount = this.headlineAnalyzer.analyzeColorUsage();
      await this.evaluateAndReportHighlighting(highlightLinkCount);
    }

    // Set up active tab detection
    this.setupActiveTabDetection();

    // Set up message listener for background script commands
    this.setupMessageListener();
  }

  /**
   * Evaluate whether domain uses highlighting based on highlight link count
   */
  private async evaluateAndReportHighlighting(highlightLinkCount: number): Promise<void> {
    // Determine if domain uses highlighting (threshold: 5+ highlight links)
    const usesHighlights = highlightLinkCount >= 5 ? 'yes' : 'no';

    // Report the result to background script (will update from 'undetermined' to 'yes'/'no')
    reportHighlightingResult(usesHighlights);
  }

  /**
   * Set up active tab detection using visibility events
   */
  private setupActiveTabDetection(): void {
    // Handle page visibility changes
    this.visibilityListener = () => {
      if (document.visibilityState === 'visible') {
        notifyActiveTab();
      } else if (document.visibilityState === 'hidden') {
        notifyInactiveTab();
      }
    };

    // Add event listener
    document.addEventListener('visibilitychange', this.visibilityListener);

    // Send initial active notification if tab is currently visible
    if (document.visibilityState === 'visible') {
      notifyActiveTab();
    }
  }

  /**
   * Start listening for window resize events
   */
  private startWindowResizeListening(): void {
    window.addEventListener('resize', this.debouncedWindowResize);
  }

  /**
   * Stop listening for window resize events
   */
  private stopWindowResizeListening(): void {
    window.removeEventListener('resize', this.debouncedWindowResize);
  }

  /**
   * Set up message listener for commands from background script
   */
  private setupMessageListener(): void {
    chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
      if (message.type === 'HEADLINES_REGENERATING') {
        this.clearAllHeadlines();
      } else if (message.type === 'GET_RELEVANT_LINKS') {
        this.handleGetRelevantLinks(sendResponse);
        return true; // Keep message channel open for async response
      } else if (message.type === 'DOMAIN_DISABLED') {
        this.cleanup();
      }
    });
  }

  /**
   * Get all relevant link hrefs from the current page
   */
  private handleGetRelevantLinks(sendResponse: (response: { hrefs: string[] }) => void): void {
    try {
      // Get relevant anchors using existing logic
      const { candidateAnchors } = getRelevantAnchorsFromPage(document, window.location.href);

      const visibleCandidateAnchors = candidateAnchors.filter(anchor => isNodeVisible(anchor));

      // Extract hrefs and deduplicate (multiple anchors can point to same URL)
      const hrefsWithDuplicates = visibleCandidateAnchors.map((anchor: HTMLAnchorElement) => anchor.href);
      const hrefs = Array.from(new Set(hrefsWithDuplicates));

      sendResponse({ hrefs });
    } catch (error) {
      console.error('[❌] Error getting relevant links:', error);
      sendResponse({ hrefs: [] });
    }
  }

  /**
   * Clear all injected headlines and restore original content
   * This prepares the page for headline regeneration by removing all AI-generated content
   */
  private clearAllHeadlines(): void {
    try {
      // Restore and clean up all components
      this.cleanupableComponents.forEach(component => {
        // Step 1: Restore single-node elements to original state (if needed)
        component.restore?.();

        // Step 2: Clean up all DOM modifications
        component.cleanup();
      });
    } catch (error) {
      console.error('❌ Error during headline clearing:', error);
    }
  }

  /**
   * Handle window resize by coordinating component cleanup and fresh re-injection.
   * Uses the component registry pattern to ensure each component handles its own cleanup.
   */
  private async handleWindowResize(): Promise<void> {
    try {

      // Restore and clean up all components
      this.cleanupableComponents.forEach(component => {
        // Step 1: Restore single-node elements to original state (if needed)
        component.restore?.();

        // Step 2: Clean up all DOM modifications
        component.cleanup();
      });

      // Step 3: Fresh injection of all content
      const existingLinks = await this.domainStorage.getAllStoredLinks();
      await this.headlineInjector.processAllLinks(existingLinks);

    } catch (error) {
      console.error('❌ Error during window resize handling:', error);
    }
  }

  /**
   * Cleanup and teardown the content script
   */
  async cleanup(): Promise<void> {
    try {
      // First: Clear all headlines and restore original DOM
      this.clearAllHeadlines();

      // Then: Clean up listeners and services
      if (this.visibilityListener) {
        document.removeEventListener('visibilitychange', this.visibilityListener);
      }

      // Stop window resize listening
      this.stopWindowResizeListening();

      this.linkObserver.cleanup();
      this.domainStorage.cleanup();

      removeStyleTag();

      window.__unbait_initialized = false;
    } catch (error) {
      console.error('❌ Error during cleanup:', error);
    }
  }
}