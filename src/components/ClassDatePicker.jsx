import { useEffect, useState } from 'react';
import { Button, Form } from 'react-bootstrap';
import { Check, ChevronLeft, ChevronRight } from 'lucide-react';
import api from '../api/client';
import { useLanguage } from '../i18n/language';
import { addMonths, asDate, isSunday, monthGrid, todayInIndia } from '../utils/calendarDates';
import '../pages/gurukul-calendar.css';

const shortcuts = [
  ['All working days', (date, amavasya) => !isSunday(date) && !amavasya.has(date)],
  ['Sunday', isSunday],
  ['Amavasya', (date, amavasya) => amavasya.has(date)]
];

export default function ClassDatePicker({ dates, onChange }) {
  const { t, locale, format } = useLanguage();
  const [month, setMonth] = useState(() => (dates[0] || todayInIndia()).slice(0, 7));
  const [planning, setPlanning] = useState(null);
  const [retry, setRetry] = useState(0);
  const days = monthGrid(month);
  const year = Number(month.slice(0, 4));
  const currentYear = Number(todayInIndia().slice(0, 4));
  const firstYear = Math.min(year, currentYear - 3);
  const lastYear = Math.max(year, currentYear + 5);
  const selected = new Set(dates);
  const amavasya = new Set(planning?.month === month ? planning.dates : []);
  const ready = planning?.month === month && !planning.error;
  const monthCount = dates.filter(date => date.startsWith(month + '-')).length;
  const yearLabel = new Intl.NumberFormat(locale, { useGrouping: false });
  const label = (date, options) => new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' }).format(asDate(date));

  useEffect(() => {
    const controller = new AbortController();
    api.get('/calendar/planning', { params: { month }, signal: controller.signal }).then(({ data }) => {
      if (!controller.signal.aborted) setPlanning({ month, dates: data.amavasyaDates });
    }).catch(() => {
      if (!controller.signal.aborted) setPlanning({ month, dates: [], error: true });
    });
    return () => controller.abort();
  }, [month, retry]);

  function toggleDates(group, add) {
    const next = new Set(dates);
    for (const date of group) {
      if (add) next.add(date);
      else next.delete(date);
    }
    onChange([...next].sort());
  }

  return (
    <fieldset className="class-date-picker mb-3">
      <legend>{t('Class dates')}</legend>
      <p className="text-muted small mb-2">{t('Use the shortcuts to tick dates in this month, then adjust any date. Selections stay when you change months.')}</p>
      <div className="class-date-toolbar">
        <Button type="button" variant="outline-secondary" size="sm" aria-label={t('Previous month')} onClick={() => setMonth(addMonths(month, -1))}><ChevronLeft size={17} /></Button>
        <Form.Select size="sm" aria-label={t('Month')} value={month.slice(5)} onChange={event => setMonth(year + '-' + event.target.value)}>
          {Array.from({ length: 12 }, (_, index) => String(index + 1).padStart(2, '0')).map(key =>
            <option key={key} value={key}>{label(year + '-' + key + '-01', { month: 'long' })}</option>
          )}
        </Form.Select>
        <Form.Select size="sm" aria-label={t('Year')} value={year} onChange={event => setMonth(event.target.value + month.slice(4))}>
          {Array.from({ length: lastYear - firstYear + 1 }, (_, index) => firstYear + index)
            .map(value => <option key={value} value={value}>{yearLabel.format(value)}</option>)}
        </Form.Select>
        <Button type="button" variant="outline-secondary" size="sm" aria-label={t('Next month')} onClick={() => setMonth(addMonths(month, 1))}><ChevronRight size={17} /></Button>
      </div>
      <div className="class-date-shortcuts">
        {shortcuts.map(([name, accepts]) => {
          const group = days.filter(date => date && accepts(date, amavasya));
          const count = group.filter(date => selected.has(date)).length;
          const checked = group.length > 0 && count === group.length;
          return <label key={name}>
            <input type="checkbox" className="form-check-input mt-0" checked={checked}
              ref={node => { if (node) node.indeterminate = count > 0 && !checked; }}
              disabled={(!ready && name !== 'Sunday') || !group.length}
              onChange={() => toggleDates(group, !checked)} />
            {t(name)}
          </label>;
        })}
      </div>
      {!ready && (
        <div className="small text-muted mb-2" role="status">
          {planning?.month === month && planning.error
            ? <>{t('Amavasya dates could not load.')} <button type="button" className="btn btn-link btn-sm p-0" onClick={() => setRetry(value => value + 1)}>{t('Try again')}</button></>
            : t('Loading Amavasya dates…')}
        </div>
      )}
      <div className="gurukul-calendar-week" aria-hidden="true">
        {Array.from({ length: 7 }, (_, index) => <span key={index}>{label('2027-01-0' + (index + 3), { weekday: 'short' })}</span>)}
      </div>
      <div className="gurukul-calendar-grid">
        {days.map((date, index) => {
          if (!date) return <span className="gurukul-calendar-blank" key={index} />;
          const checked = selected.has(date);
          const special = amavasya.has(date) ? 'Amavasya' : isSunday(date) ? 'Sunday' : '';
          return <button key={date} type="button" className="gurukul-calendar-day" aria-pressed={checked}
            aria-label={[label(date, { dateStyle: 'full' }), special === 'Amavasya' && t(special)].filter(Boolean).join(', ')}
            onClick={() => toggleDates([date], !checked)}>
            <span className="class-date-number">
              {label(date, { day: 'numeric' })}{checked && <Check size={14} aria-hidden="true" />}
            </span>
            {special && <small className="gurukul-calendar-tithi">{t(special)}</small>}
          </button>;
        })}
      </div>
      <div className="class-date-count" role="status">
        {t('{monthCount} this month · {total} dates selected', { monthCount: format(monthCount), total: format(dates.length) })}
      </div>
    </fieldset>
  );
}
