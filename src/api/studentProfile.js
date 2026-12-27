import api from './client';

const studentProfileAPI = {
  savePhoto: (studentId, photo) => api.put(`/student-profile/${studentId}/photo`, { photo }),
  markWell: (studentId, lastSickMarkedAt) => api.post(`/student-profile/${studentId}/mark-well`, { lastSickMarkedAt }),
  getProfile: (studentId) => api.get(`/student-profile/${studentId}`),
  addNote: (studentId, payload) => api.post(`/student-profile/${studentId}/notes`, payload),
  updateNote: (studentId, noteId, payload) => api.put(`/student-profile/${studentId}/notes/${noteId}`, payload),
  deleteNote: (studentId, noteId) => api.delete(`/student-profile/${studentId}/notes/${noteId}`),
  addWalletTransaction: (studentId, payload) =>
    api.post(`/student-profile/${studentId}/wallet/transactions`, payload),
  updateWalletTransaction: (studentId, txId, payload) =>
    api.put(`/student-profile/${studentId}/wallet/transactions/${txId}`, payload),
  getAttendanceReport: (studentId, params) =>
    api.get(`/student-profile/${studentId}/attendance-report`, { params })
};

export default studentProfileAPI;

export async function downloadProfilePdf(studentId) {
  const response = await api.get(studentId ? `/student-profile/${studentId}/pdf` : '/student-profile/export/pdf', { responseType: 'blob' });
  const url = URL.createObjectURL(response.data);
  const link = document.createElement('a');
  link.href = url;
  link.download = studentId ? 'student-profile.pdf' : 'all-student-profiles.pdf';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

