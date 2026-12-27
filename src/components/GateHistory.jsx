import { useLanguage as usePageLanguage } from '../i18n/language';
import { useEffect, useState } from 'react';
import { Alert, Button, Form, Spinner } from 'react-bootstrap';
import { ChevronDown, ChevronLeft, ChevronRight, History } from 'lucide-react';
import api from '../api/client';
import '../family.css';

const periods = { all: 'All time', day: 'Today', week: 'Last 7 days', year: 'This year', custom: 'Custom dates' };
const time = value => value ? new Date(value).toLocaleString('en-IN', {
  timeZone: 'Asia/Kolkata', year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'
}) : null;

function GateRecord({ record: r }) {
  const { t: translateLabel } = usePageLanguage();
  const fields = {
    'Purpose': r.purpose,
    'Parent': r.parent?.name,
    'Contact': r.parent?.phone,
    'Visitors': r.visitors?.map(v=>v.name).join(', '),
    'Meeting': r.meetingTargets?.join(', ').replaceAll('_',' '),
    'Vehicle': r.vehicleDetails,
    'Short outing': r.wantsShortOuting?'Requested':undefined,
    'Requested by': r.requestedBy?.fullName,
    'Requested at': time(r.requestedAt),
    'Approved/reviewed by': r.reviewedBy?.fullName,
    'Reviewed at': time(r.reviewedAt),
    'Visit date': r.type==='visit'?time(r.preferredDate):undefined,
    'Leave from': r.type==='leave'?time(r.preferredDate):undefined,
    'Leave to': r.type==='leave'?time(r.preferredEndDate):undefined,
    'Approved date': r.approvedDate?time(r.approvedDate):undefined,
    'Approved time': r.approvedStartTime? r.approvedStartTime+' - '+r.approvedEndTime+' IST':undefined,
    'Parent entered': time(r.entryTime),
    'Entry recorded by': r.gateActors?.entry?.fullName,
    'Parent exited': time(r.exitTime),
    'Child exit approved by': r.childExitApprovedBy?.fullName,
    'Child exit approved at': time(r.childExitApprovedAt),
    'Student left': time(r.childOutTime),
    'Exit recorded by': r.gateActors?.exit?.fullName,
    'Student returned': time(r.childReturnTime),
    'Return recorded by': r.gateActors?.childReturn?.fullName,
    'Expected return': time(r.expectedDropAt),
    'Late minutes': r.lateMinutes > 0 ? r.lateMinutes : undefined,
    'Return blocked': time(r.blockedReturnAt),
    'Replacement QR authorized': time(r.returnOverrideAt),
    'Review notes': r.reviewComments
  };
  const name = r.student?.fullName || r.parent?.name || 'Visitor';
  return (
    <details className="gate-record">
      <summary>
        <div>
          <strong>{name}</strong>
          {r.student?.admissionNo && <small> · {r.student.admissionNo}</small>}
          <span>{[r.requestId, r.type, time(r.entryTime || r.requestedAt)].filter(Boolean).join(' · ')}</span>
          {r.blockedReturnAt ? <span className="gate-flag gate-flag-red">
            {translateLabel("Red alert ·") + " "}{r.childReturnTime ? translateLabel("Late return authorized") : translateLabel("Return blocked")}
          </span> : r.lateMinutes > 0 ? <span className="gate-flag gate-flag-late">{r.lateMinutes}{" " + translateLabel("min late")}</span> : null}
        </div>
        <span className="family-status" data-status={r.status}>{translateLabel(r.status)}</span>
        <ChevronDown size={17} />
      </summary>
      <dl>
        {Object.entries(fields).filter(([, v]) => v !== undefined && v !== null && v !== '').map(([k, v]) =>
          <div key={k}><dt>{translateLabel(k)}</dt><dd>{v}</dd></div>
        )}
      </dl>
    </details>
  );
}

export default function GateHistory({ studentId }) {
  const { t: translateLabel } = usePageLanguage();
  const [period, setPeriod] = useState('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const incomplete = period === 'custom' && (!from || !to || from > to);

  useEffect(() => {
    if (incomplete) return;
    let live = true;
    setLoading(true);
    setError('');
    api.get('/requests/gate/history', { params: { studentId, period, from, to, page } })
      .then(({ data }) => { if (live) setResult(data); })
      .catch(e => { if (live) setError(e.response?.data?.message || 'Unable to load history'); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [studentId, period, from, to, page, incomplete]);

  return (
    <section className="gate-history">
      <div className="history-toolbar">
        <h2>{translateLabel("Gate history") + " "}{result && !incomplete && !error && !loading && <span>({result.total ?? result.data?.length})</span>}</h2>
        <Form.Select aria-label={translateLabel("History period")} className="w-auto" value={period} onChange={e => { setPeriod(e.target.value); setPage(1); }}>
          {Object.entries(periods).map(([key, label]) => <option key={key} value={key}>{translateLabel(label)}</option>)}
        </Form.Select>
      </div>
      {period === 'custom' && <div className="history-range">
        <label>{translateLabel("From date")}<Form.Control type="date" value={from} max={to || undefined} onChange={e => { setFrom(e.target.value); setPage(1); }} /></label>
        <label>{translateLabel("To date")}<Form.Control type="date" value={to} min={from || undefined} onChange={e => { setTo(e.target.value); setPage(1); }} /></label>
      </div>}
      {incomplete ? <p className="text-muted">{translateLabel("Choose a valid start and end date to see records.")}</p> :
        error ? <Alert variant="danger">{translateLabel(error)}</Alert> :
        loading ? <div className="family-empty" role="status"><Spinner size="sm" />{" " + translateLabel("Loading history…")}</div> :
        result && <>
          {result.data?.length ? result.data.map(record => <GateRecord key={record.id} record={record} />)
            : <div className="family-empty"><History size={24} />{translateLabel("No gate records for this period")}</div>}
          {(page > 1 || result.total > 25) && <div className="family-pager">
            <Button variant="outline-secondary" size="sm" disabled={page === 1} onClick={() => setPage(p => p - 1)}><ChevronLeft size={15} />{" " + translateLabel("Previous")}</Button>
            <span>{translateLabel("Page") + " "}{page}</span>
            <Button variant="outline-secondary" size="sm" disabled={page * 25 >= result.total} onClick={() => setPage(p => p + 1)}>{translateLabel("Next") + " "}<ChevronRight size={15} /></Button>
          </div>}
        </>}
    </section>
  );
}
