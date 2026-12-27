import { useLanguage as usePageLanguage } from '../i18n/language';
import { ArrowDown, ArrowUp, ArrowUpDown, Download, Eye, FileUp, Upload, Pencil, Plus, RefreshCw, Search, SlidersHorizontal, Trash2, Users } from 'lucide-react';
import './people.css';
import TouchMultiSelect from '../components/TouchMultiSelect';
import { downloadProfilePdf } from '../api/studentProfile';
import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Container, Row, Col, Card, Button, Form, Table, Modal,
  Alert, Spinner, Tabs, Tab, Pagination
} from 'react-bootstrap';
import { useDropzone } from 'react-dropzone';
import * as XLSX from 'xlsx';
import { useAuth } from '../store/auth';
import { ROLES } from '../utils/roles';
import studentsAPI from '../api/students';
import academicAPI from '../api/academic';

// Standard options for dropdowns
const STANDARD_OPTIONS = [
  'Pratham 1st Year',
  'Pratham 2nd Year',
  'Pratham 3rd Year',
  'Pravesh 1st Year',
  'Pravesh 2nd Year',
  'Moola 1st Year',
  'Moola 2nd Year',
  'B.A. 1st Year',
  'B.A. 2nd Year',
  'B.A. 3rd Year',
  'M.A. 1st Year',
  'M.A. 2nd Year'
];

const StudentManagement = () => {
  const { t: translateLabel } = usePageLanguage();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [students, setStudents] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [subDepartments, setSubDepartments] = useState([]);
  const [batches, setBatches] = useState([]);
  const [pagination, setPagination] = useState({});
  const [message, setMessage] = useState({ type: '', text: '' });
  const studentRequest = useRef(0);

  // Form states
  const [showModal, setShowModal] = useState(false);
  const [editingStudent, setEditingStudent] = useState(null);
  const [formData, setFormData] = useState({
    admissionNo: '',
    fullName: '',
    dateOfBirth: '',
    bloodGroup: '',
    gender: '',
    phone: '',
    email: '',
    address: '',
    fatherName: '',
    motherName: '',
    guardianPhone: '',
    guardianEmail: '',
    department: '',
    subDepartments: [],
    batches: [],
    admittedToStandard: '',
    currentStandard: '',
    dateOfAdmission: '',
    shaakha: '',
    gothra: '',
    status: 'active',
    remarks: '',
    aadhaarNumber: '',
    panNumber: '',
    bankDetails: { bankName: '', bankAddress: '', accountNumber: '', ifscCode: '', accountHolderName: '' }
  });

  // Filter states
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [filters, setFilters] = useState({
    search: '',
    department: '',
    subDepartment: '',
    batch: '',
    status: 'active',
    page: 1,
    limit: 20
  });
  const [showLeftout, setShowLeftout] = useState(false);

  // Sorting states
  const [sortConfig, setSortConfig] = useState({
    key: 'admissionNo',
    direction: 'asc' // 'asc' or 'desc'
  });

  // Bulk upload states
  const [showBulkUploadModal, setShowBulkUploadModal] = useState(false);
  const [bulkUploadData, setBulkUploadData] = useState('');
  const [bulkUploadFile, setBulkUploadFile] = useState(null);
  const [uploadProgress, setUploadProgress] = useState(null);

  // Check permissions
  const canManage = [ROLES.ADMIN, ROLES.COORDINATOR, ROLES.PRINCIPAL].includes(user?.role);
  const canCreate = [ROLES.ADMIN, ROLES.COORDINATOR, ROLES.PRINCIPAL].includes(user?.role);
  const canDelete = [ROLES.ADMIN, ROLES.COORDINATOR].includes(user?.role);

  // Load initial data
  useEffect(() => {
    loadInitialData();
  }, []);

  // Load students when filters, showLeftout, or sortConfig changes
  useEffect(() => {
    const timer = setTimeout(loadStudents, filters.search ? 250 : 0);
    return () => {
      clearTimeout(timer);
      studentRequest.current += 1;
    };
  }, [filters, showLeftout, sortConfig]);

  const loadInitialData = async () => {
    try {
      const departmentsRes = await academicAPI.getDepartments();
      setDepartments(departmentsRes.departments || []);
    } catch (error) {
      console.error('❌ Error loading initial data:', error);
      setMessage({
        type: 'danger',
        text: 'Error loading data. Please refresh the page.'
      });
    }
  };

  const loadStudents = async () => {
    const requestId = ++studentRequest.current;
    try {
      setLoading(true);
      // Build query params with includeLeftout flag and sorting
      const queryParams = {
        ...filters,
        includeLeftout: showLeftout ? 'true' : 'false',
        sortBy: sortConfig.key || 'admissionNo',
        sortOrder: sortConfig.direction || 'asc'
      };
      const response = await studentsAPI.getStudents(queryParams);
      if (requestId !== studentRequest.current) return;
      setStudents(response.students || []);
      setPagination({
        currentPage: response.pagination?.currentPage || 1,
        totalPages: response.pagination?.totalPages || 1,
        totalStudents: response.pagination?.totalStudents || 0
      });
    } catch (error) {
      if (requestId !== studentRequest.current) return;
      console.error('❌ Error loading students:', error);
      console.error('❌ Error details:', error.response?.data);
      setMessage({
        type: 'danger',
        text: 'Error loading students: ' + (error.response?.data?.message || error.message)
      });
    } finally {
      if (requestId === studentRequest.current) setLoading(false);
    }
  };

  // Handle column sorting - triggers backend sort
  const handleSort = (key) => {
    let direction = 'asc';
    if (sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
    // Reset to page 1 when sorting changes
    setFilters(prev => ({ ...prev, page: 1 }));
  };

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

  // File upload dropzone
  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept: {
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
      'application/vnd.ms-excel': ['.xls'],
      'text/csv': ['.csv'],
      'application/json': ['.json']
    },
    onDrop: (acceptedFiles) => {
      if (acceptedFiles.length > 0) {
        handleFileUpload(acceptedFiles[0]);
      }
    },
    multiple: false
  });

  // Handle file upload
  const handleFileUpload = async (file) => {
    try {
      setBulkUploadFile(file);
      const fileExtension = file.name.split('.').pop().toLowerCase();
      
      if (fileExtension === 'json') {
        // Handle JSON file
        const reader = new FileReader();
        reader.onload = (e) => {
          try {
            const jsonData = JSON.parse(e.target.result);
            const studentsArray = Array.isArray(jsonData) ? jsonData : jsonData.students || [];
            setBulkUploadData(JSON.stringify(studentsArray, null, 2));
          } catch (error) {
            setMessage({ type: 'danger', text: 'Invalid JSON file format' });
          }
        };
        reader.readAsText(file);
      } else if (['xlsx', 'xls', 'csv'].includes(fileExtension)) {
        // Handle Excel/CSV file
        const reader = new FileReader();
        reader.onload = (e) => {
          try {
            const data = new Uint8Array(e.target.result);
            const workbook = XLSX.read(data, { type: 'array' });
            const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
            const jsonData = XLSX.utils.sheet_to_json(firstSheet);
            
            // Convert Excel data to student format - handle all column name variations
            const studentsArray = jsonData.map(row => ({
              admissionNo: row['Admission no'] || row['Admission No'] || row['admissionNo'] || row['AdmissionNo'] || '',
              fullName: row['Full Name'] || row['fullName'] || row['FullName'] || row['Name'] || '',
              dateOfBirth: row['DOB'] || row['Date of Birth'] || row['dateOfBirth'] || row['DateOfBirth'] || '',
              gender: row['Gender'] || row['gender'] || 'Male',
              bloodGroup: row['Blood Group'] || row['bloodGroup'] || row['BloodGroup'] || '',
              phone: row['Telephone / Mobile No'] || row['Phone'] || row['phone'] || '',
              email: row['Email'] || row['email'] || '',
              address: row['Present Address'] || row['Address'] || row['address'] || '',
              fatherName: row['Father Name'] || row['fatherName'] || row['FatherName'] || '',
              motherName: row['Mother Name'] || row['motherName'] || row['MotherName'] || '',
              guardianPhone: row['Telephone / Mobile No'] || row['Guardian Phone'] || row['guardianPhone'] || row['GuardianPhone'] || '',
              guardianEmail: row['Guardian Email'] || row['guardianEmail'] || row['GuardianEmail'] || row['Parent Email'] || row['parentEmail'] || row['ParentEmail'] || '',
              department: row['Department'] || row['department'] || '',
              admittedToStandard: row['Admitted to Standard'] || row['Admitted To Standard'] || row['admittedToStandard'] || '',
              currentStandard: row['Current Standard'] || row['currentStandard'] || '',
              shaakha: row['Shaakha'] || row['shaakha'] || '',
              gothra: row['Gothra'] || row['gothra'] || '',
              remarks: row['Remarks'] || row['remarks'] || ''
            }));
            
            setBulkUploadData(JSON.stringify(studentsArray, null, 2));
          } catch (error) {
            setMessage({ type: 'danger', text: 'Error reading Excel file: ' + error.message });
          }
        };
        reader.readAsArrayBuffer(file);
      }
    } catch (error) {
      console.error('❌ Error handling file upload:', error);
      setMessage({ type: 'danger', text: 'Error processing file' });
    }
  };

  // Handle bulk upload submission
  const handleBulkUpload = async () => {
    try {
      setLoading(true);
      setUploadProgress({ total: 0, success: 0, errors: [] });
      
      let studentsData = [];
      
      if (bulkUploadData) {
        // Use parsed data (from file upload or JSON input)
        try {
          studentsData = JSON.parse(bulkUploadData);
        } catch (error) {
          setMessage({ type: 'danger', text: 'Invalid JSON format. Please check your data.' });
          return;
        }
      } else {
        setMessage({ type: 'danger', text: 'Please provide student data (upload a file or enter JSON)' });
        return;
      }

      if (!Array.isArray(studentsData) || studentsData.length === 0) {
        setMessage({ type: 'danger', text: 'Invalid student data format. Expected an array of students.' });
        return;
      }

      const response = await studentsAPI.bulkUploadStudents(studentsData);
      
      setUploadProgress({
        total: response.results?.total || studentsData.length,
        success: response.results?.success?.length || 0,
        errors: response.results?.errors || []
      });

      if (response.results?.success?.length > 0) {
        setMessage({ 
          type: 'success', 
          text: `Successfully uploaded ${response.results.success.length} students!` 
        });
        setShowBulkUploadModal(false);
        setBulkUploadData('');
        setBulkUploadFile(null);
        await loadStudents();
      }

      if (response.results?.errors?.length > 0) {
        setMessage({ 
          type: 'warning', 
          text: `${response.results.success.length} students uploaded, but ${response.results.errors.length} had errors. Check console for details.` 
        });
        console.error('Upload errors:', response.results.errors);
      }

    } catch (error) {
      console.error('❌ Error in bulk upload:', error);
      setMessage({
        type: 'danger',
        text: error.response?.data?.message || 'Error uploading students'
      });
    } finally {
      setLoading(false);
    }
  };

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFilters(prev => ({
      ...prev,
      [name]: value,
      page: 1 // Reset to first page when filters change
    }));

    // Load sub-departments and batches when department filter changes
    if (name === 'department') {
      loadSubDepartments(value);
      loadBatches(value);
      setFilters(prev => ({
        ...prev,
        subDepartment: '',
        batch: ''
      }));
    }

    if (name === 'subDepartment') {
      loadBatches(filters.department, value);
      setFilters(prev => ({
        ...prev,
        batch: ''
      }));
    }
  };

  const handleFormChange = (e) => {
    const { name, value, type, checked } = e.target;
    
    if (name === 'subDepartments' || name === 'batches') {
      // Handle multiple select
      const selectedOptions = Array.from(e.target.selectedOptions, option => option.value);
      setFormData(prev => ({
        ...prev,
        [name]: selectedOptions
      }));
    } else if (name.startsWith('bankDetails.')) {
      // Handle nested bank details fields
      const field = name.split('.')[1];
      setFormData(prev => ({
        ...prev,
        bankDetails: {
          ...prev.bankDetails,
          [field]: value
        }
      }));
    } else {
      setFormData(prev => ({
        ...prev,
        [name]: type === 'checkbox' ? checked : value
      }));
    }

    // Load sub-departments and batches when department changes
    if (name === 'department') {
      loadSubDepartments(value);
      loadBatches(value);
      setFormData(prev => ({
        ...prev,
        subDepartments: [],
        batches: []
      }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    try {
      setLoading(true);
      
      console.log('💾 Saving student with data:', formData);
      console.log('📝 Bank/ID fields:', {
        aadhaarNumber: formData.aadhaarNumber,
        panNumber: formData.panNumber,
        bankDetails: formData.bankDetails
      });
      
      if (editingStudent) {
        const response = await studentsAPI.updateStudent(editingStudent._id, formData);
        console.log('✅ Update response:', response);
        setMessage({ type: 'success', text: 'Student updated successfully!' });
      } else {
        const response = await studentsAPI.createStudent(formData);
        console.log('✅ Create response:', response);
        setMessage({ type: 'success', text: 'Student created successfully!' });
      }
      
      setShowModal(false);
      resetForm();
      // Reload students immediately
      await loadStudents();
    } catch (error) {
      console.error('❌ Error saving student:', error);
      setMessage({
        type: 'danger',
        text: error.response?.data?.message || 'Error saving student'
      });
    } finally {
      setLoading(false);
    }
  };

  const handleViewProfile = (student) => {
    navigate(`/students/${student._id}/profile`);
  };

  const handleEdit = (student) => {
    setEditingStudent(student);
    setFormData({
      admissionNo: student.admissionNo || '',
      fullName: student.fullName || '',
      dateOfBirth: student.dateOfBirth ? student.dateOfBirth.split('T')[0] : '',
      bloodGroup: student.bloodGroup || '',
      gender: student.gender || '',
      phone: student.phone || '',
      email: student.email || '',
      address: student.address || '',
      fatherName: student.fatherName || '',
      motherName: student.motherName || '',
      guardianPhone: student.guardianPhone || '',
      guardianEmail: student.guardianEmail || '',
      department: student.department?._id || '',
      subDepartments: student.subDepartments?.map(sd => sd._id) || [],
      batches: student.batches?.map(b => b._id) || [],
      admittedToStandard: student.admittedToStandard || '',
      currentStandard: student.currentStandard || '',
      dateOfAdmission: student.dateOfAdmission ? student.dateOfAdmission.split('T')[0] : '',
      shaakha: student.shaakha || '',
      gothra: student.gothra || '',
      status: student.status || 'active',
      remarks: student.remarks || '',
      aadhaarNumber: student.aadhaarNumber || '',
      panNumber: student.panNumber || '',
      bankDetails: {
        bankName: student.bankDetails?.bankName || '',
        bankAddress: student.bankDetails?.bankAddress || '',
        accountNumber: student.bankDetails?.accountNumber || '',
        ifscCode: student.bankDetails?.ifscCode || '',
        accountHolderName: student.bankDetails?.accountHolderName || ''
      }
    });

    // Load sub-departments and batches for the student's department
    if (student.department?._id) {
      loadSubDepartments(student.department._id);
      loadBatches(student.department._id);
    }

    setShowModal(true);
  };

  const handleDelete = async (studentId) => {
    if (!window.confirm(translateLabel('Are you sure you want to delete this student?'))) {
      return;
    }

    try {
      setLoading(true);
      await studentsAPI.deleteStudent(studentId);
      setMessage({ type: 'success', text: 'Student deleted successfully!' });
      loadStudents();
    } catch (error) {
      console.error('❌ Error deleting student:', error);
      setMessage({
        type: 'danger',
        text: error.response?.data?.message || 'Error deleting student'
      });
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setFormData({
      admissionNo: '',
      fullName: '',
      dateOfBirth: '',
      bloodGroup: '',
      gender: '',
      phone: '',
      email: '',
      address: '',
      fatherName: '',
      motherName: '',
      guardianPhone: '',
      guardianEmail: '',
      department: '',
      subDepartments: [],
      batches: [],
      admittedToStandard: '',
      currentStandard: '',
      dateOfAdmission: '',
      shaakha: '',
      gothra: '',
      status: 'active',
      remarks: '',
      aadhaarNumber: '',
      panNumber: '',
      bankDetails: { bankName: '', bankAddress: '', accountNumber: '', ifscCode: '', accountHolderName: '' }
    });
    setEditingStudent(null);
    setSubDepartments([]);
    setBatches([]);
  };

  const handlePageChange = (page) => {
    setFilters(prev => ({ ...prev, page }));
  };

  const sortColumn = (key, label) => {
    const active = sortConfig.key === key;
    const ascending = sortConfig.direction === 'asc';
    const Icon = active ? (ascending ? ArrowUp : ArrowDown) : ArrowUpDown;
    return (
      <th scope="col" aria-sort={active ? (ascending ? 'ascending' : 'descending') : undefined}>
        <button type="button" onClick={() => handleSort(key)}>
          {translateLabel(label)}<Icon size={13} aria-hidden="true" />
        </button>
      </th>
    );
  };

  const activeFilterCount = [filters.department, filters.subDepartment, filters.batch, showLeftout].filter(Boolean).length;

  const clearFilters = () => {
    setFilters(prev => ({ ...prev, search: '', department: '', subDepartment: '', batch: '', status: 'active', page: 1 }));
    setShowLeftout(false);
    setSubDepartments([]);
    setBatches([]);
  };

  return (
    <Container fluid className="people-page directory-page">
      <Row className="g-0">
        <Col>
          <div className="people-page-heading">
            <div>
              <h1>{translateLabel("Students")}</h1>
              <p aria-live="polite">{loading ? translateLabel("Updating directory…") : translateLabel("{0}{1} student{2}{3}", { 0: (pagination.totalStudents || 0).toLocaleString('en-IN'), 1: filters.status === 'active' ? ' active' : '', 2: pagination.totalStudents === 1 ? '' : 's', 3: activeFilterCount || filters.search ? ' matching your filters' : '' })}</p>
            </div>
            {canCreate && (
              <div className="directory-page-actions">
                <Button 
                  variant="outline-secondary"
                  onClick={() => { setShowBulkUploadModal(true); }}
                  disabled={loading}
                >
                  <Upload size={16} aria-hidden="true" />{" " + translateLabel("Bulk upload")}
                </Button>
                <Button variant="outline-secondary" title={translateLabel("Download all student profiles as PDF")} onClick={async event => {
                  const button = event.currentTarget;
                  button.disabled = true;
                  try { await downloadProfilePdf(); } catch { setMessage({ type: 'danger', text: 'Unable to export student profiles' }); }
                  finally { button.disabled = false; }
                }}><Download size={16} aria-hidden="true" />{" " + translateLabel("Export PDF")}</Button>
                <Button 
                  variant="primary" 
                  onClick={() => { resetForm(); setShowModal(true); }}
                  disabled={loading}
                >
                  <Plus size={18} aria-hidden="true" />{" " + translateLabel("Add student")}
                </Button>
              </div>
            )}
          </div>

          {/* Message Alert */}
          {message.text && (
            <Alert 
              variant={message.type} 
              dismissible 
              onClose={() => setMessage({ type: '', text: '' })}
              className="mb-4"
            >
              {message.text}
            </Alert>
          )}

          <Card className="directory-panel">
            <div className="directory-toolbar">
              <div className="directory-search">
                <Search size={17} aria-hidden="true" />
                <Form.Control
                  type="search"
                  placeholder={translateLabel("Name or admission no.")}
                  aria-label={translateLabel("Search students")}
                  name="search"
                  value={filters.search}
                  onChange={handleFilterChange}
                />
              </div>
              <div className="directory-status">
                <Form.Label htmlFor="student-status" className="visually-hidden">{translateLabel("Status")}</Form.Label>
                <Form.Select id="student-status"
                    name="status"
                    aria-label={translateLabel("Filter by status")}
                    value={filters.status}
                    onChange={handleFilterChange}
                  >
                    <option value="active">{translateLabel("Active")}</option>
                    <option value="graduated">{translateLabel("Graduated")}</option>
                    <option value="transferred">{translateLabel("Transferred")}</option>
                    <option value="leftout">{translateLabel("Left Out")}</option>
                    <option value="Completed Moola">{translateLabel("Completed Moola")}</option>
                    <option value="Post Graduated">{translateLabel("Post Graduated")}</option>
                    <option value="">{showLeftout ? translateLabel("All statuses") : translateLabel("All except left out")}</option>
                  </Form.Select>
              </div>
              <Button variant="outline-secondary" className="directory-filter-button" aria-expanded={filtersOpen}
                aria-controls="student-filters" onClick={() => setFiltersOpen(value => !value)}>
                <SlidersHorizontal size={16} aria-hidden="true" />
                {translateLabel("Filters")}{activeFilterCount > 0 && <span>{activeFilterCount}</span>}
              </Button>
              <Button variant="outline-secondary" className="directory-refresh" onClick={loadStudents}
                disabled={loading} aria-label={translateLabel("Refresh students")} title={translateLabel("Refresh students")}>
                <RefreshCw size={16} aria-hidden="true" />
              </Button>
            </div>
            <div id="student-filters" className="directory-filter-panel" hidden={!filtersOpen}>
                <div>
                  <Form.Label htmlFor="student-department">{translateLabel("Department")}</Form.Label>
                  <Form.Select id="student-department"
                      name="department"
                      aria-label={translateLabel("Filter by department")}
                      value={filters.department}
                      onChange={handleFilterChange}
                    >
                      <option value="">{translateLabel("All departments")}</option>
                      {departments.map(dept => (
                        <option key={dept._id} value={dept._id}>
                          {dept.name}
                        </option>
                      ))}
                    </Form.Select>
                </div>
                <div>
                  <Form.Label htmlFor="student-subDepartment">{translateLabel("Branch / Shaakha")}</Form.Label>
                  <Form.Select id="student-subDepartment"
                      name="subDepartment"
                      aria-label={translateLabel("Filter by branch")}
                      value={filters.subDepartment}
                      onChange={handleFilterChange}
                      disabled={!filters.department}
                    >
                      <option value="">{translateLabel("All branches")}</option>
                      {subDepartments.map(subDept => (
                        <option key={subDept._id} value={subDept._id}>
                          {subDept.name}
                        </option>
                      ))}
                    </Form.Select>
                </div>
                <div>
                  <Form.Label htmlFor="student-batch">{translateLabel("Batch")}</Form.Label>
                  <Form.Select id="student-batch"
                      name="batch"
                      aria-label={translateLabel("Filter by batch")}
                      value={filters.batch}
                      onChange={handleFilterChange}
                      disabled={!filters.department}
                    >
                      <option value="">{translateLabel("All batches")}</option>
                      {batches.map(batch => (
                        <option key={batch._id} value={batch._id}>
                          {batch.name}
                        </option>
                      ))}
                    </Form.Select>
                </div>
                <Form.Check
                  id="student-include-leftout"
                  type="checkbox"
                  label={translateLabel("Include left-out students")}
                  checked={showLeftout}
                  onChange={(e) => {
                    setShowLeftout(e.target.checked);
                    setFilters(prev => ({ ...prev, page: 1 }));
                    // Reset status filter when toggling leftout
                    if (e.target.checked && filters.status === 'active') {
                      setFilters(prev => ({ ...prev, status: '' }));
                    }
                  }}
                  className="student-leftout-toggle"
                />
                <Button variant="link" onClick={clearFilters}>{translateLabel("Reset filters")}</Button>
            </div>
            <Card.Body className="p-0">
              {loading ? (
                <div className="text-center py-4">
                  <Spinner animation="border" role="status">
                    <span className="visually-hidden">{translateLabel("Loading...")}</span>
                  </Spinner>
                </div>
              ) : students.length === 0 ? (
                <div className="directory-empty" role="status">
                  <Users size={25} aria-hidden="true" />
                  <strong>{translateLabel("No students found")}</strong>
                  <span>{translateLabel("Try a different name or change your filters.")}</span>
                  <Button variant="outline-secondary" size="sm" onClick={clearFilters}>{translateLabel("Reset filters")}</Button>
                </div>
              ) : (
                <div className="directory-table-wrap">
                  <div className="mobile-record-sort">
                    <Form.Label htmlFor="mobile-student-sort" className="mb-0">{translateLabel("Sort by")}</Form.Label>
                    <Form.Select id="mobile-student-sort" value={sortConfig.key}
                      onChange={event => handleSort(event.target.value)}>
                      <option value="admissionNo">{translateLabel("Admission No")}</option><option value="fullName">{translateLabel("Student Name")}</option>
                      <option value="fatherName">{translateLabel("Father's Name")}</option><option value="department">{translateLabel("Department")}</option>
                      <option value="status">{translateLabel("Status")}</option>
                    </Form.Select>
                    <Button variant="outline-secondary" size="sm" onClick={() => handleSort(sortConfig.key)}
                      aria-label={sortConfig.direction === 'asc' ? translateLabel("Ascending order; change to descending") : translateLabel("Descending order; change to ascending")}>
                      {sortConfig.direction === 'asc' ? <ArrowUp size={16} /> : <ArrowDown size={16} />}
                    </Button>
                  </div>
                  <Table hover className="mb-0 directory-table directory-students mobile-record-table" aria-label={translateLabel("Students")}>
                    <thead>
                      <tr>
                        {sortColumn('fullName', 'Student')}
                        {sortColumn('admissionNo', 'Admission no.')}
                        {sortColumn('fatherName', 'Father’s name')}
                        {sortColumn('department', 'Department')}
                        <th scope="col">{translateLabel("Standard")}</th>
                        {sortColumn('status', 'Status')}
                        <th scope="col" className="text-end">{translateLabel("Actions")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {students.map(student => (
                        <tr key={student._id}>
                          <td data-label="Student" data-primary="true">
                            <div className="directory-identity">
                              <span aria-hidden="true">{student.fullName?.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join('')}</span>
                              <div>
                                <Link to={`/students/${student._id}/profile`}>{student.fullName}</Link>
                                {(student.email || student.phone) && <small>{[student.email, student.phone].filter(Boolean).join(' · ')}</small>}
                              </div>
                            </div>
                          </td>
                          <td data-label="Admission no." className="directory-id">{student.admissionNo}</td>
                          <td data-label="Father’s name">{student.fatherName || '—'}</td>
                          <td data-label="Department">
                            {student.department?.name || '—'}
                            {student.subDepartments?.length > 0 && (
                              <small><span className="visually-hidden">{translateLabel("Branches:") + " "}</span>{student.subDepartments.map(sd => sd.name).join(', ')}</small>
                            )}
                          </td>
                          <td data-label="Standard">
                            {student.currentStandard || '—'}
                            {student.batches?.length > 0 && (
                              <small><span className="visually-hidden">{translateLabel("Batches:") + " "}</span>{student.batches.map(batch => batch.name).join(', ')}</small>
                            )}
                          </td>
                          <td data-label="Status">
                            <span className={`directory-state state-${String(student.status || 'unknown').toLowerCase().replace(/\s+/g, '-')}`}>
                              {student.status === 'leftout' ? translateLabel("Left out") : student.status || translateLabel("Unknown")}
                            </span>
                          </td>
                          <td data-label="Actions">
                            <div className="directory-actions">
                              <button type="button" title={translateLabel("View profile")} aria-label={translateLabel("View profile for {0}", { 0: student.fullName })}
                                onClick={() => handleViewProfile(student)}>
                                <Eye size={17} /><span>{translateLabel("View")}</span>
                              </button>
                              {canManage && (
                                <button type="button" title={translateLabel("Edit student")} aria-label={translateLabel("Edit {0}", { 0: student.fullName })}
                                  onClick={() => handleEdit(student)}>
                                  <Pencil size={16} /><span>{translateLabel("Edit")}</span>
                                </button>
                              )}
                              {canManage && canDelete && (
                                <button type="button" title={translateLabel("Delete student")} className="directory-danger"
                                  aria-label={translateLabel("Delete {0}", { 0: student.fullName })} onClick={() => handleDelete(student._id)}>
                                  <Trash2 size={16} /><span>{translateLabel("Delete")}</span>
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </div>
              )}

              {/* Pagination */}
              <div className="student-pagination-footer">
                <span role="status">
                  {pagination.totalStudents ? (pagination.currentPage - 1) * filters.limit + 1 : 0}
                  {' - '}{Math.min((pagination.currentPage || 1) * filters.limit, pagination.totalStudents || 0)}
                  {translateLabel(" of ")}{pagination.totalStudents || 0}{" " + translateLabel("students")}
                </span>
                <Form.Group controlId="student-page-size" className="student-page-size">
                  <Form.Label>{translateLabel("Rows per page")}</Form.Label>
                  <Form.Select size="sm" value={filters.limit} onChange={e => setFilters(prev => ({ ...prev, limit: Number(e.target.value), page: 1 }))}>
                    {[10, 20, 50, 100].map(size => <option key={size} value={size}>{size}</option>)}
                  </Form.Select>
                </Form.Group>
              {pagination.totalPages > 1 && (
                <nav aria-label={translateLabel("Student list pages")}>
                  <Pagination size="sm" className="mb-0">
                    <Pagination.First 
                      onClick={() => handlePageChange(1)}
                      disabled={pagination.currentPage === 1}
                    />
                    <Pagination.Prev 
                      onClick={() => handlePageChange(pagination.currentPage - 1)}
                      disabled={pagination.currentPage === 1}
                    />
                    
                    {[...Array(pagination.totalPages)].map((_, index) => {
                      const page = index + 1;
                      if (
                        page === 1 ||
                        page === pagination.totalPages ||
                        (page >= pagination.currentPage - 2 && page <= pagination.currentPage + 2)
                      ) {
                        return (
                          <Pagination.Item
                            key={page}
                            active={page === pagination.currentPage}
                            onClick={() => handlePageChange(page)}
                          >
                            {page}
                          </Pagination.Item>
                        );
                      } else if (
                        page === pagination.currentPage - 3 ||
                        page === pagination.currentPage + 3
                      ) {
                        return <Pagination.Ellipsis key={page} />;
                      }
                      return null;
                    })}
                    
                    <Pagination.Next 
                      onClick={() => handlePageChange(pagination.currentPage + 1)}
                      disabled={pagination.currentPage === pagination.totalPages}
                    />
                    <Pagination.Last 
                      onClick={() => handlePageChange(pagination.totalPages)}
                      disabled={pagination.currentPage === pagination.totalPages}
                    />
                  </Pagination>
                </nav>
              )}
              </div>
            </Card.Body>
          </Card>
        </Col>
      </Row>

      {/* Add/Edit Student Modal */}
      <Modal className="people-modal" show={showModal} onHide={() => setShowModal(false)} size="xl" scrollable>
        <Modal.Header closeLabel={translateLabel("Close")} closeButton>
          <Modal.Title>
            {editingStudent ? translateLabel("Edit Student") : translateLabel("Add New Student")}
          </Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleSubmit}>
          <Modal.Body>
            <Tabs defaultActiveKey="basic" className="mb-3">
              {/* Basic Information Tab */}
              <Tab eventKey="basic" title={translateLabel("Basic Info")}>
                <Row>
                  <Col md={6}>
                    <Form.Group controlId="edit-student-admissionNo" className="mb-3">
                      <Form.Label>{translateLabel("Admission Number *")}</Form.Label>
                      <Form.Control
                        type="text"
                        name="admissionNo"
                        value={formData.admissionNo}
                        onChange={handleFormChange}
                        required
                      />
                    </Form.Group>
                  </Col>
                  <Col md={6}>
                    <Form.Group controlId="edit-student-fullName" className="mb-3">
                      <Form.Label>{translateLabel("Full Name *")}</Form.Label>
                      <Form.Control
                        type="text"
                        name="fullName"
                        value={formData.fullName}
                        onChange={handleFormChange}
                        required
                      />
                    </Form.Group>
                  </Col>
                  <Col md={4}>
                    <Form.Group controlId="edit-student-dateOfBirth" className="mb-3">
                      <Form.Label>{translateLabel("Date of Birth *")}</Form.Label>
                      <Form.Control
                        type="date"
                        name="dateOfBirth"
                        value={formData.dateOfBirth}
                        onChange={handleFormChange}
                        required
                      />
                    </Form.Group>
                  </Col>
                  <Col md={4}>
                    <Form.Group controlId="edit-student-gender" className="mb-3">
                      <Form.Label>{translateLabel("Gender *")}</Form.Label>
                      <Form.Select
                        name="gender"
                        value={formData.gender}
                        onChange={handleFormChange}
                        required
                      >
                        <option value="">{translateLabel("Select Gender")}</option>
                        <option value="Male">{translateLabel("Male")}</option>
                        <option value="Female">{translateLabel("Female")}</option>
                        <option value="Other">{translateLabel("Other")}</option>
                      </Form.Select>
                    </Form.Group>
                  </Col>
                  <Col md={4}>
                    <Form.Group controlId="edit-student-bloodGroup" className="mb-3">
                      <Form.Label>{translateLabel("Blood Group")}</Form.Label>
                      <Form.Select
                        name="bloodGroup"
                        value={formData.bloodGroup}
                        onChange={handleFormChange}
                      >
                        <option value="">{translateLabel("Select Blood Group")}</option>
                        <option value="A+">{translateLabel("A+")}</option>
                        <option value="A-">A-</option>
                        <option value="B+">{translateLabel("B+")}</option>
                        <option value="B-">B-</option>
                        <option value="AB+">{translateLabel("AB+")}</option>
                        <option value="AB-">AB-</option>
                        <option value="O+">{translateLabel("O+")}</option>
                        <option value="O-">O-</option>
                      </Form.Select>
                    </Form.Group>
                  </Col>
                  <Col md={6}>
                    <Form.Group controlId="edit-student-phone" className="mb-3">
                      <Form.Label>{translateLabel("Phone")}</Form.Label>
                      <Form.Control
                        type="tel"
                        name="phone"
                        value={formData.phone}
                        onChange={handleFormChange}
                      />
                    </Form.Group>
                  </Col>
                  <Col md={6}>
                    <Form.Group controlId="edit-student-email" className="mb-3">
                      <Form.Label>{translateLabel("Email")}</Form.Label>
                      <Form.Control
                        type="email"
                        name="email"
                        value={formData.email}
                        onChange={handleFormChange}
                      />
                    </Form.Group>
                  </Col>
                  <Col md={12}>
                    <Form.Group controlId="edit-student-address" className="mb-3">
                      <Form.Label>{translateLabel("Address")}</Form.Label>
                      <Form.Control
                        as="textarea"
                        rows={2}
                        name="address"
                        value={formData.address}
                        onChange={handleFormChange}
                      />
                    </Form.Group>
                  </Col>
                </Row>
              </Tab>

              {/* Family Information Tab */}
              <Tab eventKey="family" title={translateLabel("Family Info")}>
                <Row>
                  <Col md={6}>
                    <Form.Group controlId="edit-student-fatherName" className="mb-3">
                      <Form.Label>{translateLabel("Father's Name *")}</Form.Label>
                      <Form.Control
                        type="text"
                        name="fatherName"
                        value={formData.fatherName}
                        onChange={handleFormChange}
                        required
                      />
                    </Form.Group>
                  </Col>
                  <Col md={6}>
                    <Form.Group controlId="edit-student-motherName" className="mb-3">
                      <Form.Label>{translateLabel("Mother's Name")}</Form.Label>
                      <Form.Control
                        type="text"
                        name="motherName"
                        value={formData.motherName}
                        onChange={handleFormChange}
                      />
                    </Form.Group>
                  </Col>
                  <Col md={6}>
                    <Form.Group controlId="edit-student-guardianPhone" className="mb-3">
                      <Form.Label>{translateLabel("Guardian Phone *")}</Form.Label>
                      <Form.Control
                        type="tel"
                        name="guardianPhone"
                        value={formData.guardianPhone}
                        onChange={handleFormChange}
                        required
                      />
                    </Form.Group>
                  </Col>
                  <Col md={6}>
                    <Form.Group controlId="edit-student-guardianEmail" className="mb-3">
                      <Form.Label>{translateLabel("Parent Email (for Parent Portal)")}</Form.Label>
                      <Form.Control
                        type="email"
                        name="guardianEmail"
                        value={formData.guardianEmail}
                        onChange={handleFormChange}
                        placeholder={translateLabel("parent@example.com")}
                      />
                      <Form.Text className="text-muted">
                        {translateLabel("This email will be used for parent login (password: child's DOB in DDMMYYYY format)")}
                      </Form.Text>
                    </Form.Group>
                  </Col>
                  <Col md={6}>
                    <Form.Group controlId="edit-student-shaakha" className="mb-3">
                      <Form.Label>{translateLabel("Shaakha")}</Form.Label>
                      <Form.Control
                        type="text"
                        name="shaakha"
                        value={formData.shaakha}
                        onChange={handleFormChange}
                      />
                    </Form.Group>
                  </Col>
                  <Col md={6}>
                    <Form.Group controlId="edit-student-gothra" className="mb-3">
                      <Form.Label>{translateLabel("Gothra")}</Form.Label>
                      <Form.Control
                        type="text"
                        name="gothra"
                        value={formData.gothra}
                        onChange={handleFormChange}
                      />
                    </Form.Group>
                  </Col>
                </Row>
              </Tab>

              {/* Academic Information Tab */}
              <Tab eventKey="academic" title={translateLabel("Academic Info")}>
                <Row>
                  <Col md={12}>
                    <Form.Group controlId="edit-student-department" className="mb-3">
                      <Form.Label>{translateLabel("Department *")}</Form.Label>
                      <Form.Select
                        name="department"
                        value={formData.department}
                        onChange={handleFormChange}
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
                  </Col>
                  <Col md={6}>
                    <Form.Group className="mb-3">
                      <TouchMultiSelect label={translateLabel("Shakhas")} value={formData.subDepartments} disabled={!formData.department}
                        onChange={selected => setFormData(previous => ({ ...previous, subDepartments: selected }))}>
                        {subDepartments.map(subDept => (
                          <option key={subDept._id} value={subDept._id}>
                            {subDept.name} ({subDept.code})
                          </option>
                        ))}
                      </TouchMultiSelect>
                    </Form.Group>
                  </Col>
                  <Col md={6}>
                    <Form.Group className="mb-3">
                      <TouchMultiSelect label={translateLabel("Batches")} value={formData.batches} disabled={!formData.department}
                        onChange={selected => setFormData(previous => ({ ...previous, batches: selected }))}>
                        {batches.map(batch => (
                          <option key={batch._id} value={batch._id}>
                            {batch.name} ({batch.code}) - {batch.academicYear}
                          </option>
                        ))}
                      </TouchMultiSelect>
                    </Form.Group>
                  </Col>
                  <Col md={4}>
                    <Form.Group controlId="edit-student-admittedToStandard" className="mb-3">
                      <Form.Label>{translateLabel("Admitted to Standard")}</Form.Label>
                      <Form.Select
                        name="admittedToStandard"
                        value={formData.admittedToStandard}
                        onChange={handleFormChange}
                      >
                        <option value="">{translateLabel("Select Standard")}</option>
                        {STANDARD_OPTIONS.map(standard => (
                          <option key={standard} value={standard}>
                            {standard}
                          </option>
                        ))}
                      </Form.Select>
                    </Form.Group>
                  </Col>
                  <Col md={4}>
                    <Form.Group controlId="edit-student-currentStandard" className="mb-3">
                      <Form.Label>{translateLabel("Current Standard")}</Form.Label>
                      <Form.Select
                        name="currentStandard"
                        value={formData.currentStandard}
                        onChange={handleFormChange}
                      >
                        <option value="">{translateLabel("Select Standard")}</option>
                        {STANDARD_OPTIONS.map(standard => (
                          <option key={standard} value={standard}>
                            {standard}
                          </option>
                        ))}
                      </Form.Select>
                    </Form.Group>
                  </Col>
                  <Col md={4}>
                    <Form.Group controlId="edit-student-dateOfAdmission" className="mb-3">
                      <Form.Label>{translateLabel("Date of Admission")}</Form.Label>
                      <Form.Control
                        type="date"
                        name="dateOfAdmission"
                        value={formData.dateOfAdmission}
                        onChange={handleFormChange}
                      />
                    </Form.Group>
                  </Col>
                  <Col md={6}>
                    <Form.Group controlId="edit-student-status" className="mb-3">
                      <Form.Label>{translateLabel("Status")}</Form.Label>
                      <Form.Select
                        name="status"
                        value={formData.status}
                        onChange={handleFormChange}
                      >
                        <option value="active">{translateLabel("Active")}</option>
                        <option value="graduated">{translateLabel("Graduated")}</option>
                        <option value="transferred">{translateLabel("Transferred")}</option>
                        <option value="leftout">{translateLabel("Left Out")}</option>
                        <option value="Completed Moola">{translateLabel("Completed Moola")}</option>
                        <option value="Post Graduated">{translateLabel("Post Graduated")}</option>
                      </Form.Select>
                    </Form.Group>
                  </Col>
                  <Col md={12}>
                    <Form.Group controlId="edit-student-remarks" className="mb-3">
                      <Form.Label>{translateLabel("Remarks")}</Form.Label>
                      <Form.Control
                        as="textarea"
                        rows={3}
                        name="remarks"
                        value={formData.remarks}
                        onChange={handleFormChange}
                      />
                    </Form.Group>
                  </Col>
                </Row>
              </Tab>

              {/* Bank & ID Details Tab */}
              <Tab eventKey="bank" title={translateLabel("Bank & IDs")}>
                <Row>
                  <Col md={6}>
                    <Form.Group controlId="edit-student-aadhaarNumber" className="mb-3">
                      <Form.Label>{translateLabel("Aadhaar Number")}</Form.Label>
                      <Form.Control
                        type="text"
                        name="aadhaarNumber"
                        value={formData.aadhaarNumber}
                        onChange={handleFormChange}
                        placeholder={translateLabel("12-digit Aadhaar Number")}
                        maxLength="12"
                      />
                    </Form.Group>
                  </Col>
                  <Col md={6}>
                    <Form.Group controlId="edit-student-panNumber" className="mb-3">
                      <Form.Label>{translateLabel("PAN Number")}</Form.Label>
                      <Form.Control
                        type="text"
                        name="panNumber"
                        value={formData.panNumber}
                        onChange={handleFormChange}
                        placeholder={translateLabel("e.g. ABCDE1234F")}
                        maxLength="10"
                        style={{ textTransform: 'uppercase' }}
                      />
                    </Form.Group>
                  </Col>
                  <Col md={12}>
                    <h6 className="mb-3">{translateLabel("Bank Details")}</h6>
                  </Col>
                  <Col md={6}>
                    <Form.Group controlId="edit-student-bankDetails-bankName" className="mb-3">
                      <Form.Label>{translateLabel("Bank Name")}</Form.Label>
                      <Form.Control
                        type="text"
                        name="bankDetails.bankName"
                        value={(formData.bankDetails || {}).bankName || ''}
                        onChange={handleFormChange}
                        placeholder={translateLabel("e.g. State Bank of India")}
                      />
                    </Form.Group>
                  </Col>
                  <Col md={6}>
                    <Form.Group controlId="edit-student-bankDetails-accountHolderName" className="mb-3">
                      <Form.Label>{translateLabel("Account Holder Name")}</Form.Label>
                      <Form.Control
                        type="text"
                        name="bankDetails.accountHolderName"
                        value={(formData.bankDetails || {}).accountHolderName || ''}
                        onChange={handleFormChange}
                      />
                    </Form.Group>
                  </Col>
                  <Col md={6}>
                    <Form.Group controlId="edit-student-bankDetails-accountNumber" className="mb-3">
                      <Form.Label>{translateLabel("Account Number")}</Form.Label>
                      <Form.Control
                        type="text"
                        name="bankDetails.accountNumber"
                        value={(formData.bankDetails || {}).accountNumber || ''}
                        onChange={handleFormChange}
                      />
                    </Form.Group>
                  </Col>
                  <Col md={6}>
                    <Form.Group controlId="edit-student-bankDetails-ifscCode" className="mb-3">
                      <Form.Label>{translateLabel("IFSC Code")}</Form.Label>
                      <Form.Control
                        type="text"
                        name="bankDetails.ifscCode"
                        value={(formData.bankDetails || {}).ifscCode || ''}
                        onChange={handleFormChange}
                        placeholder={translateLabel("e.g. SBIN0040871")}
                        maxLength="11"
                        style={{ textTransform: 'uppercase' }}
                      />
                    </Form.Group>
                  </Col>
                  <Col md={12}>
                    <Form.Group controlId="edit-student-bankDetails-bankAddress" className="mb-3">
                      <Form.Label>{translateLabel("Bank Address")}</Form.Label>
                      <Form.Control
                        as="textarea"
                        rows={2}
                        name="bankDetails.bankAddress"
                        value={(formData.bankDetails || {}).bankAddress || ''}
                        onChange={handleFormChange}
                        placeholder={translateLabel("Branch address")}
                      />
                    </Form.Group>
                  </Col>
                </Row>
              </Tab>
            </Tabs>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setShowModal(false)}>
              {translateLabel("Cancel")}
            </Button>
            <Button variant="primary" type="submit" disabled={loading}>
              {loading ? (
                <>
                  <Spinner animation="border" size="sm" className="me-2" />
                  {editingStudent ? translateLabel("Updating...") : translateLabel("Creating...")}
                </>
              ) : (
                editingStudent ? translateLabel("Update Student") : translateLabel("Create Student")
              )}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* Bulk Upload Modal */}
      <Modal className="people-modal" show={showBulkUploadModal} onHide={() => setShowBulkUploadModal(false)} size="xl" scrollable>
        <Modal.Header closeLabel={translateLabel("Close")} closeButton>
          <Modal.Title>{translateLabel("Bulk Upload Students")}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Tabs defaultActiveKey="file" className="mb-3">
            {/* File Upload Tab */}
            <Tab eventKey="file" title={translateLabel("Upload File")}>
              <div className="mb-3">
                <p className="text-muted">
                  {translateLabel("Upload an Excel (.xlsx, .xls), CSV (.csv), or JSON (.json) file containing student data.")}
                </p>
                <div
                  {...getRootProps()}
                  className={`directory-upload border rounded text-center ${isDragActive ? 'bg-light border-primary' : 'border-secondary'}`}
                  style={{ cursor: 'pointer' }}
                >
                  <input {...getInputProps()} />
                  {isDragActive ? (
                    <p>{translateLabel("Drop your file here")}</p>
                  ) : (
                    <div>
                      <p className="mb-2"><FileUp size={24} className="mx-auto mb-2 d-block" aria-hidden="true" />{translateLabel("Drag a file here or choose a file")}</p>
                      <p className="text-muted small">
                        {translateLabel("Supports: Excel (.xlsx, .xls), CSV (.csv), JSON (.json)")}
                      </p>
                    </div>
                  )}
                </div>
                {bulkUploadFile && (
                  <Alert variant="info" className="mt-3">
                    <strong>{translateLabel("Selected file:")}</strong> {bulkUploadFile.name} ({(bulkUploadFile.size / 1024).toFixed(2)} KB)
                  </Alert>
                )}
              </div>
            </Tab>

            {/* JSON Input Tab */}
            <Tab eventKey="json" title={translateLabel("JSON Input")}>
              <div className="mb-3">
                <p className="text-muted">
                  {translateLabel("Paste or type student data in JSON format. Expected format: Array of student objects.")}
                </p>
                <Form.Group controlId="student-json">
                  <Form.Label>{translateLabel("Student Data (JSON)")}</Form.Label>
                  <Form.Control
                    as="textarea"
                    rows={15}
                    value={bulkUploadData}
                    onChange={(e) => setBulkUploadData(e.target.value)}
                    placeholder={`[
  {
    "admissionNo": "STU001",
    "fullName": "John Doe",
    "dateOfBirth": "2010-01-15",
    "gender": "Male",
    "fatherName": "Father Name",
    "motherName": "Mother Name",
    "guardianPhone": "1234567890",
    "department": "DEPARTMENT_ID",
    ...
  }
]`}
                  />
                </Form.Group>
                <Form.Text className="text-muted">
                  {translateLabel("Required fields: admissionNo, fullName, dateOfBirth, gender, fatherName, guardianPhone, department")}
                </Form.Text>
              </div>
            </Tab>
          </Tabs>

          {/* Upload Progress */}
          {uploadProgress && (
            <Alert variant={uploadProgress.errors.length > 0 ? 'warning' : 'success'}>
              <strong>{translateLabel("Upload Results:")}</strong>
              <ul className="mb-0 mt-2">
                <li>{translateLabel("Total:") + " "}{uploadProgress.total}</li>
                <li>{translateLabel("Success:") + " "}{translateLabel(uploadProgress.success)}</li>
                {uploadProgress.errors.length > 0 && (
                  <li>{translateLabel("Errors:") + " "}{uploadProgress.errors.length}</li>
                )}
              </ul>
              {uploadProgress.errors.length > 0 && (
                <details className="mt-2">
                  <summary>{translateLabel("Error Details")}</summary>
                  <ul className="small">
                    {uploadProgress.errors.map((error, idx) => (
                      <li key={idx}>{translateLabel("Row") + " "}{error.row}: {translateLabel(error.error)}</li>
                    ))}
                  </ul>
                </details>
              )}
            </Alert>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => {
            setShowBulkUploadModal(false);
            setBulkUploadData('');
            setBulkUploadFile(null);
            setUploadProgress(null);
          }}>
            {translateLabel("Cancel")}
          </Button>
          <Button 
            variant="primary" 
            onClick={handleBulkUpload} 
            disabled={loading || (!bulkUploadData && !bulkUploadFile)}
          >
            {loading ? (
              <>
                <Spinner animation="border" size="sm" className="me-2" />
                {translateLabel("Uploading...")}
              </>
            ) : (
              translateLabel("Upload Students")
            )}
          </Button>
        </Modal.Footer>
      </Modal>
    </Container>
  );
};

export default StudentManagement;
