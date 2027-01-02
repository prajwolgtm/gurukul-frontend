import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import api from '../../api/client';
import { useAuth } from '../../store/auth';
import StudentReport from './StudentReport';

jest.mock('../../api/client', () => ({ get: jest.fn() }));
jest.mock('../../store/auth', () => ({ useAuth: jest.fn() }));

test('assigned teachers see the entered subjects and remarks in an unpublished result', async () => {
  useAuth.mockReturnValue({ user: { role: 'Teacher' } });
  api.get.mockResolvedValue({ data: { success: true, data: {
    student: { name: 'Sample Student', studentId: '2027001' },
    overview: { totalExams: 0 }, subjectPerformance: [],
    examResults: [{
      examName: 'Sample Exam', date: '2027-01-02', attendance: 'present', status: 'Pending', isPublished: false,
      examRemarks: 'Review the oral marks.',
      marks: { obtained: null, total: 200, percentage: null, subjectMarks: [
        { subject: 'veda', name: 'Veda', status: 'Fail', marksObtained: 0, maxMarks: 100, teacherRemarks: 'Oral score entered.' },
        { subject: 'sanskrit', name: 'Sanskrit', status: 'Pending', marksObtained: null, maxMarks: 100 }
      ] }
    }]
  } } });
  render(<MemoryRouter initialEntries={['/reports/student/sample']}>
    <Routes><Route path="/reports/student/:studentId" element={<StudentReport />} /></Routes>
  </MemoryRouter>);

  const row = (await screen.findByText('Sample Exam')).closest('tr');
  expect(api.get).toHaveBeenCalledWith('/exam-reports/student/sample', { params: { includeUnpublished: true } });
  expect(within(row).getByText('Unpublished')).toBeVisible();
  expect(within(row).getByText('0/100 · Fail')).toBeVisible();
  expect(within(row).getAllByText('Pending')).toHaveLength(2);
  expect(within(row).getByText('Oral score entered.')).toBeVisible();
  fireEvent.click(within(row).getByText('Exam remarks'));
  expect(within(row).getByText('Review the oral marks.')).toBeVisible();
});
