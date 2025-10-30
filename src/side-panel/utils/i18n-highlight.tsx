/**
 * Utility to parse <highlight> tags in i18n strings and render them as spans with className="highlight"
 *
 * Usage:
 * const text = t('someKey'); // "This is <highlight>important</highlight> text"
 * return <p>{parseHighlights(text)}</p>;
 */
export function parseHighlights(text: string): (string | JSX.Element)[] {
  // Split by <highlight> tags and process
  const parts = text.split(/(<highlight>.*?<\/highlight>)/g);

  return parts.map((part, index) => {
    if (part.startsWith('<highlight>') && part.endsWith('</highlight>')) {
      const content = part.slice(11, -12); // Remove <highlight> and </highlight>
      return (
        <span key={index} className="highlight">
          {content}
        </span>
      );
    }
    return part;
  });
}
