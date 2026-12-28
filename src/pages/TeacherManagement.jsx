import { useLanguage as usePageLanguage } from '../i18n/language';
import { Archive, ListChecks, Pencil, Plus, RefreshCw, Search, SlidersHorizontal, Trash2, Users } from 'lucide-react';
import './people.css';
import TouchMultiSelect from '../components/TouchMultiSelect';
import TeacherStudentAudience from './TeacherStudentAudience';
import React, { useState, useEffect, useRef } from 'react';
import {
  Container, Row, Col, Card, Button, Form, Table, Modal,
  Badge, Alert, Spinner, Tabs, Tab, Pagination
} from 'react-bootstrap';
import { useAuth } from '../store/auth';
import { ROLES } from '../utils/roles';
import teachersAPI from '../api/teachers';
import academicAPI from '../api/academic';

const TeacherManagement = () => {
  const { t: translateLabel } = usePageLanguage();
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [teachers, setTeachers] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [subDepartments, setSubDepartments] = useState([]);
  const [batches, setBatches] = useState([]);
  const [pagination, setPagination] = useState({});
  const [message, setMessage] = useState({ type: '', text: '' });

  // Form states
  const [showModal, setShowModal] = useState(false);
  const [showAssignmentModal, setShowAssignmentModal] = useState(false);
  const originalTeacherDetails = useRef(null);
  const [formError, setFormError] = useState(null);
  const [profileTab, setProfileTab] = useState('basic');
  const [editingTeacher, setEditingTeacher] = useState(null);
  const [assigningTeacher, setAssigningTeacher] = useState(null);
  
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    phone: '',
    role: ROLES.TEACHER,
    password: '',
    employeeId: '',
    qualification: '',
    specialization: '',
    experience: '',
    joiningDate: '',
    subjects: [],
    address: '',
    emergencyContact: {
      name: '',
      phone: '',
      relation: ''
    },
    remarks: ''
  });

  const [assignmentData, setAssignmentData] = useState({
    departments: [],
    subDepartments: [],
    batches: []
  });

  // Filter states
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [filters, setFilters] = useState({
    search: '',
    department: '',
    status: '',
    isVerified: '',
    page: 1,
    limit: 20
  });

  // Check permissions
  const canManage = [ROLES.ADMIN, ROLES.COORDINATOR, ROLES.PRINCIPAL].includes(user?.role);
  const canVerify = canManage;

  // Load initial data
  useEffect(() => {
    loadInitialData();
  }, []);

  // Load teachers when filters change
  useEffect(() => {
    loadTeachers();
  }, [filters]);

  const loadInitialData = async () => {
    try {
      setLoading(true);
      const [teachersRes, departmentsRes] = await Promise.all([
        teachersAPI.getTeachers(filters),
        academicAPI.getDepartments()
      ]);

      setTeachers(teachersRes.teachers || []);
      setPagination({
        currentPage: teachersRes.pagination?.currentPage || 1,
        totalPages: teachersRes.pagination?.totalPages || 1,
        totalTeachers: teachersRes.pagination?.totalTeachers || 0
      });
      setDepartments(departmentsRes.departments || []);
    } catch (error) {
      console.error('❌ Error loading initial data:', error);
      setMessage({
        type: 'danger',
        text: 'Error loading data. Please refresh the page.'
      });
    } finally {
      setLoading(false);
    }
  };

  const loadTeachers = async () => {
    try {
      setLoading(true);
      // Clean filters - remove empty strings to avoid sending them as query params
      const cleanFilters = Object.fromEntries(
        Object.entries(filters).filter(([_, value]) => value !== '' && value !== null && value !== undefined)
      );
      const response = await teachersAPI.getTeachers(cleanFilters);
      setTeachers(response.teachers || []);
      setPagination({
        currentPage: response.pagination?.currentPage || 1,
        totalPages: response.pagination?.totalPages || 1,
        totalTeachers: response.pagination?.totalTeachers || 0
      });
    } catch (error) {
      console.error('❌ Error loading teachers:', error);
      setMessage({
        type: 'danger',
        text: 'Error loading teachers'
      });
    } finally {
      setLoading(false);
    }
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

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFilters(prev => ({
      ...prev,
      [name]: value,
      page: 1 // Reset to first page when filters change
    }));
  };

  const handleFormChange = (e) => {
    const { name, value } = e.target;
    if (formError) setFormError(null);
    
    if (name.startsWith('emergencyContact.')) {
      const field = name.split('.')[1];
      setFormData(prev => ({
        ...prev,
        emergencyContact: {
          ...prev.emergencyContact,
          [field]: value
        }
      }));
    } else if (name.startsWith('educationalBackground.')) {
      const field = name.split('.')[1];
      setFormData(prev => ({
        ...prev,
        educationalBackground: {
          ...prev.educationalBackground,
          [field]: value
        }
      }));
    } else if (name.startsWith('bankDetails.')) {
      const field = name.split('.')[1];
      setFormData(prev => ({
        ...prev,
        bankDetails: {
          ...prev.bankDetails,
          [field]: value
        }
      }));
    } else if (name === 'subjects') {
      // Handle subjects as comma-separated values
      const subjectsArray = value.split(',').map(s => s.trim()).filter(s => s);
      setFormData(prev => ({
        ...prev,
        subjects: subjectsArray
      }));
    } else if (name === 'languages') {
      // Handle languages as comma-separated values
      const languagesArray = value.split(',').map(s => s.trim()).filter(s => s);
      setFormData(prev => ({
        ...prev,
        languages: languagesArray
      }));
    } else {
      setFormData(prev => ({
        ...prev,
        [name]: value
      }));
    }
  };

  const handleAssignmentChange = (name, selectedOptions) => {
    setAssignmentData(prev => ({
      ...prev,
      [name]: selectedOptions
    }));

    // Load related data when departments change
    if (name === 'departments' && selectedOptions.length > 0) {
      // Load sub-departments and batches for the first selected department
      loadSubDepartments(selectedOptions[0]);
      loadBatches(selectedOptions[0]);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError(null);
    
    try {
      setLoading(true);
      
      if (editingTeacher) {
        const details = Object.fromEntries(Object.entries(formData).filter(([field, value]) =>
          field !== 'role' && field !== 'password' && JSON.stringify(value) !== JSON.stringify(originalTeacherDetails.current?.[field])
        ));
        await teachersAPI.updateTeacher(editingTeacher._id, details);
        setMessage({ type: 'success', text: 'Teacher updated successfully!' });
      } else {
        await teachersAPI.createTeacher(formData);
        setMessage({ type: 'success', text: 'Teacher created successfully!' });
      }
      
      setShowModal(false);
      resetForm();
      loadTeachers();
    } catch (error) {
      const { field, message } = error.response?.data || {};
      setFormError({ field, message: message || 'Error saving teacher' });
      if (field === 'email') setProfileTab('basic');
    } finally {
      setLoading(false);
    }
  };

  const handleAssignmentSubmit = async (e) => {
    e.preventDefault();
    
    try {
      setLoading(true);
      await teachersAPI.updateTeacherAssignments(assigningTeacher._id, assignmentData);
      setMessage({ type: 'success', text: 'Teacher assignments updated successfully!' });
      setShowAssignmentModal(false);
      setAssigningTeacher(null);
      loadTeachers();
    } catch (error) {
      console.error('❌ Error updating assignments:', error);
      setMessage({
        type: 'danger',
        text: error.response?.data?.message || 'Error updating assignments'
      });
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (teacher) => {
    setFormError(null);
    setProfileTab('basic');
    setEditingTeacher(teacher);
    const details = {
      fullName: teacher.user?.fullName || '',
      email: teacher.user?.email || '',
      phone: teacher.user?.phone || '',
      role: teacher.user?.role || ROLES.TEACHER,
      password: '', // Don't populate password for security
      employeeId: teacher.employeeId || '',
      motherName: teacher.motherName || '',
      spouseName: teacher.spouseName || '',
      dateOfBirth: teacher.dateOfBirth ? teacher.dateOfBirth.split('T')[0] : '',
      religion: teacher.religion || '',
      category: teacher.category || '',
      nationality: teacher.nationality || 'Indian',
      languages: Array.isArray(teacher.languages) ? teacher.languages : [],
      qualification: teacher.qualification || '',
      specialization: teacher.specialization || '',
      veda: teacher.veda || '',
      shakha: teacher.shakha || '',
      educationalBackground: {
        moolanta: teacher.educationalBackground?.moolanta || '',
        kramanta: teacher.educationalBackground?.kramanta || '',
        ghananta: teacher.educationalBackground?.ghananta || ''
      },
      experience: teacher.experience || '',
      joiningDate: teacher.joiningDate ? teacher.joiningDate.split('T')[0] : '',
      subjects: Array.isArray(teacher.subjects) ? teacher.subjects : [],
      permanentAddress: teacher.permanentAddress || '',
      address: teacher.address || '',
      emergencyContact: teacher.emergencyContact || { name: '', phone: '', relation: '' },
      aadhaarNumber: teacher.aadhaarNumber || '',
      panNumber: teacher.panNumber || '',
      bankDetails: {
        bankName: teacher.bankDetails?.bankName || '',
        bankAddress: teacher.bankDetails?.bankAddress || '',
        accountNumber: teacher.bankDetails?.accountNumber || '',
        ifscCode: teacher.bankDetails?.ifscCode || ''
      },
      remarks: teacher.remarks || ''
    };
    originalTeacherDetails.current = details;
    setFormData(details);
    setShowModal(true);
  };

  const handleAssign = (teacher) => {
    setAssigningTeacher(teacher);
    setAssignmentData({
      departments: teacher.departments?.map(d => d._id) || [],
      subDepartments: teacher.subDepartments?.map(sd => sd._id) || [],
      batches: teacher.batches?.map(b => b._id) || []
    });

    // Load sub-departments and batches if teacher has departments
    if (teacher.departments?.length > 0) {
      loadSubDepartments(teacher.departments[0]._id);
      loadBatches(teacher.departments[0]._id);
    }

    setShowAssignmentModal(true);
  };

  const handleVerificationChange = async (teacherId, isVerified) => {
    try {
      setLoading(true);
      await teachersAPI.setVerification(teacherId, isVerified);
      setMessage({
        type: 'success',
        text: `Teacher marked as ${isVerified ? 'verified' : 'pending'}.`
      });
      await loadTeachers();
    } catch (error) {
      setMessage({
        type: 'danger',
        text: error.response?.data?.message || 'Error changing verification'
      });
    } finally {
      setLoading(false);
    }
  };

  const handleStatusChange = async (teacherId, status) => {
    try {
      setLoading(true);
      await teachersAPI.setStatus(teacherId, status);
      setMessage({ type: 'success', text: `Teacher status changed to ${status}.` });
      await loadTeachers();
    } catch (error) {
      setMessage({
        type: 'danger',
        text: error.response?.data?.message || 'Error changing teacher status'
      });
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (teacherId) => {
    if (!window.confirm(translateLabel('Archive this teacher? Their login will be disabled, but the record will be kept.'))) {
      return;
    }

    try {
      setLoading(true);
      await teachersAPI.deleteTeacher(teacherId);
      setMessage({ type: 'success', text: 'Teacher archived successfully.' });
      loadTeachers();
    } catch (error) {
      console.error('❌ Error deleting teacher:', error);
      setMessage({
        type: 'danger',
        text: error.response?.data?.message || 'Error deleting teacher'
      });
    } finally {
      setLoading(false);
    }
  };

  const handlePermanentDelete = async (teacher) => {
    const confirmation = window.prompt(
      `This permanently deletes ${teacher.user?.fullName || 'this teacher'} and their login account. Type ${teacher.employeeId} to confirm.`
    );
    if (confirmation !== teacher.employeeId) {
      if (confirmation !== null) {
        setMessage({ type: 'warning', text: 'Permanent deletion cancelled: employee ID did not match.' });
      }
      return;
    }

    try {
      setLoading(true);
      await teachersAPI.permanentlyDeleteTeacher(teacher._id);
      setMessage({ type: 'success', text: 'Teacher profile permanently deleted.' });
      await loadTeachers();
    } catch (error) {
      setMessage({
        type: 'danger',
        text: error.response?.data?.message || 'Error permanently deleting teacher'
      });
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setFormError(null);
    originalTeacherDetails.current = null;
    setFormData({
      fullName: '',
      email: '',
      phone: '',
      role: ROLES.TEACHER,
      password: '',
      employeeId: '',
      motherName: '',
      spouseName: '',
      dateOfBirth: '',
      religion: '',
      category: '',
      nationality: 'Indian',
      languages: [],
      qualification: '',
      specialization: '',
      veda: '',
      shakha: '',
      educationalBackground: { moolanta: '', kramanta: '', ghananta: '' },
      experience: '',
      joiningDate: '',
      subjects: [],
      permanentAddress: '',
      address: '',
      emergencyContact: { name: '', phone: '', relation: '' },
      aadhaarNumber: '',
      panNumber: '',
      bankDetails: { bankName: '', bankAddress: '', accountNumber: '', ifscCode: '' },
      remarks: ''
    });
    setProfileTab('basic');
    setEditingTeacher(null);
  };

  const handlePageChange = (page) => {
    setFilters(prev => ({ ...prev, page }));
  };

  const activeFilterCount = [filters.department, filters.isVerified].filter(Boolean).length;

  const clearFilters = () => {
    setFilters(prev => ({ ...prev, search: '', department: '', status: '', isVerified: '', page: 1 }));
  };

  return (
    <Container fluid className="people-page directory-page">
      <Row className="g-0">
        <Col>
          <div className="people-page-heading">
            <div>
              <h1>{translateLabel("Teachers")}</h1>
              <p aria-live="polite">{loading ? translateLabel("Updating directory…") : translateLabel("{0}{1} teacher{2}{3}", { 0: (pagination.totalTeachers || 0).toLocaleString('en-IN'), 1: filters.status === 'active' ? ' active' : '', 2: pagination.totalTeachers === 1 ? '' : 's', 3: activeFilterCount || filters.search ? ' matching your filters' : '' })}</p>
            </div>
            {canManage && (
              <Button 
                variant="primary" 
                onClick={() => { resetForm(); setShowModal(true); }}
                disabled={loading}
              >
                <Plus size={18} aria-hidden="true" />{" " + translateLabel("Add teacher")}
              </Button>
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
                  placeholder={translateLabel("Name or employee ID")}
                  aria-label={translateLabel("Search teachers")}
                  name="search"
                  value={filters.search}
                  onChange={handleFilterChange}
                />
              </div>
              <div className="directory-status">
                <Form.Label htmlFor="teacher-status" className="visually-hidden">{translateLabel("Status")}</Form.Label>
                <Form.Select id="teacher-status"
                    name="status"
                    value={filters.status}
                    onChange={handleFilterChange}
                  >
                    <option value="active">{translateLabel("Active")}</option>
                    <option value="inactive">{translateLabel("Inactive")}</option>
                    <option value="on_leave">{translateLabel("On Leave")}</option>
                    <option value="terminated">{translateLabel("Terminated")}</option>
                    <option value="">{translateLabel("All statuses")}</option>
                  </Form.Select>
              </div>
              <Button variant="outline-secondary" className="directory-filter-button" aria-expanded={filtersOpen}
                aria-controls="teacher-filters" onClick={() => setFiltersOpen(value => !value)}>
                <SlidersHorizontal size={16} aria-hidden="true" />
                {translateLabel("Filters")}{activeFilterCount > 0 && <span>{activeFilterCount}</span>}
              </Button>
              <Button variant="outline-secondary" className="directory-refresh" onClick={loadTeachers}
                disabled={loading} aria-label={translateLabel("Refresh teachers")} title={translateLabel("Refresh teachers")}>
                <RefreshCw size={16} aria-hidden="true" />
              </Button>
            </div>
            <div id="teacher-filters" className="directory-filter-panel" hidden={!filtersOpen}>
                <div>
                  <Form.Label htmlFor="teacher-department">{translateLabel("Department")}</Form.Label>
                  <Form.Select id="teacher-department"
                      name="department"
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
                  <Form.Label htmlFor="teacher-isVerified">{translateLabel("Verification")}</Form.Label>
                  <Form.Select id="teacher-isVerified"
                      name="isVerified"
                      value={filters.isVerified}
                      onChange={handleFilterChange}
                    >
                      <option value="">{translateLabel("All")}</option>
                      <option value="true">{translateLabel("Verified")}</option>
                      <option value="false">{translateLabel("Unverified")}</option>
                    </Form.Select>
                </div>

                <Button variant="link" onClick={clearFilters}>{translateLabel("Reset filters")}</Button>
            </div>
            <Card.Body className="p-0">
              {loading ? (
                <div className="text-center py-4">
                  <Spinner animation="border" role="status">
                    <span className="visually-hidden">{translateLabel("Loading...")}</span>
                  </Spinner>
                </div>
              ) : teachers.length === 0 ? (
                <div className="directory-empty" role="status">
                  <Users size={25} aria-hidden="true" />
                  <strong>{translateLabel("No teachers found")}</strong>
                  <span>{translateLabel("Try a different name or change your filters.")}</span>
                  <Button variant="outline-secondary" size="sm" onClick={clearFilters}>{translateLabel("Reset filters")}</Button>
                </div>
              ) : (
                <div className="directory-table-wrap">
                  <Table hover className="mb-0 directory-table teacher-table mobile-record-table" aria-label={translateLabel("Teachers")}>
                    <thead>
                      <tr>
                        <th scope="col">{translateLabel("Teacher")}</th>
                        <th scope="col">{translateLabel("Employee ID")}</th>
                        <th scope="col">{translateLabel("Qualification")}</th>
                        <th scope="col">{translateLabel("Departments")}</th>
                        <th scope="col">{translateLabel("Verification")}</th>
                        <th scope="col">{translateLabel("Status")}</th>
                        {canManage && <th scope="col" className="text-end">{translateLabel("Actions")}</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {teachers.map(teacher => (
                        <tr key={teacher._id}>
                          <td data-label="Teacher" data-primary="true">
                            <div className="directory-identity">
                              <span aria-hidden="true">{teacher.user?.fullName?.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join('')}</span>
                              <div>
                                <strong>{teacher.user?.fullName || '—'}</strong>
                                <small>{teacher.user?.email}</small>
                                {teacher.user?.phone && <small>{teacher.user.phone}</small>}
                              </div>
                            </div>
                          </td>
                          <td data-label="Employee ID" className="directory-id">
                            {teacher.employeeId || '—'}
                            <small>{teacher.user?.role || ROLES.TEACHER}</small>
                          </td>
                          <td data-label="Qualification">
                            {teacher.qualification || '—'}
                            {teacher.specialization && <small>{teacher.specialization}</small>}
                            {teacher.experience != null && teacher.experience !== '' && <small>{teacher.experience}{" " + translateLabel("years exp.")}</small>}
                          </td>
                          <td data-label="Departments">
                            {teacher.departments?.length ? teacher.departments.map(dept => dept.name).join(', ') : translateLabel("Not assigned")}
                            {teacher.subDepartments?.length > 0 && <small>{teacher.subDepartments.map(sd => sd.name).join(', ')}</small>}
                            {teacher.batches?.length > 0 && <small><span className="visually-hidden">{translateLabel("Batches:") + " "}</span>{teacher.batches.map(batch => batch.name).join(', ')}</small>}
                          </td>
                          <td data-label="Verification">
                            {canVerify ? (
                              <Form.Select
                                size="sm"
                                value={teacher.isVerified ? 'verified' : 'pending'}
                                onChange={(event) => handleVerificationChange(
                                  teacher._id,
                                  event.target.value === 'verified'
                                )}
                                disabled={loading}
                                aria-label={translateLabel("Verification for {0}", { 0: teacher.user?.fullName || 'teacher' })}
                              >
                                <option value="verified">{translateLabel("Verified")}</option>
                                <option value="pending">{translateLabel("Pending")}</option>
                              </Form.Select>
                            ) : (
                              <Badge bg={teacher.isVerified ? 'success' : 'warning'}>
                                {teacher.isVerified ? translateLabel("Verified") : translateLabel("Pending")}
                              </Badge>
                            )}
                            {teacher.verifiedBy && (
                              <small className="d-block text-muted">
                                {translateLabel("by") + " "}{teacher.verifiedBy.fullName}
                              </small>
                            )}
                          </td>
                          <td data-label="Status">
                            {canManage ? (
                              <Form.Select
                                size="sm"
                                value={teacher.status}
                                onChange={(event) => handleStatusChange(teacher._id, event.target.value)}
                                disabled={loading}
                                aria-label={translateLabel("Status for {0}", { 0: teacher.user?.fullName || 'teacher' })}
                              >
                                <option value="active">{translateLabel("Active")}</option>
                                <option value="inactive">{translateLabel("Inactive")}</option>
                                <option value="on_leave">{translateLabel("On Leave")}</option>
                                <option value="terminated">{translateLabel("Terminated")}</option>
                              </Form.Select>
                            ) : (
                              <Badge>{translateLabel(teacher.status)}</Badge>
                            )}
                          </td>
                          {canManage && (
                            <td data-label="Actions">
                              <div className="directory-actions">
                                <button type="button" title={translateLabel("Edit teacher")} aria-label={translateLabel("Edit {0}", { 0: teacher.user?.fullName })}
                                  onClick={() => handleEdit(teacher)}>
                                  <Pencil size={16} /><span>{translateLabel("Edit")}</span>
                                </button>
                                <button type="button" title={translateLabel("Manage assignments")} aria-label={translateLabel("Manage assignments for {0}", { 0: teacher.user?.fullName })}
                                  onClick={() => handleAssign(teacher)}>
                                  <ListChecks size={17} /><span>{translateLabel("Assign")}</span>
                                </button>
                                <button type="button" title={translateLabel("Archive teacher and disable login")}
                                  aria-label={translateLabel("Archive {0} and disable login", { 0: teacher.user?.fullName })}
                                  onClick={() => handleDelete(teacher._id)}>
                                  <Archive size={16} /><span>{translateLabel("Archive")}</span>
                                </button>
                                <button type="button" title={translateLabel("Permanently delete teacher and login")} className="directory-danger"
                                  aria-label={translateLabel("Permanently delete {0} and login", { 0: teacher.user?.fullName })}
                                  onClick={() => handlePermanentDelete(teacher)}>
                                  <Trash2 size={16} /><span>{translateLabel("Delete permanently")}</span>
                                </button>
                              </div>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </div>
              )}

              {/* Pagination */}
              {pagination.totalPages > 1 && (
                <div className="d-flex justify-content-center py-3">
                  <Pagination>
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
                </div>
              )}
            </Card.Body>
          </Card>
        </Col>
      </Row>

      {/* Add/Edit Teacher Modal */}
      <Modal className="people-modal" show={showModal} onHide={() => setShowModal(false)} size="xl" scrollable>
        <Modal.Header closeLabel={translateLabel("Close")} closeButton>
          <Modal.Title>
            {editingTeacher ? translateLabel("Edit Teacher") : translateLabel("Add New Teacher")}
          </Modal.Title>
        </Modal.Header>
        <Form onSubmit={event => {
          if (profileTab === 'student-audience') event.preventDefault();
          else handleSubmit(event);
        }}>
          <Modal.Body>
            {formError && formError.field !== 'email' && <Alert variant="danger">{translateLabel(formError.message)}</Alert>}
            <Tabs activeKey={profileTab} onSelect={setProfileTab} className="mb-3">
              {/* Basic Information Tab */}
              <Tab eventKey="basic" title={translateLabel("Basic Info")}>
                <Row>
                  <Col md={6}>
                    <Form.Group controlId="edit-teacher-fullName" className="mb-3">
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
                  <Col md={6}>
                    <Form.Group controlId="edit-teacher-employeeId" className="mb-3">
                      <Form.Label>{translateLabel("Employee ID *")}</Form.Label>
                      <Form.Control
                        type="text"
                        name="employeeId"
                        value={formData.employeeId}
                        onChange={handleFormChange}
                        required
                      />
                    </Form.Group>
                  </Col>
                  <Col md={6}>
                    <Form.Group controlId="edit-teacher-role" className="mb-3">
                      <Form.Label>{translateLabel("System role")}</Form.Label>
                      {editingTeacher ? (
                        <Form.Control value={formData.role || ROLES.TEACHER} readOnly />
                      ) : <Form.Select
                        name="role"
                        value={formData.role || ROLES.TEACHER}
                        onChange={handleFormChange}
                        required
                      >
                        <option value={ROLES.TEACHER}>{translateLabel("Teacher - assigned classes and subjects only")}</option>
                        <option value={ROLES.COORDINATOR}>{translateLabel("Coordinator - full management access")}</option>
                        <option value={ROLES.PRINCIPAL}>{translateLabel("Principal - full management access")}</option>
                        {user?.isSuperAdmin && <option value={ROLES.ADMIN}>{translateLabel("Admin")}</option>}
                      </Form.Select>}
                      {editingTeacher && user?.role === ROLES.ADMIN &&
                        <Form.Text className="text-muted">{translateLabel("Change roles in User accounts.")}</Form.Text>}
                    </Form.Group>
                  </Col>
                  <Col md={6}>
                    <Form.Group controlId="edit-teacher-email" className="mb-3">
                      <Form.Label>{translateLabel("Email *")}</Form.Label>
                      <Form.Control
                        type="email"
                        name="email"
                        value={formData.email}
                        onChange={handleFormChange}
                        required
                        isInvalid={formError?.field === 'email'}
                      />
                      {formError?.field === 'email' && <Form.Control.Feedback type="invalid" role="alert">
                        {translateLabel(formError.message)}
                      </Form.Control.Feedback>}
                      {editingTeacher && <Form.Text>{translateLabel("This is the teacher’s sign-in email.")}</Form.Text>}
                    </Form.Group>
                  </Col>
                  <Col md={6}>
                    <Form.Group controlId="edit-teacher-phone" className="mb-3">
                      <Form.Label>{translateLabel("Phone")}</Form.Label>
                      <Form.Control
                        type="tel"
                        name="phone"
                        value={formData.phone}
                        onChange={handleFormChange}
                      />
                    </Form.Group>
                  </Col>
                  {!editingTeacher && (
                    <Col md={6}>
                      <Form.Group controlId="edit-teacher-password" className="mb-3">
                        <Form.Label>{translateLabel("Password *")}</Form.Label>
                        <Form.Control
                          type="password"
                          name="password"
                          value={formData.password}
                          onChange={handleFormChange}
                          required={!editingTeacher}
                        />
                      </Form.Group>
                    </Col>
                  )}
                  <Col md={6}>
                    <Form.Group controlId="edit-teacher-joiningDate" className="mb-3">
                      <Form.Label>{translateLabel("Joining Date")}</Form.Label>
                      <Form.Control
                        type="date"
                        name="joiningDate"
                        value={formData.joiningDate}
                        onChange={handleFormChange}
                      />
                    </Form.Group>
                  </Col>
                  <Col md={6}>
                    <Form.Group controlId="edit-teacher-dateOfBirth" className="mb-3">
                      <Form.Label>{translateLabel("Date of Birth")}</Form.Label>
                      <Form.Control
                        type="date"
                        name="dateOfBirth"
                        value={formData.dateOfBirth}
                        onChange={handleFormChange}
                      />
                    </Form.Group>
                  </Col>
                  <Col md={6}>
                    <Form.Group controlId="edit-teacher-motherName" className="mb-3">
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
                    <Form.Group controlId="edit-teacher-spouseName" className="mb-3">
                      <Form.Label>{translateLabel("Spouse's Name")}</Form.Label>
                      <Form.Control
                        type="text"
                        name="spouseName"
                        value={formData.spouseName}
                        onChange={handleFormChange}
                      />
                    </Form.Group>
                  </Col>
                  <Col md={4}>
                    <Form.Group controlId="edit-teacher-religion" className="mb-3">
                      <Form.Label>{translateLabel("Religion")}</Form.Label>
                      <Form.Control
                        type="text"
                        name="religion"
                        value={formData.religion}
                        onChange={handleFormChange}
                      />
                    </Form.Group>
                  </Col>
                  <Col md={4}>
                    <Form.Group controlId="edit-teacher-category" className="mb-3">
                      <Form.Label>{translateLabel("Category")}</Form.Label>
                      <Form.Select
                        name="category"
                        value={formData.category}
                        onChange={handleFormChange}
                      >
                        <option value="">{translateLabel("Select Category")}</option>
                        <option value="General">{translateLabel("General")}</option>
                        <option value="OBC">OBC</option>
                        <option value="SC">SC</option>
                        <option value="ST">ST</option>
                        <option value="EWS">EWS</option>
                      </Form.Select>
                    </Form.Group>
                  </Col>
                  <Col md={4}>
                    <Form.Group controlId="edit-teacher-nationality" className="mb-3">
                      <Form.Label>{translateLabel("Nationality")}</Form.Label>
                      <Form.Control
                        type="text"
                        name="nationality"
                        value={formData.nationality}
                        onChange={handleFormChange}
                      />
                    </Form.Group>
                  </Col>
                  <Col md={12}>
                    <Form.Group controlId="edit-teacher-languages" className="mb-3">
                      <Form.Label>{translateLabel("Languages (comma-separated)")}</Form.Label>
                      <Form.Control
                        type="text"
                        name="languages"
                        value={(formData.languages || []).join(', ')}
                        onChange={handleFormChange}
                        placeholder={translateLabel("e.g. Telugu, Samskrit, Hindi")}
                      />
                    </Form.Group>
                  </Col>
                </Row>
              </Tab>

              {/* Professional Information Tab */}
              <Tab eventKey="professional" title={translateLabel("Academic Info")}>
                <Row>
                  <Col md={6}>
                    <Form.Group controlId="edit-teacher-qualification" className="mb-3">
                      <Form.Label>{translateLabel("Qualification")}</Form.Label>
                      <Form.Control
                        type="text"
                        name="qualification"
                        value={formData.qualification}
                        onChange={handleFormChange}
                        placeholder={translateLabel("e.g. Shuklayajurveda Ghanapathi (MA)")}
                      />
                    </Form.Group>
                  </Col>
                  <Col md={6}>
                    <Form.Group controlId="edit-teacher-specialization" className="mb-3">
                      <Form.Label>{translateLabel("Specialization")}</Form.Label>
                      <Form.Control
                        type="text"
                        name="specialization"
                        value={formData.specialization}
                        onChange={handleFormChange}
                      />
                    </Form.Group>
                  </Col>
                  <Col md={6}>
                    <Form.Group controlId="edit-teacher-veda" className="mb-3">
                      <Form.Label>{translateLabel("Veda")}</Form.Label>
                      <Form.Control
                        type="text"
                        name="veda"
                        value={formData.veda}
                        onChange={handleFormChange}
                        placeholder={translateLabel("e.g. Shuklayajurveda")}
                      />
                    </Form.Group>
                  </Col>
                  <Col md={6}>
                    <Form.Group controlId="edit-teacher-shakha" className="mb-3">
                      <Form.Label>{translateLabel("Shakha")}</Form.Label>
                      <Form.Control
                        type="text"
                        name="shakha"
                        value={formData.shakha}
                        onChange={handleFormChange}
                        placeholder={translateLabel("e.g. Madhyandhina Shakha")}
                      />
                    </Form.Group>
                  </Col>
                  <Col md={12}>
                    <h6 className="mb-3">{translateLabel("Educational Background")}</h6>
                  </Col>
                  <Col md={12}>
                    <Form.Group controlId="edit-teacher-educationalBackground-moolanta" className="mb-3">
                      <Form.Label>{translateLabel("Moolanta")}</Form.Label>
                      <Form.Control
                        as="textarea"
                        rows={2}
                        name="educationalBackground.moolanta"
                        value={(formData.educationalBackground || {}).moolanta || ''}
                        onChange={handleFormChange}
                        placeholder={translateLabel("e.g. Shuklayajurveda (Madhyandina) Moolanta from...")}
                      />
                    </Form.Group>
                  </Col>
                  <Col md={12}>
                    <Form.Group controlId="edit-teacher-educationalBackground-kramanta" className="mb-3">
                      <Form.Label>{translateLabel("Kramanta (BA)")}</Form.Label>
                      <Form.Control
                        as="textarea"
                        rows={2}
                        name="educationalBackground.kramanta"
                        value={(formData.educationalBackground || {}).kramanta || ''}
                        onChange={handleFormChange}
                        placeholder={translateLabel("e.g. Shuklayajurveda (Madhyandina) Kramanta (BA) from...")}
                      />
                    </Form.Group>
                  </Col>
                  <Col md={12}>
                    <Form.Group controlId="edit-teacher-educationalBackground-ghananta" className="mb-3">
                      <Form.Label>{translateLabel("Ghananta (MA)")}</Form.Label>
                      <Form.Control
                        as="textarea"
                        rows={2}
                        name="educationalBackground.ghananta"
                        value={(formData.educationalBackground || {}).ghananta || ''}
                        onChange={handleFormChange}
                        placeholder={translateLabel("e.g. Shuklayajurveda (Madhyandina) Ghananta (MA) from...")}
                      />
                    </Form.Group>
                  </Col>
                  <Col md={6}>
                    <Form.Group controlId="edit-teacher-experience" className="mb-3">
                      <Form.Label>{translateLabel("Experience (Years)")}</Form.Label>
                      <Form.Control
                        type="number"
                        name="experience"
                        value={formData.experience}
                        onChange={handleFormChange}
                        min="0"
                      />
                    </Form.Group>
                  </Col>
                  <Col md={6}>
                    <Form.Group controlId="edit-teacher-subjects" className="mb-3">
                      <Form.Label>{translateLabel("Subjects (comma-separated)")}</Form.Label>
                      <Form.Control
                        type="text"
                        name="subjects"
                        value={(formData.subjects || []).join(', ')}
                        onChange={handleFormChange}
                        placeholder={translateLabel("e.g. Vedic Studies, Sanskrit Grammar")}
                      />
                    </Form.Group>
                  </Col>
                </Row>
              </Tab>

              {/* Address Information Tab */}
              <Tab eventKey="address" title={translateLabel("Address & Contact")}>
                <Row>
                  <Col md={12}>
                    <Form.Group controlId="edit-teacher-permanentAddress" className="mb-3">
                      <Form.Label>{translateLabel("Permanent Address")}</Form.Label>
                      <Form.Control
                        as="textarea"
                        rows={2}
                        name="permanentAddress"
                        value={formData.permanentAddress}
                        onChange={handleFormChange}
                        placeholder={translateLabel("Full permanent address")}
                      />
                    </Form.Group>
                  </Col>
                  <Col md={12}>
                    <Form.Group controlId="edit-teacher-address" className="mb-3">
                      <Form.Label>{translateLabel("Current Address")}</Form.Label>
                      <Form.Control
                        as="textarea"
                        rows={2}
                        name="address"
                        value={formData.address}
                        onChange={handleFormChange}
                        placeholder={translateLabel("Current residential address")}
                      />
                    </Form.Group>
                  </Col>
                </Row>
              </Tab>

              {/* Bank & ID Details Tab */}
              <Tab eventKey="bank" title={translateLabel("Bank & IDs")}>
                <Row>
                  <Col md={6}>
                    <Form.Group controlId="edit-teacher-aadhaarNumber" className="mb-3">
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
                    <Form.Group controlId="edit-teacher-panNumber" className="mb-3">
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
                  <Col md={6}>
                    <Form.Group controlId="edit-teacher-bankDetails-bankName" className="mb-3">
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
                    <Form.Group controlId="edit-teacher-bankDetails-accountNumber" className="mb-3">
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
                    <Form.Group controlId="edit-teacher-bankDetails-ifscCode" className="mb-3">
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
                    <Form.Group controlId="edit-teacher-bankDetails-bankAddress" className="mb-3">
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

              {/* Emergency Contact Tab */}
              <Tab eventKey="emergency" title={translateLabel("Emergency Contact")}>
                <Row>
                  <Col md={6}>
                    <Form.Group controlId="edit-teacher-emergencyContact-name" className="mb-3">
                      <Form.Label>{translateLabel("Contact Name")}</Form.Label>
                      <Form.Control
                        type="text"
                        name="emergencyContact.name"
                        value={formData.emergencyContact.name}
                        onChange={handleFormChange}
                      />
                    </Form.Group>
                  </Col>
                  <Col md={6}>
                    <Form.Group controlId="edit-teacher-emergencyContact-phone" className="mb-3">
                      <Form.Label>{translateLabel("Contact Phone")}</Form.Label>
                      <Form.Control
                        type="tel"
                        name="emergencyContact.phone"
                        value={formData.emergencyContact.phone}
                        onChange={handleFormChange}
                      />
                    </Form.Group>
                  </Col>
                  <Col md={6}>
                    <Form.Group controlId="edit-teacher-emergencyContact-relation" className="mb-3">
                      <Form.Label>{translateLabel("Relation")}</Form.Label>
                      <Form.Control
                        type="text"
                        name="emergencyContact.relation"
                        value={formData.emergencyContact.relation}
                        onChange={handleFormChange}
                        placeholder={translateLabel("e.g. Spouse, Parent, Sibling")}
                      />
                    </Form.Group>
                  </Col>
                  <Col md={12}>
                    <Form.Group controlId="edit-teacher-remarks" className="mb-3">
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
              {editingTeacher && (
                <Tab eventKey="student-audience" title={translateLabel("Assign students")} mountOnEnter>
                  <TeacherStudentAudience key={editingTeacher._id} teacherId={editingTeacher._id} departments={departments} />
                </Tab>
              )}
            </Tabs>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setShowModal(false)}>
              {translateLabel("Cancel")}
            </Button>
            {profileTab !== 'student-audience' && (
              <Button variant="primary" type="submit" disabled={loading}>
                {loading ? (
                  <>
                    <Spinner animation="border" size="sm" className="me-2" />
                    {editingTeacher ? translateLabel("Updating...") : translateLabel("Creating...")}
                  </>
                ) : (
                  editingTeacher ? translateLabel("Update Teacher") : translateLabel("Create Teacher")
                )}
              </Button>
            )}
          </Modal.Footer>
        </Form>
      </Modal>

      {/* Teacher Assignment Modal */}
      <Modal className="people-modal" show={showAssignmentModal} onHide={() => setShowAssignmentModal(false)} size="lg" scrollable>
        <Modal.Header closeLabel={translateLabel("Close")} closeButton>
          <Modal.Title>
            {translateLabel("Manage Assignments -") + " "}{assigningTeacher?.user?.fullName}
          </Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleAssignmentSubmit}>
          <Modal.Body>
            <Row>
              <Col md={12}>
                <Form.Group className="mb-3">
                  <TouchMultiSelect label={translateLabel("Departments")} value={assignmentData.departments}
                    onChange={selected => handleAssignmentChange('departments', selected)}>
                    {departments.map(dept => (
                      <option key={dept._id} value={dept._id}>
                        {dept.name} ({dept.code})
                      </option>
                    ))}
                  </TouchMultiSelect>
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <TouchMultiSelect label={translateLabel("Shakhas")} value={assignmentData.subDepartments} disabled={assignmentData.departments.length === 0}
                    onChange={selected => handleAssignmentChange('subDepartments', selected)}>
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
                  <TouchMultiSelect label={translateLabel("Batches")} value={assignmentData.batches} disabled={assignmentData.departments.length === 0}
                    onChange={selected => handleAssignmentChange('batches', selected)}>
                    {batches.map(batch => (
                      <option key={batch._id} value={batch._id}>
                        {batch.name} ({batch.code}) - {batch.academicYear}
                      </option>
                    ))}
                  </TouchMultiSelect>
                </Form.Group>
              </Col>
            </Row>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setShowAssignmentModal(false)}>
              {translateLabel("Cancel")}
            </Button>
            <Button variant="primary" type="submit" disabled={loading}>
              {loading ? (
                <>
                  <Spinner animation="border" size="sm" className="me-2" />
                  {translateLabel("Updating...")}
                </>
              ) : (
                translateLabel("Update Assignments")
              )}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </Container>
  );
};

export default TeacherManagement;
