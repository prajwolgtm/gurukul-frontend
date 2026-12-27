import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Dropdown, Modal, Offcanvas } from 'react-bootstrap';
import { ArrowUpRight, ChevronDown, LogOut, Menu, PanelLeft, Search, X } from 'lucide-react';
import { useAuth } from '../store/auth';
import { ROLES } from '../utils/roles';
import RoleBasedNav, { currentItem, getNavigation } from './RoleBasedNav';
import NotificationBell from './NotificationBell';
import MobilePushPrompt from './MobilePushPrompt';
import { canUseNotifications, disablePush } from '../api/notifications';
import InstallAppButton from './InstallAppButton';
import { LanguageSelect, useLanguage } from '../i18n/language';

const Brand = ({ t }) => (
  <span className="portal-brand">
    <img src="/gurukul-official-logo.png?v=2" alt="" width="47" height="47" />
    <span>Sri Sri Gurukul<small>{t('Academic portal')}</small></span>
  </span>
);

function PageSearch({ items, onClose }) {
  const { t } = useLanguage();
  const [query, setQuery] = useState('');
  const [highlight, setHighlight] = useState(0);
  const menu = useRef(null);
  const navigate = useNavigate();
  const results = items.filter(item => {
    const aliases = item.to === '/requests' ? 'leave visits approvals' : '';
    return [item.label, t(item.label), t(item.section), aliases].join(' ').toLowerCase().includes(query.trim().toLowerCase());
  });
  const handleKeys = event => {
    if (!['ArrowDown', 'ArrowUp'].includes(event.key) || !results.length) return;
    event.preventDefault();
    const index = (highlight + (event.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length;
    setHighlight(index);
    menu.current?.children[index]?.scrollIntoView({ block: 'nearest' });
  };
  return (
    <Modal show onHide={onClose} aria-label={t('Find a page')} className="page-search">
      <form onSubmit={event => {
        event.preventDefault();
        if (results.length) {
          navigate(results[highlight].to);
          onClose();
        }
      }}>
        <div className="page-search-input">
          <Search size={20} aria-hidden="true" />
          <input autoFocus value={query} aria-label={t('Search pages')} placeholder={t('Search pages')}
            aria-controls="portal-results" onKeyDown={handleKeys}
            onChange={event => {
              setHighlight(0);
              setQuery(event.target.value);
              if (menu.current) menu.current.scrollTop = 0;
            }} />
          <button type="button" className="portal-icon" aria-label={t('Close search')} onClick={onClose}><X size={18} /></button>
        </div>
        <Modal.Body ref={menu} id="portal-results">
          {results.length ? results.map(({ to, Icon, label }, index) => (
            <Link key={to} to={to} onClick={onClose} data-highlighted={highlight === index}
              onFocus={() => setHighlight(index)} onMouseEnter={() => setHighlight(index)}><Icon size={18} />{t(label)}<ArrowUpRight size={16} /></Link>
          )) : <p role="status">{t('No matching pages. Try another name.')}</p>}
        </Modal.Body>
      </form>
    </Modal>
  );
}

const Layout = ({ children }) => {
  const { user, logout } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  const [menu, setMenu] = useState(false);
  const [compact, setCompact] = useState(false);
  const [search, setSearch] = useState(false);
  const items = getNavigation(user?.role);
  const section = t(location.pathname === '/notifications' ? 'Notifications' : currentItem(items, location)?.label
    || currentItem(getNavigation(ROLES.ADMIN), location)?.label
    || (location.pathname === '/my-attendance' ? 'My attendance' : 'Class attendance'));
  const name = user?.personalInfo?.fullName || user?.fullName || user?.email || t(user?.role || 'User');
  const role = t(user?.isSuperAdmin ? 'Super Admin' : user?.role);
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
      <a className="visually-hidden-focusable portal-skip" href="#content">{t('Skip to content')}</a>
      <aside className="portal-sidebar">
        <Link to={home} aria-label={t('Sri Sri Gurukul home')}><Brand t={t} /></Link>
        <RoleBasedNav items={items} compact={compact} />
      </aside>
      <div className="portal-workspace">
        <header className="portal-bar">
          <button type="button" className="portal-icon portal-expand" onClick={() => setCompact(value => !value)}
            aria-label={t(compact ? 'Expand navigation' : 'Collapse navigation')} aria-expanded={!compact}>
            <PanelLeft size={19} />
          </button>
          <button type="button" className="portal-icon portal-menu" aria-label={t('Open navigation')} onClick={() => setMenu(true)} aria-expanded={menu}>
            <Menu size={21} />
          </button>
          <span className="portal-location">{section}</span>
          <button type="button" className="portal-find" onClick={() => setSearch(true)} aria-label={t('Search pages')} aria-keyshortcuts="Control+k Meta+k">
            <Search size={17} /><span>{t('Search pages')}</span><kbd>{/Mac/i.test(navigator.platform) ? '⌘' : 'Ctrl'} K</kbd>
          </button>
          <InstallAppButton />
          {canUseNotifications(user?.role) && <NotificationBell userId={user.id || user._id} />}
          <Dropdown align="end" className="portal-account">
            <Dropdown.Toggle variant="link" className="portal-user" aria-label={t('Account menu for {name}', { name })}>
              <span className="portal-monogram">{initials}</span>
              <span className="portal-name">{name}<small>{role}</small></span>
              <ChevronDown size={16} />
            </Dropdown.Toggle>
            <Dropdown.Menu>
              <Dropdown.Header>{name}<small>{role}</small></Dropdown.Header>
              <div className="px-3 py-2"><LanguageSelect /></div>
              <Dropdown.Divider />
              <Dropdown.Item as="button" onClick={signOut}><LogOut size={16} /> {t('Sign out')}</Dropdown.Item>
            </Dropdown.Menu>
          </Dropdown>
        </header>
        <main id="content" className="app-main" tabIndex={-1}>
          {canUseNotifications(user?.role) && location.pathname !== '/notifications' &&
            <MobilePushPrompt key={user.id || user._id} userId={user.id || user._id} />}
          {children}
        </main>
      </div>
      <Offcanvas show={menu} onHide={() => setMenu(false)} placement="start" className="portal-drawer" aria-label={t('Navigation')}>
        <Offcanvas.Header closeButton><Brand t={t} /></Offcanvas.Header>
        <Offcanvas.Body>
          <RoleBasedNav items={items} onItemClick={() => setMenu(false)} />
          <InstallAppButton mobile />
          <button className="portal-signout" onClick={signOut}><LogOut size={17} />{t('Sign out')}</button>
        </Offcanvas.Body>
      </Offcanvas>
      {search && <PageSearch items={items} onClose={() => setSearch(false)} />}
    </div>
  );
};

export default Layout;
