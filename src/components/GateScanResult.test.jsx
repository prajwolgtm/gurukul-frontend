import { fireEvent, render, screen } from '@testing-library/react';
import GateScanResult from './GateScanResult';

const request = {
  type: 'visit', requestId: 'VISIT-TEST', status: 'approved', qrData: 'signed-visit-pass',
  student: { name: 'Sample Student', admissionNo: '1/2026' },
  parent: { name: 'Sample Parent' },
  visitDetails: {
    purpose: 'Family visit', approvedVenue: 'Meeting room', wantsShortOuting: true,
    numberOfVisitors: 2, visitors: [{ name: 'Sample Parent', relationship: 'parent' }, { name: 'Sample Guardian', relationship: 'guardian' }]
  },
  approvals: { request: { name: 'Sample Principal', role: 'Principal', note: 'Meet in the office' } }
};

test('the visit scan shows who may enter, the group size and the separate pass requirement', () => {
  const onVisitorExit = jest.fn();
  render(<GateScanResult result={{ success: true, request, gateDecision: { action: 'visitor_entry', canRecordVisitorExit: true } }}
    onReset={jest.fn()} onVisitorExit={onVisitorExit} />);
  expect(screen.getByRole('heading', { name: 'Allow approved visitors to enter' })).toBeVisible();
  expect(screen.getByText('Approved visitors').nextSibling).toHaveTextContent('2');
  expect(screen.getByText('Sample Guardian')).toBeVisible();
  expect(screen.getByText(/separate approved exit pass/)).toBeVisible();
  expect(screen.getByText('Sample Principal · Principal')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Record visitor exit' }));
  expect(onVisitorExit).toHaveBeenCalledWith('signed-visit-pass');
});

test('a late return distinguishes an admitted student from a blocked pass and a manual lookup', () => {
  const leave = { ...request, type: 'leave', visitDetails: null, leaveDetails: { leaveType: 'sick_leave' } };
  const { rerender } = render(<GateScanResult result={{ success: true, request: leave,
    gateDecision: { action: 'student_return', redAlert: true, lateMinutes: 1400 } }} />);
  expect(screen.getByRole('heading', { name: 'Allow the student to re-enter' })).toBeVisible();
  expect(screen.getByRole('alert')).toHaveTextContent('1400 min late with office authorization');
  rerender(<GateScanResult result={{ success: false, request: leave,
    gateDecision: { action: 'student_return_blocked', redAlert: true } }} />);
  expect(screen.getByRole('heading', { name: 'Do not admit the student on this pass' })).toBeVisible();
  expect(screen.getByRole('alert')).toHaveTextContent('Contact the Veda Office');
  rerender(<GateScanResult result={{ manual: true, request }} />);
  expect(screen.getByRole('heading', { name: 'Request found. Scan the gate pass.' })).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Record visitor exit' })).not.toBeInTheDocument();
});
