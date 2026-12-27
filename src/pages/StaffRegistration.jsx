import { useAuth } from '../store/auth';
import { ArrowLeft, KeyRound, UserRoundPlus } from 'lucide-react';
import './people.css';
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ROLES } from '../utils/roles';
import { createStaffAccount } from '../api/account-management';

const StaffRegistration = () => {
  const { user } = useAuth();
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    password: '',
    confirmPassword: '',
    role: ''
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    if (formData.password.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }

    setLoading(true);

    try {
      const data = await createStaffAccount({
        fullName: formData.fullName,
        email: formData.email,
        password: formData.password,
        role: formData.role
      });

      if (data.success) {
        setSuccess(`${formData.role} account created successfully.`);
        setFormData({
          fullName: '',
          email: '',
          password: '',
          confirmPassword: '',
          role: ''
        });
      } else {
        setError(data.message || 'Registration failed');
      }
    } catch (error) {
      setError(error?.response?.data?.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const roles = [
    ...(user?.isSuperAdmin ? [{ value: ROLES.ADMIN, label: 'Admin' }] : []),
    { value: ROLES.COORDINATOR, label: 'Coordinator' },
    { value: ROLES.OFFICE_STAFF, label: 'Office Staff (Read only)' },
    { value: ROLES.PRINCIPAL, label: 'Principal' },
    { value: ROLES.HOD, label: 'HOD' },
    { value: ROLES.TEACHER, label: 'Teacher' },
    { value: ROLES.SECURITY, label: 'Security / Gate Entry' },
  ];

  return (
    <div className="people-page people-staff">
      <div className="people-page-heading">
        <div>
          <h1>Create staff account</h1>
          <p>Choose a role to set the new staff member’s access.</p>
        </div>
      </div>
      {error && <div role="alert" className="alert alert-danger">{error}</div>}
      {success && <div role="status" className="alert alert-success">{success}</div>}
      <form className="card people-account-form" onSubmit={handleSubmit}>
        <fieldset>
          <legend><UserRoundPlus size={18} aria-hidden="true" /> Staff details</legend>
          <div className="people-account-fields">
            <div>
              <label htmlFor="staff-name" className="form-label">Full name</label>
              <input type="text" id="staff-name" name="fullName" value={formData.fullName}
                onChange={handleChange} className="form-control" required />
            </div>
            <div>
              <label htmlFor="staff-email" className="form-label">Email address</label>
              <input type="email" id="staff-email" name="email" value={formData.email}
                onChange={handleChange} className="form-control" required />
            </div>
            <div>
              <label htmlFor="staff-role" className="form-label">Role</label>
              <select id="staff-role" name="role" value={formData.role}
                onChange={handleChange} className="form-select" required>
                <option value="">Select a role</option>
                {roles.map(role => <option key={role.value} value={role.value}>{role.label}</option>)}
              </select>
            </div>
          </div>
        </fieldset>
        <fieldset>
          <legend><KeyRound size={18} aria-hidden="true" /> Sign-in details</legend>
          <div className="people-account-fields">
            <div>
              <label htmlFor="staff-password" className="form-label">Password</label>
              <input type="password" id="staff-password" name="password" value={formData.password}
                autoComplete="new-password" aria-describedby="staff-password-help" minLength={6}
                onChange={handleChange} className="form-control" required />
              <small id="staff-password-help" className="form-text">Use at least 6 characters.</small>
            </div>
            <div>
              <label htmlFor="staff-confirm" className="form-label">Confirm password</label>
              <input type="password" id="staff-confirm" name="confirmPassword" value={formData.confirmPassword}
                autoComplete="new-password" minLength={6} onChange={handleChange} className="form-control" required />
            </div>
          </div>
        </fieldset>
        <div className="people-account-buttons">
          <Link to="/" className="btn btn-outline-secondary"><ArrowLeft size={16} aria-hidden="true" /> Dashboard</Link>
          <button type="submit" disabled={loading || !formData.role} className="btn btn-primary">
            {loading ? 'Creating…' : 'Create account'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default StaffRegistration;
