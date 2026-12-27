import { useLanguage as usePageLanguage } from '../i18n/language';
import { Plus } from 'lucide-react';
import { AcademicHeader } from './AcademicUI';
import React, { useState, useEffect } from 'react';
import { 
  Container, Row, Col, Card, Button, Form, Table, 
  Modal, Badge, Alert, Spinner, Tabs, Tab 
} from 'react-bootstrap';
import { useAuth } from '../store/auth';
import { ROLES } from '../utils/roles';
import { 
  getDepartments, createDepartment, updateDepartment, deleteDepartment,
  getSubDepartments, createSubDepartment, updateSubDepartment, deleteSubDepartment,
  getBatches, createBatch, updateBatch, deleteBatch
} from '../api/departments';

// Standard options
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

const DepartmentManagement = () => {
  const { t: translateLabel } = usePageLanguage();
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [departments, setDepartments] = useState([]);
  const [subDepartments, setSubDepartments] = useState([]);
  const [batches, setBatches] = useState([]);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  
  // Modal states
  const [showDeptModal, setShowDeptModal] = useState(false);
  const [showSubDeptModal, setShowSubDeptModal] = useState(false);
  const [showBatchModal, setShowBatchModal] = useState(false);
  const [showEditDeptModal, setShowEditDeptModal] = useState(false);
  const [selectedDepartment, setSelectedDepartment] = useState(null);
  const [selectedSubDepartment, setSelectedSubDepartment] = useState(null);
  
  // Form states
  const [deptForm, setDeptForm] = useState({ name: '', code: '', description: '', hodId: '' });
  const [subDeptForm, setSubDeptForm] = useState({ 
    name: '', code: '', department: '', description: '', coordinatorId: '' 
  });
  const [batchForm, setBatchForm] = useState({ 
    name: '', code: '', department: '', subDepartment: '', 
    academicYear: '', standard: '', maxStudents: '', classTeacherId: '' 
  });
  const [selectedBatch, setSelectedBatch] = useState(null);

  useEffect(() => {
    loadDepartments();
    loadSubDepartments();
    loadBatches();
  }, []);

  const loadDepartments = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await getDepartments();
      if (response.success) {
        // Handle both response.data and response.departments
        setDepartments(response.departments || response.data || []);
      } else {
        setError(response.message || 'Failed to load departments');
      }
    } catch (error) {
      console.error('Error loading departments:', error);
      setError(error?.response?.data?.message || 'Failed to load departments. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const loadSubDepartments = async () => {
    try {
      const response = await getSubDepartments();
      console.log('Sub-departments response:', response); // Debug log
      if (response.success) {
        setSubDepartments(response.subDepartments || response.data || []);
      } else {
        console.warn('Sub-departments response not successful:', response);
      }
    } catch (error) {
      console.error('Error loading sub-departments:', error);
      console.error('Error details:', error?.response?.data || error.message);
      // Don't show error for sub-departments - it's not critical
    }
  };

  const loadBatches = async () => {
    try {
      const response = await getBatches();
      console.log('Batches response:', response); // Debug log
      if (response.success) {
        setBatches(response.batches || response.data || []);
      } else {
        console.warn('Batches response not successful:', response);
      }
    } catch (error) {
      console.error('Error loading batches:', error);
      console.error('Error details:', error?.response?.data || error.message);
      // Don't show error for batches - it's not critical
    }
  };

  const handleDeptSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);
    try {
      // Prepare data - only include hodId if it's not empty
      const departmentData = {
        name: deptForm.name.trim(),
        code: deptForm.code.trim(),
        description: deptForm.description?.trim() || ''
      };
      
      // Only add hodId if it's provided and not empty
      if (deptForm.hodId && deptForm.hodId.toString().trim() !== '') {
        departmentData.hodId = deptForm.hodId;
      }
      
      const response = selectedDepartment 
        ? await updateDepartment(selectedDepartment.id || selectedDepartment._id, departmentData)
        : await createDepartment(departmentData);
      
      if (response.success) {
        setSuccess(selectedDepartment ? 'Department updated successfully!' : 'Department created successfully!');
        await loadDepartments(); // Reload data
        setDeptForm({ name: '', code: '', description: '', hodId: '' });
        setShowDeptModal(false);
        setShowEditDeptModal(false);
        setSelectedDepartment(null);
      } else {
        setError(response.message || 'Failed to save department');
      }
    } catch (error) {
      console.error('Error saving department:', error);
      const errorMessage = error?.response?.data?.message || 
                          error?.response?.data?.error || 
                          error?.message || 
                          'Failed to save department. Please try again.';
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleEditDepartment = (dept) => {
    setSelectedDepartment(dept);
    setDeptForm({
      name: dept.name || '',
      code: dept.code || '',
      description: dept.description || '',
      hodId: dept.hod?._id || dept.hod || ''
    });
    setShowEditDeptModal(true);
  };

  const handleEditSubDepartment = (subDept) => {
    setSelectedSubDepartment(subDept);
    setSubDeptForm({
      name: subDept.name || '',
      code: subDept.code || '',
      department: subDept.department?._id || subDept.department || '',
      description: subDept.description || '',
      coordinatorId: subDept.coordinator?._id || subDept.coordinator || ''
    });
    setShowSubDeptModal(true);
  };

  const handleEditBatch = (batch) => {
    setSelectedBatch(batch);
    // Extract sub-department ID - handle both populated object and direct ID
    const subDeptId = batch.subDepartment?._id || batch.subDepartment || null;
    console.log('Editing batch - subDepartment:', batch.subDepartment, 'extracted ID:', subDeptId);
    setBatchForm({
      name: batch.name || '',
      code: batch.code || '',
      department: batch.department?._id || batch.department || '',
      subDepartment: subDeptId || '', // Use empty string for null to match form select
      academicYear: batch.academicYear || '',
      standard: batch.standard || '',
      maxStudents: batch.maxStudents || '',
      classTeacherId: batch.classTeacher?._id || batch.classTeacher || ''
    });
    setShowBatchModal(true);
  };

  const handleDeleteDepartment = async (deptId) => {
    if (!window.confirm(translateLabel('Are you sure you want to delete this department? This action cannot be undone.'))) {
      return;
    }
    
    setError('');
    setSuccess('');
    setLoading(true);
    try {
      const response = await deleteDepartment(deptId);
      if (response.success) {
        setSuccess('Department deleted successfully!');
        await loadDepartments();
      } else {
        setError(response.message || 'Failed to delete department');
      }
    } catch (error) {
      console.error('Error deleting department:', error);
      setError(error?.response?.data?.message || 'Failed to delete department. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteBatch = async (batch) => {
    if (!window.confirm(translateLabel('Are you sure you want to delete this batch? This action cannot be undone.'))) {
      return;
    }
    
    setError('');
    setSuccess('');
    setLoading(true);
    try {
      const departmentId = batch.department?._id || batch.department;
      const batchId = batch.id || batch._id;
      
      if (!departmentId) {
        setError('Department ID is missing. Cannot delete batch.');
        setLoading(false);
        return;
      }
      
      const response = await deleteBatch(batchId, departmentId);
      if (response.success) {
        setSuccess('Batch deleted successfully!');
        await loadBatches();
        await loadDepartments();
      } else {
        setError(response.message || 'Failed to delete batch');
      }
    } catch (error) {
      console.error('Error deleting batch:', error);
      setError(error?.response?.data?.message || 'Failed to delete batch. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubDeptSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);
    
    // Validate required fields
    if (!subDeptForm.department) {
      setError('Please select a department');
      setLoading(false);
      return;
    }
    
    try {
      // Prepare data - only include coordinatorId if it's not empty
      const subDeptData = {
        name: subDeptForm.name.trim(),
        code: subDeptForm.code.trim(),
        description: subDeptForm.description?.trim() || '',
        department: subDeptForm.department
      };
      
      // Only add coordinatorId if it's provided and not empty
      if (subDeptForm.coordinatorId && subDeptForm.coordinatorId.toString().trim() !== '') {
        subDeptData.coordinatorId = subDeptForm.coordinatorId;
      }
      
      const response = selectedSubDepartment 
        ? await updateSubDepartment(selectedSubDepartment.id || selectedSubDepartment._id, subDeptData)
        : await createSubDepartment(subDeptData);
      
      if (response.success) {
        setSuccess(selectedSubDepartment ? 'Sub-department updated successfully!' : 'Sub-department created successfully!');
        // Reload sub-departments first, then departments
        await loadSubDepartments();
        await loadDepartments(); // Reload departments
        setSubDeptForm({ name: '', code: '', department: '', description: '', coordinatorId: '' });
        setShowSubDeptModal(false);
        setSelectedSubDepartment(null);
      } else {
        setError(response.message || 'Failed to save sub-department');
      }
    } catch (error) {
      console.error('Error saving sub-department:', error);
      const errorMessage = error?.response?.data?.message || 
                          error?.response?.data?.error || 
                          error?.message || 
                          'Failed to save sub-department. Please try again.';
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleBatchSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);
    
    // Validate required fields
    if (!batchForm.department) {
      setError('Please select a department');
      setLoading(false);
      return;
    }
    
    if (!batchForm.academicYear) {
      setError('Please enter an academic year');
      setLoading(false);
      return;
    }
    
    try {
      // Prepare data - use subDepartmentId for both create and update
      const batchData = {
        name: batchForm.name.trim(),
        code: batchForm.code.trim(),
        department: batchForm.department,
        academicYear: batchForm.academicYear.trim(),
        standard: batchForm.standard || undefined,
        maxStudents: batchForm.maxStudents ? parseInt(batchForm.maxStudents) : null // null = unlimited
      };
      
      // Handle subDepartmentId - always include when updating, optional when creating
      if (selectedBatch) {
        // When updating, always send subDepartmentId (even if null/empty to clear it)
        // Convert empty string, null, or undefined to null for backend
        const subDeptValue = (batchForm.subDepartment && batchForm.subDepartment.toString().trim() !== '') 
          ? batchForm.subDepartment.toString().trim()
          : null;
        batchData.subDepartmentId = subDeptValue;
        console.log('Updating batch - subDepartmentId:', subDeptValue, 'from form value:', batchForm.subDepartment, 'batchData:', batchData);
      } else {
        // When creating, only add if provided and not empty
      if (batchForm.subDepartment && batchForm.subDepartment.toString().trim() !== '') {
          batchData.subDepartmentId = batchForm.subDepartment.toString().trim();
        }
      }
      
      // Handle classTeacherId - always include when updating, optional when creating
      if (selectedBatch) {
        // When updating, always send classTeacherId (even if empty to clear it)
        batchData.classTeacherId = batchForm.classTeacherId && batchForm.classTeacherId.toString().trim() !== '' 
          ? batchForm.classTeacherId 
          : '';
      } else {
        // When creating, only add if provided and not empty
      if (batchForm.classTeacherId && batchForm.classTeacherId.toString().trim() !== '') {
        batchData.classTeacherId = batchForm.classTeacherId;
        }
      }
      
      const response = selectedBatch 
        ? await updateBatch(selectedBatch.id || selectedBatch._id, batchData)
        : await createBatch(batchData);
      
      if (response.success) {
        setSuccess(selectedBatch ? 'Batch updated successfully!' : 'Batch created successfully!');
        await loadBatches(); // Reload batches
        await loadDepartments(); // Reload departments
        setBatchForm({ name: '', code: '', department: '', subDepartment: '', academicYear: '', standard: '', maxStudents: '', classTeacherId: '' });
        setShowBatchModal(false);
        setSelectedBatch(null);
      } else {
        setError(response.message || 'Failed to save batch');
      }
    } catch (error) {
      console.error('Error saving batch:', error);
      const errorMessage = error?.response?.data?.message || 
                          error?.response?.data?.error || 
                          error?.message || 
                          'Failed to save batch. Please try again.';
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const canManageDepartments = user?.role === ROLES.ADMIN || user?.role === ROLES.PRINCIPAL;
  const canManageSubDepartments = canManageDepartments || user?.role === ROLES.HOD;
  const canManageBatches = canManageSubDepartments;

  if (loading) {
    return (
      <div className="text-center p-5">
        <Spinner animation="border" role="status">
          <span className="visually-hidden">{translateLabel("Loading...")}</span>
        </Spinner>
      </div>
    );
  }

  return (
    <Container fluid className="academic-page">
      <AcademicHeader title={translateLabel("Departments")} description={translateLabel("View Vedas, their branches and the batches assigned to each.")} />

      {error && (
        <Alert variant="danger" onClose={() => setError('')} dismissible>
          {translateLabel(error)}
        </Alert>
      )}

      {success && (
        <Alert variant="success" onClose={() => setSuccess('')} dismissible>
          {translateLabel(success)}
        </Alert>
      )}

      <Tabs defaultActiveKey="departments" className="mb-4">
        <Tab eventKey="departments" title={translateLabel("Departments")}>
          <Card>
            <Card.Header className="d-flex justify-content-between align-items-center">
              <span>{translateLabel("Departments") + " "}<span className="text-muted ms-1">{departments.length}</span></span>
              {canManageDepartments && (
                <Button variant="primary" size="sm" onClick={() => {
                setDeptForm({ name: '', code: '', description: '', hodId: '' });
                setSelectedDepartment(null);
                setShowDeptModal(true);
              }}>
                  <Plus size={16} aria-hidden="true" />{" " + translateLabel("Add Department")}
                </Button>
              )}
            </Card.Header>
            <Card.Body>
              {departments.length === 0 ? (
                <div className="text-center py-4">
                  <p className="text-muted">{translateLabel("No departments found. Create your first department to get started.")}</p>
                </div>
              ) : (
                <Table striped hover responsive className="mobile-record-table">
                  <thead>
                    <tr>
                      <th>{translateLabel("Code")}</th>
                      <th>{translateLabel("Name")}</th>
                      <th>{translateLabel("Description")}</th>
                      <th>HOD</th>
                      <th>{translateLabel("Students")}</th>
                      <th>{translateLabel("Batches")}</th>
                      <th>{translateLabel("Actions")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {departments.map(dept => (
                      <tr key={dept._id || dept.id}>
                        <td data-label="Code"><Badge bg="primary">{dept.code}</Badge></td>
                        <td data-label="Veda" data-primary="true"><strong>{dept.name}</strong></td>
                        <td data-label="Description">{dept.description || <span className="text-muted">-</span>}</td>
                        <td data-label="HOD">
                          {dept.hod ? (
                            <span>{dept.hod.fullName || dept.hod}</span>
                          ) : (
                            <span className="text-muted">{translateLabel("Not assigned")}</span>
                          )}
                        </td>
                        <td data-label="Students"><Badge bg="info">{dept.totalStudents || 0}</Badge></td>
                        <td data-label="Batches"><Badge bg="secondary">{dept.totalBatches || 0}</Badge></td>
                        <td data-label="Actions">
                          {canManageDepartments && (
                            <div className="btn-group btn-group-sm">
                              <Button 
                                variant="outline-primary" 
                                size="sm" 
                                onClick={() => handleEditDepartment(dept)}
                              >
                                {translateLabel("Edit")}
                              </Button>
                              <Button 
                                variant="outline-danger" 
                                size="sm" 
                                onClick={() => handleDeleteDepartment(dept.id || dept._id)}
                              >
                                {translateLabel("Delete")}
                              </Button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              )}
            </Card.Body>
          </Card>
        </Tab>

        <Tab eventKey="subdepartments" title={translateLabel("Sub-Departments")}>
          <Card>
            <Card.Header className="d-flex justify-content-between align-items-center">
              <span>{translateLabel("Sub-departments") + " "}<span className="text-muted ms-1">{subDepartments.length}</span></span>
              {canManageSubDepartments && (
                <Button variant="primary" size="sm" onClick={() => {
                  setSubDeptForm({ name: '', code: '', department: '', description: '', coordinatorId: '' });
                  setSelectedSubDepartment(null);
                  setShowSubDeptModal(true);
                }}>
                  <Plus size={16} aria-hidden="true" />{" " + translateLabel("Add Sub-Department")}
                </Button>
              )}
            </Card.Header>
            <Card.Body>
              {subDepartments.length === 0 ? (
                <div className="text-center py-4">
                  <p className="text-muted">{translateLabel("No sub-departments found. Create your first sub-department to get started.")}</p>
                </div>
              ) : (
                <Table striped hover responsive className="mobile-record-table">
                  <thead>
                    <tr>
                      <th>{translateLabel("Code")}</th>
                      <th>{translateLabel("Name")}</th>
                      <th>{translateLabel("Department")}</th>
                      <th>{translateLabel("Coordinator")}</th>
                      <th>{translateLabel("Students")}</th>
                      <th>{translateLabel("Batches")}</th>
                      <th>{translateLabel("Actions")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {subDepartments.map(subDept => (
                      <tr key={subDept._id || subDept.id}>
                        <td data-label="Code"><Badge bg="success">{subDept.code}</Badge></td>
                        <td data-label="Shakha" data-primary="true"><strong>{subDept.name}</strong></td>
                        <td data-label="Veda">
                          {subDept.department ? (
                            <Badge bg="primary">
                              {subDept.department.name || subDept.department} ({subDept.department.code || ''})
                            </Badge>
                          ) : (
                            <span className="text-muted">-</span>
                          )}
                        </td>
                        <td data-label="Coordinator">
                          {subDept.coordinator ? (
                            <span>{subDept.coordinator.fullName || subDept.coordinator}</span>
                          ) : (
                            <span className="text-muted">{translateLabel("Not assigned")}</span>
                          )}
                        </td>
                        <td data-label="Students"><Badge bg="info">{subDept.totalStudents || 0}</Badge></td>
                        <td data-label="Batches"><Badge bg="secondary">{subDept.totalBatches || 0}</Badge></td>
                        <td data-label="Actions">
                          {canManageSubDepartments && (
                            <div className="btn-group btn-group-sm">
                              <Button 
                                variant="outline-primary" 
                                size="sm"
                                onClick={() => handleEditSubDepartment(subDept)}
                              >
                                {translateLabel("Edit")}
                              </Button>
                              <Button variant="outline-danger" size="sm">{translateLabel("Delete")}</Button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              )}
            </Card.Body>
          </Card>
        </Tab>

        <Tab eventKey="batches" title={translateLabel("Batches")}>
          <Card>
            <Card.Header className="d-flex justify-content-between align-items-center">
              <span>{translateLabel("Batches") + " "}<span className="text-muted ms-1">{batches.length}</span></span>
              {canManageBatches && (
                <Button variant="primary" size="sm" onClick={() => {
                  setBatchForm({ name: '', code: '', department: '', subDepartment: '', academicYear: '', standard: '', maxStudents: '', classTeacherId: '' });
                  setSelectedBatch(null);
                  setShowBatchModal(true);
                }}>
                  <Plus size={16} aria-hidden="true" />{" " + translateLabel("Add Batch")}
                </Button>
              )}
            </Card.Header>
            <Card.Body>
              {batches.length === 0 ? (
                <div className="text-center py-4">
                  <p className="text-muted">{translateLabel("No batches found. Create your first batch to get started.")}</p>
                </div>
              ) : (
                <Table striped hover responsive className="mobile-record-table">
                  <thead>
                    <tr>
                      <th>{translateLabel("Code")}</th>
                      <th>{translateLabel("Name")}</th>
                      <th>{translateLabel("Department")}</th>
                      <th>{translateLabel("Sub-Dept")}</th>
                      <th>{translateLabel("Academic Year")}</th>
                      <th>{translateLabel("Standard")}</th>
                      <th>{translateLabel("Students")}</th>
                      <th>{translateLabel("Class Teacher")}</th>
                      <th>{translateLabel("Actions")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {batches.map(batch => (
                      <tr key={batch._id || batch.id}>
                        <td data-label="Code"><Badge bg="warning">{batch.code}</Badge></td>
                        <td data-label="Batch" data-primary="true"><strong>{batch.name}</strong></td>
                        <td data-label="Veda">
                          {batch.department ? (
                            <Badge bg="primary">
                              {batch.department.name || batch.department} ({batch.department.code || ''})
                            </Badge>
                          ) : (
                            <span className="text-muted">-</span>
                          )}
                        </td>
                        <td data-label="Shakha">
                          {batch.subDepartment ? (
                            <Badge bg="success">
                              {batch.subDepartment.name || batch.subDepartment} ({batch.subDepartment.code || ''})
                            </Badge>
                          ) : (
                            <span className="text-muted">-</span>
                          )}
                        </td>
                        <td data-label="Academic year">{batch.academicYear}</td>
                        <td data-label="Standard"><Badge bg="info">{batch.standard || translateLabel("N/A")}</Badge></td>
                        <td data-label="Students">
                          <Badge bg="info">
                            {batch.currentStudentCount || 0} {batch.maxStudents ? `/ ${batch.maxStudents}` : translateLabel("(Unlimited)")}
                          </Badge>
                        </td>
                        <td data-label="Class teacher">
                          {batch.classTeacher ? (
                            <span>{batch.classTeacher.fullName || batch.classTeacher}</span>
                          ) : (
                            <span className="text-muted">{translateLabel("Not assigned")}</span>
                          )}
                        </td>
                        <td data-label="Actions">
                          {canManageBatches && (
                            <div className="btn-group btn-group-sm">
                              <Button 
                                variant="outline-primary" 
                                size="sm"
                                onClick={() => handleEditBatch(batch)}
                              >
                                {translateLabel("Edit")}
                              </Button>
                              <Button 
                                variant="outline-danger" 
                                size="sm"
                                onClick={() => handleDeleteBatch(batch)}
                              >
                                {translateLabel("Delete")}
                              </Button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              )}
            </Card.Body>
          </Card>
        </Tab>
      </Tabs>

      {/* Add Department Modal */}
      <Modal show={showDeptModal} onHide={() => { 
        setShowDeptModal(false); 
        setDeptForm({ name: '', code: '', description: '', hodId: '' }); 
      }}>
        <Modal.Header closeLabel={translateLabel("Close")} closeButton>
          <Modal.Title>{translateLabel("Add Department")}</Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleDeptSubmit}>
          <Modal.Body>
            <Form.Group className="mb-3">
              <Form.Label>{translateLabel("Department Name *")}</Form.Label>
              <Form.Control
                type="text"
                value={deptForm.name}
                onChange={(e) => setDeptForm({...deptForm, name: e.target.value})}
                placeholder={translateLabel("e.g., Rigveda Department")}
                required
              />
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label>{translateLabel("Department Code *")}</Form.Label>
              <Form.Control
                type="text"
                value={deptForm.code}
                onChange={(e) => setDeptForm({...deptForm, code: e.target.value.toUpperCase()})}
                placeholder={translateLabel("e.g., RIG")}
                required
                maxLength={10}
              />
              <Form.Text className="text-muted">{translateLabel("Code will be automatically converted to uppercase")}</Form.Text>
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label>{translateLabel("Description")}</Form.Label>
              <Form.Control
                as="textarea"
                rows={3}
                value={deptForm.description}
                onChange={(e) => setDeptForm({...deptForm, description: e.target.value})}
                placeholder={translateLabel("Optional description of the department")}
              />
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => { 
              setShowDeptModal(false); 
              setDeptForm({ name: '', code: '', description: '', hodId: '' }); 
            }}>
              {translateLabel("Cancel")}
            </Button>
            <Button variant="primary" type="submit" disabled={loading}>
              {loading ? translateLabel("Creating...") : translateLabel("Create Department")}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* Edit Department Modal */}
      <Modal show={showEditDeptModal} onHide={() => { 
        setShowEditDeptModal(false); 
        setSelectedDepartment(null);
        setDeptForm({ name: '', code: '', description: '', hodId: '' }); 
      }}>
        <Modal.Header closeLabel={translateLabel("Close")} closeButton>
          <Modal.Title>{translateLabel("Edit Department:") + " "}{selectedDepartment?.name}</Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleDeptSubmit}>
          <Modal.Body>
            <Form.Group className="mb-3">
              <Form.Label>{translateLabel("Department Name *")}</Form.Label>
              <Form.Control
                type="text"
                value={deptForm.name}
                onChange={(e) => setDeptForm({...deptForm, name: e.target.value})}
                required
              />
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label>{translateLabel("Department Code *")}</Form.Label>
              <Form.Control
                type="text"
                value={deptForm.code}
                onChange={(e) => setDeptForm({...deptForm, code: e.target.value.toUpperCase()})}
                required
                maxLength={10}
              />
              <Form.Text className="text-muted">{translateLabel("Code will be automatically converted to uppercase")}</Form.Text>
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label>{translateLabel("Description")}</Form.Label>
              <Form.Control
                as="textarea"
                rows={3}
                value={deptForm.description}
                onChange={(e) => setDeptForm({...deptForm, description: e.target.value})}
              />
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => { 
              setShowEditDeptModal(false); 
              setSelectedDepartment(null);
              setDeptForm({ name: '', code: '', description: '', hodId: '' }); 
            }}>
              {translateLabel("Cancel")}
            </Button>
            <Button variant="primary" type="submit" disabled={loading}>
              {loading ? translateLabel("Updating...") : translateLabel("Update Department")}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* Sub-Department Modal */}
      <Modal show={showSubDeptModal} onHide={() => { 
        setShowSubDeptModal(false); 
        setSubDeptForm({ name: '', code: '', department: '', description: '', coordinatorId: '' }); 
        setSelectedSubDepartment(null);
      }}>
        <Modal.Header closeLabel={translateLabel("Close")} closeButton>
          <Modal.Title>{selectedSubDepartment ? translateLabel("Edit") : translateLabel("Add")}{" " + translateLabel("Sub-Department")}</Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleSubDeptSubmit}>
          <Modal.Body>
            <Form.Group className="mb-3">
              <Form.Label>{translateLabel("Parent Department *")}</Form.Label>
              <Form.Select
                value={subDeptForm.department}
                onChange={(e) => setSubDeptForm({...subDeptForm, department: e.target.value})}
                required
                disabled={!!selectedSubDepartment}
              >
                <option value="">{translateLabel("Select Department")}</option>
                {departments.map(dept => (
                  <option key={dept._id || dept.id} value={dept._id || dept.id}>
                    {dept.name} ({dept.code})
                  </option>
                ))}
              </Form.Select>
              {selectedSubDepartment && (
                <Form.Text className="text-muted">{translateLabel("Department cannot be changed after creation")}</Form.Text>
              )}
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label>{translateLabel("Sub-Department Name *")}</Form.Label>
              <Form.Control
                type="text"
                value={subDeptForm.name}
                onChange={(e) => setSubDeptForm({...subDeptForm, name: e.target.value})}
                placeholder={translateLabel("e.g., Prathama Section")}
                required
              />
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label>{translateLabel("Sub-Department Code *")}</Form.Label>
              <Form.Control
                type="text"
                value={subDeptForm.code}
                onChange={(e) => setSubDeptForm({...subDeptForm, code: e.target.value.toUpperCase()})}
                placeholder={translateLabel("e.g., PRATHAMA")}
                required
                maxLength={10}
              />
              <Form.Text className="text-muted">{translateLabel("Code will be automatically converted to uppercase")}</Form.Text>
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label>{translateLabel("Description")}</Form.Label>
              <Form.Control
                as="textarea"
                rows={3}
                value={subDeptForm.description}
                onChange={(e) => setSubDeptForm({...subDeptForm, description: e.target.value})}
                placeholder={translateLabel("Optional description of the sub-department")}
              />
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => { 
              setShowSubDeptModal(false); 
              setSubDeptForm({ name: '', code: '', department: '', description: '', coordinatorId: '' }); 
              setSelectedSubDepartment(null);
            }}>
              {translateLabel("Cancel")}
            </Button>
            <Button variant="primary" type="submit" disabled={loading}>
              {loading ? (selectedSubDepartment ? translateLabel("Updating...") : translateLabel("Creating...")) : (selectedSubDepartment ? translateLabel("Update") : translateLabel("Create"))}{" " + translateLabel("Sub-Department")}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* Batch Modal */}
      <Modal show={showBatchModal} onHide={() => { 
        setShowBatchModal(false); 
        setBatchForm({ name: '', code: '', department: '', subDepartment: '', academicYear: '', standard: '', maxStudents: '', classTeacherId: '' }); 
        setSelectedBatch(null);
      }}>
        <Modal.Header closeLabel={translateLabel("Close")} closeButton>
          <Modal.Title>{selectedBatch ? translateLabel("Edit") : translateLabel("Add")}{" " + translateLabel("Batch")}</Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleBatchSubmit}>
          <Modal.Body>
            <Form.Group className="mb-3">
              <Form.Label>{translateLabel("Department *")}</Form.Label>
              <Form.Select
                value={batchForm.department}
                onChange={(e) => {
                  setBatchForm({...batchForm, department: e.target.value, subDepartment: ''});
                }}
                required
                disabled={!!selectedBatch}
              >
                <option value="">{translateLabel("Select Department")}</option>
                {departments.map(dept => (
                  <option key={dept._id || dept.id} value={dept._id || dept.id}>
                    {dept.name} ({dept.code})
                  </option>
                ))}
              </Form.Select>
              {selectedBatch && (
                <Form.Text className="text-muted">{translateLabel("Department cannot be changed after creation")}</Form.Text>
              )}
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label>{translateLabel("Sub-Department (Optional)")}</Form.Label>
              <Form.Select
                value={batchForm.subDepartment}
                onChange={(e) => setBatchForm({...batchForm, subDepartment: e.target.value})}
                disabled={!batchForm.department}
              >
                <option value="">{translateLabel("None - Department level batch")}</option>
                {batchForm.department && subDepartments
                  .filter(subDept => {
                    const deptId = subDept.department?._id || subDept.department;
                    return deptId === batchForm.department || deptId?.toString() === batchForm.department;
                  })
                  .map(subDept => (
                    <option key={subDept._id || subDept.id} value={subDept._id || subDept.id}>
                      {subDept.name} ({subDept.code})
                    </option>
                  ))}
              </Form.Select>
              {!batchForm.department && (
                <Form.Text className="text-muted">{translateLabel("Please select a department first")}</Form.Text>
              )}
              {batchForm.department && subDepartments.filter(subDept => {
                const deptId = subDept.department?._id || subDept.department;
                return deptId === batchForm.department || deptId?.toString() === batchForm.department;
              }).length === 0 && (
                <Form.Text className="text-muted">{translateLabel("No sub-departments available for this department")}</Form.Text>
              )}
            </Form.Group>
            <Row>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>{translateLabel("Batch Name *")}</Form.Label>
                  <Form.Control
                    type="text"
                    value={batchForm.name}
                    onChange={(e) => setBatchForm({...batchForm, name: e.target.value})}
                    placeholder={translateLabel("e.g., First Year Batch")}
                    required
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>{translateLabel("Batch Code *")}</Form.Label>
                  <Form.Control
                    type="text"
                    value={batchForm.code}
                    onChange={(e) => setBatchForm({...batchForm, code: e.target.value.toUpperCase()})}
                    placeholder={translateLabel("e.g., FY2024")}
                    required
                    maxLength={20}
                  />
                  <Form.Text className="text-muted">{translateLabel("Code will be automatically converted to uppercase")}</Form.Text>
                </Form.Group>
              </Col>
            </Row>
            <Form.Group className="mb-3">
              <Form.Label>{translateLabel("Sub-Department (Optional)")}</Form.Label>
              <Form.Select
                value={batchForm.subDepartment}
                onChange={(e) => setBatchForm({...batchForm, subDepartment: e.target.value})}
                disabled={!batchForm.department}
              >
                <option value="">{translateLabel("None (Batch belongs to department only)")}</option>
                {batchForm.department && subDepartments
                  .filter(subDept => (subDept.department?._id || subDept.department) === batchForm.department)
                  .map(subDept => (
                    <option key={subDept._id || subDept.id} value={subDept._id || subDept.id}>
                      {subDept.name} ({subDept.code})
                    </option>
                  ))}
              </Form.Select>
              <Form.Text className="text-muted">
                {translateLabel("Select a sub-department if this batch belongs to a specific sub-department. Leave empty if the batch belongs to the department only.")}
              </Form.Text>
            </Form.Group>
            <Row>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>{translateLabel("Academic Year *")}</Form.Label>
                  <Form.Control
                    type="text"
                    value={batchForm.academicYear}
                    onChange={(e) => setBatchForm({...batchForm, academicYear: e.target.value})}
                    placeholder={translateLabel("e.g., 2024-2025")}
                    required
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>{translateLabel("Standard")}</Form.Label>
                  <Form.Select
                    name="standard"
                    value={batchForm.standard}
                    onChange={(e) => setBatchForm({...batchForm, standard: e.target.value})}
                  >
                    <option value="">{translateLabel("Select Standard (Optional)")}</option>
                    {STANDARD_OPTIONS.map(standard => (
                      <option key={standard} value={standard}>
                        {standard}
                      </option>
                    ))}
                  </Form.Select>
                  <Form.Text className="text-muted">
                    {translateLabel("Select the standard/class level for this batch (for classification only)")}
                  </Form.Text>
                </Form.Group>
              </Col>
            </Row>
            <Form.Group className="mb-3">
              <Form.Label>{translateLabel("Max Students (Optional)")}</Form.Label>
              <Form.Control
                type="number"
                min="1"
                value={batchForm.maxStudents}
                onChange={(e) => setBatchForm({...batchForm, maxStudents: e.target.value ? parseInt(e.target.value) : ''})}
                placeholder={translateLabel("Leave empty for unlimited")}
              />
              <Form.Text className="text-muted">{translateLabel("Maximum number of students allowed in this batch. Leave empty for unlimited students.")}</Form.Text>
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => { 
              setShowBatchModal(false); 
              setBatchForm({ name: '', code: '', department: '', subDepartment: '', academicYear: '', standard: '', maxStudents: '', classTeacherId: '' }); 
              setSelectedBatch(null);
            }}>
              {translateLabel("Cancel")}
            </Button>
            <Button variant="primary" type="submit" disabled={loading}>
              {loading ? (selectedBatch ? translateLabel("Updating...") : translateLabel("Creating...")) : (selectedBatch ? translateLabel("Update") : translateLabel("Create"))}{" " + translateLabel("Batch")}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </Container>
  );
};

export default DepartmentManagement;
