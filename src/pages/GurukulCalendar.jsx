import { useEffect, useRef, useState } from 'react';
import { Alert, Button, Form, Modal } from 'react-bootstrap';
import { CalendarDays, ChevronLeft, ChevronRight, Download, Plus } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../store/auth';
import { useLanguage } from '../i18n/language';
import { ROLES } from '../utils/roles';
import { AcademicHeader } from './AcademicUI';
import './gurukul-calendar.css';

const indiaDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit'
});
const asDate = value => new Date(value + 'T00:00:00Z');
const keyOf = value => value.toISOString().slice(0, 10);
const entryLabels = {
  tithi: 'Tithi', holiday: 'Holiday', event: 'Event', task: 'Teacher task', birthday: 'Birthday'
};
const newEntry = date => ({ date, kind: 'event', title: '', details: '', noClasses: false, assignedTo: '' });

function monthGrid(month) {
  const first = asDate(month + '-01');
  const offset = first.getUTCDay();
  const last = new Date(first);
  last.setUTCMonth(last.getUTCMonth() + 1, 0);
  return Array.from({ length: Math.ceil((offset + last.getUTCDate()) / 7) * 7 }, (_, index) => {
    const day = index - offset + 1;
    return day >= 1 && day <= last.getUTCDate() ? month + '-' + String(day).padStart(2, '0') : '';
  });
}

export default function GurukulCalendar() {
  const { user } = useAuth();
  const { t, locale } = useLanguage();
  const today = indiaDate.format(new Date());
  const [selected, setSelected] = useState(today);
  const month = selected.slice(0, 7);
  const year = month.slice(0, 4);
  const [monthData, setMonthData] = useState(null);
  const [refresh, setRefresh] = useState(0);
  const [editor, setEditor] = useState(null);
  const [teachers, setTeachers] = useState(null);
  const [teacherError, setTeacherError] = useState(false);
  const [editorError, setEditorError] = useState('');
  const [askImport, setAskImport] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);
  const details = useRef(null);
  const canManage = [ROLES.ADMIN, ROLES.PRINCIPAL, ROLES.COORDINATOR].includes(user?.role);
  const dateLabel = (key, options) => new Intl.DateTimeFormat(locale, {
    ...options, timeZone: 'UTC'
  }).format(asDate(key));
  const formatTitle = item => item.kind === 'tithi' || item.weekly ? t(item.title) : item.title;

  useEffect(() => {
    const controller = new AbortController();
    api.get('/calendar', { params: { month }, signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted) setMonthData({ month, refresh, entries: data.entries });
      })
      .catch(() => {
        if (!controller.signal.aborted) setMonthData({ month, refresh, error: true, entries: [] });
      });
    return () => controller.abort();
  }, [month, refresh]);

  useEffect(() => {
    if (editor?.kind !== 'task') return;
    const controller = new AbortController();
    api.get('/calendar/teachers', { signal: controller.signal }).then(({ data }) => {
      if (!controller.signal.aborted) setTeachers(data.teachers);
    }).catch(() => {
      if (!controller.signal.aborted) setTeacherError(true);
    });
    return () => controller.abort();
  }, [editor?.kind]);

  const visibleMonth = monthData?.month === month && monthData.refresh === refresh ? monthData : null;
  const entriesByDay = new Map();
  const days = monthGrid(month);
  for (const entry of visibleMonth?.entries || []) {
    if (!entriesByDay.has(entry.date)) entriesByDay.set(entry.date, []);
    entriesByDay.get(entry.date).push(entry);
  }
  for (const date of days.filter(Boolean)) {
    if (asDate(date).getUTCDay() !== 0) continue;
    const entries = entriesByDay.get(date) || [];
    entriesByDay.set(date, [...entries, { _id: date, date, kind: 'holiday', title: 'Sunday holiday', noClasses: true, weekly: true }]);
  }
  const selectedEntries = entriesByDay.get(selected) || [];

  function changeMonth(offset) {
    const target = asDate(month + '-01');
    target.setUTCMonth(target.getUTCMonth() + offset);
    const key = keyOf(target);
    setSelected(key.slice(0, 7) === today.slice(0, 7) ? today : key);
  }

  function chooseDate(date) {
    setSelected(date);
    if (window.matchMedia?.('(max-width: 760px)').matches) {
      details.current?.focus({ preventScroll: true });
      details.current?.scrollIntoView?.({ block: 'start' });
    }
  }

  function edit(entry) {
    setEditorError('');
    setEditor(entry || newEntry(selected));
  }

  async function saveEntry(event) {
    event.preventDefault();
    setBusy(true);
    setEditorError('');
    try {
      if (editor.kind === 'task') await api.post('/calendar/tasks', editor);
      else if (editor._id) await api.put('/calendar/events/' + editor._id, editor);
      else await api.post('/calendar/events', editor);
      setSelected(editor.date);
      setEditor(null);
      setRefresh(value => value + 1);
      setNotice({ variant: 'success', text: 'Calendar entry saved.' });
    } catch (error) {
      setEditorError(error.response?.data?.message || 'Could not save the calendar entry.');
    } finally {
      setBusy(false);
    }
  }

  async function removeEntry(entry) {
    if (!window.confirm(t('Remove this calendar entry?'))) return;
    try {
      await api.delete('/calendar/events/' + entry._id);
      setRefresh(value => value + 1);
      setNotice({ variant: 'success', text: 'Calendar entry removed.' });
    } catch {
      setNotice({ variant: 'danger', text: 'Could not remove the calendar entry.' });
    }
  }

  async function importYear() {
    setBusy(true);
    setEditorError('');
    try {
      const { data } = await api.post('/calendar/panchang/' + year);
      setAskImport(false);
      setRefresh(value => value + 1);
      setNotice({ variant: 'success', text: '{count} tithi entries added.', values: { count: data.added } });
    } catch {
      setEditorError('Could not import the Panchang.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="gurukul-calendar">
      <AcademicHeader title="Gurukul Calendar">
        {canManage && <Button variant="outline-primary" onClick={() => { setEditorError(''); setAskImport(true); }}>
          <Download size={16} aria-hidden="true" /> {t('Import {year} tithis', { year })}
        </Button>}
      </AcademicHeader>
      {notice && <Alert variant={notice.variant} dismissible onClose={() => setNotice(null)}>{t(notice.text, notice.values)}</Alert>}
      {visibleMonth?.error && <Alert variant="danger">{t('The calendar could not load.')} <Button variant="link" onClick={() => setRefresh(value => value + 1)}>{t('Try again')}</Button></Alert>}
      <div className="gurukul-calendar-layout">
        <section className="gurukul-calendar-board" aria-labelledby="calendar-month-heading" aria-busy={!visibleMonth}>
          <div className="gurukul-calendar-toolbar">
            <h2 id="calendar-month-heading" aria-live="polite">{dateLabel(month + '-01', { month: 'long', year: 'numeric' })}</h2>
            <div className="gurukul-calendar-controls">
              <Button variant="outline-secondary" onClick={() => changeMonth(-1)} aria-label={t('Previous month')}><ChevronLeft size={17} /></Button>
              <Button variant="outline-secondary" onClick={() => setSelected(today)}>{t('Today')}</Button>
              <Button variant="outline-secondary" onClick={() => changeMonth(1)} aria-label={t('Next month')}><ChevronRight size={17} /></Button>
            </div>
          </div>
          <div className="gurukul-calendar-week" aria-hidden="true">
            {Array.from({ length: 7 }, (_, index) => <span key={index}>{dateLabel('2027-01-0' + (index + 3), { weekday: 'short' })}</span>)}
          </div>
          <div className="gurukul-calendar-grid">
            {days.map((date, index) => {
              if (!date) return <div className="gurukul-calendar-blank" aria-hidden="true" key={index} />;
              const entries = entriesByDay.get(date) || [];
              const dayTithis = entries.filter(item => item.kind === 'tithi');
              const tithi = dayTithis.find(item => item.noClasses || item.title === 'Ekadashi') || dayTithis[0];
              const kinds = [...new Set(entries.filter(item => item.kind !== 'tithi').map(item => item.kind))];
              const off = entries.some(item => item.noClasses || item.kind === 'holiday');
              if (off && !kinds.includes('holiday')) kinds.unshift('holiday');
              return (
                <button type="button" key={date} className="gurukul-calendar-day" onClick={() => chooseDate(date)}
                  aria-pressed={date === selected} aria-current={date === today ? 'date' : undefined}
                  aria-label={[dateLabel(date, { dateStyle: 'full' }), tithi && formatTitle(tithi), off && t('No classes')].filter(Boolean).join(', ')}>
                  <span className="gurukul-calendar-day-number">{dateLabel(date, { day: 'numeric' })}</span>
                  {tithi && <span className="gurukul-calendar-tithi">{formatTitle(tithi)}</span>}
                  {kinds.length > 0 && <span className="gurukul-calendar-markers" aria-hidden="true">
                    {kinds.map(kind => <i key={kind} data-kind={kind} />)}
                  </span>}
                </button>
              );
            })}
          </div>
          <div className="gurukul-calendar-legend">
            {['holiday', 'event', 'birthday', 'task'].map(kind => <span key={kind}><i data-kind={kind} />{t(kind === 'holiday' ? 'No classes' : entryLabels[kind])}</span>)}
          </div>
        </section>
        <section className="gurukul-calendar-agenda" ref={details} tabIndex={-1} aria-labelledby="calendar-agenda-heading">
          <div className="gurukul-calendar-agenda-heading">
            <CalendarDays size={21} aria-hidden="true" />
            <h2 id="calendar-agenda-heading">{dateLabel(selected, { weekday: 'long', day: 'numeric', month: 'long' })}</h2>
          </div>
          {canManage && <Button className="w-100 mb-3" onClick={() => edit()}><Plus size={17} aria-hidden="true" /> {t('Add calendar entry')}</Button>}
          {!visibleMonth ? <p className="text-muted" role="status">{t('Loading…')}</p>
            : !visibleMonth.error && selectedEntries.length === 0 && <p className="text-muted">{t('Nothing scheduled for this day.')}</p>}
          {selectedEntries.map(item => (
            <article className="gurukul-calendar-entry" data-entry={item.kind} key={item.kind + item._id}>
              <small>{t(item.kind === 'birthday' ? (item.personType === 'student' ? 'Student birthday' : 'Teacher birthday') : entryLabels[item.kind])}</small>
              <h3>{formatTitle(item)}</h3>
              {item.paksha && <p>{t(item.paksha + ' Paksha')}</p>}
              {(item.noClasses || item.kind === 'holiday') && <span className="gurukul-calendar-no-class">{t('No classes')}</span>}
              {item.details && <p className="gurukul-calendar-entry-details">{item.details}</p>}
              {item.assignee && <p>{t('Assigned to {name}', { name: item.assignee })}</p>}
              {canManage && !item.weekly && ['tithi', 'holiday', 'event'].includes(item.kind) &&
                <div className="gurukul-calendar-entry-actions">
                  <Button variant="outline-secondary" size="sm" onClick={() => edit(item)}>{t('Edit')}</Button>
                  <Button variant="outline-danger" size="sm" onClick={() => removeEntry(item)}>{t('Remove')}</Button>
                </div>}
            </article>
          ))}
        </section>
      </div>

      {editor && <Modal show onHide={() => !busy && setEditor(null)} centered fullscreen="sm-down">
        <Form onSubmit={saveEntry}>
          <Modal.Header closeButton={!busy}><Modal.Title>{t(editor._id ? 'Edit calendar entry' : 'Add calendar entry')}</Modal.Title></Modal.Header>
          <Modal.Body>
            {editorError && <Alert variant="danger">{t(editorError)}</Alert>}
            <Form.Group controlId="calendar-date" className="mb-3">
              <Form.Label>{t('Date')}</Form.Label>
              <Form.Control type="date" required value={editor.date} onChange={event => setEditor({ ...editor, date: event.target.value })} />
            </Form.Group>
            <Form.Group controlId="calendar-kind" className="mb-3">
              <Form.Label>{t('Entry type')}</Form.Label>
              <Form.Select value={editor.kind} onChange={event => {
                setTeacherError(false);
                setEditor({ ...editor, kind: event.target.value, noClasses: event.target.value === 'holiday' });
              }}>
                {(editor._id ? ['event', 'tithi', 'holiday'] : ['event', 'tithi', 'holiday', 'task']).map(kind => (
                  <option key={kind} value={kind}>{t(entryLabels[kind])}</option>
                ))}
              </Form.Select>
            </Form.Group>
            <Form.Group controlId="calendar-title" className="mb-3">
              <Form.Label>{t('Title')}</Form.Label>
              <Form.Control required maxLength={120} value={editor.title} onChange={event => setEditor({ ...editor, title: event.target.value })} />
            </Form.Group>
            {editor.kind === 'task' && <Form.Group controlId="calendar-assignee" className="mb-3">
              <Form.Label>{t('Teacher')}</Form.Label>
              <Form.Select required value={editor.assignedTo} onChange={event => setEditor({ ...editor, assignedTo: event.target.value })}>
                <option value="">{t(teacherError ? 'Teachers could not load.' : !teachers ? 'Loading…' : 'Choose a teacher')}</option>
                {teachers?.map(teacher => <option key={teacher._id} value={teacher._id}>{teacher.fullName}</option>)}
              </Form.Select>
            </Form.Group>}
            <Form.Group controlId="calendar-details" className="mb-3">
              <Form.Label>{t('Details')}</Form.Label>
              <Form.Control as="textarea" rows={3} maxLength={1000} required={editor.kind === 'task'} value={editor.details || ''} onChange={event => setEditor({ ...editor, details: event.target.value })} />
            </Form.Group>
            {!['task', 'holiday'].includes(editor.kind) && <Form.Check id="calendar-no-classes" label={t('No classes')} checked={editor.noClasses} onChange={event => setEditor({ ...editor, noClasses: event.target.checked })} />}
          </Modal.Body>
          <Modal.Footer>
            <Button variant="outline-secondary" onClick={() => setEditor(null)} disabled={busy}>{t('Cancel')}</Button>
            <Button type="submit" disabled={busy}>{t(busy ? 'Saving…' : 'Save')}</Button>
          </Modal.Footer>
        </Form>
      </Modal>}

      <Modal show={askImport} onHide={() => !busy && setAskImport(false)} centered>
        <Modal.Header closeButton={!busy}><Modal.Title>{t('Import {year} tithis', { year })}</Modal.Title></Modal.Header>
        <Modal.Body>
          {editorError && <Alert variant="danger">{t(editorError)}</Alert>}
          <p>{t('Add a full year of tithis calculated at Bengaluru sunrise. Review observance dates against the Gurukul Panchang. Importing again keeps your edits.')}</p>
          <a href="https://www.drikpanchang.com/kannada/panchangam/kannada-month-panchangam.html?geoname-id=1277333" target="_blank" rel="noreferrer">{t('Bengaluru Panchang reference')}</a>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="outline-secondary" disabled={busy} onClick={() => setAskImport(false)}>{t('Cancel')}</Button>
          <Button disabled={busy || !/^20\d{2}$/.test(year)} onClick={importYear}>{t(busy ? 'Importing…' : 'Import tithis')}</Button>
        </Modal.Footer>
      </Modal>
    </div>
  );
}
