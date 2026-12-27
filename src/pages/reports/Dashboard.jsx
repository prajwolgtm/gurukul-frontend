import { useLanguage as usePageLanguage } from '../../i18n/language';
import { useEffect, useState } from 'react';
import { Alert, Badge, Card, Spinner } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarDays, ClipboardCheck, ListChecks, Clock, FileText, CircleCheck, Award } from 'lucide-react';
import { AcademicEmpty, AcademicHeader } from '../AcademicUI';
import AcademicYearFilter from '../../components/AcademicYearFilter';
import { getNavigation } from '../../components/RoleBasedNav';
import { useAuth } from '../../store/auth';
import api from '../../api/client';

function ReportPanel({ title, href, action, children }) {
  const { t: translateLabel } = usePageLanguage();
  return (
    <Card className="academic-report-panel">
      <Card.Header className="d-flex justify-content-between align-items-center">
        <h5>{translateLabel(title)}</h5>
        <Link to={href}>{action} <ArrowRight size={15} aria-hidden="true" /></Link>
      </Card.Header>
      <Card.Body>{children}</Card.Body>
    </Card>
  );
}

const subjectName = subject => subject?.name || (typeof subject === 'string' && !/^[a-f0-9]{24}$/i.test(subject) ? subject : '');

const Dashboard = () => {
  const { t: translateLabel } = usePageLanguage();
  const { user } = useAuth();
  const routes = getNavigation(user?.role).map(item => item.to);
  const showExams = routes.includes('/exam-results');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [academicYear, setAcademicYear] = useState(null);

  useEffect(() => {
    if (!showExams || academicYear === null) return;
    let active = true;
    setLoading(true);
    setError('');
    const params = academicYear ? { academicYear } : {};
    api.get('/exam-reports/dashboard', { params })
      .then(({ data: response }) => {
        if (!active) return;
        if (response?.success) setData(response.data);
        else setError(response?.message || 'Could not load exam reports.');
      })
      .catch(e => { if (active) setError(e?.response?.data?.message || e.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [academicYear, showExams]);

  const stats = data?.examStatistics;
  const metrics = [
    ['Total exams', stats?.totalExams, FileText],
    ['Completed', stats?.completedExams, CircleCheck],
    ['Ongoing', stats?.ongoingExams, Clock],
    ['Scheduled', stats?.scheduledExams, CalendarDays]
  ];
  const shortcuts = [
    ['/reports/daily-attendance', 'Daily attendance report', ClipboardCheck],
    ['/classes', 'Class attendance', ListChecks],
    ['/attendance', 'Hostel attendance', CalendarDays],
    ['/requests', 'Requests & approvals', FileText]
  ].filter(([href]) => href === '/reports/daily-attendance' || routes.includes(href));

  return (
    <div className="academic-page">
      <AcademicHeader title={translateLabel("Reports")} description={showExams ? translateLabel("Review exam progress, published results and attendance.") : translateLabel("Review daily attendance by student and session.")}>
        {showExams && <AcademicYearFilter value={academicYear} onChange={setAcademicYear} showAllOption={false} size="sm" />}
      </AcademicHeader>

      {showExams && loading && <div className="text-center my-4"><Spinner role="status"><span className="visually-hidden">{translateLabel("Loading reports")}</span></Spinner></div>}
      {error && <Alert variant="danger">{translateLabel(error)}</Alert>}
      {showExams && !loading && !error && data && (
        <>
          <div className="academic-metrics">
            {metrics.map(([name, value, Icon]) => (
              <div key={name}>
                <Icon size={18} aria-hidden="true" />
                <span>{name}</span>
                <strong>{value ?? '—'}</strong>
              </div>
            ))}
          </div>
          <div className="academic-reports">
            <ReportPanel title={translateLabel("Upcoming exams")} href="/exams" action="All exams">
              {!data.upcomingExams?.length && <AcademicEmpty title={translateLabel("No exams in the next 30 days")} icon={CalendarDays} />}
              {data.upcomingExams?.map(exam => (
                <div className="academic-report-row" key={exam.examId}>
                  <div>
                    <strong>{exam.examName}</strong>
                    <small>{[subjectName(exam.subject), new Date(exam.startDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })].filter(Boolean).join(' · ')}</small>
                  </div>
                  <Badge bg="secondary">{translateLabel(exam.status)}</Badge>
                </div>
              ))}
            </ReportPanel>
            <ReportPanel title={translateLabel("Published results")} href="/exam-results" action="All results">
              {!data.recentResults?.length && <AcademicEmpty title={translateLabel("No published results yet")} icon={Award} />}
              {data.recentResults?.map((result, index) => (
                <div className="academic-report-row" key={index}>
                  <div><strong>{result.studentName || result.studentId}</strong><small>{[result.examName, subjectName(result.subject)].filter(Boolean).join(' · ')}</small></div>
                  <Badge bg="success">{result.percentage == null ? '—' : `${Math.round(result.percentage)}%`}</Badge>
                </div>
              ))}
            </ReportPanel>
            <ReportPanel title={translateLabel("Subject performance")} href="/exam-results" action="Details">
              {!data.subjectPerformance?.length && <AcademicEmpty title={translateLabel("No subject results yet")} icon={FileText} />}
              {data.subjectPerformance?.map((subject, index) => (
                <div className="academic-report-row" key={index}>
                  <div><strong>{subjectName(subject.subject) || translateLabel("Unspecified subject")}</strong><small>{subject.totalStudents}{" " + translateLabel("students")}</small></div>
                  <div><strong>{subject.averagePercentage}{translateLabel("% average")}</strong><small>{subject.passPercentage}{translateLabel("% passed")}</small></div>
                </div>
              ))}
            </ReportPanel>
          </div>
        </>
      )}
      <nav className="academic-shortcuts" aria-label={translateLabel("Attendance and request reports")}>
        {shortcuts.map(([href, label, Icon]) => (
          <Link key={href} to={href}><Icon size={18} aria-hidden="true" />{translateLabel(label)}<ArrowRight size={16} aria-hidden="true" /></Link>
        ))}
      </nav>
    </div>
  );
};

export default Dashboard;
