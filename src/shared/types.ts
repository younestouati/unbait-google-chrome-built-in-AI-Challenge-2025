export type DomainSettings = {
  enabled: boolean; // Whether the domain is currently enabled (allows disable without losing data)
  enabledAt: number;
  usesHeadlineHighlights: 'undetermined' | 'yes' | 'no';
  language?: string; // ISO language code (e.g., 'en', 'da', 'de')
  headlineOptions?: {
    length: 'short' | 'medium' | 'long' | 'extra-long';
    customContext?: string; // If not set, use language-appropriate default
  };
  // future fields: lastScrapedAt?: number; userOptions?: { … }
}

export type ModelDownloadState = {
  availability: 'unavailable' | 'downloadable' | 'downloading' | 'available';
  downloadProgress: number; // 0-100, only meaningful when downloading
  error: string | null;
  lastUpdated: number; // timestamp
}

export type Relevancy =
  | 'irrelevant-in-header'
  | 'irrelevant-in-nav'
  | 'irrelevant-in-menu'
  | 'irrelevant-in-footer'
  | 'irrelevant-no-text'
  | 'irrelevant-inline-link'
  | 'irrelevant-not-slug-based'
  | 'relevant';

export type ProcessingStatus = 
  | 'pending' 
  | 'fetched' 
  | 'ai-ready' 
  | 'ai-processing' 
  | 'completed' 
  | 'failed';

export interface LinkRecord {
  href: string;
  lastSeen: number;
  source: 'background' | 'content';
  relevancy: Relevancy;
  linkText?: string | null; // the text content of the link, if available
  articleText?: string; // the full article text content
  articleTitle?: string; // the extracted article title
  generatedHeadline?: string; // the AI-generated headline
  highlightedSubstring?: string; // substring of generatedHeadline to be visually highlighted
  highlightingAttempted?: boolean; // whether highlighting has been attempted (prevents re-processing)
  processingStatus: ProcessingStatus; // current processing state
  priority?: number; // optional priority for sorting. Lower number means link should be processed earlier (it is located higher up in the page)
  failureReason?: string; // reason for failure if status is 'failed'
  failureDetails?: {
    timestamp: number; // when the failure occurred
    stage: 'fetch' | 'extract' | 'ai-headline' | 'ai-highlight'; // which stage failed
    errorMessage?: string; // the error message
    errorType?: string; // error constructor name (e.g., 'TypeError', 'NetworkError')
    httpStatus?: number; // HTTP status code if applicable
    articleLength?: number; // length of extracted text if extraction succeeded but was too short
    aiServiceAvailable?: boolean; // whether AI service was available at time of failure
    summarizerLength?: 'short' | 'medium' | 'long' | 'extra-long'; // which summarizer was attempted
    retryCount?: number; // how many times this has been retried
  };
}
