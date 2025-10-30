import { createToggleButton } from '../../utils/toggle-button';
import { createSpinner, hideSpinner } from '../../utils/spinner';
import { DATA_ATTRIBUTES } from '../constants';
import { toggleHeadline } from './headline-visibility';
import { getToggleContract, getAlignmentOffsets } from '../toggle-contract-storage';
import { Cleanupable } from '../interfaces/cleanupable';

/**
 * Manages UI control lifecycle: spinner → toggle button
 */
export class AnchorUIController implements Cleanupable {
  /**
   * Show spinner for processing anchor
   */
  showSpinner(anchor: HTMLAnchorElement, spinnerSize: 'small' | 'large'): void {
    const cssAnchorName = anchor.getAttribute(DATA_ATTRIBUTES.CSS_ANCHOR_NAME) || '';

    // Don't show spinner if toggle button already exists
    if ((anchor.parentElement as HTMLElement).querySelector(`[${DATA_ATTRIBUTES.TOGGLE_BUTTON}][data-anchor-id="${cssAnchorName}"]`)) return;
    
    // Don't show spinner if already has one
    if ((anchor.parentElement as HTMLElement).querySelector(`[${DATA_ATTRIBUTES.SPINNER}="true"][data-anchor-id="${cssAnchorName}"]`)) return;

    // Use stored alignment offset for original content (since spinner shows during processing before AI injection)
    const alignmentOffsets = getAlignmentOffsets(anchor);
    const alignmentOffset = alignmentOffsets?.original || { x: 0, y: 0 };
    
    const spinner = createSpinner(cssAnchorName, spinnerSize, alignmentOffset);
    
    // Insert next to anchor
    anchor.insertAdjacentElement('afterend', spinner);
  }

  /**
   * Show toggle button, replacing any existing spinner
   */
  showToggleButton(anchor: HTMLAnchorElement): void {
    const cssAnchorName = anchor.getAttribute(DATA_ATTRIBUTES.CSS_ANCHOR_NAME) || '';

    // Don't create toggle button if already exists
    if ((anchor.parentElement as HTMLElement).querySelector(`[${DATA_ATTRIBUTES.TOGGLE_BUTTON}][data-anchor-id="${cssAnchorName}"]`)) return;

    // Remove any existing spinner
    const existingSpinner = (anchor.parentElement as HTMLElement).querySelector(`[${DATA_ATTRIBUTES.SPINNER}="true"][data-anchor-id="${cssAnchorName}"]`);
    if (existingSpinner) {
      existingSpinner.remove();
    }

    // Get button size from toggle contract
    const toggleContract = getToggleContract(anchor);
    const buttonSize = toggleContract?.buttonSize || 'large';

    // Use stored alignment offset based on current toggle state
    const alignmentOffsets = getAlignmentOffsets(anchor);
    const isShowingAI = toggleContract?.isShowingAI() || false;
    const alignmentOffset = alignmentOffsets ? (isShowingAI ? alignmentOffsets.ai : alignmentOffsets.original) : { x: 0, y: 0 };

    // Create and show toggle button instantly
    const toggleButton = createToggleButton(
      () => toggleHeadline(anchor),
      cssAnchorName,
      buttonSize,
      alignmentOffset
    );

    anchor.insertAdjacentElement('afterend', toggleButton);
  }

  /**
   * Hide all Unbait UI elements from anchor
   */
  hideUnbaitUI(anchor: HTMLAnchorElement): void {
    const cssAnchorName = anchor.getAttribute(DATA_ATTRIBUTES.CSS_ANCHOR_NAME);

    // Hide spinner
    const spinner = (anchor.parentElement as HTMLElement).querySelector(`[${DATA_ATTRIBUTES.SPINNER}="true"][data-anchor-id="${cssAnchorName}"]`);

    if (spinner) {
      hideSpinner(spinner as HTMLElement);
    }

    // Remove toggle button
    const toggleButton = (anchor.parentElement as HTMLElement).querySelector(`[${DATA_ATTRIBUTES.TOGGLE_BUTTON}][data-anchor-id="${cssAnchorName}"]`);
    if (toggleButton) {
      toggleButton.remove();
    }
  }

  /**
   * Clean up all UI elements managed by this controller.
   * Removes all spinners and toggle buttons from the DOM.
   */
  cleanup(): void {
    try {
      // Remove all spinners
      const spinners = document.querySelectorAll(`[${DATA_ATTRIBUTES.SPINNER}="true"]`);
      spinners.forEach(spinner => spinner.remove());

      // Remove all toggle buttons
      const toggleButtons = document.querySelectorAll(`[${DATA_ATTRIBUTES.TOGGLE_BUTTON}="true"]`);
      toggleButtons.forEach(button => button.remove());
    } catch (error) {
      console.error('❌ Error during UI cleanup:', error);
    }
  }

  /**
   * No restore needed for UI controller as it only manages temporary UI elements.
   */
  restore?(): void {
    // UI elements don't need restoration - they are always recreated fresh
  }
}