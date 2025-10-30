// Mark content script as loaded to prevent duplicate injections
(window as any).__UNBAIT_CONTENT_SCRIPT_LOADED = true;

import { initializeExecution } from './content';
initializeExecution();