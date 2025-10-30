// src/side-panel/main.tsx

import React, { useEffect, useState, useRef } from 'react';
import { Logo } from './components/logo/logo';
import { JustEnabledView } from './components/just-enabled-view';
import { SettingsView } from './components/settings-view';
import { EnabledView } from './components/enabled-view';
import { BrowserNotSupportedView } from './components/browser-not-supported-view';
import { NotEnabledView } from './components/not-enabled-view';
import { SettingsChangedView } from './components/settings-changed-view';
import { FAQView } from './components/faq-view';
import { PreviewView } from './components/preview-view';
import { ModelDownloadView } from './components/model-download-view';
import { createRoot } from 'react-dom/client';
import {
  hasPermissionToAllSubdomains,
  requestPermissionToAllSubdomains
} from '../shared/chrome-permissions';
import { DomainRegistryReader } from '../content-script/domain-registry-reader';
import { checkModelStatus, type ModelStatus } from './services/ai-availability-checker';
import './index.css';

// View state type
type ViewState =
  | 'browser-not-supported'
  | 'model-download'
  | 'home'
  | 'just-enabled'
  | 'settings'
  | 'preview'
  | 'settings-changed'
  | 'faq';

function SidePanelApp() {
  const [domain, setDomain] = useState<string>('');
  const [tabUrl, setTabUrl] = useState<string>('');
  const [hasHostPermission, setHasHostPermission] = useState<boolean>(false);
  const [isEnabled, setIsEnabled] = useState<boolean>(false);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const domainRegistryReader = useRef(new DomainRegistryReader());

  // New state for view management
  const [currentView, setCurrentView] = useState<ViewState>('home');
  const [modelStatus, setModelStatus] = useState<ModelStatus | 'checking'>('checking');
  const [viewHistory, setViewHistory] = useState<ViewState[]>([]);

  // Preview configuration state
  const [previewConfig, setPreviewConfig] = useState<{
    length: 'short' | 'medium' | 'long' | 'extra-long';
    customContext: string;
  } | null>(null);

  // Check model status on mount
  useEffect(() => {
    async function checkModel() {
      const status = await checkModelStatus();
      setModelStatus(status);
    }
    checkModel();
  }, []);

  // Effect 1: Track current domain and tab metadata
  useEffect(() => {
    let previousDomain: string | null = null;
    const reader = domainRegistryReader.current;

    // Update domain metadata when tab/navigation changes
    async function updateDomainMetadata() {
      const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!activeTab.url) return;
      const urlString = activeTab.url;
      const hostname = new URL(urlString).hostname;

      // Only update if domain actually changed
      if (previousDomain === hostname) return;

      previousDomain = hostname;

      setTabUrl(urlString);
      setDomain(hostname);

      const permission = await hasPermissionToAllSubdomains(urlString);
      setHasHostPermission(permission);

      const domainSettings = await reader.getDomainSettings(hostname);
      const enabled = domainSettings?.enabled === true;

      setIsEnabled(enabled);
    }

    // Update when enabled state changes externally (from storage)
    async function updateEnabledState() {
      if (!domain) return;
      const domainSettings = await reader.getDomainSettings(domain);
      const enabled = domainSettings?.enabled === true;
      setIsEnabled(enabled);
    }

    // Run immediately
    updateDomainMetadata();

    // React to tab and navigation events
    const onActivated = () => updateDomainMetadata();
    const onCommitted = (details: chrome.webNavigation.WebNavigationFramedCallbackDetails) => {
      if (details.frameId === 0) updateDomainMetadata();
    };

    // Subscribe to domain registry changes
    const onStorageChange = () => {
      updateEnabledState();
    };

    chrome.tabs.onActivated.addListener(onActivated);
    chrome.webNavigation.onCommitted.addListener(onCommitted);
    reader.subscribe(onStorageChange);

    // Clean up listeners on unmount
    return () => {
      chrome.tabs.onActivated.removeListener(onActivated);
      chrome.webNavigation.onCommitted.removeListener(onCommitted);
      reader.unsubscribe(onStorageChange);
      reader.cleanup();
    };
  }, [domain]);

  // Effect 2: Manage view state when domain changes
  useEffect(() => {
    // When domain changes, always return to home view
    if (domain) {
      setPreviewConfig(null);
      setCurrentView('home');
    }
  }, [domain]);

  // Handle model status changes
  useEffect(() => {
    if (modelStatus === 'not-supported') {
      setCurrentView('browser-not-supported');
    } else if (modelStatus === 'needs-download') {
      setCurrentView('model-download');
    } else if (modelStatus === 'ready' && currentView === 'model-download') {
      // When model download completes, switch to home view
      setCurrentView('home');
    }
  }, [modelStatus, currentView]);

  // Called when user clicks the toggle button
  async function handleToggle() {
    if (!tabUrl || !domain) return;

    if (isEnabled) {
      // Disable the domain
      setIsProcessing(true);
      chrome.runtime.sendMessage({
        type: 'DISABLE_DOMAIN',
        domain
      });

      setIsEnabled(false);
      setCurrentView('home');
      setIsProcessing(false);
    } else {
      // Enable the domain
      setIsProcessing(true);

      // 1) Request host permission if missing
      if (!hasHostPermission) {
        try {
          await requestPermissionToAllSubdomains(tabUrl);
          setHasHostPermission(true);
        } catch {
          // User denied permission
          setIsProcessing(false);
          return;
        }
      }

      // 2) Inform background to enable & inject & scrape
      const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!activeTab.id) return;
      chrome.runtime.sendMessage({
        type: 'ENABLE_DOMAIN',
        domain,
        url: tabUrl,
        tabId: activeTab.id
      });

      // 3) Update UI state
      setIsEnabled(true);
      setIsProcessing(false);
      setCurrentView('just-enabled'); // Show just-enabled view
    }
  }

  // Handle view navigation
  function navigateToView(view: ViewState) {
    // Only clear preview config when leaving the entire settings flow
    const exitingSettingsFlow = ['home', 'just-enabled', 'settings-changed', 'browser-not-supported'].includes(view);
    if (exitingSettingsFlow) {
      setPreviewConfig(null);
    }

    // Add current view to history before navigating (if not already the same)
    if (currentView !== view) {
      setViewHistory(prev => [...prev, currentView]);
    }

    setCurrentView(view);
  }

  // Handle back navigation
  function navigateBack() {
    if (viewHistory.length > 0) {
      const previousView = viewHistory[viewHistory.length - 1];
      setViewHistory(prev => prev.slice(0, -1));

      // Apply same cleanup logic as navigateToView
      const exitingSettingsFlow = ['home', 'just-enabled', 'settings-changed', 'browser-not-supported'].includes(previousView);
      if (exitingSettingsFlow) {
        setPreviewConfig(null);
      }

      setCurrentView(previousView);
    }
  }

  function handlePreview(length: 'short' | 'medium' | 'long' | 'extra-long', customContext: string) {
    setPreviewConfig({ length, customContext });
    navigateToView('preview');
  }

  function handleApplyPreview() {
    if (!previewConfig) return;

    // Send message to background script to update settings
    chrome.runtime.sendMessage({
      type: 'UPDATE_HEADLINE_SETTINGS',
      domain,
      headlineOptions: {
        length: previewConfig.length,
        customContext: previewConfig.customContext.trim() || undefined
      }
    });

    navigateToView('settings-changed');
  }

  function renderContent() {
    // Don't render domain-specific views until model status is checked
    if (modelStatus === 'checking') {
      return null; // Or could show a loading spinner
    }

    switch (currentView) {
      case 'browser-not-supported':
        return <BrowserNotSupportedView />;
      case 'model-download':
        return <ModelDownloadView onComplete={() => setModelStatus('ready')} />;
      case 'home':
        return isEnabled ? (
          <EnabledView
            domain={domain}
            onChangeSettings={() => navigateToView('settings')}
            onDisable={handleToggle}
          />
        ) : (
          <NotEnabledView
            domain={domain}
            isProcessing={isProcessing}
            hasHostPermission={hasHostPermission}
            onEnable={handleToggle}
          />
        );
      case 'just-enabled':
        return <JustEnabledView domain={domain} onDismiss={() => navigateToView('home')} />;
      case 'settings':
        return <SettingsView
          domain={domain}
          onBack={() => navigateToView('home')}
          onPreview={handlePreview}
          onApply={() => navigateToView('settings-changed')}
          initialLength={previewConfig?.length}
          initialCustomContext={previewConfig?.customContext}
        />;
      case 'preview':
        return previewConfig ? (
          <PreviewView
            domain={domain}
            length={previewConfig.length}
            customContext={previewConfig.customContext}
            onApply={handleApplyPreview}
            onBack={navigateBack}
          />
        ) : null;
      case 'settings-changed':
        return <SettingsChangedView domain={domain} onDismiss={() => navigateToView('home')} />;
      case 'faq':
        return <FAQView />;
      default:
        return null;
    }
  }

  // Show settings icon only on home view when enabled
  const showSettingsIcon = currentView === 'home' && isEnabled;

  // Show FAQ link on most views except browser-not-supported and faq itself
  const showFaqLink = currentView !== 'browser-not-supported' && currentView !== 'faq';

  // Show back button for certain views
  const shouldShowBackButton = ['faq', 'settings', 'preview'].includes(currentView);
  const backNavigation = shouldShowBackButton ? navigateBack : null;

  return (
    <React.StrictMode>
      <div className="app">
        <header className="app-header">
          {/* Back button - left side */}
          <div className="header-left">
            {backNavigation && (
              <button onClick={backNavigation} className="btn-back" aria-label="Go back">
                <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M15 18l-6-6 6-6"/>
                </svg>
              </button>
            )}
          </div>

          {/* Logo - center */}
          <div className="header-center">
            <Logo/>
          </div>

          {/* Action icons - right side */}
          <div className="header-right">
            {showSettingsIcon && (
              <button
                onClick={() => navigateToView('settings')}
                className="icon-btn"
                title="Settings"
                aria-label="Settings"
              >
                <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/>
                  <circle cx="12" cy="12" r="3"/>
                </svg>
              </button>
            )}
            {showFaqLink && (
              <button
                onClick={() => navigateToView('faq')}
                className="icon-btn"
                title="FAQ"
                aria-label="FAQ"
              >
                <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10"/>
                  <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/>
                  <circle cx="12" cy="17" r="0.5" fill="currentColor"/>
                </svg>
              </button>
            )}
          </div>
        </header>

        <div className="content">
          {renderContent()}
        </div>
      </div>
    </React.StrictMode>
  );
}

// Bootstrap React into the side‐panel's #root
const container = document.getElementById('root');
if (container) {
  const root = createRoot(container);
  root.render(<SidePanelApp />);
}