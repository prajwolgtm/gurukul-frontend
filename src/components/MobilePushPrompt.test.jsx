import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { LanguageProvider } from '../i18n/language';
import { devicePushEnabled, enablePush, getPushSettings, isAppleMobile, supportsWebPush } from '../api/notifications';
import MobilePushPrompt from './MobilePushPrompt';

jest.mock('../api/notifications', () => ({
  devicePushEnabled: jest.fn(),
  enablePush: jest.fn(),
  getPushSettings: jest.fn(),
  isAppleMobile: jest.fn(),
  isInstalledApp: () => false,
  isMobileDevice: () => true,
  supportsWebPush: jest.fn()
}));

beforeEach(() => {
  getPushSettings.mockResolvedValue({ publicKey: 'push-key' });
  devicePushEnabled.mockResolvedValue(false);
  enablePush.mockResolvedValue();
  isAppleMobile.mockReturnValue(false);
  supportsWebPush.mockReturnValue(true);
});

test('mobile opt-in is user initiated, persists the chosen alert language and hides after success', async () => {
  const oldNotification = window.Notification;
  window.Notification = { permission: 'default' };
  localStorage.setItem('gurukul-language', 'kn');
  try {
    render(<LanguageProvider><MemoryRouter><MobilePushPrompt userId="parent-1" /></MemoryRouter></LanguageProvider>);
    const enable = await screen.findByRole('button', { name: 'ಅಧಿಸೂಚನೆಗಳನ್ನು ಆನ್ ಮಾಡಿ' });
    expect(enablePush).not.toHaveBeenCalled();
    fireEvent.click(enable);
    expect(enablePush).toHaveBeenCalledWith('push-key', 'parent-1', 'kn');
    await waitFor(() => expect(enable).not.toBeInTheDocument());
  } finally {
    window.Notification = oldNotification;
    localStorage.removeItem('gurukul-language');
    document.documentElement.lang = 'en';
  }
});

test('iPhone Safari offers installation guidance instead of requesting browser permission', async () => {
  isAppleMobile.mockReturnValue(true);
  supportsWebPush.mockReturnValue(false);
  render(<LanguageProvider><MemoryRouter><MobilePushPrompt userId="parent-1" /></MemoryRouter></LanguageProvider>);
  expect(await screen.findByRole('link', { name: 'Notification settings' })).toHaveAttribute('href', '/notifications');
  expect(screen.getByText('Add Gurukul to your Home Screen to turn on notifications.')).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Enable notifications' })).not.toBeInTheDocument();
});
