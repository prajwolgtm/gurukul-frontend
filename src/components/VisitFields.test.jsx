import { render, screen, fireEvent } from '@testing-library/react';
import { useState } from 'react';
import VisitFields, { emptyVisit } from './VisitFields';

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
