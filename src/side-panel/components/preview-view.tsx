import { useState, useEffect } from 'react';
import { useI18n } from '../hooks/use-i18n-simple';
import { parseHighlights } from '../utils/i18n-highlight';

interface PreviewCandidate {
  href: string;
  originalHeadline: string;
  currentAIHeadline: string;
  priority: number;
}

interface PreviewViewProps {
  domain: string;
  length: 'short' | 'medium' | 'long' | 'extra-long';
  customContext: string;
  onApply: () => void;
  onBack?: () => void;
}

export function PreviewView({ domain, length, customContext, onApply, onBack }: PreviewViewProps) {
  const { t } = useI18n();
  const [previewCandidates, setPreviewCandidates] = useState<PreviewCandidate[]>([]);
  const [currentPreviewIndex, setCurrentPreviewIndex] = useState(0);
  const [previewHeadline, setPreviewHeadline] = useState<string>('');
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);
  const [previewError, setPreviewError] = useState<string>('');

  useEffect(() => {
    async function loadPreview() {
      setIsLoadingPreview(true);
      setPreviewError('');

      try {
        const response = await chrome.runtime.sendMessage({
          type: 'GET_PREVIEW_CANDIDATES',
          domain
        });

        if (!response.candidates || response.candidates.length === 0) {
          setPreviewError(t('previewNoHeadlinesError'));
          setIsLoadingPreview(false);
          return;
        }

        setPreviewCandidates(response.candidates);
        setCurrentPreviewIndex(0);

        // Request preview for first candidate
        await requestPreviewHeadline(response.candidates[0].href);
      } catch (error) {
        setPreviewError(t('previewFailedError'));
        setIsLoadingPreview(false);
      }
    }

    loadPreview();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [domain]);

  async function requestPreviewHeadline(href: string) {
    setIsLoadingPreview(true);
    setPreviewError('');

    try {
      const headlineOptions = {
        length,
        customContext: customContext.trim() || undefined
      };

      const response = await chrome.runtime.sendMessage({
        type: 'PREVIEW_HEADLINE',
        domain,
        href,
        headlineOptions
      });

      if (response.error) {
        setPreviewError(response.error);
      } else {
        setPreviewHeadline(response.previewHeadline);
      }
    } catch (error) {
      console.error('[Preview] Failed to generate preview headline:', error);
      setPreviewError(t('previewGenerateFailedError'));
    } finally {
      setIsLoadingPreview(false);
    }
  }

  function handleNextPreview() {
    const nextIndex = currentPreviewIndex + 1;
    if (nextIndex < previewCandidates.length) {
      setCurrentPreviewIndex(nextIndex);
      requestPreviewHeadline(previewCandidates[nextIndex].href);
    }
  }

  function handlePreviousPreview() {
    const prevIndex = currentPreviewIndex - 1;
    if (prevIndex >= 0) {
      setCurrentPreviewIndex(prevIndex);
      requestPreviewHeadline(previewCandidates[prevIndex].href);
    }
  }

  const lengthText = length === 'extra-long' ? 'extra long' : length;
  const promptText = customContext.trim() ? t('customPromptText') : t('defaultPromptText');

  return (
    <div className="view-container">
      <div className="view-content">
        <header>
          <h2>{parseHighlights(t('previewViewTitle', [lengthText, promptText]))}</h2>
        </header>

        {previewError && (
          <div className="error-message">
            {previewError}
          </div>
        )}

        {previewCandidates[currentPreviewIndex] && (
          <>
            <section style={{ marginTop: '1.5rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                <h3 className="section-label" style={{ margin: 0, flex: 1 }}>{t('previewForArticleLabel')}</h3>
                <div style={{ display: 'flex', gap: '0.25rem', flexShrink: 0 }}>
                  <button
                    onClick={handlePreviousPreview}
                    disabled={currentPreviewIndex === 0 || isLoadingPreview}
                    className="icon-btn"
                    title="Previous article"
                    aria-label="Previous article"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="10"/>
                      <path d="m12 8-4 4 4 4"/>
                      <path d="M16 12H8"/>
                    </svg>
                  </button>
                  <button
                    onClick={handleNextPreview}
                    disabled={currentPreviewIndex === previewCandidates.length - 1 || isLoadingPreview}
                    className="icon-btn"
                    title="Next article"
                    aria-label="Next article"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="10"/>
                      <path d="m12 16 4-4-4-4"/>
                      <path d="M8 12h8"/>
                    </svg>
                  </button>
                </div>
              </div>
              <a
                href={previewCandidates[currentPreviewIndex].href}
                target="_blank"
                rel="noopener noreferrer"
                className="external-link"
              >
                {previewCandidates[currentPreviewIndex].href} ↗
              </a>
            </section>

            <section style={{ marginTop: '1.5rem' }}>
              <h3 className="section-label">{t('previewCurrentHeadlineLabel')}</h3>
              <div className="content-box">
                {previewCandidates[currentPreviewIndex].currentAIHeadline}
              </div>
            </section>

            <section style={{ marginTop: '1.5rem' }}>
              <h3 className="section-label">{t('previewNewHeadlineLabel')}</h3>
              <div className="content-box">
                {isLoadingPreview ? (
                  <span className="shimmer-text">{t('previewGeneratingText')}</span>
                ) : (
                  previewHeadline || '—'
                )}
              </div>
            </section>
          </>
        )}
      </div>

      <div className="fixed-footer">
        <button
          onClick={onBack}
          className="btn btn-secondary"
        >
          {t('closePreviewButton')}
        </button>
        <button
          onClick={onApply}
          disabled={isLoadingPreview}
          className="btn btn-success"
        >
          {t('applyToButton', domain)}
        </button>
      </div>
    </div>
  );
}
