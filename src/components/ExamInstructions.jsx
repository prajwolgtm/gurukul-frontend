import { ChevronDown, FileText } from 'lucide-react';
import { useLanguage } from '../i18n/language';

export default function ExamInstructions({ exam }) {
  const { t } = useLanguage();
  return (
    <details className="marks-exam-details mb-3">
      <summary>
        <FileText size={17} aria-hidden="true" />
        {t('Instructions & remarks')}
        <ChevronDown className="marks-exam-chevron" size={16} aria-hidden="true" />
      </summary>
      <dl>
        <div>
          <dt>{t('Instructions')}</dt>
          <dd>{exam?.instructions?.trim() || t('No instructions added.')}</dd>
        </div>
        <div>
          <dt>{t('Remarks')}</dt>
          <dd>{exam?.remarks?.trim() || t('No remarks added.')}</dd>
        </div>
      </dl>
    </details>
  );
}
