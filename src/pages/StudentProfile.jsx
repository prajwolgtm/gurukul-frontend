import { ArrowLeft, BookOpen, CalendarCheck, Camera, Download, GraduationCap, Wallet } from 'lucide-react';
import './people.css';
import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useLocation, Link } from 'react-router-dom';
import {
  Alert,
  Badge,
  Button,
  Card,
  Col,
  Form,
  ListGroup,
  Modal,
  ProgressBar,
  Row,
  Spinner,
  Table
} from 'react-bootstrap';
import studentProfileAPI, { downloadProfilePdf } from '../api/studentProfile';
import GateHistory from '../components/GateHistory';
import studentsAPI from '../api/students';
import { useAuth } from '../store/auth';
import { getLeaveRequests, getVisitRequests } from '../api/requests';

const CATEGORY_LABELS = {
  general: 'General',
  academic: 'Academic',
  attendance: 'Attendance',
  behaviour: 'Behaviour',
  health: 'Health / Wellness',
  hostel: 'Hostel / Lifestyle'
};

const VISIBILITY_LABELS = {
  staff: 'Staff',
  management: 'Management',
  all: 'All'
};

const INITIAL_NOTE_FORM = {
  title: '',
  category: 'general',
  visibility: 'staff',
  content: ''
};

const formatDate = (value) => (value ? new Date(value).toLocaleDateString(undefined, {
  year: 'numeric',
  month: 'short',
  day: 'numeric'
}) : '—');

const formatDateTime = (value) => (value ? new Date(value).toLocaleString() : '—');

const StudentProfile = () => {
  const { studentId } = useParams();
  const navigate = useNavigate();
  const { hash } = useLocation();
  const { user } = useAuth();
  const canManageProfile = ['Admin', 'Principal', 'Coordinator'].includes(user?.role);
  const [wellnessSaving, setWellnessSaving] = useState(false);
  const [confirmWell, setConfirmWell] = useState(false);
  const [wellnessError, setWellnessError] = useState('');
  const [photoSaving, setPhotoSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [profileActionError, setProfileActionError] = useState('');
  const savePhoto = async file => {
    if (!file) return;
    setPhotoSaving(true); setProfileActionError('');
    try {
      const bitmap = await createImageBitmap(file);
      const canvas = document.createElement('canvas');
      const scale = Math.min(1, 480 / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      bitmap.close();
      const photo = canvas.toDataURL('image/jpeg', 0.8);
      await studentProfileAPI.savePhoto(studentId, photo);
      setProfile(previous => ({ ...previous, student: { ...previous.student, profilePhoto: photo } }));
    } catch { setProfileActionError('Unable to save image. Choose a JPEG or PNG photo.'); }
    finally { setPhotoSaving(false); }
  };

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [noteForm, setNoteForm] = useState(INITIAL_NOTE_FORM);
  const [noteSaving, setNoteSaving] = useState(false);
  const [noteMessage, setNoteMessage] = useState('');
  const [walletForm, setWalletForm] = useState({
    type: 'credit',
    amount: '',
    source: '',
    remark: '',
    reference: ''
  });
  const [walletSaving, setWalletSaving] = useState(false);
  const [walletMessage, setWalletMessage] = useState('');
  const [editingTx, setEditingTx] = useState(null);
  const [walletEditForm, setWalletEditForm] = useState({
    source: '',
    remark: '',
    reference: ''
  });
  const [leaveRequests, setLeaveRequests] = useState([]);
  const [visitRequests, setVisitRequests] = useState([]);
  const [requestsLoading, setRequestsLoading] = useState(false);
  const [healthRecords, setHealthRecords] = useState([]);
  const [healthLoading, setHealthLoading] = useState(false);
  const [showHealthModal, setShowHealthModal] = useState(false);
  const [healthForm, setHealthForm] = useState({
    date: new Date().toISOString().split('T')[0],
    heightCm: '',
    weightKg: '',
    condition: '',
    remarks: '',
    checkupType: 'routine',
    hospitalName: '',
    reason: '',
    diagnosis: '',
    treatment: '',
    followUpDate: ''
  });

  const canAddNotes = profile?.permissions?.canAddNotes;

  const loadProfile = async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await studentProfileAPI.getProfile(studentId);
      if (data?.success) {
        setProfile(data.data);
      } else {
        setError(data?.message || 'Failed to load student profile');
      }
    } catch (err) {
      setError(err?.response?.data?.message || err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProfile();
  }, [studentId]);

  const markStudentWell = async () => {
    setWellnessSaving(true);
    setWellnessError('');
    try {
      const { data } = await studentProfileAPI.markWell(studentId, profile.wellness.lastSickMarkedAt);
      setProfile(previous => ({ ...previous, wellness: data.data }));
      setConfirmWell(false);
    } catch (error) {
      setWellnessError(error.response?.data?.message || 'Unable to mark the student well.');
    } finally {
      setWellnessSaving(false);
    }
  };

  useEffect(() => {
    if (profile && !loading && hash === '#student-notes') {
      document.getElementById('student-notes')?.scrollIntoView({ block: 'start' });
    }
  }, [hash, profile, loading]);

  const loadRequests = async () => {
    if (!profile?.student) return;
    
    setRequestsLoading(true);
    try {
      const studentAdmissionNo = profile.student.admissionNo;
      const studentId = profile.student.id || profile.student._id;

      // Fetch all leave requests and filter by student
      const leaveRes = await getLeaveRequests();
      if (leaveRes.success) {
        const allLeaveRequests = leaveRes.data || leaveRes.leaveRequests || [];
        // Filter requests for this student
        const studentLeaveRequests = allLeaveRequests.filter(req => {
          const reqStudentId = req.student?.studentId || req.student?.admissionNo;
          const reqStudentObjId = req.student?.id || req.student?._id;
          return reqStudentId === studentAdmissionNo || reqStudentObjId === studentId;
        });
        setLeaveRequests(studentLeaveRequests);
      }

      // Fetch all visit requests and filter by student
      const visitRes = await getVisitRequests();
      if (visitRes.success) {
        const allVisitRequests = visitRes.data || visitRes.visitRequests || [];
        // Filter requests for this student
        const studentVisitRequests = allVisitRequests.filter(req => {
          const reqStudentId = req.student?.studentId || req.student?.admissionNo;
          const reqStudentObjId = req.student?.id || req.student?._id;
          return reqStudentId === studentAdmissionNo || reqStudentObjId === studentId;
        });
        setVisitRequests(studentVisitRequests);
      }
    } catch (err) {
      console.error('Error loading requests:', err);
    } finally {
      setRequestsLoading(false);
    }
  };

  const loadHealthRecords = async () => {
    if (!studentId) return;
    setHealthLoading(true);
    try {
      const response = await studentsAPI.getHealthRecords(studentId);
      if (response.success) {
        setHealthRecords(response.data.records || []);
      }
    } catch (err) {
      console.error('Error loading health records:', err);
    } finally {
      setHealthLoading(false);
    }
  };

  useEffect(() => {
    if (studentId) {
      loadHealthRecords();
    }
  }, [studentId]);

  const handleHealthSubmit = async (e) => {
    e.preventDefault();
    if (!studentId) return;
    
    setHealthLoading(true);
    try {
      const response = await studentsAPI.addHealthRecord(studentId, healthForm);
      if (response.success) {
        setShowHealthModal(false);
        setHealthForm({
          date: new Date().toISOString().split('T')[0],
          heightCm: '',
          weightKg: '',
          condition: '',
          remarks: '',
          checkupType: 'routine',
          hospitalName: '',
          reason: '',
          diagnosis: '',
          treatment: '',
          followUpDate: ''
        });
        await loadHealthRecords();
        await loadProfile(); // Reload to update latestHealth
      }
    } catch (err) {
      console.error('Error adding health record:', err);
      alert(err?.response?.data?.message || 'Failed to add health record');
    } finally {
      setHealthLoading(false);
    }
  };

  // Load requests when profile is loaded
  useEffect(() => {
    if (profile?.student) {
      loadRequests();
    }
  }, [profile?.student?.admissionNo, profile?.student?.id]);

  const handleNoteChange = (e) => {
    const { name, value } = e.target;
    setNoteForm(prev => ({ ...prev, [name]: value }));
  };

  const handleNoteSubmit = async (e) => {
    e.preventDefault();
    if (!noteForm.content.trim()) {
      setNoteMessage('Please enter note details before saving.');
      return;
    }

    setNoteSaving(true);
    setNoteMessage('');
    try {
      await studentProfileAPI.addNote(studentId, noteForm);
      setNoteForm(INITIAL_NOTE_FORM);
      await loadProfile();
    } catch (err) {
      setNoteMessage(err?.response?.data?.message || 'Failed to add note');
    } finally {
      setNoteSaving(false);
    }
  };

  const attendanceRecent = useMemo(
    () => profile?.attendance?.recent?.slice(0, 7) || [],
    [profile]
  );

  const examsRecent = useMemo(
    () => profile?.exams?.recent?.slice(0, 8) || [],
    [profile]
  );

  const canEditWallet = user?.role === 'Admin' || user?.role === 'Coordinator' || user?.role === 'Principal';

  const hasValue = (value) => value !== undefined && value !== null && String(value).trim() !== '' && String(value).trim() !== '—';
  const displayValue = (value) => hasValue(value) ? value : '—';

  const InfoItem = ({ label, value, children }) => (
    <div className="profile-info-item">
      <span>{label}</span>
      <strong>{children || displayValue(value)}</strong>
    </div>
  );

  const StatCard = ({ label, value, detail, icon: Icon, tone = 'blue' }) => (
    <div className={`profile-stat-card profile-stat-${tone}`}>
      <span><Icon size={16} aria-hidden="true" />{label}</span>
      <strong>{value}</strong>
      {detail && <small>{detail}</small>}
    </div>
  );

  const handleWalletChange = (e) => {
    const { name, value } = e.target;
    setWalletForm(prev => ({ ...prev, [name]: value }));
  };

  const handleWalletSubmit = async (e) => {
    e.preventDefault();
    setWalletMessage('');

    const amountNumber = Number(walletForm.amount);
    if (!walletForm.amount || isNaN(amountNumber) || amountNumber <= 0) {
      setWalletMessage('Please enter a valid positive amount.');
      return;
    }

    setWalletSaving(true);
    try {
      await studentProfileAPI.addWalletTransaction(studentId, {
        type: walletForm.type,
        amount: amountNumber,
        source: walletForm.source,
        creditRemark: walletForm.type === 'credit' ? walletForm.remark : undefined,
        debitRemark: walletForm.type === 'debit' ? walletForm.remark : undefined,
        reference: walletForm.reference
      });
      setWalletForm({
        type: 'credit',
        amount: '',
        source: '',
        remark: '',
        reference: ''
      });
      await loadProfile();
    } catch (err) {
      setWalletMessage(err?.response?.data?.message || 'Failed to add transaction');
    } finally {
      setWalletSaving(false);
    }
  };

  const handleOpenEditTx = (tx) => {
    setEditingTx(tx);
    setWalletEditForm({
      source: tx.source || '',
      remark: tx.creditRemark || tx.debitRemark || '',
      reference: tx.reference || ''
    });
  };

  const handleWalletEditChange = (e) => {
    const { name, value } = e.target;
    setWalletEditForm(prev => ({ ...prev, [name]: value }));
  };

  const handleWalletEditSubmit = async (e) => {
    e.preventDefault();
    if (!editingTx) return;

    setWalletMessage('');
    setWalletSaving(true);
    try {
      await studentProfileAPI.updateWalletTransaction(studentId, editingTx.id, {
        source: walletEditForm.source,
        remark: walletEditForm.remark,
        reference: walletEditForm.reference
      });
      setEditingTx(null);
      await loadProfile();
    } catch (err) {
      setWalletMessage(err?.response?.data?.message || 'Failed to update transaction');
    } finally {
      setWalletSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="d-flex justify-content-center align-items-center py-5">
        <Spinner animation="border" />
      </div>
    );
  }

  if (error) {
    return (
      <Alert variant="danger" className="mt-3">
        {error}
      </Alert>
    );
  }

  if (!profile) return null;

  return (
    <div className="people-page student-profile-page">
      {canManageProfile && profile.wellness?.isSick && (
        <Alert variant="warning" className="d-flex flex-wrap align-items-center justify-content-between gap-2">
          <span><strong>Marked sick.</strong> Confirm recovery to remove this student from the sick list.</span>
          <Button size="sm" variant="outline-primary" onClick={() => { setWellnessError(''); setConfirmWell(true); }}>Mark well</Button>
        </Alert>
      )}
      {canManageProfile && !profile.wellness?.isSick && profile.wellness?.markedWellAt && (
        <Alert variant="success" className="py-2">Marked well on {new Date(profile.wellness.markedWellAt).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })}</Alert>
      )}
      <div className="student-profile-topbar">
        <Button variant="link" onClick={() => navigate(-1)}>
          <ArrowLeft size={17} aria-hidden="true" /> Back
        </Button>
        <div>
          <span>Viewing as</span>
          <strong>{user?.fullName || 'User'} ({user?.role})</strong>
        </div>
      </div>

      <section className="student-profile-hero">
        <div className="student-avatar">
          {profile.student.profilePhoto ? <img src={profile.student.profilePhoto} alt="Student portrait" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 'inherit' }} /> :
          profile.student.fullName?.split(' ').map(part => part[0]).join('').slice(0, 2) || 'S'}
        </div>
        <div className="student-hero-main">
          <div className="student-hero-title-row">
            <div>
              <span className="student-profile-kicker">Student Profile</span>
              <h1>{profile.student.fullName}</h1>
            </div>
            <span className={`directory-state state-${String(profile.student.status || 'unknown').toLowerCase().replace(/\s+/g, '-')}`}>
              {profile.student.status === 'leftout' ? 'Left out' : profile.student.status || 'Unknown'}
            </span>
          </div>
          <div className="student-hero-meta">
            <span>Admission {profile.student.admissionNo || '—'}</span>
            <span>{profile.student.academic?.department?.name || 'No Veda assigned'}</span>
            <span>{profile.student.academic?.currentStandard || profile.student.academic?.admittedToStandard || 'No standard'}</span>
            <span>Joined {formatDate(profile.student.academic?.dateOfAdmission)}</span>
            <span>DOB {profile.student.dateOfBirth ? new Date(profile.student.dateOfBirth).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }) : 'Not recorded'}</span>
          </div>
          {canManageProfile && <div className="d-flex flex-wrap gap-2 mt-3">
            <Button as="label" variant="outline-secondary" className="profile-upload" disabled={photoSaving}>
              <Camera size={16} aria-hidden="true" />
              {photoSaving ? 'Saving…' : profile.student.profilePhoto ? 'Change photo' : 'Upload photo'}
              <input className="visually-hidden" type="file" aria-label="Upload student photo" accept="image/jpeg,image/png,image/webp" disabled={photoSaving} onChange={event => { savePhoto(event.target.files?.[0]); event.target.value = ''; }} />
            </Button>
            <Button disabled={exporting} onClick={async () => {
              setExporting(true); setProfileActionError('');
              try { await downloadProfilePdf(studentId); } catch { setProfileActionError('Unable to download profile PDF'); } finally { setExporting(false); }
            }}><Download size={16} aria-hidden="true" /> {exporting ? 'Preparing PDF…' : 'Download profile'}</Button>
          </div>}
          {profileActionError && <Alert variant="danger" className="mt-2">{profileActionError}</Alert>}
        </div>
      </section>

      {['Admin','Principal','Coordinator','Parent','Office Staff'].includes(user?.role) && <details className="profile-gate mb-3"><summary>Gate records and history</summary><GateHistory studentId={studentId} /></details>}
      <div className="profile-stat-grid">
        <StatCard
          icon={CalendarCheck}
          label="Attendance"
          value={`${profile.attendance.attendancePercentage || 0}%`}
          detail={`${profile.attendance.presentSessions || 0}/${profile.attendance.totalSessions || 0} sessions`}
          tone="green"
        />
        <StatCard
          icon={BookOpen}
          label="Class attendance"
          value={`${profile.classAttendance?.statistics?.attendancePercentage || 0}%`}
          detail={`${profile.classAttendance?.statistics?.present || 0}/${profile.classAttendance?.statistics?.totalClasses || 0} classes`}
          tone="blue"
        />
        <StatCard
          icon={Wallet}
          label="Wallet balance"
          value={`${profile.wallet?.currentBalance ?? 0}`}
          detail={profile.wallet?.currency || 'INR'}
          tone="amber"
        />
        <StatCard
          icon={GraduationCap}
          label="Exam average"
          value={`${Math.round(profile.exams?.averagePercentage || 0)}%`}
          detail={`${profile.exams?.totalExams || 0} exams`}
          tone="violet"
        />
      </div>

      <nav className="profile-sections" aria-label="Student profile sections">
        <a href="#student-details">Details</a>
        <a href="#student-wallet">Wallet</a>
        <a href="#student-health">Health</a>
        <a href="#student-attendance">Attendance</a>
        <a href="#student-exams">Exams</a>
        <a href="#student-requests">Requests</a>
        <a href="#student-notes">Notes</a>
      </nav>
      <Row className="g-3">
        <Col xl={8} lg={7} id="student-details">
          <Card className="profile-section-card profile-main-card">
            <Card.Body>
              <div className="profile-section-heading">
                <div>
                  <span>Complete Record</span>
                  <h5>Student Details</h5>
                </div>
                <Badge bg="light">{profile.student.gender || '—'} · Blood {profile.student.bloodGroup || '—'}</Badge>
              </div>

              <div className="profile-detail-grid">
                <div className="profile-info-panel">
                  <h6>Academic Placement</h6>
                  <div className="profile-info-grid">
                    <InfoItem label="Veda" value={profile.student.academic?.department?.name} />
                    <InfoItem label="Current Standard" value={profile.student.academic?.currentStandard} />
                    <InfoItem label="Admitted To" value={profile.student.academic?.admittedToStandard} />
                    <InfoItem label="Date of Admission" value={formatDate(profile.student.academic?.dateOfAdmission)} />
                    <InfoItem label="Shakha">
                      <div className="profile-chip-list">
                        {profile.student.academic?.subDepartments?.length
                          ? profile.student.academic.subDepartments.map(sd => (
                            <span className="profile-chip" key={sd._id || sd.name}>{sd.name}</span>
                          ))
                          : '—'}
                      </div>
                    </InfoItem>
                    <InfoItem label="Batches">
                      <div className="profile-chip-list">
                        {profile.student.academic?.batches?.length
                          ? profile.student.academic.batches.map(batch => (
                            <span className="profile-chip" key={batch._id || batch.name}>{batch.name}</span>
                          ))
                          : '—'}
                      </div>
                    </InfoItem>
                  </div>
                </div>

                <div className="profile-info-panel">
                  <h6>Family & Contact</h6>
                  <div className="profile-info-grid">
                    <InfoItem label="Father" value={profile.student.family?.fatherName} />
                    <InfoItem label="Mother" value={profile.student.family?.motherName} />
                    <InfoItem label="Occupation" value={profile.student.family?.occupation} />
                    <InfoItem label="Phone" value={profile.student.contact?.phone} />
                    <InfoItem label="Guardian Phone" value={profile.student.contact?.guardianPhone} />
                    <InfoItem label="Guardian Email" value={profile.student.contact?.guardianEmail} />
                  </div>
                </div>

                <div className="profile-info-panel">
                  <h6>Vedic & Personal</h6>
                  <div className="profile-info-grid">
                    <InfoItem label="Shaakha" value={profile.student.vedic?.shaakha} />
                    <InfoItem label="Gothra" value={profile.student.vedic?.gothra} />
                    <InfoItem label="Nationality" value={profile.student.demographics?.nationality} />
                    <InfoItem label="Religion" value={profile.student.demographics?.religion} />
                    <InfoItem label="Caste" value={profile.student.demographics?.caste} />
                    <InfoItem label="Mother Tongue" value={profile.student.demographics?.motherTongue} />
                  </div>
                </div>

                <div className="profile-info-panel">
                  <h6>Address & Previous School</h6>
                  <div className="profile-info-grid">
                    <InfoItem label="Present Address" value={profile.student.contact?.presentAddress || profile.student.contact?.address} />
                    <InfoItem label="Permanent Address" value={profile.student.contact?.permanentAddress} />
                    <InfoItem label="Last School" value={profile.student.academic?.lastSchoolAttended} />
                    <InfoItem label="Last Standard" value={profile.student.academic?.lastStandardStudied} />
                    <InfoItem label="TC Details" value={profile.student.academic?.tcDetails} />
                  </div>
                </div>
              </div>

              <div className="profile-section-divider" />

              <div className="profile-subsection" id="student-wallet">
                <div className="profile-section-heading compact">
                  <div>
                    <span>Finance</span>
                    <h5>Student Account / Wallet</h5>
                  </div>
                </div>
                {profile.wallet ? (
                  <>
                    <div className="profile-wallet-summary">
                      <div>
                        <span>Current Balance</span>
                        <strong>
                        {profile.wallet.currentBalance ?? 0} {profile.wallet.currency || 'INR'}
                        </strong>
                      </div>
                      <div>
                        <span>Total Credit</span>
                        <strong>{profile.wallet.totalCredit ?? 0}</strong>
                      </div>
                      <div>
                        <span>Total Debit</span>
                        <strong>{profile.wallet.totalDebit ?? 0}</strong>
                      </div>
                    </div>
                    {Array.isArray(profile.wallet.recentTransactions) && profile.wallet.recentTransactions.length > 0 && (
                      <div className="table-responsive small profile-table-wrap">
                        <Table size="sm" className="mb-2">
                          <thead>
                            <tr>
                              <th>Date</th>
                              <th>Type</th>
                              <th>Amt</th>
                              <th>Bal</th>
                              <th>Remark</th>
                              {canEditWallet && <th />}
                            </tr>
                          </thead>
                          <tbody>
                            {profile.wallet.recentTransactions.map(tx => (
                              <tr key={tx.id}>
                                <td>{formatDate(tx.date)}</td>
                                <td>
                                  <Badge bg={tx.type === 'credit' ? 'success' : 'danger'}>
                                    {tx.type}
                                  </Badge>
                                </td>
                                <td>{tx.amount}</td>
                                <td>{tx.balanceAfter}</td>
                                <td>{tx.creditRemark || tx.debitRemark || '-'}</td>
                                {canEditWallet && (
                                  <td>
                                    <Button
                                      variant="outline-secondary"
                                      size="sm"
                                      onClick={() => handleOpenEditTx(tx)}
                                    >
                                      Edit
                                    </Button>
                                  </td>
                                )}
                              </tr>
                            ))}
                          </tbody>
                        </Table>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="text-muted small">
                    No wallet data yet. Add a credit or debit transaction to initialize the balance.
                  </div>
                )}
              </div>

              <div className="profile-section-divider" />

              <div className="profile-subsection" id="student-health">
                <div className="profile-section-heading compact">
                  <div>
                    <span>Wellness</span>
                    <h5>Health Records</h5>
                  </div>
                  {canEditWallet && (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => setShowHealthModal(true)}
                    >
                      Add Record
                    </Button>
                  )}
                </div>
                {profile?.student?.latestHealth && (
                  <div className="profile-health-summary">
                    <h6 className="small mb-2">Latest Health Summary</h6>
                    <div className="row small">
                      <div className="col-6">
                        <strong>Height:</strong> {profile.student.latestHealth.heightCm ? `${profile.student.latestHealth.heightCm} cm` : 'N/A'}
                      </div>
                      <div className="col-6">
                        <strong>Weight:</strong> {profile.student.latestHealth.weightKg ? `${profile.student.latestHealth.weightKg} kg` : 'N/A'}
                      </div>
                      {profile.student.latestHealth.lastCheckupDate && (
                        <div className="col-12 mt-2">
                          <strong>Last Check-up:</strong> {formatDate(profile.student.latestHealth.lastCheckupDate)}
                        </div>
                      )}
                      {profile.student.latestHealth.condition && (
                        <div className="col-12 mt-2">
                          <strong>Condition:</strong> {profile.student.latestHealth.condition}
                        </div>
                      )}
                      {profile.student.latestHealth.notes && (
                        <div className="col-12 mt-2">
                          <strong>Notes:</strong> {profile.student.latestHealth.notes}
                        </div>
                      )}
                    </div>
                  </div>
                )}
                {healthLoading ? (
                  <Spinner size="sm" />
                ) : healthRecords.length > 0 ? (
                  <div className="table-responsive small">
                    <Table size="sm" className="mb-0">
                      <thead>
                        <tr>
                          <th>Date</th>
                          <th>Type</th>
                          <th>Height</th>
                          <th>Weight</th>
                          <th>Details</th>
                        </tr>
                      </thead>
                      <tbody>
                        {healthRecords.slice(0, 10).map(record => (
                          <tr key={record._id}>
                            <td>{formatDate(record.date)}</td>
                            <td>
                              <Badge bg={
                                record.checkupType === 'hospital' ? 'danger' :
                                record.checkupType === 'emergency' ? 'warning' :
                                'info'
                              }>
                                {record.checkupType}
                              </Badge>
                            </td>
                            <td>{record.heightCm ? `${record.heightCm} cm` : '-'}</td>
                            <td>{record.weightKg ? `${record.weightKg} kg` : '-'}</td>
                            <td>
                              {record.hospitalName && <div><small>{record.hospitalName}</small></div>}
                              {record.reason && <div><small>Reason: {record.reason}</small></div>}
                              {record.diagnosis && <div><small>Diagnosis: {record.diagnosis}</small></div>}
                              {record.condition && <div><small>Condition: {record.condition}</small></div>}
                              {record.remarks && <div><small>{record.remarks}</small></div>}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </Table>
                    {healthRecords.length > 10 && (
                      <div className="text-center mt-2">
                        <small className="text-muted">
                          Showing 10 of {healthRecords.length} records
                        </small>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-muted small">
                    No health records yet. Add a record to track medical checkups and hospital visits.
                  </div>
                )}
              </div>
            </Card.Body>
          </Card>
        </Col>

        <Col xl={4} lg={5} id="student-attendance">
          <Card className="profile-section-card profile-side-card mb-3">
            <Card.Body>
              <div className="profile-section-heading compact">
                <div>
                  <span>Regular Attendance</span>
                  <h5>Attendance Snapshot</h5>
                </div>
              </div>
              <ProgressBar
                now={profile.attendance.attendancePercentage}
                label={`${profile.attendance.attendancePercentage}%`}
                className="profile-progress mb-2"
              />
              <div className="text-muted small mb-3">
                {profile.attendance.presentSessions} / {profile.attendance.totalSessions} sessions present
              </div>
              <div className="profile-mini-metrics">
                <div>
                  <div className="fw-bold">{profile.attendance.presentSessions}</div>
                  <div className="text-muted small">Present</div>
                </div>
                <div>
                  <div className="fw-bold">{profile.attendance.absentSessions}</div>
                  <div className="text-muted small">Absent</div>
                </div>
                <div>
                  <div className="fw-bold">{profile.attendance.totalRecords}</div>
                  <div className="text-muted small">Days Tracked</div>
                </div>
              </div>
              <div className="mt-3 text-end">
                <Button as={Link} to={`/reports/student/${profile.student.id}/attendance`} variant="outline-primary" size="sm">
                  Full attendance report
                </Button>
              </div>
            </Card.Body>
          </Card>
          
          {profile.classAttendance && (
	            <Card className="profile-section-card profile-side-card mb-3">
	              <Card.Body>
	                <div className="profile-section-heading compact">
	                  <div>
	                    <span>Subject Classes</span>
	                    <h5>Class Attendance</h5>
	                  </div>
	                </div>
	                <ProgressBar
	                  now={profile.classAttendance.statistics.attendancePercentage}
	                  label={`${profile.classAttendance.statistics.attendancePercentage}%`}
	                  className="profile-progress mb-2"
	                />
                <div className="text-muted small mb-3">
                  {profile.classAttendance.statistics.present} / {profile.classAttendance.statistics.totalClasses} classes present
                </div>
	                <div className="profile-mini-metrics mb-3">
                  <div>
                    <div className="fw-bold">{profile.classAttendance.statistics.present}</div>
                    <div className="text-muted small">Present</div>
                  </div>
                  <div>
                    <div className="fw-bold">{profile.classAttendance.statistics.absent}</div>
                    <div className="text-muted small">Absent</div>
                  </div>
                  <div>
                    <div className="fw-bold">{profile.classAttendance.statistics.totalClasses}</div>
                    <div className="text-muted small">Total Classes</div>
                  </div>
                </div>
                {profile.classAttendance.records && profile.classAttendance.records.length > 0 && (
                  <div className="table-responsive small">
                    <Table size="sm" className="mb-0">
                      <thead>
                        <tr>
                          <th>Date</th>
                          <th>Class</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {profile.classAttendance.records.slice(0, 5).map((record) => (
                          <tr key={record._id}>
                            <td>{formatDate(record.date)}</td>
                            <td>
                              <div className="small">{record.className}</div>
                              <div className="text-muted" style={{ fontSize: '0.75rem' }}>{record.subject}</div>
                            </td>
                            <td>
                              <Badge bg={
                                record.sessionStatus === 'teacher-leave' ? 'warning' :
                                record.sessionStatus === 'holiday' ? 'info' :
                                record.status === 'present' ? 'success' :
                                record.status === 'late' ? 'warning' : 'danger'
                              }>
                                {record.sessionStatus === 'teacher-leave' ? 'Teacher Leave' :
                                 record.sessionStatus === 'holiday' ? 'Holiday' :
                                 record.status === 'present' ? 'Present' :
                                 record.status === 'late' ? 'Late' : 'Absent'}
                              </Badge>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </Table>
                    {profile.classAttendance.records.length > 5 && (
                      <div className="text-center mt-2">
                        <small className="text-muted">
                          Showing 5 of {profile.classAttendance.records.length} records
                        </small>
                      </div>
                    )}
                  </div>
                )}
              </Card.Body>
            </Card>
          )}
        </Col>
      </Row>

      <Row className="g-3 mt-1">
        <Col md={7}>
          <Card className="profile-section-card h-100">
            <Card.Header className="profile-card-header">
              <strong>Recent Attendance</strong>
              <span>Last {attendanceRecent.length} days</span>
            </Card.Header>
            <Card.Body className="p-0">
              {attendanceRecent.length === 0 ? (
                <div className="p-3 text-muted small">No attendance records found.</div>
              ) : (
                <div className="table-responsive">
                  <Table hover size="sm" className="mb-0">
                    <thead className="table-light">
                      <tr>
                        <th>Date</th>
                        <th>Sessions</th>
                        <th>Present</th>
                        <th>%</th>
                      </tr>
                    </thead>
                    <tbody>
                      {attendanceRecent.map(record => (
                        <tr key={record.id}>
                          <td>{formatDate(record.date)}</td>
                          <td>{record.totalSessions}</td>
                          <td>
                            <Badge bg="success">{record.presentCount}</Badge>
                          </td>
                          <td>{record.percentage}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </div>
              )}
            </Card.Body>
          </Card>
        </Col>

        <Col md={5} id="student-exams">
          <Card className="profile-section-card h-100">
            <Card.Header className="profile-card-header">
              <strong>Exam Performance</strong>
              <span>{examsRecent.length} recent records</span>
            </Card.Header>
            <Card.Body className="p-0">
              {examsRecent.length === 0 ? (
                <div className="p-3 text-muted small">No exam records yet.</div>
              ) : (
                <div className="table-responsive">
                  <Table hover size="sm" className="mb-0">
                    <thead className="table-light">
                      <tr>
                        <th>Exam</th>
                        <th>Date</th>
                        <th>%</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {examsRecent.map(mark => (
                        <tr key={mark.id}>
                          <td>
                            <div className="fw-semibold">{mark.examName}</div>
                            <small className="text-muted">{mark.examType}</small>
                          </td>
                          <td>{formatDate(mark.examDate)}</td>
                          <td>
                            <Badge bg={mark.isPassed ? 'success' : 'danger'}>
                              {mark.percentage ?? 0}%
                            </Badge>
                          </td>
                          <td>
                            <Badge bg={mark.status === 'published' ? 'primary' : 'secondary'}>
                              {mark.status}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </div>
              )}
            </Card.Body>
          </Card>
        </Col>
      </Row>

      <Row className="g-3 mt-1" id="student-requests">
        <Col md={6}>
          <Card className="profile-section-card">
            <Card.Header className="profile-card-header">
              <strong>Leave Requests History</strong>
              <span>{leaveRequests.length} records</span>
            </Card.Header>
            <Card.Body className="p-0">
              {requestsLoading ? (
                <div className="p-3 text-center">
                  <Spinner size="sm" />
                </div>
              ) : leaveRequests.length === 0 ? (
                <div className="p-3 text-muted small">No leave requests found.</div>
              ) : (
                <div className="table-responsive">
                  <Table hover size="sm" className="mb-0">
                    <thead className="table-light">
                      <tr>
                        <th>Request ID</th>
                        <th>Type</th>
                        <th>Start Date</th>
                        <th>End Date</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {leaveRequests.map(req => (
                        <tr key={req.id || req._id}>
                          <td>
                            <Badge bg="primary">{req.requestId}</Badge>
                          </td>
                          <td>{req.leaveType}</td>
                          <td>{formatDate(req.startDate)}</td>
                          <td>{formatDate(req.endDate)}</td>
                          <td>
                            <Badge bg={
                              req.status === 'approved' ? 'success' : 
                              req.status === 'rejected' ? 'danger' : 'warning'
                            }>
                              {req.status}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </div>
              )}
            </Card.Body>
          </Card>
        </Col>

        <Col md={6}>
          <Card className="profile-section-card">
            <Card.Header className="profile-card-header">
              <strong>Visit Requests History</strong>
              <span>{visitRequests.length} records</span>
            </Card.Header>
            <Card.Body className="p-0">
              {requestsLoading ? (
                <div className="p-3 text-center">
                  <Spinner size="sm" />
                </div>
              ) : visitRequests.length === 0 ? (
                <div className="p-3 text-muted small">No visit requests found.</div>
              ) : (
                <div className="table-responsive">
                  <Table hover size="sm" className="mb-0">
                    <thead className="table-light">
                      <tr>
                        <th>Request ID</th>
                        <th>Type</th>
                        <th>Preferred Date</th>
                        <th>Time</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visitRequests.map(req => (
                        <tr key={req.id || req._id}>
                          <td>
                            <Badge bg="success">{req.requestId}</Badge>
                          </td>
                          <td>{req.visitType}</td>
                          <td>{formatDate(req.preferredDate)}</td>
                          <td>
                            {req.preferredStartTime || 'N/A'}
                            {req.preferredEndTime && ` - ${req.preferredEndTime}`}
                          </td>
                          <td>
                            <Badge bg={
                              req.status === 'approved' ? 'success' : 
                              req.status === 'rejected' ? 'danger' : 'warning'
                            }>
                              {req.status}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </div>
              )}
            </Card.Body>
          </Card>
        </Col>
      </Row>

      {canEditWallet && editingTx && (
        <Modal className="people-modal" show onHide={() => setEditingTx(null)}>
          <Modal.Header closeButton>
            <Modal.Title>Edit Transaction Remark</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            <Form onSubmit={handleWalletEditSubmit}>
              <Form.Group className="mb-2">
                <Form.Label>Source</Form.Label>
                <Form.Control
                  name="source"
                  value={walletEditForm.source}
                  onChange={handleWalletEditChange}
                />
              </Form.Group>
              <Form.Group className="mb-2">
                <Form.Label>Remark</Form.Label>
                <Form.Control
                  as="textarea"
                  rows={2}
                  name="remark"
                  value={walletEditForm.remark}
                  onChange={handleWalletEditChange}
                />
              </Form.Group>
              <Form.Group className="mb-3">
                <Form.Label>Reference / Voucher</Form.Label>
                <Form.Control
                  name="reference"
                  value={walletEditForm.reference}
                  onChange={handleWalletEditChange}
                />
              </Form.Group>
              {walletMessage && (
                <Alert variant="warning" className="py-2">
                  {walletMessage}
                </Alert>
              )}
              <div className="d-flex justify-content-end gap-2">
                <Button variant="secondary" onClick={() => setEditingTx(null)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={walletSaving}>
                  {walletSaving ? 'Saving...' : 'Save'}
                </Button>
              </div>
            </Form>
          </Modal.Body>
        </Modal>
      )}

      <Row className="g-3 mt-1" id="student-notes">
        <Col md={8}>
          <Card className="profile-section-card">
            <Card.Header className="profile-card-header">
              <div className="d-flex justify-content-between align-items-center">
                <strong>Updates & Notes</strong>
                <small className="text-muted">
                  {profile.notes.total} total entries
                </small>
              </div>
            </Card.Header>
            <Card.Body>
              {profile.notes.items.length === 0 ? (
                <Alert variant="light" className="mb-0">
                  No notes added yet.
                </Alert>
              ) : (
                <ListGroup variant="flush">
                  {profile.notes.items.map(note => (
                    <ListGroup.Item key={note.id}>
                      <div className="d-flex justify-content-between flex-wrap gap-2">
                        <div>
                          <h6 className="mb-1">
                            {note.title}{' '}
                            <Badge bg="info" className="text-uppercase">
                              {CATEGORY_LABELS[note.category] || note.category}
                            </Badge>
                          </h6>
                          <p className="mb-1">{note.content}</p>
                          <div className="text-muted small">
                            {note.createdBy?.name || 'Staff'} · {note.createdBy?.role || 'Teacher'} · {formatDateTime(note.createdAt)}
                          </div>
                        </div>
                        <div className="text-end">
                          <Badge bg="secondary">
                            Visible to {VISIBILITY_LABELS[note.visibility] || note.visibility}
                          </Badge>
                        </div>
                      </div>
                    </ListGroup.Item>
                  ))}
                </ListGroup>
              )}
            </Card.Body>
          </Card>
        </Col>

        <Col md={4}>
          <Card className="profile-section-card mb-3">
            <Card.Header className="profile-card-header">
              <strong>Add Note / Update</strong>
            </Card.Header>
            <Card.Body>
              {!canAddNotes ? (
                <Alert variant="warning" className="mb-0">
                  You do not have permission to add notes for this student.
                </Alert>
              ) : (
                <Form onSubmit={handleNoteSubmit}>
                  <Form.Group className="mb-2">
                    <Form.Label>Title</Form.Label>
                    <Form.Control
                      name="title"
                      placeholder="Short headline (optional)"
                      value={noteForm.title}
                      onChange={handleNoteChange}
                    />
                  </Form.Group>
                  <Row>
                    <Col sm={6}>
                      <Form.Group className="mb-2">
                        <Form.Label>Category</Form.Label>
                        <Form.Select
                          name="category"
                          value={noteForm.category}
                          onChange={handleNoteChange}
                        >
                          {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
                            <option key={value} value={value}>{label}</option>
                          ))}
                        </Form.Select>
                      </Form.Group>
                    </Col>
                    <Col sm={6}>
                      <Form.Group className="mb-2">
                        <Form.Label>Visibility</Form.Label>
                        <Form.Select
                          name="visibility"
                          value={noteForm.visibility}
                          onChange={handleNoteChange}
                        >
                          {Object.entries(VISIBILITY_LABELS).map(([value, label]) => (
                            <option key={value} value={value}>{label}</option>
                          ))}
                        </Form.Select>
                      </Form.Group>
                    </Col>
                  </Row>
                  <Form.Group className="mb-3">
                    <Form.Label>Details</Form.Label>
                    <Form.Control
                      as="textarea"
                      rows={4}
                      name="content"
                      placeholder="Add context, action items, or follow ups..."
                      value={noteForm.content}
                      onChange={handleNoteChange}
                    />
                  </Form.Group>
                  {noteMessage && (
                    <Alert variant="warning" className="py-2">
                      {noteMessage}
                    </Alert>
                  )}
                  <div className="d-flex justify-content-end">
                    <Button type="submit" disabled={noteSaving}>
                      {noteSaving ? 'Saving...' : 'Add Note'}
                    </Button>
                  </div>
                </Form>
              )}
            </Card.Body>
          </Card>
          <Card className="profile-section-card">
            <Card.Header className="profile-card-header">
              <strong>Wallet Transaction (Credit / Debit)</strong>
            </Card.Header>
            <Card.Body>
              {!canAddNotes ? (
                <Alert variant="light" className="mb-0">
                  Only management/teachers can record wallet transactions.
                </Alert>
              ) : (
                <Form onSubmit={handleWalletSubmit}>
                  <Row className="mb-2">
                    <Col sm={4}>
                      <Form.Select
                        name="type"
                        value={walletForm.type}
                        onChange={handleWalletChange}
                      >
                        <option value="credit">Credit (Money received / kept)</option>
                        <option value="debit">Debit (Money used / given)</option>
                      </Form.Select>
                    </Col>
                    <Col sm={4}>
                      <Form.Control
                        name="amount"
                        type="number"
                        min="0"
                        step="0.01"
                        placeholder="Amount"
                        value={walletForm.amount}
                        onChange={handleWalletChange}
                      />
                    </Col>
                    <Col sm={4}>
                      <Form.Control
                        name="source"
                        placeholder="Source (e.g. Puja, Deposit)"
                        value={walletForm.source}
                        onChange={handleWalletChange}
                      />
                    </Col>
                  </Row>
                  <Form.Group className="mb-2">
                    <Form.Control
                      as="textarea"
                      rows={2}
                      name="remark"
                      placeholder="Remark (e.g. used for books / to be given on leaving)"
                      value={walletForm.remark}
                      onChange={handleWalletChange}
                    />
                  </Form.Group>
                  <Form.Group className="mb-2">
                    <Form.Control
                      name="reference"
                      placeholder="Reference / Voucher (optional)"
                      value={walletForm.reference}
                      onChange={handleWalletChange}
                    />
                  </Form.Group>
                  {walletMessage && (
                    <Alert variant="warning" className="py-2">
                      {walletMessage}
                    </Alert>
                  )}
                  <div className="d-flex justify-content-end">
                    <Button type="submit" size="sm" disabled={walletSaving}>
                      {walletSaving ? 'Saving...' : 'Save Transaction'}
                    </Button>
                  </div>
                </Form>
              )}
            </Card.Body>
          </Card>
        </Col>
      </Row>

      <Modal show={confirmWell} centered onHide={() => !wellnessSaving && setConfirmWell(false)}>
        <Modal.Header closeButton={!wellnessSaving}><Modal.Title>Mark student well</Modal.Title></Modal.Header>
        <Modal.Body>
          <p className="mb-0">Confirm that {profile.student?.fullName || 'this student'} is well. The dashboard sick list will update and their attendance history will be retained.</p>
          {wellnessError && <Alert className="mt-3 mb-0" variant="danger">{wellnessError}</Alert>}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="outline-secondary" disabled={wellnessSaving} onClick={() => setConfirmWell(false)}>Cancel</Button>
          <Button disabled={wellnessSaving} onClick={markStudentWell}>{wellnessSaving ? 'Saving…' : 'Confirm well'}</Button>
        </Modal.Footer>
      </Modal>

      {/* Health Record Modal */}
      <Modal className="people-modal" show={showHealthModal} onHide={() => setShowHealthModal(false)} size="lg">
        <Modal.Header closeButton>
          <Modal.Title>Add Health Record</Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleHealthSubmit}>
          <Modal.Body>
            <Row>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>Date *</Form.Label>
                  <Form.Control
                    type="date"
                    value={healthForm.date}
                    onChange={(e) => setHealthForm({ ...healthForm, date: e.target.value })}
                    required
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>Check-up Type *</Form.Label>
                  <Form.Select
                    value={healthForm.checkupType}
                    onChange={(e) => setHealthForm({ ...healthForm, checkupType: e.target.value })}
                    required
                  >
                    <option value="routine">Routine Check-up</option>
                    <option value="hospital">Hospital Visit</option>
                    <option value="emergency">Emergency</option>
                    <option value="other">Other</option>
                  </Form.Select>
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>Height (cm)</Form.Label>
                  <Form.Control
                    type="number"
                    min="0"
                    step="0.1"
                    value={healthForm.heightCm}
                    onChange={(e) => setHealthForm({ ...healthForm, heightCm: e.target.value })}
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>Weight (kg)</Form.Label>
                  <Form.Control
                    type="number"
                    min="0"
                    step="0.1"
                    value={healthForm.weightKg}
                    onChange={(e) => setHealthForm({ ...healthForm, weightKg: e.target.value })}
                  />
                </Form.Group>
              </Col>
              <Col md={12}>
                <Form.Group className="mb-3">
                  <Form.Label>Health Condition</Form.Label>
                  <Form.Control
                    type="text"
                    value={healthForm.condition}
                    onChange={(e) => setHealthForm({ ...healthForm, condition: e.target.value })}
                    placeholder="e.g. Asthma, allergy, chronic condition"
                  />
                </Form.Group>
              </Col>
              {healthForm.checkupType === 'hospital' && (
                <>
                  <Col md={12}>
                    <Form.Group className="mb-3">
                      <Form.Label>Hospital Name</Form.Label>
                      <Form.Control
                        type="text"
                        value={healthForm.hospitalName}
                        onChange={(e) => setHealthForm({ ...healthForm, hospitalName: e.target.value })}
                        placeholder="Name of hospital/clinic"
                      />
                    </Form.Group>
                  </Col>
                  <Col md={12}>
                    <Form.Group className="mb-3">
                      <Form.Label>Reason for Visit</Form.Label>
                      <Form.Control
                        type="text"
                        value={healthForm.reason}
                        onChange={(e) => setHealthForm({ ...healthForm, reason: e.target.value })}
                        placeholder="Why did the student visit the hospital?"
                      />
                    </Form.Group>
                  </Col>
                  <Col md={12}>
                    <Form.Group className="mb-3">
                      <Form.Label>Diagnosis</Form.Label>
                      <Form.Control
                        type="text"
                        value={healthForm.diagnosis}
                        onChange={(e) => setHealthForm({ ...healthForm, diagnosis: e.target.value })}
                        placeholder="Doctor's diagnosis"
                      />
                    </Form.Group>
                  </Col>
                  <Col md={12}>
                    <Form.Group className="mb-3">
                      <Form.Label>Treatment</Form.Label>
                      <Form.Control
                        as="textarea"
                        rows={2}
                        value={healthForm.treatment}
                        onChange={(e) => setHealthForm({ ...healthForm, treatment: e.target.value })}
                        placeholder="Treatment prescribed or given"
                      />
                    </Form.Group>
                  </Col>
                  <Col md={6}>
                    <Form.Group className="mb-3">
                      <Form.Label>Follow-up Date</Form.Label>
                      <Form.Control
                        type="date"
                        value={healthForm.followUpDate}
                        onChange={(e) => setHealthForm({ ...healthForm, followUpDate: e.target.value })}
                      />
                    </Form.Group>
                  </Col>
                </>
              )}
              <Col md={12}>
                <Form.Group className="mb-3">
                  <Form.Label>Remarks / Notes</Form.Label>
                  <Form.Control
                    as="textarea"
                    rows={3}
                    value={healthForm.remarks}
                    onChange={(e) => setHealthForm({ ...healthForm, remarks: e.target.value })}
                    placeholder="Any additional notes or remarks"
                  />
                </Form.Group>
              </Col>
            </Row>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setShowHealthModal(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" disabled={healthLoading}>
              {healthLoading ? 'Saving...' : 'Add Record'}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </div>
  );
};

export default StudentProfile;
