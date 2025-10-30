import { useI18n } from '../hooks/use-i18n-simple';
import { parseHighlights } from '../utils/i18n-highlight';

interface NotEnabledViewProps {
  domain: string;
  isProcessing: boolean;
  hasHostPermission: boolean;
  onEnable: () => void;
}

export function NotEnabledView({ domain, isProcessing, hasHostPermission, onEnable }: NotEnabledViewProps) {
  const { t } = useI18n();

  const getButtonText = () => {
    if (isProcessing) {
      return t('workingButtonText');
    }
    return hasHostPermission ? t('enableForDomainButtonText', domain) : t('grantPermissionButtonText');
  };

  return (
    <div className="view-container">
      <div className="view-content">
        <h2>{parseHighlights(t('notEnabledViewTitle', domain))}</h2>
        <p>{t('notEnabledViewIntro', domain)}</p>

        <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1rem', marginTop: '2rem' }}>
          <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, marginTop: '0.125rem' }}>
            <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/>
            <path d="M14 2v4a2 2 0 0 0 2 2h4"/>
            <path d="M10 9H8"/>
            <path d="M16 13H8"/>
            <path d="M16 17H8"/>
          </svg>
          <p style={{ margin: 0 }} dangerouslySetInnerHTML={{ __html: t('notEnabledViewPublishesArticles') }} />
        </div>

        <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1rem' }}>
          <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, marginTop: '0.125rem' }}>
            <circle cx="12" cy="12" r="10"/>
            <line x1="12" x2="12" y1="8" y2="12"/>
            <line x1="12" x2="12.01" y1="16" y2="16"/>
          </svg>
          <p style={{ margin: 0 }} dangerouslySetInnerHTML={{ __html: t('notEnabledViewUsesClickbait') }} />
        </div>
      </div>

      <div className="fixed-footer">
        <button
          onClick={onEnable}
          disabled={isProcessing}
          className="btn btn-success"
        >
          {getButtonText()}
        </button>
      </div>
    </div>
  );
}
