import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json'
  }
});

// Intercept request to attach JWT token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('smartattend_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Intercept response to handle token expiration
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      // If unauthorized, clear token if session expired
      if (window.location.pathname !== '/login') {
        localStorage.removeItem('smartattend_token');
        localStorage.removeItem('smartattend_user');
        window.location.href = '/login?expired=true';
      }
    }
    return Promise.reject(error);
  }
);

export const authAPI = {
  login: (credentials) => api.post('/auth/login', credentials),
  register: (userData) => api.post('/auth/register', userData),
  getMe: () => api.get('/auth/me'),
  changePassword: (data) => api.put('/auth/change-password', data)
};

export const adminAPI = {
  getOverview: () => api.get('/admin/overview'),
  getStudents: (params) => api.get('/students', { params }),
  createStudent: (data) => api.post('/students', data),
  getStudentById: (id) => api.get(`/students/${id}`),
  updateStudent: (id, data) => api.put(`/students/${id}`, data),
  deleteStudent: (id) => api.delete(`/students/${id}`),
  importStudentsCSV: (formData) =>
    api.post('/students/import-csv', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    }),

  getTeachers: () => api.get('/teachers'),
  createTeacher: (data) => api.post('/teachers', data),
  updateTeacher: (id, data) => api.put(`/teachers/${id}`, data),
  deleteTeacher: (id) => api.delete(`/teachers/${id}`),

  getSubjects: () => api.get('/subjects'),
  createSubject: (data) => api.post('/subjects', data),
  updateSubject: (id, data) => api.put(`/subjects/${id}`, data),
  deleteSubject: (id) => api.delete(`/subjects/${id}`),

  getEnrolledStudents: (subjectId) => api.get(`/subjects/${subjectId}/students`),
  enrollStudent: (subjectId, data) => api.post(`/subjects/${subjectId}/enroll`, data),
  bulkEnrollCSV: (subjectId, formData) =>
    api.post(`/subjects/${subjectId}/enroll/csv`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    }),
  unenrollStudent: (subjectId, studentId) => api.delete(`/subjects/${subjectId}/enroll/${studentId}`)
};

export const sessionAPI = {
  createSession: (data) => api.post('/sessions', data),
  getSessions: (params) => api.get('/sessions', { params }),
  getSessionById: (id) => api.get(`/sessions/${id}`),
  bulkMarkAttendance: (sessionId, records) => api.put(`/sessions/${sessionId}/attendance`, { records }),
  unlockSession: (sessionId) => api.put(`/sessions/${sessionId}/unlock`),
  lockSession: (sessionId) => api.put(`/sessions/${sessionId}/lock`)
};

export const studentAPI = {
  getMyAttendance: () => api.get('/students/me/attendance')
};

export const alertAPI = {
  getShortageAlerts: (params) => api.get('/alerts/shortage', { params }),
  getMyShortageAlerts: () => api.get('/alerts/me'),
  sendEmailAlert: (data) => api.post('/alerts/send-email', data)
};

export const reportAPI = {
  getSubjectReport: (subjectId, params) => api.get(`/reports/subject/${subjectId}`, { params }),
  downloadSubjectReportCSV: async (subjectId, params, filename) => {
    const response = await api.get(`/reports/subject/${subjectId}/export.csv`, {
      params,
      responseType: 'blob'
    });
    const url = window.URL.createObjectURL(new Blob([response.data]));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename || `Attendance_Report.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
  },
  getStudentReport: (studentId) => api.get(`/reports/student/${studentId}`)
};

export const discrepancyAPI = {
  getDiscrepancies: (params) => api.get('/discrepancies', { params }),
  getDiscrepancyById: (id) => api.get(`/discrepancies/${id}`),
  createDiscrepancy: (data) => api.post('/discrepancies', data),
  sendReply: (id, content) => api.post(`/discrepancies/${id}/reply`, { content }),
  updateStatus: (id, data) => api.put(`/discrepancies/${id}/status`, data),
  getRecipients: () => api.get('/discrepancies/recipients'),
  getSummary: () => api.get('/discrepancies/summary')
};

export default api;
