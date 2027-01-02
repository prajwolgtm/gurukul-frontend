import { useState } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import ClassDatePicker from './ClassDatePicker';
import api from '../api/client';

jest.mock('../api/client', () => ({ get: jest.fn() }));

test('shortcuts select exact dates and manual exceptions survive month navigation', async () => {
  api.get.mockImplementation((_path, { params }) => Promise.resolve({
    data: { amavasyaDates: params.month === '2027-06' ? ['2027-06-06'] : ['2027-07-04'] }
  }));
  let saved;
  function Form() {
    const [dates, setDates] = useState(['2027-06-01']);
    return <>
      <ClassDatePicker dates={dates} onChange={setDates} />
      <button onClick={() => { saved = dates; }}>Save class</button>
    </>;
  }
  render(<Form />);
  const working = screen.getByRole('checkbox', { name: 'All working days' });
  const sunday = screen.getByRole('checkbox', { name: 'Sunday' });
  const amavasya = screen.getByRole('checkbox', { name: 'Amavasya' });
  const june6 = screen.getByRole('button', { name: /, 6 June 2027(?:,|$)/ });
  const june5 = screen.getByRole('button', { name: /, 5 June 2027(?:,|$)/ });
  await waitFor(() => expect(working).toBeEnabled());
  fireEvent.click(working);
  expect(june5).toHaveAttribute('aria-pressed', 'true');
  expect(june6).toHaveAttribute('aria-pressed', 'false');
  fireEvent.click(amavasya);
  expect(june6).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(sunday);
  expect(screen.getByRole('status')).toHaveTextContent('30 this month');
  fireEvent.click(june5);
  expect(working).toBePartiallyChecked();
  fireEvent.change(screen.getByRole('combobox', { name: 'Month' }), { target: { value: '07' } });
  await waitFor(() => expect(amavasya).toBeEnabled());
  fireEvent.click(amavasya);
  fireEvent.click(screen.getByRole('button', { name: 'Previous month' }));
  await waitFor(() => expect(working).toBeEnabled());
  expect(screen.getByRole('button', { name: /, 5 June 2027(?:,|$)/ })).toHaveAttribute('aria-pressed', 'false');
  fireEvent.click(screen.getByRole('button', { name: 'Save class' }));
  expect(saved).toHaveLength(30);
  expect(saved).not.toContain('2027-06-05');
  expect(saved).toContain('2027-06-06');
  expect(saved).toContain('2027-07-04');
});
