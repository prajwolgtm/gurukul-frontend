import { useLanguage as usePageLanguage } from '../i18n/language';
import { Form } from 'react-bootstrap';
import { Info } from 'lucide-react';
import '../family.css';

export const emptyVisit = () => ({
  meetingTargets: [], visitReason: 'regular', preferredDate: '', purpose: '',
  numberOfVisitors: 1, visitors: [{ name: '' }], wantsShortOuting: false, vehicleDetails: ''
});

const targets = {
  veda_office: 'Visit Veda Office',
  student: 'Meet Student',
  class_teacher: 'Meet Class Teacher',
  principal_office: 'Visit Principal Office'
};

export default function VisitFields({ value, onChange }) {
  const { t: translateLabel } = usePageLanguage();
  const set = (key, val) => onChange({ ...value, [key]: val });
  const updateVisitors = count => onChange({
    ...value, numberOfVisitors: count,
    visitors: Array.from({ length: count }, (_, i) => value.visitors[i] || { name: '' })
  });
  return (
    <div className="visit-fields">
      <fieldset>
        <legend>{translateLabel("Whom to meet")}</legend>
        <div className="visit-targets">
          {Object.entries(targets).map(([key, label]) =>
            <Form.Check key={key} id={'meet-' + key} label={translateLabel(label)}
              checked={value.meetingTargets.includes(key)}
              onChange={e => set('meetingTargets', e.target.checked
                ? [...value.meetingTargets, key] : value.meetingTargets.filter(v => v !== key))} />
          )}
        </div>
      </fieldset>
      <Form.Group controlId="visit-purpose">
        <Form.Label>{translateLabel("Visit request for")}</Form.Label>
        <Form.Select value={value.visitReason} onChange={e => set('visitReason', e.target.value)}>
          <option value="regular">{translateLabel("Regular Visit")}</option>
          <option value="medical_emergency">{translateLabel("Medical Emergency")}</option>
          <option value="academic_discussion">{translateLabel("Academic Discussion")}</option>
          <option value="other">{translateLabel("Other")}</option>
        </Form.Select>
      </Form.Group>
      <Form.Group controlId="visit-preferredDate">
        <Form.Label>{translateLabel("Visit date")}</Form.Label>
        <Form.Control required type="date" value={value.preferredDate} onChange={e => set('preferredDate', e.target.value)} />
      </Form.Group>
      {value.visitReason === 'other' && (
        <Form.Group controlId="visit-other" className="visit-wide">
          <Form.Label>{translateLabel("Other reason")}</Form.Label>
          <Form.Control required as="textarea" maxLength={500} value={value.purpose} onChange={e => set('purpose', e.target.value)} />
        </Form.Group>
      )}
      <Form.Group controlId="visit-visitors">
        <Form.Label>{translateLabel("Number of visitors")}</Form.Label>
        <Form.Select value={value.numberOfVisitors} onChange={e => updateVisitors(Number(e.target.value))}>
          {[1, 2, 3, 4, 5].map(n => <option key={n}>{n}</option>)}
        </Form.Select>
      </Form.Group>
      {value.visitors.map((visitor, i) => (
        <Form.Group key={i} controlId={'visitor-name-' + i}>
          <Form.Label>{translateLabel('Visitor {number} name', { number: i + 1 })}</Form.Label>
          <Form.Control required maxLength={150} value={visitor.name} onChange={e =>
            set('visitors', value.visitors.map((item, j) => i === j ? { ...item, name: e.target.value } : item))} />
        </Form.Group>
      ))}
      <div className="visit-wide visit-outing">
        <Form.Check id="visit-outing" label={translateLabel("Want to take the student outside Sri Sri Gurukul for a few hours")}
          checked={value.wantsShortOuting} onChange={e => set('wantsShortOuting', e.target.checked)} />
        {value.wantsShortOuting && (
          <p role="status"><Info size={16} />
            {translateLabel("A separate approved child exit and return pass is required before taking the student outside.")}
          </p>
        )}
      </div>
      <Form.Group controlId="visit-vehicle" className="visit-wide">
        <Form.Label>{translateLabel("Vehicle details (optional)")}</Form.Label>
        <Form.Control maxLength={200} value={value.vehicleDetails} onChange={e => set('vehicleDetails', e.target.value)} />
      </Form.Group>
    </div>
  );
}
