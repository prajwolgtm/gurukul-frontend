import { useLanguage as usePageLanguage } from '../../i18n/language';
import { Download, Printer } from 'lucide-react';
import { AcademicHeader } from '../AcademicUI';
import ExamInstructions from '../../components/ExamInstructions';
import ExamReportProgress from '../../components/ExamReportProgress';
import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Card, Spinner, Alert, Table, Badge, Button, Dropdown, Modal } from 'react-bootstrap';
import api from '../../api/client';
import { examMarksAPI } from '../../api/exams';
import { useAuth } from '../../store/auth';
import { ROLES } from '../../utils/roles';

const ExamReport = () => {
  const { t: translateLabel } = usePageLanguage();
  const { id } = useParams();
  const { user } = useAuth();
  const canPublish = [ROLES.ADMIN, ROLES.COORDINATOR, ROLES.PRINCIPAL].includes(user?.role);
  const [showPublish, setShowPublish] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [publishNotice, setPublishNotice] = useState(null);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const downloadSubject = async (subjectId) => {
    try {
      await examMarksAPI.downloadSubjectMarksheet(id, subjectId);
    } catch (e) {
      alert(e?.response?.data?.message || 'Failed to download subject PDF');
    }
  };

  const downloadAllSubjects = async () => {
    const subjects = (report?.exam?.subjects && report.exam.subjects.length > 0)
      ? report.exam.subjects.map(s => s.subject?._id || s.subject)
      : report?.exam?.subject?._id
        ? [report.exam.subject._id]
        : [];
    for (const sid of subjects) {
      if (sid) {
        await downloadSubject(sid);
      }
    }
  };

  const downloadStudentPdf = async (studentId) => {
    try {
      await examMarksAPI.downloadStudentMarksheet(studentId, {
        examId: id,
        examType: report?.exam?.examType,
        academicYear: report?.exam?.academicYear
      });
    } catch (e) {
      alert(e?.response?.data?.message || 'Failed to download student PDF');
    }
  };

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get(`/exam-reports/exam/${id}`, { params: { format: 'detailed' } });
      if (data?.success) setReport(data.data);
      else setError(data?.message || 'Failed to load report');
    } catch (e) {
      setError(e?.response?.data?.message || e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [id]);

  const publishResults = async () => {
    setPublishing(true);
    setPublishNotice(null);
    try {
      const { data } = await api.put(`/exam-reports/exam/${id}/publish`);
      setShowPublish(false);
      setPublishNotice({ count: data.publishedCount });
      await load();
    } catch {
      setShowPublish(false);
      setPublishNotice({ error: true });
    } finally {
      setPublishing(false);
    }
  };

  if (loading) return <div className="text-center"><Spinner /></div>;
  if (error) return <Alert variant="danger">{translateLabel(error)}</Alert>;
  if (!report) return null;

  const stats = report.statistics;
  const readyToPublish = report.results?.filter(row => !row.result.isPublished &&
    (row.attendance === 'absent' || (row.marks.obtained !== null && row.marks.subjectMarks.every(subject => subject.status !== 'Pending')))).length || 0;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="academic-page">
      <AcademicHeader className="print-hide" title={translateLabel("Exam results")}>
          {report.canDownloadExamPdfs !== false && <Dropdown>
            <Dropdown.Toggle variant="outline-primary" size="sm">
              <Download size={16} aria-hidden="true" />{" " + translateLabel(report.wholeExamView ? "Assigned student PDFs" : "Download PDF")}
            </Dropdown.Toggle>
            <Dropdown.Menu>
              <Dropdown.Item onClick={() => examMarksAPI.downloadCompleteExamReport(id)}>
                {translateLabel("All-student result register")}
              </Dropdown.Item>
              <Dropdown.Item onClick={() => examMarksAPI.downloadCompleteExamReport(id, 'cards')}>
                {translateLabel("All student report cards")}
              </Dropdown.Item>
              <Dropdown.Divider />
              {report.exam.subject?._id && (
                <Dropdown.Item onClick={() => examMarksAPI.downloadSubjectMarksheet(id, report.exam.subject._id)}>
                  {translateLabel("Subject-wise Marksheet")}
                </Dropdown.Item>
              )}
              {report.exam.subjects && report.exam.subjects.length > 0 && report.exam.subjects.map((sub, idx) => (
                <Dropdown.Item key={idx} onClick={() => examMarksAPI.downloadSubjectMarksheet(id, sub.subject?._id || sub.subject)}>
                  {sub.subject?.name || sub.subject}{" " + translateLabel("Marksheet")}
                </Dropdown.Item>
              ))}
              {(report.exam.subjects?.length || report.exam.subject?._id) && (
                <Dropdown.Item onClick={downloadAllSubjects}>
                  {translateLabel("All Subjects (download all PDFs)")}
                </Dropdown.Item>
              )}
            </Dropdown.Menu>
          </Dropdown>}
          <Button variant="outline-secondary" size="sm" onClick={handlePrint}>
            <Printer size={16} aria-hidden="true" />{" " + translateLabel("Print results")}
          </Button>
          {canPublish && readyToPublish > 0 && (
            <Button size="sm" onClick={() => { setPublishNotice(null); setShowPublish(true); }}>
              {translateLabel('Publish results')}
            </Button>
          )}
      </AcademicHeader>

      {publishNotice && (
        <Alert variant={publishNotice.error ? 'danger' : 'success'} role="status">
          {translateLabel(publishNotice.error ? 'Failed to publish results' : publishNotice.count
            ? 'Report cards published: {count}' : 'No new results were published', { count: publishNotice.count })}
        </Alert>
      )}
      <Modal show={showPublish} onHide={() => !publishing && setShowPublish(false)} aria-labelledby="publish-results-title">
        <Modal.Header closeButton={!publishing}>
          <Modal.Title id="publish-results-title">{translateLabel('Publish results')}</Modal.Title>
        </Modal.Header>
        <Modal.Body>{translateLabel('Parents will be able to view and download the {count} ready report cards. Results with pending marks will stay unpublished.', { count: readyToPublish })}</Modal.Body>
        <Modal.Footer>
          <Button variant="outline-secondary" disabled={publishing} onClick={() => setShowPublish(false)}>{translateLabel('Cancel')}</Button>
          <Button disabled={publishing} onClick={publishResults}>{translateLabel(publishing ? 'Publishing…' : 'Publish results')}</Button>
        </Modal.Footer>
      </Modal>

      <Card className="mb-3">
        <Card.Body>
          <h5 className="mb-1">{report.exam.examName} <Badge bg="secondary">{report.exam.status}</Badge></h5>
          <div className="text-muted small">{report.exam.academicYear} • {report.exam.examType}</div>
          <div className="text-muted small mt-2">
            {translateLabel("Total:") + " "}{stats.totalStudents}{" " + translateLabel("• Present:") + " "}{stats.studentsPresent}{" " + translateLabel("• Absent:") + " "}{stats.studentsAbsent}{" " + translateLabel("• Pass:") + " "}{stats.studentsPassed}{" " + translateLabel("• Pass%:") + " "}{stats.passPercentage}%
          </div>
        </Card.Body>
      </Card>

      <ExamInstructions key={id} exam={report.exam} />

      <ExamReportProgress stats={stats} />

      {report.results && (
        <Card>
          <Card.Header className="print-hide">{translateLabel("Detailed Results")}</Card.Header>
          <Card.Body>
            <Table responsive hover className="table-print">
              <thead>
                <tr>
                  <th>{translateLabel("Student")}</th>
                  <th>{translateLabel("Subjects")}</th>
                  <th>{translateLabel("Attendance")}</th>
                  <th>{translateLabel("Obtained")}</th>
                  <th>%</th>
                  <th>{translateLabel("Grade")}</th>
                  <th>{translateLabel("Status")}</th>
                </tr>
              </thead>
              <tbody>
                {report.results.map(r => (
                  <tr key={r.student.id}>
                    <td>{r.student.name} <div className="text-muted small">{r.student.studentId}</div></td>
                    <td>
                      {r.marks.subjectMarks && r.marks.subjectMarks.length > 0 ? (
                        <div className="small">
                          {r.marks.subjectMarks.map((sm, i) => (
                            <div key={i} className={sm.status === 'Fail' ? 'bg-danger rounded px-1' : ''}>
                              <strong>{sm.name || sm.subjectName || sm.subject?.name || sm.subject || translateLabel("Subject")}</strong>{' '}
                              {sm.status === 'Absent' ? 'AB' : sm.marksObtained ?? '-'}/{sm.maxMarks ?? '-'}{' '}
                              ({translateLabel(sm.status || "Recorded")})
                              {sm.teacherRemarks && <div className="text-muted text-break">{sm.teacherRemarks}</div>}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <span className="text-muted">{translateLabel("No subject marks")}</span>
                      )}
                    </td>
                    <td>{translateLabel(r.attendance === 'unmarked' ? 'Not marked' : r.attendance)}</td>
                    <td>{r.marks.obtained ?? '-'}/{r.marks.total}</td>
                    <td>{r.marks.percentage == null ? '-' : `${r.marks.percentage.toFixed(2)}%`}</td>
                    <td>{r.result.grade || '-'}</td>
                  <td className="d-flex align-items-center gap-2">
                    <span className={r.result.status === 'Fail' ? 'bg-danger rounded px-2 py-1 fw-bold' : ''}>{translateLabel(r.result.status)}</span>
                    {r.canDownloadStudentPdf !== false && r.result.status !== 'pending' && <Button
                      size="sm"
                      variant="outline-primary"
                      className="ms-auto print-hide"
                      onClick={() => downloadStudentPdf(r.student.id)}
                    >
                      {translateLabel("PDF")}
                    </Button>}
                  </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </Card.Body>
        </Card>
      )}

      <style>{`
        @media print {
          .print-hide {
            display: none !important;
          }
          .table-print {
            font-size: 10px;
          }
          .table-print th,
          .table-print td {
            padding: 4px !important;
          }
          .card {
            border: none !important;
            box-shadow: none !important;
          }
        }
      `}</style>
    </div>
  );
};

export default ExamReport;
