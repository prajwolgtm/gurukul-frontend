import api from './client';

const deviceOwnerKey = 'gurukul-push-device-owner';

export const supportsWebPush = () => (
  window.isSecureContext && 'Notification' in window && 'PushManager' in window && 'serviceWorker' in navigator
);

export const canUseNotifications = role => ['Admin', 'Principal', 'Coordinator', 'Parent', 'Office Staff', 'Teacher'].includes(role);
export const getNotifications = async (open, signal) =>
  (await api.get('/notifications', { params: { open: open || undefined }, signal })).data;
export const readNotification = async data => api.patch('/notifications/read', data);
export const getPushSettings = async signal => (await api.get('/notifications/settings', { signal })).data;

export const isAppleMobile = () => /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
  (navigator.platform.includes('Mac') && navigator.maxTouchPoints > 1);
export const isInstalledApp = () => Boolean(window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone);
export const isMobileDevice = () => isAppleMobile() || /Android|Mobile/i.test(navigator.userAgent);

function applicationServerKey(key) {
  const base64 = key.replaceAll('-', '+').replaceAll('_', '/');
  return Uint8Array.from(atob(base64), character => character.charCodeAt(0));
}

async function registrationForPush() {
  if (!supportsWebPush()) return null;
  const registration = await navigator.serviceWorker.getRegistration();
  return registration?.active ? registration : null;
}

export async function currentDeviceSubscription() {
  const registration = await registrationForPush();
  return registration ? await registration.pushManager.getSubscription() : null;
}

export async function sendDevicePushTest() {
  const subscription = await currentDeviceSubscription();
  if (!subscription) throw new Error('Enable push on this device before sending a test.');
  await api.post('/notifications/test', { endpoint: subscription.endpoint }, { timeout: 8000 });
}

export async function enablePush(publicKey, userId, language) {
  if (!publicKey || !supportsWebPush()) throw new Error('Push notifications are unavailable on this device.');
  // The permission call stays in the click handler's user-activation context.
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') throw new Error('Allow notifications in your device or browser settings.');
  const registration = await registrationForPush();
  if (!registration) throw new Error('Reload Gurukul and try again once the app is ready.');
  const key = applicationServerKey(publicKey);
  let subscription = await registration.pushManager.getSubscription();
  const existingKey = subscription?.options.applicationServerKey;
  if (subscription && existingKey && (
    existingKey.byteLength !== key.length || new Uint8Array(existingKey).some((byte, index) => byte !== key[index])
  )) {
    await subscription.unsubscribe();
    subscription = null;
  }
  if (!subscription) subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  try {
    await api.put('/notifications/subscription', { ...subscription.toJSON(), language }, { timeout: 5000 });
  } catch (error) {
    if (error.response?.status === 409) await subscription.unsubscribe();
    throw error;
  }
  localStorage.setItem(deviceOwnerKey, String(userId));
  window.dispatchEvent(new Event('gurukul-push-settings-change'));
}

export async function refreshDevicePush(userId, language) {
  if (!supportsWebPush() || Notification.permission !== 'granted') return;
  const owner = localStorage.getItem(deviceOwnerKey);
  const subscription = await currentDeviceSubscription();
  if (!owner || !subscription) return;
  if (owner !== String(userId)) {
    await subscription.unsubscribe();
    localStorage.removeItem(deviceOwnerKey);
    return;
  }
  await api.put('/notifications/subscription', { ...subscription.toJSON(), language }, { timeout: 5000 });
}

export async function disablePush() {
  const subscription = await currentDeviceSubscription();
  if (subscription) {
    const endpoint = subscription.endpoint;
    // Revoke at the push provider as well, even if the server is temporarily unreachable.
    const [local, server] = await Promise.allSettled([
      subscription.unsubscribe(),
      api.delete('/notifications/subscription', { data: { endpoint }, timeout: 2500 })
    ]);
    if ((local.status !== 'fulfilled' || !local.value) && server.status !== 'fulfilled') {
      throw new Error('Unable to disable this device. Retry or revoke notification permission in your browser.');
    }
  }
  localStorage.removeItem(deviceOwnerKey);
  window.dispatchEvent(new Event('gurukul-push-settings-change'));
}

export const devicePushEnabled = async userId =>
  supportsWebPush() && Notification.permission === 'granted' &&
  localStorage.getItem(deviceOwnerKey) === String(userId) && Boolean(await currentDeviceSubscription());
