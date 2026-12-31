import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import api from '../../api/client';
import DailyAttendanceReport from './DailyAttendanceReport';

jest.mock('../../api/client', () => ({ get: jest.fn() }));

test('downloads an inclusive attendance range without loading a separate day', async () => {
  const originalCreate = URL.createObjectURL;
  const originalRevoke = URL.revokeObjectURL;
  URL.createObjectURL = jest.fn(() => 'blob:attendance-example');
  URL.revokeObjectURL = jest.fn();
  const click = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  api.get.mockImplementation(async path => path.includes('/report/')
    ? { data: new Blob(['report']) }
    : { data: { success: true, data: { attendanceRecords: [], sessions: [] } } });

  try {
    render(<DailyAttendanceReport />);
    await waitFor(() => expect(api.get).toHaveBeenCalledWith(expect.stringMatching(/attendance\/daily\/\d{4}/)));
    fireEvent.change(screen.getByLabelText('Report period'), { target: { value: 'range' } });
    fireEvent.change(screen.getByLabelText('From date'), { target: { value: '2025-12-20' } });
    fireEvent.change(screen.getByLabelText('To date'), { target: { value: '2025-12-19' } });
    expect(screen.getByRole('button', { name: 'Download PDF' })).toBeDisabled();
    fireEvent.change(screen.getByLabelText('To date'), { target: { value: '2025-12-31' } });
    fireEvent.click(screen.getByRole('button', { name: 'Download PDF' }));
    await waitFor(() => expect(api.get).toHaveBeenCalledWith('/attendance/report/daily/range/pdf', {
      responseType: 'blob', params: { startDate: '2025-12-20', endDate: '2025-12-31' }
    }));
    await waitFor(() => expect(click).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Download Excel' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: 'Download Excel' }));
    await waitFor(() => expect(api.get).toHaveBeenCalledWith('/attendance/report/daily/range/excel', {
      responseType: 'blob', params: { startDate: '2025-12-20', endDate: '2025-12-31' }
    }));
    await waitFor(() => expect(click).toHaveBeenCalledTimes(2));
  } finally {
    click.mockRestore();
    URL.createObjectURL = originalCreate;
    URL.revokeObjectURL = originalRevoke;
  }
});
