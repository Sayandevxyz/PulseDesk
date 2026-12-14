import api from './api';

export async function listIncidents(params = {}) {
  const { data } = await api.get('/incidents', { params });
  return data.data;
}

export async function getIncident(id) {
  const { data } = await api.get(`/incidents/${id}`);
  return data.data.incident;
}

export async function addTimelineNote(id, message) {
  const { data } = await api.post(`/incidents/${id}/notes`, { message });
  return data.data.incident;
}

export async function updateIncidentStatus(id, payload) {
  const { data } = await api.patch(`/incidents/${id}/status`, payload);
  return data.data.incident;
}

export async function savePostmortem(id, payload) {
  const { data } = await api.put(`/incidents/${id}/postmortem`, payload);
  return data.data.incident;
}
