import React, { useState, useEffect } from 'react';
import { 
  Container, Row, Col, Card, Button, Form, Table, 
  Modal, Badge, Alert, Spinner, Tabs, Tab 
} from 'react-bootstrap';
import { useAuth } from '../store/auth';
import { ROLES } from '../utils/roles';
import { 
  getLeaveRequests, createLeaveRequest, reviewLeaveRequest,
  getVisitRequests, createVisitRequest, reviewVisitRequest,
  rescheduleLeaveRequest, rescheduleVisitRequest, approveLeaveChildExit
} from '../api/requests';
import AcademicYearFilter from '../components/AcademicYearFilter';
import StaffLeaveModal from '../components/StaffLeaveModal';
import GateHistory from '../components/GateHistory';

const RequestManagement = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [leaveRequests, setLeaveRequests] = useState([]);
  const [visitRequests, setVisitRequests] = useState([]);
  const [error, setError] = useState('');
  const [academicYear, setAcademicYear] = useState(null); // null initially, will be set by AcademicYearFilter
  
  // Modal states
  const [showLeaveModal, setShowLeaveModal] = useState(false);
  const [showStaffLeaveModal, setShowStaffLeaveModal] = useState(false);
  const [activeTab, setActiveTab] = useState('leave');
  const [visitApproval, setVisitApproval] = useState(null);
  const [displayPass, setDisplayPass] = useState(null);
  const [notice, setNotice] = useState('');
  const [showVisitModal, setShowVisitModal] = useState(false);
  const [showRescheduleLeaveModal, setShowRescheduleLeaveModal] = useState(false);
  const [showRescheduleVisitModal, setShowRescheduleVisitModal] = useState(false);
  const [showChildExitModal, setShowChildExitModal] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState(null);
  
  // Form states
  const [leaveForm, setLeaveForm] = useState({
    studentName: '',
    leaveType: '',
    startDate: '',
    endDate: '',
    reason: '',
    emergencyContact: ''
  });

  const [visitForm, setVisitForm] = useState({
    studentName: '',
    visitType: '',
    preferredDate: '',
    preferredTime: '',
    purpose: '',
    personToMeet: '',
    visitors: ''
  });

  useEffect(() => {
    loadRequests();
  }, [academicYear]);

  const loadRequests = async () => {
    setLoading(true);
    setError('');
    try {
      // Build query params with academic year filter
      // Only filter if academicYear is explicitly set and not 'all'
      const params = {};
      if (academicYear && academicYear !== 'all' && academicYear !== '') {
        params.academicYear = academicYear;
      }
      
      // Load leave requests
      const leaveResponse = await getLeaveRequests(params);
      if (leaveResponse.success) {
        setLeaveRequests(leaveResponse.data || leaveResponse.leaveRequests || []);
      }

      // Load visit requests
      const visitResponse = await getVisitRequests(params);
      if (visitResponse.success) {
        setVisitRequests(visitResponse.data || visitResponse.visitRequests || []);
      }
    } catch (error) {
      console.error('Error loading requests:', error);
      setError('Failed to load requests. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleLeaveSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const response = await createLeaveRequest(leaveForm);
      if (response.success) {
        await loadRequests(); // Reload data
        setLeaveForm({
          studentName: '', leaveType: '', startDate: '', endDate: '', reason: '', emergencyContact: ''
        });
        setShowLeaveModal(false);
      } else {
        setError(response.message || 'Failed to create leave request');
      }
    } catch (error) {
      console.error('Error creating leave request:', error);
      setError('Failed to create leave request. Please try again.');
    }
  };

  const handleVisitSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const response = await createVisitRequest(visitForm);
      if (response.success) {
        await loadRequests(); // Reload data
        setVisitForm({
          studentName: '', visitType: '', preferredDate: '', preferredTime: '', purpose: '', personToMeet: '', visitors: ''
        });
        setShowVisitModal(false);
      } else {
        setError(response.message || 'Failed to create visit request');
      }
    } catch (error) {
      console.error('Error creating visit request:', error);
      setError('Failed to create visit request. Please try again.');
    }
  };

  const handleStatusUpdate = async (requestId, newStatus, requestType) => {
    try {
      if (requestType === 'leave') {
        const response = await reviewLeaveRequest(requestId, { action: newStatus === 'approved' ? 'approve' : 'reject' });
        if (response.success) {
          await loadRequests(); // Reload data
        }
      } else {
        const response = await reviewVisitRequest(requestId, { action: newStatus === 'approved' ? 'approve' : 'reject' });
        if (response.success) {
          await loadRequests(); // Reload data
        }
      }
    } catch (error) {
      console.error('Error updating request status:', error);
      setError(error?.response?.data?.message || 'Failed to update request status. Please try again.');
    }
  };

  const handleRescheduleLeave = async (e) => {
    e.preventDefault();
    if (!selectedRequest) return;
    try {
      const formData = new FormData(e.target);
      const rescheduleData = {
        startDate: formData.get('startDate'),
        endDate: formData.get('endDate'),
        isFullDay: formData.get('isFullDay') === 'true',
        startTime: formData.get('startTime'),
        endTime: formData.get('endTime'),
        comments: formData.get('comments')
      };
      const response = await rescheduleLeaveRequest(selectedRequest._id || selectedRequest.id, rescheduleData);
      if (response.success) {
        setShowRescheduleLeaveModal(false);
        setSelectedRequest(null);
        await loadRequests();
      } else {
        setError(response.message || 'Failed to reschedule leave request');
      }
    } catch (error) {
      console.error('Error rescheduling leave:', error);
      setError('Failed to reschedule leave request. Please try again.');
    }
  };

  const handleRescheduleVisit = async (e) => {
    e.preventDefault();
    if (!selectedRequest) return;
    try {
      const formData = new FormData(e.target);
      const rescheduleData = {
        preferredDate: formData.get('preferredDate'),
        preferredStartTime: formData.get('preferredStartTime'),
        preferredEndTime: formData.get('preferredEndTime'),
        comments: formData.get('comments')
      };
      const response = await rescheduleVisitRequest(selectedRequest._id || selectedRequest.id, rescheduleData);
      if (response.success) {
        setShowRescheduleVisitModal(false);
        setSelectedRequest(null);
        await loadRequests();
      } else {
        setError(response.message || 'Failed to reschedule visit request');
      }
    } catch (error) {
      console.error('Error rescheduling visit:', error);
      setError('Failed to reschedule visit request. Please try again.');
    }
  };

  const handleApproveChildExit = async (e) => {
    e.preventDefault();
    if (!selectedRequest) return;
    try {
      const formData = new FormData(e.target);
      const response = await approveLeaveChildExit(selectedRequest._id || selectedRequest.id, {
        expectedDropDate: formData.get('expectedDropDate'),
        expectedDropTime: formData.get('expectedDropTime'),
        notes: formData.get('notes')
      });

      if (response.success) {
        setShowChildExitModal(false);
        setSelectedRequest(null);
        await loadRequests();
      } else {
        setError(response.message || 'Failed to approve child exit');
      }
    } catch (error) {
      console.error('Error approving child exit:', error);
      setError(error?.response?.data?.message || 'Failed to approve child exit. Please try again.');
    }
  };

  const canReviewRequests = user?.role === ROLES.ADMIN || user?.role === ROLES.PRINCIPAL || user?.role === ROLES.HOD || user?.role === ROLES.COORDINATOR;
  const canReschedule = user?.role === ROLES.ADMIN || user?.role === ROLES.PRINCIPAL || user?.role === ROLES.COORDINATOR;
  const canApproveChildExit = user?.role === ROLES.ADMIN || user?.role === ROLES.PRINCIPAL || user?.role === ROLES.COORDINATOR;
  const isParent = user?.role === ROLES.PARENT;
  const canCreateForParent = [ROLES.ADMIN, ROLES.PRINCIPAL, ROLES.COORDINATOR].includes(user?.role);

  if (loading) {
    return (
      <div className="text-center p-5">
        <Spinner animation="border" role="status">
          <span className="visually-hidden">Loading...</span>
        </Spinner>
      </div>
    );
  }

  return (
    <Container>
      <Row className="mb-4">
        <Col>
          <h2>Request Management</h2>
          <p className="text-muted">Manage leave and visit requests</p>
        </Col>
        {canCreateForParent && (
          <Col xs={12} md="auto" className="d-flex flex-wrap gap-2">
            <Button onClick={() => setShowStaffLeaveModal('leave')}>Request Leave for Parent</Button>
            <Button variant="outline-primary" onClick={() => setShowStaffLeaveModal('visit')}>Request Visit for Parent</Button>
          </Col>
        )}
        {isParent && (
          <Col xs="auto">
            <Button variant="primary" className="me-2" onClick={() => setShowLeaveModal(true)}>
              Request Leave
            </Button>
            <Button variant="success" onClick={() => setShowVisitModal(true)}>
              Schedule Visit
            </Button>
          </Col>
        )}
      </Row>

      {notice && <Alert variant="success" dismissible onClose={() => setNotice('')}>{notice}</Alert>}
      {error && (
        <Alert variant="danger" onClose={() => setError('')} dismissible>
          {error}
        </Alert>
      )}

      <Row className="mb-3">
        <Col md={4}>
          <AcademicYearFilter
            value={academicYear}
            onChange={setAcademicYear}
            size="sm"
            label="Filter by Academic Year"
          />
        </Col>
      </Row>

      <Tabs activeKey={activeTab} onSelect={setActiveTab} className="mb-4">
        <Tab eventKey="leave" title="Leave Requests">
          <Card>
            <Card.Header>
              <span>Leave Requests ({leaveRequests.length})</span>
            </Card.Header>
            <Card.Body>
              <Table striped hover responsive className="mobile-record-table">
                <thead>
                  <tr>
                    <th>Request ID</th>
                    <th>Student</th>
                    <th>Leave Type</th>
                    <th>Duration</th>
                    <th>Reason</th>
                    <th>Status</th>
                    <th>Gate Flow</th>
                    <th>Requested By</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {leaveRequests.map(request => (
                    <tr key={request._id || request.id}>
                      <td data-label="Request ID">
                        <Badge bg="primary">{request.requestId}</Badge>
                      </td>
                      <td data-label="Student" data-primary="true">{request.student?.name || request.studentName || 'N/A'}</td>
                      <td data-label="Leave type">{request.leaveType}</td>
                      <td data-label="Dates">
                        {request.startDate ? (typeof request.startDate === 'string' ? new Date(request.startDate).toLocaleDateString() : request.startDate) : 'N/A'} to {request.endDate ? (typeof request.endDate === 'string' ? new Date(request.endDate).toLocaleDateString() : request.endDate) : 'N/A'}
                      </td>
                      <td data-label="Reason">{request.reason}</td>
                      <td data-label="Status">
                        <Badge bg={
                          request.status === 'approved' ? 'success' : 
                          request.status === 'rejected' ? 'danger' : 'warning'
                        }>
                          {request.status}
                        </Badge>
                      </td>
                      <td data-label="Gate flow">
                        <div className="small">
                          <div>{request.qrPass?.gateStatus?.replaceAll('_', ' ') || 'Not started'}</div>
                          {request.qrPass?.expectedDropAt && (
                            <div className="text-muted">Drop by {new Date(request.qrPass.expectedDropAt).toLocaleString()}</div>
                          )}
                          {request.qrPass?.childReturnLateByMinutes > 0 && (
                            <Badge bg="danger">Dropped late by {request.qrPass.childReturnLateByMinutes} min</Badge>
                          )}
                        </div>
                      </td>
                      <td data-label="Requested by">{request.requestedBy?.fullName || 'N/A'}{request.onBehalfOfParent && <div className="small text-muted">On behalf of parent</div>}</td>
                      <td data-label="Actions">
                        {canCreateForParent && request.status === 'approved' && (() => {
                          const pass = request.qrPass;
                          if (!pass || pass.childReturnTime) return null;
                          const stage = pass.childOutTime ? pass.childReturnPass : pass.childExitApprovedAt ? pass.childExitPass : !pass.entryTime ? pass : null;
                          const title = pass.childOutTime ? 'Child Return QR' : pass.childExitApprovedAt ? 'Child Exit QR' : 'Parent Entry QR';
                          return stage?.qrCode ? <Button variant="outline-primary" size="sm" className="me-1" onClick={() => setDisplayPass({ ...stage, title, requestId: request.requestId, student: request.student?.name })}>{title}</Button> : null;
                        })()}
                        {canReviewRequests && request.status === 'pending' && (
                          <div className="btn-group btn-group-sm">
                            <Button 
                              variant="outline-success" 
                              size="sm"
                              onClick={() => handleStatusUpdate(request._id || request.id, 'approved', 'leave')}
                            >
                              Approve
                            </Button>
                            <Button 
                              variant="outline-danger" 
                              size="sm"
                              onClick={() => handleStatusUpdate(request._id || request.id, 'rejected', 'leave')}
                            >
                              Reject
                            </Button>
                          </div>
                        )}
                        {canReschedule && (request.status === 'approved' || request.status === 'pending') && (
                          <Button 
                            variant="outline-info" 
                            size="sm"
                            className="ms-1"
                            onClick={() => {
                              setSelectedRequest(request);
                              setShowRescheduleLeaveModal(true);
                            }}
                          >
                            Reschedule
                          </Button>
                        )}
                        {canApproveChildExit && request.status === 'approved' && request.qrPass?.entryTime && !request.qrPass?.childExitApprovedAt && (
                          <Button
                            variant="outline-primary"
                            size="sm"
                            className="ms-1"
                            onClick={() => {
                              setSelectedRequest(request);
                              setShowChildExitModal(true);
                            }}
                          >
                            Approve Child Exit
                          </Button>
                        )}
                        {isParent && request.status === 'pending' && (
                          <Button 
                            variant="outline-warning" 
                            size="sm"
                            className="ms-1"
                            onClick={() => {
                              // Edit logic here
                            }}
                          >
                            Edit
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </Card.Body>
          </Card>
        </Tab>

        <Tab eventKey="visit" title="Visit Requests">
          <Card>
            <Card.Header>
              <span>Visit Requests ({visitRequests.length})</span>
            </Card.Header>
            <Card.Body>
              <Table striped hover responsive className="mobile-record-table">
                <thead>
                  <tr>
                    <th>Request ID</th>
                    <th>Student</th>
                    <th>Visit Type</th>
                    <th>Preferred Date/Time</th>
                    <th>Purpose</th>
                    <th>Person to Meet</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {visitRequests.map(request => (
                    <tr key={request._id || request.id}>
                      <td data-label="Request ID">
                        <Badge bg="success">{request.requestId}</Badge>
                      </td>
                      <td data-label="Student" data-primary="true">{request.student?.name || request.studentName || 'N/A'}</td>
                      <td data-label="Visit type">{request.visitType}</td>
                      <td data-label="Date & time">
                        {new Date(request.approvedDate || request.preferredDate).toLocaleDateString()} {!request.approvedDate && request.preferredEndDate && `- ${new Date(request.preferredEndDate).toLocaleDateString()}`} {request.approvedStartTime || request.preferredStartTime ? `at ${request.approvedStartTime || request.preferredStartTime} - ${request.approvedEndTime || request.preferredEndTime} IST` : 'Time pending'}
                      </td>
                      <td data-label="Purpose">{request.purpose}
                        <div className="small">{request.meetingTargets?.join(', ').replaceAll('_',' ')}</div>
                        <div className="small">Visitors: {request.visitors?.map(v=>v.name).join(', ') || '-'}</div>
                        {request.wantsShortOuting && <Badge bg="warning">Short outing requested</Badge>}
                        {request.vehicleDetails && <div className="small">{request.vehicleDetails}</div>}
                      </td>
                      <td data-label="Person to meet">{request.personToMeet?.fullName || request.personToMeet || 'N/A'}</td>
                      <td data-label="Status">
                        <Badge bg={
                          request.status === 'approved' ? 'success' : 
                          request.status === 'rejected' ? 'danger' : 'warning'
                        }>
                          {request.status}
                        </Badge>
                      </td>
                      <td data-label="Actions">
                        {canCreateForParent && request.status === 'approved' && request.qrPass?.qrCode && (
                          <Button variant="outline-primary" size="sm" onClick={() => setDisplayPass({
                            ...request.qrPass, title: 'Visit QR', requestId: request.requestId, student: request.student?.name
                          })}>Visit QR</Button>
                        )}
                        {canReviewRequests && request.status === 'pending' && (
                          <div className="btn-group btn-group-sm">
                            <Button 
                              variant="outline-success" 
                              size="sm"
                              onClick={() => setVisitApproval(request)}
                            >
                              Approve
                            </Button>
                            <Button 
                              variant="outline-danger" 
                          size="sm"
                              onClick={() => handleStatusUpdate(request._id || request.id, 'rejected', 'visit')}
                            >
                              Reject
                            </Button>
                          </div>
                        )}
                        {canReschedule && (request.status === 'approved' || request.status === 'pending') && (
                          <Button 
                            variant="outline-info" 
                            size="sm"
                            className="ms-1"
                            onClick={() => {
                              setSelectedRequest(request);
                              setShowRescheduleVisitModal(true);
                            }}
                          >
                            Reschedule
                          </Button>
                        )}
                        {isParent && request.status === 'pending' && (
                          <Button 
                            variant="outline-warning" 
                            size="sm"
                            className="ms-1"
                            onClick={() => {
                              // Edit logic here
                            }}
                          >
                            Edit
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </Card.Body>
          </Card>
        </Tab>
      </Tabs>
      {canCreateForParent && <details><summary>Gate records and history</summary><GateHistory /></details>}

      <Modal show={!!visitApproval} onHide={() => setVisitApproval(null)} scrollable>
        <Modal.Header closeButton><Modal.Title>Approve Visit and Generate QR</Modal.Title></Modal.Header>
        <Form onSubmit={async event => {
          event.preventDefault();
          const fields = new FormData(event.currentTarget);
          try {
            await reviewVisitRequest(visitApproval.id || visitApproval._id, { action: 'approve', approvedDate: fields.get('date'), approvedStartTime: fields.get('start'), approvedEndTime: fields.get('end') });
            setVisitApproval(null); await loadRequests();
          } catch (err) { setError(err.response?.data?.message || 'Unable to approve visit'); }
        }}>
          <Modal.Body>
            {error && <Alert variant="danger">{error}</Alert>}
            <Form.Group className="mb-3"><Form.Label>Visit date</Form.Label><Form.Control type="date" name="date" defaultValue={visitApproval?.preferredDate?.slice(0,10)} min={visitApproval?.preferredEndDate ? visitApproval.preferredDate?.slice(0,10) : undefined} max={visitApproval?.preferredEndDate?.slice(0,10)} required /></Form.Group>
            <Form.Group className="mb-3"><Form.Label>Start time (IST)</Form.Label><Form.Control type="time" name="start" defaultValue={visitApproval?.preferredStartTime || ''} required /></Form.Group>
            <Form.Group><Form.Label>End time (IST)</Form.Label><Form.Control type="time" name="end" defaultValue={visitApproval?.preferredEndTime || ''} required /></Form.Group>
          </Modal.Body>
          <Modal.Footer><Button variant="secondary" onClick={() => setVisitApproval(null)}>Cancel</Button><Button type="submit">Approve & Generate QR</Button></Modal.Footer>
        </Form>
      </Modal>
      {showStaffLeaveModal && <StaffLeaveModal visit={showStaffLeaveModal === 'visit'} onClose={() => setShowStaffLeaveModal(false)} onCreated={() => {
        setActiveTab(showStaffLeaveModal);
        setNotice(showStaffLeaveModal === 'visit' ? 'Visit submitted. Approve it to generate the visit QR.' : 'Leave request submitted. Approve the request to generate the parent entry QR.');
        setShowStaffLeaveModal(false);
        loadRequests();
      }} />}
      <Modal show={!!displayPass} onHide={() => setDisplayPass(null)} centered scrollable>
        <Modal.Header closeButton><Modal.Title>{displayPass?.title}</Modal.Title></Modal.Header>
        <Modal.Body className="text-center">
          <div className="fw-semibold">{displayPass?.student}</div>
          <div className="text-muted">{displayPass?.requestId}</div>
          {displayPass && <img src={displayPass.qrCode} alt={displayPass.title} style={{ width: 300, maxWidth: '100%', height: 'auto' }} />}
        </Modal.Body>
        <Modal.Footer><Button variant="outline-secondary" onClick={() => setDisplayPass(null)}>Close</Button><a className="btn btn-primary" href={displayPass?.qrCode} download={`${displayPass?.requestId}-${displayPass?.title}.png`}>Download QR</a></Modal.Footer>
      </Modal>

      {/* Leave Request Modal */}
      <Modal show={showLeaveModal} onHide={() => setShowLeaveModal(false)}>
        <Modal.Header closeButton>
          <Modal.Title>Request Leave</Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleLeaveSubmit}>
          <Modal.Body>
            <Form.Group className="mb-3">
              <Form.Label>Student Name *</Form.Label>
              <Form.Control
                type="text"
                value={leaveForm.studentName}
                onChange={(e) => setLeaveForm({...leaveForm, studentName: e.target.value})}
                required
              />
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label>Leave Type *</Form.Label>
              <Form.Select
                value={leaveForm.leaveType}
                onChange={(e) => setLeaveForm({...leaveForm, leaveType: e.target.value})}
                required
              >
                <option value="">Select Leave Type</option>
                <option value="Medical Leave">Medical Leave</option>
                <option value="Personal Leave">Personal Leave</option>
                <option value="Emergency Leave">Emergency Leave</option>
                <option value="Other">Other</option>
              </Form.Select>
            </Form.Group>
            <Row>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>Start Date *</Form.Label>
                  <Form.Control
                    type="date"
                    value={leaveForm.startDate}
                    onChange={(e) => setLeaveForm({...leaveForm, startDate: e.target.value})}
                    required
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>End Date *</Form.Label>
                  <Form.Control
                    type="date"
                    value={leaveForm.endDate}
                    onChange={(e) => setLeaveForm({...leaveForm, endDate: e.target.value})}
                    required
                  />
                </Form.Group>
              </Col>
            </Row>
            <Form.Group className="mb-3">
              <Form.Label>Reason *</Form.Label>
              <Form.Control
                as="textarea"
                rows={3}
                value={leaveForm.reason}
                onChange={(e) => setLeaveForm({...leaveForm, reason: e.target.value})}
                required
              />
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label>Emergency Contact</Form.Label>
              <Form.Control
                type="tel"
                value={leaveForm.emergencyContact}
                onChange={(e) => setLeaveForm({...leaveForm, emergencyContact: e.target.value})}
                placeholder="Emergency contact number"
              />
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setShowLeaveModal(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              Submit Request
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* Visit Request Modal */}
      <Modal show={showVisitModal} onHide={() => setShowVisitModal(false)}>
        <Modal.Header closeButton>
          <Modal.Title>Schedule Visit</Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleVisitSubmit}>
          <Modal.Body>
            <Form.Group className="mb-3">
              <Form.Label>Student Name *</Form.Label>
              <Form.Control
                type="text"
                value={visitForm.studentName}
                onChange={(e) => setVisitForm({...visitForm, studentName: e.target.value})}
                required
              />
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label>Visit Type *</Form.Label>
              <Form.Select
                value={visitForm.visitType}
                onChange={(e) => setVisitForm({...visitForm, visitType: e.target.value})}
                required
              >
                <option value="">Select Visit Type</option>
                <option value="Parent-Teacher Meeting">Parent-Teacher Meeting</option>
                <option value="General Inquiry">General Inquiry</option>
                <option value="Student Pickup">Student Pickup</option>
                <option value="Other">Other</option>
              </Form.Select>
            </Form.Group>
            <Row>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>Preferred Date *</Form.Label>
                  <Form.Control
                    type="date"
                    value={visitForm.preferredDate}
                    onChange={(e) => setVisitForm({...visitForm, preferredDate: e.target.value})}
                    required
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>Preferred Time *</Form.Label>
                  <Form.Control
                    type="time"
                    value={visitForm.preferredTime}
                    onChange={(e) => setVisitForm({...visitForm, preferredTime: e.target.value})}
                    required
                  />
                </Form.Group>
              </Col>
            </Row>
            <Form.Group className="mb-3">
              <Form.Label>Purpose *</Form.Label>
              <Form.Control
                as="textarea"
                rows={3}
                value={visitForm.purpose}
                onChange={(e) => setVisitForm({...visitForm, purpose: e.target.value})}
                required
              />
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label>Person to Meet</Form.Label>
              <Form.Control
                type="text"
                value={visitForm.personToMeet}
                onChange={(e) => setVisitForm({...visitForm, personToMeet: e.target.value})}
                placeholder="e.g., Class Teacher, HOD"
              />
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label>Number of Visitors</Form.Label>
              <Form.Control
                type="number"
                min="1"
                value={visitForm.visitors}
                onChange={(e) => setVisitForm({...visitForm, visitors: e.target.value})}
                placeholder="Number of people visiting"
              />
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setShowVisitModal(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              Schedule Visit
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      <Modal show={showChildExitModal} onHide={() => { setShowChildExitModal(false); setSelectedRequest(null); }} size="lg">
        <Modal.Header closeButton>
          <Modal.Title>Approve Child Exit</Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleApproveChildExit}>
          <Modal.Body>
            {selectedRequest && (
              <>
                <Alert variant="info">
                  <div><strong>Request:</strong> {selectedRequest.requestId}</div>
                  <div><strong>Student:</strong> {selectedRequest.student?.name || 'N/A'}</div>
                  <div><strong>Parent entered:</strong> {selectedRequest.qrPass?.entryTime ? new Date(selectedRequest.qrPass.entryTime).toLocaleString() : 'N/A'}</div>
                </Alert>
                <Row>
                  <Col md={6}>
                    <Form.Group className="mb-3">
                      <Form.Label>Expected Drop Date</Form.Label>
                      <Form.Control
                        type="date"
                        name="expectedDropDate"
                        defaultValue={selectedRequest.endDate ? new Date(selectedRequest.endDate).toISOString().slice(0, 10) : ''}
                        required
                      />
                    </Form.Group>
                  </Col>
                  <Col md={6}>
                    <Form.Group className="mb-3">
                      <Form.Label>Expected Drop Time</Form.Label>
                      <Form.Control type="time" name="expectedDropTime" defaultValue="18:00" required />
                    </Form.Group>
                  </Col>
                </Row>
                <Form.Group className="mb-3">
                  <Form.Label>Approval Notes</Form.Label>
                  <Form.Control as="textarea" rows={3} name="notes" placeholder="Optional note for leave handover..." />
                </Form.Group>
              </>
            )}
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => { setShowChildExitModal(false); setSelectedRequest(null); }}>
              Cancel
            </Button>
            <Button variant="primary" type="submit">Approve and Generate Child Exit QR</Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* Reschedule Leave Modal */}
      <Modal show={showRescheduleLeaveModal} onHide={() => { setShowRescheduleLeaveModal(false); setSelectedRequest(null); }} size="lg">
        <Modal.Header closeButton>
          <Modal.Title>Reschedule Leave Request</Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleRescheduleLeave}>
          <Modal.Body>
            {selectedRequest && (
              <>
                <Alert variant="info">
                  <strong>Current Schedule:</strong> {selectedRequest.startDate} to {selectedRequest.endDate}
                </Alert>
                <Form.Group className="mb-3">
                  <Form.Label>New Start Date</Form.Label>
                  <Form.Control type="date" name="startDate" required />
                </Form.Group>
                <Form.Group className="mb-3">
                  <Form.Label>New End Date</Form.Label>
                  <Form.Control type="date" name="endDate" required />
                </Form.Group>
                <Form.Group className="mb-3">
                  <Form.Check type="checkbox" label="Full Day" name="isFullDay" value="true" defaultChecked />
                </Form.Group>
                <Form.Group className="mb-3">
                  <Form.Label>Start Time (if partial day)</Form.Label>
                  <Form.Control type="time" name="startTime" />
                </Form.Group>
                <Form.Group className="mb-3">
                  <Form.Label>End Time (if partial day)</Form.Label>
                  <Form.Control type="time" name="endTime" />
                </Form.Group>
                <Form.Group className="mb-3">
                  <Form.Label>Comments</Form.Label>
                  <Form.Control as="textarea" rows={3} name="comments" placeholder="Reason for rescheduling..." />
                </Form.Group>
              </>
            )}
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => { setShowRescheduleLeaveModal(false); setSelectedRequest(null); }}>
              Cancel
            </Button>
            <Button variant="primary" type="submit">Reschedule</Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* Reschedule Visit Modal */}
      <Modal show={showRescheduleVisitModal} onHide={() => { setShowRescheduleVisitModal(false); setSelectedRequest(null); }} size="lg">
        <Modal.Header closeButton>
          <Modal.Title>Reschedule Visit Request</Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleRescheduleVisit}>
          <Modal.Body>
            {selectedRequest && (
              <>
                <Alert variant="info">
                  <strong>Current Schedule:</strong> {selectedRequest.preferredDate} at {selectedRequest.preferredTime}
                </Alert>
                <Form.Group className="mb-3">
                  <Form.Label>New Preferred Date</Form.Label>
                  <Form.Control type="date" name="preferredDate" required />
                </Form.Group>
                <Form.Group className="mb-3">
                  <Form.Label>New Preferred Start Time</Form.Label>
                  <Form.Control type="time" name="preferredStartTime" required />
                </Form.Group>
                <Form.Group className="mb-3">
                  <Form.Label>New Preferred End Time</Form.Label>
                  <Form.Control type="time" name="preferredEndTime" required />
                </Form.Group>
                <Form.Group className="mb-3">
                  <Form.Label>Comments</Form.Label>
                  <Form.Control as="textarea" rows={3} name="comments" placeholder="Reason for rescheduling..." />
                </Form.Group>
              </>
            )}
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => { setShowRescheduleVisitModal(false); setSelectedRequest(null); }}>
              Cancel
            </Button>
            <Button variant="primary" type="submit">Reschedule</Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </Container>
  );
};

export default RequestManagement;
