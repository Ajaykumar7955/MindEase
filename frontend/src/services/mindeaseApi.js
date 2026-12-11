import api from './api';

export const authApi = {
  register: (payload) => api.post('/auth/register', payload).then((r) => r.data),
  verifyOtp: (payload) => api.post('/auth/verify-otp', payload).then((r) => r.data),
  resendOtp: (payload) => api.post('/auth/resend-otp', payload).then((r) => r.data),
  login: (payload) => api.post('/auth/login', payload).then((r) => r.data),
  logout: () => api.post('/auth/logout').then((r) => r.data),
  refresh: () => api.post('/auth/refresh').then((r) => r.data),
  forgotPassword: (payload) => api.post('/auth/forgot-password', payload).then((r) => r.data),
  resetPassword: (payload) => api.post('/auth/reset-password', payload).then((r) => r.data),
  me: () => api.get('/auth/me').then((r) => r.data),
  updateProfile: (payload) => api.patch('/auth/profile', payload).then((r) => r.data),
};

export const wellnessApi = {
  getDashboard: () => api.get('/wellness/dashboard').then((r) => r.data),
  getCheckins: (params) => api.get('/wellness/checkins', { params }).then((r) => r.data),
  saveCheckin: (payload) => api.post('/wellness/checkins', payload).then((r) => r.data),
  updateCheckin: (id, payload) => api.patch(`/wellness/checkins/${id}`, payload).then((r) => r.data),
  deleteCheckin: (id) => api.delete(`/wellness/checkins/${id}`).then((r) => r.data),
  getAnalytics: () => api.get('/wellness/analytics').then((r) => r.data),
  getJournals: () => api.get('/wellness/journals').then((r) => r.data),
  createJournal: (payload) => api.post('/wellness/journals', payload).then((r) => r.data),
};

export const forecastApi = {
  getForecast: () => api.get('/forecast').then((r) => r.data),
  getPatterns: () => api.get('/forecast/patterns').then((r) => r.data),
};

export const academicApi = {
  getEvents: () => api.get('/academic').then((r) => r.data),
  getAnalysis: () => api.get('/academic/analysis').then((r) => r.data),
  createEvent: (payload) => api.post('/academic', payload).then((r) => r.data),
  updateEvent: (id, payload) => api.patch(`/academic/${id}`, payload).then((r) => r.data),
  deleteEvent: (id) => api.delete(`/academic/${id}`).then((r) => r.data),
};

export const digitalTwinApi = {
  getProfile: () => api.get('/digital-twin/profile').then((r) => r.data),
  simulate: (payload) => api.post('/digital-twin/simulate', payload).then((r) => r.data),
  saveScenario: (payload) => api.post('/digital-twin/scenarios', payload).then((r) => r.data),
  listScenarios: () => api.get('/digital-twin/scenarios').then((r) => r.data),
  compareScenarios: (scenarioIds) =>
    api.post('/digital-twin/scenarios/compare', { scenarioIds }).then((r) => r.data),
  deleteScenario: (id) => api.delete(`/digital-twin/scenarios/${id}`).then((r) => r.data),
};

export const challengesApi = {
  getOverview: () => api.get('/challenges').then((r) => r.data),
  start: (challengeId) => api.post('/challenges/start', { challengeId }).then((r) => r.data),
  updateProgress: (id, payload) => api.patch(`/challenges/${id}/progress`, payload).then((r) => r.data),
  submitFeedback: (id, payload) => api.post(`/challenges/${id}/feedback`, payload).then((r) => r.data),
};

export const privacyApi = {
  getOverview: () => api.get('/privacy/overview').then((r) => r.data),
  downloadExport: async (format) => {
    const response = await api.get(`/privacy/export/${format}`, {
      responseType: 'blob',
    });
    return response.data;
  },
  deleteRecord: (category, id) => api.delete(`/privacy/records/${category}/${id}`).then((r) => r.data),
  deleteAllWellnessData: () => api.delete('/privacy/wellness-data').then((r) => r.data),
  changePassword: (payload) => api.post('/privacy/change-password', payload).then((r) => r.data),
  deleteAccount: (payload) => api.post('/privacy/delete-account', payload).then((r) => r.data),
};

