import api from '../api';

export async function confirmProductPrice(productId) {
  const { data } = await api.patch(`/admin/products/${productId}/confirm-price`);
  return data.data;
}

export async function getDashboard() {
  const { data } = await api.get('/admin/dashboard');
  return data.data;
}
