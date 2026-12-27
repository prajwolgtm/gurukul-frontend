import { useLanguage as usePageLanguage } from '../i18n/language';
import { Inbox } from 'lucide-react';
import './academic.css';

export function AcademicHeader({ title, description, children, className = '' }) {
  const { t: translateLabel } = usePageLanguage();
  return (
    <header className={`academic-heading ${className}`}>
      <div>
        <h1>{translateLabel(title)}</h1>
        {description && <p>{translateLabel(description)}</p>}
      </div>
      {children && <div className="academic-actions">{children}</div>}
    </header>
  );
}

export function AcademicEmpty({ title, children, icon: Icon = Inbox }) {
  const { t: translateLabel } = usePageLanguage();
  return (
    <div className="academic-empty">
      <Icon size={24} strokeWidth={1.65} aria-hidden="true" />
      <strong>{translateLabel(title)}</strong>
      {children}
    </div>
  );
}
