import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarOff, HeartPulse, UserMinus } from 'lucide-react';
import api from '../api/client';

const categories = [
  { key: 'leave', label: 'On leave today', Icon: CalendarOff, empty: 'No students on leave today' },
  { key: 'sick', label: 'Sick', Icon: HeartPulse, empty: 'No students currently marked sick' },
  { key: 'absent', label: 'Absent today', Icon: UserMinus, empty: 'No students marked absent today' }
];

const date = value => new Intl.DateTimeFormat('en-IN', {
  day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata'
}).format(new Date(value));

const sessionLabel = key => key.replaceAll('_', ' ').replace(/^./, letter => letter.toUpperCase());

function rowDetails(row, category) {
  if (category === 'sick') return 'Last marked sick on ' + date(row.markedSickAt);
  if (category === 'leave' && row.approvedLeave) {
    return 'Approved leave · ' + date(row.approvedLeave.start) + ' to ' + date(row.approvedLeave.end);
  }
  return row.sessions.map(sessionLabel).join(', ');
}

export default function TodayAttendance({ canOpenProfiles }) {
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
      <header><h2 id="today-attendance-title">Today’s attendance</h2>{data && <small>{date(data.date)} · IST</small>}</header>
      {error && <div className="alert alert-warning" role="alert">{error}{' '}
        <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setAttempt(n => n + 1)}>Retry</button>
      </div>}
      {!data && !error && <p role="status">Loading today’s attendance…</p>}
      {data && (
        <>
          <div className="today-attendance-totals" role="group" aria-label="Choose attendance list">
            {categories.map(({ key, label, Icon }) => (
              <button type="button" key={key} data-category={key} aria-pressed={selected === key} onClick={() => setSelected(key)}>
                <Icon size={19} aria-hidden="true" />
                <span>{label}</span>
                <strong>{data.lists?.[key]?.length ?? 0}</strong>
              </button>
            ))}
          </div>
          <div className="today-attendance-list">
            <h3>{current.label}</h3>
            {selected === 'sick' && <p>Sick entries stay here until staff mark the student well in their profile.</p>}
            {selected !== 'sick' && !data.hasAttendance && <p>Hostel attendance has not been recorded today.</p>}
            {students.length === 0 ? <p className="mb-0">{current.empty}</p> : (
              <ul aria-label={current.label}>
                {students.map(student => (
                  <li key={student.id}>
                    <div>
                      {canOpenProfiles ? <Link to={'/students/' + student.id + '/profile'}>{student.name}</Link> : <b>{student.name}</b>}
                      <small>{student.admissionNo}</small>
                    </div>
                    <span>{rowDetails(student, selected)}</span>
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
