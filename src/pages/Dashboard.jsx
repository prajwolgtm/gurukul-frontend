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
import './dashboard.css';

const number = new Intl.NumberFormat('en-IN');
const format = value => number.format(value ?? 0);
const date = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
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
      <small>{detail}</small>
    </Tag>
  );
}

function Panel({ title, href, link = 'View all', children }) {
  return (
    <section className="overview-box overview-panel">
      <header>
        <h2>{title}</h2>
        {href && <Link to={href}>{link}<ArrowRight size={15}/></Link>}
      </header>
      {children}
    </section>
  );
}

function Empty({ icon: Icon, children }) {
  return <div className="overview-empty"><Icon size={24}/>{children}</div>;
}

function Departments({ departments = [], href }) {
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
    <Panel title="Students by department" href={href}>
      {!total ? <Empty icon={GraduationCap}>No department records yet</Empty> : (
        <div className="overview-departments">
          <div className="overview-chart" style={{ background: 'conic-gradient(' + ring + ')' }}>
            <div><strong>{format(total)}</strong><span>Students</span></div>
          </div>
          <ul>{segments.map(({ department, color, count }, index) => (
            <li key={department || index}>
              <i style={{ background: color }}/>
              <span>{department || 'Unassigned'}</span>
              <strong>{format(count)}</strong>
              <small>{Math.round(count / total * 100)}%</small>
            </li>
          ))}</ul>
        </div>
      )}
    </Panel>
  );
}

function Requests({ requests = {}, href, year }) {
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
        <div className="overview-switch" role="group" aria-label="Request type">
          <button aria-pressed={type === 'leave'} onClick={() => setType('leave')}><CalendarOff size={16}/>Leave<span>{format(requests.leave?.total)}</span></button>
          <button aria-pressed={type === 'visit'} onClick={() => setType('visit')}><UsersRound size={16}/>Visits<span>{format(requests.visit?.total)}</span></button>
        </div>
        <div className="overview-bar" aria-hidden="true">
          {categories.map(([label, count, color]) => count ? <i key={label} style={{ flex: count, background: color }} /> : null)}
        </div>
        <ul aria-live="polite">
          {categories.map(([label, count, color]) => <li key={label}><i style={{ background: color }}/>{label}<strong>{format(count)}</strong></li>)}
        </ul>
      </div>
    </Panel>
  );
}

function Activity({ activity = {}, exams, route }) {
  return (
    <>
      <Panel title="Recent exams" href={route('/exams')}>
        <div className="overview-exam-count">{format(exams?.total)} exams · {format(exams?.completed)} completed · {format(exams?.ongoing)} ongoing</div>
        {activity.exams?.length ? activity.exams.slice(0, 4).map((exam, i) => (
          <div className="overview-item" key={exam.id || i}>
            <span className="overview-symbol"><NotebookPen size={17}/></span>
            <div><strong>{exam.name}</strong><small>{exam.subject}</small></div>
            <span className="overview-status" data-status={exam.status}>{exam.status?.replaceAll('-', ' ')}</span>
          </div>
        )) : <Empty icon={NotebookPen}>No exams in this academic year</Empty>}
      </Panel>
      <Panel title="Recent results" href={route('/exam-results')}>
        {activity.results?.length ? activity.results.slice(0, 4).map((result, i) => (
          <div className="overview-item" key={result.id || i}>
            <span className="overview-symbol">{result.studentName?.trim().slice(0, 1) || <Award size={17}/>}</span>
            <div><strong>{result.studentName || result.examName || 'Published result'}</strong>
              {result.studentName && <small>{result.examName}</small>}
            </div>
            <b>{result.percentage == null ? '—' : Math.round(result.percentage) + '%'}</b>
          </div>
        )) : <Empty icon={Award}>No results published yet</Empty>}
      </Panel>
    </>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const [academicYear, setAcademicYear] = useState(null);
  const [dashboard, setDashboard] = useState(null);
  const [retry, setRetry] = useState(0);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);
  const items = getNavigation(user?.role);
  const route = path => items.find(item => item.to === path)?.to;
  const attendance = route('/attendance') || ([ROLES.TEACHER, ROLES.HOD, ROLES.COORDINATOR].includes(user?.role) && route('/classes'));
  const name = (user?.personalInfo?.fullName || user?.fullName || '').trim().split(/\s+/)[0];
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
          <h1>Namaste{name && ', ' + name}</h1>
          <div className="overview-actions">
            {attendance && <Link to={attendance}><ClipboardCheck size={17}/>{attendance === '/attendance' ? 'Hostel attendance' : 'Class attendance'}</Link>}
            <div className="overview-year">
              <CalendarDays size={16}/>
              <AcademicYearFilter value={academicYear} onChange={setAcademicYear} compact showAllOption={false} />
            </div>
          </div>
        </div>
      </section>
      {[ROLES.ADMIN, ROLES.PRINCIPAL, ROLES.CARETAKER].includes(user?.role) &&
        <TodayAttendance canOpenProfiles={user.role !== ROLES.CARETAKER} />}
      {error ? (
        <div className="overview-box overview-error" role="alert">
          <CircleAlert size={20}/> The overview couldn’t load.
          <button type="button" onClick={() => setRetry(value => value + 1)}><RefreshCw size={16}/>Try again</button>
        </div>
      ) : loading ? (
        <div className="overview-stats overview-loading" role="status">
          <span className="visually-hidden">Loading overview</span>
          {[1, 2, 3, 4].map(key => <div className="overview-box" key={key} />)}
        </div>
      ) : (
        <>
          <section className="overview-stats" aria-label="School statistics">
            <Stat icon={GraduationCap} label="Active students" tone="green" href={route('/students')} value={format(stats.students?.active)} detail={format(stats.students?.graduated) + ' graduated'}/>
            <Stat icon={Contact} label="Teachers" tone="blue" href={route('/teachers')} value={format(stats.teachers?.total)} detail="Active teaching staff"/>
            <Stat icon={LibraryBig} label="Active classes" tone="gold" href={route('/classes')} value={format(stats.classes?.active)} detail={format(stats.classes?.total) + ' classes in total'}/>
            <Stat icon={CalendarCheck} label="Attendance" tone="purple" href={route('/reports')} value={stats.attendance?.totalSessions && Number.isFinite(rate) ? rate + '%' : '—'} detail={format(stats.attendance?.totalSessions) + ' class sessions'}/>
          </section>
          <div className="overview-grid">
            <Departments departments={stats.students?.byDepartment} href={route('/departments')}/>
            <Requests requests={stats.requests} href={route('/requests')} year={academicYear}/>
            <Activity activity={dashboard?.recentActivity} exams={stats.exams} route={route}/>
          </div>
        </>
      )}
      <Panel title="Quick access">
        <div className="overview-quick">
          {shortcuts.map(({ to, Icon, label }) => <Link key={to} to={to}><Icon size={18}/>{label}<ArrowUpRight size={15}/></Link>)}
        </div>
      </Panel>
    </div>
  );
}
