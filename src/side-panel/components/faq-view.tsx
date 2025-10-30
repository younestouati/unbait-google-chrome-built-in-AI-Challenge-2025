import { useState } from 'react';
import { useI18n } from '../hooks/use-i18n-simple';

interface FAQItemProps {
  question: string;
  answer: string;
}

function FAQItem({ question, answer }: FAQItemProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="faq-item">
      <button
        className="faq-question"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
      >
        <span className="faq-question-text">{question}</span>
        <span className="faq-toggle">{isOpen ? '−' : '+'}</span>
      </button>
      {isOpen && (
        <p className="faq-answer">{answer}</p>
      )}
    </div>
  );
}

export function FAQView() {
  const { t } = useI18n();

  return (
    <div className="view-container">
      <div className="view-content">
        <div className="faq-header">
          <h2>{t('faqViewTitle')}</h2>
        </div>

        <FAQItem
          question={t('faqWhatIsQuestion')}
          answer={t('faqWhatIsAnswer')}
        />

        <FAQItem
          question={t('faqHowWorksQuestion')}
          answer={t('faqHowWorksAnswer')}
        />

        <FAQItem
          question={t('faqAllLinksQuestion')}
          answer={t('faqAllLinksAnswer')}
        />

        <FAQItem
          question={t('faqAllPagesQuestion')}
          answer={t('faqAllPagesAnswer')}
        />

        <FAQItem
          question={t('faqEnableEverywhereQuestion')}
          answer={t('faqEnableEverywhereAnswer')}
        />

        <FAQItem
          question={t('faqTrackingQuestion')}
          answer={t('faqTrackingAnswer')}
        />

        <FAQItem
          question={t('faqLanguagesQuestion')}
          answer={t('faqLanguagesAnswer')}
        />

        <FAQItem
          question={t('faqRemoveIconQuestion')}
          answer={t('faqRemoveIconAnswer')}
        />

        <FAQItem
          question={t('faqMistakesQuestion')}
          answer={t('faqMistakesAnswer')}
        />
      </div>
    </div>
  );
}
