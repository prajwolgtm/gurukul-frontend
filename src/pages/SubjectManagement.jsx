import { useLanguage as usePageLanguage } from '../i18n/language';
import { BookOpen, Search, Plus } from 'lucide-react';
import { AcademicHeader, AcademicEmpty } from './AcademicUI';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Badge, Button, Form, Modal, Spinner } from 'react-bootstrap';
import { examsAPI } from '../api/exams';
import teachersAPI from '../api/teachers';
import classesAPI from '../api/classes';
import { useAuth } from '../store/auth';
import { ROLES } from '../utils/roles';

const emptyForm = { name: '', code: '', description: '', classes: [], teachers: [] };
const idOf = value => value?._id || value;
const teacherId = teacher => teacher?.user?._id || teacher?.user || teacher?._id;
const teacherName = teacher => teacher?.user?.fullName || teacher?.fullName || teacher?.personalInfo?.fullName || teacher?.email || 'Teacher';

const SubjectManagement = () => {
  const { t: translateLabel } = usePageLanguage();
  const { user } = useAuth();
  const [subjects, setSubjects] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [classes, setClasses] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [message, setMessage] = useState(null);
  const isTeacher = user?.role === ROLES.TEACHER;
  const canEdit = [ROLES.ADMIN, ROLES.COORDINATOR, ROLES.PRINCIPAL, ROLES.HOD].includes(user?.role);
  const canDelete = [ROLES.ADMIN, ROLES.COORDINATOR, ROLES.PRINCIPAL].includes(user?.role);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [subjectResult, teacherResult, classResult] = await Promise.all([
        examsAPI.getSubjects({ includeInactive: canEdit }),
        canEdit ? teachersAPI.getTeachers({ status: 'active', isVerified: 'true', limit: 300 }) : {},
        canEdit ? classesAPI.getClasses({ status: 'active', limit: 300, showAllYears: 'true' }) : {}
      ]);
      setSubjects(subjectResult.subjects || []);
      setTeachers(teacherResult.teachers || teacherResult.data?.teachers || []);
      setClasses(classResult.classes || classResult.data?.classes || classResult.docs || []);
    } catch (error) {
      setMessage({ type: 'danger', text: error.response?.data?.message || 'Could not load subjects.' });
    } finally { setLoading(false); }
  }, [canEdit]);

  useEffect(() => { loadData(); }, [loadData]);
  const filtered = useMemo(() => subjects.filter(subject => `${subject.name} ${subject.code}`.toLowerCase().includes(search.toLowerCase())), [subjects, search]);
  const openCreate = () => { setEditing(null); setForm(emptyForm); setShowForm(true); };
  const openEdit = subject => {
    setEditing(subject);
    setForm({ name: subject.name || '', code: subject.code || '', description: subject.description || '', classes: (subject.classes || []).map(idOf), teachers: (subject.teachers || []).map(link => idOf(link.teacher)) });
    setShowForm(true);
  };
  const toggle = (field, value) => setForm(current => ({ ...current, [field]: current[field].includes(value) ? current[field].filter(id => id !== value) : [...current[field], value] }));
  const save = async event => {
    event.preventDefault(); setSaving(true);
    try {
      const payload = { ...form, teachers: form.teachers.map(teacher => ({ teacher })) };
      if (editing) await examsAPI.updateSubject(editing._id, payload); else await examsAPI.createSubject(payload);
      setMessage({ type: 'success', text: `Subject ${editing ? 'updated' : 'created'} successfully.` });
      setShowForm(false); await loadData();
    } catch (error) { setMessage({ type: 'danger', text: error.response?.data?.message || 'Could not save subject.' }); }
    finally { setSaving(false); }
  };
  const remove = async subject => {
    if (!window.confirm(subject.isActive ? translateLabel('Archive {name}?', { name: subject.name }) : translateLabel('Permanently delete archived subject {name}?', { name: subject.name }))) return;
    try { await examsAPI.deleteSubject(subject._id, !subject.isActive); setMessage({ type: 'success', text: 'Subject removed. Historical exam data is unchanged.' }); await loadData(); }
    catch (error) { setMessage({ type: 'danger', text: error.response?.data?.message || 'Could not remove subject.' }); }
  };

  return <div className="academic-page subject-page">
    <AcademicHeader title={translateLabel("Subjects")} description={isTeacher ? undefined : translateLabel("Link classes and assign teachers to each subject.")}>
      {canEdit && <Button onClick={openCreate}><Plus size={16} aria-hidden="true" />{" " + translateLabel("Add subject")}</Button>}
    </AcademicHeader>
    {message && <Alert variant={message.type} dismissible onClose={() => setMessage(null)}>{message.text}</Alert>}
    <div className="subject-toolbar">
      <div className="academic-search">
        <Search size={17} aria-hidden="true" />
        <Form.Control aria-label={translateLabel("Search subjects")} type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder={translateLabel("Search by subject name or code")} />
      </div>
      <span>{filtered.length} {filtered.length === 1 ? translateLabel("subject") : translateLabel("subjects")}</span>
    </div>
    {loading ? <div className="text-center py-5"><Spinner /></div> : <div className="subject-table-wrap">{filtered.length === 0 ? <AcademicEmpty icon={BookOpen} title={search ? translateLabel("No matching subjects") : translateLabel("No subjects yet")} /> : <table className="subject-table mobile-record-table"><thead><tr><th>{translateLabel("Subject")}</th><th>{translateLabel("Linked classes")}</th><th>{translateLabel("Assigned teachers")}</th><th>{translateLabel("Status")}</th>{canEdit && <th>{translateLabel("Actions")}</th>}</tr></thead><tbody>{filtered.map(subject => <tr key={subject._id} className={!subject.isActive ? 'is-inactive' : ''}>
      <td data-primary="true"><strong>{subject.name}</strong><span>{subject.code}</span></td>
      <td data-label="Linked classes"><div className="subject-chip-list">{(subject.classes || []).slice(0, 3).map(item => <Badge key={idOf(item)} bg="light" text="dark">{item.className || item.subject}</Badge>)}{!subject.classes?.length && <span className="text-muted">{translateLabel("Not linked")}</span>}</div></td>
      <td data-label="Assigned teachers"><div className="subject-teacher-list">{(subject.teachers || []).slice(0, 3).map(link => <span key={idOf(link.teacher)}>{teacherName(link.teacher)}</span>)}{!subject.teachers?.length && <span className="text-muted">{translateLabel("Inherited from class")}</span>}</div></td>
      <td data-label="Status"><Badge bg={subject.isActive ? 'success' : 'secondary'}>{subject.isActive ? translateLabel("Active") : translateLabel("Archived")}</Badge></td>
      {canEdit && <td data-label="Actions"><div className="subject-actions"><Button size="sm" variant="outline-primary" onClick={() => openEdit(subject)}>{translateLabel("Edit")}</Button>{canDelete && <Button size="sm" variant="outline-danger" onClick={() => remove(subject)}>{subject.isActive ? translateLabel("Archive") : translateLabel("Delete permanently")}</Button>}</div></td>}
    </tr>)}</tbody></table>}</div>}
    <Modal show={showForm} onHide={() => setShowForm(false)} size="lg" scrollable fullscreen="sm-down"><Form onSubmit={save}><Modal.Header closeLabel={translateLabel("Close")} closeButton><Modal.Title>{editing ? translateLabel("Edit subject") : translateLabel("Add subject")}</Modal.Title></Modal.Header><Modal.Body><div className="subject-form-grid">
      <Form.Group><Form.Label>{translateLabel("Subject name *")}</Form.Label><Form.Control required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></Form.Group>
      <Form.Group><Form.Label>{translateLabel("Subject code *")}</Form.Label><Form.Control required value={form.code} onChange={e => setForm({ ...form, code: e.target.value.toUpperCase() })} /></Form.Group>
      <Form.Group className="full"><Form.Label>{translateLabel("Description")}</Form.Label><Form.Control as="textarea" rows={2} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} /></Form.Group>
      <section className="subject-link-section full"><div><h2>{translateLabel("Linked classes")}</h2><p>{translateLabel("Class teachers and additional teachers inherit subject access.")}</p></div><div className="subject-option-grid">{classes.map(item => <label key={item._id} className={form.classes.includes(item._id) ? 'selected' : ''}><Form.Check checked={form.classes.includes(item._id)} onChange={() => toggle('classes', item._id)} /><span><strong>{item.className}</strong><small>{item.subject}</small></span></label>)}</div></section>
      <section className="subject-link-section full"><div><h2>{translateLabel("Direct teacher assignment")}</h2><p>{translateLabel("Add teachers who need this subject even when they are not linked through a class.")}</p></div><div className="subject-option-grid">{teachers.map(item => { const id = teacherId(item); return <label key={id} className={form.teachers.includes(id) ? 'selected' : ''}><Form.Check checked={form.teachers.includes(id)} onChange={() => toggle('teachers', id)} /><span><strong>{teacherName(item)}</strong><small>{item.user?.email || item.email || translateLabel("Teacher")}</small></span></label>; })}</div></section>
    </div></Modal.Body><Modal.Footer><Button variant="outline-secondary" onClick={() => setShowForm(false)}>{translateLabel("Cancel")}</Button><Button type="submit" disabled={saving}>{saving ? translateLabel("Saving...") : translateLabel("Save subject")}</Button></Modal.Footer></Form></Modal>
  </div>;
};

export default SubjectManagement;
