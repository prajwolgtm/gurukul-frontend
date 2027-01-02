import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { useAuth } from '../store/auth';
import ExamManagement from './ExamManagement';
import examsAPI, { examMarksAPI } from '../api/exams';
import academicAPI from '../api/academic';
import teachersAPI from '../api/teachers';
import { getCurrentAcademicYear, getAcademicYearList } from '../api/academicYear';

jest.mock('../store/auth', () => ({
  useAuth: jest.fn()
}));
jest.mock('../api/academic', () => ({
  getDepartments: jest.fn()
}));
jest.mock('../api/teachers', () => ({
  getTeachers: jest.fn()
}));
jest.mock('../api/students', () => ({
  getStudents: jest.fn()
}));
jest.mock('../api/academicYear', () => ({
  getCurrentAcademicYear: jest.fn(),
  getAcademicYearList: jest.fn()
}));
jest.mock('../api/exams', () => ({
  __esModule: true,
  default: { getSubjects: jest.fn(), getExams: jest.fn(), getExam: jest.fn(), deleteExam: jest.fn() },
  examMarksAPI: { getExamMarks: jest.fn(), bulkSaveSubjectMarks: jest.fn() }
}));

test('marks entry sorts admission numbers newest first, filters by standard and preserves edits', async () => {
  useAuth.mockReturnValue({ user: { _id: 'admin', role: 'Admin' } });
  const subject = { subject: { _id: 'subject-1', name: 'Sanskrit' }, maxMarks: 100 };
  const exam = {
    _id: 'exam-1', name: 'Sample Exam', status: 'scheduled', examType: 'unit',
    examDate: '2026-12-27', selectionType: 'department', subjects: [subject]
  };
  const eligibleStudents = [
    { _id: 'asha', fullName: 'Asha Test', admissionNo: '9/2025', currentStandard: 'Pratham 1st Year' },
    { _id: 'karan', fullName: 'Karan Test', admissionNo: '12/2025', currentStandard: 'Pratham 2nd Year' },
    { _id: 'zoya', fullName: 'Zoya Test', admissionNo: '2/2026', currentStandard: 'Pratham 1st Year' },
    { _id: 'iman', fullName: 'Iman Test', admissionNo: '110/2024' }
  ];
  examsAPI.getSubjects.mockResolvedValue({ subjects: [] });
  academicAPI.getDepartments.mockResolvedValue({ departments: [] });
  teachersAPI.getTeachers.mockResolvedValue({ teachers: [] });
  getCurrentAcademicYear.mockResolvedValue({ success: true, data: { academicYear: '2026-2027' } });
  getAcademicYearList.mockResolvedValue({ success: true, data: [{ value: '2026-2027', isCurrent: true }] });
  examsAPI.getExams.mockResolvedValue({ exams: [exam], total: 1 });
  examsAPI.getExam.mockResolvedValue({ exam: { ...exam, instructions: 'Bring a pencil.', remarks: 'Check attendance before grading.' }, eligibleStudents });
  examMarksAPI.getExamMarks.mockResolvedValue({ examMarks: [] });
  examMarksAPI.bulkSaveSubjectMarks.mockImplementation(async (_exam, _subject, rows) => ({
    success: true, results: { success: rows.map(row => ({
      student: row.student, subjectMark: { subject: 'subject-1', marksObtained: Number(row.marksObtained) }
    })), errors: [] }
  }));

  const { unmount } = render(<MemoryRouter><ExamManagement /></MemoryRouter>);
  fireEvent.click(await screen.findByTitle('Manage marks'));
  const dialog = within(await screen.findByRole('dialog'));
  const admission = dialog.getByRole('columnheader', { name: 'Admission' });
  expect(admission).toHaveAttribute('aria-sort', 'descending');
  const table = within(dialog.getByRole('table', { name: 'Marks Entry' }));
  const order = () => table.getAllByRole('row').slice(1)
    .map(row => within(row).getAllByRole('cell')[0].textContent);
  expect(order()).toEqual(['2/2026', '12/2025', '9/2025', '110/2024']);

  fireEvent.click(dialog.getByRole('button', { name: 'Next student Karan Test' }));
  const karanMarks = dialog.getByRole('spinbutton', { name: 'Marks for Karan Test' });
  expect(karanMarks.closest('tr')).toHaveAttribute('data-mobile-current', 'true');
  expect(within(karanMarks.closest('tr')).getByText('Karan Test')).toHaveFocus();
  fireEvent.change(karanMarks, { target: { value: '78' } });
  fireEvent.click(dialog.getByRole('button', { name: 'Next student Asha Test' }));
  const detailsToggle = dialog.getByText('Instructions & remarks');
  const details = detailsToggle.closest('details');
  expect(details).not.toHaveAttribute('open');
  fireEvent.click(detailsToggle);
  expect(details).toHaveAttribute('open');
  expect(within(details).getByText('Bring a pencil.')).toBeVisible();
  expect(within(details).getByText('Check attendance before grading.')).toBeVisible();
  expect(dialog.getByRole('spinbutton', { name: 'Marks for Karan Test' })).toHaveValue(78);
  fireEvent.change(dialog.getByLabelText('Standard'), { target: { value: 'pratham 1st year' } });
  expect(order()).toEqual(['2/2026', '9/2025']);
  fireEvent.click(dialog.getByRole('button', { name: 'Student', exact: true }));
  expect(order()).toEqual(['9/2025', '2/2026']);
  fireEvent.click(dialog.getByRole('button', { name: 'Admission', exact: true }));
  fireEvent.click(dialog.getByRole('button', { name: 'Admission', exact: true }));
  expect(admission).toHaveAttribute('aria-sort', 'ascending');
  expect(order()).toEqual(['9/2025', '2/2026']);
  fireEvent.change(dialog.getByLabelText('Search Students'), { target: { value: 'zoya' } });
  expect(order()).toEqual(['2/2026']);
  expect(dialog.queryByRole('button', { name: /Next student/ })).not.toBeInTheDocument();

  await waitFor(() => expect(examMarksAPI.bulkSaveSubjectMarks).toHaveBeenCalledWith('exam-1', 'subject-1', [
    expect.objectContaining({ student: 'karan', marksObtained: '78' })
  ]), { timeout: 3500 });
  expect(await dialog.findByText('Marks saved')).toBeVisible();
  const confirm = jest.spyOn(window, 'confirm').mockReturnValue(false);
  fireEvent.click(dialog.getAllByRole('button', { name: 'Close', exact: true }).at(-1));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  fireEvent.click(screen.getByTitle('Delete exam'));
  expect(confirm).toHaveBeenCalledWith('Permanently delete Sample Exam?');
  expect(examsAPI.deleteExam).not.toHaveBeenCalled();
  confirm.mockRestore();

  unmount();
  render(<MemoryRouter initialEntries={['/exams?exam=exam-1&subject=subject-1&student=karan']}><ExamManagement /></MemoryRouter>);
  const studentDialog = within(await screen.findByRole('dialog'));
  expect(studentDialog.getByLabelText('Search Students')).toHaveValue('12/2025');
  expect(studentDialog.getByRole('spinbutton', { name: 'Marks for Karan Test' })).toBeVisible();
  expect(studentDialog.queryByRole('spinbutton', { name: 'Marks for Zoya Test' })).not.toBeInTheDocument();
  fireEvent.change(studentDialog.getByLabelText('Search Students'), { target: { value: '' } });
  expect(studentDialog.getByRole('spinbutton', { name: 'Marks for Zoya Test' })).toBeVisible();
});

test('teacher marks entry shows the assigned subject name and skips the selector for one editable subject', async () => {
  useAuth.mockReturnValue({ user: { id: 'teacher-1', role: 'Teacher' } });
  const edit = { teacher: 'teacher-1', permission: 'edit' };
  const view = { teacher: 'teacher-1', permission: 'view' };
  const subjects = [
    { subject: { _id: 'unassigned', name: 'Unassigned subject' }, maxMarks: 100 },
    { subject: { _id: 'view-only', name: 'Read-only subject' }, maxMarks: 100, teacherAccess: [view] },
    { subject: { _id: 'editable', name: 'Krishna Yajurveda' }, maxMarks: 100, teacherAccess: [edit] }
  ];
  const exam = { _id: 'exam-1', name: 'Sample Exam', status: 'ongoing', subjects };
  examsAPI.getSubjects.mockResolvedValue({ subjects: [] });
  academicAPI.getDepartments.mockResolvedValue({ departments: [] });
  teachersAPI.getTeachers.mockResolvedValue({ teachers: [] });
  getCurrentAcademicYear.mockResolvedValue({ success: true, data: { academicYear: '2026-2027' } });
  getAcademicYearList.mockResolvedValue({ success: true, data: [{ value: '2026-2027', isCurrent: true }] });
  examsAPI.getExams.mockResolvedValue({ exams: [exam], total: 1 });
  examsAPI.getExam.mockResolvedValue({ exam, eligibleStudents: [{ _id: 'student-1', fullName: 'Sample Student' }] });
  examMarksAPI.getExamMarks.mockResolvedValue({
    examMarks: [], exam: { subjects: subjects.map(config => ({ ...config, subject: config.subject._id })) }
  });

  render(<MemoryRouter initialEntries={['/exams?exam=exam-1&subject=view-only']}><ExamManagement /></MemoryRouter>);
  const dialog = within(await screen.findByRole('dialog'));
  expect(dialog.getByText('Krishna Yajurveda (100 marks)')).toBeVisible();
  expect(dialog.queryByLabelText('Subject')).not.toBeInTheDocument();
  expect(dialog.queryByText(/Read-only subject|Unassigned subject|Result Overview/)).not.toBeInTheDocument();
  expect(dialog.getByRole('spinbutton', { name: 'Marks for Sample Student' })).toBeEnabled();
  expect(examsAPI.getExam).toHaveBeenCalledWith('exam-1', { entryOnly: true });
  expect(examMarksAPI.getExamMarks).toHaveBeenCalledWith('exam-1', { limit: 100, entryOnly: true });
});

test('a whole-exam viewer opens Results without a marks-entry action', async () => {
  useAuth.mockReturnValue({ user: { id: 'viewer', role: 'Teacher' } });
  const exam = {
    _id: 'view-exam', name: 'Sample exam', status: 'ongoing', selectionType: 'department',
    invigilators: [{ _id: 'viewer' }], subjects: [{ subject: { _id: 'veda', name: 'Veda' } }]
  };
  examsAPI.getSubjects.mockResolvedValue({ subjects: [] });
  academicAPI.getDepartments.mockResolvedValue({ departments: [] });
  teachersAPI.getTeachers.mockResolvedValue({ teachers: [] });
  getCurrentAcademicYear.mockResolvedValue({ success: true, data: { academicYear: '2026-2027' } });
  getAcademicYearList.mockResolvedValue({ success: true, data: [{ value: '2026-2027', isCurrent: true }] });
  examsAPI.getExams.mockResolvedValue({ exams: [exam], total: 1 });
  render(<MemoryRouter><ExamManagement /></MemoryRouter>);
  expect(await screen.findByTitle('View exam results')).toBeVisible();
  expect(screen.queryByTitle('Manage marks')).not.toBeInTheDocument();
  expect(screen.queryByTitle('Edit exam')).not.toBeInTheDocument();
});
