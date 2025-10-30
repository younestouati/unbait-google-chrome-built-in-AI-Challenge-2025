/**
 * Simple hook for Chrome extension i18n API - simplified version
 */
export function useI18n() {
  const t = (key: string, substitutions?: string | string[]) => {
    try {
      const message = chrome.i18n.getMessage(key, substitutions);
      return message || `[${key}]`;
    } catch (error) {
      console.error('i18n error:', error);
      return `[${key}]`;
    }
  };

  return { t };
}