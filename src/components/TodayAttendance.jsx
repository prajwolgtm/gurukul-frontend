import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarOff, ChevronRight, HeartPulse, UserMinus } from 'lucide-react';
import api from '../api/client';
import { useLanguage } from '../i18n/language';

const categories = [
  { key: 'leave', label: 'On leave today', Icon: CalendarOff, empty: 'No students on leave today' },
  { key: 'sick', label: 'Sick', Icon: HeartPulse, empty: 'No students currently marked sick' },
  { key: 'absent', label: 'Absent today', Icon: UserMinus, empty: 'No students marked absent today' }
];

const sessionLabel = key => key.replaceAll('_', ' ').replace(/^./, letter => letter.toUpperCase());

function rowDetails(row, category, t, date) {
  if (category === 'sick') return t('Last marked sick on {date}', { date: date(row.markedSickAt) });
  if (category === 'leave' && row.approvedLeave) {
    return t('Approved leave · {start} to {end}', { start: date(row.approvedLeave.start), end: date(row.approvedLeave.end) });
  }
  return row.sessions.map(key => t(sessionLabel(key))).join(', ');
}

function StudentIdentity({ student, canOpenProfiles }) {
  return (
    <div>
      {canOpenProfiles ? <Link to={'/students/' + student.id + '/profile'}>{student.name}</Link> : <b>{student.name}</b>}
      <small>{student.admissionNo}</small>
    </div>
  );
}

function AbsencesBySession({ students, sessionOrder = [], canOpenProfiles }) {
  const { t, format } = useLanguage();
  const groups = new Map();
  for (const student of students) {
    for (const key of new Set(student.sessions || [])) {
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(student);
    }
  }
  const keys = [...new Set([...sessionOrder, ...groups.keys()])].filter(key => groups.has(key));

  return (
    <div className="today-absence-sessions">
      {keys.map(key => {
        const label = t(sessionLabel(key));
        const absent = groups.get(key);
        return (
          <details key={key} className="today-absence-session">
            <summary>
              <ChevronRight size={16} aria-hidden="true" />
              <span>{label}</span>
              <strong>{t('{count} absent', { count: format(absent.length) })}</strong>
            </summary>
            <ul aria-label={label}>
              {absent.map(student => (
                <li key={student.id}><StudentIdentity student={student} canOpenProfiles={canOpenProfiles} /></li>
              ))}
            </ul>
          </details>
        );
      })}
    </div>
  );
}

export default function TodayAttendance({ canOpenProfiles }) {
  const { t, locale, format } = useLanguage();
  const dateFormat = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });
  const date = value => dateFormat.format(new Date(value));
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [selected, setSelected] = useState('leave');

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      try {
        const { data } = await api.get('/attendance/today-status', { signal: controller.signal });
        if (!data?.data?.lists || !data.data.date) throw new Error('Attendance summary is unavailable.');
        if (!controller.signal.aborted) {
          setData(data.data);
          setError('');
        }
      } catch {
        if (!controller.signal.aborted) setError('Unable to load today’s attendance.');
      }
    };
    load();
    window.addEventListener('focus', load);
    return () => {
      controller.abort();
      window.removeEventListener('focus', load);
    };
  }, [attempt]);

  const current = categories.find(category => category.key === selected);
  const students = data?.lists?.[selected] || [];

  return (
    <section className="overview-box overview-panel today-attendance" aria-labelledby="today-attendance-title">
      <header><h2 id="today-attendance-title">{t('Today’s attendance')}</h2>{data && <small>{date(data.date)} · IST</small>}</header>
      {error && <div className="alert alert-warning" role="alert">{t(error)}{' '}
        <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setAttempt(n => n + 1)}>{t('Retry')}</button>
      </div>}
      {!data && !error && <p role="status">{t('Loading today’s attendance…')}</p>}
      {data && (
        <>
          <div className="today-attendance-totals" role="group" aria-label={t('Choose attendance list')}>
            {categories.map(({ key, label, Icon }) => (
              <button type="button" key={key} data-category={key} aria-pressed={selected === key} onClick={() => setSelected(key)}>
                <Icon size={19} aria-hidden="true" />
                <span>{t(label)}</span>
                <strong>{format(data.lists?.[key]?.length)}</strong>
              </button>
            ))}
          </div>
          <div className="today-attendance-list">
            <h3>{t(current.label)}</h3>
            {selected === 'sick' && <p>{t('Sick entries stay here until staff mark the student well in their profile.')}</p>}
            {selected !== 'sick' && !data.hasAttendance && <p>{t('Hostel attendance has not been recorded today.')}</p>}
            {students.length === 0 ? <p className="mb-0">{t(current.empty)}</p> : selected === 'absent' ? (
              <AbsencesBySession students={students} sessionOrder={data.sessionOrder} canOpenProfiles={canOpenProfiles} />
            ) : (
              <ul aria-label={t(current.label)}>
                {students.map(student => (
                  <li key={student.id}>
                    <StudentIdentity student={student} canOpenProfiles={canOpenProfiles} />
                    <span>{rowDetails(student, selected, t, date)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </section>
  );
}
