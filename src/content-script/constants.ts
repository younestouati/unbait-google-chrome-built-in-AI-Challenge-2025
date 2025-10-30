export const DATA_ATTRIBUTES = {
  ORIGINAL_CONTENT: 'data-unbait-original-content',
  AI_GENERATED_CONTENT: 'data-unbait-ai-generated-content',
  HIDE: 'data-unbait-hide',
  TOGGLE_BUTTON: 'data-unbait-toggle-button',
  SPINNER: 'data-unbait-spinner',
  HIGHLIGHTING_APPLIED: 'data-unbait-highlighting-applied',
  STYLE_TAG: 'data-unbait-style-tag',
  CSS_ANCHOR_NAME:  "data-unbait-css-anchor-name-original-headline",
  CSS_ANCHOR_NAME_AI_GENERATED_CONTENT_APPENDIX: "-ai-headline",
  ANCHOR_PROCESSED: 'data-unbait-processed', // Values: 'in-place' | 'injected'
  ANCHOR_NAME_SET: 'data-unbait-anchor-name-set', // Marks elements where we set anchor-name
  SIAMESE_TWIN_OF: 'data-unbait-siamese-twin-of', // Points to siamese twin group ID of main twin
  SIAMESE_TWIN_MAIN: 'data-unbait-siamese-twin-main', // Marks the main twin with siamese twin group ID
} as const;

export const CSS_CLASSES = {
  TOGGLE_ON: 'unbait-toggle-on',
  TOGGLE_OFF: 'unbait-toggle-off',
  TOGGLE_HIDDEN: 'unbait-toggle-hidden',
} as const;

export const CSS_RULE_IDS = {
  SIAMESE_TWIN_HIDE_PREFIX: 'unbait-hide-twins-',
} as const;

export const PROCESSING_STATES = {
  IDLE: 'idle',
  PROCESSING: 'processing', 
  COMPLETED: 'completed',
} as const;

export const MESSAGE_TYPES = {
  DOMAIN_VISITED: 'DOMAIN_VISITED',
  REPORT_LINKS: 'REPORT_LINKS',
  REPORT_HIGHLIGHTING_RESULT: 'REPORT_HIGHLIGHTING_RESULT',
  ACTIVE_TAB: 'ACTIVE_TAB',
  INACTIVE_TAB: 'INACTIVE_TAB',
} as const;

export const SPINNER_BUTTON_SIZES = {
  small: 20,
  large: 25,
} as const;