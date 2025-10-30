import { useI18n } from '../hooks/use-i18n-simple';
import { parseHighlights } from '../utils/i18n-highlight';

interface JustEnabledViewProps {
  domain: string;
  onDismiss: () => void;
}

export function JustEnabledView({ domain, onDismiss }: JustEnabledViewProps) {
  const { t } = useI18n();

  // Helper function to render domain title with styled domain
  const renderDomainTitle = () => {
    const message = t('domainEnabledTitle', domain);
    // Simple approach: replace the domain in the message with styled version
    const domainIndex = message.indexOf(domain);
    if (domainIndex === -1) return message;

    const before = message.slice(0, domainIndex);
    const after = message.slice(domainIndex + domain.length);

    return (
      <>
        {before}
        <span style={{ color: '#e0ca1d', fontWeight: '700' }}>{domain}</span>
        {after}
      </>
    );
  };

  return (
    <div className="view-container">
      <div className="view-content">
        <h2>{renderDomainTitle()}</h2>

        <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1rem', marginTop: '2rem' }}>
          <p style={{ margin: 0 }}>
            Unbait is processing headlines on this page. It may take a few minutes to catch up the first time it's enabled.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.25rem', alignItems: 'center', marginTop: '2rem', background: "#e1ca1d" }}>
          <span style={{ 
            border: '2px solid #e1ca1d',
            borderRadius: '50%',
            width: '30px',
            height: '30px',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}>
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#196198" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, width: '22px', marginTop: '-1px' }}>
              <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/>
            <path d="M12 9v4"/>
            <path d="M12 17h.01"/>
          </svg>
          </span>
          <h3 style={{color: '#196198', margin: 0}}>{t('aiWarningTitle')}</h3>
        </div>
        <p style={{borderLeft: '3px solid #e1ca1d', paddingLeft: '8px', paddingTop: '0.5rem'}}>{parseHighlights(t('aiWarningText'))}</p>

        <div style={{ marginTop: '4rem' }}>
          <button onClick={onDismiss} className="btn btn-secondary">
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
