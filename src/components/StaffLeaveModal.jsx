import React, { useEffect, useState } from 'react';
import { Alert, Button, Col, Form, Modal, Row, Spinner } from 'react-bootstrap';
import { createStaffLeaveRequest, createStaffVisitRequest, findLeaveStudents } from '../api/requests';
import './StaffLeaveModal.css';

export default function StaffLeaveModal({ onClose, onCreated, visit = false }) {
  const [search, setSearch] = useState('');
  const [students, setStudents] = useState([]);
  const [student, setStudent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [searchError, setSearchError] = useState('');
  const [form, setForm] = useState({ leaveType: 'personal', startDate: '', endDate: '', startTime: '', endTime: '', reason: '', name: '', phone: '' });
  const [visitType, setVisitType] = useState('meet_student');
  const [visitorCount, setVisitorCount] = useState(1);
  const change = event => setForm(previous => ({ ...previous, [event.target.name]: event.target.value }));
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setSearchError('');
    const timer = setTimeout(async () => {
      try {
        const result = await findLeaveStudents(search);
        if (!cancelled) setStudents(result.students || []);
      } catch (err) {
        if (!cancelled) { setStudents([]); setSearchError(err.response?.data?.message || 'Unable to load students. Try searching again.'); }
      } finally { if (!cancelled) setLoading(false); }
    }, 250);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [search]);
  const submit = async event => {
    event.preventDefault();
    if (saving || !student) return;
    setSaving(true);
    setError('');
    try {
      const result = await (visit ? createStaffVisitRequest({
        studentId: student._id, visitType, preferredDate: form.startDate, startTime: form.startTime,
        endTime: form.endTime, purpose: form.reason, numberOfVisitors: Number(visitorCount),
        emergencyContact: { name: form.name, phone: form.phone }
      }) : createStaffLeaveRequest({
        studentId: student._id, leaveType: form.leaveType, startDate: form.startDate, endDate: form.endDate,
        startTime: form.startTime, endTime: form.endTime, reason: form.reason,
        emergencyContact: { name: form.name, phone: form.phone, relationship: 'Parent/Guardian' }
      }));
      if (!result.success) throw new Error(result.message || 'Unable to submit request');
      onCreated();
    } catch (err) { setError(err.response?.data?.message || err.message); }
    finally { setSaving(false); }
  };
  return (
    <Modal show onHide={saving ? undefined : onClose} size="lg" scrollable centered backdrop={saving ? 'static' : true}>
      <Modal.Header closeButton={!saving}><Modal.Title>{visit ? 'Visit' : 'Leave'} Request on Behalf of Parent</Modal.Title></Modal.Header>
      <Form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', minHeight: 0, overflow: 'hidden' }}>
        <Modal.Body>
          {error && <Alert variant="danger">{error}</Alert>}
          <Form.Group controlId="leave-student-search" className="mb-3">
            <Form.Label>Student name or admission number</Form.Label>
            <Form.Control type="search" value={search} onChange={event => setSearch(event.target.value)} disabled={saving} />
          </Form.Group>
          {searchError && <Alert variant="danger">{searchError}</Alert>}
          <div className="border rounded mb-3" style={{ maxHeight: 180, overflowY: 'auto' }} aria-label="Student search results" aria-busy={loading}>
            {loading ? <div className="p-3"><Spinner size="sm" /> Loading students...</div> : students.length ? students.map(item => (
              <Form.Check key={item._id} id={`leave-student-${item._id}`} type="radio" name="selected-student"
                className="staff-leave-student m-0 p-3 border-bottom" disabled={saving} checked={student?._id === item._id}
                label={`${item.fullName} / ${item.admissionNo}${item.department?.name ? ` / ${item.department.name}` : ''}`}
                onChange={() => { setStudent(item); setForm(previous => ({ ...previous, name: item.fatherName || item.motherName || '', phone: item.guardianPhone || '' })); }} />
            )) : <div className="p-3 text-muted">No eligible students found.</div>}
          </div>
          {student && <div className="mb-3"><strong>Selected:</strong> {student.fullName} ({student.admissionNo})</div>}
          <fieldset disabled={saving}>
            <Row>
              {[['name', 'Parent / guardian name', 'text'], ['phone', 'Contact number', 'tel']].map(([name, label, type]) => (
                <Col md={6} key={name}><Form.Group controlId={`leave-parent-${name}`} className="mb-3"><Form.Label>{label}</Form.Label><Form.Control name={name} type={type} value={form[name]} onChange={change} required maxLength={150} /></Form.Group></Col>
              ))}
            </Row>
            {visit ? <Row>
              <Col sm={8}><Form.Group controlId="staff-visit-type" className="mb-3">
                <Form.Label>Visit type</Form.Label>
                <Form.Select value={visitType} onChange={event => setVisitType(event.target.value)}>
                  <option value="meet_student">Meet Student</option><option value="meet_teacher">Meet Teacher</option>
                  <option value="meet_principal">Meet Principal</option><option value="meet_hod">Meet HOD</option>
                  <option value="academic_discussion">Academic Discussion</option><option value="medical_emergency">Medical Emergency</option><option value="other">Other</option>
                </Form.Select>
              </Form.Group></Col>
              <Col sm={4}><Form.Group controlId="staff-visit-count" className="mb-3">
                <Form.Label>Visitors</Form.Label>
                <Form.Control type="number" min="1" max="5" required value={visitorCount} onChange={event => setVisitorCount(event.target.value)} />
              </Form.Group></Col>
            </Row> : <Form.Group controlId="staff-leave-type" className="mb-3">
              <Form.Label>Leave type</Form.Label>
              <Form.Select name="leaveType" value={form.leaveType} onChange={change} required>
                <option value="personal">Personal</option><option value="sick_leave">Sick Leave</option>
                <option value="family_emergency">Family Emergency</option><option value="medical_appointment">Medical Appointment</option>
                <option value="family_function">Family Function</option><option value="other">Other</option>
              </Form.Select>
            </Form.Group>}
            <Row>
              {(visit ? [['startDate', 'Visit date', 'date'], ['startTime', 'Start time (IST)', 'time'], ['endTime', 'End time (IST)', 'time']] :
                [['startDate', 'Departure date', 'date'], ['startTime', 'Entry time (IST)', 'time'], ['endDate', 'Return date', 'date'], ['endTime', 'Return time (IST)', 'time']]).map(([name, label, type]) => (
                <Col xs={12} sm={6} key={name}><Form.Group controlId={`staff-leave-${name}`} className="mb-3"><Form.Label>{label}</Form.Label><Form.Control type={type} name={name} value={form[name]} onChange={change} min={name === 'endDate' ? form.startDate : undefined} required /></Form.Group></Col>
              ))}
            </Row>
            <Form.Group controlId="staff-leave-reason"><Form.Label>{visit ? 'Purpose' : 'Reason'}</Form.Label><Form.Control as="textarea" rows={3} name="reason" value={form.reason} onChange={change} maxLength={500} required /></Form.Group>
          </fieldset>
        </Modal.Body>
        <Modal.Footer style={{ flexShrink: 0 }}>
          <Button variant="outline-secondary" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button type="submit" disabled={!student || saving}>{saving ? 'Submitting...' : 'Submit Request'}</Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
}
