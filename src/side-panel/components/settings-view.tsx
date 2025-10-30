import { useState, useEffect } from 'react';
import { useI18n } from '../hooks/use-i18n-simple';
import { parseHighlights } from '../utils/i18n-highlight';

interface SettingsViewProps {
  domain: string;
  onBack?: () => void; // Kept for compatibility but not used (back button is in main.tsx now)
  onPreview?: (length: 'short' | 'medium' | 'long' | 'extra-long', customContext: string) => void;
  onApply?: () => void; // Called when settings are applied without preview
  initialLength?: 'short' | 'medium' | 'long' | 'extra-long';
  initialCustomContext?: string;
}

export function SettingsView({ domain, onPreview, onApply, initialLength, initialCustomContext }: SettingsViewProps) {
  const { t } = useI18n();
  const [length, setLength] = useState<'short' | 'medium' | 'long' | 'extra-long'>('medium');
  const [customContext, setCustomContext] = useState<string>('');
  const [displayDomain, setDisplayDomain] = useState<string>(domain);
  const [originalLength, setOriginalLength] = useState<'short' | 'medium' | 'long' | 'extra-long'>('medium');
  const [originalCustomContext, setOriginalCustomContext] = useState<string>('');
  const [previewAvailable, setPreviewAvailable] = useState<boolean>(true); // Assume available until checked

  // Load current settings and check preview availability on mount
  useEffect(() => {
    async function loadSettings() {
      // Check preview availability
      const availabilityResponse = await chrome.runtime.sendMessage({
        type: 'CHECK_PREVIEW_AVAILABILITY',
        domain
      });
      setPreviewAvailable(availabilityResponse?.available ?? true);

      // If initial values are provided (coming from preview), use those
      if (initialLength !== undefined && initialCustomContext !== undefined) {
        setLength(initialLength);
        setCustomContext(initialCustomContext);

        // Still need to fetch original settings for comparison
        const response = await chrome.runtime.sendMessage({
          type: 'GET_DOMAIN_SETTINGS',
          domain
        });

        if (response?.settings?.headlineOptions) {
          setOriginalLength(response.settings.headlineOptions.length);
          setOriginalCustomContext(response.settings.headlineOptions.customContext || '');
        }

        setDisplayDomain(domain);
        return;
      }

      const response = await chrome.runtime.sendMessage({
        type: 'GET_DOMAIN_SETTINGS',
        domain
      });

      if (response?.settings) {
        // Use the actual stored domain (might be a parent domain)
        setDisplayDomain(domain);

        if (response.settings.headlineOptions) {
          const loadedLength = response.settings.headlineOptions.length;
          const loadedContext = response.settings.headlineOptions.customContext || '';

          setLength(loadedLength);
          setCustomContext(loadedContext);
          setOriginalLength(loadedLength);
          setOriginalCustomContext(loadedContext);
        }
      }
    }

    loadSettings();
  }, [domain, initialLength, initialCustomContext]);

  // Check if settings have changed from original
  const hasChanges = length !== originalLength || customContext !== originalCustomContext;

  function handlePreviewClick() {
    if (onPreview) {
      onPreview(length, customContext);
    }
  }

  function handleApplyClick() {
    // Send message to background script to update settings
    chrome.runtime.sendMessage({
      type: 'UPDATE_HEADLINE_SETTINGS',
      domain,
      headlineOptions: {
        length,
        customContext: customContext.trim() || undefined
      }
    });
    // Notify parent that settings were applied
    if (onApply) {
      onApply();
    }
  }

  return (
    <div className="view-container">
      <div className="view-content">
        <h2>{parseHighlights(t('settingsViewTitle', displayDomain))}</h2>

        <p>{t('settingsViewIntro')}</p>

        <div style={{ marginTop: '2rem', marginBottom: '2rem' }}>
          <label className="settings-label" htmlFor="headline-length-select">
            {t('settingsLengthLabel')}
          </label>
          <select
            id="headline-length-select"
            value={length}
            onChange={(e) => setLength(e.target.value as 'short' | 'medium' | 'long' | 'extra-long')}
            className="settings-select"
          >
            <option value="short">{t('lengthShort')}</option>
            <option value="medium">{t('lengthMedium')}</option>
            <option value="long">{t('lengthLong')}</option>
            <option value="extra-long">{t('lengthExtraLong')}</option>
          </select>
        </div>

        {/* Custom context prompt */}
        <div>
          <label className="settings-label" htmlFor="custom-context-textarea">
            {t('customPromptLabel')}
          </label>

          <textarea
            id="custom-context-textarea"
            value={customContext}
            onChange={(e) => setCustomContext(e.target.value)}
            placeholder={t('customPromptPlaceholder')}
            rows={4}
            className="settings-textarea"
            maxLength={1000}
          />

          <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '0.75rem', marginTop: '0.75rem' }}>
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, marginTop: '0.125rem', width: '18px' }}>
              <path d="M12.67 19a2 2 0 0 0 1.416-.588l6.154-6.172a6 6 0 0 0-8.49-8.49L5.586 9.914A2 2 0 0 0 5 11.328V18a1 1 0 0 0 1 1z"/>
              <path d="M16 8 2 22"/>
              <path d="M17.5 15H9"/>
            </svg>
            <p className="settings-helper-text">
              {t('customPromptHelper')}
            </p>
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1rem' }}>
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, marginTop: '0.125rem', width: '18px' }}>
              <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/>
              <path d="M12 9v4"/>
              <path d="M12 17h.01"/>
            </svg>
            <p className="settings-helper-text" style={{ margin: 0 }}>
              {t('customPromptWarning')}
            </p>
          </div>
        </div>
      </div>

      <div className="fixed-footer">
        {previewAvailable ? (
          <button
            onClick={handlePreviewClick}
            disabled={!hasChanges}
            className="btn btn-success"
          >
            {t('previewChangesButton')}
          </button>
        ) : (
          <button
            onClick={handleApplyClick}
            disabled={!hasChanges}
            className="btn btn-success"
          >
            {t('applyToButton', displayDomain)}
          </button>
        )}
      </div>
    </div>
  );
}
