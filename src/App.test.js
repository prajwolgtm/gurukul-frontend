import { render, screen, fireEvent, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import App from './App';
import UserAccounts from './pages/UserAccounts';
import Dashboard from './pages/Dashboard';
import { currentItem, getNavigation } from './components/RoleBasedNav';
import { ROLES } from './utils/roles';
import { useAuth } from './store/auth';
import api from './api/client';
import { LanguageProvider, LanguageSelect } from './i18n/language';

jest.mock('./api/client', () => ({ get: jest.fn(), patch: jest.fn() }));
jest.mock('./store/auth', () => ({
  ...jest.requireActual('./store/auth'),
  useAuth: jest.fn(() => ({ user: { fullName: 'Test Admin', role: 'Admin' } }))
}));

beforeEach(() => {
  useAuth.mockReturnValue({ user: { fullName: 'Test Admin', role: ROLES.ADMIN } });
});

test('staff and parent sign-in show the correct credentials', async () => {
  window.history.pushState({}, '', '/login');
  render(<App />);
  const password = await screen.findByLabelText('Password');
  expect(password).toHaveAttribute('type', 'password');
  fireEvent.click(screen.getByRole('button', { name: 'Show password' }));
  expect(password).toHaveAttribute('type', 'text');
  fireEvent.click(screen.getByRole('button', { name: 'Parent' }));
  expect(screen.queryByLabelText('Password')).not.toBeInTheDocument();
  expect(screen.getByLabelText('Parent phone or email')).toBeInTheDocument();
  const submit = screen.getByRole('button', { name: 'Sign in' });
  expect(submit).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Child’s date of birth'), { target: { value: '16082012' } });
  expect(submit).toBeEnabled();
});

test('role-specific navigation highlights the current parent tab and nested profile', () => {
  const parent = getNavigation(ROLES.PARENT);
  expect(parent.map(item => item.to)).toEqual(['/parent-dashboard', '/parent-dashboard?tab=requests']);
  expect(currentItem(parent, { pathname: '/parent-dashboard', search: '?tab=marks' }).to).toBe('/parent-dashboard');
  expect(currentItem(parent, { pathname: '/parent-dashboard', search: '?tab=requests' }).to).toContain('requests');
  expect(currentItem(getNavigation(ROLES.ADMIN), { pathname: '/students/sample/profile' }).to).toBe('/students');
  expect(getNavigation(ROLES.SECURITY).map(item => item.to)).toEqual(['/security-scanner']);
  expect(getNavigation(ROLES.TEACHER).some(item => item.to === '/register-staff')).toBe(false);
});

test('the dashboard reports actual department totals and switches request summaries', async () => {
  api.get.mockImplementation(async path => {
    const year = '2026-2027';
    if (path === '/attendance/today-status') return { data: { data: {
      date: '2026-12-27', hasAttendance: true, sessionOrder: ['prayer_morning', 'sandhya', 'breakfast', 'morning_class'], lists: {
        leave: [], sick: [{ id: 'example-sick', name: 'Sample Sick Student', admissionNo: '1/2026', markedSickAt: '2026-12-26T08:00:00Z' }],
        absent: [
          { id: 'example-absent', name: 'Sample Absent Student', admissionNo: '2/2026', sessions: ['morning_class', 'sandhya', 'sandhya'] },
          { id: 'example-absent-two', name: 'Second Absent Student', admissionNo: '3/2026', sessions: ['sandhya'] }
        ]
      }
    } } };
    if (path === '/academic-year/current') return { data: { success: true, data: { academicYear: year } } };
    if (path === '/academic-year/list') return { data: { success: true, data: [{ value: year, isCurrent: true }] } };
    return { data: { success: true, data: { statistics: {
      students: { byDepartment: [{ department: 'Rigveda', count: 52, shakhas: [{ id: 'shakala', name: 'Shakala', count: 40 }] }, { department: 'Samaveda', count: 31 }] },
      requests: { leave: { total: 16, pending: 13, approved: 3 }, visit: { total: 14, pending: 11, rejected: 3 } }
    } } } };
  });
  localStorage.removeItem('gurukul-language');
  const { unmount } = render(<LanguageProvider><LanguageSelect /><MemoryRouter><Dashboard /></MemoryRouter></LanguageProvider>);
  expect(await screen.findByText('83')).toBeVisible();
  const rigvedaSummary = screen.getByText('Rigveda').closest('summary');
  fireEvent.click(rigvedaSummary);
  const rigveda = within(rigvedaSummary.closest('details'));
  expect(rigveda.getByText('Shakala')).toBeVisible();
  expect(rigveda.getByRole('list', { name: 'Shakhas' })).toHaveTextContent('40');
  expect(screen.getByText('No results published yet')).toBeVisible();
  const attendance = within(screen.getByRole('group', { name: 'Choose attendance list' }));
  fireEvent.click(attendance.getByRole('button', { name: /Sick/ }));
  expect(screen.getByRole('link', { name: 'Sample Sick Student' })).toHaveAttribute('href', '/students/example-sick/profile');
  const absentToggle = attendance.getByRole('button', { name: /Absent today/ });
  expect(absentToggle).toHaveTextContent('2');
  fireEvent.click(absentToggle);
  const sandhya = screen.getByText('Sandhya').closest('details');
  const morningClass = screen.getByText('Morning class').closest('details');
  expect([...sandhya.parentElement.children]).toEqual([sandhya, morningClass]);
  expect(sandhya.querySelector('summary')).toHaveTextContent('2 absent');
  expect(morningClass.querySelector('summary')).toHaveTextContent('1 absent');
  expect(screen.queryByText('Breakfast')).not.toBeInTheDocument();
  expect(sandhya).not.toHaveAttribute('open');
  expect(morningClass).not.toHaveAttribute('open');
  fireEvent.click(sandhya.querySelector('summary'));
  expect(within(sandhya).getByRole('link', { name: 'Sample Absent Student' })).toHaveAttribute('href', '/students/example-absent/profile');
  expect(within(sandhya).getAllByRole('listitem')).toHaveLength(2);
  expect(morningClass).not.toHaveAttribute('open');
  expect(screen.getByText('13')).toBeVisible();
  const toggle = within(screen.getByRole('group', { name: 'Request type' }));
  fireEvent.click(toggle.getByRole('button', { name: /Visits/ }));
  expect(screen.getByText('11')).toBeVisible();
  expect(screen.getByRole('link', { name: 'Review' })).toHaveAttribute('href', '/requests?tab=visit&year=2026-2027');
  expect(screen.queryByText('13')).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Language'), { target: { value: 'hi' } });
  expect(screen.getByRole('heading', { name: 'विभागवार सक्रिय विद्यार्थी' })).toBeVisible();
  expect(screen.getByText('ऋग्वेद')).toBeVisible();
  fireEvent.change(screen.getByLabelText('भाषा'), { target: { value: 'kn' } });
  expect(screen.getByRole('heading', { name: 'ವಿಭಾಗವಾರು ಸಕ್ರಿಯ ವಿದ್ಯಾರ್ಥಿಗಳು' })).toBeVisible();
  expect(document.documentElement).toHaveAttribute('lang', 'kn');
  unmount();
  render(<LanguageProvider><LanguageSelect /></LanguageProvider>);
  expect(screen.getByLabelText('ಭಾಷೆ')).toHaveValue('kn');
  fireEvent.change(screen.getByLabelText('ಭಾಷೆ'), { target: { value: 'en' } });
});

test('the directory confirms role changes and sends the account’s current role', async () => {
  const account = {
    _id: 'example-account', fullName: 'Sample Guard', email: 'guard@example.test',
    role: 'Security', accountStatus: 'verified', isActive: true, isVerified: true,
    allowedRoles: ['Teacher']
  };
  api.get.mockResolvedValue({ data: {
    accounts: [account], roles: ['Teacher', 'Security'],
    counts: { Security: 1 }, totalMatches: 1, page: 1, totalPages: 1
  } });
  api.patch.mockResolvedValue({ data: { success: true } });

  render(<MemoryRouter><UserAccounts /></MemoryRouter>);
  expect(await screen.findByText('guard@example.test')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Change role for Sample Guard' }));
  expect(api.patch).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText('New role'), { target: { value: 'Teacher' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save role' }));
  expect(await screen.findByText('Sample Guard now has the Teacher role.')).toBeVisible();
  expect(api.patch).toHaveBeenCalledWith('/account-management/directory/example-account/role', {
    currentRole: 'Security', role: 'Teacher'
  });
});

test('the teacher dashboard shows the signed-in teacher’s roster', async () => {
  useAuth.mockReturnValue({ user: { id: 'teacher-1', fullName: 'Sample Teacher', role: ROLES.TEACHER } });
  api.get.mockImplementation(async path => {
    const year = '2026-2027';
    if (path === '/attendance/today-status') return { data: { data: { date: '2026-12-27', lists: { leave: [], sick: [], absent: [] } } } };
    if (path === '/teachers/my-students') return { data: { students: [
      { _id: 'sample-student', fullName: 'Assigned Sample Student', admissionNo: '1/2026' }
    ] } };
    if (path === '/academic-year/current') return { data: { success: true, data: { academicYear: year } } };
    if (path === '/academic-year/list') return { data: { success: true, data: [{ value: year, isCurrent: true }] } };
    return { data: { success: true, data: {
      statistics: { students: { total: 1, active: 1 } },
      pendingMarks: [{ examId: 'exam-1', examName: 'Term Exam', subjectId: 'subject-1', subjectName: 'Sanskrit',
        students: [{ _id: 'sample-student', fullName: 'Assigned Sample Student', admissionNo: '1/2026' }] }]
    } } };
  });
  try {
    render(<MemoryRouter><Dashboard /></MemoryRouter>);
    const panel = screen.getByRole('heading', { name: 'My Students' }).parentElement.parentElement;
    const student = await within(panel).findByRole('link', { name: 'Assigned Sample Student' });
    expect(student).toHaveAttribute('href', '/students/sample-student/profile');
    expect(within(panel).getAllByRole('row')).toHaveLength(2);
    const statistics = within(await screen.findByRole('region', { name: 'Assigned student statistics' }));
    expect(statistics.getByText('Assigned students')).toBeVisible();
    expect(statistics.getByText('1')).toBeVisible();
    expect(statistics.queryByText('Teachers')).not.toBeInTheDocument();
    const pending = within(screen.getByRole('heading', { name: 'Pending marks entry' }).closest('section'));
    expect(pending.getByText('1 pending')).toBeVisible();
    const pendingStudent = pending.getByRole('link', { name: 'Assigned Sample Student' });
    expect(pendingStudent).toBeVisible();
    expect(pendingStudent).toHaveAttribute('href', '/exams?exam=exam-1&subject=subject-1&student=sample-student');
    expect(pending.getByRole('link', { name: 'Enter marks' })).toHaveAttribute('href', '/exams?exam=exam-1&subject=subject-1');
  } finally {
    useAuth.mockReturnValue({ user: { fullName: 'Test Admin', role: ROLES.ADMIN } });
  }
});
