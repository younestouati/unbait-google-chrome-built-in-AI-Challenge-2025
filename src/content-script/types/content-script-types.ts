import { LinkRecord } from '../../shared/types';

export type ProcessingState = 'idle' | 'processing' | 'completed';

export interface AnchorState {
  anchor: HTMLAnchorElement;
  state: ProcessingState;
  linkRecord?: LinkRecord;
  uiElements: {
    toggleButton?: HTMLElement;
    spinner?: HTMLElement;
    aiHeadline?: HTMLElement;
  };
}

export interface HeadlineToggleState {
  isShowingAI: boolean;
  hasAIContent: boolean;
}

export interface LinkProcessingEvent {
  type: 'linkDetected' | 'processingStarted' | 'headlineReady' | 'processingFailed';
  anchor: HTMLAnchorElement;
  linkRecord?: LinkRecord;
  error?: Error;
}

export interface ContentScriptConfig {
  domain: string;
  storageKey: string;
  isEnabled: boolean;
}