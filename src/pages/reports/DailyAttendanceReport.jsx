import { useLanguage as usePageLanguage } from '../../i18n/language';
import { FileDown, Sheet } from 'lucide-react';
import { AcademicHeader } from '../AcademicUI';
import { useEffect, useState } from 'react';
import { Card, Row, Col, Spinner, Alert, Badge, Button, Form, Table } from 'react-bootstrap';
import api from '../../api/client';

const DailyAttendanceReport = () => {
  const { t: translateLabel } = usePageLanguage();
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [attendanceData, setAttendanceData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [downloading, setDownloading] = useState(false);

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
    if (selectedDate) {
      loadAttendance();
    }
  }, [selectedDate]);

  const handleDownloadPDF = async () => {
    if (!selectedDate) {
      setError('Please select a date');
      return;
    }

    setDownloading(true);
    try {
      const response = await api.get(`/attendance/report/daily/${selectedDate}/pdf`, {
        responseType: 'blob'
      });
      
      // Create blob link to download
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `daily_attendance_${selectedDate}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (e) {
      setError(e?.response?.data?.message || e.message || 'Failed to download PDF');
    } finally {
      setDownloading(false);
    }
  };

  const handleDownloadExcel = async () => {
    if (!selectedDate) {
      setError('Please select a date');
      return;
    }

    setDownloading(true);
    try {
      const response = await api.get(`/attendance/report/daily/${selectedDate}/excel`, {
        responseType: 'blob'
      });
      
      // Create blob link to download
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `daily_attendance_${selectedDate}.xlsx`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (e) {
      setError(e?.response?.data?.message || e.message || 'Failed to download Excel');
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
    const statusInfo = statusMap[status] || { bg: 'secondary', text: status || 'N/A' };
    return <Badge bg={statusInfo.bg}>{statusInfo.text}</Badge>;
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
      <AcademicHeader title={translateLabel("Daily attendance")} description={translateLabel("Review session records or export the register for a specific day.")}>
            <Button
              variant="outline-primary"
              size="sm"
              onClick={handleDownloadPDF}
              disabled={!attendanceData || downloading}
            >
              {downloading ? <Spinner size="sm" /> : <><FileDown size={16} aria-hidden="true" />{" " + translateLabel("Download PDF")}</>}
            </Button>
            <Button
              variant="outline-success"
              size="sm"
              onClick={handleDownloadExcel}
              disabled={!attendanceData || downloading}
            >
              {downloading ? <Spinner size="sm" /> : <><Sheet size={16} aria-hidden="true" />{" " + translateLabel("Download Excel")}</>}
            </Button>
      </AcademicHeader>
      <Card className="mb-3">
        <Card.Body>
          <Row className="g-3 align-items-end">
            <Col md={4}>
              <Form.Group controlId="daily-report-date">
                <Form.Label>{translateLabel("Attendance date")}</Form.Label>
                <Form.Control
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  max={new Date().toISOString().split('T')[0]}
                />
              </Form.Group>
            </Col>
            <Col md={8}>
              <Button variant="primary" onClick={loadAttendance} disabled={loading}>
                {loading ? <><Spinner size="sm" className="me-2" />{translateLabel("Loading...")}</> : translateLabel("Refresh")}
              </Button>
            </Col>
          </Row>
        </Card.Body>
      </Card>

      {error && (
        <Alert variant="danger" className="mb-3">
          {translateLabel(error)}
        </Alert>
      )}

      {loading && (
        <div className="text-center my-4">
          <Spinner animation="border" />
          <p className="mt-2 text-muted">{translateLabel("Loading attendance data...")}</p>
        </div>
      )}

      {attendanceData && !loading && (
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
                    {attendanceData.attendanceRecords?.length > 0
                      ? Math.round(
                          attendanceData.attendanceRecords.reduce(
                            (sum, record) => sum + (record.statistics?.attendancePercentage || 0),
                            0
                          ) / attendanceData.attendanceRecords.length
                        )
                      : 0}%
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
                            const sessionStatus = record.sessions?.[session.key]?.status || 'Present';
                            return (
                              <td key={sidx} className="text-center" style={{ minWidth: '100px', whiteSpace: 'nowrap', padding: '8px' }}>
                                {getStatusBadge(sessionStatus)}
                              </td>
                            );
                          })}
                          <td className="text-center" style={{ minWidth: '70px', whiteSpace: 'nowrap', padding: '8px' }}>
                            <Badge bg="success">
                              {record.statistics?.presentCount || 0}
                            </Badge>
                          </td>
                          <td className="text-center" style={{ minWidth: '70px', whiteSpace: 'nowrap', padding: '8px' }}>
                            <Badge bg="danger">
                              {record.statistics?.absentCount || 0}
                            </Badge>
                          </td>
                          <td className="text-center" style={{ minWidth: '70px', whiteSpace: 'nowrap', padding: '8px' }}>
                            <Badge bg="warning">
                              {record.statistics?.sickCount || 0}
                            </Badge>
                          </td>
                          <td className="text-center" style={{ minWidth: '70px', whiteSpace: 'nowrap', padding: '8px' }}>
                            <Badge bg="info">
                              {record.statistics?.leaveCount || 0}
                            </Badge>
                          </td>
                          <td className="text-center" style={{ minWidth: '60px', whiteSpace: 'nowrap', padding: '8px' }}>
                            <strong>{record.statistics?.attendancePercentage?.toFixed(1) || 0}%</strong>
                          </td>
                          <td className="text-center" style={{ minWidth: '80px', whiteSpace: 'nowrap', padding: '8px' }}>
                            {getOverallStatusBadge(record.overallStatus)}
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
