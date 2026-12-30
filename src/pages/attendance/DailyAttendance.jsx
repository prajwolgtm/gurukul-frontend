import { useLanguage as usePageLanguage } from '../../i18n/language';
import { CalendarDays, ClipboardCheck, ListChecks, Search, Users } from 'lucide-react';
import { AcademicEmpty, AcademicHeader } from '../AcademicUI';
import React, { useCallback, useState, useEffect, useMemo } from 'react';
import { useAuth } from '../../store/auth';
import { ROLES } from '../../utils/roles';
import api from '../../api/client';
import { compareAdmissionNumbers } from '../../utils/admissionOrder';

const DailyAttendance = () => {
  const { t: translateLabel } = usePageLanguage();
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [attendanceData, setAttendanceData] = useState(null);
  const [students, setStudents] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [showInitializeModal, setShowInitializeModal] = useState(false);
  const [showBulkMarkModal, setShowBulkMarkModal] = useState(false);
  const [bulkMarkData, setBulkMarkData] = useState({
    sessionKey: '',
    status: 'Present',
    notes: ''
  });
  
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [showStudentModal, setShowStudentModal] = useState(false);
  const [studentAttendanceForm, setStudentAttendanceForm] = useState({});
  const [selectedSession, setSelectedSession] = useState('');
  const [studentSearch, setStudentSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [shakhaFilter, setShakhaFilter] = useState('');
  const [admissionOrder, setAdmissionOrder] = useState('asc');
  const [showSessionMarkingModal, setShowSessionMarkingModal] = useState(false);
  const [sessionMarkingData, setSessionMarkingData] = useState({});

  const loadAttendanceData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await api.get(`/attendance/daily/${selectedDate}`);
      if (response.data.success) {
        setAttendanceData(response.data.data);
        setStudents(response.data.data.attendanceRecords || []);
        const loadedSessions = response.data.data.sessions || [];
        setSessions(loadedSessions);
        
        if (loadedSessions.length === 0) {
          setError('No attendance sessions found. Sessions will be initialized automatically on next load.');
        }
      } else {
        setError(response.data.message || 'Failed to load attendance data');
      }
    } catch (error) {
      console.error('Error loading attendance data:', error);
      if (error.response?.status === 404) {
        setAttendanceData(null);
        setStudents([]);
        setSessions([]);
      } else {
        setError('Failed to load attendance data. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  }, [selectedDate]);

  useEffect(() => {
    if (selectedDate) loadAttendanceData();
  }, [selectedDate, loadAttendanceData]);

  const initializeDailyAttendance = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await api.post('/attendance/bulk-initialize', {
        date: selectedDate
      });
      
      if (response.data.success) {
        setSuccess('Daily attendance initialized successfully!');
        setShowInitializeModal(false);
        await loadAttendanceData();
      } else {
        setError(response.data.message || 'Failed to initialize attendance');
      }
    } catch (error) {
      console.error('Error initializing attendance:', error);
      setError('Failed to initialize attendance. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const bulkMarkSession = async () => {
    if (!bulkMarkData.sessionKey) {
      setError('Please select a session');
      return;
    }
    
    setLoading(true);
    setError('');
    try {
      console.log('📋 Bulk marking session:', {
        date: selectedDate,
        sessionKey: bulkMarkData.sessionKey,
        status: bulkMarkData.status,
        notes: bulkMarkData.notes
      });
      
      const response = await api.post('/attendance/bulk-mark-session', {
        date: selectedDate,
        sessionKey: bulkMarkData.sessionKey,
        status: bulkMarkData.status,
        notes: bulkMarkData.notes
      });
      
      console.log('✅ Bulk mark response:', response.data);
      
      if (response.data.success) {
        setSuccess(`Successfully marked ${bulkMarkData.status} for all students in ${bulkMarkData.sessionKey}`);
        setShowBulkMarkModal(false);
        setBulkMarkData({
          sessionKey: '',
          status: 'Present',
          notes: ''
        });
        await loadAttendanceData();
      } else {
        setError(response.data.message || 'Failed to mark session attendance');
      }
    } catch (error) {
      console.error('Error marking session attendance:', error);
      const errorMessage = error?.response?.data?.message || error?.response?.data?.error || error?.message || 'Failed to mark session attendance. Please try again.';
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const markIndividualSession = async (student, sessionKey, status, notes = '') => {
    try {
      setLoading(true);
      const studentId = getStudentId(student);
      const response = await api.post('/attendance/mark-session', {
        studentId,
        date: selectedDate,
        sessionKey,
        status,
        notes
      });
      
      if (response.data.success) {
        setSuccess(`Attendance marked successfully!`);
        await loadAttendanceData();
      } else {
        setError(response.data.message || 'Failed to mark individual session');
      }
    } catch (error) {
      console.error('Error marking individual session:', error);
      setError('Failed to mark individual session. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleOpenStudentModal = (student) => {
    setSelectedStudent(student);
    
    const formData = {};
    sessions.forEach(session => {
      const sessionData = student.sessions?.[session.key];
      formData[session.key] = {
        status: sessionData?.status || 'Present',
        notes: sessionData?.notes || ''
      };
    });
    
    setStudentAttendanceForm(formData);
    setShowStudentModal(true);
  };

  const getStudentId = (student) => {
    return student.student?._id || student.student || student._id;
  };

  const handleStudentFormChange = (sessionKey, field, value) => {
    setStudentAttendanceForm(prev => ({
      ...prev,
      [sessionKey]: {
        ...prev[sessionKey],
        [field]: value
      }
    }));
  };

  const handleSaveStudentAttendance = async () => {
    if (!selectedStudent) return;

    try {
      setLoading(true);
      setError('');
      
      const studentId = getStudentId(selectedStudent);
      const promises = Object.entries(studentAttendanceForm).map(([sessionKey, data]) => 
        api.post('/attendance/mark-session', {
          studentId: studentId,
          date: selectedDate,
          sessionKey,
          status: data.status,
          notes: data.notes
        })
      );

      await Promise.all(promises);
      
      setSuccess('Student attendance updated successfully!');
      setShowStudentModal(false);
      await loadAttendanceData();
    } catch (error) {
      console.error('Error saving student attendance:', error);
      setError('Failed to save attendance. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status) => {
    const colors = {
      'Present': 'bg-emerald-100 text-emerald-700 border-emerald-300',
      'Absent': 'bg-rose-100 text-rose-700 border-rose-300',
      'Sick': 'bg-amber-100 text-amber-700 border-amber-300',
      'Leave': 'bg-sky-100 text-sky-700 border-sky-300'
    };
    return colors[status] || 'bg-slate-100 text-slate-700 border-slate-300';
  };

  const canManageAttendance = user?.role === ROLES.ADMIN || user?.role === ROLES.PRINCIPAL || user?.role === ROLES.CARETAKER;
  const { departments, shakhas } = useMemo(() => {
    const departments = new Map();
    const shakhas = new Map();
    for (const { student } of students) {
      const department = student?.department;
      if (department?._id) departments.set(department._id, department.name);
      if (departmentFilter && department?._id !== departmentFilter) continue;
      for (const shakha of student?.subDepartments || []) {
        if (shakha?._id) shakhas.set(shakha._id, shakha.name);
      }
    }
    const byName = ([, a], [, b]) => a.localeCompare(b);
    return { departments: [...departments].sort(byName), shakhas: [...shakhas].sort(byName) };
  }, [students, departmentFilter]);

  const orderedStudents = useMemo(() => [...students].sort((a, b) =>
    compareAdmissionNumbers(a.student?.admissionNo, b.student?.admissionNo, admissionOrder) ||
    (a.student?.fullName || '').localeCompare(b.student?.fullName || '')
  ), [students, admissionOrder]);

  const search = studentSearch.trim().toLowerCase();
  const filterActive = Boolean(search || departmentFilter || shakhaFilter);
  const visibleStudents = orderedStudents.filter(({ student }) =>
    (!departmentFilter || student?.department?._id === departmentFilter) &&
    (!shakhaFilter || student?.subDepartments?.some(shakha => shakha?._id === shakhaFilter)) &&
    (!search || [student?.fullName, student?.admissionNo].some(value => String(value || '').toLowerCase().includes(search)))
  );
  const quickSession = sessions.find(session => session.key === selectedSession) || sessions[0];

  if (loading && !attendanceData) {
    return (
      <div className="flex justify-center items-center py-16">
        <div className="w-10 h-10 border-4 border-emerald-100 border-t-emerald-700 rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="academic-page hostel-register">
      <AcademicHeader title={translateLabel("Hostel attendance")} description={translateLabel("Check daily attendance by student or mark a session for everyone.")}>
        {canManageAttendance && attendanceData && (
          <button type="button" className="btn btn-outline-primary" disabled={loading}
            onClick={() => setShowBulkMarkModal(true)}>
            <ListChecks size={17} aria-hidden="true" />{" " + translateLabel("Bulk mark")}
          </button>
        )}
      </AcademicHeader>

      {/* Alerts */}
      {error && (
        <div role="alert" className="bg-rose-100 border-l-4 border-rose-500 text-rose-800 p-4 rounded-xl font-medium flex items-center justify-between">
          <span>{translateLabel(error)}</span>
          <button aria-label={translateLabel("Dismiss error")} onClick={() => setError('')} className="text-rose-600 hover:text-rose-800 text-xl">×</button>
        </div>
      )}

      {success && (
        <div role="status" className="bg-emerald-100 border-l-4 border-emerald-500 text-emerald-800 p-4 rounded-xl font-medium flex items-center justify-between">
          <span>{translateLabel(success)}</span>
          <button aria-label={translateLabel("Dismiss confirmation")} onClick={() => setSuccess('')} className="text-emerald-600 hover:text-emerald-800 text-xl">×</button>
        </div>
      )}

      <section className="hostel-controls">
        <div>
          <label className="form-label" htmlFor="hostel-date">{translateLabel("Attendance date")}</label>
          <input id="hostel-date" className="form-control" type="date" required value={selectedDate}
            onChange={event => {
              if (!event.target.value) return;
              setSelectedDate(event.target.value);
              setSelectedSession('');
            }}
            disabled={loading} max={new Date().toISOString().split('T')[0]} />
        </div>
        {sessions.length > 0 && (
          <>
            <div>
              <label className="form-label" htmlFor="hostel-session">{translateLabel("Session")}</label>
              <select id="hostel-session" className="form-select" value={selectedSession}
                onChange={event => setSelectedSession(event.target.value)}>
                <option value="">{translateLabel("Choose a session")}</option>
                {sessions.map((session, index) => (
                  <option key={session.key} value={session.key}>
                    {index + 1}. {session.time} · {session.name}
                  </option>
                ))}
              </select>
            </div>
            {canManageAttendance && (
              <button className="btn btn-primary" type="button" disabled={loading || !selectedSession}
                onClick={() => setShowSessionMarkingModal(true)}>
                <ClipboardCheck size={17} aria-hidden="true" />{" " + translateLabel("Mark session")}
              </button>
            )}
          </>
        )}
      </section>

      {/* Students List - Mobile Card View */}
      {attendanceData && students.length > 0 && sessions.length > 0 && (
        <div className="hostel-roster">
          <div className="hostel-toolbar">
            <div>
              <h2>{translateLabel("Student register")}</h2>
              <span role="status">{visibleStudents.length}{filterActive && translateLabel(" of {0}", { 0: students.length })}{" " + translateLabel("students ·") + " "}{sessions.length}{" " + translateLabel("sessions")}</span>
            </div>
            <div className="hostel-register-filters">
              <div>
                <label className="form-label" htmlFor="hostel-attendance-search">{translateLabel("Find student")}</label>
                <div className="academic-search">
                  <Search size={17} aria-hidden="true" />
                  <input id="hostel-attendance-search" type="search" className="form-control" value={studentSearch}
                    onChange={event => setStudentSearch(event.target.value)} placeholder={translateLabel("Name or admission number")} />
                </div>
              </div>
              <div>
                <label className="form-label" htmlFor="hostel-department">{translateLabel("Department")}</label>
                <select id="hostel-department" className="form-select" value={departmentFilter}
                  onChange={event => { setDepartmentFilter(event.target.value); setShakhaFilter(''); }}>
                  <option value="">{translateLabel("All Vedas")}</option>
                  {departments.map(([id, name]) => <option key={id} value={id}>{translateLabel(name)}</option>)}
                </select>
              </div>
              <div>
                <label className="form-label" htmlFor="hostel-shakha">{translateLabel("Shakha")}</label>
                <select id="hostel-shakha" className="form-select" value={shakhaFilter}
                  onChange={event => setShakhaFilter(event.target.value)}>
                  <option value="">{translateLabel("All Shakhas")}</option>
                  {shakhas.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
                </select>
              </div>
              <div>
                <label className="form-label" htmlFor="hostel-admission-order">{translateLabel("Sort by admission number")}</label>
                <select id="hostel-admission-order" className="form-select" value={admissionOrder}
                  onChange={event => setAdmissionOrder(event.target.value)}>
                  <option value="asc">{translateLabel("Ascending")}</option>
                  <option value="desc">{translateLabel("Descending")}</option>
                </select>
              </div>
            </div>
          </div>
          <div>
            {visibleStudents.length === 0 && <AcademicEmpty title={translateLabel("No matching students")} icon={Users} />}
            {/* Desktop Table View */}
            <div className="hostel-grid hidden lg:block" role="region" tabIndex={0} aria-label={translateLabel("Student attendance by session")}>
              <table className="w-full">
                <thead>
                  <tr className="border-b-2 border-slate-200">
                    <th className="px-4 py-3 text-left text-xs font-bold text-slate-500 uppercase">{translateLabel("Student")}</th>
                    {sessions.map((session, index) => (
                      <th key={session.key} data-chosen={session.key === selectedSession} className="px-2 py-3 text-center text-xs font-bold text-slate-500 uppercase min-w-[60px]">
                        <div className="flex flex-col items-center">
                          <span className="text-xs text-slate-400">{index + 1}</span>
                          <span className="text-xs">{session.time}</span>
                          <span className="text-xs font-semibold">{session.name}</span>
                        </div>
                      </th>
                    ))}
                    <th className="px-4 py-3 text-center text-xs font-bold text-slate-500 uppercase">{translateLabel("Overall")}</th>
                    <th className="px-4 py-3 text-center text-xs font-bold text-slate-500 uppercase">{translateLabel("Actions")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleStudents.map((student, index) => {
                    const presentCount = student.statistics?.presentCount || 0;
                    const totalSessions = student.statistics?.totalSessions || 14;
                    const percentage = student.statistics?.attendancePercentage || 0;
                    
                    return (
                      <tr key={student.student?._id || student._id || index}>
                        <td>
                          <button className="hostel-name" type="button" onClick={() => handleOpenStudentModal(student)}>
                            {student.student?.fullName || translateLabel("Unknown")}
                          </button>
                          <small>{student.student?.admissionNo || translateLabel("N/A")}</small>
                        </td>
                        {sessions.map(session => {
                          const sessionData = student.sessions?.[session.key];
                          const status = sessionData?.status || 'Present';
                          
                          return (
                            <td key={session.key} data-chosen={session.key === selectedSession} className="text-center">
                              {canManageAttendance ? (
                                <select aria-label={`${student.student?.fullName || 'Student'}, ${session.time} ${session.name}`}
                                  value={status} data-status={status} disabled={loading}
                                  onChange={event => markIndividualSession(student, session.key, event.target.value, sessionData?.notes || '')}>
                                  {['Present', 'Absent', 'Sick', 'Leave'].map(value => <option key={value}>{value}</option>)}
                                </select>
                              ) : (
                                <span className={`px-2 py-1 rounded-full text-xs font-semibold ${getStatusColor(status)}`}>
                                  {status}
                                </span>
                              )}
                            </td>
                          );
                        })}
                        <td className="px-4 py-4 text-center">
                          <div className="flex flex-col items-center gap-1">
                            <span className={`px-3 py-1 rounded-full text-xs font-semibold ${
                              percentage >= 90 ? 'bg-emerald-100 text-emerald-700' :
                              percentage >= 75 ? 'bg-sky-100 text-sky-700' :
                              percentage >= 60 ? 'bg-amber-100 text-amber-700' :
                              'bg-rose-100 text-rose-700'
                            }`}>
                            {percentage}%
                            </span>
                            <span className="text-xs text-slate-500">{presentCount}/{totalSessions}</span>
                          </div>
                        </td>
                        <td className="px-4 py-4 text-center">
                          <button
                              onClick={() => handleOpenStudentModal(student)}
                            className="btn btn-sm btn-outline-primary"
                          >
                            {canManageAttendance ? translateLabel("Edit") : translateLabel("View")}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card View */}
            <div className="hostel-mobile lg:hidden">
              {visibleStudents.map((student, index) => {
                const presentCount = student.statistics?.presentCount || 0;
                const totalSessions = student.statistics?.totalSessions || 14;
                const percentage = student.statistics?.attendancePercentage || 0;
                
                return (
                  <div key={student.student?._id || student._id || index} className="hostel-mobile-record">
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <h4 className="font-semibold text-slate-800">{student.student?.fullName || translateLabel("Unknown")}</h4>
                        <span className="px-2 py-1 bg-emerald-50 text-emerald-800 rounded-full text-xs font-semibold mt-1 inline-block">
                          {student.student?.admissionNo || translateLabel("N/A")}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className={`px-3 py-1 rounded-full text-xs font-semibold block mb-1 ${
                          percentage >= 90 ? 'bg-emerald-100 text-emerald-700' :
                          percentage >= 75 ? 'bg-sky-100 text-sky-700' :
                          percentage >= 60 ? 'bg-amber-100 text-amber-700' :
                          'bg-rose-100 text-rose-700'
                        }`}>
                          {percentage}%
                        </span>
                        <span className="text-xs text-slate-500">{presentCount}/{totalSessions}</span>
                      </div>
                    </div>
                    
                    <div className="mb-3">
                      {[quickSession].filter(Boolean).map(session => {
                        const sessionData = student.sessions?.[session.key];
                        const status = sessionData?.status || 'Present';
                        return (
                          <div key={session.key}>
                            <div className="text-sm text-slate-700 mb-2">{session.time} - {session.name}</div>
                            {canManageAttendance ? (
                              <select className={`form-select ${getStatusColor(status)}`}
                                aria-label={translateLabel("Status for {0}", { 0: student.student?.fullName || 'student' })}
                                value={status} disabled={loading}
                                onChange={event => markIndividualSession(student, session.key, event.target.value, sessionData?.notes || '')}>
                                {['Present', 'Absent', 'Sick', 'Leave'].map(value => <option key={value}>{value}</option>)}
                              </select>
                            ) : (
                              <span className={`px-2 py-1 rounded-full text-xs font-semibold ${getStatusColor(status)}`}>
                                {status}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                    
                    <button
                      onClick={() => handleOpenStudentModal(student)}
                      className="btn btn-outline-primary w-100"
                    >
                      {canManageAttendance ? translateLabel("Edit All Sessions") : translateLabel("View All Sessions")}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {!loading && (!attendanceData || students.length === 0) && (
        <section className="hostel-roster">
          <AcademicEmpty icon={CalendarDays} title={attendanceData ? translateLabel("No students on this date") : translateLabel("No register for this date")}>
            <span>{canManageAttendance ? translateLabel("Start a register to record attendance or select another date.") : translateLabel("Select another date to view attendance.")}</span>
            {canManageAttendance && (
              <button type="button" className="btn btn-primary" onClick={() => setShowInitializeModal(true)}>
                {translateLabel("Initialize attendance")}
              </button>
            )}
          </AcademicEmpty>
        </section>
      )}

      {/* Initialize Modal */}
      {showInitializeModal && (
        <div role="dialog" aria-modal="true" aria-label={translateLabel("Initialize daily attendance")} className="workspace-overlay fixed inset-0 bg-slate-900/70 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-4">
          <div className="workspace-overlay-panel bg-white rounded-2xl w-full max-w-md">
            <div className="sticky top-0 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between">
              <h2 className="text-xl font-bold text-slate-800">{translateLabel("Initialize Daily Attendance")}</h2>
              <button aria-label={translateLabel("Close")} onClick={() => setShowInitializeModal(false)} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-slate-100 text-slate-500">×</button>
            </div>
            <div className="p-6 space-y-4">
              <p>{translateLabel("This creates a register for all active students for") + " "}<strong>{selectedDate}</strong>.</p>
              <p>{translateLabel("Every session starts as") + " "}<strong>{translateLabel("Present")}</strong>{translateLabel(". You can change individual records afterwards.")}</p>
              <div className="bg-sky-100 border-l-4 border-sky-500 text-sky-800 p-4 rounded-xl">
                <p className="text-sm font-semibold">{translateLabel("Creating a register cannot be undone. Existing records for this date will stay unchanged.")}</p>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 p-6 border-t border-slate-200 bg-white">
              <button
                onClick={() => setShowInitializeModal(false)}
                className="flex-1 px-6 py-3 bg-slate-200 text-slate-700 rounded-xl font-semibold hover:bg-slate-300 transition-colors"
              >
            {translateLabel("Cancel")}
              </button>
              <button
                onClick={initializeDailyAttendance}
                className="flex-1 px-6 py-3 bg-emerald-800 text-white rounded-xl font-semibold hover:bg-emerald-900 transition-colors"
              >
            {translateLabel("Initialize Attendance")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Student Modal - Edit All Sessions */}
      {showStudentModal && selectedStudent && (
        <div role="dialog" aria-modal="true" aria-label={translateLabel("Student attendance")} className="workspace-overlay fixed inset-0 bg-slate-900/70 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-4">
          <div className="workspace-overlay-panel bg-white rounded-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-emerald-900 px-6 py-4 flex items-center justify-between">
              <h2 className="text-white font-bold text-lg">
            {translateLabel("Mark/Update Attendance -") + " "}{selectedStudent?.student?.fullName || translateLabel("Student")}
              </h2>
              <button aria-label={translateLabel("Close")} onClick={() => setShowStudentModal(false)} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-white/20 text-white">×</button>
            </div>
            <div className="p-6 space-y-4">
              <div className="bg-slate-50 rounded-xl p-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                      <div>
                    <span className="font-semibold text-slate-600">{translateLabel("Date:")}</span>{' '}
                    <span className="text-slate-800">{new Date(selectedDate).toLocaleDateString('en-US', { 
                          weekday: 'long', 
                          year: 'numeric', 
                          month: 'long', 
                          day: 'numeric' 
                    })}</span>
                      </div>
                      <div>
                    <span className="font-semibold text-slate-600">{translateLabel("Admission No:")}</span>{' '}
                    <span className="px-2 py-1 bg-emerald-50 text-emerald-800 rounded-full text-xs font-semibold">
                      {selectedStudent.student?.admissionNo || translateLabel("N/A")}
                    </span>
                      </div>
                </div>
              </div>

              <div className="academic-note">
                <p className="text-sm font-semibold">{translateLabel("Instructions: Select status for each of the 14 daily sessions. You can add optional notes for any session.")}</p>
              </div>

              <div className="space-y-3">
                    {sessions.map((session, index) => {
                      const formData = studentAttendanceForm[session.key] || { status: 'Present', notes: '' };
                      const currentStatus = selectedStudent.sessions?.[session.key]?.status || 'Present';
                      
                      return (
                    <div key={session.key} className="bg-white border-2 border-slate-200 rounded-xl p-4">
                      <div className="flex items-start justify-between mb-3">
                        <div>
                          <div className="flex items-center gap-2 mb-1">
                            <span className="px-2 py-1 bg-slate-100 text-slate-700 rounded-full text-xs font-semibold">{index + 1}</span>
                            <span className="font-semibold text-slate-800">{session.name}</span>
                          </div>
                          <span className="text-sm text-slate-500">{session.time}</span>
                        </div>
                        <select
                              value={formData.status}
                              onChange={(e) => handleStudentFormChange(session.key, 'status', e.target.value)}
                              disabled={!canManageAttendance}
                          className={`px-4 py-2 rounded-xl border-2 font-semibold text-sm ${
                            formData.status === 'Present' ? 'border-emerald-300 bg-emerald-50 text-emerald-700' :
                            formData.status === 'Absent' ? 'border-rose-300 bg-rose-50 text-rose-700' :
                            formData.status === 'Sick' ? 'border-amber-300 bg-amber-50 text-amber-700' :
                            'border-sky-300 bg-sky-50 text-sky-700'
                          } disabled:opacity-50`}
                            >
                              <option value="Present">{translateLabel("Present")}</option>
                              <option value="Absent">{translateLabel("Absent")}</option>
                              <option value="Sick">{translateLabel("Sick")}</option>
                              <option value="Leave">{translateLabel("Leave")}</option>
                        </select>
                      </div>
                            {currentStatus !== formData.status && (
                        <p className="text-xs text-slate-500 mb-2">{translateLabel("Changed from:") + " "}{currentStatus}</p>
                            )}
                      <input
                              type="text"
                              placeholder={translateLabel("Add notes if needed...")}
                              value={formData.notes}
                              onChange={(e) => handleStudentFormChange(session.key, 'notes', e.target.value)}
                              disabled={!canManageAttendance}
                        className="w-full px-4 py-2 rounded-xl border-2 border-slate-200 focus:outline-none focus:border-emerald-700 focus:ring-4 focus:ring-emerald-100 text-sm disabled:opacity-50"
                            />
                    </div>
                      );
                    })}
              </div>

              {/* Summary */}
              <div className="bg-emerald-50 rounded-xl p-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
                      <div>
                    <span className="font-semibold text-slate-600">{translateLabel("Present:")}</span>{' '}
                    <span className="px-2 py-1 bg-emerald-100 text-emerald-700 rounded-full text-xs font-semibold">
                          {Object.values(studentAttendanceForm).filter(f => f.status === 'Present').length}
                    </span>
                      </div>
                      <div>
                    <span className="font-semibold text-slate-600">{translateLabel("Absent:")}</span>{' '}
                    <span className="px-2 py-1 bg-rose-100 text-rose-700 rounded-full text-xs font-semibold">
                          {Object.values(studentAttendanceForm).filter(f => f.status === 'Absent').length}
                    </span>
                      </div>
                      <div>
                    <span className="font-semibold text-slate-600">{translateLabel("Total Sessions:")}</span>{' '}
                    <span className="px-2 py-1 bg-sky-100 text-sky-700 rounded-full text-xs font-semibold">
                      {sessions.length}
                    </span>
                      </div>
                </div>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 p-6 border-t border-slate-200 bg-slate-50">
              <button
                onClick={() => setShowStudentModal(false)}
                className="flex-1 px-6 py-3 bg-slate-200 text-slate-700 rounded-xl font-semibold hover:bg-slate-300 transition-colors"
              >
            {translateLabel("Cancel")}
              </button>
          {canManageAttendance && (
                <button
              onClick={handleSaveStudentAttendance}
              disabled={loading}
                  className="flex-1 px-6 py-3 bg-emerald-800 text-white rounded-xl font-semibold hover:bg-emerald-900 transition-colors disabled:opacity-50"
            >
              {loading ? (
                    <span className="flex items-center justify-center gap-2">
                      <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  {translateLabel("Saving...")}
                    </span>
              ) : (
                translateLabel("Save Attendance")
              )}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Session Marking Modal */}
      {showSessionMarkingModal && selectedSession && (
        <div role="dialog" aria-modal="true" aria-label={translateLabel("Mark session attendance")} className="workspace-overlay fixed inset-0 bg-slate-900/70 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-4">
          <div className="workspace-overlay-panel bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-emerald-900 px-6 py-4 flex items-center justify-between">
              <h2 className="text-white font-bold text-lg">{translateLabel("Mark Session Attendance")}</h2>
              <button aria-label={translateLabel("Close")} onClick={() => setShowSessionMarkingModal(false)} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-white/20 text-white">×</button>
            </div>
            <div className="p-6 space-y-4">
              <div className="academic-note">
                <p className="font-semibold mb-1">{translateLabel("Session:") + " "}{sessions.find(s => s.key === selectedSession)?.time} - {sessions.find(s => s.key === selectedSession)?.name}</p>
                <p className="text-sm">{translateLabel("Date:") + " "}{new Date(selectedDate).toLocaleDateString('en-US', {
                  weekday: 'long', 
                  year: 'numeric', 
                  month: 'long', 
                  day: 'numeric' 
                })}</p>
                <p className="text-sm">{translateLabel("Total Students:") + " "}{students.length}</p>
              </div>

              <div>
                <label className="form-label" htmlFor="session-status">{translateLabel("Status for all students")}</label>
                <select id="session-status"
                  value={sessionMarkingData.status || 'Present'}
                  onChange={(e) => setSessionMarkingData({...sessionMarkingData, status: e.target.value})}
                  className="w-full px-4 py-3 rounded-xl border-2 border-slate-200 focus:outline-none focus:border-emerald-700 focus:ring-4 focus:ring-emerald-100 text-base bg-white"
                >
                  <option value="Present">{translateLabel("Present")}</option>
                  <option value="Absent">{translateLabel("Absent")}</option>
                  <option value="Sick">{translateLabel("Sick")}</option>
                  <option value="Leave">{translateLabel("Leave")}</option>
                </select>
              </div>

              <div>
                <label className="form-label" htmlFor="session-notes">{translateLabel("Notes (optional)")}</label>
                <textarea id="session-notes"
                  rows={3}
                  value={sessionMarkingData.notes || ''}
                  onChange={(e) => setSessionMarkingData({...sessionMarkingData, notes: e.target.value})}
                  placeholder={translateLabel("Add notes for this session (applies to all students)...")}
                  className="w-full px-4 py-3 rounded-xl border-2 border-slate-200 focus:outline-none focus:border-emerald-700 focus:ring-4 focus:ring-emerald-100 text-base"
                />
              </div>

              <div className="bg-amber-100 border-l-4 border-amber-500 text-amber-800 p-4 rounded-xl">
                <p className="text-sm font-semibold">{translateLabel("Warning: This will mark") + " "}<strong>{sessionMarkingData.status || translateLabel("Present")}</strong>{" " + translateLabel("for all") + " "}<strong>{students.length}{" " + translateLabel("students")}</strong>{" " + translateLabel("in this session.")}</p>
              </div>

              <div className="hostel-status-preview">
                <table className="w-full">
                  <thead>
                    <tr className="border-b-2 border-slate-200">
                      <th className="px-4 py-3 text-left text-xs font-bold text-slate-500 uppercase">#</th>
                      <th className="px-4 py-3 text-left text-xs font-bold text-slate-500 uppercase">{translateLabel("Student")}</th>
                      <th className="px-4 py-3 text-left text-xs font-bold text-slate-500 uppercase">{translateLabel("Current")}</th>
                      <th className="px-4 py-3 text-left text-xs font-bold text-slate-500 uppercase">{translateLabel("New")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {orderedStudents.map((student, index) => {
                      const currentStatus = student.sessions?.[selectedSession]?.status || 'Present';
                      return (
                        <tr key={student.student?._id || student._id || index} className="hover:bg-slate-50">
                          <td className="px-4 py-3 text-sm text-slate-600">{index + 1}</td>
                          <td className="px-4 py-3">
                            <div className="font-semibold text-slate-800">{student.student?.fullName || translateLabel("Unknown")}</div>
                            <span className="text-xs text-slate-500">{student.student?.admissionNo || translateLabel("N/A")}</span>
                          </td>
                          <td className="px-4 py-3">
                            <span className={`px-3 py-1 rounded-full text-xs font-semibold ${getStatusColor(currentStatus)}`}>
                              {currentStatus}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <span className={`px-3 py-1 rounded-full text-xs font-semibold ${getStatusColor(sessionMarkingData.status || 'Present')}`}>
                              {sessionMarkingData.status || translateLabel("Present")}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 p-6 border-t border-slate-200 bg-slate-50">
              <button
                onClick={() => setShowSessionMarkingModal(false)}
                className="flex-1 px-6 py-3 bg-slate-200 text-slate-700 rounded-xl font-semibold hover:bg-slate-300 transition-colors"
              >
            {translateLabel("Cancel")}
              </button>
              <button
            onClick={async () => {
              try {
                setLoading(true);
                setError('');
                
                const response = await api.post('/attendance/bulk-mark-session', {
                  date: selectedDate,
                  sessionKey: selectedSession,
                  status: sessionMarkingData.status || 'Present',
                  notes: sessionMarkingData.notes || ''
                });
                
                if (response.data.success) {
                      setSuccess(`Successfully marked ${sessionMarkingData.status || 'Present'} for all students`);
                  setShowSessionMarkingModal(false);
                  setSessionMarkingData({});
                  await loadAttendanceData();
                } else {
                  setError(response.data.message || 'Failed to mark session attendance');
                }
              } catch (error) {
                console.error('Error marking session attendance:', error);
                    const errorMessage = error?.response?.data?.message || error?.response?.data?.error || error?.message || 'Failed to mark session attendance. Please try again.';
                    setError(errorMessage);
              } finally {
                setLoading(false);
              }
            }}
            disabled={loading}
                className="flex-1 px-6 py-3 bg-emerald-800 text-white rounded-xl font-semibold hover:bg-emerald-900 transition-colors disabled:opacity-50"
          >
            {loading ? (
                  <span className="flex items-center justify-center gap-2">
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                {translateLabel("Marking...")}
                  </span>
            ) : (
              translateLabel("Mark All Students as {0}", { 0: sessionMarkingData.status || 'Present' })
            )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Mark Modal */}
      {showBulkMarkModal && (
        <div role="dialog" aria-modal="true" aria-label={translateLabel("Bulk mark session")} className="workspace-overlay fixed inset-0 bg-slate-900/70 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-4">
          <div className="workspace-overlay-panel bg-white rounded-2xl w-full max-w-md">
            <div className="sticky top-0 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between">
              <h2 className="text-xl font-bold text-slate-800">{translateLabel("Bulk Mark Session")}</h2>
              <button aria-label={translateLabel("Close")} onClick={() => setShowBulkMarkModal(false)} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-slate-100 text-slate-500">×</button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">{translateLabel("Select Session")}</label>
                <select
                value={bulkMarkData.sessionKey}
                onChange={(e) => setBulkMarkData({...bulkMarkData, sessionKey: e.target.value})}
                  className="w-full px-4 py-3 rounded-xl border-2 border-slate-200 focus:outline-none focus:border-emerald-700 focus:ring-4 focus:ring-emerald-100 text-base bg-white"
              >
                <option value="">{translateLabel("Choose a session...")}</option>
                {sessions.map(session => (
                  <option key={session.key} value={session.key}>
                    {session.time} - {session.name}
                  </option>
                ))}
                </select>
              </div>
              
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">{translateLabel("Status for All Students")}</label>
                <select
                value={bulkMarkData.status}
                onChange={(e) => setBulkMarkData({...bulkMarkData, status: e.target.value})}
                  className="w-full px-4 py-3 rounded-xl border-2 border-slate-200 focus:outline-none focus:border-emerald-700 focus:ring-4 focus:ring-emerald-100 text-base bg-white"
              >
                <option value="Present">{translateLabel("Present")}</option>
                <option value="Absent">{translateLabel("Absent")}</option>
                <option value="Sick">{translateLabel("Sick")}</option>
                <option value="Leave">{translateLabel("Leave")}</option>
                </select>
              </div>
              
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">{translateLabel("Notes (Optional)")}</label>
                <textarea
                rows={2}
                value={bulkMarkData.notes}
                onChange={(e) => setBulkMarkData({...bulkMarkData, notes: e.target.value})}
                placeholder={translateLabel("Add any notes for this session...")}
                  className="w-full px-4 py-3 rounded-xl border-2 border-slate-200 focus:outline-none focus:border-emerald-700 focus:ring-4 focus:ring-emerald-100 text-base"
                />
              </div>
              
              <div className="bg-amber-100 border-l-4 border-amber-500 text-amber-800 p-4 rounded-xl">
                <p className="text-sm font-semibold">{translateLabel("Warning: This will mark") + " "}<strong>{bulkMarkData.status}</strong>{" " + translateLabel("for ALL") + " "}{students.length}{" " + translateLabel("students in the selected session.")}</p>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 p-6 border-t border-slate-200">
              <button
                onClick={() => setShowBulkMarkModal(false)}
                className="flex-1 px-6 py-3 bg-slate-200 text-slate-700 rounded-xl font-semibold hover:bg-slate-300 transition-colors"
              >
            {translateLabel("Cancel")}
              </button>
              <button
            onClick={bulkMarkSession}
                disabled={!bulkMarkData.sessionKey || loading}
                className="flex-1 px-6 py-3 bg-emerald-800 text-white rounded-xl font-semibold hover:bg-emerald-900 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {loading ? (
                  <>
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    {translateLabel("Marking...")}
                  </>
                ) : (
                  translateLabel("Mark All Students")
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DailyAttendance;
