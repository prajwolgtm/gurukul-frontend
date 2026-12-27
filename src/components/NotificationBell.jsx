import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Bell } from 'lucide-react';
import { getNotifications, refreshDevicePush } from '../api/notifications';
import './notifications.css';
import { useLanguage } from '../i18n/language';

export default function NotificationBell({ userId }) {
  const { t, format, language } = useLanguage();
  const [count, setCount] = useState(0);
  const location = useLocation();
  useEffect(() => {
    if (userId) refreshDevicePush(userId, language).catch(() => {});
  }, [userId, language]);
  useEffect(() => {
    const controller = new AbortController();
    const refresh = () => {
      if (document.hidden) return;
      getNotifications(null, controller.signal)
        .then(data => { if (!controller.signal.aborted) setCount(data.unreadCount || 0); })
        .catch(() => {});
    };
    refresh();
    const poll = setInterval(refresh, 45000);
    window.addEventListener('focus', refresh);
    window.addEventListener('gurukulnotificationschange', refresh);
    return () => {
      clearInterval(poll);
      controller.abort();
      window.removeEventListener('focus', refresh);
      window.removeEventListener('gurukulnotificationschange', refresh);
    };
  }, [userId, location.key]);

  return (
    <Link className="portal-icon notification-bell" to="/notifications"
      aria-label={count ? t('Notifications, {count} unread', { count: format(count) }) : t('Notifications')}>
      <Bell size={20} aria-hidden="true" />
      {count > 0 && <span aria-hidden="true">{count > 99 ? '99+' : count}</span>}
    </Link>
  );
}
