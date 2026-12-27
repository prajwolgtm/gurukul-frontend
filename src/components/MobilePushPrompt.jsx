import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BellRing } from 'lucide-react';
import { useLanguage } from '../i18n/language';
import {
  devicePushEnabled, enablePush, getPushSettings, isAppleMobile, isInstalledApp, isMobileDevice, supportsWebPush
} from '../api/notifications';

export default function MobilePushPrompt({ userId }) {
  const { t, language } = useLanguage();
  const [publicKey, setPublicKey] = useState('');
  const [enabled, setEnabled] = useState(null);
  const [dismissed, setDismissed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const appleNeedsInstall = isAppleMobile() && !isInstalledApp();
  const canPrompt = isMobileDevice() && (appleNeedsInstall || supportsWebPush());

  useEffect(() => {
    if (!userId || !canPrompt) return undefined;
    const controller = new AbortController();
    let revision = 0;
    const check = async () => {
      const attempt = ++revision;
      const active = await devicePushEnabled(userId).catch(() => null);
      if (!controller.signal.aborted && attempt === revision) setEnabled(active);
    };
    getPushSettings(controller.signal).then(data => {
      if (!controller.signal.aborted) setPublicKey(data.publicKey || '');
    }).catch(() => {});
    check();
    window.addEventListener('focus', check);
    window.addEventListener('gurukul-push-settings-change', check);
    return () => {
      controller.abort();
      window.removeEventListener('focus', check);
      window.removeEventListener('gurukul-push-settings-change', check);
    };
  }, [userId, canPrompt]);

  if (!canPrompt || !publicKey || enabled !== false || dismissed) return null;
  const denied = !appleNeedsInstall && Notification.permission === 'denied';
  const enable = async () => {
    setBusy(true);
    setError('');
    try {
      await enablePush(publicKey, userId, language);
      setEnabled(true);
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Could not change push settings.');
    } finally { setBusy(false); }
  };

  return <section className="mobile-push-prompt" aria-label={t('Device notifications')}>
    <BellRing aria-hidden="true" size={22} />
    <div>
      <strong>{t('Notifications are off on this device')}</strong>
      <p>{t(appleNeedsInstall
        ? 'Add Gurukul to your Home Screen to turn on notifications.'
        : denied ? 'Allow notifications in your device or browser settings.'
        : 'Turn on notifications to get Gurukul updates when the app is closed.')}</p>
      {error && <p role="alert">{t(error)}</p>}
      <div className="d-flex flex-wrap gap-2">
        {appleNeedsInstall || denied
          ? <Link to="/notifications" className="btn btn-sm btn-primary">{t('Notification settings')}</Link>
          : <button type="button" className="btn btn-sm btn-primary" onClick={enable} disabled={busy}>
            {t('Enable notifications')}
          </button>}
        <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setDismissed(true)}>{t('Not now')}</button>
      </div>
    </div>
  </section>;
}
