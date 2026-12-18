import api from '../api';

export async function getSellers() {
  const { data } = await api.get('/admin/sellers');
  return data.data;
}

export async function createSeller(payload) {
  const { data } = await api.post('/admin/sellers', payload);
  return data.data;
}

export async function updateSeller(id, payload) {
  const { data } = await api.put(`/admin/sellers/${id}`, payload);
  return data.data;
}

export async function deleteSeller(id) {
  const { data } = await api.delete(`/admin/sellers/${id}`);
  return data;
}
