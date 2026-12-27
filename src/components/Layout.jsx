import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Dropdown, Modal, Offcanvas } from 'react-bootstrap';
import { ArrowUpRight, ChevronDown, LogOut, Menu, PanelLeft, Search, X } from 'lucide-react';
import { useAuth } from '../store/auth';
import { ROLES } from '../utils/roles';
import RoleBasedNav, { currentItem, getNavigation } from './RoleBasedNav';
import NotificationBell from './NotificationBell';
import { canUseNotifications, disablePush } from '../api/notifications';
import InstallAppButton from './InstallAppButton';

const Brand = () => (
  <span className="portal-brand">
    <img src="/gurukul-official-logo.png?v=2" alt="" width="47" height="47" />
    <span>Sri Sri Gurukul<small>Academic portal</small></span>
  </span>
);

function PageSearch({ items, onClose }) {
  const [query, setQuery] = useState('');
  const [highlight, setHighlight] = useState(0);
  const menu = useRef(null);
  const navigate = useNavigate();
  const results = items.filter(item => {
    const aliases = item.to === '/requests' ? 'leave visits approvals' : '';
    return [item.label, item.section, aliases].join(' ').toLowerCase().includes(query.trim().toLowerCase());
  });
  const handleKeys = event => {
    if (!['ArrowDown', 'ArrowUp'].includes(event.key) || !results.length) return;
    event.preventDefault();
    const index = (highlight + (event.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length;
    setHighlight(index);
    menu.current?.children[index]?.scrollIntoView({ block: 'nearest' });
  };
  return (
    <Modal show onHide={onClose} aria-label="Find a page" className="page-search">
      <form onSubmit={event => {
        event.preventDefault();
        if (results.length) {
          navigate(results[highlight].to);
          onClose();
        }
      }}>
        <div className="page-search-input">
          <Search size={20} aria-hidden="true" />
          <input autoFocus value={query} aria-label="Search pages" placeholder="Search pages"
            aria-controls="portal-results" onKeyDown={handleKeys}
            onChange={event => {
              setHighlight(0);
              setQuery(event.target.value);
              if (menu.current) menu.current.scrollTop = 0;
            }} />
          <button type="button" className="portal-icon" aria-label="Close search" onClick={onClose}><X size={18} /></button>
        </div>
        <Modal.Body ref={menu} id="portal-results">
          {results.length ? results.map(({ to, Icon, label }, index) => (
            <Link key={to} to={to} onClick={onClose} data-highlighted={highlight === index}
              onFocus={() => setHighlight(index)} onMouseEnter={() => setHighlight(index)}><Icon size={18} />{label}<ArrowUpRight size={16} /></Link>
          )) : <p role="status">No matching pages. Try another name.</p>}
        </Modal.Body>
      </form>
    </Modal>
  );
}

const Layout = ({ children }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [menu, setMenu] = useState(false);
  const [compact, setCompact] = useState(false);
  const [search, setSearch] = useState(false);
  const items = getNavigation(user?.role);
  const section = location.pathname === '/notifications' ? 'Notifications' : currentItem(items, location)?.label
    || currentItem(getNavigation(ROLES.ADMIN), location)?.label
    || (location.pathname === '/my-attendance' ? 'My attendance' : 'Class attendance');
  const name = user?.personalInfo?.fullName || user?.fullName || user?.email || user?.role || 'User';
  const initials = name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase();
  const home = user?.role === ROLES.PARENT ? '/parent-dashboard' : user?.role === ROLES.SECURITY ? '/security-scanner' : '/';

  useEffect(() => {
    const onKey = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k' && !document.querySelector('.modal.show, .offcanvas.show')) {
        event.preventDefault();
        setSearch(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    document.title = section + ' · Sri Sri Gurukul';
    window.scrollTo(0, 0);
  }, [section, location.pathname]);

  const signOut = async () => {
    await disablePush().catch(() => {});
    logout();
    navigate('/login', { replace: true });
  };
  return (
    <div className={compact ? 'portal is-compact' : 'portal'}>
      <a className="visually-hidden-focusable portal-skip" href="#content">Skip to content</a>
      <aside className="portal-sidebar">
        <Link to={home} aria-label="Sri Sri Gurukul home"><Brand /></Link>
        <RoleBasedNav items={items} compact={compact} />
      </aside>
      <div className="portal-workspace">
        <header className="portal-bar">
          <button type="button" className="portal-icon portal-expand" onClick={() => setCompact(value => !value)}
            aria-label={compact ? 'Expand navigation' : 'Collapse navigation'} aria-expanded={!compact}>
            <PanelLeft size={19} />
          </button>
          <button type="button" className="portal-icon portal-menu" aria-label="Open navigation" onClick={() => setMenu(true)} aria-expanded={menu}>
            <Menu size={21} />
          </button>
          <span className="portal-location">{section}</span>
          <button type="button" className="portal-find" onClick={() => setSearch(true)} aria-label="Search pages" aria-keyshortcuts="Control+k Meta+k">
            <Search size={17} /><span>Search pages</span><kbd>{/Mac/i.test(navigator.platform) ? '⌘' : 'Ctrl'} K</kbd>
          </button>
          <InstallAppButton />
          {canUseNotifications(user?.role) && <NotificationBell userId={user.id || user._id} />}
          <Dropdown align="end" className="portal-account">
            <Dropdown.Toggle variant="link" className="portal-user" aria-label={'Account menu for ' + name}>
              <span className="portal-monogram">{initials}</span>
              <span className="portal-name">{name}<small>{user?.isSuperAdmin ? 'Super Admin' : user?.role}</small></span>
              <ChevronDown size={16} />
            </Dropdown.Toggle>
            <Dropdown.Menu>
              <Dropdown.Header>{name}<small>{user?.isSuperAdmin ? 'Super Admin' : user?.role}</small></Dropdown.Header>
              <Dropdown.Divider />
              <Dropdown.Item as="button" onClick={signOut}><LogOut size={16} /> Sign out</Dropdown.Item>
            </Dropdown.Menu>
          </Dropdown>
        </header>
        <main id="content" className="app-main" tabIndex={-1}>{children}</main>
      </div>
      <Offcanvas show={menu} onHide={() => setMenu(false)} placement="start" className="portal-drawer" aria-label="Navigation">
        <Offcanvas.Header closeButton><Brand /></Offcanvas.Header>
        <Offcanvas.Body>
          <RoleBasedNav items={items} onItemClick={() => setMenu(false)} />
          <InstallAppButton mobile />
          <button className="portal-signout" onClick={signOut}><LogOut size={17} />Sign out</button>
        </Offcanvas.Body>
      </Offcanvas>
      {search && <PageSearch items={items} onClose={() => setSearch(false)} />}
    </div>
  );
};

export default Layout;
