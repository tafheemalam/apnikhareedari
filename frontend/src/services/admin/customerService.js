import api from '../api';

export async function getCustomers(params = {}) {
  const { data } = await api.get('/admin/customers', { params });
  return data.data;
}
