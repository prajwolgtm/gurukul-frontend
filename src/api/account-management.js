import api from './client';

// Account Management API
export const resetPassword = async (email, newPassword) => {
  const { data } = await api.post('/account-management/reset-password', {
    email,
    newPassword
  });
  return data;
};

export const fixDoubleHashedPassword = async (email, newPassword) => {
  const { data } = await api.post('/account-management/fix-double-hashed-passwords', {
    email,
    newPassword
  });
  return data;
};

export const verifyAccountByEmail = async (email) => {
  const { data } = await api.post('/account-management/verify-by-email', {
    email
  });
  return data;
};

export const getPendingAccounts = async () => {
  const { data } = await api.get('/account-management/pending-accounts');
  return data;
};

export const getAllAccounts = async (filters = {}) => {
  const { data } = await api.get('/account-management/all-accounts', { params: filters });
  return data;
};

export const syncTeacherVerification = async () => {
  const { data } = await api.post('/account-management/sync-teacher-verification');
  return data;
};

export const createStaffAccount = async (payload) => {
  const { data } = await api.post('/account-management/create-staff-account', payload);
  return data;
};

export const getAccountDirectory = async (params, signal) => {
  const { data } = await api.get('/account-management/directory', { params, signal });
  return data;
};

export const updateAccountRole = async (id, currentRole, role) => {
  const { data } = await api.patch(`/account-management/directory/${id}/role`, { currentRole, role });
  return data;
};
