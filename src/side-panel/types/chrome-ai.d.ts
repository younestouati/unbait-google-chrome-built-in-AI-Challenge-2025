/**
 * TypeScript declarations for Chrome Built-in AI APIs
 * @see https://developer.chrome.com/docs/ai/built-in
 */

type AIAvailability = 'unavailable' | 'downloadable' | 'downloading' | 'available';

export interface DownloadProgressEvent extends Event {
  loaded: number;
  total: number;
}

interface AITextSession {
  ready: Promise<void>;
  destroy: () => void;
}

interface AISummarizerCreateOptions {
  monitor?: (monitor: EventTarget) => void;
}

interface SummarizerStatic {
  availability(): Promise<AIAvailability>;
  create(options?: AISummarizerCreateOptions): Promise<AITextSession>;
}

declare global {
  const Summarizer: SummarizerStatic | undefined;
}

export {};
