/**
 * Chrome storage keys and prefixes used throughout the application
 */
export const STORAGE_KEYS = {
  ENABLED_DOMAINS: 'unbait_enabled_domains',
  MODEL_DOWNLOAD_STATE: 'unbait_model_download_state'
} as const;

/**
 * Storage key prefixes for different data types
 */
export const STORAGE_PREFIXES = {
  LINK_RECORDS: 'linkRecords__',
  COMMON_TEXT: 'commonText__'
} as const;