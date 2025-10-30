import { DATA_ATTRIBUTES, SPINNER_BUTTON_SIZES } from '../content-script/constants';
import { XYOffset } from '../content-script/toggle-contract-storage';

/**
 * Get localized message using Chrome i18n API
 */
function getLocalizedMessage(key: string): string {
  try {
    const message = chrome.i18n.getMessage(key);
    return message || `[${key}]`;
  } catch (error) {
    console.error('i18n error:', error);
    return `[${key}]`;
  }
}

/**
 * Create a spinner element for showing processing state at specified position
 */
export function createSpinner(
  cssAnchorName: string, 
  size: 'small' | 'large' = 'large', 
  alignmentOffset: XYOffset = { x: 0, y: 0 }
): HTMLElement {
  const spinner = document.createElement('div');
  spinner.setAttribute(DATA_ATTRIBUTES.SPINNER, 'true');
  spinner.setAttribute('data-anchor-id', cssAnchorName);
  spinner.setAttribute('data-button-size', size);
  
  // Only set position-anchor - all other styles are handled by CSS
  spinner.style.setProperty("position-anchor", cssAnchorName);

  spinner.style.transform = `translate(${alignmentOffset.x}px, ${alignmentOffset.y}px) translate(0,100%)`;
  spinner.style.width = size === 'small' ? `${SPINNER_BUTTON_SIZES.small}px` : `${SPINNER_BUTTON_SIZES.large}px`;
  spinner.style.height = size === 'small' ? `${SPINNER_BUTTON_SIZES.small}px` : `${SPINNER_BUTTON_SIZES.large}px`;
  
  // Add localized helpful tooltip
  spinner.title = getLocalizedMessage('spinnerTooltipWorking');

  // SVG ripple spinner with Unbait colors
  spinner.innerHTML = `
    <svg viewBox="0 0 44 44" xmlns="http://www.w3.org/2000/svg" stroke="#3b82f6">
      <g fill="none" fill-rule="evenodd" stroke-width="3">
        <circle cx="22" cy="22" r="1">
          <animate attributeName="r" begin="0s" dur="1.8s" values="1; 20" calcMode="spline" keyTimes="0; 1" keySplines="0.165, 0.84, 0.44, 1" repeatCount="indefinite"/>
          <animate attributeName="stroke-opacity" begin="0s" dur="1.8s" values="1; 0" calcMode="spline" keyTimes="0; 1" keySplines="0.3, 0.61, 0.355, 1" repeatCount="indefinite"/>
        </circle>
        <circle cx="22" cy="22" r="1">
          <animate attributeName="r" begin="-0.9s" dur="1.8s" values="1; 20" calcMode="spline" keyTimes="0; 1" keySplines="0.165, 0.84, 0.44, 1" repeatCount="indefinite"/>
          <animate attributeName="stroke-opacity" begin="-0.9s" dur="1.8s" values="1; 0" calcMode="spline" keyTimes="0; 1" keySplines="0.3, 0.61, 0.355, 1" repeatCount="indefinite"/>
        </circle>
      </g>
    </svg>
  `;

  spinner.title = getLocalizedMessage('spinnerTooltipGenerating');
  spinner.style.display = 'block';

  return spinner;
}

/**
 * Hide spinner
 */
export function hideSpinner(spinner: HTMLElement): void {
  spinner.style.display = 'none';
  spinner.remove();
}