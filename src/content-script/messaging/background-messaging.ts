import { LinkRecord } from '../../shared/types';
import { MESSAGE_TYPES } from '../constants';

/**
 * Pure functions for communicating with background script
 */

/**
 * Notify background script that domain was visited
 */
export function notifyDomainVisited(): void {
  try {
    chrome.runtime.sendMessage({
      type: MESSAGE_TYPES.DOMAIN_VISITED,
      domain: window.location.hostname,
      url: window.location.href
    });
  } catch (error) {
    console.error('[❌] Failed to notify domain visited:', error);
  }
}

/**
 * Report discovered links to background script for processing
 */
export function reportLinksToBackground(linkRecords: LinkRecord[]): void {
  if (linkRecords.length === 0) return;

  try {
    chrome.runtime.sendMessage({
      type: MESSAGE_TYPES.REPORT_LINKS,
      domain: window.location.hostname,
      records: linkRecords
    });
  } catch (error) {
    console.error('[❌] Failed to report links to background:', error);
  }
}

/**
 * Report highlighting detection result to background script
 */
export function reportHighlightingResult(usesHighlights: 'yes' | 'no'): void {
  try {
    chrome.runtime.sendMessage({
      type: MESSAGE_TYPES.REPORT_HIGHLIGHTING_RESULT,
      domain: window.location.hostname,
      usesHighlights
    });
  } catch (error) {
    console.error('[❌] Failed to report highlighting result:', error);
  }
}

/**
 * Notify background script that this tab is now active
 */
export function notifyActiveTab(): void {
  try {
    chrome.runtime.sendMessage({
      type: MESSAGE_TYPES.ACTIVE_TAB,
      domain: window.location.hostname,
      url: window.location.href,
      timestamp: Date.now()
    });
  } catch (error) {
    console.error('[❌] Failed to notify active tab:', error);
  }
}

/**
 * Notify background script that this tab is now inactive
 */
export function notifyInactiveTab(): void {
  try {
    chrome.runtime.sendMessage({
      type: MESSAGE_TYPES.INACTIVE_TAB,
      domain: window.location.hostname,
      url: window.location.href,
      timestamp: Date.now()
    });
  } catch (error) {
    console.error('[❌] Failed to notify inactive tab:', error);
  }
}