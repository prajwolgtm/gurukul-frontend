import { useLanguage } from '../i18n/language';

export default function ExamReportProgress({ stats }) {
  const { t, format } = useLanguage();
  return (
    <>
      <section className="marks-summary-grid mb-3" aria-label={t('Exam marks progress')}>
        {[
          ['Total Students', stats.totalStudents],
          ['Marks Entered', stats.marksEntered],
          ['Marks pending', stats.marksPending],
          ['Absent entries', stats.marksAbsent]
        ].map(([label, count]) => (
          <div className="marks-summary-card" key={label}>
            <span>{t(label)}</span>
            <strong>{count == null ? '—' : format(count)}</strong>
          </div>
        ))}
      </section>
      <p className="text-muted small">{t('Marks progress counts each student’s subjects separately.')}</p>
    </>
  );
}
