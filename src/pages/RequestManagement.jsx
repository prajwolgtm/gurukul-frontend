import { useLanguage as usePageLanguage } from '../i18n/language';
import { CalendarDays, CalendarPlus, Check, ChevronDown, ChevronLeft, ChevronRight, History, Inbox, QrCode, Users, X } from 'lucide-react';
import '../family.css';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { 
  Row, Col, Button, Form,
  Modal, Alert, Spinner
} from 'react-bootstrap';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../store/auth';
import { ROLES } from '../utils/roles';
import { 
  getLeaveRequests, createLeaveRequest, reviewLeaveRequest,
  getVisitRequests, createVisitRequest, reviewVisitRequest,
  rescheduleLeaveRequest, rescheduleVisitRequest, approveLeaveChildExit, approveVisitChildExit, reissueLeaveReturn
} from '../api/requests';
import AcademicYearFilter from '../components/AcademicYearFilter';
import StaffLeaveModal from '../components/StaffLeaveModal';
import GateHistory from '../components/GateHistory';

const dateLabel = date => date ? new Date(date).toLocaleDateString('en-IN', {
  day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata'
}) : '—';
const humanize = value => value?.replaceAll('_', ' ');
const dateRange = (start, end) => {
  if (!start || !end) return dateLabel(start || end);
  const format = new Intl.DateTimeFormat('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata'
  });
  const from = new Date(start);
  const to = new Date(end);
  if (format.formatRange && from <= to) return format.formatRange(from, to);
  return dateLabel(start) + ' – ' + dateLabel(end);
};

const RequestManagement = () => {
  const { t: translateLabel } = usePageLanguage();
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [leaveRequests, setLeaveRequests] = useState([]);
  const [visitRequests, setVisitRequests] = useState([]);
  const [error, setError] = useState('');
  const [query, setQuery] = useSearchParams();
  const requestId = query.get('requestId');
  const queryYear = query.get('year') || '';
  const [academicYear, setAcademicYear] = useState(/^\d{4}-\d{4}$/.test(queryYear) ? queryYear : null);
  
  // Modal states
  const [showLeaveModal, setShowLeaveModal] = useState(false);
  const [showStaffLeaveModal, setShowStaffLeaveModal] = useState(false);
  const activeTab = query.get('tab') === 'visit' ? 'visit' : 'leave';
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({});
  const latestLoad = useRef(0);
  const [visitApproval, setVisitApproval] = useState(null);
  const [displayPass, setDisplayPass] = useState(null);
  const [notice, setNotice] = useState('');
  const [issuingReturn, setIssuingReturn] = useState(null);
  const [showVisitModal, setShowVisitModal] = useState(false);
  const [showRescheduleLeaveModal, setShowRescheduleLeaveModal] = useState(false);
  const [showRescheduleVisitModal, setShowRescheduleVisitModal] = useState(false);
  const [showChildExitModal, setShowChildExitModal] = useState(false);
  const [childExitType, setChildExitType] = useState('leave');
  const [reviewRequest, setReviewRequest] = useState(null);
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

  const loadRequests = useCallback(async () => {
    const current = ++latestLoad.current;
    setLoading(true);
    setError('');
    try {
      const params = requestId ? { requestId } : { page };
      if (!requestId && academicYear && academicYear !== 'all') params.academicYear = academicYear;
      if (!requestId && status) params.status = status;

      const [leave, visit] = await Promise.all([
        getLeaveRequests(params),
        getVisitRequests(params)
      ]);
      if (current !== latestLoad.current) return;
      if (!leave.success || !visit.success) throw new Error('Unable to load requests');
      setLeaveRequests(leave.data || leave.leaveRequests || []);
      setVisitRequests(visit.data || visit.visitRequests || []);
      setPagination({ leave: leave.pagination, visit: visit.pagination });
    } catch (error) {
      if (current === latestLoad.current) setError('Failed to load requests. Please try again.');
    } finally {
      if (current === latestLoad.current) setLoading(false);
    }
  }, [academicYear, page, status, requestId]);

  useEffect(() => {
    if (academicYear === null && !requestId) return;
    loadRequests();
    return () => { latestLoad.current += 1; };
  }, [loadRequests, academicYear, requestId]);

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

  const handleStatusUpdate = async (requestId, newStatus, requestType, comments = '') => {
    try {
      if (requestType === 'leave') {
        const response = await reviewLeaveRequest(requestId, { action: newStatus === 'approved' ? 'approve' : 'reject', comments });
        if (response.success) {
          await loadRequests(); // Reload data
        }
      } else {
        const response = await reviewVisitRequest(requestId, { action: newStatus === 'approved' ? 'approve' : 'reject', comments });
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
      const approvalPayload = {
        expectedDropDate: formData.get('expectedDropDate'),
        expectedDropTime: formData.get('expectedDropTime'),
        notes: formData.get('notes')
      };
      const response = childExitType === 'visit'
        ? await approveVisitChildExit(selectedRequest._id || selectedRequest.id, approvalPayload)
        : await approveLeaveChildExit(selectedRequest._id || selectedRequest.id, approvalPayload);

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
  const canAuthorizeReturn = canCreateForParent || user?.role === ROLES.OFFICE_STAFF;

  const issueReturn = async request => {
    const id = request._id || request.id;
    setIssuingReturn(id);
    setError('');
    try {
      const pass = await reissueLeaveReturn(id);
      setDisplayPass({ ...pass.childReturnPass, title: 'Authorized Student Return QR', requestId: request.requestId,
        student: request.student?.name || request.student?.fullName });
      await loadRequests();
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to issue a replacement return pass.');
    } finally {
      setIssuingReturn(null);
    }
  };

  const isVisit = activeTab === 'visit';
  const requests = isVisit ? visitRequests : leaveRequests;
  const totalPages = pagination[activeTab]?.totalPages || 1;
  const changeTab = key => {
    setQuery(prev => {
      prev.set('tab', key);
      prev.delete('requestId');
      return prev;
    }, { replace: true });
    setPage(1);
  };

  const requestActions = request => {
    const { qrPass: pass, status } = request;
    const pending = status === 'pending';
    const completed = pass?.gateStatus === 'completed' || (isVisit ? pass?.exitTime && (!pass.childOutTime || pass.childReturnTime) : pass?.childReturnTime);
    const approved = status === 'approved' && !completed;
    const needsExit = !isVisit || request.wantsShortOuting;
    const review = canReviewRequests && pending;
    const reschedule = canReschedule && (approved || pending) && !pass?.entryTime;
    const approveExit = canApproveChildExit && approved && needsExit && pass?.entryTime && !pass?.childExitApprovedAt && !pass?.exitTime;
    let qr;
    let title;
    const blockedReturn = canAuthorizeReturn && approved && !isVisit && pass?.blockedReturnAt && !pass.childReturnTime;
    if (!blockedReturn && canCreateForParent && approved && pass) {
      if (needsExit && pass.childOutTime && !pass.childReturnTime) {
        qr = pass.childReturnPass;
        title = isVisit ? 'Student Return QR' : 'Child Return QR';
      } else if (isVisit && pass.entryTime && (!request.wantsShortOuting || pass.childReturnTime)) {
        qr = pass;
        title = 'Visit QR';
      } else if (needsExit && pass.childExitApprovedAt && !pass.childExitPass?.usedAt) {
        qr = pass.childExitPass;
        title = isVisit ? 'Student Exit QR' : 'Child Exit QR';
      } else if (!pass.entryTime) {
        qr = pass;
        title = isVisit ? 'Visit QR' : 'Parent Entry QR';
      }
    }
    if (!review && !reschedule && !approveExit && !qr?.qrCode && !blockedReturn) return null;
    return (
      <div className="request-actions">
        {blockedReturn && <Button variant="danger" size="sm" disabled={Boolean(issuingReturn)}
          onClick={() => issueReturn(request)}><QrCode size={15} />{" " + translateLabel("Authorize return and issue QR")}</Button>}
        {qr?.qrCode && (
          <Button variant="outline-primary" size="sm" onClick={() => setDisplayPass({
            ...qr, title, requestId: request.requestId, student: request.student?.name
          })}><QrCode size={15} />{translateLabel(title)}</Button>
        )}
        {review && <>
          <Button size="sm" onClick={() => isVisit ? setVisitApproval(request) :
            setReviewRequest({ request, type: activeTab, action: 'approved' })}>
            <Check size={15} />{" " + translateLabel("Approve")}
          </Button>
          <Button variant="outline-danger" size="sm" onClick={() =>
            setReviewRequest({ request, type: activeTab, action: 'rejected' })}>
            <X size={15} />{" " + translateLabel("Reject")}
          </Button>
        </>}
        {approveExit && <Button size="sm" onClick={() => {
          setSelectedRequest(request);
          setChildExitType(activeTab);
          setShowChildExitModal(true);
        }}>{isVisit ? translateLabel("Approve Student Outing") : translateLabel("Approve Child Exit")}</Button>}
        {reschedule && <Button variant="outline-secondary" size="sm" onClick={() => {
          setSelectedRequest(request);
          if (isVisit) setShowRescheduleVisitModal(true);
          else setShowRescheduleLeaveModal(true);
        }}><CalendarDays size={15} />{" " + translateLabel("Reschedule")}</Button>}
      </div>
    );
  };

  return (
    <div className="family-workspace requests-page">
      <header className="family-heading">
        <div>
          <h1>{translateLabel("Leave & visits")}</h1>
          <p>{canReviewRequests ? translateLabel("Review requests, confirm schedules and issue gate passes.") : translateLabel("Track leave and visit requests.")}</p>
        </div>
        {(canCreateForParent || isParent) && (
          <div className="family-actions">
            <Button onClick={() => isParent ? setShowLeaveModal(true) : setShowStaffLeaveModal('leave')}>
              <CalendarPlus size={17} /> {isParent ? translateLabel("Request leave") : translateLabel("Leave for parent")}
            </Button>
            <Button variant="outline-primary" onClick={() => isParent ? setShowVisitModal(true) : setShowStaffLeaveModal('visit')}>
              <Users size={17} /> {isParent ? translateLabel("Schedule visit") : translateLabel("Visit for parent")}
            </Button>
          </div>
        )}
      </header>

      {notice && <Alert variant="success" dismissible onClose={() => setNotice('')}>{translateLabel(notice)}</Alert>}
      {error && <Alert variant="danger" onClose={() => setError('')} dismissible>{translateLabel(error)}</Alert>}

      <section className="family-panel request-panel" aria-label={translateLabel("Requests")}>
        <div className="request-toolbar">
          <div className="family-tabs" role="group" aria-label={translateLabel("Request type")}>
            {[
              { key: 'leave', label: 'Leave', Icon: CalendarDays, rows: leaveRequests },
              { key: 'visit', label: 'Visits', Icon: Users, rows: visitRequests }
            ].map(({ key, label, Icon, rows }) =>
              <button key={key} aria-pressed={activeTab === key} onClick={() => changeTab(key)}>
                <Icon size={17} /> {translateLabel(label)}
                <span>{pagination[key]?.totalRequests ?? rows.length}</span>
              </button>
            )}
          </div>
          {requestId ? <div className="d-flex align-items-center flex-wrap gap-2">
            <strong>{requestId}</strong>
            <Button size="sm" variant="outline-secondary" onClick={() => changeTab(activeTab)}>{translateLabel("Show all requests")}</Button>
          </div> : <div className="request-filters">
            <Form.Select aria-label={translateLabel("Request status")} value={status} onChange={event => {
              setPage(1);
              setStatus(event.target.value);
            }}>
              <option value="">{translateLabel("All statuses")}</option>
              <option value="pending">{translateLabel("Pending")}</option>
              <option value="approved">{translateLabel("Approved")}</option>
              <option value="rejected">{translateLabel("Rejected")}</option>
              <option value="completed">{translateLabel("Completed")}</option>
              <option value="cancelled">{translateLabel("Cancelled")}</option>
            </Form.Select>
            <label><span className="visually-hidden">{translateLabel("Academic year")}</span>
              <AcademicYearFilter value={academicYear} onChange={year => {
                setPage(1);
                setAcademicYear(year);
                if (queryYear && queryYear !== year) {
                  setQuery(prev => {
                    prev.delete('year');
                    return prev;
                  }, { replace: true });
                }
              }} size="sm" />
            </label>
          </div>}
        </div>
        {loading ? (
          <div className="family-empty" role="status"><Spinner size="sm" />{" " + translateLabel("Loading requests…")}</div>
        ) : error && !requests.length ? (
          <div className="family-empty"><Button variant="outline-primary" onClick={loadRequests}>{translateLabel("Try again")}</Button></div>
        ) : !requests.length ? (
          <div className="family-empty" role="status">
            <Inbox size={28} />
            <strong>{translateLabel("No") + " "}{status} {isVisit ? translateLabel("visit") : translateLabel("leave")}{" " + translateLabel("requests")}</strong>
            {status && <button onClick={() => { setPage(1); setStatus(''); }}>{translateLabel("Show all statuses")}</button>}
          </div>
        ) : (
          <ul className="request-list">
            {requests.map(request => {
              const student = request.student?.name || request.student?.fullName || request.studentName || request.requestedBy?.fullName || 'Visitor';
              const startTime = request.approvedStartTime || request.preferredStartTime;
              const endTime = request.approvedEndTime || request.preferredEndTime;
              const meeting = request.personToMeet?.fullName || (typeof request.personToMeet === 'string' ? request.personToMeet : '');
              return (
                <li key={request._id || request.id}>
                  <div className="request-identity">
                    <strong>{student}</strong>
                    <small>{request.requestId}</small>
                    {request.requestedBy?.fullName && <small>{translateLabel("By") + " "}{request.requestedBy.fullName}{request.onBehalfOfParent && translateLabel(" for parent")}</small>}
                  </div>
                  <div className="request-schedule">
                    <strong>{isVisit ? dateLabel(request.approvedDate || request.preferredDate) :
                      dateRange(request.startDate, request.endDate)}</strong>
                    <span>{translateLabel(humanize(isVisit ? request.visitType : request.leaveType))}</span>
                    {isVisit && <small>{startTime ? [startTime, endTime].filter(Boolean).join(' – ') + ' IST' : translateLabel("Time pending")}</small>}
                    {!isVisit && <small>{translateLabel("Gate ·") + " "}{translateLabel(humanize(request.qrPass?.gateStatus) || 'Not started')}</small>}
                    {request.qrPass?.expectedDropAt && <small>{translateLabel("Return by") + " "}{new Date(request.qrPass.expectedDropAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}</small>}
                    {request.qrPass?.blockedReturnAt && <small className="text-danger fw-semibold">
                      {translateLabel("Red alert ·") + " "}{request.qrPass.childReturnTime ? translateLabel("Late return authorized") :
                        request.qrPass.returnOverrideAt ? translateLabel("Replacement pass issued") : translateLabel("Return blocked. Authorization required.")}
                    </small>}
                    {request.qrPass?.childReturnLateByMinutes > 0 && <small className={request.qrPass.blockedReturnAt ? 'text-danger' : 'text-warning-emphasis'}>
                      {translateLabel("Returned") + " "}{request.qrPass.childReturnLateByMinutes}{" " + translateLabel("min late")}
                    </small>}
                  </div>
                  <div className="request-details">
                    <span className="family-status" data-status={request.status}>{translateLabel(request.status)}</span>
                    <div>{isVisit ? request.purpose : request.reason}</div>
                    {isVisit && <>
                      {(meeting || request.meetingTargets?.length > 0) && <small>{translateLabel("Meeting ·") + " "}{[meeting, ...(request.meetingTargets || []).map(target => translateLabel(humanize(target)))].filter(Boolean).join(' · ')}</small>}
                      {request.visitors?.length > 0 && <small>{translateLabel("Visitors ·") + " "}{request.visitors.map(visitor => visitor.name).join(', ')}</small>}
                      {request.vehicleDetails && <small>{translateLabel("Vehicle ·") + " "}{request.vehicleDetails}</small>}
                      {request.wantsShortOuting && <small className="request-outing">{translateLabel("Short outing requested")}</small>}
                    </>}
                    {request.reviewComments && <small className="request-note">{translateLabel("Note ·") + " "}{request.reviewComments}</small>}
                  </div>
                  {requestActions(request)}
                </li>
              );
            })}
          </ul>
        )}
        {!loading && (page > 1 || totalPages > 1) && <div className="family-pager">
          <Button variant="outline-secondary" size="sm" disabled={page === 1} onClick={() => setPage(page - 1)}><ChevronLeft size={15} />{" " + translateLabel("Previous")}</Button>
          <span>{translateLabel("Page") + " "}{page}{" " + translateLabel("of") + " "}{Math.max(page, totalPages)}</span>
          <Button variant="outline-secondary" size="sm" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>{translateLabel("Next") + " "}<ChevronRight size={15} /></Button>
        </div>}
      </section>
      {canAuthorizeReturn && <details className="family-panel gate-disclosure">
        <summary><History size={19} />{" " + translateLabel("Gate records and history") + " "}<ChevronDown size={18} /></summary>
        <GateHistory />
      </details>}

      <Modal show={!!visitApproval} onHide={() => setVisitApproval(null)} scrollable>
        <Modal.Header closeLabel={translateLabel("Close")} closeButton><Modal.Title>{translateLabel("Approve Visit and Generate QR")}</Modal.Title></Modal.Header>
        <Form onSubmit={async event => {
          event.preventDefault();
          const fields = new FormData(event.currentTarget);
          try {
            await reviewVisitRequest(visitApproval.id || visitApproval._id, { action: 'approve', approvedDate: fields.get('date'), approvedStartTime: fields.get('start'), approvedEndTime: fields.get('end'), comments: fields.get('comments') });
            setVisitApproval(null); await loadRequests();
          } catch (err) { setError(err.response?.data?.message || 'Unable to approve visit'); }
        }}>
          <Modal.Body>
            {error && <Alert variant="danger">{translateLabel(error)}</Alert>}
            <div className="mb-3"><strong>{visitApproval?.student?.name || visitApproval?.studentName || translateLabel("Visitor")}</strong> · {visitApproval?.requestId}</div>
            <Form.Group controlId="approved-visit-date" className="mb-3"><Form.Label>{translateLabel("Visit date")}</Form.Label><Form.Control type="date" name="date" defaultValue={visitApproval?.preferredDate?.slice(0,10)} required /></Form.Group>
            <Form.Group controlId="approved-visit-start" className="mb-3"><Form.Label>{translateLabel("Start time (IST)")}</Form.Label><Form.Control type="time" name="start" defaultValue={visitApproval?.preferredStartTime || ''} required /></Form.Group>
            <Form.Group controlId="approved-visit-end" className="mb-3"><Form.Label>{translateLabel("End time (IST)")}</Form.Label><Form.Control type="time" name="end" defaultValue={visitApproval?.preferredEndTime || ''} required /></Form.Group>
            <Form.Group controlId="approved-visit-note"><Form.Label>{translateLabel("Approval note")}</Form.Label><Form.Control as="textarea" rows={3} name="comments" maxLength={300} placeholder={translateLabel("Add a note for the parent (optional)")} /></Form.Group>
          </Modal.Body>
          <Modal.Footer><Button variant="secondary" onClick={() => setVisitApproval(null)}>{translateLabel("Cancel")}</Button><Button type="submit">{translateLabel("Approve & Generate QR")}</Button></Modal.Footer>
        </Form>
      </Modal>
      <Modal show={!!reviewRequest} onHide={() => setReviewRequest(null)} centered>
        <Modal.Header closeLabel={translateLabel("Close")} closeButton>
          <Modal.Title>{reviewRequest?.action === 'approved' ? translateLabel("Approve") : translateLabel("Reject")} {reviewRequest?.type === 'leave' ? translateLabel("Leave") : translateLabel("Visit")}{" " + translateLabel("Request")}</Modal.Title>
        </Modal.Header>
        <Form onSubmit={async event => {
          event.preventDefault();
          const comments = new FormData(event.currentTarget).get('comments');
          await handleStatusUpdate(reviewRequest.request._id || reviewRequest.request.id, reviewRequest.action, reviewRequest.type, comments);
          setReviewRequest(null);
        }}>
          <Modal.Body>
            <div className="mb-3"><strong>{reviewRequest?.request?.requestId}</strong> · {reviewRequest?.request?.student?.name || translateLabel("Student")}</div>
            <Form.Group>
              <Form.Label>{reviewRequest?.action === 'approved' ? translateLabel("Approval") : translateLabel("Rejection")}{" " + translateLabel("note")}</Form.Label>
              <Form.Control as="textarea" rows={4} name="comments" maxLength={300} placeholder={translateLabel("Add a note for the parent (optional)")} autoFocus />
              <Form.Text muted>{translateLabel("This note will be saved with the decision.")}</Form.Text>
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setReviewRequest(null)}>{translateLabel("Cancel")}</Button>
            <Button variant={reviewRequest?.action === 'approved' ? 'success' : 'danger'} type="submit">
              {reviewRequest?.action === 'approved' ? translateLabel("Approve") : translateLabel("Reject")}{" " + translateLabel("Request")}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>
      {showStaffLeaveModal && <StaffLeaveModal visit={showStaffLeaveModal === 'visit'} onClose={() => setShowStaffLeaveModal(false)} onCreated={() => {
        changeTab(showStaffLeaveModal);
        setStatus('');
        setNotice(showStaffLeaveModal === 'visit' ? 'Visit submitted. Approve it to generate the visit QR.' : 'Leave request submitted. Approve the request to generate the parent entry QR.');
        setShowStaffLeaveModal(false);
        if (!status && page === 1) loadRequests();
      }} />}
      <Modal show={!!displayPass} onHide={() => setDisplayPass(null)} centered scrollable>
        <Modal.Header closeLabel={translateLabel("Close")} closeButton><Modal.Title>{translateLabel(displayPass?.title)}</Modal.Title></Modal.Header>
        <Modal.Body className="text-center">
          <div className="fw-semibold">{displayPass?.student}</div>
          <div className="text-muted">{displayPass?.requestId}</div>
          {displayPass && <img src={displayPass.qrCode} alt={translateLabel(displayPass.title)} style={{ width: 300, maxWidth: '100%', height: 'auto' }} />}
        </Modal.Body>
        <Modal.Footer><Button variant="outline-secondary" onClick={() => setDisplayPass(null)}>{translateLabel("Close")}</Button><a className="btn btn-primary" href={displayPass?.qrCode} download={`${displayPass?.requestId}-${displayPass?.title}.png`}>{translateLabel("Download QR")}</a></Modal.Footer>
      </Modal>

      {/* Leave Request Modal */}
      <Modal show={showLeaveModal} onHide={() => setShowLeaveModal(false)}>
        <Modal.Header closeLabel={translateLabel("Close")} closeButton>
          <Modal.Title>{translateLabel("Request Leave")}</Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleLeaveSubmit}>
          <Modal.Body>
            <Form.Group className="mb-3">
              <Form.Label>{translateLabel("Student Name *")}</Form.Label>
              <Form.Control
                type="text"
                value={leaveForm.studentName}
                onChange={(e) => setLeaveForm({...leaveForm, studentName: e.target.value})}
                required
              />
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label>{translateLabel("Leave Type *")}</Form.Label>
              <Form.Select
                value={leaveForm.leaveType}
                onChange={(e) => setLeaveForm({...leaveForm, leaveType: e.target.value})}
                required
              >
                <option value="">{translateLabel("Select Leave Type")}</option>
                <option value="Medical Leave">{translateLabel("Medical Leave")}</option>
                <option value="Personal Leave">{translateLabel("Personal Leave")}</option>
                <option value="Emergency Leave">{translateLabel("Emergency Leave")}</option>
                <option value="Other">{translateLabel("Other")}</option>
              </Form.Select>
            </Form.Group>
            <Row>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>{translateLabel("Start Date *")}</Form.Label>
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
                  <Form.Label>{translateLabel("End Date *")}</Form.Label>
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
              <Form.Label>{translateLabel("Reason *")}</Form.Label>
              <Form.Control
                as="textarea"
                rows={3}
                value={leaveForm.reason}
                onChange={(e) => setLeaveForm({...leaveForm, reason: e.target.value})}
                required
              />
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label>{translateLabel("Emergency Contact")}</Form.Label>
              <Form.Control
                type="tel"
                value={leaveForm.emergencyContact}
                onChange={(e) => setLeaveForm({...leaveForm, emergencyContact: e.target.value})}
                placeholder={translateLabel("Emergency contact number")}
              />
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setShowLeaveModal(false)}>
              {translateLabel("Cancel")}
            </Button>
            <Button variant="primary" type="submit">
              {translateLabel("Submit Request")}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* Visit Request Modal */}
      <Modal show={showVisitModal} onHide={() => setShowVisitModal(false)}>
        <Modal.Header closeLabel={translateLabel("Close")} closeButton>
          <Modal.Title>{translateLabel("Schedule Visit")}</Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleVisitSubmit}>
          <Modal.Body>
            <Form.Group className="mb-3">
              <Form.Label>{translateLabel("Student Name *")}</Form.Label>
              <Form.Control
                type="text"
                value={visitForm.studentName}
                onChange={(e) => setVisitForm({...visitForm, studentName: e.target.value})}
                required
              />
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label>{translateLabel("Visit Type *")}</Form.Label>
              <Form.Select
                value={visitForm.visitType}
                onChange={(e) => setVisitForm({...visitForm, visitType: e.target.value})}
                required
              >
                <option value="">{translateLabel("Select Visit Type")}</option>
                <option value="Parent-Teacher Meeting">{translateLabel("Parent-Teacher Meeting")}</option>
                <option value="General Inquiry">{translateLabel("General Inquiry")}</option>
                <option value="Student Pickup">{translateLabel("Student Pickup")}</option>
                <option value="Other">{translateLabel("Other")}</option>
              </Form.Select>
            </Form.Group>
            <Row>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>{translateLabel("Preferred Date *")}</Form.Label>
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
                  <Form.Label>{translateLabel("Preferred Time *")}</Form.Label>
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
              <Form.Label>{translateLabel("Purpose *")}</Form.Label>
              <Form.Control
                as="textarea"
                rows={3}
                value={visitForm.purpose}
                onChange={(e) => setVisitForm({...visitForm, purpose: e.target.value})}
                required
              />
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label>{translateLabel("Person to Meet")}</Form.Label>
              <Form.Control
                type="text"
                value={visitForm.personToMeet}
                onChange={(e) => setVisitForm({...visitForm, personToMeet: e.target.value})}
                placeholder={translateLabel("e.g., Class Teacher, HOD")}
              />
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label>{translateLabel("Number of Visitors")}</Form.Label>
              <Form.Control
                type="number"
                min="1"
                value={visitForm.visitors}
                onChange={(e) => setVisitForm({...visitForm, visitors: e.target.value})}
                placeholder={translateLabel("Number of people visiting")}
              />
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setShowVisitModal(false)}>
              {translateLabel("Cancel")}
            </Button>
            <Button variant="primary" type="submit">
              {translateLabel("Schedule Visit")}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      <Modal show={showChildExitModal} onHide={() => { setShowChildExitModal(false); setSelectedRequest(null); }} size="lg">
        <Modal.Header closeLabel={translateLabel("Close")} closeButton>
          <Modal.Title>{childExitType === 'visit' ? translateLabel("Approve Student Outing") : translateLabel("Approve Child Exit")}</Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleApproveChildExit}>
          <Modal.Body>
            {selectedRequest && (
              <>
                <Alert variant="info">
                  <div><strong>{translateLabel("Request:")}</strong> {selectedRequest.requestId}</div>
                  <div><strong>{translateLabel("Student:")}</strong> {selectedRequest.student?.name || translateLabel("N/A")}</div>
                  <div><strong>{translateLabel("Parent entered:")}</strong> {selectedRequest.qrPass?.entryTime ? new Date(selectedRequest.qrPass.entryTime).toLocaleString() : translateLabel("N/A")}</div>
                </Alert>
                <Row>
                  <Col md={6}>
                    <Form.Group className="mb-3">
                      <Form.Label>{translateLabel("Expected Return Date")}</Form.Label>
                      <Form.Control
                        type="date"
                        name="expectedDropDate"
                        defaultValue={childExitType === 'visit'
                          ? new Date(selectedRequest.approvedDate || selectedRequest.preferredDate).toISOString().slice(0, 10)
                          : selectedRequest.endDate ? new Date(selectedRequest.endDate).toISOString().slice(0, 10) : ''}
                        required
                      />
                    </Form.Group>
                  </Col>
                  <Col md={6}>
                    <Form.Group className="mb-3">
                      <Form.Label>{translateLabel("Expected Return Time")}</Form.Label>
                      <Form.Control type="time" name="expectedDropTime" defaultValue={childExitType === 'visit' ? (selectedRequest.approvedEndTime || selectedRequest.preferredEndTime || '') : '18:00'} required />
                    </Form.Group>
                  </Col>
                </Row>
                <Form.Group className="mb-3">
                  <Form.Label>{translateLabel("Approval Note")}</Form.Label>
                  <Form.Control as="textarea" rows={3} name="notes" maxLength={300} placeholder={childExitType === 'visit' ? translateLabel("Optional note for the short outing...") : translateLabel("Optional note for leave handover...")} />
                </Form.Group>
              </>
            )}
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => { setShowChildExitModal(false); setSelectedRequest(null); }}>
              {translateLabel("Cancel")}
            </Button>
            <Button variant="primary" type="submit">{translateLabel("Approve and Generate Exit/Return Passes")}</Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* Reschedule Leave Modal */}
      <Modal show={showRescheduleLeaveModal} onHide={() => { setShowRescheduleLeaveModal(false); setSelectedRequest(null); }} size="lg">
        <Modal.Header closeLabel={translateLabel("Close")} closeButton>
          <Modal.Title>{translateLabel("Reschedule Leave Request")}</Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleRescheduleLeave}>
          <Modal.Body>
            {selectedRequest && (
              <>
                <Alert variant="info">
                  <strong>{translateLabel("Current Schedule:")}</strong> {selectedRequest.startDate}{" " + translateLabel("to") + " "}{selectedRequest.endDate}
                </Alert>
                <Form.Group className="mb-3">
                  <Form.Label>{translateLabel("New Start Date")}</Form.Label>
                  <Form.Control type="date" name="startDate" required />
                </Form.Group>
                <Form.Group className="mb-3">
                  <Form.Label>{translateLabel("New End Date")}</Form.Label>
                  <Form.Control type="date" name="endDate" required />
                </Form.Group>
                <Form.Group className="mb-3">
                  <Form.Check type="checkbox" label={translateLabel("Full Day")} name="isFullDay" value="true" defaultChecked />
                </Form.Group>
                <Form.Group className="mb-3">
                  <Form.Label>{translateLabel("Start Time (if partial day)")}</Form.Label>
                  <Form.Control type="time" name="startTime" />
                </Form.Group>
                <Form.Group className="mb-3">
                  <Form.Label>{translateLabel("End Time (if partial day)")}</Form.Label>
                  <Form.Control type="time" name="endTime" />
                </Form.Group>
                <Form.Group className="mb-3">
                  <Form.Label>{translateLabel("Comments")}</Form.Label>
                  <Form.Control as="textarea" rows={3} name="comments" placeholder={translateLabel("Reason for rescheduling...")} />
                </Form.Group>
              </>
            )}
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => { setShowRescheduleLeaveModal(false); setSelectedRequest(null); }}>
              {translateLabel("Cancel")}
            </Button>
            <Button variant="primary" type="submit">{translateLabel("Reschedule")}</Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* Reschedule Visit Modal */}
      <Modal show={showRescheduleVisitModal} onHide={() => { setShowRescheduleVisitModal(false); setSelectedRequest(null); }} size="lg">
        <Modal.Header closeLabel={translateLabel("Close")} closeButton>
          <Modal.Title>{translateLabel("Reschedule Visit Request")}</Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleRescheduleVisit}>
          <Modal.Body>
            {selectedRequest && (
              <>
                <Alert variant="info">
                  <strong>{translateLabel("Current Schedule:")}</strong> {selectedRequest.preferredDate}{" " + translateLabel("at") + " "}{selectedRequest.preferredTime}
                </Alert>
                <Form.Group className="mb-3">
                  <Form.Label>{translateLabel("New Preferred Date")}</Form.Label>
                  <Form.Control type="date" name="preferredDate" required />
                </Form.Group>
                <Form.Group className="mb-3">
                  <Form.Label>{translateLabel("New Preferred Start Time")}</Form.Label>
                  <Form.Control type="time" name="preferredStartTime" required />
                </Form.Group>
                <Form.Group className="mb-3">
                  <Form.Label>{translateLabel("New Preferred End Time")}</Form.Label>
                  <Form.Control type="time" name="preferredEndTime" required />
                </Form.Group>
                <Form.Group className="mb-3">
                  <Form.Label>{translateLabel("Comments")}</Form.Label>
                  <Form.Control as="textarea" rows={3} name="comments" placeholder={translateLabel("Reason for rescheduling...")} />
                </Form.Group>
              </>
            )}
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => { setShowRescheduleVisitModal(false); setSelectedRequest(null); }}>
              {translateLabel("Cancel")}
            </Button>
            <Button variant="primary" type="submit">{translateLabel("Reschedule")}</Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </div>
  );
};

export default RequestManagement;
