import { showToggleButtonAsOn, showToggleButtonAsOff } from '../../utils/toggle-button';
import { getToggleContract } from '../toggle-contract-storage';
import { DATA_ATTRIBUTES, CSS_RULE_IDS } from '../constants';

/**
 * Pure functions for headline visibility control
 */

/**
 * Inject CSS rule to hide siamese twins of the given anchor
 */
function hideSiameseTwins(anchor: HTMLAnchorElement): void {
  const siameseTwinGroupId = anchor.getAttribute(DATA_ATTRIBUTES.SIAMESE_TWIN_MAIN);
  if (!siameseTwinGroupId) return;

  const ruleId = `${CSS_RULE_IDS.SIAMESE_TWIN_HIDE_PREFIX}${siameseTwinGroupId}`;

  // Don't inject if rule already exists
  if (document.getElementById(ruleId)) return;

  const style = document.createElement('style');
  style.id = ruleId;
  style.textContent = `[${DATA_ATTRIBUTES.SIAMESE_TWIN_OF}="${siameseTwinGroupId}"] { display: none !important; }`;
  document.head.appendChild(style);
}

/**
 * Remove CSS rule that hides siamese twins of the given anchor
 */
function showSiameseTwins(anchor: HTMLAnchorElement): void {
  const siameseTwinGroupId = anchor.getAttribute(DATA_ATTRIBUTES.SIAMESE_TWIN_MAIN);
  if (!siameseTwinGroupId) return;

  const ruleId = `${CSS_RULE_IDS.SIAMESE_TWIN_HIDE_PREFIX}${siameseTwinGroupId}`;
  const existingRule = document.getElementById(ruleId);
  if (existingRule) {
    existingRule.remove();
  }
}

/**
 * Show AI-generated headline and hide original using toggle contract
 */
export function showAIHeadline(anchor: HTMLAnchorElement): void {
  const toggleContract = getToggleContract(anchor);
  toggleContract?.showAI();

  // Hide siamese twins when showing AI headline
  hideSiameseTwins(anchor);
}

/**
 * Show original headline and hide AI-generated using toggle contract
 */
export function showOriginalHeadline(anchor: HTMLAnchorElement): void {
  const toggleContract = getToggleContract(anchor);
  toggleContract?.showOriginal();

  // Show siamese twins when showing original headline
  showSiameseTwins(anchor);
}

/**
 * Toggle between AI and original headline using toggle contract
 */
export function toggleHeadline(anchor: HTMLAnchorElement): void {
  const toggleContract = getToggleContract(anchor);
  
  if (toggleContract) {
    if (toggleContract.isShowingAI()) {
      showOriginalHeadline(anchor);
      showToggleButtonAsOff(anchor);
    } else {
      showAIHeadline(anchor);
      showToggleButtonAsOn(anchor);
    }
  }
}