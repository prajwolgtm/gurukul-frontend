import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../store/auth';
import { ROLES } from '../utils/roles';

const NavLink = ({ to, children, mobile, onClick }) => {
  const location = useLocation();
  const [path, query] = to.split('?');
  const isActive = location.pathname === path
    ? (query ? location.search === '?' + query : location.pathname !== '/parent-dashboard' || !location.search)
    : path !== '/' && location.pathname.startsWith(path + '/');
  const initial = String(children || '').slice(0, 1).toUpperCase();
  
  if (mobile) {
    return (
      <Link
        to={to}
        onClick={onClick}
        aria-current={isActive ? 'page' : undefined}
        className={`app-nav-link app-nav-link-mobile ${isActive ? 'active' : ''}`}
      >
        <span className="app-nav-icon" aria-hidden="true">{initial}</span>
        <span>{children}</span>
      </Link>
    );
  }

  return (
    <Link
      to={to}
      aria-current={isActive ? 'page' : undefined}
      className={`app-nav-link ${isActive ? 'active' : ''}`}
    >
      <span className="app-nav-icon" aria-hidden="true">{initial}</span>
      <span>{children}</span>
    </Link>
  );
};

const RoleBasedNav = ({ mobile, onItemClick }) => {
  const { user } = useAuth();

  if (!user) return null;

  const navItems = {
    [ROLES.ADMIN]: [
      { to: '/', label: 'Dashboard' },
      { to: '/attendance', label: 'Hostel Attendance' },
      { to: '/departments', label: 'Departments' },
      { to: '/students', label: 'Students' },
      { to: '/teachers', label: 'Teachers' },
      { to: '/exams', label: 'Exams' },
      { to: '/requests', label: 'Requests' },
      { to: '/classes', label: 'Classes' },
      { to: '/subjects', label: 'Subjects' },
      { to: '/reports', label: 'Reports' },
      { to: '/exam-results', label: 'Results' },
      { to: '/password-reset', label: 'Reset Password' },
      { to: '/security-scanner', label: 'QR Scanner' },
      { to: '/register-staff', label: 'Create Staff Account' },
      { to: '/academic-year-settings', label: 'Academic Year Settings' },
    ],
    [ROLES.COORDINATOR]: [
      { to: '/', label: 'Dashboard' },
      { to: '/departments', label: 'Departments' },
      { to: '/students', label: 'Students' },
      { to: '/teachers', label: 'Teachers' },
      { to: '/exams', label: 'Exams' },
      { to: '/requests', label: 'Requests' },
      { to: '/classes', label: 'Classes' },
      { to: '/subjects', label: 'Subjects' },
      { to: '/reports', label: 'Reports' },
      { to: '/exam-results', label: 'Results' },
      { to: '/password-reset', label: 'Reset Password' },
      { to: '/security-scanner', label: 'QR Scanner' },
    ],
    [ROLES.PRINCIPAL]: [
      { to: '/', label: 'Dashboard' },
      { to: '/attendance', label: 'Hostel Attendance' },
      { to: '/departments', label: 'Departments' },
      { to: '/students', label: 'Students' },
      { to: '/teachers', label: 'Teachers' },
      { to: '/exams', label: 'Exams' },
      { to: '/requests', label: 'Requests' },
      { to: '/classes', label: 'Classes' },
      { to: '/subjects', label: 'Subjects' },
      { to: '/reports', label: 'Reports' },
      { to: '/exam-results', label: 'Results' },
      { to: '/security-scanner', label: 'QR Scanner' },
      { to: '/academic-year-settings', label: 'Academic Year Settings' },
    ],
    [ROLES.HOD]: [
      { to: '/', label: 'Dashboard' },
      { to: '/departments', label: 'Department' },
      { to: '/students', label: 'Students' },
      { to: '/exams', label: 'Exams' },
      { to: '/requests', label: 'Requests' },
      { to: '/classes', label: 'Classes' },
      { to: '/subjects', label: 'Subjects' },
      { to: '/reports', label: 'Reports' },
      { to: '/exam-results', label: 'Results' },
    ],
    [ROLES.TEACHER]: [
      { to: '/', label: 'Dashboard' },
      { to: '/my-attendance', label: 'My Attendance' },
      { to: '/classes', label: 'Classes' },
      { to: '/subjects', label: 'Subjects' },
      { to: '/exams', label: 'Exams' },
      { to: '/reports', label: 'Reports' },
      { to: '/exam-results', label: 'Results' },
    ],
    [ROLES.PARENT]: [
      { to: '/parent-dashboard', label: 'Dashboard' },
      { to: '/parent-dashboard?tab=requests', label: 'Leave & Visits' },
    ],
    [ROLES.CARETAKER]: [
      { to: '/', label: 'Dashboard' },
      { to: '/attendance', label: 'Hostel Attendance' },
      { to: '/students', label: 'Students' },
      { to: '/reports', label: 'Reports' },
      { to: '/security-scanner', label: 'QR Scanner' },
    ],
    [ROLES.SECURITY]: [
      { to: '/security-scanner', label: 'Gate Scanner' },
    ],
    [ROLES.OFFICE_STAFF]: [
      { to: '/', label: 'Dashboard' },
      { to: '/students', label: 'Students' },
      { to: '/teachers', label: 'Teachers' },
      { to: '/classes', label: 'Classes' },
      { to: '/subjects', label: 'Subjects' },
      { to: '/exams', label: 'Exams' },
      { to: '/reports', label: 'Reports' },
      { to: '/exam-results', label: 'Results' },
    ],
  };

  const items = navItems[user.role] || [{ to: '/', label: 'Dashboard' }];

  return (
    <>
      {items.map((item) => (
        <NavLink key={item.to} to={item.to} mobile={mobile} onClick={onItemClick}>
          {item.label}
        </NavLink>
      ))}
    </>
  );
};

export default RoleBasedNav;
