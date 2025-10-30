import { useState, useEffect } from 'react';
import { useI18n } from '../hooks/use-i18n-simple';
import { STORAGE_KEYS } from '../../shared/storage-keys';
import type { ModelDownloadState } from '../../shared/types';

interface ModelDownloadViewProps {
  onComplete: () => void;
}

export function ModelDownloadView({ onComplete }: ModelDownloadViewProps) {
  const { t } = useI18n();
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [status, setStatus] = useState<'downloadable' | 'downloading' | 'available'>('downloading');
  const [error, setError] = useState<string>('');

  // Read state from storage and subscribe to updates
  useEffect(() => {
    async function loadState() {
      try {
        const result = await chrome.storage.local.get(STORAGE_KEYS.MODEL_DOWNLOAD_STATE);
        const state = result[STORAGE_KEYS.MODEL_DOWNLOAD_STATE] as ModelDownloadState | undefined;

        if (state) {
          setStatus(state.availability as 'downloadable' | 'downloading' | 'available');
          setDownloadProgress(state.downloadProgress);

          if (state.error) {
            setError(state.error);
          }

          if (state.availability === 'available') {
            onComplete();
          }
        }
      } catch (err) {
        console.error('[ModelDownload] Failed to load state:', err);
        setError(t('modelDownloadError'));
      }
    }

    function handleStorageChange(changes: { [key: string]: chrome.storage.StorageChange }, areaName: string) {
      if (areaName !== 'local') return;

      const stateChange = changes[STORAGE_KEYS.MODEL_DOWNLOAD_STATE];

      if (stateChange && stateChange.newValue) {
        const newState = stateChange.newValue as ModelDownloadState;

        setStatus(newState.availability as 'downloadable' | 'downloading' | 'available');
        setDownloadProgress(newState.downloadProgress);

        if (newState.error) {
          setError(newState.error);
        }

        if (newState.availability === 'available') {
          onComplete();
        }
      }
    }

    // Load initial state
    loadState();

    // Subscribe to changes
    chrome.storage.onChanged.addListener(handleStorageChange);

    return () => {
      chrome.storage.onChanged.removeListener(handleStorageChange);
    };
  }, [onComplete, t]);

  // After ~90% progress the reported download progress seems to stall, presumably because the download is complete 
  // but the model needs to be unpacked and loaded into memory, which can take 1-2 minutes with no progress updates. 
  // We hide the percentage and show a reassuring message to prevent users from thinking it's stuck.
  const isInFinalizingStage = downloadProgress >= 88;

  const statusText = status === 'downloadable'
    ? t('modelDownloadStatusPreparing')
    : isInFinalizingStage
      ? t('modelDownloadStatusFinalizing')
      : t('modelDownloadStatusDownloading');

  return (
    <div className="view-container">
      <div className="view-content">
        <h2>{t('modelDownloadViewTitle')}</h2>

        <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1rem', marginTop: '2rem' }}>
          <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, marginTop: '0.125rem' }}>
            <path d="M12 18V5"/>
            <path d="M15 13a4.17 4.17 0 0 1-3-4 4.17 4.17 0 0 1-3 4"/>
            <path d="M17.598 6.5A3 3 0 1 0 12 5a3 3 0 1 0-5.598 1.5"/>
            <path d="M17.997 5.125a4 4 0 0 1 2.526 5.77"/>
            <path d="M18 18a4 4 0 0 0 2-7.464"/>
            <path d="M19.967 17.483A4 4 0 1 1 12 18a4 4 0 1 1-7.967-.517"/>
            <path d="M6 18a4 4 0 0 1-2-7.464"/>
            <path d="M6.003 5.125a4 4 0 0 0-2.526 5.77"/>
          </svg>
          <p style={{ margin: 0 }}>
            {t('modelDownloadViewExplanation')}
          </p>
        </div>

        {error ? (
          <div className="error-message">{error}</div>
        ) : (
          <>
            <div style={{
              padding: '1.5rem',
              background: 'rgba(255, 228, 94, 0.1)',
              borderRadius: '8px',
              marginTop: '2rem',
              marginBottom: '1rem'
            }}>
              <p style={{
                fontSize: '1.1rem',
                fontWeight: '600',
                margin: '0 0 0.5rem 0'
              }}>
                {t('modelDownloadStatusLabel')}
              </p>
              <p style={{
                fontSize: '1rem',
                margin: 0,
                color: '#FFE45E'
              }}>
                {statusText}
              </p>
            </div>

            <div className="progress-container">
              <div
                className="progress-bar"
                style={{ width: `${downloadProgress}%` }}
              />
            </div>

            {/* Only show percentage before finalizing stage to avoid appearing stuck */}
            {!isInFinalizingStage && (
              <p className="progress-text">
                {downloadProgress}%
              </p>
            )}

            <p className="helper-text" style={{ marginTop: '2rem' }}>
              {t('modelDownloadViewTimeEstimate')}
            </p>
          </>
        )}
      </div>
    </div>
  );
}
