import { useLanguage as usePageLanguage } from '../i18n/language';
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
import StudentSubjectMarks from '../components/StudentSubjectMarks';
import { examMarksAPI } from '../api/exams';
import studentsAPI from '../api/students';
import { useAuth } from '../store/auth';
import { ROLES } from '../utils/roles';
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
  const { t: translateLabel } = usePageLanguage();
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
    if (profile && !loading && ['#student-notes', '#student-requests'].includes(hash)) {
      document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' });
    }
  }, [hash, profile, loading]);

  const loadRequests = async () => {
    if (!profile?.student) return;
    
    setRequestsLoading(true);
    try {
      const id = profile.student.id || profile.student._id;
      const loadAll = async getRequests => {
        const rows = [];
        let page = 1;
        let hasMore;
        do {
          const result = await getRequests({ studentId: id, limit: 100, page });
          if (!result.success) throw new Error('Unable to load student requests');
          rows.push(...(result.data || []));
          hasMore = result.pagination?.hasMore;
          page += 1;
        } while (hasMore);
        return rows;
      };
      const [leaves, visits] = await Promise.all([loadAll(getLeaveRequests), loadAll(getVisitRequests)]);
      setLeaveRequests(leaves);
      setVisitRequests(visits);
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

  const [examPdfError, setExamPdfError] = useState('');
  const [examPdfLoading, setExamPdfLoading] = useState(false);
  async function downloadExamReports() {
    setExamPdfError('');
    setExamPdfLoading(true);
    try {
      await examMarksAPI.downloadStudentMarksheet(studentId);
    } catch {
      setExamPdfError('No published report cards are available to download.');
    } finally {
      setExamPdfLoading(false);
    }
  }

  const examsRecent = useMemo(
    () => profile?.exams?.recent?.slice(0, 8) || [],
    [profile]
  );

  const canManageWallet = profile?.permissions?.canManageWallet === true;
  const canAddHealthRecord = [ROLES.ADMIN, ROLES.COORDINATOR, ROLES.PRINCIPAL].includes(user?.role);

  const hasValue = (value) => value !== undefined && value !== null && String(value).trim() !== '' && String(value).trim() !== '—';
  const displayValue = (value) => hasValue(value) ? value : '—';

  const InfoItem = ({ label, value, children }) => {
  const { t: translateLabel } = usePageLanguage();
  return (
    <div className="profile-info-item">
      <span>{translateLabel(label)}</span>
      <strong>{children || displayValue(value)}</strong>
    </div>
  );
};

  const StatCard = ({ label, value, detail, icon: Icon, tone = 'blue' }) => {
  const { t: translateLabel } = usePageLanguage();
  return (
    <div className={`profile-stat-card profile-stat-${tone}`}>
      <span><Icon size={16} aria-hidden="true" />{translateLabel(label)}</span>
      <strong>{value}</strong>
      {detail && <small>{detail}</small>}
    </div>
  );
};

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
        {translateLabel(error)}
      </Alert>
    );
  }

  if (!profile) return null;

  return (
    <div className="people-page student-profile-page">
      {canManageProfile && profile.wellness?.isSick && (
        <Alert variant="warning" className="d-flex flex-wrap align-items-center justify-content-between gap-2">
          <span><strong>{translateLabel("Marked sick.")}</strong>{" " + translateLabel("Confirm recovery to remove this student from the sick list.")}</span>
          <Button size="sm" variant="outline-primary" onClick={() => { setWellnessError(''); setConfirmWell(true); }}>{translateLabel("Mark well")}</Button>
        </Alert>
      )}
      {canManageProfile && !profile.wellness?.isSick && profile.wellness?.markedWellAt && (
        <Alert variant="success" className="py-2">{translateLabel("Marked well on") + " "}{new Date(profile.wellness.markedWellAt).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })}</Alert>
      )}
      <div className="student-profile-topbar">
        <Button variant="link" onClick={() => navigate(-1)}>
          <ArrowLeft size={17} aria-hidden="true" />{" " + translateLabel("Back")}
        </Button>
        <div>
          <span>{translateLabel("Viewing as")}</span>
          <strong>{user?.fullName || translateLabel("User")} ({user?.role})</strong>
        </div>
      </div>

      <section className="student-profile-hero">
        <div className="student-avatar">
          {profile.student.profilePhoto ? <img src={profile.student.profilePhoto} alt={translateLabel("Student portrait")} style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 'inherit' }} /> :
          profile.student.fullName?.split(' ').map(part => part[0]).join('').slice(0, 2) || 'S'}
        </div>
        <div className="student-hero-main">
          <div className="student-hero-title-row">
            <div>
              <span className="student-profile-kicker">{translateLabel("Student Profile")}</span>
              <h1>{profile.student.fullName}</h1>
            </div>
            <span className={`directory-state state-${String(profile.student.status || 'unknown').toLowerCase().replace(/\s+/g, '-')}`}>
              {profile.student.status === 'leftout' ? translateLabel("Left out") : profile.student.status || translateLabel("Unknown")}
            </span>
          </div>
          <div className="student-hero-meta">
            <span>{translateLabel("Admission") + " "}{profile.student.admissionNo || '—'}</span>
            <span>{profile.student.academic?.department?.name || translateLabel("No Veda assigned")}</span>
            <span>{profile.student.academic?.currentStandard || profile.student.academic?.admittedToStandard || translateLabel("No standard")}</span>
            <span>{translateLabel("Joined") + " "}{formatDate(profile.student.academic?.dateOfAdmission)}</span>
            <span>{translateLabel("DOB") + " "}{profile.student.dateOfBirth ? new Date(profile.student.dateOfBirth).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }) : translateLabel("Not recorded")}</span>
            <span>{profile.assignedTeachers?.length
              ? translateLabel(profile.assignedTeachers.length === 1 ? "Assigned teacher · {names}" : "Assigned teachers · {names}", { names: profile.assignedTeachers.join(', ') })
              : translateLabel("No teacher assigned")}</span>
          </div>
          {canManageProfile && <div className="d-flex flex-wrap gap-2 mt-3">
            <Button as="label" variant="outline-secondary" className="profile-upload" disabled={photoSaving}>
              <Camera size={16} aria-hidden="true" />
              {photoSaving ? translateLabel("Saving…") : profile.student.profilePhoto ? translateLabel("Change photo") : translateLabel("Upload photo")}
              <input className="visually-hidden" type="file" aria-label={translateLabel("Upload student photo")} accept="image/jpeg,image/png,image/webp" disabled={photoSaving} onChange={event => { savePhoto(event.target.files?.[0]); event.target.value = ''; }} />
            </Button>
            <Button disabled={exporting} onClick={async () => {
              setExporting(true); setProfileActionError('');
              try { await downloadProfilePdf(studentId); } catch { setProfileActionError('Unable to download profile PDF'); } finally { setExporting(false); }
            }}><Download size={16} aria-hidden="true" /> {exporting ? translateLabel("Preparing PDF…") : translateLabel("Download profile")}</Button>
          </div>}
          {profileActionError && <Alert variant="danger" className="mt-2">{profileActionError}</Alert>}
        </div>
      </section>

      {['Admin','Principal','Coordinator','Parent','Office Staff'].includes(user?.role) && <details className="profile-gate mb-3"><summary>{translateLabel("Gate records and history")}</summary><GateHistory studentId={studentId} /></details>}
      <div className="profile-stat-grid">
        <StatCard
          icon={CalendarCheck}
          label={translateLabel("Attendance")}
          value={`${profile.attendance.attendancePercentage || 0}%`}
          detail={translateLabel("{0}/{1} sessions", { 0: profile.attendance.presentSessions || 0, 1: profile.attendance.totalSessions || 0 })}
          tone="green"
        />
        <StatCard
          icon={BookOpen}
          label={translateLabel("Class attendance")}
          value={`${profile.classAttendance?.statistics?.attendancePercentage || 0}%`}
          detail={translateLabel("{0}/{1} classes", { 0: profile.classAttendance?.statistics?.present || 0, 1: profile.classAttendance?.statistics?.totalClasses || 0 })}
          tone="blue"
        />
        {canManageWallet && (
          <StatCard
            icon={Wallet}
            label={translateLabel("Wallet balance")}
            value={`${profile.wallet?.currentBalance ?? 0}`}
            detail={profile.wallet?.currency || 'INR'}
            tone="amber"
          />
        )}
        <StatCard
          icon={GraduationCap}
          label={translateLabel("Exam average")}
          value={`${Math.round(profile.exams?.averagePercentage || 0)}%`}
          detail={translateLabel("{0} exams", { 0: profile.exams?.totalExams || 0 })}
          tone="violet"
        />
      </div>

      <nav className="profile-sections" aria-label={translateLabel("Student profile sections")}>
        <a href="#student-details">{translateLabel("Details")}</a>
        {canManageWallet && <a href="#student-wallet">{translateLabel("Wallet")}</a>}
        <a href="#student-health">{translateLabel("Health")}</a>
        <a href="#student-attendance">{translateLabel("Attendance")}</a>
        <a href="#student-exams">{translateLabel("Exams")}</a>
        <a href="#student-requests">{translateLabel("Requests")}</a>
        <a href="#student-notes">{translateLabel("Notes")}</a>
      </nav>
      <Row className="g-3">
        <Col xl={8} lg={7} id="student-details">
          <Card className="profile-section-card profile-main-card">
            <Card.Body>
              <div className="profile-section-heading">
                <div>
                  <span>{translateLabel("Complete Record")}</span>
                  <h5>{translateLabel("Student Details")}</h5>
                </div>
                <Badge bg="light">{profile.student.gender || '—'}{" " + translateLabel("· Blood") + " "}{profile.student.bloodGroup || '—'}</Badge>
              </div>

              <div className="profile-detail-grid">
                <div className="profile-info-panel">
                  <h6>{translateLabel("Academic Placement")}</h6>
                  <div className="profile-info-grid">
                    <InfoItem label={translateLabel("Veda")} value={profile.student.academic?.department?.name} />
                    <InfoItem label={translateLabel("Current Standard")} value={profile.student.academic?.currentStandard} />
                    <InfoItem label={translateLabel("Admitted To")} value={profile.student.academic?.admittedToStandard} />
                    <InfoItem label={translateLabel("Date of Admission")} value={formatDate(profile.student.academic?.dateOfAdmission)} />
                    <InfoItem label={translateLabel("Shakha")}>
                      <div className="profile-chip-list">
                        {profile.student.academic?.subDepartments?.length
                          ? profile.student.academic.subDepartments.map(sd => (
                            <span className="profile-chip" key={sd._id || sd.name}>{sd.name}</span>
                          ))
                          : '—'}
                      </div>
                    </InfoItem>
                    <InfoItem label={translateLabel("Batches")}>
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
                  <h6>{translateLabel("Family & Contact")}</h6>
                  <div className="profile-info-grid">
                    <InfoItem label={translateLabel("Father")} value={profile.student.family?.fatherName} />
                    <InfoItem label={translateLabel("Mother")} value={profile.student.family?.motherName} />
                    <InfoItem label={translateLabel("Occupation")} value={profile.student.family?.occupation} />
                    <InfoItem label={translateLabel("Phone")} value={profile.student.contact?.phone} />
                    <InfoItem label={translateLabel("Guardian Phone")} value={profile.student.contact?.guardianPhone} />
                    <InfoItem label={translateLabel("Guardian Email")} value={profile.student.contact?.guardianEmail} />
                  </div>
                </div>

                <div className="profile-info-panel">
                  <h6>{translateLabel("Vedic & Personal")}</h6>
                  <div className="profile-info-grid">
                    <InfoItem label={translateLabel("Shaakha")} value={profile.student.vedic?.shaakha} />
                    <InfoItem label={translateLabel("Gothra")} value={profile.student.vedic?.gothra} />
                    <InfoItem label={translateLabel("Nationality")} value={profile.student.demographics?.nationality} />
                    <InfoItem label={translateLabel("Religion")} value={profile.student.demographics?.religion} />
                    <InfoItem label={translateLabel("Caste")} value={profile.student.demographics?.caste} />
                    <InfoItem label={translateLabel("Mother Tongue")} value={profile.student.demographics?.motherTongue} />
                  </div>
                </div>

                <div className="profile-info-panel">
                  <h6>{translateLabel("Address & Previous School")}</h6>
                  <div className="profile-info-grid">
                    <InfoItem label={translateLabel("Present Address")} value={profile.student.contact?.presentAddress || profile.student.contact?.address} />
                    <InfoItem label={translateLabel("Permanent Address")} value={profile.student.contact?.permanentAddress} />
                    <InfoItem label={translateLabel("Last School")} value={profile.student.academic?.lastSchoolAttended} />
                    <InfoItem label={translateLabel("Last Standard")} value={profile.student.academic?.lastStandardStudied} />
                    <InfoItem label={translateLabel("TC Details")} value={profile.student.academic?.tcDetails} />
                  </div>
                </div>
              </div>

              {canManageWallet && <>
                <div className="profile-section-divider" />

                <div className="profile-subsection" id="student-wallet">
                  <div className="profile-section-heading compact">
                    <div>
                      <span>{translateLabel("Finance")}</span>
                      <h5>{translateLabel("Student Account / Wallet")}</h5>
                    </div>
                  </div>
                  {profile.wallet ? (
                    <>
                      <div className="profile-wallet-summary">
                        <div>
                          <span>{translateLabel("Current Balance")}</span>
                          <strong>
                            {profile.wallet.currentBalance ?? 0} {profile.wallet.currency || 'INR'}
                          </strong>
                        </div>
                        <div>
                          <span>{translateLabel("Total Credit")}</span>
                          <strong>{profile.wallet.totalCredit ?? 0}</strong>
                        </div>
                        <div>
                          <span>{translateLabel("Total Debit")}</span>
                          <strong>{profile.wallet.totalDebit ?? 0}</strong>
                        </div>
                      </div>
                      {Array.isArray(profile.wallet.recentTransactions) && profile.wallet.recentTransactions.length > 0 && (
                        <div className="table-responsive small profile-table-wrap">
                          <Table size="sm" className="mb-2">
                            <thead>
                              <tr>
                                <th>{translateLabel("Date")}</th>
                                <th>{translateLabel("Type")}</th>
                                <th>{translateLabel("Amt")}</th>
                                <th>{translateLabel("Bal")}</th>
                                <th>{translateLabel("Remark")}</th>
                                <th />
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
                                  <td>
                                    <Button
                                      variant="outline-secondary"
                                      size="sm"
                                      onClick={() => handleOpenEditTx(tx)}
                                    >
                                      {translateLabel("Edit")}
                                    </Button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </Table>
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="text-muted small">
                      {translateLabel("No wallet data yet. Add a credit or debit transaction to initialize the balance.")}
                    </div>
                  )}
                </div>
              </>}

              <div className="profile-section-divider" />

              <div className="profile-subsection" id="student-health">
                <div className="profile-section-heading compact">
                  <div>
                    <span>{translateLabel("Wellness")}</span>
                    <h5>{translateLabel("Health Records")}</h5>
                  </div>
                  {canAddHealthRecord && (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => setShowHealthModal(true)}
                    >
                      {translateLabel("Add Record")}
                    </Button>
                  )}
                </div>
                {profile?.student?.latestHealth && (
                  <div className="profile-health-summary">
                    <h6 className="small mb-2">{translateLabel("Latest Health Summary")}</h6>
                    <div className="row small">
                      <div className="col-6">
                        <strong>{translateLabel("Height:")}</strong> {profile.student.latestHealth.heightCm ? translateLabel("{0} cm", { 0: profile.student.latestHealth.heightCm }) : translateLabel("N/A")}
                      </div>
                      <div className="col-6">
                        <strong>{translateLabel("Weight:")}</strong> {profile.student.latestHealth.weightKg ? translateLabel("{0} kg", { 0: profile.student.latestHealth.weightKg }) : translateLabel("N/A")}
                      </div>
                      {profile.student.latestHealth.lastCheckupDate && (
                        <div className="col-12 mt-2">
                          <strong>{translateLabel("Last Check-up:")}</strong> {formatDate(profile.student.latestHealth.lastCheckupDate)}
                        </div>
                      )}
                      {profile.student.latestHealth.condition && (
                        <div className="col-12 mt-2">
                          <strong>{translateLabel("Condition:")}</strong> {profile.student.latestHealth.condition}
                        </div>
                      )}
                      {profile.student.latestHealth.notes && (
                        <div className="col-12 mt-2">
                          <strong>{translateLabel("Notes:")}</strong> {profile.student.latestHealth.notes}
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
                          <th>{translateLabel("Date")}</th>
                          <th>{translateLabel("Type")}</th>
                          <th>{translateLabel("Height")}</th>
                          <th>{translateLabel("Weight")}</th>
                          <th>{translateLabel("Details")}</th>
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
                            <td>{record.heightCm ? translateLabel("{0} cm", { 0: record.heightCm }) : '-'}</td>
                            <td>{record.weightKg ? translateLabel("{0} kg", { 0: record.weightKg }) : '-'}</td>
                            <td>
                              {record.hospitalName && <div><small>{record.hospitalName}</small></div>}
                              {record.reason && <div><small>{translateLabel("Reason:") + " "}{record.reason}</small></div>}
                              {record.diagnosis && <div><small>{translateLabel("Diagnosis:") + " "}{record.diagnosis}</small></div>}
                              {record.condition && <div><small>{translateLabel("Condition:") + " "}{record.condition}</small></div>}
                              {record.remarks && <div><small>{record.remarks}</small></div>}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </Table>
                    {healthRecords.length > 10 && (
                      <div className="text-center mt-2">
                        <small className="text-muted">
                          {translateLabel("Showing 10 of") + " "}{healthRecords.length}{" " + translateLabel("records")}
                        </small>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-muted small">
                    {translateLabel("No health records yet. Add a record to track medical checkups and hospital visits.")}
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
                  <span>{translateLabel("Regular Attendance")}</span>
                  <h5>{translateLabel("Attendance Snapshot")}</h5>
                </div>
              </div>
              <ProgressBar
                now={profile.attendance.attendancePercentage}
                label={`${profile.attendance.attendancePercentage}%`}
                className="profile-progress mb-2"
              />
              <div className="text-muted small mb-3">
                {profile.attendance.presentSessions} / {profile.attendance.totalSessions}{" " + translateLabel("sessions present")}
              </div>
              <div className="profile-mini-metrics">
                <div>
                  <div className="fw-bold">{profile.attendance.presentSessions}</div>
                  <div className="text-muted small">{translateLabel("Present")}</div>
                </div>
                <div>
                  <div className="fw-bold">{profile.attendance.absentSessions}</div>
                  <div className="text-muted small">{translateLabel("Absent")}</div>
                </div>
                <div>
                  <div className="fw-bold">{profile.attendance.totalRecords}</div>
                  <div className="text-muted small">{translateLabel("Days Tracked")}</div>
                </div>
              </div>
              <div className="mt-3 text-end">
                <Button as={Link} to={`/reports/student/${profile.student.id}/attendance`} variant="outline-primary" size="sm">
                  {translateLabel("Full attendance report")}
                </Button>
              </div>
            </Card.Body>
          </Card>
          
          {profile.classAttendance && (
	            <Card className="profile-section-card profile-side-card mb-3">
	              <Card.Body>
	                <div className="profile-section-heading compact">
	                  <div>
	                    <span>{translateLabel("Subject Classes")}</span>
	                    <h5>{translateLabel("Class Attendance")}</h5>
	                  </div>
	                </div>
	                <ProgressBar
	                  now={profile.classAttendance.statistics.attendancePercentage}
	                  label={`${profile.classAttendance.statistics.attendancePercentage}%`}
	                  className="profile-progress mb-2"
	                />
                <div className="text-muted small mb-3">
                  {profile.classAttendance.statistics.present} / {profile.classAttendance.statistics.totalClasses}{" " + translateLabel("classes present")}
                </div>
	                <div className="profile-mini-metrics mb-3">
                  <div>
                    <div className="fw-bold">{profile.classAttendance.statistics.present}</div>
                    <div className="text-muted small">{translateLabel("Present")}</div>
                  </div>
                  <div>
                    <div className="fw-bold">{profile.classAttendance.statistics.absent}</div>
                    <div className="text-muted small">{translateLabel("Absent")}</div>
                  </div>
                  <div>
                    <div className="fw-bold">{profile.classAttendance.statistics.totalClasses}</div>
                    <div className="text-muted small">{translateLabel("Total Classes")}</div>
                  </div>
                </div>
                {profile.classAttendance.records && profile.classAttendance.records.length > 0 && (
                  <div className="table-responsive small">
                    <Table size="sm" className="mb-0">
                      <thead>
                        <tr>
                          <th>{translateLabel("Date")}</th>
                          <th>{translateLabel("Class")}</th>
                          <th>{translateLabel("Status")}</th>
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
                                {record.sessionStatus === 'teacher-leave' ? translateLabel("Teacher Leave") :
                                 record.sessionStatus === 'holiday' ? translateLabel("Holiday") :
                                 record.status === 'present' ? translateLabel("Present") :
                                 record.status === 'late' ? translateLabel("Late") : translateLabel("Absent")}
                              </Badge>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </Table>
                    {profile.classAttendance.records.length > 5 && (
                      <div className="text-center mt-2">
                        <small className="text-muted">
                          {translateLabel("Showing 5 of") + " "}{profile.classAttendance.records.length}{" " + translateLabel("records")}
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
              <strong>{translateLabel("Recent Attendance")}</strong>
              <span>{translateLabel("Last") + " "}{attendanceRecent.length}{" " + translateLabel("days")}</span>
            </Card.Header>
            <Card.Body className="p-0">
              {attendanceRecent.length === 0 ? (
                <div className="p-3 text-muted small">{translateLabel("No attendance records found.")}</div>
              ) : (
                <div className="table-responsive">
                  <Table hover size="sm" className="mb-0">
                    <thead className="table-light">
                      <tr>
                        <th>{translateLabel("Date")}</th>
                        <th>{translateLabel("Sessions")}</th>
                        <th>{translateLabel("Present")}</th>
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
              <strong>{translateLabel("Exam Performance")}</strong>
              <span>{examsRecent.length}{" " + translateLabel("recent records")}</span>
            </Card.Header>
            {user?.role === 'Teacher' && (
              <div className="d-flex flex-wrap gap-2 px-3 pt-3">
                <Button as={Link} to={`/reports/student/${studentId}`} size="sm" variant="primary">
                  {translateLabel("View exam marks")}
                </Button>
                <Button size="sm" variant="outline-primary" onClick={downloadExamReports} disabled={examPdfLoading}>
                  <Download size={16} />{' ' + translateLabel(examPdfLoading ? 'Loading…' : 'Download published report cards')}
                </Button>
                {examPdfError && <p className="text-danger mt-2 mb-0" role="alert">{translateLabel(examPdfError)}</p>}
              </div>
            )}
            <Card.Body className="p-0">
              {examsRecent.length === 0 ? (
                <div className="p-3 text-muted small">{translateLabel("No exam records yet.")}</div>
              ) : (
                <div className="table-responsive">
                  <Table hover size="sm" className="mb-0">
                    <thead className="table-light">
                      <tr>
                        <th>{translateLabel("Exam")}</th>
                        <th>{translateLabel("Date")}</th>
                        <th>%</th>
                        <th>{translateLabel("Status")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {examsRecent.map(mark => (
                        <tr key={mark.id}>
                          <td>
                            <div className="fw-semibold">{mark.examName}</div>
                            <small className="text-muted">{mark.examType}</small>
                            {mark.subjectMarks?.length > 0 && <details className="mt-1">
                              <summary>{translateLabel("Subject marks")}</summary>
                              <StudentSubjectMarks marks={mark.subjectMarks} />
                            </details>}
                            {mark.examRemarks?.trim() && <details className="mt-1">
                              <summary>{translateLabel("Exam remarks")}</summary>
                              <div className="small text-break">{mark.examRemarks}</div>
                            </details>}
                          </td>
                          <td>{formatDate(mark.examDate)}</td>
                          <td>
                            <Badge bg={mark.isPassed ? 'success' : 'danger'}>
                              {mark.percentage == null ? '—' : `${mark.percentage.toFixed(1)}%`}
                            </Badge>
                          </td>
                          <td>
                            <Badge bg={mark.status === 'published' ? 'primary' : 'secondary'}>
                              {translateLabel(mark.isPublished === false ? 'Unpublished' : mark.status)}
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
              <strong>{translateLabel("Leave Requests History")}</strong>
              <span>{leaveRequests.length}{" " + translateLabel("records")}</span>
            </Card.Header>
            <Card.Body className="p-0">
              {requestsLoading ? (
                <div className="p-3 text-center">
                  <Spinner size="sm" />
                </div>
              ) : leaveRequests.length === 0 ? (
                <div className="p-3 text-muted small">{translateLabel("No leave requests found.")}</div>
              ) : (
                <div className="table-responsive">
                  <Table hover size="sm" className="mb-0">
                    <thead className="table-light">
                      <tr>
                        <th>{translateLabel("Request ID")}</th>
                        <th>{translateLabel("Type")}</th>
                        <th>{translateLabel("Start Date")}</th>
                        <th>{translateLabel("End Date")}</th>
                        <th>{translateLabel("Status")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {leaveRequests.map(req => (
                        <tr key={req.id || req._id}>
                          <td>
                            <Badge bg="primary">{req.requestId}</Badge>
                          </td>
                          <td>{translateLabel(req.leaveType)}</td>
                          <td>{formatDate(req.startDate)}</td>
                          <td>{formatDate(req.endDate)}</td>
                          <td>
                            <Badge bg={
                              req.status === 'approved' ? 'success' : 
                              req.status === 'rejected' ? 'danger' : 'warning'
                            }>
                              {translateLabel(req.status)}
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
              <strong>{translateLabel("Visit Requests History")}</strong>
              <span>{visitRequests.length}{" " + translateLabel("records")}</span>
            </Card.Header>
            <Card.Body className="p-0">
              {requestsLoading ? (
                <div className="p-3 text-center">
                  <Spinner size="sm" />
                </div>
              ) : visitRequests.length === 0 ? (
                <div className="p-3 text-muted small">{translateLabel("No visit requests found.")}</div>
              ) : (
                <div className="table-responsive">
                  <Table hover size="sm" className="mb-0">
                    <thead className="table-light">
                      <tr>
                        <th>{translateLabel("Request ID")}</th>
                        <th>{translateLabel("Type")}</th>
                        <th>{translateLabel("Preferred Date")}</th>
                        <th>{translateLabel("Time")}</th>
                        <th>{translateLabel("Status")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visitRequests.map(req => (
                        <tr key={req.id || req._id}>
                          <td>
                            <Badge bg="success">{req.requestId}</Badge>
                          </td>
                          <td>{translateLabel(req.visitType)}</td>
                          <td>{formatDate(req.preferredDate)}</td>
                          <td>
                            {req.preferredStartTime || translateLabel("N/A")}
                            {req.preferredEndTime && ` - ${req.preferredEndTime}`}
                          </td>
                          <td>
                            <Badge bg={
                              req.status === 'approved' ? 'success' : 
                              req.status === 'rejected' ? 'danger' : 'warning'
                            }>
                              {translateLabel(req.status)}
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

      {canManageWallet && editingTx && (
        <Modal className="people-modal" show onHide={() => setEditingTx(null)}>
          <Modal.Header closeLabel={translateLabel("Close")} closeButton>
            <Modal.Title>{translateLabel("Edit Transaction Remark")}</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            <Form onSubmit={handleWalletEditSubmit}>
              <Form.Group className="mb-2">
                <Form.Label>{translateLabel("Source")}</Form.Label>
                <Form.Control
                  name="source"
                  value={walletEditForm.source}
                  onChange={handleWalletEditChange}
                />
              </Form.Group>
              <Form.Group className="mb-2">
                <Form.Label>{translateLabel("Remark")}</Form.Label>
                <Form.Control
                  as="textarea"
                  rows={2}
                  name="remark"
                  value={walletEditForm.remark}
                  onChange={handleWalletEditChange}
                />
              </Form.Group>
              <Form.Group className="mb-3">
                <Form.Label>{translateLabel("Reference / Voucher")}</Form.Label>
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
                  {translateLabel("Cancel")}
                </Button>
                <Button type="submit" disabled={walletSaving}>
                  {walletSaving ? translateLabel("Saving...") : translateLabel("Save")}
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
                <strong>{translateLabel("Updates & Notes")}</strong>
                <small className="text-muted">
                  {profile.notes.total}{" " + translateLabel("total entries")}
                </small>
              </div>
            </Card.Header>
            <Card.Body>
              {profile.notes.items.length === 0 ? (
                <Alert variant="light" className="mb-0">
                  {translateLabel("No notes added yet.")}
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
                            {note.createdBy?.name || translateLabel("Staff")} · {note.createdBy?.role || translateLabel("Teacher")} · {formatDateTime(note.createdAt)}
                          </div>
                        </div>
                        <div className="text-end">
                          <Badge bg="secondary">
                            {translateLabel("Visible to") + " "}{VISIBILITY_LABELS[note.visibility] || note.visibility}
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
              <strong>{translateLabel("Add Note / Update")}</strong>
            </Card.Header>
            <Card.Body>
              {!canAddNotes ? (
                <Alert variant="warning" className="mb-0">
                  {translateLabel("You do not have permission to add notes for this student.")}
                </Alert>
              ) : (
                <Form onSubmit={handleNoteSubmit}>
                  <Form.Group className="mb-2">
                    <Form.Label>{translateLabel("Title")}</Form.Label>
                    <Form.Control
                      name="title"
                      placeholder={translateLabel("Short headline (optional)")}
                      value={noteForm.title}
                      onChange={handleNoteChange}
                    />
                  </Form.Group>
                  <Row>
                    <Col sm={6}>
                      <Form.Group className="mb-2">
                        <Form.Label>{translateLabel("Category")}</Form.Label>
                        <Form.Select
                          name="category"
                          value={noteForm.category}
                          onChange={handleNoteChange}
                        >
                          {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
                            <option key={value} value={value}>{translateLabel(label)}</option>
                          ))}
                        </Form.Select>
                      </Form.Group>
                    </Col>
                    <Col sm={6}>
                      <Form.Group className="mb-2">
                        <Form.Label>{translateLabel("Visibility")}</Form.Label>
                        <Form.Select
                          name="visibility"
                          value={noteForm.visibility}
                          onChange={handleNoteChange}
                        >
                          {Object.entries(VISIBILITY_LABELS).map(([value, label]) => (
                            <option key={value} value={value}>{translateLabel(label)}</option>
                          ))}
                        </Form.Select>
                      </Form.Group>
                    </Col>
                  </Row>
                  <Form.Group className="mb-3">
                    <Form.Label>{translateLabel("Details")}</Form.Label>
                    <Form.Control
                      as="textarea"
                      rows={4}
                      name="content"
                      placeholder={translateLabel("Add context, action items, or follow ups...")}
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
                      {noteSaving ? translateLabel("Saving...") : translateLabel("Add Note")}
                    </Button>
                  </div>
                </Form>
              )}
            </Card.Body>
          </Card>
          {canManageWallet && (
            <Card className="profile-section-card">
              <Card.Header className="profile-card-header">
                <strong>{translateLabel("Wallet Transaction (Credit / Debit)")}</strong>
              </Card.Header>
              <Card.Body>
                <Form onSubmit={handleWalletSubmit}>
                  <Row className="mb-2">
                    <Col sm={4}>
                      <Form.Select
                        name="type"
                        value={walletForm.type}
                        onChange={handleWalletChange}
                      >
                        <option value="credit">{translateLabel("Credit (Money received / kept)")}</option>
                        <option value="debit">{translateLabel("Debit (Money used / given)")}</option>
                      </Form.Select>
                    </Col>
                    <Col sm={4}>
                      <Form.Control
                        name="amount"
                        type="number"
                        min="0"
                        step="0.01"
                        placeholder={translateLabel("Amount")}
                        value={walletForm.amount}
                        onChange={handleWalletChange}
                      />
                    </Col>
                    <Col sm={4}>
                      <Form.Control
                        name="source"
                        placeholder={translateLabel("Source (e.g. Puja, Deposit)")}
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
                      placeholder={translateLabel("Remark (e.g. used for books / to be given on leaving)")}
                      value={walletForm.remark}
                      onChange={handleWalletChange}
                    />
                  </Form.Group>
                  <Form.Group className="mb-2">
                    <Form.Control
                      name="reference"
                      placeholder={translateLabel("Reference / Voucher (optional)")}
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
                      {walletSaving ? translateLabel("Saving...") : translateLabel("Save Transaction")}
                    </Button>
                  </div>
                </Form>
              </Card.Body>
            </Card>
          )}
        </Col>
      </Row>

      <Modal show={confirmWell} centered onHide={() => !wellnessSaving && setConfirmWell(false)}>
        <Modal.Header closeLabel={translateLabel("Close")} closeButton={!wellnessSaving}><Modal.Title>{translateLabel("Mark student well")}</Modal.Title></Modal.Header>
        <Modal.Body>
          <p className="mb-0">{translateLabel("Confirm that") + " "}{profile.student?.fullName || translateLabel("this student")}{" " + translateLabel("is well. The dashboard sick list will update and their attendance history will be retained.")}</p>
          {wellnessError && <Alert className="mt-3 mb-0" variant="danger">{wellnessError}</Alert>}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="outline-secondary" disabled={wellnessSaving} onClick={() => setConfirmWell(false)}>{translateLabel("Cancel")}</Button>
          <Button disabled={wellnessSaving} onClick={markStudentWell}>{wellnessSaving ? translateLabel("Saving…") : translateLabel("Confirm well")}</Button>
        </Modal.Footer>
      </Modal>

      {/* Health Record Modal */}
      <Modal className="people-modal" show={showHealthModal} onHide={() => setShowHealthModal(false)} size="lg">
        <Modal.Header closeLabel={translateLabel("Close")} closeButton>
          <Modal.Title>{translateLabel("Add Health Record")}</Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleHealthSubmit}>
          <Modal.Body>
            <Row>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>{translateLabel("Date *")}</Form.Label>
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
                  <Form.Label>{translateLabel("Check-up Type *")}</Form.Label>
                  <Form.Select
                    value={healthForm.checkupType}
                    onChange={(e) => setHealthForm({ ...healthForm, checkupType: e.target.value })}
                    required
                  >
                    <option value="routine">{translateLabel("Routine Check-up")}</option>
                    <option value="hospital">{translateLabel("Hospital Visit")}</option>
                    <option value="emergency">{translateLabel("Emergency")}</option>
                    <option value="other">{translateLabel("Other")}</option>
                  </Form.Select>
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>{translateLabel("Height (cm)")}</Form.Label>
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
                  <Form.Label>{translateLabel("Weight (kg)")}</Form.Label>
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
                  <Form.Label>{translateLabel("Health Condition")}</Form.Label>
                  <Form.Control
                    type="text"
                    value={healthForm.condition}
                    onChange={(e) => setHealthForm({ ...healthForm, condition: e.target.value })}
                    placeholder={translateLabel("e.g. Asthma, allergy, chronic condition")}
                  />
                </Form.Group>
              </Col>
              {healthForm.checkupType === 'hospital' && (
                <>
                  <Col md={12}>
                    <Form.Group className="mb-3">
                      <Form.Label>{translateLabel("Hospital Name")}</Form.Label>
                      <Form.Control
                        type="text"
                        value={healthForm.hospitalName}
                        onChange={(e) => setHealthForm({ ...healthForm, hospitalName: e.target.value })}
                        placeholder={translateLabel("Name of hospital/clinic")}
                      />
                    </Form.Group>
                  </Col>
                  <Col md={12}>
                    <Form.Group className="mb-3">
                      <Form.Label>{translateLabel("Reason for Visit")}</Form.Label>
                      <Form.Control
                        type="text"
                        value={healthForm.reason}
                        onChange={(e) => setHealthForm({ ...healthForm, reason: e.target.value })}
                        placeholder={translateLabel("Why did the student visit the hospital?")}
                      />
                    </Form.Group>
                  </Col>
                  <Col md={12}>
                    <Form.Group className="mb-3">
                      <Form.Label>{translateLabel("Diagnosis")}</Form.Label>
                      <Form.Control
                        type="text"
                        value={healthForm.diagnosis}
                        onChange={(e) => setHealthForm({ ...healthForm, diagnosis: e.target.value })}
                        placeholder={translateLabel("Doctor's diagnosis")}
                      />
                    </Form.Group>
                  </Col>
                  <Col md={12}>
                    <Form.Group className="mb-3">
                      <Form.Label>{translateLabel("Treatment")}</Form.Label>
                      <Form.Control
                        as="textarea"
                        rows={2}
                        value={healthForm.treatment}
                        onChange={(e) => setHealthForm({ ...healthForm, treatment: e.target.value })}
                        placeholder={translateLabel("Treatment prescribed or given")}
                      />
                    </Form.Group>
                  </Col>
                  <Col md={6}>
                    <Form.Group className="mb-3">
                      <Form.Label>{translateLabel("Follow-up Date")}</Form.Label>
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
                  <Form.Label>{translateLabel("Remarks / Notes")}</Form.Label>
                  <Form.Control
                    as="textarea"
                    rows={3}
                    value={healthForm.remarks}
                    onChange={(e) => setHealthForm({ ...healthForm, remarks: e.target.value })}
                    placeholder={translateLabel("Any additional notes or remarks")}
                  />
                </Form.Group>
              </Col>
            </Row>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setShowHealthModal(false)}>
              {translateLabel("Cancel")}
            </Button>
            <Button variant="primary" type="submit" disabled={healthLoading}>
              {healthLoading ? translateLabel("Saving...") : translateLabel("Add Record")}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </div>
  );
};

export default StudentProfile;
