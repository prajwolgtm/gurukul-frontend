import { useLanguage as usePageLanguage } from '../../i18n/language';
import { Download } from 'lucide-react';
import { AcademicHeader } from '../AcademicUI';
import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Card, Spinner, Alert, Table, Badge, Button, Row, Col, Form } from 'react-bootstrap';
import api from '../../api/client';
import { examMarksAPI } from '../../api/exams';
import { useAuth } from '../../store/auth';
import { ROLES } from '../../utils/roles';
import StudentSubjectMarks from '../../components/StudentSubjectMarks';

const StudentReport = () => {
  const { t: translateLabel } = usePageLanguage();
  const { studentId } = useParams();
  const { user } = useAuth();
  const teacher = user?.role === ROLES.TEACHER;
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [pdfFilters, setPdfFilters] = useState({
    academicYear: '',
    term: '',
    examType: ''
  });

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get(`/exam-reports/student/${studentId}`, { params: { includeUnpublished: teacher } });
      if (data?.success) setReport(data.data);
      else setError(data?.message || 'Failed to load report');
    } catch (e) {
      setError(e?.response?.data?.message || e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [studentId, teacher]);

  if (loading) return <div className="text-center"><Spinner /></div>;
  if (error) return <Alert variant="danger">{translateLabel(error)}</Alert>;
  if (!report) return null;

  const o = report.overview;

  const handleDownloadPDF = async () => {
    try {
      const params = {};
      if (pdfFilters.academicYear) params.academicYear = pdfFilters.academicYear;
      if (pdfFilters.term) params.term = pdfFilters.term;
      if (pdfFilters.examType) params.examType = pdfFilters.examType;
      await examMarksAPI.downloadStudentMarksheet(studentId, params);
    } catch (error) {
      setError(error?.response?.data?.message || 'Failed to download PDF');
    }
  };

  return (
    <div className="academic-page">
      <AcademicHeader title={translateLabel("Student exam report")} />
      <Card className="mb-3">
        <Card.Body>
          <Row className="g-3 align-items-center">
            <Col>
          <h5 className="mb-1">{report.student.name} <Badge bg="secondary">{report.student.studentId}</Badge></h5>
          <div className="text-muted small">{translateLabel("Dept:") + " "}{report.student.department || '-'} • AY: {report.student.academicYear || '-'}</div>
          <div className="text-muted small mt-2">
            {translateLabel("Exams:") + " "}{o.totalExams}{" " + translateLabel("• Pass:") + " "}{o.passedExams}{" " + translateLabel("• Fail:") + " "}{o.failedExams}{" " + translateLabel("• Avg:") + " "}{o.averagePercentage}{translateLabel("% • Best:") + " "}{o.highestPercentage}%
          </div>
            </Col>
            <Col xs={12}>
              <div className="academic-actions">
                <Form.Select
                  size="sm"
                  aria-label={translateLabel("Marksheet year")}
                  className="w-auto"
                  value={pdfFilters.academicYear}
                  onChange={(e) => setPdfFilters({ ...pdfFilters, academicYear: e.target.value })}
                >
                  <option value="">{translateLabel("All Years")}</option>
                  <option value="2024-25">2024-25</option>
                  <option value="2023-24">2023-24</option>
                </Form.Select>
                <Form.Select
                  size="sm"
                  aria-label={translateLabel("Marksheet term")}
                  className="w-auto"
                  value={pdfFilters.term}
                  onChange={(e) => setPdfFilters({ ...pdfFilters, term: e.target.value })}
                >
                  <option value="">{translateLabel("All Terms")}</option>
                  <option value="1">{translateLabel("Term 1")}</option>
                  <option value="2">{translateLabel("Term 2")}</option>
                  <option value="annual">{translateLabel("Annual")}</option>
                </Form.Select>
                <Button variant="primary" size="sm" onClick={handleDownloadPDF}>
                  <Download size={16} aria-hidden="true" />{" " + translateLabel(teacher ? "Download published report cards" : "Download marksheet")}
                </Button>
              </div>
            </Col>
          </Row>
        </Card.Body>
      </Card>

      <Card className="mb-3">
        <Card.Header>{translateLabel("Subject Performance")}</Card.Header>
        <Card.Body>
          <Table responsive hover>
            <thead>
              <tr>
                <th>{translateLabel("Subject")}</th>
                <th>{translateLabel("Total Exams")}</th>
                <th>{translateLabel("Pass")}</th>
                <th>{translateLabel("Avg %")}</th>
                <th>{translateLabel("Pass %")}</th>
              </tr>
            </thead>
            <tbody>
              {report.subjectPerformance.map((s, idx) => (
                <tr key={idx}>
                  <td>{s.subject}</td>
                  <td>{s.totalExams}</td>
                  <td>{s.passedExams}</td>
                  <td>{s.averagePercentage}%</td>
                  <td>{s.passPercentage}%</td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card.Body>
      </Card>

      <Card>
        <Card.Header>{translateLabel("Recent Exams")}</Card.Header>
        <Card.Body>
          <Table responsive hover>
            <thead>
              <tr>
                <th>{translateLabel("Exam")}</th>
                <th>{translateLabel("Subject marks")}</th>
                <th>{translateLabel("Date")}</th>
                <th>{translateLabel("Attendance")}</th>
                <th>{translateLabel("Obtained")}</th>
                <th>%</th>
                <th>{translateLabel("Grade")}</th>
                <th>{translateLabel("Status")}</th>
              </tr>
            </thead>
            <tbody>
              {report.examResults.map((r, idx) => (
                <tr key={idx}>
                  <td>
                    {r.examName}
                    {r.isPublished === false && <div><Badge bg="secondary">{translateLabel("Unpublished")}</Badge></div>}
                    {r.examRemarks?.trim() && <details className="mt-1">
                      <summary>{translateLabel("Exam remarks")}</summary>
                      <div className="small text-break">{r.examRemarks}</div>
                    </details>}
                  </td>
                  <td>{r.marks.subjectMarks?.length ? <StudentSubjectMarks marks={r.marks.subjectMarks} /> : r.subject}</td>
                  <td>{new Date(r.date).toLocaleDateString()}</td>
                  <td>{r.attendance}</td>
                  <td>{r.marks.obtained ?? '—'}/{r.marks.total}</td>
                  <td>{r.marks.percentage == null ? '—' : `${Math.round(r.marks.percentage)}%`}</td>
                  <td>{r.grade || '-'}</td>
                  <td className={r.status === 'Fail' ? 'bg-danger fw-bold' : ''}>{translateLabel(r.status)}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card.Body>
      </Card>
    </div>
  );
};

export default StudentReport;
