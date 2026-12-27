import { useLanguage as usePageLanguage } from '../i18n/language';
import React, { useState, useEffect } from 'react';
import {
  Container, Row, Col, Card, Button, Form, Alert, Spinner, Badge
} from 'react-bootstrap';
import { AcademicHeader } from './AcademicUI';
import api from '../api/client';

const SelfAttendance = () => {
  const { t: translateLabel } = usePageLanguage();
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });
  const [todayAttendance, setTodayAttendance] = useState(null);
  
  // Form state
  const [attendanceDate, setAttendanceDate] = useState(new Date().toISOString().split('T')[0]);
  const [status, setStatus] = useState('Present');
  const [remarks, setRemarks] = useState('');

  useEffect(() => {
    loadTodayAttendance();
  }, [attendanceDate]);

  const loadTodayAttendance = async () => {
    try {
      setLoading(true);
      const response = await api.get(`/staff-attendance/${attendanceDate}`);
      if (response.data.success) {
        setTodayAttendance(response.data.attendance);
        if (response.data.attendance) {
          setStatus(response.data.attendance.status);
          setRemarks(response.data.attendance.remarks || '');
        }
      }
    } catch (error) {
      if (error.response?.status !== 404) {
        console.error('Error loading attendance:', error);
      }
      setTodayAttendance(null);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!status) {
      setMessage({ type: 'danger', text: 'Please select your attendance status' });
      return;
    }

    try {
      setSubmitting(true);
      setMessage({ type: '', text: '' });

      const attendanceData = {
        date: attendanceDate,
        status,
        remarks: remarks.trim() || undefined
      };

      const response = await api.post('/staff-attendance', attendanceData);
      
      if (response.data.success) {
        setMessage({ 
          type: 'success', 
          text: 'Your attendance has been saved successfully!' 
        });
        await loadTodayAttendance();
      } else {
        setMessage({ 
          type: 'danger', 
          text: response.data.message || 'Failed to save attendance' 
        });
      }
    } catch (error) {
      console.error('Error saving attendance:', error);
      setMessage({ 
        type: 'danger', 
        text: error.response?.data?.message || 'Error saving attendance. Please try again.' 
      });
    } finally {
      setSubmitting(false);
    }
  };

  const isToday = attendanceDate === new Date().toISOString().split('T')[0];
  const isPastDate = new Date(attendanceDate) < new Date(new Date().toISOString().split('T')[0]);

  return (
    <Container fluid className="academic-page">
      <AcademicHeader title={translateLabel("My attendance")} description={translateLabel("Choose a date and record your attendance for the day.")} />
      <Row className="g-0">
        <Col lg={9} xl={8}>
          <Card>
            <Card.Header>{isToday ? translateLabel("Today") : translateLabel("Attendance record")}</Card.Header>
            <Card.Body>
              {message.text && (
                <Alert 
                  variant={message.type} 
                  onClose={() => setMessage({ type: '', text: '' })} 
                  dismissible
                >
                  {message.text}
                </Alert>
              )}

              {loading ? (
                <div className="text-center py-4">
                  <Spinner animation="border" role="status">
                    <span className="visually-hidden">{translateLabel("Loading...")}</span>
                  </Spinner>
                </div>
              ) : (
                <Form onSubmit={handleSubmit}>
                  {/* Date Selection */}
                  <Form.Group className="mb-3" controlId="my-attendance-day">
                    <Form.Label>{translateLabel("Date")}</Form.Label>
                    <Form.Control
                      type="date"
                      value={attendanceDate}
                      onChange={(e) => setAttendanceDate(e.target.value)}
                      max={new Date().toISOString().split('T')[0]}
                      required
                    />
                  </Form.Group>

                  {/* Status Selection */}
                  <Form.Group className="mb-3" controlId="my-attendance-status">
                    <Form.Label>{translateLabel("Status")}</Form.Label>
                    <Form.Select
                      value={status}
                      onChange={(e) => setStatus(e.target.value)}
                      required
                      disabled={isPastDate && todayAttendance}
                    >
                      <option value="Present">{translateLabel("Present")}</option>
                      <option value="Absent">{translateLabel("Absent")}</option>
                      <option value="Leave">{translateLabel("Leave")}</option>
                    </Form.Select>
                  </Form.Group>

                  {/* Remarks */}
                  <Form.Group className="mb-4" controlId="my-attendance-notes">
                    <Form.Label>{translateLabel("Work summary") + " "}<span className="text-muted">{translateLabel("(optional)")}</span></Form.Label>
                    <Form.Control
                      as="textarea"
                      rows={4}
                      value={remarks}
                      onChange={(e) => setRemarks(e.target.value)}
                      placeholder={translateLabel("Add a short note")}
                      disabled={isPastDate && todayAttendance}
                    />
                  </Form.Group>

                  {/* Show existing attendance info */}
                  {todayAttendance && (
                    <Alert variant="secondary" className="mb-3">
                      <div className="d-flex justify-content-between align-items-center">
                        <div>
                          <strong>{translateLabel("Current Status:")}</strong>{' '}
                          <Badge 
                            bg={
                              todayAttendance.status === 'Present' ? 'success' :
                              todayAttendance.status === 'Absent' ? 'danger' :
                              'warning'
                            }
                          >
                            {todayAttendance.status}
                          </Badge>
                          {todayAttendance.remarks && (
                            <div className="mt-2">
                              <small><strong>{translateLabel("Remarks:")}</strong> {todayAttendance.remarks}</small>
                            </div>
                          )}
                          <div className="mt-1">
                            <small className="text-muted">
                              {translateLabel("Marked at:") + " "}{new Date(todayAttendance.markedAt).toLocaleString()}
                            </small>
                          </div>
                        </div>
                      </div>
                    </Alert>
                  )}

                  {/* Submit Button */}
                  <div className="d-grid">
                    <Button
                      type="submit"
                      variant="primary"
                      size="lg"
                      disabled={submitting || (isPastDate && todayAttendance)}
                    >
                      {submitting ? (
                        <>
                          <Spinner size="sm" className="me-2" />
                          {translateLabel("Saving...")}
                        </>
                      ) : todayAttendance ? (
                        translateLabel("Update attendance")
                      ) : (
                        translateLabel("Save attendance")
                      )}
                    </Button>
                  </div>

                  {isPastDate && todayAttendance && (
                    <Alert variant="warning" className="mt-3 mb-0">
                      <small>
                        {translateLabel("This date is in the past and attendance has already been marked. Contact administrator to modify.")}
                      </small>
                    </Alert>
                  )}
                </Form>
              )}
            </Card.Body>
          </Card>

        </Col>
      </Row>
    </Container>
  );
};

export default SelfAttendance;
