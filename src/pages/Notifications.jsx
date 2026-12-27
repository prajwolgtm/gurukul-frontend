import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowUpRight, BellRing } from 'lucide-react';
import { useAuth } from '../store/auth';
import { useLanguage } from '../i18n/language';
import {
  devicePushEnabled, disablePush, enablePush, getNotifications, getPushSettings, isAppleMobile, isInstalledApp,
  readNotification, sendDevicePushTest, supportsWebPush
} from '../api/notifications';
import '../components/notifications.css';

export default function Notifications() {
  const { t, locale, language } = useLanguage();
  const dateTime = new Intl.DateTimeFormat(locale, {
    timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit'
  });
  const { user } = useAuth();
  const userId = user?.id || user?._id;
  const [query] = useSearchParams();
  const open = query.get('open');
  const navigate = useNavigate();
  const [items, setItems] = useState(null);
  const [publicKey, setPublicKey] = useState('');
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [pushError, setPushError] = useState('');
  const [testSent, setTestSent] = useState(false);
  const standalone = isInstalledApp();
  const appleMobile = isAppleMobile();

  const load = useCallback(async signal => {
    try {
      const { items } = await getNotifications(open, signal);
      if (!signal?.aborted) { setItems(items); setError(''); }
    } catch {
      if (!signal?.aborted) setError('Unable to load notifications. Try refreshing the page.');
    }
  }, [open]);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  useEffect(() => {
    let active = true;
    getPushSettings().then(data => { if (active) setPublicKey(data.publicKey || ''); }).catch(() => {});
    devicePushEnabled(userId).then(data => { if (active) setEnabled(data); }).catch(() => {});
    return () => { active = false; };
  }, [userId]);

  const toggleDevice = async () => {
    setBusy(true);
    setPushError('');
    setTestSent(false);
    try {
      if (enabled) await disablePush();
      else await enablePush(publicKey, userId, language);
      setEnabled(!enabled);
    } catch (err) {
      setPushError(err.response?.data?.message || err.message || 'Could not change push settings.');
    } finally { setBusy(false); }
  };

  const testDevice = async () => {
    setBusy(true);
    setPushError('');
    setTestSent(false);
    try {
      await sendDevicePushTest();
      setTestSent(true);
    } catch (err) {
      setPushError(err.response?.data?.message || err.message || 'Could not send the test.');
    } finally { setBusy(false); }
  };

  const markRead = async input => {
    await readNotification(input);
    window.dispatchEvent(new Event('gurukulnotificationschange'));
  };

  const openItem = item => {
    if (!item.readAt) markRead({ id: item.id }).catch(() => {});
    navigate(item.url);
  };

  const ordered = !open || !items ? items : [...items].sort((a, b) => Number(b.id === open) - Number(a.id === open));
  const isSupported = supportsWebPush();
  let pushDescription = enabled ? 'Push is enabled on this device.' : 'Get alerts on this device when Gurukul is closed.';
  if (appleMobile && !standalone) pushDescription = 'On iPhone or iPad, add Gurukul to the Home Screen and open it from its icon to enable push.';
  else if (!isSupported) pushDescription = 'This browser cannot receive push. Updates still appear here.';
  else if (!publicKey) pushDescription = 'Device push is not configured yet. Updates still appear here.';
  else if (Notification.permission === 'denied') pushDescription = 'Allow notifications in your device or browser settings.';

  return (
    <div className="notification-inbox">
      <div className="notification-heading">
        <h1>{t('Notifications')}</h1>
        <button type="button" className="btn btn-outline-secondary" disabled={!items?.some(item => !item.readAt)}
          onClick={async () => {
            try { await markRead({ all: true }); await load(); }
            catch { setError('Unable to mark notifications as read.'); }
          }}>{t('Mark all read')}</button>
      </div>
      <section className="card notification-settings" aria-label={t('Device notifications')}>
        <p>{t(pushDescription)}</p>
        {pushError && <p role="alert" className="text-danger">{t(pushError)}</p>}
        {testSent && <p role="status">{t('Test accepted. Check this device’s notifications.')}</p>}
        {isSupported && (enabled || publicKey) && (!appleMobile || standalone) &&
          <div className="d-flex flex-wrap gap-2">
            <button type="button" className="btn btn-sm btn-outline-primary" onClick={toggleDevice} disabled={busy}>
              <BellRing size={16} /> {t(enabled ? 'Disable push on this device' : 'Enable push on this device')}
            </button>
            {enabled && publicKey && <button type="button" className="btn btn-sm btn-primary" onClick={testDevice} disabled={busy}>
              {t('Send test notification')}
            </button>}
          </div>}
      </section>
      {error && <div role="alert" className="alert alert-warning">{t(error)}</div>}
      <section className="card" aria-label={t('Recent notifications')}>
        {!items && !error && <div className="notification-inbox-description" role="status">{t('Loading notifications…')}</div>}
        {items?.length === 0 && <div className="notification-inbox-description">{t('No notifications yet.')}</div>}
        {ordered?.length > 0 && <ol>{ordered.map(item => (
          <li key={item.id} data-unread={!item.readAt}>
            <button type="button" onClick={() => openItem(item)}>
              <span><strong>{t(item.title)}</strong><time dateTime={item.createdAt}>{dateTime.format(new Date(item.createdAt))} IST</time></span>
              <ArrowUpRight size={17} aria-hidden="true" />
            </button>
          </li>
        ))}</ol>}
      </section>
    </div>
  );
}
