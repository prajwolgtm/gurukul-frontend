import { useEffect, useRef, useState } from 'react';
import { getCurrentAcademicYear, getAcademicYearList } from '../api/academicYear';
import { useLanguage } from '../i18n/language';

const AcademicYearFilter = ({ value, onChange, showAllOption = true, size = 'md', compact = false }) => {
  const { t } = useLanguage();
  const [years, setYears] = useState([]);
  const [current, setCurrent] = useState('');
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  // Parents often provide an inline change handler. Only load the options on mount or retry.
  const selection = useRef({ value, onChange });
  useEffect(() => { selection.current = { value, onChange }; }, [value, onChange]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setFailed(false);
    Promise.allSettled([getCurrentAcademicYear(), getAcademicYearList(5, 2)]).then(([year, list]) => {
      if (!active) return;
      const options = list.value?.success && Array.isArray(list.value.data) ? [...list.value.data] : [];
      const selected = year.value?.data?.academicYear || options.find(item => item.isCurrent)?.value;
      if (selected && !options.some(item => item.value === selected)) {
        options.unshift({ value: selected, isCurrent: true });
      }
      setYears(options);
      setCurrent(selected || '');
      setFailed(!selected && !options.length);
      setLoading(false);
      if (!selection.current.value) selection.current.onChange?.(selected || '');
    });
    return () => { active = false; };
  }, [attempt]);

  if (failed) return <button type="button" className="btn btn-outline-secondary" onClick={() => setAttempt(count => count + 1)}>{t('Retry loading years')}</button>;
  return (
    <select
      aria-label={t('Academic year')}
      disabled={loading}
      value={loading ? '' : value || (showAllOption ? 'all' : current)}
      onChange={event => onChange?.(event.target.value === 'all' ? '' : event.target.value)}
      className={'form-select year-picker' + (size === 'sm' ? ' year-picker-small' : '')}
    >
      {loading ? <option value="">{t('Loading…')}</option> : <>
        {showAllOption && <option value="all">{t('All years')}</option>}
        {!showAllOption && !current && !value && <option value="">{t('Select year')}</option>}
        {years.map(year => (
          <option key={year.value} value={year.value}>
            {year.value}{year.isCurrent && !compact ? ' (' + t('Current') + ')' : ''}
          </option>
        ))}
      </>}
    </select>
  );
};

export default AcademicYearFilter;
