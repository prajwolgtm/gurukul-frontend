import { useLanguage } from '../i18n/language';

export default function StudentSubjectMarks({ marks }) {
  const { t } = useLanguage();
  return (
    <ul className="list-unstyled small mb-0 mt-1">
      {marks.map(mark => (
        <li key={mark.subject} className="mb-1">
          <strong>{mark.name || mark.subjectName}</strong>{' '}
          {mark.status === 'Absent' ? t('Absent') : mark.status === 'Pending' ? t('Pending') : (
            <span>{mark.marksObtained ?? '—'}/{mark.maxMarks ?? '—'} · {t(mark.status)}</span>
          )}
          {mark.teacherRemarks?.trim() && <div className="text-muted text-break">{mark.teacherRemarks}</div>}
        </li>
      ))}
    </ul>
  );
}
