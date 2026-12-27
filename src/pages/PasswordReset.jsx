import { useLanguage as usePageLanguage } from '../i18n/language';
import { BadgeCheck, KeyRound, RefreshCw, ShieldCheck } from 'lucide-react';
import './people.css';
import React, { useState } from 'react';
import { Container, Card, Form, Button, Alert, Spinner, Table, Badge } from 'react-bootstrap';
import { useAuth } from '../store/auth';
import { ROLES } from '../utils/roles';
import { resetPassword, fixDoubleHashedPassword, verifyAccountByEmail, getPendingAccounts, syncTeacherVerification } from '../api/account-management';

const PasswordReset = () => {
  const { t: translateLabel } = usePageLanguage();
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });
  
  // Password reset form
  const [resetForm, setResetForm] = useState({
    email: '',
    newPassword: '',
    confirmPassword: ''
  });

  // Pending accounts
  const [pendingAccounts, setPendingAccounts] = useState([]);
  const [loadingPending, setLoadingPending] = useState(false);

  const canManageAccounts = [ROLES.ADMIN, ROLES.COORDINATOR, ROLES.PRINCIPAL].includes(user?.role);

  const handleResetFormChange = (e) => {
    const { name, value } = e.target;
    setResetForm(prev => ({ ...prev, [name]: value }));
    setMessage({ type: '', text: '' });
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setMessage({ type: '', text: '' });

    if (!resetForm.email || !resetForm.newPassword) {
      setMessage({ type: 'danger', text: 'Please fill in all required fields' });
      return;
    }

    if (resetForm.newPassword.length < 6) {
      setMessage({ type: 'danger', text: 'Password must be at least 6 characters long' });
      return;
    }

    if (resetForm.newPassword !== resetForm.confirmPassword) {
      setMessage({ type: 'danger', text: 'Passwords do not match' });
      return;
    }

    setLoading(true);
    try {
      const response = await resetPassword(resetForm.email, resetForm.newPassword);
      if (response.success) {
        setMessage({ type: 'success', text: response.message || 'Password reset successfully!' });
        setResetForm({ email: '', newPassword: '', confirmPassword: '' });
      } else {
        setMessage({ type: 'danger', text: response.message || 'Failed to reset password' });
      }
    } catch (error) {
      setMessage({
        type: 'danger',
        text: error.response?.data?.message || 'Error resetting password. Please try again.'
      });
    } finally {
      setLoading(false);
    }
  };

  const handleFixDoubleHashed = async () => {
    if (!resetForm.email) {
      setMessage({ type: 'danger', text: 'Please enter an email address' });
      return;
    }

    setLoading(true);
    try {
      const response = await fixDoubleHashedPassword(
        resetForm.email,
        resetForm.newPassword || undefined
      );
      if (response.success) {
        setMessage({
          type: 'success',
          text: response.message || 'Password fixed successfully!',
          ...(response.temporaryPassword && {
            text: `${response.message} Temporary password: ${response.temporaryPassword}`
          })
        });
        if (response.temporaryPassword) {
          setResetForm(prev => ({ ...prev, newPassword: response.temporaryPassword }));
        }
      } else {
        setMessage({ type: 'danger', text: response.message || 'Failed to fix password' });
      }
    } catch (error) {
      setMessage({
        type: 'danger',
        text: error.response?.data?.message || 'Error fixing password. Please try again.'
      });
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyAccount = async (email) => {
    setLoading(true);
    try {
      const response = await verifyAccountByEmail(email);
      if (response.success) {
        setMessage({ type: 'success', text: response.message || 'Account verified successfully!' });
        loadPendingAccounts();
      } else {
        setMessage({ type: 'danger', text: response.message || 'Failed to verify account' });
      }
    } catch (error) {
      setMessage({
        type: 'danger',
        text: error.response?.data?.message || 'Error verifying account. Please try again.'
      });
    } finally {
      setLoading(false);
    }
  };

  const loadPendingAccounts = async () => {
    setLoadingPending(true);
    try {
      const response = await getPendingAccounts();
      if (response.success) {
        setPendingAccounts(response.accounts || []);
      }
    } catch (error) {
      console.error('Error loading pending accounts:', error);
    } finally {
      setLoadingPending(false);
    }
  };

  const handleSyncVerification = async () => {
    setLoading(true);
    try {
      const response = await syncTeacherVerification();
      if (response.success) {
        setMessage({
          type: 'success',
          text: response.message || `Synced ${response.synced} teacher accounts successfully!`
        });
        loadPendingAccounts();
      } else {
        setMessage({ type: 'danger', text: response.message || 'Failed to sync verification' });
      }
    } catch (error) {
      setMessage({
        type: 'danger',
        text: error.response?.data?.message || 'Error syncing verification. Please try again.'
      });
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => {
    if (!canManageAccounts) return;
    loadPendingAccounts();
  }, [canManageAccounts]);

  return (
    <Container fluid className="people-page people-accounts">
      <div className="people-page-heading">
        <div>
          <h1>{translateLabel("Account management")}</h1>
          <p>{translateLabel("Reset passwords and verify staff accounts.")}</p>
        </div>
      </div>

      {!canManageAccounts ? (
        <Alert variant="danger">
          {translateLabel("You do not have permission to access this page. Only admins, coordinators and principals can reset passwords.")}
        </Alert>
      ) : (
        <>
          {message.text && (
            <Alert variant={message.type} dismissible onClose={() => setMessage({ type: '', text: '' })}>
              {message.text}
            </Alert>
          )}

          <div className="row g-3">
            {/* Password Reset Form */}
            <div className="col-lg-6">
              <Card>
                <Card.Header>
                  <h2><KeyRound size={18} aria-hidden="true" />{" " + translateLabel("Reset password")}</h2>
                </Card.Header>
                <Card.Body>
                  <Form onSubmit={handleResetPassword}>
                    <Form.Group controlId="account-user-email" className="mb-3">
                      <Form.Label>{translateLabel("User Email")}</Form.Label>
                      <Form.Control
                        type="email"
                        name="email"
                        value={resetForm.email}
                        onChange={handleResetFormChange}
                        placeholder={translateLabel("Enter user's email address")}
                        required
                      />
                    </Form.Group>

                    <Form.Group controlId="account-new-password" className="mb-3">
                      <Form.Label>{translateLabel("New Password")}</Form.Label>
                      <Form.Control
                        type="password"
                        autoComplete="new-password"
                        name="newPassword"
                        value={resetForm.newPassword}
                        onChange={handleResetFormChange}
                        placeholder={translateLabel("At least 6 characters")}
                        required
                        minLength={6}
                      />
                    </Form.Group>

                    <Form.Group controlId="account-confirm-password" className="mb-3">
                      <Form.Label>{translateLabel("Confirm Password")}</Form.Label>
                      <Form.Control
                        type="password"
                        autoComplete="new-password"
                        name="confirmPassword"
                        value={resetForm.confirmPassword}
                        onChange={handleResetFormChange}
                        placeholder={translateLabel("Confirm new password")}
                        required
                        minLength={6}
                      />
                    </Form.Group>

                    <div className="d-flex flex-wrap gap-2">
                      <Button
                        type="submit"
                        variant="primary"
                        disabled={loading}
                      >
                        {loading ? <><Spinner size="sm" className="me-2" />{" " + translateLabel("Resetting...")}</> : translateLabel("Reset Password")}
                      </Button>
                      <Button
                        type="button"
                        variant="outline-secondary"
                        onClick={handleFixDoubleHashed}
                        disabled={loading || !resetForm.email}
                      >
                        {translateLabel("Repair password hash")}
                      </Button>
                    </div>
                  </Form>
                </Card.Body>
              </Card>
            </div>

            {/* Quick Actions */}
            <div className="col-lg-6">
              <Card>
                <Card.Header>
                  <h2><ShieldCheck size={19} aria-hidden="true" />{" " + translateLabel("Account verification")}</h2>
                </Card.Header>
                <Card.Body>
                  <div className="d-grid gap-2">
                    <Button
                      variant="outline-secondary"
                      onClick={loadPendingAccounts}
                      disabled={loadingPending}
                    >
                      {loadingPending ? <><Spinner size="sm" className="me-2" />{" " + translateLabel("Loading...")}</> : translateLabel("Refresh Pending Accounts")}
                    </Button>
                    <Button
                      variant="outline-primary"
                      onClick={handleSyncVerification}
                      disabled={loading}
                    >
                      {loading ? <><Spinner size="sm" className="me-2" />{" " + translateLabel("Syncing...")}</> : translateLabel("Sync Teacher Verification")}
                    </Button>
                    {resetForm.email && (
                      <Button
                        variant="outline-primary"
                        onClick={() => handleVerifyAccount(resetForm.email)}
                        disabled={loading}
                      >
                        {translateLabel("Verify Account by Email")}
                      </Button>
                    )}
                  </div>
                  <div className="mt-3">
                    <small className="text-muted">
                      {translateLabel("Sync verification to update the login accounts of teachers who are already verified.")}
                    </small>
                  </div>
                </Card.Body>
              </Card>
            </div>
          </div>

          {/* Pending Accounts */}
          <Card className="mt-4">
            <Card.Header className="d-flex justify-content-between align-items-center">
              <h2><BadgeCheck size={19} aria-hidden="true" />{" " + translateLabel("Pending accounts (")}{pendingAccounts.length})</h2>
              <Button variant="outline-primary" size="sm" onClick={loadPendingAccounts} disabled={loadingPending}>
                {loadingPending ? <Spinner size="sm" /> : <RefreshCw size={15} aria-hidden="true" />}{" " + translateLabel("Refresh")}
              </Button>
            </Card.Header>
            <Card.Body>
              {loadingPending ? (
                <div className="text-center py-3">
                  <Spinner />
                </div>
              ) : pendingAccounts.length === 0 ? (
                <Alert variant="info">{translateLabel("No pending accounts found.")}</Alert>
              ) : (
                <Table hover responsive className="mobile-record-table">
                  <thead>
                    <tr>
                      <th>{translateLabel("Name")}</th>
                      <th>{translateLabel("Email")}</th>
                      <th>{translateLabel("Role")}</th>
                      <th>{translateLabel("Status")}</th>
                      <th>{translateLabel("Created")}</th>
                      <th>{translateLabel("Actions")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pendingAccounts.map(account => (
                      <tr key={account._id || account.id}>
                        <td data-primary="true">{account.fullName}</td>
                        <td data-label="Email">{account.email}</td>
                        <td data-label="Role">
                          <Badge bg="secondary">{translateLabel(account.role)}</Badge>
                        </td>
                        <td data-label="Status">
                          <Badge bg="warning">{account.accountStatus || translateLabel("pending")}</Badge>
                        </td>
                        <td data-label="Created">{new Date(account.createdAt).toLocaleDateString()}</td>
                        <td data-label="Actions">
                          <Button
                            variant="outline-success"
                            size="sm"
                            onClick={() => {
                              setResetForm(prev => ({ ...prev, email: account.email }));
                              handleVerifyAccount(account.email);
                            }}
                            disabled={loading}
                          >
                            {translateLabel("Verify")}
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              )}
            </Card.Body>
          </Card>
        </>
      )}
    </Container>
  );
};

export default PasswordReset;
