import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, ArrowUpRight, CalendarDays, CalendarCheck, CircleAlert, ClipboardCheck, Contact,
  GraduationCap, LibraryBig, NotebookPen, RefreshCw, Sun, UsersRound, CalendarOff, Award
} from 'lucide-react';
import { useAuth } from '../store/auth';
import { ROLES } from '../utils/roles';
import { getNavigation } from '../components/RoleBasedNav';
import TodayAttendance from '../components/TodayAttendance';
import AcademicYearFilter from '../components/AcademicYearFilter';
import api from '../api/client';
import teachersAPI from '../api/teachers';
import { useLanguage } from '../i18n/language';
import './dashboard.css';

const palette = ['#21745d', '#e8aa4c', '#7197c3', '#ad90bb', '#d67a66', '#7b9d75'];

function Stat({ label, value, icon: Icon, tone, detail, href }) {
  const Tag = href ? Link : 'div';
  return (
    <Tag className={'overview-box overview-stat tone-' + tone} to={href}>
      <div className="overview-stat-top">
        <span className="overview-symbol"><Icon size={21} /></span>
        {label}
        {href && <ArrowUpRight size={16} aria-hidden="true" />}
      </div>
      <strong>{value}</strong>
      {detail && <small>{detail}</small>}
    </Tag>
  );
}

function Panel({ title, href, link = 'View all', children }) {
  const { t } = useLanguage();
  return (
    <section className="overview-box overview-panel">
      <header>
        <h2>{t(title)}</h2>
        {href && <Link to={href}>{t(link)}<ArrowRight size={15}/></Link>}
      </header>
      {children}
    </section>
  );
}

function Empty({ icon: Icon, children }) {
  return <div className="overview-empty"><Icon size={24}/>{children}</div>;
}

function MyStudents({ userId }) {
  const { t } = useLanguage();
  const [students, setStudents] = useState(null);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setStudents(null);
    setError(false);
    teachersAPI.getMyStudents(controller.signal).then(data => {
      if (!controller.signal.aborted) setStudents(data.students);
    }).catch(() => {
      if (!controller.signal.aborted) setError(true);
    });
    return () => controller.abort();
  }, [userId, retry]);

  return (
    <Panel title="My Students">
      {error ? (
        <div className="overview-error" role="alert">
          {t('Unable to load assigned students.')}
          <button type="button" onClick={() => setRetry(value => value + 1)}>{t('Try again')}</button>
        </div>
      ) : !students ? (
        <div role="status">{t('Loading…')}</div>
      ) : students.length === 0 ? (
        <Empty icon={GraduationCap}>{t('No students assigned yet')}</Empty>
      ) : (
        <div className="table-responsive">
          <table className="table align-middle mb-0">
            <thead><tr>
              <th scope="col">{t('Student')}</th>
              <th scope="col">{t('Admission')}</th>
              <th scope="col">{t('Veda')}</th>
              <th scope="col">{t('Standard')}</th>
            </tr></thead>
            <tbody>{students.map(student => (
              <tr key={student._id}>
                <td><Link to={`/students/${student._id}/profile`}>{student.fullName}</Link></td>
                <td>{student.admissionNo || '—'}</td>
                <td>{student.department?.name || '—'}</td>
                <td>{student.currentStandard || '—'}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}

function Departments({ departments = [], href }) {
  const { t, format } = useLanguage();
  const data = [...departments].filter(item => item.count > 0).sort((a, b) => b.count - a.count);
  const total = data.reduce((sum, item) => sum + item.count, 0);
  let position = 0;
  const segments = data.map((item, i) => {
    const start = position;
    position += item.count / total * 100;
    return { ...item, start, end: position, color: palette[i % palette.length] };
  });
  const ring = segments.map(({ start, end, color }) => {
    const gap = segments.length === 1 ? 0 : Math.min(.32, (end - start) / 5);
    return color + ' ' + start + '% ' + (end - gap) + '%, white ' + (end - gap) + '% ' + end + '%';
  }).join(', ');
  return (
    <Panel title="Active students by department" href={href}>
      {!total ? <Empty icon={GraduationCap}>{t('No active students by department')}</Empty> : (
        <div className="overview-departments">
          <div className="overview-chart" style={{ background: 'conic-gradient(' + ring + ')' }}>
            <div><strong>{format(total)}</strong><span>{t('Active students')}</span></div>
          </div>
          <ul>{segments.map(({ _id, department, color, count, shakhas = [] }, index) => (
            <li className="overview-department-row" key={_id || department || index}>
              <details>
                <summary>
                  <i style={{ background: color }}/>
                  <span>{t(department || 'Unassigned')}</span>
                  <strong>{format(count)}</strong>
                  <small>{Math.round(count / total * 100)}%</small>
                </summary>
                <ul aria-label={t('Shakhas')}>{shakhas.map(shakha => (
                  <li key={shakha.id || 'unassigned'}>
                    <span>{shakha.name || t(shakha.id ? 'Unknown Shakha' : 'No Shakha assigned')}</span>
                    <strong>{format(shakha.count)}</strong>
                  </li>
                ))}</ul>
              </details>
            </li>
          ))}</ul>
        </div>
      )}
    </Panel>
  );
}

function PendingMarks({ entries = [] }) {
  const { t, format } = useLanguage();
  return (
    <Panel title="Pending marks entry">
      {!entries.length ? <Empty icon={ClipboardCheck}>{t('No pending marks for your assigned students')}</Empty> : (
        <ul className="overview-pending-marks">{entries.map(entry => {
          const marksUrl = (studentId) => '/exams?' + new URLSearchParams({
            exam: entry.examId, subject: entry.subjectId, ...(studentId && { student: studentId })
          });
          return (
            <li key={entry.examId + ':' + entry.subjectId}>
              <div className="overview-pending-group">
                <div className="overview-pending-heading">
                  <h3>{entry.examName}<span>{entry.subjectName}</span></h3>
                  <strong>{t('{count} pending', { count: format(entry.students.length) })}</strong>
                </div>
                <ul>{entry.students.map(student => (
                  <li key={student._id}>
                    <Link to={marksUrl(student._id)}>{student.fullName}<ArrowUpRight size={14} aria-hidden="true" /></Link>
                    <span>{student.admissionNo}</span>
                  </li>
                ))}</ul>
                <Link className="overview-pending-subject-link" to={marksUrl()}>{t('Enter marks')}<ArrowRight size={15} aria-hidden="true" /></Link>
              </div>
            </li>
          );
        })}</ul>
      )}
    </Panel>
  );
}

function Requests({ requests = {}, href, year }) {
  const { t, format } = useLanguage();
  const [type, setType] = useState('leave');
  const data = requests[type] || {};
  const categories = [
    ['Pending', data.pending || 0, '#e7a541'],
    ['Approved', data.approved || 0, '#288468'],
    ['Rejected', data.rejected || 0, '#cf6c64']
  ];
  const known = categories.reduce((sum, [, count]) => sum + count, 0);
  const total = Math.max(data.total || 0, known);
  if (total > known) categories.push(['Other', total - known, '#a6b5af']);
  return (
    <Panel title="Requests" href={href && { pathname: href, search: '?' + new URLSearchParams({ tab: type, year: year || '' }) }} link="Review">
      <div className="overview-requests">
        <div className="overview-switch" role="group" aria-label={t('Request type')}>
          <button aria-pressed={type === 'leave'} onClick={() => setType('leave')}><CalendarOff size={16}/>{t('Leave')}<span>{format(requests.leave?.total)}</span></button>
          <button aria-pressed={type === 'visit'} onClick={() => setType('visit')}><UsersRound size={16}/>{t('Visits')}<span>{format(requests.visit?.total)}</span></button>
        </div>
        <div className="overview-bar" aria-hidden="true">
          {categories.map(([label, count, color]) => count ? <i key={label} style={{ flex: count, background: color }} /> : null)}
        </div>
        <ul aria-live="polite">
          {categories.map(([label, count, color]) => <li key={label}><i style={{ background: color }}/>{t(label)}<strong>{format(count)}</strong></li>)}
        </ul>
      </div>
    </Panel>
  );
}

function Activity({ activity = {}, exams, route }) {
  const { t, format } = useLanguage();
  return (
    <>
      <Panel title="Recent exams" href={route('/exams')}>
        <div className="overview-exam-count">{t('{total} exams · {completed} completed · {ongoing} ongoing', {
          total: format(exams?.total), completed: format(exams?.completed), ongoing: format(exams?.ongoing)
        })}</div>
        {activity.exams?.length ? activity.exams.slice(0, 4).map((exam, i) => (
          <div className="overview-item" key={exam.id || i}>
            <span className="overview-symbol"><NotebookPen size={17}/></span>
            <div><strong>{exam.name === 'Unnamed Exam' ? t('Unnamed Exam') : exam.name}</strong><small>{exam.subject}</small></div>
            <span className="overview-status" data-status={exam.status}>{t(exam.status?.replaceAll('-', ' '))}</span>
          </div>
        )) : <Empty icon={NotebookPen}>{t('No exams in this academic year')}</Empty>}
      </Panel>
      <Panel title="Recent results" href={route('/exam-results')}>
        {activity.results?.length ? activity.results.slice(0, 4).map((result, i) => (
          <div className="overview-item" key={result.id || i}>
            <span className="overview-symbol">{result.studentName?.trim().slice(0, 1) || <Award size={17}/>}</span>
            <div><strong>{result.studentName || result.examName || t('Published result')}</strong>
              {result.studentName && <small>{result.examName}</small>}
            </div>
            <b>{result.percentage == null ? '—' : Math.round(result.percentage) + '%'}</b>
          </div>
        )) : <Empty icon={Award}>{t('No results published yet')}</Empty>}
      </Panel>
    </>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const { t, locale, format } = useLanguage();
  const date = new Intl.DateTimeFormat(locale, {
    timeZone: 'Asia/Kolkata', weekday: 'long', month: 'long', day: 'numeric', year: 'numeric'
  });
  const [academicYear, setAcademicYear] = useState(null);
  const [dashboard, setDashboard] = useState(null);
  const [retry, setRetry] = useState(0);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);
  const items = getNavigation(user?.role);
  const route = path => items.find(item => item.to === path)?.to;
  const attendance = route('/attendance') || ([ROLES.TEACHER, ROLES.HOD, ROLES.COORDINATOR].includes(user?.role) && route('/classes'));
  const name = (user?.personalInfo?.fullName || user?.fullName || '').trim().split(/\s+/)[0];
  const teacher = user?.role === ROLES.TEACHER;
  const stats = dashboard?.statistics || {};
  const rate = stats.attendance?.rate;
  const shortcuts = items.filter(({ to }) => !['/', '/academic-year-settings', '/password-reset'].includes(to));

  useEffect(() => {
    if (academicYear === null) return;
    const controller = new AbortController();
    setLoading(true);
    setError(false);
    api.get('/dashboard/summary', {
      params: academicYear ? { academicYear } : {},
      signal: controller.signal
    }).then(({ data }) => {
      if (controller.signal.aborted) return;
      if (data?.success && data.data) setDashboard(data.data);
      else setError(true);
    }).catch(() => {
      if (!controller.signal.aborted) setError(true);
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [academicYear, retry]);

  return (
    <div className="overview">
      <section className="overview-welcome">
        <img src="/gurukul-campus.jpg" alt="" />
        <div>
          <p><Sun size={17} />{date.format(new Date())}</p>
          <h1>{t('Namaste')}{name && ', ' + name}</h1>
          <div className="overview-actions">
            {attendance && <Link to={attendance}><ClipboardCheck size={17}/>{t(attendance === '/attendance' ? 'Hostel attendance' : 'Class attendance')}</Link>}
            {route('/calendar') && <Link to="/calendar"><CalendarDays size={17}/>{t('Calendar')}</Link>}
            <div className="overview-year">
              <CalendarDays size={16}/>
              <AcademicYearFilter value={academicYear} onChange={setAcademicYear} compact showAllOption={false} />
            </div>
          </div>
        </div>
      </section>
      {teacher && !loading && !error && <PendingMarks entries={dashboard?.pendingMarks} />}
      {teacher && <MyStudents userId={user.id || user._id} />}
      {[ROLES.ADMIN, ROLES.PRINCIPAL, ROLES.CARETAKER, ROLES.TEACHER].includes(user?.role) &&
        <TodayAttendance canOpenProfiles={user.role !== ROLES.CARETAKER} />}
      {error ? (
        <div className="overview-box overview-error" role="alert">
          <CircleAlert size={20}/> {t('The overview couldn’t load.')}
          <button type="button" onClick={() => setRetry(value => value + 1)}><RefreshCw size={16}/>{t('Try again')}</button>
        </div>
      ) : loading ? (
        <div className="overview-stats overview-loading" role="status">
          <span className="visually-hidden">{t('Loading overview')}</span>
          {[1, 2, 3, 4].map(key => <div className="overview-box" key={key} />)}
        </div>
      ) : (
        <>
          <section className="overview-stats" aria-label={t(teacher ? 'Assigned student statistics' : 'School statistics')}>
            <Stat icon={GraduationCap} label={t(teacher ? 'Assigned students' : 'Active students')} tone="green" href={route('/students')} value={format(teacher ? stats.students?.total : stats.students?.active)}/>
            {!teacher && <Stat icon={Contact} label={t('Teachers')} tone="blue" href={route('/teachers')} value={format(stats.teachers?.total)} detail={t('Active teaching staff')}/>}
            <Stat icon={LibraryBig} label={t('Active classes')} tone="gold" href={teacher ? undefined : route('/classes')} value={format(stats.classes?.active)} detail={t('{count} classes in total', { count: format(stats.classes?.total) })}/>
            <Stat icon={CalendarCheck} label={t('Attendance')} tone="purple" href={teacher ? undefined : route('/reports')} value={stats.attendance?.totalSessions && Number.isFinite(rate) ? rate + '%' : '—'} detail={t('{count} class sessions', { count: format(stats.attendance?.totalSessions) })}/>
          </section>
          <div className="overview-grid">
            <Departments departments={stats.students?.byDepartment} href={route('/departments')}/>
            <Requests requests={stats.requests} href={route('/requests')} year={academicYear}/>
            <Activity activity={dashboard?.recentActivity} exams={stats.exams} route={teacher ? () => undefined : route}/>
          </div>
        </>
      )}
      <Panel title="Quick access">
        <div className="overview-quick">
          {shortcuts.map(({ to, Icon, label }) => <Link key={to} to={to}><Icon size={18}/>{t(label)}<ArrowUpRight size={15}/></Link>)}
        </div>
      </Panel>
    </div>
  );
}
