import { render, screen, fireEvent } from '@testing-library/react';
import { useState } from 'react';
import VisitFields, { emptyVisit } from './VisitFields';
import { LanguageProvider, LanguageSelect } from '../i18n/language';

test('visit form captures multiple meetings, five visitors and conditional reason without time inputs', () => {
  function Demo() {
    const [form, setForm] = useState(emptyVisit);
    return <VisitFields value={form} onChange={setForm}/>;
  }
  const {container} = render(<Demo/>);
  fireEvent.click(screen.getByLabelText('Visit Veda Office'));
  fireEvent.click(screen.getByLabelText('Meet Student'));
  expect(screen.getByLabelText('Visit Veda Office')).toBeChecked();
  expect(screen.getByLabelText('Meet Student')).toBeChecked();
  fireEvent.change(screen.getByLabelText('Number of visitors'), {target:{value:'5'}});
  expect(screen.getByLabelText('Visitor 5 name')).toBeRequired();
  fireEvent.change(screen.getByLabelText('Visit request for'), {target:{value:'other'}});
  expect(screen.getByLabelText('Other reason')).toBeRequired();
  expect(screen.getByLabelText('Visit date')).toBeRequired();
  expect(container.querySelectorAll('input[type="date"]')).toHaveLength(1);
  expect(container.querySelector('input[type="time"]')).toBeNull();
});

test('changing form language keeps visitor data and submitted option values', () => {
  localStorage.removeItem('gurukul-language');
  const onChange = jest.fn();
  const form = { ...emptyVisit(), visitors: [{ name: 'Sample Visitor' }] };
  render(<LanguageProvider><LanguageSelect /><VisitFields value={form} onChange={onChange} /></LanguageProvider>);
  fireEvent.change(screen.getByLabelText('Language'), { target: { value: 'hi' } });
  expect(screen.getByLabelText('आगंतुक 1 का नाम')).toHaveValue('Sample Visitor');
  fireEvent.change(screen.getByLabelText('मुलाक़ात का कारण'), { target: { value: 'medical_emergency' } });
  expect(onChange).toHaveBeenCalledWith({ ...form, visitReason: 'medical_emergency' });
  fireEvent.change(screen.getByLabelText('भाषा'), { target: { value: 'kn' } });
  expect(screen.getByLabelText('ಸಂದರ್ಶಕ 1 ರ ಹೆಸರು')).toHaveValue('Sample Visitor');
  fireEvent.change(screen.getByLabelText('ಭಾಷೆ'), { target: { value: 'en' } });
});
