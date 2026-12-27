import { Inbox } from 'lucide-react';
import './academic.css';

export function AcademicHeader({ title, description, children, className = '' }) {
  return (
    <header className={`academic-heading ${className}`}>
      <div>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {children && <div className="academic-actions">{children}</div>}
    </header>
  );
}

export function AcademicEmpty({ title, children, icon: Icon = Inbox }) {
  return (
    <div className="academic-empty">
      <Icon size={24} strokeWidth={1.65} aria-hidden="true" />
      <strong>{title}</strong>
      {children}
    </div>
  );
}
