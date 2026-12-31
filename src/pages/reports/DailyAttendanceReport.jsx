import { useLanguage as usePageLanguage } from '../../i18n/language';
import { FileDown, Sheet } from 'lucide-react';
import { AcademicHeader } from '../AcademicUI';
import { useEffect, useState } from 'react';
import { Card, Row, Col, Spinner, Alert, Badge, Button, Form, Table } from 'react-bootstrap';
import api from '../../api/client';

const todayInIndia = () => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);

const DailyAttendanceReport = () => {
  const { t: translateLabel } = usePageLanguage();
  const [selectedDate, setSelectedDate] = useState(todayInIndia);
  const [reportMode, setReportMode] = useState('day');
  const [startDate, setStartDate] = useState(todayInIndia);
  const [endDate, setEndDate] = useState(todayInIndia);
  const [attendanceData, setAttendanceData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [downloading, setDownloading] = useState(false);
  const range = reportMode === 'range';
  const validPeriod = range ? startDate && endDate && startDate <= endDate : Boolean(selectedDate);
  const recordedRows = (attendanceData?.attendanceRecords || []).filter(record => record._id);

  const loadAttendance = async () => {
    if (!selectedDate) {
      setError('Please select a date');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const { data } = await api.get(`/attendance/daily/${selectedDate}`);
      if (data?.success) {
        setAttendanceData(data.data);
      } else {
        setError(data?.message || 'Failed to load attendance data');
      }
    } catch (e) {
      setError(e?.response?.data?.message || e.message || 'Failed to load attendance');
      setAttendanceData(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedDate && !range) loadAttendance();
  }, [selectedDate, range]);

  const downloadReport = async format => {
    if (!validPeriod) return;
    setDownloading(true);
    setError('');
    try {
      const path = range ? 'range' : selectedDate;
      const { data } = await api.get(`/attendance/report/daily/${path}/${format}`, {
        responseType: 'blob',
        params: range ? { startDate, endDate } : undefined
      });
      const periodName = range ? `${startDate}_to_${endDate}` : selectedDate;
      const url = window.URL.createObjectURL(data);
      const link = document.createElement('a');
      link.href = url;
      link.download = `daily_attendance_${periodName}.${format === 'excel' ? 'xlsx' : 'pdf'}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => window.URL.revokeObjectURL(url), 1000);
    } catch (error) {
      const payload = error.response?.data;
      let message = payload?.message;
      if (payload instanceof Blob) {
        try { message = JSON.parse(await payload.text()).message; } catch { /* Fall back to the generic download error. */ }
      }
      setError(message || 'Could not download the attendance report.');
    } finally {
      setDownloading(false);
    }
  };

  const getStatusBadge = (status) => {
    const statusMap = {
      'Present': { bg: 'success', text: 'Present' },
      'Absent': { bg: 'danger', text: 'Absent' },
      'Sick': { bg: 'warning', text: 'Sick' },
      'Leave': { bg: 'info', text: 'Leave' }
    };
    const statusInfo = statusMap[status] || { bg: 'secondary', text: status || 'Unrecorded' };
    return <Badge bg={statusInfo.bg}>{translateLabel(statusInfo.text)}</Badge>;
  };

  const getOverallStatusBadge = (status) => {
    const statusMap = {
      'Excellent': { bg: 'success' },
      'Good': { bg: 'info' },
      'Average': { bg: 'warning' },
      'Poor': { bg: 'danger' }
    };
    const statusInfo = statusMap[status] || { bg: 'secondary' };
    return <Badge bg={statusInfo.bg}>{status || translateLabel("N/A")}</Badge>;
  };

  return (
    <div className="academic-page">
      <AcademicHeader title={translateLabel("Daily attendance")} description={translateLabel("Review a daily register or download attendance for a date range.")}>
            <Button
              variant="outline-primary"
              size="sm"
              onClick={() => downloadReport('pdf')}
              disabled={!validPeriod || downloading}
            >
              {downloading ? <Spinner size="sm" /> : <><FileDown size={16} aria-hidden="true" />{" " + translateLabel("Download PDF")}</>}
            </Button>
            <Button
              variant="outline-success"
              size="sm"
              onClick={() => downloadReport('excel')}
              disabled={!validPeriod || downloading}
            >
              {downloading ? <Spinner size="sm" /> : <><Sheet size={16} aria-hidden="true" />{" " + translateLabel("Download Excel")}</>}
            </Button>
      </AcademicHeader>
      <Card className="mb-3">
        <Card.Body>
          <Row className="g-3 align-items-end">
            <Col md={4}>
              <Form.Group controlId="daily-report-mode">
                <Form.Label>{translateLabel("Report period")}</Form.Label>
                <Form.Select value={reportMode} disabled={downloading} onChange={event => {
                  const mode = event.target.value;
                  if (mode === 'range' && selectedDate) {
                    setStartDate(selectedDate);
                    setEndDate(selectedDate);
                  }
                  setReportMode(mode);
                  setError('');
                }}>
                  <option value="day">{translateLabel("Single day")}</option>
                  <option value="range">{translateLabel("Custom date range")}</option>
                </Form.Select>
              </Form.Group>
            </Col>
            {range ? <>
              <Col md={4}>
                <Form.Group controlId="daily-report-start">
                  <Form.Label>{translateLabel("From date")}</Form.Label>
                  <Form.Control type="date" value={startDate} max={endDate || todayInIndia()} disabled={downloading}
                    onChange={event => setStartDate(event.target.value)} />
                </Form.Group>
              </Col>
              <Col md={4}>
                <Form.Group controlId="daily-report-end">
                  <Form.Label>{translateLabel("To date")}</Form.Label>
                  <Form.Control type="date" value={endDate} min={startDate} max={todayInIndia()} disabled={downloading}
                    onChange={event => setEndDate(event.target.value)} />
                </Form.Group>
              </Col>
            </> : <>
              <Col md={4}>
                <Form.Group controlId="daily-report-date">
                  <Form.Label>{translateLabel("Attendance date")}</Form.Label>
                  <Form.Control type="date" value={selectedDate} max={todayInIndia()}
                    onChange={event => setSelectedDate(event.target.value)} />
                </Form.Group>
              </Col>
              <Col md={4}>
                <Button variant="primary" onClick={loadAttendance} disabled={loading}>
                  {loading ? <Spinner size="sm" /> : translateLabel("Refresh")}
                </Button>
              </Col>
            </>}
          </Row>
          {range && <p className="small text-muted mt-3 mb-0">{translateLabel(validPeriod
            ? 'Downloads include all recorded attendance between the two dates.'
            : 'Choose valid attendance dates in order.')}</p>}
        </Card.Body>
      </Card>

      {error && (
        <Alert variant="danger" className="mb-3">
          {translateLabel(error)}
        </Alert>
      )}

      {!range && loading && (
        <div className="text-center my-4">
          <Spinner animation="border" />
          <p className="mt-2 text-muted">{translateLabel("Loading attendance data...")}</p>
        </div>
      )}

      {!range && attendanceData && !loading && (
        <>
          {/* Summary Cards */}
          <Row className="g-3 mb-3">
            <Col xs={6} md={3}>
              <Card className="h-100">
                <Card.Body>
                  <div className="text-muted small">{translateLabel("Total Students")}</div>
                  <h4 className="mb-0">{attendanceData.totalStudents || 0}</h4>
                </Card.Body>
              </Card>
            </Col>
            <Col xs={6} md={3}>
              <Card className="h-100">
                <Card.Body>
                  <div className="text-muted small">{translateLabel("Date")}</div>
                  <h6 className="mb-0">
                    {new Date(attendanceData.date).toLocaleDateString('en-IN', {
                      weekday: 'long',
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric'
                    })}
                  </h6>
                </Card.Body>
              </Card>
            </Col>
            <Col xs={6} md={3}>
              <Card className="h-100">
                <Card.Body>
                  <div className="text-muted small">{translateLabel("Total Sessions")}</div>
                  <h4 className="mb-0">
                    {attendanceData.sessions?.length || 0}
                  </h4>
                </Card.Body>
              </Card>
            </Col>
            <Col xs={6} md={3}>
              <Card className="h-100">
                <Card.Body>
                  <div className="text-muted small">{translateLabel("Average Attendance")}</div>
                  <h4 className="mb-0">
                    {recordedRows.length > 0
                      ? Math.round(
                          recordedRows.reduce(
                            (sum, record) => sum + (record.statistics?.attendancePercentage || 0),
                            0
                          ) / recordedRows.length
                        ) + '%'
                      : '—'}
                  </h4>
                </Card.Body>
              </Card>
            </Col>
          </Row>

          {/* Attendance Table */}
          <Card>
            <Card.Header className="bg-white border-0">
              <h6 className="mb-0">{translateLabel("Attendance Details")}</h6>
            </Card.Header>
            <Card.Body className="p-0">
              <div className="daily-report-table" tabIndex={0} role="region" aria-label={translateLabel("Attendance by session")}
                style={{ 
                  maxHeight: '600px', 
                  overflowY: 'auto',
                  overflowX: 'scroll',
                  width: '100%',
                  display: 'block',
                  position: 'relative'
                }}
              >
                <Table striped hover className="mb-0" style={{ width: 'auto', marginBottom: 0, tableLayout: 'auto' }}>
                  <thead className="sticky-top" style={{ position: 'sticky', top: 0, zIndex: 10 }}>
                    <tr>
                      <th style={{ position: 'sticky', left: 0, zIndex: 11, backgroundColor: '#f5f8f6', minWidth: '50px', whiteSpace: 'nowrap', padding: '8px' }}>{translateLabel("S.No")}</th>
                      <th style={{ position: 'sticky', left: '50px', zIndex: 11, backgroundColor: '#f5f8f6', minWidth: '100px', whiteSpace: 'nowrap', padding: '8px' }}>{translateLabel("Admission No")}</th>
                      <th style={{ position: 'sticky', left: '150px', zIndex: 11, backgroundColor: '#f5f8f6', minWidth: '150px', whiteSpace: 'nowrap', padding: '8px' }}>{translateLabel("Student Name")}</th>
                      {attendanceData.sessions?.map((session, idx) => (
                        <th key={idx} className="text-center" style={{ minWidth: '100px', whiteSpace: 'nowrap', padding: '8px' }}>
                          {session.name}
                        </th>
                      ))}
                      <th className="text-center" style={{ minWidth: '70px', whiteSpace: 'nowrap', padding: '8px' }}>{translateLabel("Present")}</th>
                      <th className="text-center" style={{ minWidth: '70px', whiteSpace: 'nowrap', padding: '8px' }}>{translateLabel("Absent")}</th>
                      <th className="text-center" style={{ minWidth: '70px', whiteSpace: 'nowrap', padding: '8px' }}>{translateLabel("Sick")}</th>
                      <th className="text-center" style={{ minWidth: '70px', whiteSpace: 'nowrap', padding: '8px' }}>{translateLabel("Leave")}</th>
                      <th className="text-center" style={{ minWidth: '60px', whiteSpace: 'nowrap', padding: '8px' }}>%</th>
                      <th className="text-center" style={{ minWidth: '80px', whiteSpace: 'nowrap', padding: '8px' }}>{translateLabel("Status")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {attendanceData.attendanceRecords?.length === 0 ? (
                      <tr>
                        <td colSpan={10 + (attendanceData.sessions?.length || 0)} className="text-center py-4">
                          <div className="text-muted">{translateLabel("No attendance records found for this date")}</div>
                        </td>
                      </tr>
                    ) : (
                      attendanceData.attendanceRecords?.map((record, idx) => (
                        <tr key={record._id || idx}>
                          <td style={{ position: 'sticky', left: 0, zIndex: 6, backgroundColor: idx % 2 === 0 ? '#fff' : '#f8f9fa', minWidth: '50px', whiteSpace: 'nowrap', padding: '8px' }}>{idx + 1}</td>
                          <td style={{ position: 'sticky', left: '50px', zIndex: 6, backgroundColor: idx % 2 === 0 ? '#fff' : '#f8f9fa', minWidth: '100px', whiteSpace: 'nowrap', padding: '8px' }}>{record.student?.admissionNo || translateLabel("N/A")}</td>
                          <td style={{ position: 'sticky', left: '150px', zIndex: 6, backgroundColor: idx % 2 === 0 ? '#fff' : '#f8f9fa', minWidth: '150px', whiteSpace: 'nowrap', padding: '8px' }}>{record.student?.fullName || translateLabel("Unknown Student")}</td>
                          {attendanceData.sessions?.map((session, sidx) => {
                            const sessionStatus = record.sessions?.[session.key]?.status;
                            return (
                              <td key={sidx} className="text-center" style={{ minWidth: '100px', whiteSpace: 'nowrap', padding: '8px' }}>
                                {getStatusBadge(sessionStatus)}
                              </td>
                            );
                          })}
                          <td className="text-center" style={{ minWidth: '70px', whiteSpace: 'nowrap', padding: '8px' }}>
                            <Badge bg="success">
                              {record._id ? record.statistics?.presentCount ?? 0 : '—'}
                            </Badge>
                          </td>
                          <td className="text-center" style={{ minWidth: '70px', whiteSpace: 'nowrap', padding: '8px' }}>
                            <Badge bg="danger">
                              {record._id ? record.statistics?.absentCount ?? 0 : '—'}
                            </Badge>
                          </td>
                          <td className="text-center" style={{ minWidth: '70px', whiteSpace: 'nowrap', padding: '8px' }}>
                            <Badge bg="warning">
                              {record._id ? record.statistics?.sickCount ?? 0 : '—'}
                            </Badge>
                          </td>
                          <td className="text-center" style={{ minWidth: '70px', whiteSpace: 'nowrap', padding: '8px' }}>
                            <Badge bg="info">
                              {record._id ? record.statistics?.leaveCount ?? 0 : '—'}
                            </Badge>
                          </td>
                          <td className="text-center" style={{ minWidth: '60px', whiteSpace: 'nowrap', padding: '8px' }}>
                            <strong>{record._id ? (record.statistics?.attendancePercentage?.toFixed(1) || '0') + '%' : '—'}</strong>
                          </td>
                          <td className="text-center" style={{ minWidth: '80px', whiteSpace: 'nowrap', padding: '8px' }}>
                            {getOverallStatusBadge(record._id ? record.overallStatus : translateLabel('Unrecorded'))}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </Table>
              </div>
            </Card.Body>
          </Card>
        </>
      )}
    </div>
  );
};

export default DailyAttendanceReport;
