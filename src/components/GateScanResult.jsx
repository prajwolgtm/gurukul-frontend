import { CircleAlert, CircleCheck, CircleX } from 'lucide-react';
import { useLanguage } from '../i18n/language';

const headings = {
  parent_pickup_entry: 'Allow parent entry for pickup',
  visitor_entry: 'Allow approved visitors to enter',
  visitor_exit: 'Visitor exit recorded',
  visitor_already_inside: 'Visitors are already checked in',
  student_exit: 'Allow the student to leave with the approved adult',
  student_return: 'Allow the student to re-enter',
  student_return_blocked: 'Do not admit the student on this pass',
  lookup: 'Request found. Scan the gate pass.',
  blocked: 'Do not allow movement on this scan'
};

const meetingLabels = {
  veda_office: 'Veda Office', student: 'Student', class_teacher: 'Class Teacher', principal_office: 'Principal’s office'
};

function Info({ label, children }) {
  if (!children) return null;
  return <div><dt>{label}</dt><dd>{children}</dd></div>;
}

export default function GateScanResult({ result, onReset, onVisitorExit, loading }) {
  const { t, locale } = useLanguage();
  const { request, gateDecision, success, manual } = result;
  const visit = request?.visitDetails;
  const leave = request?.leaveDetails;
  const flow = visit || leave;
  let action = gateDecision?.action || 'blocked';
  if (manual) action = 'lookup';
  else if (!gateDecision && success && request) {
    if (request.phase === 'child_return') action = 'student_return';
    else if (request.phase === 'child_exit') action = 'student_exit';
    else if (request.type === 'leave') action = 'parent_pickup_entry';
    else if (request.type === 'visit') action = result.scanAction === 'exit' ? 'visitor_exit' : 'visitor_entry';
  }
  const lateMinutes = gateDecision?.lateMinutes || flow?.childReturnLateByMinutes || 0;
  const redAlert = gateDecision?.redAlert || request?.redAlert;
  const mayCheckOut = Boolean((gateDecision?.canRecordVisitorExit ?? (action === 'visitor_entry' && !visit?.exitTime)) && request?.qrData);
  const tone = redAlert || action === 'blocked' ? 'danger'
    : ['lookup', 'visitor_already_inside'].includes(action) || (action === 'student_return' && lateMinutes > 0) ? 'notice' : 'success';
  const Icon = action === 'student_return' && redAlert ? CircleAlert
    : tone === 'danger' ? CircleX : tone === 'notice' ? CircleAlert : CircleCheck;
  const date = (value, withTime = false) => {
    if (!value) return null;
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : new Intl.DateTimeFormat(locale, {
      timeZone: 'Asia/Kolkata', dateStyle: 'medium', ...(withTime && { timeStyle: 'short' })
    }).format(parsed);
  };
  const field = (label, value) => <Info label={t(label)}>{value}</Info>;
  const approval = ({ name, role, at } = {}) => [
    name, role && t(role), date(at, true)
  ].filter(Boolean).join(' · ');

  const instruction = {
    parent_pickup_entry: 'Admit the parent or guardian for pickup. Release the student only after scanning the separate approved student exit pass.',
    visitor_entry: visit?.wantsShortOuting
      ? 'Admit only the approved visitors. The student needs a separate approved exit pass to leave campus.'
      : 'Check the visitors against the approved count and names. This visit pass allows visitor entry only.',
    visitor_exit: 'The visitors have been checked out. The gate register has been updated.',
    visitor_already_inside: mayCheckOut
      ? 'Use Record visitor exit only when the visitors are leaving.'
      : 'Check the gate register before recording any further movement.',
    student_exit: 'Check the accompanying adult’s identity. Scan the student’s separate return pass when they come back.',
    student_return: visit
      ? 'The student’s return is recorded. Check out the visitors separately when they leave.'
      : 'The student’s return to campus is recorded in the gate register.',
    student_return_blocked: 'Contact the Veda Office for a replacement return pass before admitting the student.',
    lookup: 'Check the request details here. Scan the actual QR pass before allowing or recording a gate movement.',
    blocked: 'Check the reason below before allowing anyone through.'
  }[action];

  return (
    <section className="family-panel scanner-block gate-scan-result" aria-labelledby="gate-scan-title">
      <div className="scanner-header">
        <h2 id="gate-scan-title"><Icon size={21} aria-hidden="true" />{t(headings[action] || headings.blocked)}</h2>
        <button type="button" onClick={onReset} disabled={loading} className="btn btn-outline-secondary">{t('Scan Another')}</button>
      </div>
      <div className={`gate-scan-decision gate-scan-${tone}`} role={tone === 'danger' ? 'alert' : 'status'}>
        {instruction && <p>{t(instruction)}</p>}
        {action === 'student_return' && redAlert && <p><strong>{t('Red alert: Student returned {count} min late with office authorization.', { count: lateMinutes })}</strong></p>}
        {action === 'student_return' && !redAlert && lateMinutes > 0 && <p><strong>{t('Student return recorded {count} min late.', { count: lateMinutes })}</strong></p>}
        {['blocked', 'student_return_blocked'].includes(action) && result.message && <p>{t(result.message)}</p>}
        {gateDecision?.recordedAt && <p className="gate-scan-recorded">{t('Recorded at {time}', { time: date(gateDecision.recordedAt, true) })}</p>}
      </div>

      {request && <>
        <dl className="gate-scan-facts">
          {field('Request ID', request.requestId)}
          {field('Pass type', t(request.type === 'visit' ? 'Visit pass' : 'Leave pass'))}
          {field('Student', request.student?.name)}
          {field('Admission No', request.student?.admissionNo)}
          {field('Parent or guardian', request.parent?.name)}
          {field('Contact phone', request.parent?.phone)}
        </dl>

        {visit && <section className="gate-scan-details">
          <h3>{t('Approved visit details')}</h3>
          <dl className="gate-scan-facts">
            {field('Visit type', visit.visitType && t(visit.visitType.replace(/_/g, ' ')))}
            {field('Purpose', visit.purpose)}
            {field('Approved date', date(visit.approvedDate))}
            {field('Approved time', [visit.approvedStartTime, visit.approvedEndTime].filter(Boolean).join(' – '))}
            {field('Venue', visit.approvedVenue)}
            {field('Person to meet', [visit.personToMeet?.name, visit.personToMeet?.role && t(visit.personToMeet.role)].filter(Boolean).join(' · '))}
            {field('Approved meeting locations', visit.meetingTargets?.map(target => t(meetingLabels[target] || target)).join(', '))}
            {field('Vehicle details', visit.vehicleDetails)}
            {field('Approved visitors', visit.numberOfVisitors && String(visit.numberOfVisitors))}
          </dl>
          {visit.visitors?.length > 0 && <ul className="gate-scan-visitors">
            {visit.visitors.map((visitor, i) => <li key={i}>
              <strong>{visitor.name}</strong>{visitor.relationship && <span>{t(visitor.relationship)}</span>}
            </li>)}
          </ul>}
          {visit.numberOfVisitors > (visit.visitors?.length || 0) && <p>{t('Some visitor names were not provided. Check the approved group size and confirm any unlisted visitors with the office.')}</p>}
        </section>}

        {leave && <section className="gate-scan-details">
          <h3>{t('Leave Details')}</h3>
          <dl className="gate-scan-facts">
            {field('Leave type', leave.leaveType && t(leave.leaveType.replace(/_/g, ' ')))}
            {field('Start date', date(leave.startDate))}
            {field('End date', date(leave.endDate))}
            {field('Reason', leave.reason)}
          </dl>
        </section>}

        <section className="gate-scan-details">
          <h3>{t('Approvals and gate times')}</h3>
          <dl className="gate-scan-facts">
            {field('Request status', request.status && t(request.status))}
            {field('Approved by', approval(request.approvals?.request))}
            {field('Approval note', request.approvals?.request?.note)}
            {field('Student exit approval', request.approvals?.studentExit
              ? approval(request.approvals.studentExit) || t('Approved')
              : (leave || visit?.wantsShortOuting) && t('Separate exit approval required'))}
            {field('Student exit note', request.approvals?.studentExit?.note)}
            {field('Late return authorized by', approval(request.approvals?.lateReturn))}
            {field('Expected student return', date(flow?.expectedDropAt, true))}
            {field('Adult entry recorded', date(flow?.entryTime, true))}
            {field('Adult exit recorded', date(flow?.exitTime, true))}
            {field('Student exit recorded', date(flow?.childOutTime, true))}
            {field('Student return recorded', date(flow?.childReturnTime, true))}
          </dl>
        </section>
      </>}

      {mayCheckOut && <button type="button" disabled={loading} className="btn btn-outline-primary"
        onClick={() => onVisitorExit(request.qrData)}>{t('Record visitor exit')}</button>}
    </section>
  );
}
