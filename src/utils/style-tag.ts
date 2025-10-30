import { DATA_ATTRIBUTES, CSS_CLASSES } from '../content-script/constants';

export function injectStyleTag() {
    const styleElement = document.createElement('style');
    styleElement.setAttribute(DATA_ATTRIBUTES.STYLE_TAG, 'true');
    styleElement.textContent = `
      [${DATA_ATTRIBUTES.HIDE}],
      [${DATA_ATTRIBUTES.HIDE}]::before,
      [${DATA_ATTRIBUTES.HIDE}]::after  {
        display: none!important;
        content: "" !important;
      }

      *:has(>[${DATA_ATTRIBUTES.HIDE}])::after {
        display: none!important;
        content: "" !important;
      }

      [${DATA_ATTRIBUTES.HIDE}] {
        display: none !important;
      }

      [${DATA_ATTRIBUTES.AI_GENERATED_CONTENT}]:before,
      [${DATA_ATTRIBUTES.AI_GENERATED_CONTENT}]:after,
      [${DATA_ATTRIBUTES.AI_GENERATED_CONTENT}] *:before,
      [${DATA_ATTRIBUTES.AI_GENERATED_CONTENT}] *:after
       {
        content: none !important;
      }

      /* Toggle Button Base Styles */
      [${DATA_ATTRIBUTES.TOGGLE_BUTTON}] {
        position: fixed !important;
        background-image: url(${chrome.runtime.getURL("lightbulb.svg")}) !important;
        border-radius: 100% !important;
        background-color: white !important;
        border: 1px solid #e0ca1c !important;
        padding: 0 !important;
        outline: 0 !important;
        box-shadow: 0 0 0px 0px #fff, 0 0 7px 1px #e0ca1c !important;
        background-size: 90% 90% !important;
        background-position: center !important;
        background-repeat: no-repeat !important;
        cursor: pointer !important;
        z-index: 1 !important;
        position-area: block-start inline-end;
      }

      [${DATA_ATTRIBUTES.TOGGLE_BUTTON}]:focus-visible {
        outline: 3px solid cornflowerblue !important;
      }

      [${DATA_ATTRIBUTES.TOGGLE_BUTTON}]:hover {
        box-shadow: 0 0 0px 0px #fff, 0 0 7px 1px #e0ca1c !important;
      }

      /* Spinner Base Styles */
      [${DATA_ATTRIBUTES.SPINNER}] {
        position: fixed !important;
        z-index: 1 !important;
        cursor: default !important;
        position-area: block-start inline-end;
      }

      [${DATA_ATTRIBUTES.SPINNER}] svg {
        width: 100% !important;
        height: 100% !important;
      }

      /* Toggle Button State Classes */
      .${CSS_CLASSES.TOGGLE_ON} {
        filter: none !important;
        opacity: 1 !important;
        outline: 0 !important;
        box-shadow: 0 0 0px 0px #fff, 0 0 7px 1px #e0ca1c !important;
      }

      .${CSS_CLASSES.TOGGLE_OFF} {
        filter: grayscale(100%) !important;
        opacity: 0.8 !important;
        box-shadow: none !important;
      }

      /* Toggle Button Animation Classes */
      .${CSS_CLASSES.TOGGLE_HIDDEN} {
        filter: opacity(0) !important;
      }
    `;
    document.head.appendChild(styleElement);
}

export function removeStyleTag() {
    const styleElement = document.querySelector(`[${DATA_ATTRIBUTES.STYLE_TAG}]`);
    if (styleElement) {
        styleElement.remove();
    }
}
