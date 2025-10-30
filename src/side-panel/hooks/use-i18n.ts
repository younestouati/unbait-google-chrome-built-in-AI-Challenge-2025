import React from 'react';

/**
 * Simple hook for Chrome extension i18n API
 */
interface I18nReturn {
  t: (key: string, substitutions?: string | string[]) => string;
  tStyled: (key: string, substitutions?: string | string[], styles?: Record<string, React.CSSProperties>) => React.ReactNode;
}

export function useI18n(): I18nReturn {
  const getMessage = (key: string, substitutions?: string | string[]) => {
    try {
      const message = chrome.i18n.getMessage(key, substitutions);
      // Fallback to key if message is empty (helps with debugging)
      return message || `[${key}]`;
    } catch (error) {
      console.error('i18n error:', error);
      return `[${key}]`;
    }
  };

  const getStyledMessage = (key: string, substitutions?: string | string[], styles?: Record<string, React.CSSProperties>): React.ReactNode => {
    const message = getMessage(key, substitutions);
    
    if (!styles) {
      return message;
    }

    // Parse HTML-like tags and apply styles
    const parts: React.ReactNode[] = [];
    let currentIndex = 0;
    let partIndex = 0;

    // Find all <tag>content</tag> patterns
    const tagRegex = /<(\w+)>(.*?)<\/\1>/g;
    let match;

    while ((match = tagRegex.exec(message)) !== null) {
      const [fullMatch, tagName, content] = match;
      const beforeMatch = message.slice(currentIndex, match.index);
      
      // Add text before the tag
      if (beforeMatch) {
        parts.push(React.createElement('span', { key: partIndex++ }, beforeMatch));
      }
      
      // Add styled content
      const style = styles[tagName] || {};
      parts.push(
        React.createElement('span', { key: partIndex++, style }, content)
      );
      
      currentIndex = match.index + fullMatch.length;
    }
    
    // Add remaining text
    const remaining = message.slice(currentIndex);
    if (remaining) {
      parts.push(React.createElement('span', { key: partIndex++ }, remaining));
    }
    
    return parts.length > 1 ? React.createElement(React.Fragment, {}, ...parts) : message;
  };

  return { t: getMessage, tStyled: getStyledMessage };
}