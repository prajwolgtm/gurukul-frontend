import { useLanguage as usePageLanguage } from '../i18n/language';
import { Link } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { Alert, Badge, Button, Card, Form, Modal, Spinner, Table } from 'react-bootstrap';
import { GraduationCap, Search, ShieldCheck, UserCog, UsersRound } from 'lucide-react';
import { getAccountDirectory, updateAccountRole } from '../api/account-management';
import { AcademicEmpty, AcademicHeader } from './AcademicUI';
import './user-accounts.css';

const initialFilters = { role: '', search: '', page: 1 };
const format = new Intl.NumberFormat('en-IN');
const roleLabel = role => role === 'Security' ? 'Security (Guard)' : role;

function accountStatus(account) {
  if (account.isActive === false) return ['Inactive', 'secondary'];
  if (account.accountStatus === 'verified' && account.isVerified) return ['Verified', 'success'];
  if (account.accountStatus === 'suspended') return ['Suspended', 'danger'];
  if (account.accountStatus === 'rejected') return ['Rejected', 'danger'];
  return ['Pending verification', 'warning'];
}

export default function UserAccounts() {
  const { t: translateLabel } = usePageLanguage();
  const [filters, setFilters] = useState(initialFilters);
  const [result, setResult] = useState(null);
  const [pending, setPending] = useState(true);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [selected, setSelected] = useState(null);
  const [nextRole, setNextRole] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    setPending(true);
    setError('');
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const data = await getAccountDirectory(filters, controller.signal);
        if (!controller.signal.aborted) setResult(data);
      } catch (error) {
        if (!controller.signal.aborted) setError(error.response?.data?.message || 'Unable to load accounts.');
      } finally {
        if (!controller.signal.aborted) setPending(false);
      }
    }, 220);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [filters, refresh]);

  const changeFilters = update => setFilters(prev => ({ ...prev, ...update, page: 1 }));
  const filterRole = role => changeFilters({ role });
  const counts = result?.counts || {};
  const total = Object.values(counts).reduce((sum, count) => sum + count, 0);
  const summary = [
    ['All accounts', '', total, UsersRound],
    ['Teachers', 'Teacher', counts.Teacher || 0, GraduationCap],
    ['Guards', 'Security', counts.Security || 0, ShieldCheck]
  ];

  async function saveRole(event) {
    event.preventDefault();
    if (!selected || !nextRole || saving) return;
    setSaveError('');
    setSaving(true);
    try {
      await updateAccountRole(selected._id, selected.role, nextRole);
      setNotice(selected.fullName + ' now has the ' + roleLabel(nextRole) + ' role.');
      setSelected(null);
      setRefresh(prev => prev + 1);
    } catch (error) {
      setSaveError(error.response?.data?.message || 'Unable to change the role.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="academic-page user-accounts">
      <AcademicHeader title={translateLabel("User accounts")} description={translateLabel("See who has access to Gurukul and manage staff roles.")}>
        <Button as={Link} to="/register-staff" variant="outline-primary">{translateLabel("Create staff account")}</Button>
      </AcademicHeader>

      <section className="account-summary" aria-label={translateLabel("Account totals")}>
        {summary.map(([label, role, count, Icon]) => (
          <button type="button" key={label} onClick={() => filterRole(role)} aria-pressed={filters.role === role}>
            <Icon size={20} aria-hidden="true" />
            <span>{translateLabel(label)}</span>
            <strong>{result ? format.format(count) : '—'}</strong>
          </button>
        ))}
      </section>

      {result && (
        <details className="account-breakdown">
          <summary>{translateLabel("Account counts by role")}</summary>
          <div>
            {result.roles.map(role => (
              <button key={role} type="button" aria-pressed={filters.role === role} onClick={() => filterRole(role)}>
                {roleLabel(role)} <strong>{format.format(counts[role] || 0)}</strong>
              </button>
            ))}
          </div>
        </details>
      )}

      {notice && <Alert variant="success" dismissible onClose={() => setNotice('')}>{translateLabel(notice)}</Alert>}
      {error && <Alert variant="danger">{translateLabel(error)} <Button size="sm" variant="outline-danger" onClick={() => setRefresh(prev => prev + 1)}>{translateLabel("Retry")}</Button></Alert>}
      <Card>
        <Card.Header className="account-controls">
          <div className="academic-search">
            <Search size={17} aria-hidden="true" />
            <Form.Control type="search" aria-label={translateLabel("Search accounts")} placeholder={translateLabel("Name, email or User ID")}
              value={filters.search} onChange={event => changeFilters({ search: event.target.value })} />
          </div>
          <Form.Select aria-label={translateLabel("Filter by role")} value={filters.role} onChange={event => filterRole(event.target.value)}>
            <option value="">{translateLabel("All roles")}</option>
            {(result?.roles || ['Teacher', 'Security']).map(role => (
              <option key={role} value={role}>{roleLabel(role)}{result ? ' (' + format.format(counts[role] || 0) + ')' : ''}</option>
            ))}
          </Form.Select>
        </Card.Header>
        {pending ? (
          <div className="p-4 text-center" role="status"><Spinner size="sm" />{" " + translateLabel("Loading accounts…")}</div>
        ) : !!result?.accounts.length && !error ? (
          <div className="table-responsive account-table">
            <Table hover className="mb-0 mobile-record-table">
              <thead><tr><th scope="col">{translateLabel("Account")}</th><th scope="col">{translateLabel("Role")}</th><th scope="col">{translateLabel("Status")}</th><th scope="col">{translateLabel("Actions")}</th></tr></thead>
              <tbody>
                {result.accounts.map(account => {
                  const [status, variant] = accountStatus(account);
                  return (
                    <tr key={account._id}>
                      <td data-primary>
                        <strong>{account.fullName}</strong>
                        <span className="account-detail">{account.email || translateLabel("No email recorded")}</span>
                        <span className="account-detail account-id">ID {account._id}</span>
                      </td>
                      <td data-label="Role"><Badge bg={account.role?.includes('Admin') ? 'primary' : 'secondary'}>{roleLabel(account.role) || translateLabel("Unassigned")}</Badge></td>
                      <td data-label="Status"><Badge bg={variant}>{status}</Badge></td>
                      <td data-label="Actions">
                        {account.allowedRoles.length > 0 ? (
                          <Button size="sm" variant="outline-secondary" aria-label={'Change role for ' + account.fullName}
                            onClick={() => { setSelected(account); setNextRole(''); setSaveError(''); }}>
                            <UserCog size={15} />{" " + translateLabel("Change role")}
                          </Button>
                        ) : <span className="account-detail">{translateLabel("Role protected")}</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          </div>
        ) : !error && <AcademicEmpty title={translateLabel("No matching accounts")} icon={UsersRound} />}
        {result && !pending && !error && (
          <Card.Footer className="account-pagination">
            <span>{format.format(result.totalMatches)}{" " + translateLabel("accounts · Page") + " "}{result.page}{" " + translateLabel("of") + " "}{result.totalPages}</span>
            <div>
              <Button variant="outline-secondary" size="sm" disabled={result.page < 2}
                onClick={() => setFilters(prev => ({ ...prev, page: result.page - 1 }))}>{translateLabel("Previous")}</Button>
              <Button variant="outline-secondary" size="sm" disabled={result.page >= result.totalPages}
                onClick={() => setFilters(prev => ({ ...prev, page: result.page + 1 }))}>{translateLabel("Next")}</Button>
            </div>
          </Card.Footer>
        )}
      </Card>

      <Modal show={!!selected} centered onHide={() => !saving && setSelected(null)}>
        <Form onSubmit={saveRole}>
          <Modal.Header closeLabel={translateLabel("Close")} closeButton={!saving}><Modal.Title>{translateLabel("Change role")}</Modal.Title></Modal.Header>
          <Modal.Body>
            <p className="mb-3"><strong>{selected?.fullName}</strong><br />{selected?.email}</p>
            <p>{translateLabel("Current role") + " "}{roleLabel(selected?.role)}</p>
            <Form.Group controlId="account-next-role">
              <Form.Label>{translateLabel("New role")}</Form.Label>
              <Form.Select required value={nextRole} disabled={saving} onChange={event => setNextRole(event.target.value)}>
                <option value="">{translateLabel("Choose a role")}</option>
                {selected?.allowedRoles.map(role => <option key={role} value={role}>{roleLabel(role)}</option>)}
              </Form.Select>
              <Form.Text>{translateLabel("The user will need to sign in again after this change.")}</Form.Text>
            </Form.Group>
            {saveError && <Alert className="mt-3 mb-0" variant="danger">{saveError}</Alert>}
          </Modal.Body>
          <Modal.Footer>
            <Button variant="outline-secondary" disabled={saving} onClick={() => setSelected(null)}>{translateLabel("Cancel")}</Button>
            <Button type="submit" disabled={!nextRole || saving}>{saving ? translateLabel("Saving…") : translateLabel("Save role")}</Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </div>
  );
}
