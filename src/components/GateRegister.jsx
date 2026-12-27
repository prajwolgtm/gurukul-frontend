import { useEffect, useState } from 'react';
import { Alert, Button, Form } from 'react-bootstrap';
import api from '../api/client';

const dateFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit'
});
const timeFormat = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short'
});
const eventNames = {
  parent_entry: 'Parent entry', parent_exit: 'Parent exit', together_exit: 'Parent and student exit',
  student_return: 'Student return', return_blocked: 'Return blocked', return_authorized: 'Replacement QR authorized'
};

export default function GateRegister({ revision }) {
  const [day, setDay] = useState(() => dateFormat.format(new Date()));
  const [all, setAll] = useState(false);
  const [page, setPage] = useState(1);
  const [register, setRegister] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!all && !day) return;
    const controller = new AbortController();
    setLoading(true);
    setError('');
    api.get('/requests/gate/history/register', { params: { date: all ? 'all' : day, page }, signal: controller.signal })
      .then(({ data }) => { if (!controller.signal.aborted) setRegister(data); })
      .catch(err => { if (!controller.signal.aborted) setError(err.response?.data?.message || 'Unable to load the gate register.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [day, all, page, revision]);

  return <section className="gate-history" aria-labelledby="gate-register-heading">
    <div className="history-toolbar">
      <h2 id="gate-register-heading">Gate register</h2>
      <div className="d-flex align-items-center gap-2 flex-wrap">
        <Form.Control aria-label="Register date" type="date" className="w-auto" value={day} disabled={all}
          onChange={event => { setDay(event.target.value); setPage(1); }} />
        <Form.Check id="gate-register-all-dates" label="All dates" checked={all} onChange={event => { setAll(event.target.checked); setPage(1); }} />
      </div>
    </div>
    {!all && !day ? <p role="status">Choose a date to see gate movements.</p> : error ? <Alert variant="danger">{error}</Alert> :
      loading ? <p role="status">Loading gate movements…</p> :
        register?.data.length ? <>
          <ul className="gate-movements">
            {register.data.map(row => <li key={row.id}>
              <div>
                <strong>{eventNames[row.kind]}</strong>
                <span>{row.student?.fullName || row.parent || 'Visitor'}{row.student?.admissionNo && ' · ' + row.student.admissionNo}</span>
                <span>{row.requestId}{row.actor && ' · Recorded by ' + row.actor}</span>
              </div>
              <div>
                <time dateTime={row.at}>{timeFormat.format(new Date(row.at))} IST</time>
                {row.redAlert
                  ? <span className="gate-flag gate-flag-red">Red alert{row.lateMinutes > 0 && ' · ' + row.lateMinutes + ' min late'}</span>
                  : row.lateMinutes > 0 && <span className="gate-flag gate-flag-late">{row.lateMinutes} min late</span>}
              </div>
            </li>)}
          </ul>
          {register.total > 25 && <div className="family-pager">
            <Button size="sm" variant="outline-secondary" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</Button>
            <span>Page {page} of {Math.ceil(register.total / 25)}</span>
            <Button size="sm" variant="outline-secondary" disabled={page * 25 >= register.total} onClick={() => setPage(page + 1)}>Next</Button>
          </div>}
        </> : <p role="status">No gate movements for this date.</p>}
  </section>;
}
