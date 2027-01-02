import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import api from '../../api/client';
import { useAuth } from '../../store/auth';
import ExamReport from './ExamReport';

jest.mock('../../api/client', () => ({ get: jest.fn() }));
jest.mock('../../store/auth', () => ({ useAuth: jest.fn() }));

test('a whole-exam teacher can read progress, remarks and partial marks', async () => {
  useAuth.mockReturnValue({ user: { id: 'viewer', role: 'Teacher' } });
  api.get.mockResolvedValue({ data: { success: true, data: {
    wholeExamView: true,
    canDownloadExamPdfs: false,
    exam: {
      examName: 'Sample exam', status: 'ongoing', remarks: 'Check the oral marks.',
      instructions: 'Bring the marks sheet.'
    },
    statistics: { totalStudents: 2, marksEntered: 1, marksPending: 3, marksAbsent: 0 },
    results: [{
      student: { id: 'a', name: 'Sample Student', studentId: '2027010' },
      attendance: 'present', canDownloadStudentPdf: false,
      marks: { total: 200, obtained: null, subjectMarks: [
        { name: 'Veda', marksObtained: 0, maxMarks: 100, status: 'Fail' },
        { name: 'Sanskrit', maxMarks: 100, status: 'Pending' }
      ] },
      result: { status: 'pending', isPublished: false }
    }]
  } } });
  render(<MemoryRouter initialEntries={['/reports/exam/exam-1']}>
    <Routes><Route path="/reports/exam/:id" element={<ExamReport />} /></Routes>
  </MemoryRouter>);

  expect(await screen.findByText('Detailed Results')).toBeVisible();
  const progress = screen.getByLabelText('Exam marks progress');
  expect(within(progress).getByText('Marks Entered').parentElement).toHaveTextContent('1');
  expect(within(progress).getByText('Marks pending').parentElement).toHaveTextContent('3');
  fireEvent.click(screen.getByText('Instructions & remarks'));
  expect(screen.getByText('Check the oral marks.')).toBeVisible();
  expect(screen.getByText('Bring the marks sheet.')).toBeVisible();
  const table = screen.getByRole('table');
  expect(within(table).getByText('Sample Student')).toBeVisible();
  expect(within(table).getByText(/0\/100 \(Fail\)/)).toBeVisible();
  expect(within(table).getByText(/-\/100 \(Pending\)/)).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Publish results' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'PDF' })).not.toBeInTheDocument();
});
