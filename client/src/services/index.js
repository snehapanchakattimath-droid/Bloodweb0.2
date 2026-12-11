import { api } from './api';

export const authService = {
  async register(payload) {
    const isFormData = payload instanceof FormData;
    const { data } = await api.post('/auth/register', payload, {
      headers: isFormData ? { 'Content-Type': 'multipart/form-data' } : undefined,
    });
    return data.data;
  },
  async login(payload) {
    const { data } = await api.post('/auth/login', payload);
    return data.data;
  },
  async logout() {
    const { data } = await api.post('/auth/logout');
    return data;
  },
  async getMe() {
    const { data } = await api.get('/auth/me');
    return data.data;
  },
  async updateMe(payload) {
    const { data } = await api.put('/auth/me', payload);
    return data.data;
  },
  async forgotPassword(email) {
    const { data } = await api.post('/auth/forgot-password', { email });
    return data.data;
  },
  async resetPassword(payload) {
    const { data } = await api.post('/auth/reset-password', payload);
    return data;
  },
};

export const publicService = {
  async getStats() {
    const { data } = await api.get('/public/stats');
    return data.data;
  },
  async submitContact(payload) {
    const { data } = await api.post('/public/contact', payload);
    return data;
  },
};

export const bloodBankService = {
  async list(params = {}) {
    const { data } = await api.get('/blood-banks', { params });
    return data.data;
  },
  async getById(id) {
    const { data } = await api.get(`/blood-banks/${id}`);
    return data.data;
  },
  async create(payload) {
    const { data } = await api.post('/blood-banks', payload);
    return data.data;
  },
  async update(id, payload) {
    const { data } = await api.put(`/blood-banks/${id}`, payload);
    return data.data;
  },
};

export const inventoryService = {
  async search(params = {}) {
    const { data } = await api.get('/inventory/search', { params });
    return data.data;
  },
  async list(params = {}) {
    const { data } = await api.get('/inventory', { params });
    return data.data;
  },
  async create(payload) {
    const { data } = await api.post('/inventory', payload);
    return data.data;
  },
  async update(id, payload) {
    const { data } = await api.put(`/inventory/${id}`, payload);
    return data.data;
  },
  async remove(id) {
    const { data } = await api.delete(`/inventory/${id}`);
    return data;
  },
  async transactions(params = {}) {
    const { data } = await api.get('/inventory/transactions', { params });
    return data.data;
  },
};

export const requestService = {
  async create(payload) {
    const isFormData = payload instanceof FormData;
    const { data } = await api.post('/requests', payload, {
      headers: isFormData ? { 'Content-Type': 'multipart/form-data' } : undefined,
    });
    return data.data;
  },
  async list(params = {}) {
    const { data } = await api.get('/requests', { params });
    return data.data;
  },
  async getById(id) {
    const { data } = await api.get(`/requests/${id}`);
    return data.data;
  },
  async updateStatus(id, payload) {
    const { data } = await api.patch(`/requests/${id}/status`, payload);
    return data.data;
  },
  async cancel(id, note) {
    const { data } = await api.patch(`/requests/${id}/cancel`, { note });
    return data.data;
  },
  async sendSms(id, payload) {
    const { data } = await api.post(`/requests/${id}/send-sms`, payload);
    return data;
  },
  async getSmsLogs(id) {
    const { data } = await api.get(`/requests/${id}/sms-logs`);
    return data.data;
  },
};

export const donorService = {
  async list(params = {}) {
    const { data } = await api.get('/donors', { params });
    return data.data;
  },
  async getMyProfile() {
    const { data } = await api.get('/donors/me');
    return data.data;
  },
  async updateProfile(payload) {
    const { data } = await api.put('/donors/profile', payload);
    return data.data;
  },
  async updateAvailability(availabilityStatus) {
    const { data } = await api.patch('/donors/availability', { availabilityStatus });
    return data.data;
  },
  async getHistory(params = {}) {
    const { data } = await api.get('/donors/history', { params });
    return data.data;
  },
  async getIncomingRequests() {
    const { data } = await api.get('/donors/requests');
    return data.data;
  },
  async respondToRequest(requestId, payload) {
    const { data } = await api.post(`/donors/requests/${requestId}/respond`, payload);
    return data.data;
  },
};

export const patientService = {
  async getOverview() {
    const { data } = await api.get('/patients/overview');
    return data.data;
  },
  async getProfile() {
    const { data } = await api.get('/patients/profile');
    return data.data;
  },
  async updateProfile(payload) {
    const { data } = await api.put('/patients/profile', payload);
    return data.data;
  },
};

export const hospitalService = {
  async registerProfile(payload) {
    const isFormData = payload instanceof FormData;
    const { data } = await api.post('/hospitals/register', payload, {
      headers: isFormData ? { 'Content-Type': 'multipart/form-data' } : undefined,
    });
    return data.data;
  },
  async getOverview() {
    const { data } = await api.get('/hospitals/overview');
    return data.data;
  },
  async getProfile() {
    const { data } = await api.get('/hospitals/profile');
    return data.data;
  },
  async updateProfile(payload) {
    const isFormData = payload instanceof FormData;
    const { data } = await api.put('/hospitals/profile', payload, {
      headers: isFormData ? { 'Content-Type': 'multipart/form-data' } : undefined,
    });
    return data.data;
  },
  async addStaff(payload) {
    const { data } = await api.post('/hospitals/staff', payload);
    return data.data;
  },
  async toggleStaff(staffId) {
    const { data } = await api.patch(`/hospitals/staff/${staffId}`);
    return data.data;
  },
  async removeStaff(staffId) {
    const { data } = await api.delete(`/hospitals/staff/${staffId}`);
    return data.data;
  },
};

export const notificationService = {
  async list(params = {}) {
    const { data } = await api.get('/notifications', { params });
    return data.data;
  },
  async getUnreadCount() {
    const { data } = await api.get('/notifications/unread-count');
    return data.data;
  },
  async markRead(id) {
    const { data } = await api.patch(`/notifications/${id}/read`);
    return data.data;
  },
  async markAllRead() {
    const { data } = await api.patch('/notifications/read-all');
    return data;
  },
  async respond(id, action, extra = {}) {
    const { data } = await api.post(`/notifications/${id}/respond`, {
      action,
      ...extra,
    });
    return data.data;
  },
};

export const adminService = {
  async getDashboard() {
    const { data } = await api.get('/admin/dashboard');
    return data.data;
  },
  async getUsers(params = {}) {
    const { data } = await api.get('/admin/users', { params });
    return data.data;
  },
  async updateUserStatus(id, payload) {
    const { data } = await api.patch(`/admin/users/${id}/status`, payload);
    return data.data;
  },
  async getDonors(params = {}) {
    const { data } = await api.get('/admin/donors', { params });
    return data.data;
  },
  async updateDonorEligibility(id, payload) {
    const { data } = await api.patch(`/admin/donors/${id}/eligibility`, payload);
    return data.data;
  },
  async recordDonation(payload) {
    const { data } = await api.post('/admin/donations', payload);
    return data.data;
  },
  async getHospitals(params = {}) {
    const { data } = await api.get('/admin/hospitals', { params });
    return data.data;
  },
  async verifyHospital(id, payload) {
    const { data } = await api.patch(`/admin/hospitals/${id}/verify`, payload);
    return data.data;
  },
  async getReports(params = {}) {
    const { data } = await api.get('/admin/reports', { params });
    return data.data;
  },
  async getContactMessages() {
    const { data } = await api.get('/admin/contact-messages');
    return data.data;
  },
};

export const trackingService = {
  async getSession(requestId) {
    const { data } = await api.get(`/track/${requestId}`);
    return data.data;
  },
  async sendLocation(requestId, payload) {
    const { data } = await api.post(`/track/${requestId}/location`, payload);
    return data.data;
  },
  async updateStatus(requestId, status) {
    const { data } = await api.patch(`/track/${requestId}/status`, { status });
    return data.data;
  },
  async updateSharing(requestId, payload) {
    const { data } = await api.patch(`/track/${requestId}/sharing`, payload);
    return data.data;
  },
};
