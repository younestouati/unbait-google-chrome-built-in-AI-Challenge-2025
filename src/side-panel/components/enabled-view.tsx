import { useState, useEffect } from 'react';
import { useI18n } from '../hooks/use-i18n-simple';
import { parseHighlights } from '../utils/i18n-highlight';

interface EnabledViewProps {
  domain: string;
  onChangeSettings: () => void;
  onDisable: () => void;
}

export function EnabledView({ domain, onDisable }: EnabledViewProps) {
  const { t } = useI18n();
  const [length, setLength] = useState<'short' | 'medium' | 'long' | 'extra-long'>('medium');
  const [hasCustomContext, setHasCustomContext] = useState(false);

  useEffect(() => {
    async function loadSettings() {
      const response = await chrome.runtime.sendMessage({
        type: 'GET_DOMAIN_SETTINGS',
        domain
      });

      if (response?.settings?.headlineOptions) {
        setLength(response.settings.headlineOptions.length);
        setHasCustomContext(Boolean(response.settings.headlineOptions.customContext));
      }
    }

    loadSettings();
  }, [domain]);

  const lengthText = length === 'extra-long' ? 'extra long' : length;
  const promptText = hasCustomContext ? t('customPromptText') : t('defaultPromptText');

  return (
    <div className="view-container">
      <div className="view-content">
        <h2>{parseHighlights(t('enabledViewTitle', domain))}</h2>

        <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1rem', marginTop: '2rem' }}>
          <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, marginTop: '0.125rem' }}>
            <circle cx="12" cy="12" r="10"/>
            <path d="m9 12 2 2 4-4"/>
          </svg>
          <p style={{ margin: 0 }}>
            {parseHighlights(t('enabledViewActiveText', [lengthText, promptText]))}
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1rem' }}>
          <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, marginTop: '0.125rem' }}>
            <rect width="18" height="18" x="3" y="3" rx="2"/>
            <path d="M15 3v18"/>
            <path d="m8 9 3 3-3 3"/>
          </svg>
          <p style={{ margin: 0 }}>
            {t('enabledViewClosePanelText')}
          </p>
        </div>
      </div>

      <div className="fixed-footer">
        <button onClick={onDisable} className="btn btn-danger">
          {t('disableButtonText', domain)}
        </button>
      </div>
    </div>
  );
}
