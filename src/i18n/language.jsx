import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import messages from './messages';
import portalMessages from './portal-messages.json';

const languages = { en: 'English', hi: 'हिन्दी', kn: 'ಕನ್ನಡ' };
const storageKey = 'gurukul-language';
const translate = (language, text, values = {}) => {
  if (typeof text !== 'string' || !text) return text;
  const index = language === 'hi' ? 0 : language === 'kn' ? 1 : -1;
  const label = messages[text]?.[index] ?? portalMessages[text]?.[index] ?? text;
  return label.replace(/\{(\w+)\}/g, (placeholder, key) => values[key] ?? placeholder);
};
const languageSettings = language => {
  const locale = language + '-IN';
  const number = new Intl.NumberFormat(locale);
  return { language, locale, t: (text, values) => translate(language, text, values), format: value => number.format(value ?? 0) };
};
const LanguageContext = createContext(languageSettings('en'));

export function LanguageProvider({ children }) {
  const [language, setLanguage] = useState(() => {
    try {
      const stored = localStorage.getItem(storageKey);
      return Object.hasOwn(languages, stored) ? stored : 'en';
    } catch { return 'en'; }
  });
  useEffect(() => {
    document.documentElement.lang = language;
    try { localStorage.setItem(storageKey, language); } catch { /* Keep the in-session preference. */ }
  }, [language]);
  const settings = useMemo(() => ({ ...languageSettings(language), setLanguage }), [language]);
  return <LanguageContext.Provider value={settings}>{children}</LanguageContext.Provider>;
}

export const useLanguage = () => useContext(LanguageContext);

export function LanguageSelect() {
  const { language, setLanguage, t } = useLanguage();
  return <label className="gurukul-language">
    <span>{t('Language')}</span>
    <select className="form-select form-select-sm" value={language} onChange={event => setLanguage(event.target.value)}>
      {Object.entries(languages).map(([code, label]) => <option key={code} value={code} lang={code}>{label}</option>)}
    </select>
  </label>;
}
