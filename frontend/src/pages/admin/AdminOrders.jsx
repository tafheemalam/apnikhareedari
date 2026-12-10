import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import * as orderService from '../../services/admin/orderService';
import { useToast } from '../../context/ToastContext';
import { formatCurrency, formatDate, extractErrorMessage } from '../../utils/format';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import EmptyState from '../../components/ui/EmptyState';
import Pagination from '../../components/ui/Pagination';

const STATUSES = ['pending', 'confirmed', 'processing', 'packed', 'shipped', 'delivered', 'cancelled', 'returned'];

export default function AdminOrders() {
  const toast = useToast();
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const [bulkDeleting, setBulkDeleting] = useState(false);

  function load() {
    setLoading(true);
    setSelectedIds([]);
    orderService
      .getOrders({ page, search: search || undefined, status: status || undefined, per_page: 15 })
      .then(setResult)
      .finally(() => setLoading(false));
  }

  useEffect(load, [page, status]);

  function handleSearch(e) {
    e.preventDefault();
    setPage(1);
    load();
  }

  const orders = result?.data ?? [];
  // Delete is restricted to cancelled orders (same rule as the single-order
  // delete), so only those rows get a selectable checkbox.
  const cancellableOrders = orders.filter((o) => o.status === 'cancelled');

  function toggleSelected(id) {
    setSelectedIds((ids) => (ids.includes(id) ? ids.filter((i) => i !== id) : [...ids, id]));
  }

  function toggleSelectAll() {
    setSelectedIds((ids) => (ids.length === cancellableOrders.length ? [] : cancellableOrders.map((o) => o.id)));
  }

  async function handleBulkDelete() {
    setBulkDeleting(true);
    try {
      const { deleted } = await orderService.bulkDeleteOrders(selectedIds);
      toast.success(`${deleted} order(s) deleted`);
      setConfirmBulkDelete(false);
      load();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setBulkDeleting(false);
    }
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-slate-900">Orders</h1>
        <div className="flex flex-wrap gap-2">
          <form onSubmit={handleSearch}>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search order #, name, phone..."
              className="w-56 rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            />
          </form>
          <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm">
            <option value="">All Statuses</option>
            {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
      </div>

      {selectedIds.length > 0 && (
        <div className="mb-3 flex items-center gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm">
          <span className="font-medium text-red-800">{selectedIds.length} selected</span>
          <Button size="sm" variant="danger" onClick={() => setConfirmBulkDelete(true)}>Delete Selected</Button>
          <button onClick={() => setSelectedIds([])} className="ml-auto text-xs text-slate-500 hover:underline">Clear selection</button>
        </div>
      )}

      {loading ? (
        <LoadingSpinner />
      ) : orders.length === 0 ? (
        <EmptyState title="No orders found" />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">
                  <input
                    type="checkbox"
                    checked={cancellableOrders.length > 0 && selectedIds.length === cancellableOrders.length}
                    disabled={cancellableOrders.length === 0}
                    onChange={toggleSelectAll}
                    aria-label="Select all cancelled orders"
                  />
                </th>
                <th className="px-4 py-3">Order #</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Payment</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {orders.map((o) => (
                <tr key={o.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(o.id)}
                      disabled={o.status !== 'cancelled'}
                      onChange={() => toggleSelected(o.id)}
                      aria-label={`Select order ${o.order_number}`}
                      title={o.status !== 'cancelled' ? 'Only cancelled orders can be deleted' : undefined}
                    />
                  </td>
                  <td className="px-4 py-3">
                    <Link to={`/admin/orders/${o.id}`} className="font-medium text-emerald-700 hover:underline">{o.order_number}</Link>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{o.customer?.name || o.shipping.full_name}</td>
                  <td className="px-4 py-3 text-slate-500">{formatDate(o.placed_at)}</td>
                  <td className="px-4 py-3">
                    <span className="text-xs">{o.payment_method.toUpperCase()}</span> <Badge>{o.payment_status}</Badge>
                  </td>
                  <td className="px-4 py-3"><Badge>{o.status}</Badge></td>
                  <td className="px-4 py-3 font-semibold text-slate-800">{formatCurrency(o.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination meta={result} onPageChange={setPage} />

      <ConfirmDialog
        open={confirmBulkDelete}
        title={`Delete ${selectedIds.length} order(s)?`}
        message="This removes them from the orders list. Useful for cleaning up test orders — use with care."
        confirmLabel="Yes, Delete Orders"
        loading={bulkDeleting}
        onConfirm={handleBulkDelete}
        onCancel={() => setConfirmBulkDelete(false)}
      />
    </div>
  );
}
