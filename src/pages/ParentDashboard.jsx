import { useState, useEffect, useCallback } from 'react';
import VisitFields, { emptyVisit } from '../components/VisitFields';
import GateHistory from '../components/GateHistory';
import api from '../api/client';
import { useSearchParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { parentDashboardAPI } from '../api/parent-dashboard';
import { getLeaveRequests, createLeaveRequest, getVisitRequests, createVisitRequest } from '../api/requests';
import { Modal, Button } from 'react-bootstrap';
import {
  BookOpen, CalendarPlus, CalendarDays, ClipboardList, FileText, GraduationCap,
  HeartPulse, NotebookText, Phone, QrCode, UserRound, Users, Wallet, X
} from 'lucide-react';
import '../family.css';

const dateLabel = value => value ? new Date(value).toLocaleDateString('en-IN', {
  day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata'
}) : '—';

const InfoSection = ({ icon: Icon, title, rows, children }) => (
  <section>
    <h3><Icon size={18} />{title}</h3>
    <dl>{rows.map(([label, value]) => (
      <div key={label}><dt>{label}</dt><dd>{value || '—'}</dd></div>
    ))}</dl>
    {children}
  </section>
);

const Empty = ({ icon: Icon, children }) => (
  <div className="family-empty" role="status"><Icon size={26} />{children}</div>
);

const ParentDashboard = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [requestSaving, setRequestSaving] = useState(false);
  const [requestError, setRequestError] = useState('');
  const [tabParams, setTabParams] = useSearchParams();
  const activeTab = tabParams.get('tab') || 'info';
  const requestId = tabParams.get('requestId');
  const noteStudentId = tabParams.get('studentId');

  // Student Info
  const [studentInfo, setStudentInfo] = useState(null);
  
  // Exam Marks
  const [examMarks, setExamMarks] = useState([]);
  const [examFilters, setExamFilters] = useState({ academicYear: '', term: '', examType: '' });
  
  // Transactions
  const [transactions, setTransactions] = useState([]);
  const [walletInfo, setWalletInfo] = useState(null);
  
  // Notes
  const [notes, setNotes] = useState([]);
  
  // Requests
  const [leaveRequests, setLeaveRequests] = useState([]);
  const [visitRequests, setVisitRequests] = useState([]);
  const [showLeaveModal, setShowLeaveModal] = useState(false);
  const [showVisitModal, setShowVisitModal] = useState(false);
  
  const [leaveForm, setLeaveForm] = useState({
    leaveType: '',
    startDate: '',
    endDate: '',
    isFullDay: true,
    startTime: '',
    endTime: '',
    reason: '',
    emergencyContact: { name: '', phone: '', relationship: '' }
  });
  
  const [visitForm, setVisitForm] = useState(emptyVisit);
  const [lastVisit, setLastVisit] = useState(null);
  useEffect(() => {
    if (showVisitModal) api.get('/requests/gate/history').then(({data}) => setLastVisit(data.lastVisit)).catch(()=>setLastVisit(null));
  }, [showVisitModal]);

  const [showQRModal, setShowQRModal] = useState(false);
  const [selectedQR, setSelectedQR] = useState(null);

  const getLeaveQRStage = (req) => {
    const pass = req.qrPass || {};
    if (pass.childReturnTime) {
      return { label: 'Leave Completed', qrData: null, validUntil: pass.childReturnPass?.validUntil || pass.validUntil, isComplete: true };
    }
    if (pass.blockedReturnAt && (!pass.returnOverrideAt || new Date(pass.childReturnPass?.validUntil) <= new Date())) {
      return { returnBlocked: true };
    }
    if (pass.childOutTime && pass.childReturnPass?.qrData) {
      return {
        label: 'Show Drop QR',
        qrLabel: 'Drop Pass',
        qrData: pass.childReturnPass.qrData,
        validUntil: pass.childReturnPass.validUntil,
        gateStatus: pass.gateStatus
      };
    }
    if (pass.childExitApprovedAt && pass.childExitPass?.qrData) {
      return {
        label: 'Show Child Exit QR',
        qrLabel: 'Child Exit Pass',
        qrData: pass.childExitPass.qrData,
        validUntil: pass.childExitPass.validUntil,
        gateStatus: pass.gateStatus
      };
    }
    if (pass.entryTime) {
      return {
        label: 'Waiting for Child Exit Approval',
        qrData: null,
        validUntil: pass.validUntil,
        gateStatus: pass.gateStatus,
        waiting: true
      };
    }
    return {
      label: 'Show Parent Entry QR',
      qrLabel: 'Parent Entry Pass',
      qrData: pass.qrData,
      validUntil: pass.validUntil,
      gateStatus: pass.gateStatus,
      isUsed: pass.isUsed
    };
  };

  const getVisitQRStage = (req) => {
    const pass = req.qrPass || {};
    if (!req.wantsShortOuting) {
      return { label: 'Show QR Pass', title: 'Visit Pass', qrData: pass.qrData, validUntil: pass.validUntil };
    }
    if (pass.childOutTime && !pass.childReturnTime && pass.childReturnPass?.qrData) {
      return { label: 'Show Student Return QR', title: 'Student Return Pass', qrData: pass.childReturnPass.qrData, validUntil: pass.childReturnPass.validUntil };
    }
    if (pass.childExitApprovedAt && !pass.childOutTime && pass.childExitPass?.qrData) {
      return { label: 'Show Student Exit QR', title: 'Student Exit Pass', qrData: pass.childExitPass.qrData, validUntil: pass.childExitPass.validUntil };
    }
    if (pass.entryTime && !pass.childExitApprovedAt) {
      return { waiting: true, label: 'Waiting for student outing approval' };
    }
    return { label: 'Show Visit QR Pass', title: 'Visit Pass', qrData: pass.qrData, validUntil: pass.validUntil };
  };

  const loadData = useCallback(async (background = false) => {
    if (!background) {
      setLoading(true);
      setError('');
    }
    try {
      switch (activeTab) {
        case 'info':
          const infoRes = await parentDashboardAPI.getStudentInfo();
          if (infoRes.success) setStudentInfo(infoRes.data);
          break;
        case 'marks':
          const marksRes = await parentDashboardAPI.getExamMarks(examFilters);
          if (marksRes.success) setExamMarks(marksRes.data);
          break;
        case 'transactions':
          const transRes = await parentDashboardAPI.getTransactions();
          if (transRes.success) {
            setTransactions(transRes.data || []);
            setWalletInfo(transRes.wallet || null);
          }
          break;
        case 'notes':
          const notesRes = await parentDashboardAPI.getNotes(noteStudentId);
          if (notesRes.success) setNotes(notesRes.data);
          break;
        case 'requests':
          const leaveRes = await getLeaveRequests(requestId ? { requestId } : {});
          if (leaveRes.success) {
            const leaveData = leaveRes.data || leaveRes.leaveRequests || [];
            setLeaveRequests(leaveData);
          }
          const visitRes = await getVisitRequests(requestId ? { requestId } : {});
          if (visitRes.success) {
            const visitData = visitRes.data || visitRes.visitRequests || [];
            setVisitRequests(visitData);
          }
          break;
        default:
          break;
      }
    } catch (e) {
      if (!background) setError(e?.response?.data?.message || 'Failed to load data');
    } finally {
      if (!background) setLoading(false);
    }
  }, [activeTab, examFilters, requestId, noteStudentId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (activeTab !== 'requests') return undefined;
    const intervalId = setInterval(() => {
      loadData(true);
    }, 15000);
    return () => clearInterval(intervalId);
  }, [activeTab, loadData]);

  const handleLeaveSubmit = async (e) => {
    e.preventDefault();
    if (requestSaving) return;
    setRequestSaving(true);
    setRequestError('');
    try {
      const response = await createLeaveRequest(leaveForm);
      if (response.success) {
        setShowLeaveModal(false);
        setLeaveForm({
          leaveType: '', startDate: '', endDate: '', isFullDay: true,
          startTime: '', endTime: '', reason: '', emergencyContact: { name: '', phone: '', relationship: '' }
        });
        if (activeTab === 'requests') loadData();
        else setTabParams({ tab: 'requests' }, { replace: true });
      } else {
        setRequestError(response.message || 'Failed to create leave request');
      }
    } catch (e) {
      setRequestError(e?.response?.data?.message || 'Failed to create leave request');
    } finally {
      setRequestSaving(false);
    }
  };

  const handleVisitSubmit = async (e) => {
    e.preventDefault();
    if (requestSaving) return;
    setRequestSaving(true);
    setRequestError('');
    try {
      const response = await createVisitRequest({ ...visitForm, visitType: 'meet_student' });
      if (response.success) {
        setShowVisitModal(false);
        setVisitForm(emptyVisit());
        if (activeTab === 'requests') loadData();
        else setTabParams({ tab: 'requests' }, { replace: true });
      } else {
        setRequestError(response.message || 'Failed to create visit request');
      }
    } catch (e) {
      setRequestError(e?.response?.data?.message || 'Failed to create visit request');
    } finally {
      setRequestSaving(false);
    }
  };

  const getStatusBadge = status => <span className="family-status" data-status={status}>{status}</span>;
  const tabs = [
    { key: 'info', label: 'Student', icon: UserRound },
    { key: 'marks', label: 'Marks', icon: ClipboardList },
    { key: 'transactions', label: 'Wallet', icon: Wallet },
    { key: 'notes', label: 'Notes', icon: NotebookText },
    { key: 'requests', label: 'Requests', icon: CalendarDays }
  ];

  return (
    <div className="family-workspace parent-workspace">
      <header className="family-heading">
        <div>
          <h1>Parent dashboard</h1>
          <p>Student records, academic progress and gate passes.</p>
        </div>
        <div className="family-actions">
          <Button onClick={() => { setRequestError(''); setShowLeaveModal(true); }}>
            <CalendarPlus size={17} /> Apply for leave
          </Button>
          <Button variant="outline-primary" onClick={() => { setRequestError(''); setShowVisitModal(true); }}>
            <Users size={17} /> Request visit
          </Button>
        </div>
      </header>

      {error && (
        <div role="alert" className="alert alert-danger d-flex align-items-center justify-content-between">
          <span>{error}</span>
          <button aria-label="Dismiss error" onClick={() => setError('')}><X size={18} /></button>
        </div>
      )}

      <div className="family-panel">
        <div className="family-tabs parent-workspace-tabs" role="group" aria-label="Parent sections">
          {tabs.map(({ key, label, icon: Icon }) => (
            <button key={key} aria-pressed={activeTab === key}
              onClick={() => setTabParams(key === 'info' ? {} : { tab: key }, { replace: true })}>
              <Icon size={17} />{label}
            </button>
          ))}
        </div>
        <div className="parent-body">
          {loading ? (
            <div className="family-empty" role="status"><span className="spinner-border spinner-border-sm" /> Loading…</div>
          ) : (
            <>
              {activeTab === 'info' && !studentInfo && !error && <Empty icon={UserRound}>No student record available</Empty>}
              {activeTab === 'info' && studentInfo && (
                <>
                  <div className="family-student">
                    <span aria-hidden="true">{studentInfo.fullName?.trim().split(/\s+/).slice(0, 2).map(name => name[0]).join('').toUpperCase() || <UserRound />}</span>
                    <div>
                      <h2>{studentInfo.fullName}</h2>
                      <p>{[studentInfo.admissionNo && 'Admission ' + studentInfo.admissionNo, studentInfo.department?.name, studentInfo.currentStandard].filter(Boolean).join(' · ')}</p>
                    </div>
                    {studentInfo.status && getStatusBadge(studentInfo.status)}
                  </div>
                  <div className="family-info-grid">
                    <InfoSection title="Personal details" icon={UserRound} rows={[
                      ['Date of birth', dateLabel(studentInfo.dateOfBirth)],
                      ['Age', studentInfo.age != null && studentInfo.age + ' years'],
                      ['Gender', studentInfo.gender], ['Blood group', studentInfo.bloodGroup]
                    ]} />
                    <InfoSection title="Academics" icon={GraduationCap} rows={[
                      ['Department', studentInfo.department?.name],
                      ['Current standard', studentInfo.currentStandard],
                      ['Admitted', dateLabel(studentInfo.dateOfAdmission)],
                      ['Shaakha', studentInfo.shaakha], ['Gothra', studentInfo.gothra]
                    ]} />
                    <InfoSection title="Health" icon={HeartPulse} rows={[
                      ['Height', studentInfo.latestHealth?.heightCm && studentInfo.latestHealth.heightCm + ' cm'],
                      ['Weight', studentInfo.latestHealth?.weightKg && studentInfo.latestHealth.weightKg + ' kg'],
                      ['Last check-up', dateLabel(studentInfo.latestHealth?.lastCheckupDate)],
                      ['Condition', studentInfo.latestHealth?.condition || 'None recorded'],
                      ...(studentInfo.latestHealth?.notes ? [['Notes', studentInfo.latestHealth.notes]] : [])
                    ]}>
                      <p>Please tell Gurukul staff about medical updates or hospital visits.</p>
                    </InfoSection>
                    <InfoSection title="Contact" icon={Phone} rows={[
                      ['Phone', studentInfo.phone], ['Email', studentInfo.email], ['Address', studentInfo.address]
                    ]} />
                    <InfoSection title="Family" icon={Users} rows={[
                      ['Father', studentInfo.fatherName], ['Mother', studentInfo.motherName],
                      ['Guardian phone', studentInfo.guardianPhone], ['Guardian email', studentInfo.guardianEmail]
                    ]} />
                  </div>
                </>
              )}

              {/* Exam Marks Tab */}
              {activeTab === 'marks' && (
                <div className="space-y-4">
                  <div className="bg-slate-50 rounded-xl p-4">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <input
                        type="text"
                        aria-label="Academic year" placeholder="Academic year"
                        value={examFilters.academicYear}
                        onChange={(e) => setExamFilters({ ...examFilters, academicYear: e.target.value })}
                        className="form-control"
                      />
                      <input
                        type="text"
                        aria-label="Term or semester" placeholder="Term or semester"
                        value={examFilters.term}
                        onChange={(e) => setExamFilters({ ...examFilters, term: e.target.value })}
                        className="form-control"
                      />
                      <select
                        aria-label="Exam type" value={examFilters.examType}
                        onChange={(e) => setExamFilters({ ...examFilters, examType: e.target.value })}
                        className="form-select"
                      >
                        <option value="">All Exam Types</option>
                        <option value="unit">Unit / Class Test</option>
                        <option value="quarterly">Quarterly</option>
                        <option value="half_yearly">Half Yearly</option>
                        <option value="annual">Annual</option>
                        <option value="final">Final</option>
                        <option value="assignment">Assignment</option>
                        <option value="project">Project</option>
                        <option value="practical">Practical</option>
                      </select>
                    </div>
                  </div>
                  {examMarks.length === 0 ? (
                    <Empty icon={BookOpen}>No exam marks found</Empty>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead>
                          <tr className="border-b border-slate-200">
                            <th className="px-4 py-3 text-left text-xs font-bold text-slate-500 uppercase">Exam</th>
                            <th className="px-4 py-3 text-left text-xs font-bold text-slate-500 uppercase">Type</th>
                            <th className="px-4 py-3 text-left text-xs font-bold text-slate-500 uppercase">Date</th>
                            <th className="px-4 py-3 text-left text-xs font-bold text-slate-500 uppercase">Total</th>
                            <th className="px-4 py-3 text-left text-xs font-bold text-slate-500 uppercase">Percentage</th>
                            <th className="px-4 py-3 text-left text-xs font-bold text-slate-500 uppercase">Grade</th>
                            <th className="px-4 py-3 text-left text-xs font-bold text-slate-500 uppercase">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {examMarks.map((exam, idx) => (
                            <tr key={idx} className="bg-white hover:bg-emerald-50 transition-colors">
                              <td className="px-4 py-4 text-sm text-slate-800 font-medium">{exam.examName}</td>
                              <td className="px-4 py-4 text-sm text-slate-600">{exam.examType}</td>
                              <td className="px-4 py-4 text-sm text-slate-600">{exam.examDate ? new Date(exam.examDate).toLocaleDateString() : 'N/A'}</td>
                              <td className="px-4 py-4 text-sm text-slate-800">{exam.totalMarksObtained ?? '-'}/{exam.totalMaxMarks}</td>
                              <td className="px-4 py-4 text-sm text-slate-800 font-semibold">{exam.overallPercentage == null ? '-' : `${exam.overallPercentage.toFixed(2)}%`}</td>
                              <td className="px-4 py-4"><span className="px-2 py-1 rounded-full text-xs font-semibold bg-sky-100 text-sky-700">{exam.overallGrade || 'N/A'}</span></td>
                              <td className="px-4 py-4"><span className={`px-2 py-1 rounded-full text-xs font-semibold ${exam.isPassed ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>{exam.resultStatus || (exam.isPassed ? 'Pass' : 'Fail')}</span></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* Transactions Tab */}
              {activeTab === 'transactions' && (
                <div className="space-y-6">
                  {walletInfo && (
                    <div className="wallet-overview">
                      {[
                        ['Current balance', walletInfo.currentBalance],
                        ['Total credit', walletInfo.totalCredit],
                        ['Total debit', walletInfo.totalDebit]
                      ].map(([label, value]) => (
                        <div key={label}>
                          <span>{label}</span>
                          <strong>{(value ?? 0).toLocaleString('en-IN', {
                            minimumFractionDigits: 2, maximumFractionDigits: 2
                          })} <small>{walletInfo.currency || 'INR'}</small></strong>
                        </div>
                      ))}
                    </div>
                  )}
                  {transactions.length === 0 ? (
                    <Empty icon={Wallet}>No transactions found</Empty>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead>
                          <tr className="border-b border-slate-200">
                            <th className="px-4 py-3 text-left text-xs font-bold text-slate-500 uppercase">Date</th>
                            <th className="px-4 py-3 text-left text-xs font-bold text-slate-500 uppercase">Type</th>
                            <th className="px-4 py-3 text-left text-xs font-bold text-slate-500 uppercase">Amount</th>
                            <th className="px-4 py-3 text-left text-xs font-bold text-slate-500 uppercase">Source</th>
                            <th className="px-4 py-3 text-left text-xs font-bold text-slate-500 uppercase">Remark</th>
                            <th className="px-4 py-3 text-left text-xs font-bold text-slate-500 uppercase">Balance</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {transactions.map((tx) => (
                            <tr key={tx.id} className="bg-white hover:bg-emerald-50 transition-colors">
                              <td className="px-4 py-4 text-sm text-slate-600">{new Date(tx.date).toLocaleDateString()}</td>
                              <td className="px-4 py-4">
                                <span className={`px-3 py-1 rounded-full text-xs font-semibold ${
                                  tx.type === 'credit' ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                                }`}>
                                  {tx.type === 'credit' ? 'Credit' : 'Debit'}
                                </span>
                              </td>
                              <td className={`px-4 py-4 text-sm font-semibold ${tx.type === 'credit' ? 'text-emerald-600' : 'text-rose-600'}`}>
                                {tx.type === 'credit' ? '+' : '-'}{tx.amount?.toFixed(2) || '0.00'}
                              </td>
                              <td className="px-4 py-4 text-sm text-slate-600">{tx.source || 'N/A'}</td>
                              <td className="px-4 py-4 text-sm text-slate-600">{tx.creditRemark || tx.debitRemark || 'N/A'}</td>
                              <td className="px-4 py-4 text-sm text-slate-800 font-medium">{tx.balanceAfter?.toFixed(2) || '0.00'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* Notes Tab */}
              {activeTab === 'notes' && (
                <div className="space-y-4">
                  {notes.length === 0 ? (
                    <Empty icon={FileText}>No notes available</Empty>
                  ) : (
                    notes.map((note) => (
                      <div key={note.id || note._id} className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm hover:shadow-md transition-shadow">
                        {note.title && (
                          <h4 className="font-semibold text-slate-800 mb-2">{note.title}</h4>
                        )}
                        <p className="text-slate-700 mb-3 whitespace-pre-wrap">{note.content}</p>
                        <div className="flex items-center justify-between flex-wrap gap-2">
                          <div className="flex items-center gap-3">
                            {note.category && (
                              <span className={`px-2 py-1 rounded-full text-xs font-semibold ${
                                note.category === 'academic' ? 'bg-violet-100 text-violet-700' :
                                note.category === 'attendance' ? 'bg-amber-100 text-amber-700' :
                                note.category === 'behaviour' ? 'bg-rose-100 text-rose-700' :
                                note.category === 'health' ? 'bg-emerald-100 text-emerald-700' :
                                'bg-slate-100 text-slate-700'
                              }`}>
                                {note.category}
                              </span>
                            )}
                            <span className="text-xs text-slate-500">
                              By {note.createdBy || 'System'}
                            </span>
                          </div>
                          <span className="text-xs text-slate-500">
                            {new Date(note.createdAt).toLocaleString()}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* Requests Tab */}
              {activeTab === 'requests' && (
                <div className="space-y-6">
                  {requestId && <div className="d-flex align-items-center flex-wrap gap-2">
                    <strong>{requestId}</strong>
                    <Button size="sm" variant="outline-secondary" onClick={() => setTabParams({ tab: 'requests' })}>Show all requests</Button>
                  </div>}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div>
                      <h3 className="font-semibold text-slate-800 mb-4">Leave Requests</h3>
                      {leaveRequests.length === 0 ? (
                        <Empty icon={CalendarDays}>No leave requests</Empty>
                      ) : (
                        <div className="space-y-3">
                          {leaveRequests.map((req) => (
                            <div key={req.id || req._id} className="parent-request">
                              <div className="flex justify-between items-start mb-2">
                                <span className="font-medium text-slate-800">{req.leaveType?.replaceAll('_', ' ')}</span>
                                {getStatusBadge(req.status)}
                              </div>
                              <p className="text-sm text-slate-600 mb-1">{dateLabel(req.startDate)} – {dateLabel(req.endDate)}</p>
                              <p className="text-sm text-slate-500 mb-3">{req.reason}</p>
                              {req.reviewComments && <p className="text-sm text-slate-700 mb-3"><strong>Gurukul note:</strong> {req.reviewComments}</p>}
                              {req.qrPass?.expectedDropAt && (
                                <p className="text-sm text-slate-700 mb-2">
                                  Drop by: <strong>{new Date(req.qrPass.expectedDropAt).toLocaleString()}</strong>
                                </p>
                              )}
                              {req.qrPass?.childReturnLateByMinutes > 0 && (
                                <div className="rounded-lg bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700 mb-3">
                                  Child was dropped late by {req.qrPass.childReturnLateByMinutes} minutes.
                                </div>
                              )}
                              {req.status === 'approved' && req.qrPass?.qrData && (() => {
                                const stage = getLeaveQRStage(req);
                                if (stage.isComplete) {
                                  return (
                                    <div className="rounded-lg bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">
                                      Leave completed. Student has been dropped back to Gurukul.
                                    </div>
                                  );
                                }
                                if (stage.returnBlocked) {
                                  return <div className="alert alert-danger py-2 mb-0">
                                    Return QR expired. Please contact Veda Office to authorize entry.
                                  </div>;
                                }
                                if (stage.waiting) {
                                  return (
                                    <div className="rounded-lg bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-700">
                                      Parent entry recorded. Please wait for staff to approve child exit.
                                    </div>
                                  );
                                }
                                return (
                                  <button
                                    onClick={() => {
                                      setSelectedQR({
                                        type: 'leave',
                                        title: stage.qrLabel || 'Leave Pass',
                                        requestId: req.requestId,
                                        qrData: stage.qrData,
                                        validUntil: stage.validUntil,
                                        isUsed: stage.isUsed,
                                        gateStatus: stage.gateStatus,
                                        entryTime: req.qrPass.entryTime,
                                        childOutTime: req.qrPass.childOutTime,
                                        childReturnTime: req.qrPass.childReturnTime,
                                        expectedDropAt: req.qrPass.expectedDropAt,
                                        childReturnLateByMinutes: req.qrPass.childReturnLateByMinutes
                                      });
                                      setShowQRModal(true);
                                    }}
                                    className="btn btn-primary w-100 family-action"
                                  >
                                    <QrCode size={17} />
                                    <span>{stage.label}</span>
                                  </button>
                                );
                              })()}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                    <div>
                      <h3 className="font-semibold text-slate-800 mb-4">Visit Requests</h3>
                      {visitRequests.length === 0 ? (
                        <Empty icon={Users}>No visit requests</Empty>
                      ) : (
                        <div className="space-y-3">
                          {visitRequests.map((req) => (
                            <div key={req.id || req._id} className="parent-request">
                              <div className="flex justify-between items-start mb-2">
                                <span className="font-medium text-slate-800">{req.visitType?.replaceAll('_', ' ')}</span>
                                {getStatusBadge(req.status)}
                              </div>
                              <p className="text-sm text-slate-600 mb-1">{dateLabel(req.approvedDate || req.preferredDate)}</p>
                              <p className="text-sm text-slate-600 mb-1">{req.approvedStartTime ? `${req.approvedStartTime} - ${req.approvedEndTime} IST` : 'Time awaiting Gurukul confirmation'}</p>
                              <p className="text-sm text-slate-500 mb-3">{req.purpose}</p>
                              {req.reviewComments && <p className="text-sm text-slate-700 mb-3"><strong>Gurukul note:</strong> {req.reviewComments}</p>}
                              {req.wantsShortOuting && req.qrPass?.expectedDropAt && <p className="text-sm text-slate-700 mb-2">Student return by: <strong>{new Date(req.qrPass.expectedDropAt).toLocaleString()}</strong></p>}
                              {req.status === 'approved' && req.qrPass?.qrData && (() => {
                                const stage = getVisitQRStage(req);
                                if (stage.waiting) return <div className="rounded-lg bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-700">{stage.label}</div>;
                                if (!stage.qrData) return null;
                                return <button
                                  onClick={() => {
                                    setSelectedQR({
                                      type: 'visit',
                                      title: stage.title,
                                      requestId: req.requestId,
                                      qrData: stage.qrData,
                                      validUntil: stage.validUntil,
                                      entryTime: req.qrPass.entryTime,
                                      exitTime: req.qrPass.exitTime,
                                      childOutTime: req.qrPass.childOutTime,
                                      childReturnTime: req.qrPass.childReturnTime,
                                      expectedDropAt: req.qrPass.expectedDropAt
                                    });
                                    setShowQRModal(true);
                                  }}
                                  className="btn btn-primary w-100 family-action"
                                >
                                  <QrCode size={17} />
                                  <span>{stage.label}</span>
                                </button>;
                              })()}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Leave Request Modal */}
      <Modal show={showLeaveModal} onHide={() => setShowLeaveModal(false)} centered scrollable className="family-modal" aria-labelledby="parent-leave-title">
        <Modal.Header closeButton>
          <Modal.Title id="parent-leave-title">Apply for Leave</Modal.Title>
        </Modal.Header>
        <form onSubmit={handleLeaveSubmit}>
          <Modal.Body className="space-y-4">
              {requestError && <p className="alert alert-danger" role="alert">{requestError}</p>}
              <div>
                <label htmlFor="parent-leave-type" className="block text-sm font-semibold text-slate-700 mb-2">Leave Type</label>
                <select
                  id="parent-leave-type"
                  value={leaveForm.leaveType}
                  onChange={(e) => setLeaveForm({ ...leaveForm, leaveType: e.target.value })}
                  required
                  className="form-select"
                >
                  <option value="">Select type</option>
                  <option value="sick_leave">Sick Leave</option>
                  <option value="family_emergency">Family Emergency</option>
                  <option value="personal">Personal</option>
                  <option value="medical_appointment">Medical Appointment</option>
                  <option value="family_function">Family Function</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="parent-leave-start-date" className="block text-sm font-semibold text-slate-700 mb-2">Start Date</label>
                  <input
                    id="parent-leave-start-date"
                    type="date"
                    value={leaveForm.startDate}
                    onChange={(e) => setLeaveForm({ ...leaveForm, startDate: e.target.value })}
                    required
                    className="form-control"
                  />
                </div>
                <div>
                  <label htmlFor="parent-leave-end-date" className="block text-sm font-semibold text-slate-700 mb-2">End Date</label>
                  <input
                    id="parent-leave-end-date"
                    min={leaveForm.startDate || undefined}
                    type="date"
                    value={leaveForm.endDate}
                    onChange={(e) => setLeaveForm({ ...leaveForm, endDate: e.target.value })}
                    required
                    className="form-control"
                  />
                </div>
              </div>
              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  id="fullDay"
                  checked={leaveForm.isFullDay}
                  onChange={(e) => setLeaveForm({ ...leaveForm, isFullDay: e.target.checked })}
                  className="w-5 h-5 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
                />
                <label htmlFor="fullDay" className="text-sm font-medium text-slate-700">Full Day</label>
              </div>
              {!leaveForm.isFullDay && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="parent-start-time" className="block text-sm font-semibold text-slate-700 mb-2">Start Time</label>
                    <input id="parent-start-time"
                      type="time"
                      value={leaveForm.startTime}
                      onChange={(e) => setLeaveForm({ ...leaveForm, startTime: e.target.value })}
                      className="form-control"
                    />
                  </div>
                  <div>
                    <label htmlFor="parent-end-time" className="block text-sm font-semibold text-slate-700 mb-2">End Time</label>
                    <input id="parent-end-time"
                      type="time"
                      value={leaveForm.endTime}
                      onChange={(e) => setLeaveForm({ ...leaveForm, endTime: e.target.value })}
                      className="form-control"
                    />
                  </div>
                </div>
              )}
              <div>
                <label htmlFor="parent-leave-reason" className="block text-sm font-semibold text-slate-700 mb-2">Reason</label>
                <textarea
                  id="parent-leave-reason"
                  rows={3}
                  value={leaveForm.reason}
                  onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })}
                  required
                  className="form-control"
                />
              </div>
              <div>
                <label htmlFor="parent-emergency-name" className="block text-sm font-semibold text-slate-700 mb-2">Emergency Contact Name</label>
                <input id="parent-emergency-name"
                  type="text"
                  value={leaveForm.emergencyContact.name}
                  onChange={(e) => setLeaveForm({ ...leaveForm, emergencyContact: { ...leaveForm.emergencyContact, name: e.target.value } })}
                  className="form-control"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2" htmlFor="parent-leave-phone">Emergency Contact Phone</label>
                <input
                  id="parent-leave-phone"
                  type="tel"
                  value={leaveForm.emergencyContact.phone}
                  onChange={(e) => setLeaveForm({ ...leaveForm, emergencyContact: { ...leaveForm.emergencyContact, phone: e.target.value } })}
                  className="form-control"
                />
              </div>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="outline-secondary" onClick={() => setShowLeaveModal(false)}>Cancel</Button>
            <Button type="submit" disabled={requestSaving}>{requestSaving ? 'Submitting…' : 'Submit Request'}</Button>
          </Modal.Footer>
        </form>
      </Modal>

      {/* Visit Request Modal */}
      {activeTab === 'requests' && <div className="family-panel parent-history"><GateHistory /></div>}
      <Modal show={showVisitModal} onHide={() => setShowVisitModal(false)} centered scrollable className="family-modal" aria-labelledby="parent-visit-title">
        <Modal.Header closeButton>
          <Modal.Title id="parent-visit-title">Request Visit</Modal.Title>
        </Modal.Header>
        <form onSubmit={handleVisitSubmit}>
          <Modal.Body className="space-y-4">
              {requestError && <p className="alert alert-danger" role="alert">{requestError}</p>}
              <p className="text-sm text-slate-600">Last visit: {lastVisit ? new Date(lastVisit).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'}) : 'No recorded visit'}</p>
              <VisitFields value={visitForm} onChange={setVisitForm} />
              <p className="text-sm text-slate-600">Gurukul will confirm the date and time before issuing the QR.</p>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="outline-secondary" onClick={() => setShowVisitModal(false)}>Cancel</Button>
            <Button type="submit" disabled={requestSaving}>{requestSaving ? 'Submitting…' : 'Submit Request'}</Button>
          </Modal.Footer>
        </form>
      </Modal>

      {/* QR Code Modal */}
      {showQRModal && selectedQR && (
        <Modal show onHide={() => setShowQRModal(false)} centered scrollable className="family-modal">
          <Modal.Header closeButton>
            <Modal.Title>{selectedQR.title || (selectedQR.type === 'leave' ? 'Leave Pass' : 'Visit Pass')}</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            <div className="text-center mb-4">
              <p className="text-sm text-slate-600 mb-2">Request ID: {selectedQR.requestId}</p>
              <div className="flex justify-center bg-white p-4 rounded-xl border-2 border-slate-200 mb-4">
                {selectedQR.qrData && (
                  <QRCodeSVG 
                    value={selectedQR.qrData} 
                    size={256}
                    level="M"
                    includeMargin={true}
                  />
                )}
              </div>
              <p className="text-xs text-slate-500 mb-2">
                Show this QR code to security at the gate
              </p>
              {selectedQR.validUntil && (
                <p className="text-xs text-slate-500">
                  Valid until: {new Date(selectedQR.validUntil).toLocaleString()}
                </p>
              )}
              {selectedQR.type === 'visit' && (
                <div className="mt-3 space-y-1">
                  {selectedQR.entryTime && (
                    <p className="text-xs text-emerald-600">
                      ✓ Entered: {new Date(selectedQR.entryTime).toLocaleString()}
                    </p>
                  )}
                  {selectedQR.exitTime && (
                    <p className="text-xs text-amber-600">
                      ✓ Exited: {new Date(selectedQR.exitTime).toLocaleString()}
                    </p>
                  )}
                </div>
              )}
              {selectedQR.type === 'leave' && (
                <div className="mt-3 space-y-1">
                  {selectedQR.entryTime && (
                    <p className="text-xs text-emerald-600">
                      ✓ Parent entered: {new Date(selectedQR.entryTime).toLocaleString()}
                    </p>
                  )}
                  {selectedQR.childOutTime && (
                    <p className="text-xs text-amber-600">
                      ✓ Child went out: {new Date(selectedQR.childOutTime).toLocaleString()}
                    </p>
                  )}
                  {selectedQR.expectedDropAt && (
                    <p className="text-xs text-slate-600">
                      Drop by: {new Date(selectedQR.expectedDropAt).toLocaleString()}
                    </p>
                  )}
                  {selectedQR.childReturnTime && (
                    <p className="text-xs text-emerald-600">
                      ✓ Child dropped: {new Date(selectedQR.childReturnTime).toLocaleString()}
                    </p>
                  )}
                  {selectedQR.childReturnLateByMinutes > 0 && (
                    <p className="text-xs text-rose-600">
                      Dropped late by {selectedQR.childReturnLateByMinutes} minutes
                    </p>
                  )}
                </div>
              )}
              {selectedQR.isUsed && selectedQR.type === 'leave' && (
                <p className="text-xs text-amber-600 mt-2">
                  This pass has been used
                </p>
              )}
            </div>
            
            <div className="bg-slate-50 rounded-xl p-4 mb-4">
              <p className="text-sm font-semibold text-slate-700 mb-2">Instructions:</p>
              <ul className="text-xs text-slate-600 space-y-1 list-disc list-inside">
                <li>Show this QR code to security personnel</li>
                <li>Security will scan the code to verify your pass</li>
                {selectedQR.type === 'visit' && (
                  <>
                    <li>QR code will be scanned at entry and exit</li>
                    <li>Keep this pass accessible during your visit</li>
                  </>
                )}
                {selectedQR.type === 'leave' && (
                  <>
                    <li>Parent Entry QR is scanned when parent enters Gurukul</li>
                    <li>Child Exit QR appears after staff approves child outgoing</li>
                    <li>Drop QR is used when the child comes back to Gurukul</li>
                  </>
                )}
              </ul>
            </div>
            
          </Modal.Body>
          <Modal.Footer><Button onClick={() => setShowQRModal(false)}>Close</Button></Modal.Footer>
        </Modal>
      )}
    </div>
  );
};

export default ParentDashboard;
