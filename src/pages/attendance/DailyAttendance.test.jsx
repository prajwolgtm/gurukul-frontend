import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import api from '../../api/client';
import DailyAttendance from './DailyAttendance';

jest.mock('../../store/auth', () => ({ useAuth: () => ({ user: { role: 'Admin' } }) }));
jest.mock('../../api/client', () => ({ get: jest.fn(), post: jest.fn() }));

test('the hostel register sorts by admission number and combines Veda, Shakha and search without changing who is marked', async () => {
  const rigveda = { _id: 'rv', name: 'Rigveda' };
  const samaveda = { _id: 'sv', name: 'Samaveda' };
  const shaakal = { _id: 'sha', name: 'Shaakal' };
  const bashkala = { _id: 'bas', name: 'Bashkala' };
  const kauthuma = { _id: 'kau', name: 'Kauthuma' };
  const attendanceRecords = [
    { student: { _id: 'a', fullName: 'Sample A', admissionNo: '12/2025', department: rigveda, subDepartments: [shaakal, bashkala] } },
    { student: { _id: 'b', fullName: 'Sample B', admissionNo: '9/2025', department: samaveda, subDepartments: [kauthuma] } },
    { student: { _id: 'c', fullName: 'Sample C', admissionNo: '1/2026', department: rigveda, subDepartments: [bashkala] } },
    { student: { _id: 'd', fullName: 'Sample D' } }
  ];
  api.get.mockResolvedValue({ data: { success: true, data: {
    attendanceRecords, sessions: [{ key: 'yoga', name: 'Yoga', time: '06:00' }]
  } } });
  api.post.mockResolvedValue({ data: { success: true } });

  render(<DailyAttendance />);
  const register = within(await screen.findByRole('region', { name: 'Student attendance by session' }));
  const names = () => register.getAllByRole('button', { name: /Sample/ }).map(button => button.textContent);
  const department = screen.getByLabelText('Department');
  const shakha = screen.getByLabelText('Shakha');
  expect(names()).toEqual(['Sample B', 'Sample A', 'Sample C', 'Sample D']);
  fireEvent.change(screen.getByLabelText('Sort by admission number'), { target: { value: 'desc' } });
  expect(names()).toEqual(['Sample C', 'Sample A', 'Sample B', 'Sample D']);
  fireEvent.change(department, { target: { value: 'rv' } });
  expect(names()).toEqual(['Sample C', 'Sample A']);
  expect(within(shakha).queryByRole('option', { name: 'Kauthuma' })).not.toBeInTheDocument();
  fireEvent.change(shakha, { target: { value: 'sha' } });
  expect(names()).toEqual(['Sample A']);
  const search = screen.getByLabelText('Find student');
  fireEvent.change(search, { target: { value: '1/2026' } });
  expect(screen.getByText('No matching students')).toBeVisible();
  fireEvent.change(search, { target: { value: '12/2025' } });
  fireEvent.change(register.getByLabelText('Sample A, 06:00 Yoga'), { target: { value: 'Absent' } });
  await waitFor(() => expect(api.post).toHaveBeenCalledWith('/attendance/mark-session', expect.objectContaining({
    studentId: 'a', sessionKey: 'yoga', status: 'Absent'
  })));
  expect(names()).toEqual(['Sample A']);
  fireEvent.change(search, { target: { value: '' } });
  fireEvent.change(department, { target: { value: '' } });
  expect(shakha).toHaveValue('');
  expect(names()).toEqual(['Sample C', 'Sample A', 'Sample B', 'Sample D']);
});
