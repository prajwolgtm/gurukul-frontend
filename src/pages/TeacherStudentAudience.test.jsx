import { fireEvent, render, screen, within } from '@testing-library/react';
import teachersAPI from '../api/teachers';
import examsAPI from '../api/exams';
import studentsAPI from '../api/students';
import TeacherStudentAudience from './TeacherStudentAudience';

jest.mock('../api/teachers', () => ({
  getStudentAudience: jest.fn(),
  updateStudentAudience: jest.fn()
}));
jest.mock('../api/academic', () => ({}));
jest.mock('../api/exams', () => ({ previewStudents: jest.fn() }));
jest.mock('../api/students', () => ({ getStudents: jest.fn() }));

test('adds an audience rule and manual student and saves the resulting teacher roster', async () => {
  const student = { _id: 'manual-1', fullName: 'Sample Student', admissionNo: '102/2026' };
  teachersAPI.getStudentAudience.mockResolvedValue({ customStudents: [], audienceCriteria: [], students: [] });
  studentsAPI.getStudents.mockResolvedValue({ students: [student] });
  examsAPI.previewStudents.mockResolvedValue({ students: [student], totalStudents: 1 });
  teachersAPI.updateStudentAudience.mockImplementation(async (_id, audience) => ({ ...audience, students: [student] }));

  render(<TeacherStudentAudience teacherId="teacher-1" departments={[]} />);
  await screen.findByRole('heading', { name: 'Custom Audience' });
  fireEvent.change(screen.getByRole('combobox', { name: 'Rule Type' }), { target: { value: 'standard' } });
  fireEvent.click(screen.getByRole('button', { name: 'Pratham 1st Year' }));
  fireEvent.click(screen.getByRole('button', { name: 'Add Rule' }));
  fireEvent.change(screen.getByRole('textbox', { name: 'Search name or admission no' }), { target: { value: '102' } });
  fireEvent.click(screen.getByRole('button', { name: 'Search' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Add', exact: true }));
  fireEvent.click(screen.getByRole('button', { name: 'Preview students' }));
  expect(await screen.findByText('Matching students (1)')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Save student assignments' }));
  expect(await screen.findByText('Student assignments saved.')).toBeInTheDocument();
  expect(teachersAPI.updateStudentAudience).toHaveBeenCalledWith('teacher-1', {
    customStudents: [student._id],
    audienceCriteria: [expect.objectContaining({ selectionType: 'standard', targetStandards: ['Pratham 1st Year'] })]
  });
  const roster = screen.getByText('Assigned students (1)').parentElement;
  expect(within(roster).getByText('Sample Student · 102/2026')).toBeInTheDocument();
});
