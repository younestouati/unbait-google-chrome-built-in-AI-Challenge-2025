import { useI18n } from '../hooks/use-i18n-simple';
import { parseHighlights } from '../utils/i18n-highlight';

interface SettingsChangedViewProps {
  domain: string;
  onDismiss: () => void;
}

export function SettingsChangedView({ domain, onDismiss }: SettingsChangedViewProps) {
  const { t } = useI18n();

  return (
    <div className="view-container">
      <div className="view-content">
        <h2>{parseHighlights(t('settingsChangedViewTitle', domain))}</h2>
        <p>
          {t('settingsChangedViewText', domain)}
        </p>
        <div style={{ marginTop: '4rem' }}>
          <button onClick={onDismiss} className="btn btn-secondary">
            {t('gotItButton')}
          </button>
        </div>
      </div>
    </div>
  );
}
