import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import TouchMultiSelect from './TouchMultiSelect';

test('multiple options toggle independently without keyboard modifiers', async () => {
  const Example = () => {
    const [value, setValue] = useState(['one']);
    return <TouchMultiSelect label="Shakhas" value={value} onChange={setValue}>
      <option value="one">Shakala</option>
      <option value="two">Bashkala</option>
    </TouchMultiSelect>;
  };
  render(<Example />);
  const first = screen.getByRole('checkbox', { name: 'Shakala' });
  const second = screen.getByRole('checkbox', { name: 'Bashkala' });
  expect(first).toBeChecked();
  await userEvent.click(second);
  expect(first).toBeChecked();
  expect(second).toBeChecked();
  await userEvent.click(first);
  expect(first).not.toBeChecked();
  expect(second).toBeChecked();
});
