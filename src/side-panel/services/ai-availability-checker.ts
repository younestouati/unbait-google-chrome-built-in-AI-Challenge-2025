/**
 * Service to check Chrome AI API availability and model download status
 */

/// <reference path="../types/chrome-ai.d.ts" />

export type ModelStatus = 'not-supported' | 'ready' | 'needs-download';

/**
 * Check Chrome AI model availability status
 * @returns Model status: 'not-supported', 'ready', or 'needs-download'
 */
export async function checkModelStatus(): Promise<ModelStatus> {
  try {
    // Check if Summarizer API exists
    if (!self.Summarizer) {
      return 'not-supported';
    }

    // Check availability
    const availability = await self.Summarizer.availability();

    if (availability === 'unavailable') {
      return 'not-supported';
    } else if (availability === 'available') {
      return 'ready';
    } else {
      // 'downloadable' or 'downloading' - model needs to be downloaded
      return 'needs-download';
    }
  } catch (error) {
    console.error('Failed to check model status:', error);
    return 'not-supported';
  }
}
