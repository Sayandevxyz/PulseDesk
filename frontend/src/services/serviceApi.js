import api from './api';

export async function listServices(params = {}) {
  const { data } = await api.get('/services', { params });
  return data.data.services;
}

export async function createService(payload) {
  const { data } = await api.post('/services', payload);
  return data.data.service;
}

export async function getService(id) {
  const { data } = await api.get(`/services/${id}`);
  return data.data.service;
}

export async function updateService(id, payload) {
  const { data } = await api.put(`/services/${id}`, payload);
  return data.data.service;
}

export async function deleteService(id) {
  const { data } = await api.delete(`/services/${id}`);
  return data.data;
}

export async function checkServiceNow(id) {
  const { data } = await api.post(`/services/${id}/check`);
  return data.data;
}

export async function getServiceChecks(id, params = {}) {
  const { data } = await api.get(`/services/${id}/checks`, { params });
  return data.data;
}

export async function getDemoFlakyStatus() {
  const { data } = await api.get('/demo/flaky/status');
  return data.data;
}

export async function setDemoFlakyMode(mode) {
  const { data } = await api.post('/demo/flaky/mode', { mode });
  return data.data;
}
