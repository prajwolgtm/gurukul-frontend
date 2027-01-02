import { useLanguage as usePageLanguage } from '../i18n/language';
import { BookOpen, CalendarDays, Plus, Search } from 'lucide-react';
import { AcademicHeader, AcademicEmpty } from './AcademicUI';
import TouchMultiSelect from '../components/TouchMultiSelect';
import CustomAudienceBuilder, { STANDARD_OPTIONS } from '../components/CustomAudienceBuilder';
import OptionTileGrid from '../components/OptionTileGrid';
import ClassDatePicker from '../components/ClassDatePicker';
import { addDays, asDate, todayInIndia } from '../utils/calendarDates';
import React, { useState, useEffect } from 'react';
import {
  Container, Row, Col, Card, Button, Form, Table, Modal, Badge,
  Alert, Spinner, Tabs, Tab, ListGroup, Dropdown
} from 'react-bootstrap';
import { useAuth } from '../store/auth';
import { ROLES } from '../utils/roles';
import api from '../api/client';
import { examsAPI } from '../api/exams';
import academicAPI from '../api/academic';
import { getCurrentAcademicYear, getAcademicYearList } from '../api/academicYear';
import studentsAPI from '../api/students';
import classesAPI from '../api/classes';
// Removed old attendance imports - using simplified API

const audienceModes = [
  ['department', 'Entire Veda', 'One or more Vedas'],
  ['departmentStandard', 'Veda + Standard', 'One Veda, one class level'],
  ['subDepartment', 'Shakha(s)', 'One Veda, multiple Shakhas'],
  ['batch', 'Batch(es)', 'One Veda, multiple batches'],
  ['standard', 'Standard(s)', 'Across Vedas by standard'],
  ['custom', 'Custom Audience', 'Mix rules and manual students']
];

const emptyClassAudience = {
  selectionType: 'department', targetDepartment: '', targetDepartments: [],
  targetSubDepartments: [], targetBatches: [], targetStandards: [],
  targetDepartmentStandard: '', customStudents: [], audienceCriteria: []
};

function classAudiencePayload(form) {
  const { selectionType, targetDepartment, targetDepartments, targetSubDepartments,
    targetBatches, targetStandards, targetDepartmentStandard, customStudents, audienceCriteria } = form;
  return {
    selectionType,
    ...(selectionType === 'department' && { targetDepartments }),
    ...(selectionType === 'departmentStandard' && { department: targetDepartment, targetDepartmentStandard }),
    ...(selectionType === 'subDepartment' && { department: targetDepartment, subDepartments: targetSubDepartments }),
    ...(selectionType === 'batch' && { department: targetDepartment, batches: targetBatches }),
    ...(selectionType === 'standard' && { targetStandards }),
    ...(selectionType === 'custom' && { customStudents, audienceCriteria })
  };
}

const weekdays = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
const startTime = ({ schedule }) => schedule?.startTime || schedule?.sessionStartTime || '';
const classDays = schedule => {
  const days = schedule?.dayOfWeek?.length ? schedule.dayOfWeek : schedule?.days;
  return Array.isArray(days) ? days.map(day => String(day).toLowerCase()) : [];
};

function ClassWeek({ classes }) {
  const { t: translateLabel, locale } = usePageLanguage();
  const today = todayInIndia();
  const [weekDate, setWeekDate] = useState(today);
  const monday = addDays(weekDate, -((asDate(weekDate).getUTCDay() + 6) % 7));
  const formatDate = new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'UTC' });
  const groups = weekdays.map((day, index) => {
    const date = addDays(monday, index);
    const items = classes.filter(({ schedule }) => Array.isArray(schedule?.sessionDates)
      ? schedule.sessionDates.includes(date) : classDays(schedule).includes(day)
    ).sort((a, b) => startTime(a).localeCompare(startTime(b)));
    return { date, items };
  }).filter(group => group.items.length);

  return (
    <>
      <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
        <Button variant="outline-secondary" size="sm" onClick={() => setWeekDate(addDays(weekDate, -7))}>{translateLabel("Previous week")}</Button>
        <Form.Control className="w-auto" size="sm" type="date" aria-label={translateLabel("Choose a date to view its week")}
          value={weekDate} onChange={event => { if (event.target.value) setWeekDate(event.target.value); }} />
        <Button variant="outline-secondary" size="sm" onClick={() => setWeekDate(addDays(weekDate, 7))}>{translateLabel("Next week")}</Button>
        <Button variant="outline-secondary" size="sm" onClick={() => setWeekDate(today)}>{translateLabel("Today")}</Button>
      </div>
      {!groups.length && <AcademicEmpty icon={CalendarDays} title={translateLabel("No scheduled classes")} />}
      <div className="academic-week">
        {groups.map(({ date, items }) => (
          <section className="academic-day" data-today={date === today} key={date}>
            <h3>{formatDate.format(asDate(date))}{date === today && <span>{translateLabel("Today")}</span>}</h3>
            {items.map(item => {
              const schedule = item.schedule;
              const times = [startTime(item), schedule.endTime || schedule.sessionEndTime].filter(Boolean);
              const location = [schedule.room || schedule.venue?.room, schedule.building || schedule.venue?.building];
              const teacher = item.classTeacher?.personalInfo?.fullName || item.classTeacher?.fullName;
              return (
                <div key={item._id}>
                  <span>{times.join(' – ') || translateLabel("Time pending")}</span>
                  <strong>{item.className}</strong>
                  <small>{[teacher, ...location].filter(Boolean).join(' · ')}</small>
                </div>
              );
            })}
          </section>
        ))}
      </div>
    </>
  );
}

function ClassScheduleDates({ dates }) {
  const { t, locale } = usePageLanguage();
  const dateLabel = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  if (!dates.length) return <p className="text-muted">{t('No class dates selected.')}</p>;
  return <details className="mb-3">
    <summary>{t('{count} class dates', { count: dates.length })}</summary>
    <ul className="d-flex flex-wrap gap-2 list-unstyled mt-2 mb-0">
      {dates.map(date => <li key={date} className="badge text-bg-light border">{dateLabel.format(asDate(date))}</li>)}
    </ul>
  </details>;
}

const ClassManagement = () => {
  const { t: translateLabel } = usePageLanguage();
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [classes, setClasses] = useState([]);
  const [selectedClass, setSelectedClass] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [activeTab, setActiveTab] = useState('list');

  // Filters and search
  const [showMobileFilters, setShowMobileFilters] = useState(false);
  const [filters, setFilters] = useState({
    search: '',
    subject: '',
    academicYear: '',
    status: 'active',
    myClasses: user?.role === ROLES.TEACHER ? 'true' : 'false',
    showAllYears: 'false'
  });
  
  // Academic year
  const [currentAcademicYear, setCurrentAcademicYear] = useState('');
  const [academicYears, setAcademicYears] = useState([]);

  // Academic data
  const [departments, setDepartments] = useState([]);
  const [subDepartments, setSubDepartments] = useState([]);
  const [batches, setBatches] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [students, setStudents] = useState([]);
  const [subjects, setSubjects] = useState([]);
  
  // Subject form data
  const [subjectFormData, setSubjectFormData] = useState({
    name: '',
    code: '',
    description: '',
    category: 'theory',
    credits: 1
  });
  
  // Student selection - exactly like exam management

  // Modals
  const [showCreateClass, setShowCreateClass] = useState(false);
  const [audiencePreview, setAudiencePreview] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [createError, setCreateError] = useState('');
  const [showEditClass, setShowEditClass] = useState(false);
  const [showClassDetails, setShowClassDetails] = useState(false);
  const [showMarkAttendance, setShowMarkAttendance] = useState(false);
  const [showSubjectModal, setShowSubjectModal] = useState(false);
  const [showSubjectsListModal, setShowSubjectsListModal] = useState(false);
  
  // Attendance report modals
  const [showPerClassReportModal, setShowPerClassReportModal] = useState(false);
  const [showAllClassesDateReportModal, setShowAllClassesDateReportModal] = useState(false);
  const [showStudentClassReportModal, setShowStudentClassReportModal] = useState(false);
  
  // Attendance report data
  const [perClassReportData, setPerClassReportData] = useState(null);
  const [allClassesDateReportData, setAllClassesDateReportData] = useState(null);
  const [studentClassReportData, setStudentClassReportData] = useState(null);
  const [selectedReportClass, setSelectedReportClass] = useState('');
  const [selectedReportDate, setSelectedReportDate] = useState(new Date().toISOString().split('T')[0]);
  const [selectedReportStudent, setSelectedReportStudent] = useState('');
  const [selectedStudentReportClass, setSelectedStudentReportClass] = useState(''); // Separate for student report
  const [reportDateRange, setReportDateRange] = useState({ startDate: '', endDate: '' });
  
  // Simplified attendance marking state
  const [classStudents, setClassStudents] = useState([]);
  const [attendanceData, setAttendanceData] = useState({}); // { studentId: 'present' | 'absent' | 'late' }
  const [attendanceDate, setAttendanceDate] = useState(new Date().toISOString().split('T')[0]);
  const [attendanceType, setAttendanceType] = useState('normal'); // 'normal', 'teacher-leave', 'school-holiday'
  const [teacherNotes, setTeacherNotes] = useState('');
  const [existingAttendance, setExistingAttendance] = useState(null); // Track if editing existing attendance
  const [isEditingAttendance, setIsEditingAttendance] = useState(false);

  // Form data - simplified like exam creation
  const [classForm, setClassForm] = useState({
    className: '',
    subject: '',
    description: '',
    ...emptyClassAudience,
    // Class-specific fields
    schedule: {
      dayOfWeek: [],
      sessionDates: [],
      startTime: '',
      endTime: '',
      duration: 0,
      room: '',
      building: ''
    },
    academicInfo: {
      academicYear: '',
      standard: '',
      term: 'annual'
    },
    classTeacher: ''
  });

  // Check permissions (matching ExamManagement)
  const isTeacher = user?.role === ROLES.TEACHER;
  const canCreate = [ROLES.ADMIN, ROLES.COORDINATOR, ROLES.PRINCIPAL, ROLES.HOD].includes(user?.role);
  const canDelete = [ROLES.ADMIN, ROLES.COORDINATOR].includes(user?.role);

  useEffect(() => {
    const initialize = async () => {
      await loadAcademicYearData();
      await loadInitialData();
    };
    initialize();
  }, []);

  useEffect(() => {
    if (academicYears.length > 0) {
    loadClasses();
    }
  }, [filters, academicYears.length]);

  // Load sub-departments when department changes
  useEffect(() => {
    if (classForm.targetDepartment) {
      loadSubDepartments(classForm.targetDepartment);
      loadBatches(classForm.targetDepartment);
    } else {
      setSubDepartments([]);
      setBatches([]);
    }
  }, [classForm.targetDepartment]);

  const loadAcademicYearData = async () => {
    try {
      // Load current academic year
      const currentYearResponse = await getCurrentAcademicYear();
      if (currentYearResponse.success) {
        const currentYear = currentYearResponse.data.academicYear;
        setCurrentAcademicYear(currentYear);
        setFilters(prev => ({ ...prev, academicYear: currentYear }));
        // Set default in class form
        setClassForm(prev => ({
          ...prev,
          academicInfo: { ...prev.academicInfo, academicYear: currentYear }
        }));
      }
      
      // Load academic year list
      const yearsResponse = await getAcademicYearList(5, 2);
      if (yearsResponse.success) {
        setAcademicYears(yearsResponse.data || []);
      }
    } catch (error) {
      console.error('Error loading academic year data:', error);
    }
  };

  const loadClasses = async () => {
    setLoading(true);
    try {
      const params = { ...filters };
      
      // If showAllYears is false and academicYear is set, use it; otherwise show all
      if (filters.showAllYears === 'false' && filters.academicYear) {
        params.academicYear = filters.academicYear;
      } else if (filters.showAllYears === 'true') {
        params.showAllYears = 'true';
      }
      
      const response = await api.get('/classes', { params });
      if (response.data.success) {
        setClasses(response.data.data.classes);
      } else {
        setError(response.data.message);
      }
    } catch (error) {
      setError('Failed to load classes: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  // Load initial data - same as exam management
  const loadInitialData = async () => {
    try {
      const [subjectsRes, departmentsRes] = await Promise.all([
        examsAPI.getSubjects(),
        academicAPI.getDepartments()
      ]);

      setSubjects(subjectsRes.subjects || []);
      setDepartments(departmentsRes.departments || []);
      
      // Load teachers for class management
      if (canCreate) {
        try {
          let teacherRes;
          if (user?.role === ROLES.ADMIN || user?.role === ROLES.COORDINATOR) {
            // Admin/Coordinator can use all-accounts endpoint
            teacherRes = await api.get('/account-management/all-accounts?role=Teacher&status=verified');
            if (teacherRes.data.success) {
              setTeachers(teacherRes.data.accounts || []);
            }
          } else {
            // Other management roles use the teachers endpoint
            teacherRes = await api.get('/teachers?status=active&isVerified=true&limit=100');
            if (teacherRes.data.success) {
              // Transform teacher data to match expected format
              const teachersList = teacherRes.data.teachers || teacherRes.data.data?.teachers || teacherRes.data.data || [];
              setTeachers(teachersList.map(teacher => ({
                _id: teacher._id || teacher.user?._id,
                user: teacher.user,
                fullName: teacher.user?.fullName || teacher.fullName || teacher.personalInfo?.fullName,
                personalInfo: teacher.personalInfo || teacher.user?.personalInfo,
                email: teacher.user?.email || teacher.email
              })));
            }
          }
        } catch (teacherError) {
          console.warn('⚠️ Could not load teachers:', teacherError.message);
          // Don't fail the whole page if teachers can't be loaded
          setTeachers([]);
        }
      }

      // Load students for attendance reports
      try {
        const studentsRes = await studentsAPI.getStudents({ 
          status: 'active', 
          limit: 1000,
          page: 1 
        });
        if (studentsRes.success) {
          setStudents(studentsRes.students || studentsRes.data?.students || []);
        }
      } catch (studentError) {
        console.warn('⚠️ Could not load students:', studentError.message);
        setStudents([]);
      }
    } catch (error) {
      console.error('❌ Error loading initial data:', error);
      setError('Error loading data. Please refresh the page.');
    }
  };

  // Load sub-departments - same as exam management
  const loadSubDepartments = async (departmentId) => {
    if (!departmentId) {
      setSubDepartments([]);
      return;
    }

    try {
      const response = await academicAPI.getSubDepartments(departmentId);
      setSubDepartments(response.subDepartments || []);
    } catch (error) {
      console.error('❌ Error loading sub-departments:', error);
      setSubDepartments([]);
    }
  };

  // Load batches - same as exam management
  const loadBatches = async (departmentId, subDepartmentId = null) => {
    if (!departmentId) {
      setBatches([]);
      return;
    }

    try {
      let response;
      if (subDepartmentId) {
        response = await academicAPI.getSubDepartmentBatches(subDepartmentId);
      } else {
        response = await academicAPI.getDepartmentBatches(departmentId);
      }
      setBatches(response.batches || []);
    } catch (error) {
      console.error('❌ Error loading batches:', error);
      setBatches([]);
    }
  };
  

  const handleClassFormChange = (e) => {
    const { name, value } = e.target;
    
    if (name === 'targetSubDepartments' || name === 'targetBatches') {
      // Handle multi-select
      const selected = Array.from(e.target.selectedOptions, option => option.value);
      setClassForm(prev => ({
        ...prev,
        [name]: selected
      }));
    } else if (name === 'selectionType') {
      // Reset selection when type changes
      setClassForm(prev => ({
        ...prev,
        selectionType: value,
        targetDepartment: '',
        targetSubDepartments: [],
        targetBatches: [],
        customStudents: []
      }));
    } else if (name === 'dayOfWeek') {
      // Handle day checkboxes
      const days = classForm.schedule.dayOfWeek.includes(value)
        ? classForm.schedule.dayOfWeek.filter(d => d !== value)
        : [...classForm.schedule.dayOfWeek, value];
      setClassForm(prev => ({
        ...prev,
        schedule: { ...prev.schedule, dayOfWeek: days }
      }));
    } else if (name.startsWith('schedule.')) {
      // Handle schedule fields
      const field = name.split('.')[1];
      setClassForm(prev => ({
        ...prev,
        schedule: { ...prev.schedule, [field]: value }
      }));
    } else if (name.startsWith('academicInfo.')) {
      // Handle academic info fields
      const field = name.split('.')[1];
      setClassForm(prev => ({
        ...prev,
        academicInfo: { ...prev.academicInfo, [field]: value }
      }));
    } else {
      setClassForm(prev => ({
        ...prev,
        [name]: value
      }));
    }
  };

  const audiencePayload = classAudiencePayload(classForm);
  const audienceKey = JSON.stringify(audiencePayload);
  const currentPreview = audiencePreview?.key === audienceKey ? audiencePreview : null;
  const setAudienceField = (name, value) => setClassForm(previous => ({ ...previous, [name]: value }));
  const toggleAudienceOption = (name, value) => setClassForm(previous => {
    const selected = previous[name];
    const next = selected.includes(value) ? selected.filter(id => id !== value) : [...selected.filter(id => id !== '__all__'), value];
    return { ...previous, [name]: value === '__all__' && !selected.includes(value) ? ['__all__'] : next };
  });

  const previewClassAudience = async () => {
    setPreviewLoading(true);
    setAudiencePreview(null);
    try {
      const { data } = await api.post('/classes/preview-students', audiencePayload);
      setAudiencePreview({ ...data, key: audienceKey });
    } catch (error) {
      setAudiencePreview({ key: audienceKey, error: error.response?.data?.message || 'Could not preview students' });
    } finally {
      setPreviewLoading(false);
    }
  };

  const setClassDates = sessionDates => setClassForm(previous => ({
    ...previous, schedule: { ...previous.schedule, sessionDates, dayOfWeek: [] }
  }));

  const handleCreateClass = async (e) => {
    e.preventDefault();
    setCreateError('');
    setLoading(true);
    try {
      // Prepare class data - same structure as exam
      const classData = {
        className: classForm.className,
        subject: classForm.subject,
        description: classForm.description,
        ...classAudiencePayload(classForm),
        // Class-specific fields
        schedule: classForm.schedule,
        academicInfo: classForm.academicInfo,
        classTeacher: classForm.classTeacher || user.id,
        createdBy: user.id
      };
      
      const response = await api.post('/classes', classData);
      if (response.data.success) {
        const studentCount = response.data.data?.class?.students?.length || 0;
        setSuccess(`Class created successfully with ${studentCount} student(s)!`);
        setShowCreateClass(false);
        resetForm();
        loadClasses();
      } else {
        setCreateError(response.data.message || 'Failed to create class');
      }
    } catch (error) {
      setCreateError(error.response?.data?.message || 'Failed to create class');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateClass = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      // Prepare class data - same structure as create
      const classData = {
        className: classForm.className,
        subject: classForm.subject,
        description: classForm.description,
        // Student selection - same as exam (backend will fetch students based on these)
        selectionType: classForm.selectionType,
        department: classForm.selectionType === 'department' ? classForm.targetDepartment : 
                    (classForm.selectionType === 'subDepartment' || classForm.selectionType === 'batch') ? classForm.targetDepartment : undefined,
        subDepartments: classForm.selectionType === 'subDepartment' ? classForm.targetSubDepartments : undefined,
        batches: classForm.selectionType === 'batch' ? classForm.targetBatches : undefined,
        customStudents: classForm.selectionType === 'custom' ? classForm.customStudents : undefined,
        // Class-specific fields
        schedule: classForm.schedule,
        academicInfo: classForm.academicInfo,
        classTeacher: classForm.classTeacher || user.id,
        updatedBy: user.id
      };
      
      console.log('📤 Sending class update data:', {
        selectionType: classData.selectionType,
        department: classData.department,
        subDepartments: classData.subDepartments,
        batches: classData.batches
      });
      
      // Validate selection criteria
      if (classForm.selectionType === 'department' && !classForm.targetDepartment) {
        setError('Please select a department');
        setLoading(false);
        return;
      }
      if (classForm.selectionType === 'subDepartment' && (!classForm.targetDepartment || !classForm.targetSubDepartments || classForm.targetSubDepartments.length === 0)) {
        setError('Please select a department and at least one sub-department');
        setLoading(false);
        return;
      }
      if (classForm.selectionType === 'batch' && (!classForm.targetDepartment || !classForm.targetBatches || classForm.targetBatches.length === 0)) {
        setError('Please select a department and at least one batch');
        setLoading(false);
        return;
      }
      
      const response = await api.put(`/classes/${selectedClass._id}`, classData);
      if (response.data.success) {
        const studentCount = response.data.data?.class?.students?.length || 0;
        setSuccess(`Class updated successfully with ${studentCount} student(s)!`);
        setShowEditClass(false);
        resetForm();
        loadClasses();
      } else {
        setError(response.data.message || 'Failed to update class');
      }
    } catch (error) {
      setError('Failed to update class: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  // Subject handlers
  const handleSubjectFormChange = (e) => {
    const { name, value } = e.target;
    setSubjectFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const resetSubjectForm = () => {
    setSubjectFormData({
      name: '',
      code: '',
      description: '',
      category: 'theory',
      credits: 1
    });
  };

  const handleSubjectSubmit = async (e) => {
    e.preventDefault();
    
    try {
      setLoading(true);
      await examsAPI.createSubject(subjectFormData);
      setSuccess('Subject created successfully!');
      setShowSubjectModal(false);
      resetSubjectForm();
      
      // Reload subjects
      const response = await examsAPI.getSubjects();
      setSubjects(response.subjects || []);
    } catch (error) {
      console.error('❌ Error creating subject:', error);
      setError(error.response?.data?.message || 'Error creating subject');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteSubject = async (subjectId) => {
    if (!window.confirm(translateLabel('Are you sure you want to delete this subject? This action cannot be undone.'))) {
      return;
    }

    try {
      setLoading(true);
      await examsAPI.deleteSubject(subjectId);
      setSuccess('Subject deleted successfully!');
      
      // Reload all subjects (including inactive) for the subjects list modal
      const allSubjectsResponse = await examsAPI.getSubjects({ includeInactive: true });
      setSubjects(allSubjectsResponse.subjects || []);
    } catch (error) {
      console.error('❌ Error deleting subject:', error);
      setError(error.response?.data?.message || 'Error deleting subject');
    } finally {
      setLoading(false);
    }
  };

  // Attendance Report Handlers
  const loadPerClassAttendanceReport = async () => {
    if (!selectedReportClass) {
      setError('Please select a class');
      return;
    }

    try {
      setLoading(true);
      const response = await classesAPI.getClassAttendanceSessions(selectedReportClass, {
        startDate: reportDateRange.startDate,
        endDate: reportDateRange.endDate
      });
      setPerClassReportData(response);
      setShowPerClassReportModal(true);
    } catch (error) {
      console.error('❌ Error loading per class attendance:', error);
      setError(error.response?.data?.message || 'Error loading attendance report');
    } finally {
      setLoading(false);
    }
  };

  const loadAllClassesDateReport = async () => {
    if (!selectedReportDate) {
      setError('Please select a date');
      return;
    }

    try {
      setLoading(true);
      // Fetch attendance for all classes on the selected date
      const promises = classes.map(async (classItem) => {
        try {
          const response = await classesAPI.getClassAttendanceSessions(classItem._id, {
            startDate: selectedReportDate,
            endDate: selectedReportDate
          });
          return { class: classItem, attendance: response };
        } catch (error) {
          console.error(`Error loading attendance for class ${classItem._id}:`, error);
          return { class: classItem, attendance: null };
        }
      });
      
      const results = await Promise.all(promises);
      setAllClassesDateReportData(results.filter(r => r.attendance));
      setShowAllClassesDateReportModal(true);
    } catch (error) {
      console.error('❌ Error loading all classes attendance:', error);
      setError(error.response?.data?.message || 'Error loading attendance report');
    } finally {
      setLoading(false);
    }
  };

  const loadStudentClassAttendanceReport = async () => {
    if (!selectedReportStudent) {
      setError('Please select a student');
      return;
    }

    try {
      setLoading(true);
      const params = {
        startDate: reportDateRange.startDate,
        endDate: reportDateRange.endDate
      };
      
      if (selectedStudentReportClass) {
        params.classId = selectedStudentReportClass;
      }

      const response = await classesAPI.getStudentClassAttendance(selectedReportStudent, params);
      setStudentClassReportData(response);
      setShowStudentClassReportModal(true);
    } catch (error) {
      console.error('❌ Error loading student class attendance:', error);
      setError(error.response?.data?.message || 'Error loading attendance report');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteClass = async (classItem) => {
    if (!window.confirm(translateLabel('Delete class {name}?', { name: classItem.className }))) return;
    
    setLoading(true);
    try {
      const response = await api.delete(`/classes/${classItem._id}`);
      if (response.data.success) {
        setSuccess('Class deleted successfully!');
        loadClasses();
      } else {
        setError(response.data.message);
      }
    } catch (error) {
      setError('Failed to delete class: ' + error.message);
    } finally {
      setLoading(false);
    }
  };


  const resetForm = () => {
    setAudiencePreview(null);
    setCreateError('');
    setClassForm({
      className: '',
      subject: '',
      description: '',
      ...emptyClassAudience,
      schedule: {
        dayOfWeek: [],
        sessionDates: [],
        startTime: '',
        endTime: '',
        duration: 0,
        room: '',
        building: ''
      },
      academicInfo: {
        academicYear: currentAcademicYear,
        standard: '',
        term: 'annual'
      },
      classTeacher: ''
    });
    setSubDepartments([]);
    setBatches([]);
  };

  const openEditModal = (classData) => {
    setSelectedClass(classData);
    
    // Extract department ID - could be ObjectId or string
    const deptId = classData.department?._id || classData.department || classData.targetDepartment || '';
    
    // Extract schedule - handle both old and new formats
    const schedule = classData.schedule || {};
    const scheduleDayOfWeek = schedule.dayOfWeek || schedule.days || [];
    
    setClassForm({
      className: classData.className || '',
      subject: classData.subject?._id || classData.subject?.name || classData.subject || '',
      description: classData.description || '',
      selectionType: classData.selectionType || 'department',
      targetDepartment: deptId.toString(),
      targetSubDepartments: classData.subDepartments?.map(d => d._id || d) || classData.targetSubDepartments || [],
      targetBatches: classData.batches?.map(b => b._id || b) || classData.targetBatches || [],
      customStudents: classData.customStudents || [],
      schedule: {
        dayOfWeek: Array.isArray(scheduleDayOfWeek) ? scheduleDayOfWeek : [],
        sessionDates: Array.isArray(schedule.sessionDates) ? schedule.sessionDates : undefined,
        startTime: schedule.startTime || schedule.sessionStartTime || '',
        endTime: schedule.endTime || schedule.sessionEndTime || '',
        duration: schedule.duration || 0,
        room: schedule.room || schedule.venue?.room || '',
        building: schedule.building || schedule.venue?.building || ''
      },
      academicInfo: classData.academicInfo || {
        academicYear: '2024-2025',
        standard: '',
        term: 'annual'
      },
      classTeacher: classData.classTeacher?._id || classData.classTeacher || ''
    });
    
    // Load sub-departments and batches if department is set
    if (deptId) {
      loadSubDepartments(deptId.toString());
      loadBatches(deptId.toString());
    }
    
    setShowEditClass(true);
  };

  const getStatusBadge = (status) => {
    const variants = {
      active: 'success',
      inactive: 'secondary',
      completed: 'primary',
      cancelled: 'danger'
    };
    return <Badge bg={variants[status] || 'secondary'}>{status}</Badge>;
  };

  // Check if user can mark attendance for a class
  const canMarkAttendance = (classItem) => {
    if (!classItem) return false;
    const classTeacherId = classItem.classTeacher?._id || classItem.classTeacher;
    return (
      user?.role === ROLES.ADMIN ||
      user?.role === ROLES.COORDINATOR ||
      user?.role === ROLES.PRINCIPAL ||
      user?.role === ROLES.HOD ||
      (isTeacher && (
        classTeacherId === user?.id ||
        classItem.additionalTeachers?.some(link =>
          (link.teacher?._id || link.teacher) === user?.id && link.permissions?.canTakeAttendance !== false
        )
      ))
    );
  };

  // Handle mark attendance button click - simplified
  const handleMarkAttendanceClick = async (classItem) => {
    setSelectedClass(classItem);
    setLoading(true);
    try {
      // Load class details with students
      const classResponse = await api.get(`/classes/${classItem._id}`);
      if (classResponse.data.success) {
        const classData = classResponse.data.data?.class || classResponse.data.data || classItem;
        
        // Get students from class
        let students = [];
        if (classData.students && classData.students.length > 0) {
          students = classData.students
            .filter(s => (s.status === 'active' || !s.status))
            .map(s => {
              const student = s.student || s;
              return {
                _id: student._id || student,
                fullName: student.fullName || student.personalInfo?.fullName || 'Unknown',
                admissionNo: student.admissionNo || student.studentId || 'N/A'
              };
            });
        }
        
        setClassStudents(students);
        
        // Initialize attendance data - default all to 'present' (only for normal type)
        if (students.length > 0) {
          const initialAttendance = {};
          students.forEach(student => {
            initialAttendance[student._id] = 'present';
          });
          setAttendanceData(initialAttendance);
        }
        
        // Reset form
        const today = todayInIndia();
        const dates = classData.schedule?.sessionDates;
        setAttendanceDate(dates ? dates.filter(date => date <= today).at(-1) || '' : today);
        setAttendanceType('normal');
        setTeacherNotes('');
        setExistingAttendance(null);
        setIsEditingAttendance(false);
        
        setShowMarkAttendance(true);
      }
    } catch (error) {
      setError('Failed to load class data: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  // Mark attendance - simplified
  const handleMarkAttendance = async () => {
    if (!selectedClass) return;
    
    setLoading(true);
    try {
      // Prepare attendance data
      const attendanceDataArray = Object.entries(attendanceData).map(([studentId, status]) => ({
        studentId,
        status
      }));
      
      const requestData = {
        classId: selectedClass._id,
        date: attendanceDate,
        attendanceType,
        teacherNotes: teacherNotes || undefined,
        attendanceData: attendanceType === 'normal' ? attendanceDataArray : undefined
      };
      
      const response = await api.post('/class-attendance/mark', requestData);
      
      if (response.data.success) {
        const typeLabel = attendanceType === 'normal' ? 'Normal class' : 
                         attendanceType === 'teacher-leave' ? 'Teacher leave' : 'School holiday';
        const actionLabel = response.data.data?.isUpdate ? 'updated' : 'marked';
        setSuccess(`${typeLabel} attendance ${actionLabel} successfully!`);
        setShowMarkAttendance(false);
        setAttendanceData({});
        setTeacherNotes('');
        setExistingAttendance(null);
        setIsEditingAttendance(false);
        loadClasses();
      } else {
        setError(response.data.message || 'Failed to mark attendance');
      }
    } catch (error) {
      setError('Failed to mark attendance: ' + (error.response?.data?.message || error.message));
    } finally {
      setLoading(false);
    }
  };

  if (loading && classes.length === 0) {
    return (
      <Container className="d-flex justify-content-center align-items-center" style={{ minHeight: '50vh' }}>
        <Spinner animation="border" role="status">
          <span className="visually-hidden">{translateLabel("Loading...")}</span>
        </Spinner>
      </Container>
    );
  }

  return (
    <Container fluid className="academic-page">
      <AcademicHeader title={translateLabel("Classes")} description={isTeacher ? undefined : translateLabel("Manage classes, teacher assignments and weekly schedules.")}>
            {/* View Subjects - Available to all users who can manage classes */}
            {canCreate && (
              <Button 
                variant="outline-info" 
                onClick={async () => {
                  setShowSubjectsListModal(true);
                  // Load all subjects (including inactive) when opening the modal
                  try {
                    setLoading(true);
                    const response = await examsAPI.getSubjects({ includeInactive: true });
                    setSubjects(response.subjects || []);
                  } catch (error) {
                    console.error('Error loading subjects:', error);
                  } finally {
                    setLoading(false);
                  }
                }}
                disabled={loading}
              >
                <BookOpen size={16} aria-hidden="true" />{" " + translateLabel("Subjects")}
              </Button>
            )}
            {/* Add Subject - Available to admins and coordinators */}
            {canCreate && (
              <Button 
                variant="outline-primary" 
                onClick={() => { resetSubjectForm(); setShowSubjectModal(true); }}
                disabled={loading}
              >
                <Plus size={16} aria-hidden="true" />{" " + translateLabel("Add subject")}
              </Button>
            )}
            {/* Create Class - Available to admins, principals, and HODs */}
            {canCreate && (
              <Button variant="primary" onClick={() => { resetForm(); setShowCreateClass(true); }}>
                <Plus size={16} aria-hidden="true" />{" " + translateLabel("Create class")}
              </Button>
            )}
      </AcademicHeader>

      {error && <Alert variant="danger" dismissible onClose={() => setError('')}>{translateLabel(error)}</Alert>}
      {success && <Alert variant="success" dismissible onClose={() => setSuccess('')}>{translateLabel(success)}</Alert>}

      <Tabs activeKey={activeTab} onSelect={setActiveTab} className="mb-4">
        <Tab eventKey="list" title={translateLabel("Class list")}>
          <Card className="filter-panel">
            <Card.Header className="filter-panel-header">
              <Row id="class-filters" className="filter-grid workspace-filter-grid academic-class-filters g-3 align-items-end" data-expanded={showMobileFilters}>
                <Col xs={12} md={6} xl={3} className="workspace-filter-search">
                  <div className="academic-search">
                    <Search size={17} aria-hidden="true" />
                    <Form.Control
                      type="search"
                      aria-label={translateLabel("Search classes")}
                      placeholder={translateLabel("Search classes")}
                      value={filters.search}
                      onChange={(e) => setFilters({...filters, search: e.target.value})}
                    />
                  </div>
                </Col>
                <Col xs="auto" className="workspace-filter-toggle">
                  <Button variant="outline-secondary" size="sm" aria-controls="class-filters" aria-expanded={showMobileFilters}
                    onClick={() => setShowMobileFilters(show => !show)}>
                    {showMobileFilters ? translateLabel("Hide filters") : translateLabel("Filters")}
                  </Button>
                </Col>
                <Col xs={12} sm={6} xl={2}>
                  <Form.Select
                    aria-label={translateLabel("Class subject")}
                    value={filters.subject}
                    onChange={(e) => setFilters({...filters, subject: e.target.value})}
                  >
                    <option value="">{translateLabel("All Subjects")}</option>
                    <option value="Mathematics">{translateLabel("Mathematics")}</option>
                    <option value="Sanskrit">{translateLabel("Sanskrit")}</option>
                    <option value="Vedic Studies">{translateLabel("Vedic Studies")}</option>
                    <option value="Philosophy">{translateLabel("Philosophy")}</option>
                  </Form.Select>
                </Col>
                <Col xs={12} sm={6} xl={2}>
                  <Form.Select
                    aria-label={translateLabel("Class status")}
                    value={filters.status}
                    onChange={(e) => setFilters({...filters, status: e.target.value})}
                  >
                    <option value="active">{translateLabel("Active")}</option>
                    <option value="inactive">{translateLabel("Inactive")}</option>
                    <option value="completed">{translateLabel("Completed")}</option>
                  </Form.Select>
                </Col>
                <Col xs={12} sm={6} xl={3}>
                  <Form.Select
                    aria-label={translateLabel("Academic year")}
                    value={filters.showAllYears === 'true' ? 'all' : filters.academicYear}
                    onChange={(e) => {
                      if (e.target.value === 'all') {
                        setFilters({...filters, showAllYears: 'true', academicYear: ''});
                      } else {
                        setFilters({...filters, showAllYears: 'false', academicYear: e.target.value});
                      }
                    }}
                  >
                    <option value="all">{translateLabel("Show All Years")}</option>
                    {academicYears.map(year => (
                      <option key={year.value} value={year.value}>
                        {year.label || year.value}
                      </option>
                    ))}
                  </Form.Select>
                </Col>
                {user?.role !== ROLES.TEACHER && (
                  <Col xs={12} sm={6} xl={2}>
                    <Form.Check
                      type="checkbox"
                      label={translateLabel("My classes only")}
                      checked={filters.myClasses === 'true'}
                      onChange={(e) => setFilters({...filters, myClasses: e.target.checked ? 'true' : 'false'})}
                      id="my-classes-only" className="class-owner-check"
                    />
                  </Col>
                )}
              </Row>
            </Card.Header>
            <Card.Body>
              {loading ? (
                <div className="text-center">
                  <Spinner animation="border" size="sm" />{" " + translateLabel("Loading classes...")}
                </div>
              ) : classes.length === 0 ? (
                <AcademicEmpty icon={BookOpen} title={translateLabel("No matching classes")}>{translateLabel("Try another subject, year or status.")}</AcademicEmpty>
              ) : (
                <Table responsive hover className="mobile-record-table mb-0">
                  <thead>
                    <tr>
                      <th>{translateLabel("Class Name")}</th>
                      <th>{translateLabel("Subject")}</th>
                      <th>{translateLabel("Teacher")}</th>
                      <th>{translateLabel("Students")}</th>
                      <th>{translateLabel("Schedule")}</th>
                      <th>{translateLabel("Status")}</th>
                      <th>{translateLabel("Actions")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {classes.map((classItem) => (
                      <tr key={classItem._id}>
                        <td data-label="Class" data-primary="true">
                          <strong>{classItem.className}</strong>
                          {classItem.description && (
                            <div className="text-muted small">{classItem.description}</div>
                          )}
                        </td>
                        <td data-label="Subject">{classItem.subject}</td>
                        <td data-label="Teacher">
                          {classItem.classTeacher?.personalInfo?.fullName || classItem.classTeacher?.fullName || translateLabel("Not assigned")}
                          {classItem.additionalTeachers?.length > 0 && (
                            <div className="text-muted small">
                              +{classItem.additionalTeachers.length}{" " + translateLabel("more")}
                            </div>
                          )}
                        </td>
                        <td data-label="Students">
                          <Badge bg="info">{classItem.students?.length || 0}{" " + translateLabel("students")}</Badge>
                        </td>
                        <td data-label="Schedule">
                          {(classItem.schedule?.sessionDates?.length || classDays(classItem.schedule).length) > 0 ? (
                            <div>
                              <div>{Array.isArray(classItem.schedule.sessionDates)
                                ? translateLabel('{count} class dates', { count: classItem.schedule.sessionDates.length })
                                : classDays(classItem.schedule).map(day => day.charAt(0).toUpperCase() + day.slice(1, 3)).join(', ')}</div>
                              <div className="text-muted small">
                                {classItem.schedule.startTime || classItem.schedule.sessionStartTime || ''} - {classItem.schedule.endTime || classItem.schedule.sessionEndTime || ''}
                              </div>
                            </div>
                          ) : (
                            <span className="text-muted">{translateLabel("Not scheduled")}</span>
                          )}
                        </td>
                        <td data-label="Status">{getStatusBadge(classItem.status)}</td>
                        <td data-label="Actions">
                          <Dropdown className="class-record-actions">
                            <Dropdown.Toggle variant="outline-secondary" size="sm">
                              {translateLabel("Actions")}
                            </Dropdown.Toggle>
                            <Dropdown.Menu align="end" popperConfig={{ strategy: 'fixed' }}>
                              <Dropdown.Item onClick={async () => {
                                setLoading(true);
                                try {
                                  // Fetch full class details with populated students
                                  const response = await api.get(`/classes/${classItem._id}`);
                                  if (response.data.success) {
                                    setSelectedClass(response.data.data?.class || response.data.data || classItem);
                                    setShowClassDetails(true);
                                  } else {
                                    setError('Failed to load class details');
                                  }
                                } catch (error) {
                                  setError('Failed to load class details: ' + error.message);
                                  // Fallback to using classItem if fetch fails
                                setSelectedClass(classItem);
                                setShowClassDetails(true);
                                } finally {
                                  setLoading(false);
                                }
                              }}>
                                {translateLabel("View Details")}
                              </Dropdown.Item>
                              {canMarkAttendance(classItem) && (
                                <>
                                  <Dropdown.Item onClick={() => handleMarkAttendanceClick(classItem)}>
                                    {translateLabel("Mark Attendance")}
                                  </Dropdown.Item>
                                  <Dropdown.Divider />
                                </>
                              )}
                              {(user?.role === ROLES.ADMIN || user?.role === ROLES.PRINCIPAL || 
                                user?.role === ROLES.HOD) && (
                                <>
                                  <Dropdown.Item onClick={() => openEditModal(classItem)}>
                                    {translateLabel("Edit Class")}
                                  </Dropdown.Item>
                                  <Dropdown.Divider />
                                  <Dropdown.Item 
                                    className="text-danger"
                                    onClick={() => handleDeleteClass(classItem)}
                                  >
                                    {translateLabel("Delete Class")}
                                  </Dropdown.Item>
                                </>
                              )}
                            </Dropdown.Menu>
                          </Dropdown>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              )}
            </Card.Body>
          </Card>
        </Tab>

        <Tab eventKey="schedule" title={translateLabel("Weekly schedule")}>
          <Card>
            <Card.Header>{translateLabel("Weekly schedule · Current class selection")}</Card.Header>
            <Card.Body>
              {loading ? <Spinner size="sm" role="status" /> : <ClassWeek classes={classes} />}
            </Card.Body>
          </Card>
        </Tab>

        <Tab eventKey="attendance-reports" title={translateLabel("Reports")}>
          <Card>
            <Card.Header>
              <h5 className="mb-0">{translateLabel("Class Attendance Reports")}</h5>
            </Card.Header>
            <Card.Body>
              <Row className="g-3">
                {/* Per Class Attendance Report */}
                <Col md={6}>
                  <Card className="h-100">
                    <Card.Body>
                      <h6 className="mb-3">{translateLabel("Per Class Attendance Report")}</h6>
                      <Form.Group className="mb-3">
                        <Form.Label>{translateLabel("Select Class *")}</Form.Label>
                        <Form.Select
                          value={selectedReportClass}
                          onChange={(e) => setSelectedReportClass(e.target.value)}
                        >
                          <option value="">{translateLabel("Select a class")}</option>
                          {classes.map(classItem => (
                            <option key={classItem._id} value={classItem._id}>
                              {classItem.className} - {classItem.subject?.name || translateLabel("N/A")}
                            </option>
                          ))}
                        </Form.Select>
                      </Form.Group>
                      <Form.Group className="mb-3">
                        <Form.Label>{translateLabel("Start Date")}</Form.Label>
                        <Form.Control
                          type="date"
                          value={reportDateRange.startDate}
                          onChange={(e) => setReportDateRange(prev => ({ ...prev, startDate: e.target.value }))}
                        />
                      </Form.Group>
                      <Form.Group className="mb-3">
                        <Form.Label>{translateLabel("End Date")}</Form.Label>
                        <Form.Control
                          type="date"
                          value={reportDateRange.endDate}
                          onChange={(e) => setReportDateRange(prev => ({ ...prev, endDate: e.target.value }))}
                        />
                      </Form.Group>
                      <Button
                        variant="primary"
                        onClick={loadPerClassAttendanceReport}
                        disabled={loading || !selectedReportClass}
                        className="w-100"
                      >
                        {loading ? <Spinner animation="border" size="sm" /> : translateLabel("Generate Report")}
                      </Button>
                    </Card.Body>
                  </Card>
                </Col>

                {/* All Classes Attendance by Date */}
                <Col md={6}>
                  <Card className="h-100">
                    <Card.Body>
                      <h6 className="mb-3">{translateLabel("All Classes Attendance by Date")}</h6>
                      <Form.Group className="mb-3">
                        <Form.Label>{translateLabel("Select Date *")}</Form.Label>
                        <Form.Control
                          type="date"
                          value={selectedReportDate}
                          onChange={(e) => setSelectedReportDate(e.target.value)}
                        />
                      </Form.Group>
                      <p className="text-muted small">
                        {translateLabel("View attendance for all classes on a specific date")}
                      </p>
                      <Button
                        variant="success"
                        onClick={loadAllClassesDateReport}
                        disabled={loading || !selectedReportDate}
                        className="w-100"
                      >
                        {loading ? <Spinner animation="border" size="sm" /> : translateLabel("Generate Report")}
                      </Button>
                    </Card.Body>
                  </Card>
                </Col>

                {/* Per Student Class Attendance Report */}
                <Col md={12}>
                  <Card className="h-100">
                    <Card.Body>
                      <h6 className="mb-3">{translateLabel("Per Student Class Attendance Report")}</h6>
                      <Row>
                        <Col md={4}>
                          <Form.Group className="mb-3">
                            <Form.Label>{translateLabel("Select Student *")}</Form.Label>
                            <Form.Select
                              value={selectedReportStudent}
                              onChange={(e) => setSelectedReportStudent(e.target.value)}
                            >
                              <option value="">{translateLabel("Select a student")}</option>
                              {students.map(student => (
                                <option key={student._id} value={student._id}>
                                  {student.fullName} ({student.admissionNo})
                                </option>
                              ))}
                            </Form.Select>
                          </Form.Group>
                        </Col>
                        <Col md={4}>
                          <Form.Group className="mb-3">
                            <Form.Label>{translateLabel("Select Class (Optional)")}</Form.Label>
                            <Form.Select
                              value={selectedStudentReportClass}
                              onChange={(e) => setSelectedStudentReportClass(e.target.value)}
                            >
                              <option value="">{translateLabel("All Classes")}</option>
                              {classes.map(classItem => (
                                <option key={classItem._id} value={classItem._id}>
                                  {classItem.className} - {classItem.subject?.name || translateLabel("N/A")}
                                </option>
                              ))}
                            </Form.Select>
                          </Form.Group>
                        </Col>
                        <Col md={2}>
                          <Form.Group className="mb-3">
                            <Form.Label>{translateLabel("Start Date")}</Form.Label>
                            <Form.Control
                              type="date"
                              value={reportDateRange.startDate}
                              onChange={(e) => setReportDateRange(prev => ({ ...prev, startDate: e.target.value }))}
                            />
                          </Form.Group>
                        </Col>
                        <Col md={2}>
                          <Form.Group className="mb-3">
                            <Form.Label>{translateLabel("End Date")}</Form.Label>
                            <Form.Control
                              type="date"
                              value={reportDateRange.endDate}
                              onChange={(e) => setReportDateRange(prev => ({ ...prev, endDate: e.target.value }))}
                            />
                          </Form.Group>
                        </Col>
                      </Row>
                      <Button
                        variant="warning"
                        onClick={loadStudentClassAttendanceReport}
                        disabled={loading || !selectedReportStudent}
                        className="w-100"
                      >
                        {loading ? <Spinner animation="border" size="sm" /> : translateLabel("Generate Report")}
                      </Button>
                    </Card.Body>
                  </Card>
                </Col>
              </Row>
            </Card.Body>
          </Card>
        </Tab>
      </Tabs>

      {/* Create Class Modal */}
      <Modal show={showCreateClass} onHide={() => setShowCreateClass(false)} size="xl" fullscreen="sm-down">
        <Modal.Header closeLabel={translateLabel("Close")} closeButton>
          <Modal.Title>{translateLabel("Create New Class")}</Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleCreateClass}>
          <Modal.Body>
            <Row>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>{translateLabel("Class Name *")}</Form.Label>
                  <Form.Control
                    type="text"
                    value={classForm.className}
                    onChange={(e) => setClassForm({...classForm, className: e.target.value})}
                    placeholder={translateLabel("e.g. Advanced Sanskrit, Vedic Studies Level 1")}
                    required
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>{translateLabel("Subject *")}</Form.Label>
                  {subjects.length > 0 ? (
                    <>
                  <Form.Select
                    name="subject"
                    value={classForm.subject}
                    onChange={(e) => {
                      if (e.target.value === '__custom__') {
                        setClassForm({...classForm, subject: '__custom__'});
                      } else {
                        handleClassFormChange(e);
                      }
                    }}
                    required
                  >
                    <option value="">{translateLabel("Select Subject")}</option>
                    {subjects.map(subject => (
                      <option key={subject._id} value={subject.name}>
                            {subject.name} {subject.code ? `(${subject.code})` : ''} {subject.category ? `- ${subject.category}` : ''}
                      </option>
                    ))}
                    <option value="__custom__">{translateLabel("+ Add Custom Subject")}</option>
                  </Form.Select>
                  {classForm.subject === '__custom__' && (
                    <Form.Control
                      type="text"
                      className="mt-2"
                      placeholder={translateLabel("Enter custom subject name")}
                          value={classForm.subject === '__custom__' ? '' : classForm.subject}
                      onChange={(e) => setClassForm({...classForm, subject: e.target.value})}
                          required
                        />
                      )}
                    </>
                  ) : (
                    <Form.Control
                      type="text"
                      value={classForm.subject}
                      onChange={(e) => setClassForm({...classForm, subject: e.target.value})}
                      placeholder={translateLabel("Enter subject name")}
                      required
                    />
                  )}
                  <Form.Text className="text-muted">
                    {subjects.length === 0 && translateLabel("No subjects found. Enter a custom subject name.")}
                  </Form.Text>
                </Form.Group>
              </Col>
            </Row>

            <Form.Group className="mb-3">
              <Form.Label>{translateLabel("Description")}</Form.Label>
              <Form.Control
                as="textarea"
                rows={3}
                value={classForm.description}
                onChange={(e) => setClassForm({...classForm, description: e.target.value})}
              />
            </Form.Group>

            <Row>
              <Col md={4}>
                <Form.Group className="mb-3">
                  <Form.Label>{translateLabel("Academic Year *")}</Form.Label>
                  <Form.Select
                    name="academicInfo.academicYear"
                    value={classForm.academicInfo.academicYear}
                    onChange={handleClassFormChange}
                    required
                  >
                    <option value="">{translateLabel("Select Academic Year")}</option>
                    {academicYears.map(year => (
                      <option key={year.value} value={year.value}>
                        {translateLabel(year.label)}
                      </option>
                    ))}
                  </Form.Select>
                </Form.Group>
              </Col>
              <Col md={4}>
                <Form.Group className="mb-3">
                  <Form.Label>{translateLabel("Standard")}</Form.Label>
                  <Form.Select
                    name="academicInfo.standard"
                    value={classForm.academicInfo.standard}
                    onChange={handleClassFormChange}
                  >
                    <option value="">{translateLabel("Select Standard (Optional)")}</option>
                    {STANDARD_OPTIONS.map(standard => (
                      <option key={standard} value={standard}>
                        {standard}
                      </option>
                    ))}
                  </Form.Select>
                </Form.Group>
              </Col>
            </Row>

            <hr />
            <h6 className="mb-3">{translateLabel("Schedule & Timing")}</h6>
            <ClassDatePicker dates={classForm.schedule.sessionDates || []} onChange={setClassDates} />
            
            <Row>
              <Col md={4}>
                <Form.Group className="mb-3">
                  <Form.Label>{translateLabel("Start Time *")}</Form.Label>
                  <Form.Control
                    type="time"
                    name="schedule.startTime"
                    value={classForm.schedule.startTime}
                    onChange={(e) => {
                      handleClassFormChange(e);
                      // Calculate duration
                      const startTime = e.target.value;
                      const endTime = classForm.schedule.endTime;
                      if (startTime && endTime) {
                        const [sh, sm] = startTime.split(':').map(Number);
                        const [eh, em] = endTime.split(':').map(Number);
                        const duration = (eh * 60 + em) - (sh * 60 + sm);
                        setClassForm(prev => ({
                          ...prev,
                          schedule: {...prev.schedule, duration: duration > 0 ? duration : 0}
                        }));
                      }
                    }}
                    required
                  />
                </Form.Group>
              </Col>
              <Col md={4}>
                <Form.Group className="mb-3">
                  <Form.Label>{translateLabel("End Time *")}</Form.Label>
                  <Form.Control
                    type="time"
                    name="schedule.endTime"
                    value={classForm.schedule.endTime}
                    onChange={(e) => {
                      handleClassFormChange(e);
                      // Calculate duration
                      const endTime = e.target.value;
                      const startTime = classForm.schedule.startTime;
                      if (startTime && endTime) {
                        const [sh, sm] = startTime.split(':').map(Number);
                        const [eh, em] = endTime.split(':').map(Number);
                        const duration = (eh * 60 + em) - (sh * 60 + sm);
                        setClassForm(prev => ({
                          ...prev,
                          schedule: {...prev.schedule, duration: duration > 0 ? duration : 0}
                        }));
                      }
                    }}
                    required
                  />
                </Form.Group>
              </Col>
              <Col md={4}>
                <Form.Group className="mb-3">
                  <Form.Label>{translateLabel("Duration (minutes)")}</Form.Label>
                  <Form.Control
                    type="number"
                    value={classForm.schedule.duration || ''}
                    readOnly
                    className="bg-light"
                  />
                </Form.Group>
              </Col>
            </Row>

            <hr />
            <h6 className="mb-3">{translateLabel("Venue")}</h6>
            <Row>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>{translateLabel("Room / Hall")}</Form.Label>
                  <Form.Control
                    type="text"
                    name="schedule.room"
                    value={classForm.schedule.room}
                    onChange={handleClassFormChange}
                    placeholder={translateLabel("e.g. Room 101, Hall A")}
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>{translateLabel("Building")}</Form.Label>
                  <Form.Control
                    type="text"
                    name="schedule.building"
                    value={classForm.schedule.building}
                    onChange={handleClassFormChange}
                    placeholder={translateLabel("e.g. Main Building, Block A")}
                  />
                </Form.Group>
              </Col>
            </Row>
            
            <hr />
            <h6 className="mb-3">{translateLabel("Student Selection")}</h6>
            {createError && <Alert variant="danger">{translateLabel(createError)}</Alert>}
            <div className="selection-mode-grid mb-3">
              {audienceModes.map(([mode, label, detail]) => (
                <button type="button" key={mode}
                  aria-pressed={classForm.selectionType === mode}
                  className={`selection-mode-card ${classForm.selectionType === mode ? 'selected' : ''}`}
                  onClick={() => setClassForm(previous => ({ ...previous, ...emptyClassAudience, selectionType: mode }))}>
                  <strong>{translateLabel(label)}</strong>
                  <span>{translateLabel(detail)}</span>
                </button>
              ))}
            </div>

            {classForm.selectionType === 'department' && (
              <OptionTileGrid items={[{ value: '__all__', name: 'All Vedas' }, ...departments]}
                selected={classForm.targetDepartments} onToggle={id => toggleAudienceOption('targetDepartments', id)}
                getLabel={item => translateLabel(item.name)} />
            )}
            {['departmentStandard', 'subDepartment', 'batch'].includes(classForm.selectionType) && (
              <Form.Group className="mb-3" controlId="class-audience-veda">
                <Form.Label>{translateLabel("Veda")}</Form.Label>
                <Form.Select value={classForm.targetDepartment} onChange={event => {
                  const selected = event.target.value;
                  setClassForm(previous => ({
                    ...previous, targetDepartment: selected, targetSubDepartments: [], targetBatches: []
                  }));
                }}>
                  <option value="">{translateLabel("Select Veda")}</option>
                  {departments.map(dept => <option key={dept._id} value={dept._id}>{dept.name}</option>)}
                </Form.Select>
              </Form.Group>
            )}
            {classForm.selectionType === 'departmentStandard' && (
              <Form.Group className="mb-3" controlId="class-audience-standard">
                <Form.Label>{translateLabel("Standard")}</Form.Label>
                <Form.Select value={classForm.targetDepartmentStandard}
                  onChange={event => setAudienceField('targetDepartmentStandard', event.target.value)}>
                  <option value="">{translateLabel("Select Standard")}</option>
                  {STANDARD_OPTIONS.map(standard => <option key={standard}>{standard}</option>)}
                </Form.Select>
              </Form.Group>
            )}
            {classForm.selectionType === 'subDepartment' && classForm.targetDepartment && (
              <OptionTileGrid items={subDepartments} selected={classForm.targetSubDepartments}
                onToggle={id => toggleAudienceOption('targetSubDepartments', id)} getLabel={item => item.name} />
            )}
            {classForm.selectionType === 'batch' && classForm.targetDepartment && (
              <OptionTileGrid items={batches} selected={classForm.targetBatches}
                onToggle={id => toggleAudienceOption('targetBatches', id)}
                getLabel={item => item.name} getMeta={item => item.academicYear} />
            )}
            {classForm.selectionType === 'standard' && (
              <OptionTileGrid items={STANDARD_OPTIONS.map(standard => ({ value: standard, name: standard }))}
                selected={classForm.targetStandards} onToggle={value => toggleAudienceOption('targetStandards', value)}
                getLabel={item => item.name} />
            )}
            {classForm.selectionType === 'custom' && (
              <CustomAudienceBuilder description="Mix Veda, Shakha, Batch, Standard, and manually selected students in one class."
                departments={departments}
                customAudienceRules={classForm.audienceCriteria}
                customStudents={classForm.customStudents}
                onRulesChange={rules => setAudienceField('audienceCriteria', rules)}
                onStudentsChange={students => setAudienceField('customStudents', students)} />
            )}
            <Card className="exam-audience-preview mt-3">
              <Card.Body>
                <Button variant="outline-primary" type="button" disabled={previewLoading} onClick={previewClassAudience}>
                  {translateLabel(previewLoading ? 'Checking...' : 'Preview Students')}
                </Button>
                {currentPreview?.error && <p role="alert" className="text-danger mt-2 mb-0">{translateLabel(currentPreview.error)}</p>}
                {currentPreview?.success && (
                  <div className="exam-preview-results" role="status">
                    <div className="exam-preview-count">
                      <strong>{currentPreview.totalStudents}</strong><span>{translateLabel("students matched")}</span>
                    </div>
                    {currentPreview.students.length > 0 && <div className="exam-preview-list">
                      {currentPreview.students.map(student => (
                        <div className="exam-preview-student" key={student._id}>
                          <strong>{student.fullName}</strong><small>{student.admissionNo}</small>
                        </div>
                      ))}
                    </div>}
                  </div>
                )}
              </Card.Body>
            </Card>

            <hr />
            <h6 className="mb-3">{translateLabel("Teacher Assignment")}</h6>
            <Form.Group className="mb-3">
              <Form.Label>{translateLabel("Class Teacher *")}</Form.Label>
              <Form.Select
                name="classTeacher"
                value={classForm.classTeacher || (user?.role === ROLES.TEACHER ? user.id : '')}
                onChange={handleClassFormChange}
                required
                disabled={user?.role === ROLES.TEACHER}
              >
                <option value="">{translateLabel("Select Teacher")}</option>
                {teachers.map(teacher => {
                  const teacherId = teacher.user?._id || teacher.user || teacher._id || teacher.id;
                  const teacherName = teacher.user?.fullName || teacher.fullName || teacher.personalInfo?.fullName || teacher.email;
                  return (
                    <option key={teacherId} value={teacherId}>
                      {teacherName}
                    </option>
                  );
                })}
              </Form.Select>
              <Form.Text className="text-muted">
                {user?.role === ROLES.TEACHER 
                  ? translateLabel("You will be assigned as the class teacher.")
                  : translateLabel("The main teacher responsible for this class. They can take attendance and manage the class.")}
              </Form.Text>
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setShowCreateClass(false)}>
              {translateLabel("Cancel")}
            </Button>
            <Button variant="primary" type="submit" disabled={loading}>
              {loading ? translateLabel("Creating...") : translateLabel("Create Class")}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* Edit Class Modal */}
      <Modal show={showEditClass} onHide={() => setShowEditClass(false)} size="lg">
        <Modal.Header closeLabel={translateLabel("Close")} closeButton>
          <Modal.Title>{translateLabel("Edit Class")}</Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleUpdateClass}>
          <Modal.Body>
            <Row>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>{translateLabel("Class Name *")}</Form.Label>
                  <Form.Control
                    type="text"
                    name="className"
                    value={classForm.className}
                    onChange={handleClassFormChange}
                    placeholder={translateLabel("e.g. Advanced Sanskrit, Vedic Studies Level 1")}
                    required
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>{translateLabel("Subject *")}</Form.Label>
                  {subjects.length > 0 ? (
                    <>
                      <Form.Select
                        name="subject"
                        value={classForm.subject}
                        onChange={(e) => {
                          if (e.target.value === '__custom__') {
                            setClassForm({...classForm, subject: '__custom__'});
                          } else {
                            handleClassFormChange(e);
                          }
                        }}
                        required
                      >
                        <option value="">{translateLabel("Select Subject")}</option>
                        {subjects.map(subject => (
                          <option key={subject._id} value={subject.name}>
                            {subject.name} {subject.code ? `(${subject.code})` : ''} {subject.category ? `- ${subject.category}` : ''}
                          </option>
                        ))}
                        <option value="__custom__">{translateLabel("+ Add Custom Subject")}</option>
                      </Form.Select>
                      {classForm.subject === '__custom__' && (
                  <Form.Control
                    type="text"
                          className="mt-2"
                          placeholder={translateLabel("Enter custom subject name")}
                          value={classForm.subject === '__custom__' ? '' : classForm.subject}
                    onChange={(e) => setClassForm({...classForm, subject: e.target.value})}
                    required
                  />
                      )}
                    </>
                  ) : (
                    <Form.Control
                      type="text"
                      name="subject"
                      value={classForm.subject}
                      onChange={handleClassFormChange}
                      placeholder={translateLabel("Enter subject name")}
                      required
                    />
                  )}
                  <Form.Text className="text-muted">
                    {subjects.length === 0 && translateLabel("No subjects found. Enter a custom subject name.")}
                  </Form.Text>
                </Form.Group>
              </Col>
            </Row>

            <Form.Group className="mb-3">
              <Form.Label>{translateLabel("Description")}</Form.Label>
              <Form.Control
                as="textarea"
                rows={3}
                name="description"
                value={classForm.description}
                onChange={handleClassFormChange}
              />
            </Form.Group>

            <Row>
              <Col md={4}>
                <Form.Group className="mb-3">
                  <Form.Label>{translateLabel("Academic Year *")}</Form.Label>
              <Form.Select
                    name="academicInfo.academicYear"
                    value={classForm.academicInfo.academicYear}
                    onChange={handleClassFormChange}
                    required
                  >
                    <option value="">{translateLabel("Select Academic Year")}</option>
                    {academicYears.map(year => (
                      <option key={year.value} value={year.value}>
                        {translateLabel(year.label)}
                      </option>
                ))}
              </Form.Select>
                </Form.Group>
            </Col>
              <Col md={4}>
                <Form.Group className="mb-3">
                  <Form.Label>{translateLabel("Standard")}</Form.Label>
              <Form.Select
                    name="academicInfo.standard"
                    value={classForm.academicInfo.standard}
                    onChange={handleClassFormChange}
                  >
                    <option value="">{translateLabel("Select Standard (Optional)")}</option>
                    {STANDARD_OPTIONS.map(standard => (
                      <option key={standard} value={standard}>
                        {standard}
                      </option>
                  ))}
              </Form.Select>
                </Form.Group>
            </Col>
          </Row>

            <hr />
            <h6 className="mb-3">{translateLabel("Schedule & Timing")}</h6>
            {Array.isArray(classForm.schedule.sessionDates) ? (
              <ClassDatePicker dates={classForm.schedule.sessionDates} onChange={setClassDates} />
            ) : (
              <>
                <Form.Group className="mb-3">
                  <Form.Label>{translateLabel("Days of Week *")}</Form.Label>
                  <div className="d-flex flex-wrap gap-2">
                    {weekdays.map(day => (
                    <Form.Check
                        key={day}
                      type="checkbox"
                        id={`edit-day-${day}`}
                        label={day.charAt(0).toUpperCase() + day.slice(1)}
                        checked={classForm.schedule.dayOfWeek.includes(day)}
                        value={day}
                        name="dayOfWeek"
                        onChange={handleClassFormChange}
                      />
                    ))}
                  </div>
                </Form.Group>
                <Button type="button" variant="outline-primary" className="mb-3" onClick={() => {
                  if (window.confirm(translateLabel("Replace the weekly schedule with selected calendar dates?"))) setClassDates([]);
                }}>{translateLabel("Use calendar dates")}</Button>
              </>
            )}
            
            <Row>
              <Col md={4}>
                <Form.Group className="mb-3">
                  <Form.Label>{translateLabel("Start Time *")}</Form.Label>
                  <Form.Control
                    type="time"
                    name="schedule.startTime"
                    value={classForm.schedule.startTime}
                    onChange={(e) => {
                      handleClassFormChange(e);
                      // Calculate duration
                      const startTime = e.target.value;
                      const endTime = classForm.schedule.endTime;
                      if (startTime && endTime) {
                        const [sh, sm] = startTime.split(':').map(Number);
                        const [eh, em] = endTime.split(':').map(Number);
                        const duration = (eh * 60 + em) - (sh * 60 + sm);
                        setClassForm(prev => ({
                          ...prev,
                          schedule: {...prev.schedule, duration: duration > 0 ? duration : 0}
                        }));
                      }
                    }}
                    required
                  />
                </Form.Group>
              </Col>
              <Col md={4}>
                <Form.Group className="mb-3">
                  <Form.Label>{translateLabel("End Time *")}</Form.Label>
                  <Form.Control
                    type="time"
                    name="schedule.endTime"
                    value={classForm.schedule.endTime}
                  onChange={(e) => {
                      handleClassFormChange(e);
                      // Calculate duration
                      const endTime = e.target.value;
                      const startTime = classForm.schedule.startTime;
                      if (startTime && endTime) {
                        const [sh, sm] = startTime.split(':').map(Number);
                        const [eh, em] = endTime.split(':').map(Number);
                        const duration = (eh * 60 + em) - (sh * 60 + sm);
                        setClassForm(prev => ({
                          ...prev,
                          schedule: {...prev.schedule, duration: duration > 0 ? duration : 0}
                        }));
                      }
                    }}
                    required
                  />
                </Form.Group>
              </Col>
              <Col md={4}>
                <Form.Group className="mb-3">
                  <Form.Label>{translateLabel("Duration (minutes)")}</Form.Label>
                  <Form.Control
                    type="number"
                    value={classForm.schedule.duration || ''}
                    readOnly
                    className="bg-light"
                  />
                </Form.Group>
              </Col>
            </Row>

            <hr />
            <h6 className="mb-3">{translateLabel("Venue")}</h6>
            <Row>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>{translateLabel("Room / Hall")}</Form.Label>
                  <Form.Control
                    type="text"
                    name="schedule.room"
                    value={classForm.schedule.room}
                    onChange={handleClassFormChange}
                    placeholder={translateLabel("e.g. Room 101, Hall A")}
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>{translateLabel("Building")}</Form.Label>
                  <Form.Control
                    type="text"
                    name="schedule.building"
                    value={classForm.schedule.building}
                    onChange={handleClassFormChange}
                    placeholder={translateLabel("e.g. Main Building, Block A")}
                  />
                </Form.Group>
              </Col>
            </Row>
            
            <hr />
            <h6 className="mb-3">{translateLabel("Student Selection")}</h6>
            <Form.Group className="mb-3">
              <Form.Label>{translateLabel("Selection Type *")}</Form.Label>
              <Form.Select
                name="selectionType"
                value={classForm.selectionType}
                onChange={handleClassFormChange}
                required
              >
                <option value="department">{translateLabel("Entire Department")}</option>
                <option value="subDepartment">{translateLabel("Sub-Department(s)")}</option>
                <option value="batch">{translateLabel("Batch(es)")}</option>
                <option value="custom">{translateLabel("Custom Student Selection")}</option>
              </Form.Select>
            </Form.Group>

            {classForm.selectionType === 'department' && (
              <Form.Group className="mb-3">
                <Form.Label>{translateLabel("Department *")}</Form.Label>
                <Form.Select
                  name="targetDepartment"
                  value={classForm.targetDepartment}
                  onChange={handleClassFormChange}
                  required
                >
                  <option value="">{translateLabel("Select Department")}</option>
                  {departments.map(dept => (
                    <option key={dept._id} value={dept._id}>
                      {dept.name} ({dept.code})
                    </option>
                  ))}
                </Form.Select>
              </Form.Group>
            )}

            {classForm.selectionType === 'subDepartment' && (
              <>
                <Form.Group className="mb-3">
                  <Form.Label>{translateLabel("Department *")}</Form.Label>
                  <Form.Select
                    name="targetDepartment"
                    value={classForm.targetDepartment}
                    onChange={handleClassFormChange}
                    required
                  >
                    <option value="">{translateLabel("Select Department")}</option>
                    {departments.map(dept => (
                      <option key={dept._id} value={dept._id}>
                        {dept.name} ({dept.code})
                      </option>
                    ))}
                  </Form.Select>
                </Form.Group>
                <Form.Group className="mb-3">
                  <TouchMultiSelect label={translateLabel("Shakhas *")} value={classForm.targetSubDepartments} disabled={!classForm.targetDepartment}
                    onChange={selected => setClassForm(previous => ({ ...previous, targetSubDepartments: selected }))}>
                    {subDepartments.map(subDept => (
                      <option key={subDept._id} value={subDept._id}>
                        {subDept.name} ({subDept.code})
                      </option>
                    ))}
                  </TouchMultiSelect>
                </Form.Group>
              </>
            )}

            {classForm.selectionType === 'batch' && (
              <>
                <Form.Group className="mb-3">
                  <Form.Label>{translateLabel("Department *")}</Form.Label>
                  <Form.Select
                    name="targetDepartment"
                    value={classForm.targetDepartment}
                    onChange={handleClassFormChange}
                    required
                  >
                    <option value="">{translateLabel("Select Department")}</option>
                    {departments.map(dept => (
                      <option key={dept._id} value={dept._id}>
                        {dept.name} ({dept.code})
                      </option>
                    ))}
                  </Form.Select>
                </Form.Group>
                <Form.Group className="mb-3">
                  <TouchMultiSelect label={translateLabel("Batches *")} value={classForm.targetBatches} disabled={!classForm.targetDepartment}
                    onChange={selected => setClassForm(previous => ({ ...previous, targetBatches: selected }))}>
                    {batches.map(batch => (
                      <option key={batch._id} value={batch._id}>
                        {batch.name} ({batch.code}) - {batch.academicYear}
                      </option>
                    ))}
                  </TouchMultiSelect>
                </Form.Group>
              </>
            )}

            {classForm.selectionType === 'custom' && (
              <Form.Group className="mb-3">
                <Form.Label>{translateLabel("Custom Students")}</Form.Label>
                <Form.Control
                  as="textarea"
                  rows={3}
                  placeholder={translateLabel("Custom student selection will be implemented with a student picker component")}
                  disabled
                />
                <Form.Text className="text-muted">
                  {translateLabel("Custom student selection feature coming soon")}
                </Form.Text>
              </Form.Group>
            )}

            <hr />
            <h6 className="mb-3">{translateLabel("Teacher Assignment")}</h6>
            <Form.Group className="mb-3">
              <Form.Label>{translateLabel("Class Teacher *")}</Form.Label>
              <Form.Select
                name="classTeacher"
                value={classForm.classTeacher || (user?.role === ROLES.TEACHER ? user.id : '')}
                onChange={handleClassFormChange}
                required
                disabled={user?.role === ROLES.TEACHER}
              >
                <option value="">{translateLabel("Select Teacher")}</option>
                {teachers.map(teacher => {
                  const teacherId = teacher._id || teacher.user?._id || teacher.id;
                  const teacherName = teacher.user?.fullName || teacher.fullName || teacher.personalInfo?.fullName || teacher.email;
                  return (
                    <option key={teacherId} value={teacherId}>
                      {teacherName}
                    </option>
                  );
                })}
              </Form.Select>
              <Form.Text className="text-muted">
                {user?.role === ROLES.TEACHER 
                  ? translateLabel("You will be assigned as the class teacher.")
                  : translateLabel("The main teacher responsible for this class. They can take attendance and manage the class.")}
              </Form.Text>
            </Form.Group>
        </Modal.Body>
        <Modal.Footer>
            <Button variant="secondary" onClick={() => setShowEditClass(false)}>
            {translateLabel("Cancel")}
          </Button>
            <Button variant="primary" type="submit" disabled={loading}>
              {loading ? translateLabel("Updating...") : translateLabel("Update Class")}
          </Button>
        </Modal.Footer>
        </Form>
      </Modal>


      {/* Class Details Modal */}
      <Modal show={showClassDetails} onHide={() => setShowClassDetails(false)} size="lg">
        <Modal.Header closeLabel={translateLabel("Close")} closeButton>
          <Modal.Title>{selectedClass?.className}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {selectedClass && (
            <div>
              <Row>
                <Col md={6}>
                  <h6>{translateLabel("Class Information")}</h6>
                  <p><strong>{translateLabel("Subject:")}</strong> {selectedClass.subject}</p>
                  <p><strong>{translateLabel("Description:")}</strong> {selectedClass.description || translateLabel("No description")}</p>
                  <p><strong>{translateLabel("Status:")}</strong> {getStatusBadge(selectedClass.status)}</p>
                  <p><strong>{translateLabel("Academic Year:")}</strong> {selectedClass.academicInfo?.academicYear}</p>
                </Col>
                <Col md={6}>
                  <h6>{translateLabel("Schedule")}</h6>
                  {selectedClass.schedule?.startTime || selectedClass.schedule?.sessionStartTime ? (
                    <div>
                      <p><strong>{translateLabel("Time:")}</strong> {selectedClass.schedule.startTime || selectedClass.schedule.sessionStartTime} - {selectedClass.schedule.endTime || selectedClass.schedule.sessionEndTime}</p>
                      {!Array.isArray(selectedClass.schedule.sessionDates) &&
                        <p><strong>{translateLabel("Days:")}</strong> {classDays(selectedClass.schedule).join(', ') || translateLabel("Not set")}</p>}
                      <p><strong>{translateLabel("Room:")}</strong> {selectedClass.schedule.room || selectedClass.schedule.venue?.room || translateLabel("Not set")}</p>
                      <p><strong>{translateLabel("Building:")}</strong> {selectedClass.schedule.building || selectedClass.schedule.venue?.building || translateLabel("Not set")}</p>
                    </div>
                  ) : (
                    <p className="text-muted">{translateLabel("No schedule set")}</p>
                  )}
                  {Array.isArray(selectedClass.schedule?.sessionDates) && <ClassScheduleDates dates={selectedClass.schedule.sessionDates} />}
                </Col>
              </Row>
              
              <hr />
              
              <h6>{translateLabel("Students (")}{selectedClass.students?.length || 0})</h6>
              {selectedClass.students?.length > 0 ? (
                <ListGroup>
                  {selectedClass.students.slice(0, 10).map((studentInfo, index) => {
                    const student = studentInfo.student || studentInfo;
                    const studentName = student?.fullName || 
                                       student?.personalInfo?.fullName || 
                                       (typeof student === 'object' && student !== null ? 'Unknown Student' : 'Unknown Student');
                    const admissionNo = student?.admissionNo || 
                                      student?.studentId || 
                                      (studentInfo?.admissionNo || studentInfo?.studentId || 'N/A');
                    
                    return (
                      <ListGroup.Item key={student?._id || studentInfo?.student?._id || index} className="d-flex justify-content-between">
                        <span>{studentName}</span>
                        <Badge bg="secondary">{admissionNo}</Badge>
                    </ListGroup.Item>
                    );
                  })}
                  {selectedClass.students.length > 10 && (
                    <ListGroup.Item className="text-center text-muted">
                      {translateLabel("... and") + " "}{selectedClass.students.length - 10}{" " + translateLabel("more students")}
                    </ListGroup.Item>
                  )}
                </ListGroup>
              ) : (
                <p className="text-muted">{translateLabel("No students enrolled")}</p>
              )}
            </div>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowClassDetails(false)}>
            {translateLabel("Close")}
          </Button>
        </Modal.Footer>
      </Modal>

      {/* Mark Attendance Modal - Simplified */}
      <Modal show={showMarkAttendance} onHide={() => setShowMarkAttendance(false)} size="lg">
        <Modal.Header closeLabel={translateLabel("Close")} closeButton>
          <Modal.Title>
            {isEditingAttendance ? translateLabel("Edit Attendance") : translateLabel("Mark Attendance")} - {selectedClass?.className}
          </Modal.Title>
        </Modal.Header>
        <Form onSubmit={(e) => { e.preventDefault(); handleMarkAttendance(); }}>
          <Modal.Body>
            {isEditingAttendance && (
              <Alert variant="warning" className="mb-3">
                <strong>{translateLabel("Editing Existing Attendance:")}</strong>{" " + translateLabel("Attendance for this date already exists. Changes will update the existing record.")}
              </Alert>
            )}
            <Alert variant="info" className="mb-3">
              <strong>{translateLabel("Class:")}</strong> {selectedClass?.className} |
              <strong className="ms-2">{translateLabel("Students:")}</strong> {classStudents.length}
            </Alert>

            <Row>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>{translateLabel("Date *")}</Form.Label>
                  <Form.Control
                    type="date"
                    value={attendanceDate}
                    onChange={async (e) => {
                      const selectedDate = e.target.value;
                      setAttendanceDate(selectedDate);
                      
                      // Check if attendance already exists for this date
                      if (selectedDate && selectedClass?._id) {
                        try {
                          console.log('🔍 Checking for existing attendance on date:', selectedDate);
                          const checkResponse = await api.get(`/class-attendance/class/${selectedClass._id}`, {
                            params: {
                              startDate: selectedDate,
                              endDate: selectedDate,
                              limit: 1
                            }
                          });
                          console.log('📡 API Response:', checkResponse.data);
                          
                          if (checkResponse.data.success && checkResponse.data.data?.attendance?.length > 0) {
                            const existing = checkResponse.data.data.attendance[0];
                            console.log('🔍 ===== LOADING EXISTING ATTENDANCE (FRONTEND) =====');
                            console.log('Date:', selectedDate);
                            console.log('📊 Existing record:', existing);
                            console.log('👥 Students in existing record:', existing.attendance?.length || 0);
                            
                            setExistingAttendance(existing);
                            setIsEditingAttendance(true);
                            
                            // Load existing data
                            if (existing.sessionStatus === 'completed') {
                              setAttendanceType('normal');
                              // Load student attendance
                              const existingAttendanceData = {};
                              if (existing.attendance && existing.attendance.length > 0) {
                                console.log('📝 Loading attendance statuses:');
                                existing.attendance.forEach(att => {
                                  const studentId = att.student?._id || att.student;
                                  if (studentId) {
                                    existingAttendanceData[studentId] = att.status || 'absent';
                                    console.log(`  - Student ${att.student?.fullName || studentId}: ${att.status}`);
                                  }
                                });
                              }
                              console.log('📊 Loaded attendance data:', existingAttendanceData);
                              console.log('📊 Status counts:', {
                                present: Object.values(existingAttendanceData).filter(s => s === 'present').length,
                                absent: Object.values(existingAttendanceData).filter(s => s === 'absent').length,
                                late: Object.values(existingAttendanceData).filter(s => s === 'late').length
                              });
                              
                              // Fill in missing students as absent
                              classStudents.forEach(student => {
                                if (!existingAttendanceData[student._id]) {
                                  existingAttendanceData[student._id] = 'absent';
                                  console.log(`  - Student ${student.fullName} (${student._id}) not in existing data, setting to absent`);
                                }
                              });
                              console.log('📊 Final attendance data after filling missing:', existingAttendanceData);
                              setAttendanceData(existingAttendanceData);
                            } else if (existing.sessionStatus === 'teacher-leave') {
                              setAttendanceType('teacher-leave');
                              setAttendanceData({});
                            } else if (existing.sessionStatus === 'holiday') {
                              setAttendanceType('school-holiday');
                              setAttendanceData({});
                            }
                            
                            setTeacherNotes(existing.sessionNotes?.teacherNotes || '');
                            setSuccess('Found existing attendance for this date. You can edit it.');
                          } else {
                            setExistingAttendance(null);
                            setIsEditingAttendance(false);
                            // Reset to defaults
                            const initialAttendance = {};
                            classStudents.forEach(student => {
                              initialAttendance[student._id] = 'present';
                            });
                            setAttendanceData(initialAttendance);
                            setAttendanceType('normal');
                            setTeacherNotes('');
                          }
                        } catch (error) {
                          console.log('Could not check existing attendance:', error);
                          setExistingAttendance(null);
                          setIsEditingAttendance(false);
                        }
                      }
                    }}
                    required
                    max={todayInIndia()}
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>{translateLabel("Attendance Type *")}</Form.Label>
                  <Form.Select
                    value={attendanceType}
                    onChange={(e) => {
                      setAttendanceType(e.target.value);
                      // Reset attendance data when changing type
                      if (e.target.value !== 'normal') {
                        setAttendanceData({});
                      } else {
                        // Re-initialize for normal type
                        const initialAttendance = {};
                        classStudents.forEach(student => {
                          initialAttendance[student._id] = 'present';
                        });
                        setAttendanceData(initialAttendance);
                      }
                    }}
                    required
                  >
                    <option value="normal">{translateLabel("Normal Class")}</option>
                    {!isTeacher && <>
                      <option value="teacher-leave">{translateLabel("Teacher on Leave")}</option>
                      <option value="school-holiday">{translateLabel("School Holiday")}</option>
                    </>}
                  </Form.Select>
                  <Form.Text className="text-muted">
                    {attendanceType === 'teacher-leave' && translateLabel("This day will NOT count in class conducted count")}
                    {attendanceType === 'school-holiday' && translateLabel("This day will NOT count in class conducted count")}
                    {attendanceType === 'normal' && translateLabel("Mark individual student attendance")}
                  </Form.Text>
                </Form.Group>
              </Col>
            </Row>

            {attendanceType === 'normal' && classStudents.length > 0 && (
              <>
                <hr />
                <div className="mb-3">
                  <div className="d-flex justify-content-between align-items-center mb-2">
                    <h6>{translateLabel("Student Attendance")}</h6>
                    <div>
                      <Button
                        type="button"
                        variant="outline-success"
                        size="sm"
                        className="me-2"
                        onClick={() => {
                          const allPresent = {};
                          classStudents.forEach(student => {
                            allPresent[student._id] = 'present';
                          });
                          setAttendanceData(allPresent);
                        }}
                      >
                        {translateLabel("Mark All Present")}
                      </Button>
                      <Button
                        type="button"
                        variant="outline-danger"
                        size="sm"
                        onClick={() => {
                          const allAbsent = {};
                          classStudents.forEach(student => {
                            allAbsent[student._id] = 'absent';
                          });
                          setAttendanceData(allAbsent);
                        }}
                      >
                        {translateLabel("Mark All Absent")}
                      </Button>
                    </div>
                  </div>
                  <div className="class-attendance-roster">
                    <Table striped hover size="sm" className="mobile-record-table">
                      <thead>
                        <tr>
                          <th>{translateLabel("Student")}</th>
                          <th>{translateLabel("Admission No")}</th>
                          <th>{translateLabel("Status")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {classStudents.map((student) => (
                          <tr key={student._id}>
                            <td data-primary="true"><strong>{student.fullName}</strong></td>
                            <td data-label="Admission">{student.admissionNo}</td>
                            <td data-label="Status">
                              <Form.Select
                                aria-label={translateLabel("Class status for {0}", { 0: student.fullName })}
                                size="sm"
                                value={attendanceData[student._id] || 'present'}
                                onChange={(e) => {
                                  setAttendanceData({
                                    ...attendanceData,
                                    [student._id]: e.target.value
                                  });
                                }}
                                required
                              >
                                <option value="present">{translateLabel("Present")}</option>
                                <option value="absent">{translateLabel("Absent")}</option>
                                <option value="late">{translateLabel("⏰ Late")}</option>
                              </Form.Select>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </Table>
                  </div>
                </div>

                <div className="mb-3">
                  <Badge bg="success" className="me-2">
                    {translateLabel("Present:") + " "}{Object.values(attendanceData).filter(s => s === 'present').length}
                  </Badge>
                  <Badge bg="danger" className="me-2">
                    {translateLabel("Absent:") + " "}{Object.values(attendanceData).filter(s => s === 'absent').length}
                  </Badge>
                  <Badge bg="warning">
                    {translateLabel("Late:") + " "}{Object.values(attendanceData).filter(s => s === 'late').length}
                  </Badge>
                </div>
              </>
            )}

            {!isTeacher && <>
              <hr />
              <Form.Group className="mb-3">
                <Form.Label>{translateLabel("Teacher Notes")}</Form.Label>
                <Form.Control
                  as="textarea"
                  rows={3}
                  value={teacherNotes}
                  onChange={(e) => setTeacherNotes(e.target.value)}
                  placeholder={translateLabel("Add notes about today's class (optional)")}
                />
                <Form.Text className="text-muted">
                  {translateLabel("Teacher can add notes about the class, topics covered, or any observations")}
                </Form.Text>
              </Form.Group>
            </>}
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setShowMarkAttendance(false)}>
              {translateLabel("Cancel")}
            </Button>
            <Button
              variant="primary"
              type="submit"
              disabled={loading || (attendanceType === 'normal' && Object.keys(attendanceData).length === 0)}
            >
              {loading ? (
                <>
                  <Spinner size="sm" className="me-2" />
                  {translateLabel("Marking...")}
                </>
              ) : (
                translateLabel("Save Attendance")
              )}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* Create Subject Modal */}
      <Modal show={showSubjectModal} onHide={() => setShowSubjectModal(false)}>
        <Modal.Header closeLabel={translateLabel("Close")} closeButton>
          <Modal.Title>{translateLabel("Add New Subject")}</Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleSubjectSubmit}>
          <Modal.Body>
            <Row>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>{translateLabel("Subject Name *")}</Form.Label>
                  <Form.Control
                    type="text"
                    name="name"
                    value={subjectFormData.name}
                    onChange={handleSubjectFormChange}
                    required
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>{translateLabel("Subject Code *")}</Form.Label>
                  <Form.Control
                    type="text"
                    name="code"
                    value={subjectFormData.code}
                    onChange={handleSubjectFormChange}
                    required
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>{translateLabel("Category")}</Form.Label>
                  <Form.Select
                    name="category"
                    value={subjectFormData.category}
                    onChange={handleSubjectFormChange}
                  >
                    <option value="theory">{translateLabel("Theory")}</option>
                    <option value="practical">{translateLabel("Practical")}</option>
                    <option value="core">{translateLabel("Core")}</option>
                    <option value="elective">{translateLabel("Elective")}</option>
                  </Form.Select>
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>{translateLabel("Credits")}</Form.Label>
                  <Form.Control
                    type="number"
                    name="credits"
                    value={subjectFormData.credits}
                    onChange={handleSubjectFormChange}
                    min="1"
                  />
                </Form.Group>
              </Col>
              <Col md={12}>
                <Form.Group className="mb-3">
                  <Form.Label>{translateLabel("Description")}</Form.Label>
                  <Form.Control
                    as="textarea"
                    rows={3}
                    name="description"
                    value={subjectFormData.description}
                    onChange={handleSubjectFormChange}
                  />
                </Form.Group>
              </Col>
            </Row>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setShowSubjectModal(false)}>
              {translateLabel("Cancel")}
            </Button>
            <Button variant="primary" type="submit" disabled={loading}>
              {loading ? (
                <>
                  <Spinner animation="border" size="sm" className="me-2" />
                  {translateLabel("Creating...")}
                </>
              ) : (
                translateLabel("Create Subject")
              )}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* View Subjects Modal */}
      <Modal show={showSubjectsListModal} onHide={() => setShowSubjectsListModal(false)} size="lg">
        <Modal.Header closeLabel={translateLabel("Close")} closeButton>
          <Modal.Title>{translateLabel("All Subjects")}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {loading && (
            <div className="text-center py-4">
              <Spinner animation="border" variant="primary" />
            </div>
          )}
          {!loading && subjects.length === 0 ? (
            <div className="text-center py-4">
              <p className="text-muted">{translateLabel("No subjects found. Create your first subject!")}</p>
            </div>
          ) : (
            <div className="table-responsive">
              <Table striped hover>
                <thead>
                  <tr>
                    <th>{translateLabel("Name")}</th>
                    <th>{translateLabel("Code")}</th>
                    <th>{translateLabel("Category")}</th>
                    <th>{translateLabel("Credits")}</th>
                    <th>{translateLabel("Actions")}</th>
                  </tr>
                </thead>
                <tbody>
                  {subjects.map(subject => (
                    <tr key={subject._id} className={!subject.isActive ? 'opacity-50' : ''}>
                      <td>
                        {subject.name}
                        {!subject.isActive && (
                          <Badge bg="secondary" className="ms-2">{translateLabel("Inactive")}</Badge>
                        )}
                      </td>
                      <td>
                        <Badge bg="info">{subject.code}</Badge>
                      </td>
                      <td>
                        <Badge bg="secondary">{subject.category || translateLabel("N/A")}</Badge>
                      </td>
                      <td>{subject.credits || translateLabel("N/A")}</td>
                      <td>
                        {canDelete && subject.isActive && (
                          <Button
                            variant="danger"
                            size="sm"
                            onClick={() => handleDeleteSubject(subject._id)}
                            disabled={loading}
                          >
                            {translateLabel("Delete")}
                          </Button>
                        )}
                        {!subject.isActive && (
                          <span className="text-muted text-sm">{translateLabel("Deleted")}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowSubjectsListModal(false)}>
            {translateLabel("Close")}
          </Button>
          {canCreate && (
            <Button 
              variant="primary" 
              onClick={() => {
                setShowSubjectsListModal(false);
                resetSubjectForm();
                setShowSubjectModal(true);
              }}
            >
              {translateLabel("Add New Subject")}
            </Button>
          )}
        </Modal.Footer>
      </Modal>

      {/* Per Class Attendance Report Modal */}
      <Modal show={showPerClassReportModal} onHide={() => setShowPerClassReportModal(false)} size="xl">
        <Modal.Header closeLabel={translateLabel("Close")} closeButton>
          <Modal.Title>{translateLabel("Per Class Attendance Report")}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {loading ? (
            <div className="text-center py-4">
              <Spinner animation="border" variant="primary" />
            </div>
          ) : perClassReportData ? (
            <div>
              <h6 className="mb-3">
                {classes.find(c => c._id === selectedReportClass)?.className || translateLabel("Class")} -
                {reportDateRange.startDate && reportDateRange.endDate 
                  ? translateLabel(" {0} to {1}", { 0: reportDateRange.startDate, 1: reportDateRange.endDate })
                  : reportDateRange.startDate 
                  ? ` ${reportDateRange.startDate}`
                  : translateLabel(" All Time")}
              </h6>
              {perClassReportData.data?.sessions?.length > 0 ? (
                <div className="table-responsive">
                  <Table striped hover>
                    <thead>
                      <tr>
                        <th>{translateLabel("Date")}</th>
                        <th>{translateLabel("Status")}</th>
                        <th>{translateLabel("Total Students")}</th>
                        <th>{translateLabel("Present")}</th>
                        <th>{translateLabel("Absent")}</th>
                        <th>{translateLabel("Late")}</th>
                        <th>{translateLabel("Attendance %")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {perClassReportData.data.sessions.map((session, idx) => {
                        const presentCount = session.attendance?.filter(a => a.status === 'present').length || 0;
                        const absentCount = session.attendance?.filter(a => a.status === 'absent').length || 0;
                        const lateCount = session.attendance?.filter(a => a.status === 'late').length || 0;
                        const total = session.attendance?.length || 0;
                        const attendancePercent = total > 0 ? Math.round(((presentCount + lateCount) / total) * 100) : 0;
                        
                        return (
                          <tr key={session._id || idx}>
                            <td>{new Date(session.sessionDate).toLocaleDateString()}</td>
                            <td><Badge bg={session.sessionStatus === 'completed' ? 'success' : 'warning'}>{session.sessionStatus}</Badge></td>
                            <td>{total}</td>
                            <td><Badge bg="success">{presentCount}</Badge></td>
                            <td><Badge bg="danger">{absentCount}</Badge></td>
                            <td><Badge bg="warning">{lateCount}</Badge></td>
                            <td><Badge bg={attendancePercent >= 75 ? 'success' : attendancePercent >= 50 ? 'warning' : 'danger'}>{attendancePercent}%</Badge></td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </Table>
                </div>
              ) : (
                <div className="text-center py-4">
                  <p className="text-muted">{translateLabel("No attendance records found for the selected period.")}</p>
                </div>
              )}
            </div>
          ) : null}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowPerClassReportModal(false)}>
            {translateLabel("Close")}
          </Button>
        </Modal.Footer>
      </Modal>

      {/* All Classes Attendance by Date Modal */}
      <Modal show={showAllClassesDateReportModal} onHide={() => setShowAllClassesDateReportModal(false)} size="xl">
        <Modal.Header closeLabel={translateLabel("Close")} closeButton>
          <Modal.Title>{translateLabel("All Classes Attendance -") + " "}{selectedReportDate}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {loading ? (
            <div className="text-center py-4">
              <Spinner animation="border" variant="primary" />
            </div>
          ) : allClassesDateReportData && allClassesDateReportData.length > 0 ? (
            <div className="table-responsive">
              <Table striped hover>
                <thead>
                  <tr>
                    <th>{translateLabel("Class Name")}</th>
                    <th>{translateLabel("Subject")}</th>
                    <th>{translateLabel("Sessions")}</th>
                    <th>{translateLabel("Total Students")}</th>
                    <th>{translateLabel("Avg Attendance %")}</th>
                  </tr>
                </thead>
                <tbody>
                  {allClassesDateReportData.map((item, idx) => {
                    const sessions = item.attendance?.data?.sessions || [];
                    let totalStudents = 0;
                    let totalPresent = 0;
                    
                    sessions.forEach(session => {
                      const present = session.attendance?.filter(a => a.status === 'present' || a.status === 'late').length || 0;
                      const total = session.attendance?.length || 0;
                      totalStudents += total;
                      totalPresent += present;
                    });
                    
                    const avgAttendance = totalStudents > 0 ? Math.round((totalPresent / totalStudents) * 100) : 0;
                    
                    return (
                      <tr key={item.class._id || idx}>
                        <td>{item.class.className}</td>
                        <td>{item.class.subject?.name || translateLabel("N/A")}</td>
                        <td><Badge bg="info">{sessions.length}</Badge></td>
                        <td>{totalStudents}</td>
                        <td>
                          <Badge bg={avgAttendance >= 75 ? 'success' : avgAttendance >= 50 ? 'warning' : 'danger'}>
                            {avgAttendance}%
                          </Badge>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </Table>
            </div>
          ) : (
            <div className="text-center py-4">
              <p className="text-muted">{translateLabel("No attendance records found for the selected date.")}</p>
            </div>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowAllClassesDateReportModal(false)}>
            {translateLabel("Close")}
          </Button>
        </Modal.Footer>
      </Modal>

      {/* Per Student Class Attendance Report Modal */}
      <Modal show={showStudentClassReportModal} onHide={() => setShowStudentClassReportModal(false)} size="xl">
        <Modal.Header closeLabel={translateLabel("Close")} closeButton>
          <Modal.Title>{translateLabel("Student Class Attendance Report")}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {loading ? (
            <div className="text-center py-4">
              <Spinner animation="border" variant="primary" />
            </div>
          ) : studentClassReportData ? (
            <div>
              <h6 className="mb-3">
                {students.find(s => s._id === selectedReportStudent)?.fullName || translateLabel("Student")} -
                {selectedStudentReportClass 
                  ? ` ${classes.find(c => c._id === selectedStudentReportClass)?.className || 'Selected Class'}`
                  : translateLabel(" All Classes")}
                {reportDateRange.startDate && reportDateRange.endDate 
                  ? translateLabel(" ({0} to {1})", { 0: reportDateRange.startDate, 1: reportDateRange.endDate })
                  : ''}
              </h6>
              {studentClassReportData.data?.attendanceRecords?.length > 0 ? (
                <>
                  {studentClassReportData.data.statistics && (
                    <Card className="mb-3">
                      <Card.Body>
                        <Row>
                          <Col md={3}>
                            <strong>{translateLabel("Total Sessions:")}</strong> {studentClassReportData.data.statistics.totalSessions || 0}
                          </Col>
                          <Col md={3}>
                            <strong>{translateLabel("Present:")}</strong> <Badge bg="success">{studentClassReportData.data.statistics.presentCount || 0}</Badge>
                          </Col>
                          <Col md={3}>
                            <strong>{translateLabel("Absent:")}</strong> <Badge bg="danger">{studentClassReportData.data.statistics.absentCount || 0}</Badge>
                          </Col>
                          <Col md={3}>
                            <strong>{translateLabel("Attendance %:")}</strong>
                            <Badge bg={studentClassReportData.data.statistics.attendancePercentage >= 75 ? 'success' : studentClassReportData.data.statistics.attendancePercentage >= 50 ? 'warning' : 'danger'}>
                              {studentClassReportData.data.statistics.attendancePercentage || 0}%
                            </Badge>
                          </Col>
                        </Row>
                      </Card.Body>
                    </Card>
                  )}
                  <div className="table-responsive">
                    <Table striped hover>
                      <thead>
                        <tr>
                          <th>{translateLabel("Date")}</th>
                          <th>{translateLabel("Class")}</th>
                          <th>{translateLabel("Subject")}</th>
                          <th>{translateLabel("Status")}</th>
                          <th>{translateLabel("Conducted By")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {studentClassReportData.data.attendanceRecords.map((record, idx) => {
                          const studentAttendance = record.attendance?.find(a => 
                            a.student?.toString() === selectedReportStudent || a.student?._id?.toString() === selectedReportStudent
                          );
                          
                          return (
                            <tr key={record._id || idx}>
                              <td>{new Date(record.sessionDate).toLocaleDateString()}</td>
                              <td>{record.subjectClass?.className || translateLabel("N/A")}</td>
                              <td>{record.subjectClass?.subject?.name || translateLabel("N/A")}</td>
                              <td>
                                <Badge bg={
                                  studentAttendance?.status === 'present' ? 'success' :
                                  studentAttendance?.status === 'late' ? 'warning' :
                                  studentAttendance?.status === 'absent' ? 'danger' : 'secondary'
                                }>
                                  {studentAttendance?.status || translateLabel("N/A")}
                                </Badge>
                              </td>
                              <td>{record.conductedBy?.fullName || translateLabel("N/A")}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </Table>
                  </div>
                </>
              ) : (
                <div className="text-center py-4">
                  <p className="text-muted">{translateLabel("No attendance records found for the selected student and period.")}</p>
                </div>
              )}
            </div>
          ) : null}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowStudentClassReportModal(false)}>
            {translateLabel("Close")}
          </Button>
        </Modal.Footer>
      </Modal>
    </Container>
  );
};

export default ClassManagement;
