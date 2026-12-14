import api from './api';

export async function getDashboardStats(windowRange = '24h') {
  const { data } = await api.get('/dashboard/stats', {
    params: { window: windowRange },
  });
  return data.data;
}
