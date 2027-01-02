import { Link, useLocation } from 'react-router-dom';
import {
  LayoutDashboard, ClipboardCheck, School, GraduationCap, Contact, NotebookPen,
  Inbox, LibraryBig, BookOpen, ChartNoAxesCombined, Award, KeyRound, ScanLine,
  UserRoundPlus, UsersRound, CalendarCog, CalendarCheck, CalendarDays
} from 'lucide-react';
import { ROLES } from '../utils/roles';
import { useLanguage } from '../i18n/language';

const sections = [
  ['Workspace', [
    ['/', LayoutDashboard], ['/calendar', CalendarDays], ['/parent-dashboard', LayoutDashboard],
    ['/attendance', ClipboardCheck], ['/my-attendance', CalendarCheck],
    ['/requests', Inbox], ['/parent-dashboard?tab=requests', CalendarDays], ['/security-scanner', ScanLine]
  ]],
  ['Academics', [
    ['/students', GraduationCap], ['/teachers', Contact], ['/departments', School],
    ['/classes', LibraryBig], ['/subjects', BookOpen], ['/exams', NotebookPen],
    ['/exam-results', Award], ['/reports', ChartNoAxesCombined]
  ]],
  ['Administration', [
    ['/user-accounts', UsersRound], ['/register-staff', UserRoundPlus], ['/academic-year-settings', CalendarCog], ['/password-reset', KeyRound]
  ]]
];

const navItems = {
  [ROLES.ADMIN]: [
    { to: '/', label: 'Dashboard' },
    { to: '/calendar', label: 'Calendar' },
    { to: '/attendance', label: 'Hostel attendance' },
    { to: '/departments', label: 'Departments' },
    { to: '/students', label: 'Students' },
    { to: '/teachers', label: 'Teachers' },
    { to: '/exams', label: 'Exams' },
    { to: '/requests', label: 'Requests' },
    { to: '/classes', label: 'Classes' },
    { to: '/subjects', label: 'Subjects' },
    { to: '/reports', label: 'Reports' },
    { to: '/exam-results', label: 'Results' },
    { to: '/password-reset', label: 'Reset password' },
    { to: '/security-scanner', label: 'QR scanner' },
    { to: '/user-accounts', label: 'User accounts' },
    { to: '/register-staff', label: 'Create staff account' },
    { to: '/academic-year-settings', label: 'Academic year' },
  ],
  [ROLES.COORDINATOR]: [
    { to: '/', label: 'Dashboard' },
    { to: '/calendar', label: 'Calendar' },
    { to: '/departments', label: 'Departments' },
    { to: '/students', label: 'Students' },
    { to: '/teachers', label: 'Teachers' },
    { to: '/exams', label: 'Exams' },
    { to: '/requests', label: 'Requests' },
    { to: '/classes', label: 'Classes' },
    { to: '/subjects', label: 'Subjects' },
    { to: '/reports', label: 'Reports' },
    { to: '/exam-results', label: 'Results' },
    { to: '/password-reset', label: 'Reset password' },
    { to: '/security-scanner', label: 'QR scanner' },
  ],
  [ROLES.PRINCIPAL]: [
    { to: '/', label: 'Dashboard' },
    { to: '/calendar', label: 'Calendar' },
    { to: '/attendance', label: 'Hostel attendance' },
    { to: '/departments', label: 'Departments' },
    { to: '/students', label: 'Students' },
    { to: '/teachers', label: 'Teachers' },
    { to: '/exams', label: 'Exams' },
    { to: '/requests', label: 'Requests' },
    { to: '/classes', label: 'Classes' },
    { to: '/subjects', label: 'Subjects' },
    { to: '/reports', label: 'Reports' },
    { to: '/exam-results', label: 'Results' },
    { to: '/security-scanner', label: 'QR scanner' },
    { to: '/academic-year-settings', label: 'Academic year' },
  ],
  [ROLES.HOD]: [
    { to: '/', label: 'Dashboard' },
    { to: '/calendar', label: 'Calendar' },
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
    { to: '/calendar', label: 'Calendar' },
    { to: '/my-attendance', label: 'My attendance' },
    { to: '/classes', label: 'Classes' },
    { to: '/subjects', label: 'Subjects' },
    { to: '/exams', label: 'Exams' },
    { to: '/reports', label: 'Reports' },
    { to: '/exam-results', label: 'Results' },
  ],
  [ROLES.PARENT]: [
    { to: '/parent-dashboard', label: 'Dashboard' },
    { to: '/parent-dashboard?tab=requests', label: 'Leave & visits' },
  ],
  [ROLES.CARETAKER]: [
    { to: '/', label: 'Dashboard' },
    { to: '/calendar', label: 'Calendar' },
    { to: '/attendance', label: 'Hostel attendance' },
    { to: '/students', label: 'Students' },
    { to: '/reports', label: 'Reports' },
    { to: '/security-scanner', label: 'QR scanner' },
  ],
  [ROLES.SECURITY]: [
    { to: '/security-scanner', label: 'Gate scanner' },
  ],
  [ROLES.OFFICE_STAFF]: [
    { to: '/', label: 'Dashboard' },
    { to: '/calendar', label: 'Calendar' },
    { to: '/requests', label: 'Requests' },
    { to: '/students', label: 'Students' },
    { to: '/teachers', label: 'Teachers' },
    { to: '/classes', label: 'Classes' },
    { to: '/subjects', label: 'Subjects' },
    { to: '/exams', label: 'Exams' },
    { to: '/reports', label: 'Reports' },
    { to: '/exam-results', label: 'Results' },
  ],
};

export const getNavigation = (role) => {
  const items = navItems[role] || [{ to: '/', label: 'Dashboard' }];
  return sections.flatMap(([section, links]) => links.flatMap(([path, Icon]) => {
    const item = items.find(i => i.to === path);
    return item ? [{ ...item, section, Icon }] : [];
  }));
};

export const currentItem = (items, { pathname, search }) => {
  if (pathname === '/parent-dashboard') {
    const requests = new URLSearchParams(search).get('tab') === 'requests';
    return items.find(item => item.to === (requests ? '/parent-dashboard?tab=requests' : pathname));
  }
  return items.find(({ to }) => pathname === to || (to !== '/' && pathname.startsWith(to + '/')));
};

const RoleBasedNav = ({ items, onItemClick, compact }) => {
  const { t } = useLanguage();
  const active = currentItem(items, useLocation());
  return (
    <nav className="portal-links" aria-label={t('Main navigation')}>
      {sections.map(([section]) => {
        const group = items.filter(item => item.section === section);
        if (!group.length) return null;
        return (
          <div key={section} className="portal-group">
            <span className="portal-category">{t(section)}</span>
            {group.map(({ to, Icon, label }) => (
              <Link key={to} to={to} onClick={onItemClick} title={compact ? t(label) : undefined}
                aria-label={t(label)} aria-current={active?.to === to ? 'page' : undefined}>
                <Icon size={18} aria-hidden="true" />
                <span>{t(label)}</span>
              </Link>
            ))}
          </div>
        );
      })}
    </nav>
  );
};

export default RoleBasedNav;
